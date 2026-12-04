const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const { generateKeyPairSync, randomBytes } = require('node:crypto');
const { loadTypeScript } = require('./helpers/loadTypeScript.cjs');
const worker = loadTypeScript(path.resolve(__dirname, '../server/worker.ts'));
const { localDay, dailyQuestion, reminderDue, nextGame, winner } =
  loadTypeScript(path.resolve(__dirname, '../src/app/logic.ts'));
const { EMPTY_GAME, DEFAULT_PREFERENCES } = loadTypeScript(
  path.resolve(__dirname, '../src/app/types.ts'),
);
const { dateIdeas, mapsLink, dateSearchQuery } = loadTypeScript(
  path.resolve(__dirname, '../src/app/dates.ts'),
);
const { fixture } = require('./helpers/spaceApi.cjs');

test('real partner invite is single-use, two members are isolated, and tokens are only stored hashed', async () => {
  const f = fixture();
  try {
    const a = await f.api('create', '', {
      name: 'Alex',
      timezone: 'Europe/Paris',
    });
    assert.equal(a.status, 201);
    assert.match(a.data.token, /^[a-f0-9]{64}$/);
    assert.notEqual(
      f.db.prepare('SELECT token_hash FROM members').get().token_hash,
      a.data.token,
    );
    const joined = await f.api('join', '', {
      name: 'Sam',
      invite: a.data.invite,
    });
    assert.equal(joined.status, 201);
    assert.notEqual(a.data.token, joined.data.token);
    assert.equal(
      (await f.api('join', '', { name: 'Intruder', invite: a.data.invite }))
        .status,
      400,
    );
    const own = (await f.api('state', a.data.token)).data;
    assert.deepEqual(
      own.members.map((m) => m.name),
      ['Alex', 'Sam'],
    );
    assert.equal((await f.api('state', 'a'.repeat(64))).status, 401);
    assert.equal((await f.api('invite', joined.data.token, {})).status, 403);
  } finally {
    f.db.close();
  }
});
test('expired invites cannot create a partner and invalid bodies have useful errors', async () => {
  const f = fixture();
  try {
    const a = (await f.api('create', '', { name: 'Alex', timezone: 'UTC' }))
      .data;
    f.db.exec('UPDATE invites SET expires_at=0');
    assert.equal(
      (await f.api('join', '', { name: 'Sam', invite: a.invite })).status,
      400,
    );
    assert.equal((await f.api('create', '', null)).status, 400);
    assert.equal(
      (await f.api('create', '', { name: 'Alex', timezone: 'Made/Up' })).status,
      400,
    );
  } finally {
    f.db.close();
  }
});
test('answers reveal only after both answer; editing is scoped to authenticated member and isolated from other couples', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    const day = (await f.api('state', a.token)).data.day;
    assert.equal(
      (await f.api('answer', a.token, { day, text: 'A walk', seat: 1 })).status,
      200,
    );
    let view = (await f.api('state', b.token)).data;
    assert.equal(view.answer, '');
    assert.equal(view.partnerAnswer, null);
    assert.equal(view.partnerAnswered, true);
    await f.api('answer', b.token, { day, text: 'Dinner' });
    assert.equal((await f.api('state', a.token)).data.partnerAnswer, 'Dinner');
    await f.api('answer', a.token, { day, text: 'A long walk', seat: 1 });
    assert.equal((await f.api('state', b.token)).data.answer, 'Dinner');
    assert.equal(
      (await f.api('state', b.token)).data.partnerAnswer,
      'A long walk',
    );
    const c = (await f.api('create', '', { name: 'Another', timezone: 'UTC' }))
      .data;
    assert.equal((await f.api('state', c.token)).data.partnerAnswered, false);
    assert.equal(
      (await f.api('answer', a.token, { day: '2000-01-01', text: 'Wrong day' }))
        .status,
      409,
    );
  } finally {
    f.db.close();
  }
});
test('discussion completion is shared but cannot be applied to a different date', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair(),
      day = (await f.api('state', a.token)).data.day;
    await f.api('discussed', a.token, { day, done: true });
    assert.equal((await f.api('state', b.token)).data.discussed, true);
    assert.equal(
      (await f.api('discussed', a.token, { day: '2000-01-01', done: true }))
        .status,
      409,
    );
  } finally {
    f.db.close();
  }
});
test('game moves enforce turns, reject stale updates, and do not trust client seat overrides', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    assert.equal(
      (
        await f.api('game', b.token, {
          kind: 'move',
          cell: 0,
          version: 0,
          seat: 0,
        })
      ).status,
      400,
    );
    const first = await f.api('game', a.token, {
      kind: 'move',
      cell: 0,
      version: 0,
    });
    assert.equal(first.data.game.version, 1);
    assert.equal(
      (await f.api('game', a.token, { kind: 'move', cell: 1, version: 1 }))
        .status,
      400,
    );
    assert.equal(
      (await f.api('game', b.token, { kind: 'move', cell: 1, version: 0 }))
        .status,
      409,
    );
    assert.equal(
      (await f.api('game', b.token, { kind: 'move', cell: 0, version: 1 }))
        .status,
      400,
    );
    assert.equal(
      (await f.api('game', b.token, { kind: 'move', cell: 1, version: 1 }))
        .status,
      200,
    );
  } finally {
    f.db.close();
  }
});
test('racing moves use a version check so only one can commit', async () => {
  const f = fixture();
  try {
    const [a] = await f.pair();
    const result = await Promise.all([
      f.api('game', a.token, { kind: 'move', cell: 0, version: 0 }),
      f.api('game', a.token, { kind: 'move', cell: 1, version: 0 }),
    ]);
    assert.deepEqual(result.map((r) => r.status).sort(), [200, 409]);
    assert.equal(
      (await f.api('state', a.token)).data.game.data.board.filter(
        (v) => v !== null,
      ).length,
      1,
    );
  } finally {
    f.db.close();
  }
});
test('secret matching choices remain hidden server-side until both partners choose', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    await f.api('game', a.token, { kind: 'choose', choice: 1, version: 0 });
    const peer = (await f.api('state', b.token)).data;
    assert.deepEqual(peer.game.data.choices, [null, null]);
    assert.equal(
      (await f.api('game', a.token, { kind: 'next', version: 1 })).status,
      400,
    );
    const reveal = await f.api('game', b.token, {
      kind: 'choose',
      choice: 0,
      version: 1,
    });
    assert.deepEqual(reveal.data.game.data.choices, [1, 0]);
    assert.equal(
      (await f.api('game', a.token, { kind: 'next', version: 2 })).data.game
        .data.round,
      1,
    );
  } finally {
    f.db.close();
  }
});
test('shared city preferences cannot inject arbitrary interests and are visible to the partner', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    const updated = await f.api(
      'preferences',
      a.token,
      {
        city: 'Paris',
        partnerCity: 'London',
        distance: true,
        interests: ['food', 'invented'],
        budget: 'free',
      },
      'PATCH',
    );
    assert.deepEqual(updated.data.preferences.interests, ['food']);
    assert.equal(
      (await f.api('state', b.token)).data.preferences.partnerCity,
      'London',
    );
  } finally {
    f.db.close();
  }
});
test('unsafe push endpoints are rejected and enabling requires server push configuration', async () => {
  assert.throws(() =>
    worker.validatePush({ endpoint: 'http://localhost/internal', keys: {} }),
  );
  assert.throws(() =>
    worker.validatePush({ endpoint: 'https://attacker.example', keys: {} }),
  );
  const f = fixture();
  try {
    const [a] = await f.pair();
    assert.equal(
      (
        await f.api(
          'reminder',
          a.token,
          { weekday: 0, time: '19:00', timezone: 'UTC' },
          'PUT',
        )
      ).status,
      503,
    );
    assert.equal(
      f.db.prepare('SELECT count(*) AS n FROM reminders').get().n,
      0,
    );
  } finally {
    f.db.close();
  }
});
test('weekly scheduler encrypts a generic notification, sends only once, and stops after opt-out', async () => {
  const f = fixture();
  const originalFetch = global.fetch;
  try {
    const [a] = await f.pair();
    const privateKey = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    }).privateKey.export({ format: 'jwk' });
    const pub = Buffer.concat([
      Buffer.from([4]),
      Buffer.from(privateKey.x, 'base64url'),
      Buffer.from(privateKey.y, 'base64url'),
    ]).toString('base64url');
    Object.assign(f.env, {
      VAPID_PUBLIC_KEY: pub,
      VAPID_PRIVATE_KEY: privateKey.d,
      VAPID_SUBJECT: 'https://hartlink.test',
    });
    const client = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    }).privateKey.export({ format: 'jwk' });
    const subscription = {
      endpoint: 'https://web.push.apple.com/test-subscription',
      keys: {
        p256dh: Buffer.concat([
          Buffer.from([4]),
          Buffer.from(client.x, 'base64url'),
          Buffer.from(client.y, 'base64url'),
        ]).toString('base64url'),
        auth: randomBytes(16).toString('base64url'),
      },
    };
    const r = await f.api(
      'reminder',
      a.token,
      { weekday: 0, time: '19:00', timezone: 'Europe/Paris', subscription },
      'PUT',
    );
    assert.equal(r.status, 200);
    const sent = [];
    global.fetch = async (url, payload) => {
      sent.push({ url, payload });
      return new Response(null, { status: 201 });
    };
    await worker.scheduled(f.env, new Date('2026-11-22T18:00:00Z'));
    await worker.scheduled(f.env, new Date('2026-11-22T18:15:00Z'));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, subscription.endpoint);
    assert.equal(sent[0].payload.body.byteLength, 4096);
    assert.equal((await f.api('reminder', a.token, {}, 'DELETE')).status, 200);
    await worker.scheduled(f.env, new Date('2026-11-29T18:00:00Z'));
    assert.equal(sent.length, 1);
  } finally {
    global.fetch = originalFetch;
    f.db.close();
  }
});
test('deleting the shared space cascades to answers, games, both memberships and invitations', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    assert.equal(
      (await f.api('space', a.token, { confirm: 'NO' }, 'DELETE')).status,
      400,
    );
    assert.equal(
      (await f.api('space', a.token, { confirm: 'DELETE' }, 'DELETE')).status,
      200,
    );
    for (const table of ['couples', 'members', 'games', 'invites'])
      assert.equal(
        f.db.prepare('SELECT count(*) AS n FROM ' + table).get().n,
        0,
      );
    assert.equal((await f.api('state', b.token)).status, 401);
  } finally {
    f.db.close();
  }
});
test('dates respect distance, budget and interests, with safely encoded location searches', () => {
  const prefs = {
    ...DEFAULT_PREFERENCES,
    interests: ['creative'],
    budget: 'free',
  };
  let ideas = dateIdeas(prefs);
  assert.equal(ideas[0].id, 'sketch');
  assert.ok(ideas.every((v) => !v.distance && v.cost === 'free'));
  ideas = dateIdeas({ ...prefs, distance: true });
  assert.ok(ideas.every((v) => v.distance && v.cost === 'free'));
  const link = new URL(mapsLink('parks', 'Paris & Lyon'));
  assert.equal(link.searchParams.get('query'), 'parks in Paris & Lyon');
});
test('daily question follows the couple timezone and reminders follow each recipient timezone', () => {
  const at = new Date('2026-11-21T23:30:00Z');
  assert.equal(localDay(at, 'Europe/Paris'), '2026-11-22');
  assert.equal(localDay(at, 'America/New_York'), '2026-11-21');
  assert.equal(dailyQuestion('2026-11-22'), dailyQuestion('2026-11-22'));
  assert.notEqual(dailyQuestion('2026-11-22'), dailyQuestion('2026-11-23'));
  assert.equal(
    reminderDue(new Date('2026-11-22T18:00:00Z'), {
      weekday: 0,
      time: '19:00',
      timezone: 'Europe/Paris',
    }),
    true,
  );
  assert.equal(
    reminderDue(new Date('2026-11-22T18:00:00Z'), {
      weekday: 0,
      time: '19:00',
      timezone: 'America/New_York',
    }),
    false,
  );
});
test('game reset is allowed only after a completed round and leaves the input unchanged', () => {
  const game = EMPTY_GAME();
  assert.throws(() => nextGame(game, 0, { kind: 'reset' }));
  game.board = [0, 0, 0, 1, 1, null, null, null, null];
  assert.equal(winner(game.board), 0);
  const next = nextGame(game, 1, { kind: 'reset' });
  assert.deepEqual(next.board, Array(9).fill(null));
  assert.equal(game.board[0], 0);
});

test('a saved daily question is not regenerated when the content library changes', async () => {
  const f = fixture();
  try {
    const [a] = await f.pair();
    const initial = (await f.api('state', a.token)).data;
    f.db
      .prepare('UPDATE daily_questions SET question=? WHERE day=?')
      .run('A previously published question', initial.day);
    assert.equal(
      (await f.api('state', a.token)).data.question,
      'A previously published question',
    );
  } finally {
    f.db.close();
  }
});
test('cross-origin mutations are refused and create rate limits do not count ordinary play', async () => {
  const f = fixture();
  try {
    const rejected = await f.api(
      'create',
      '',
      { name: 'Cross-site', timezone: 'UTC' },
      'POST',
      { Origin: 'https://unrelated.example' },
    );
    assert.equal(rejected.status, 403);
    for (let i = 0; i < 5; i++)
      assert.equal(
        (await f.api('create', '', { name: 'Local ' + i, timezone: 'UTC' }))
          .status,
        201,
      );
    assert.equal(
      (await f.api('create', '', { name: 'Too many', timezone: 'UTC' })).status,
      429,
    );
  } finally {
    f.db.close();
  }
});

test('shared events persist for both partners, validate dates and cannot be edited from another couple', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    const body = {
      title: 'Our anniversary',
      kind: 'anniversary',
      date: '2021-06-12',
      annual: true,
      reminderDays: 7,
    };
    const added = await f.api('events', a.token, body);
    assert.equal(added.status, 200);
    const id = added.data.events[0].id;
    assert.equal(
      (await f.api('state', b.token)).data.events[0].title,
      body.title,
    );
    const c = (await f.api('create', '', { name: 'Other', timezone: 'UTC' }))
      .data;
    assert.equal(
      (await f.api('events', c.token, { ...body, id, title: 'Wrong couple' }))
        .status,
      404,
    );
    assert.equal(
      (await f.api('events', a.token, { ...body, date: '2027-02-30' })).status,
      400,
    );
    assert.equal(
      (
        await f.api('events', b.token, {
          ...body,
          id,
          title: 'Updated together',
          reminderDays: null,
        })
      ).data.events[0].reminderDays,
      null,
    );
    await f.api('event-delete', b.token, { id });
    assert.equal((await f.api('state', a.token)).data.events.length, 0);
  } finally {
    f.db.close();
  }
});
test('shared photos accept compressed uploads above the old request cap but never leak images through state or another couple', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    const buffer = Buffer.alloc(20000);
    buffer[0] = 255;
    buffer[1] = 216;
    buffer[2] = 255;
    const image = 'data:image/jpeg;base64,' + buffer.toString('base64');
    const added = await f.api('photos', a.token, {
      caption: 'Our day',
      date: '2026-11-21',
      image,
    });
    assert.equal(added.status, 200);
    const id = added.data.photos[0].id;
    assert.equal(added.data.photos[0].image, undefined);
    assert.equal((await f.api('photos/' + id, b.token)).data.image, image);
    const c = (await f.api('create', '', { name: 'Other', timezone: 'UTC' }))
      .data;
    assert.equal((await f.api('photos/' + id, c.token)).status, 404);
    assert.equal((await f.api('state', c.token)).data.photos.length, 0);
    assert.equal(
      (
        await f.api('photos', a.token, {
          caption: 'Bad',
          date: '2026-11-21',
          image: 'data:image/svg+xml;base64,abc',
        })
      ).status,
      400,
    );
    await f.api('photo-delete', b.token, { id });
    assert.equal((await f.api('photos/' + id, a.token)).status, 404);
  } finally {
    f.db.close();
  }
});
test('appreciation preferences belong to each person and daily completions do not impersonate the partner', async () => {
  const f = fixture();
  try {
    const [a, b] = await f.pair();
    await f.api('appreciation', a.token, { style: 'service', seat: 1 });
    await f.api('appreciation', b.token, { style: 'words' });
    let state = (await f.api('state', b.token)).data;
    assert.equal(state.appreciationStyle, 'words');
    assert.equal(state.partnerAppreciationStyle, 'service');
    await f.api('kindness', a.token, { day: state.day, done: true });
    assert.equal((await f.api('state', a.token)).data.kindnessDone, true);
    assert.equal((await f.api('state', b.token)).data.kindnessDone, false);
    assert.equal(
      (await f.api('kindness', a.token, { day: '2000-01-01', done: true }))
        .status,
      409,
    );
  } finally {
    f.db.close();
  }
});

test('every interest has dates within a free budget locally and at a distance, with no unrelated matches', () => {
  for (const distance of [false, true]) {
    for (const interest of [
      'food',
      'outdoors',
      'culture',
      'creative',
      'playful',
      'relaxed',
    ]) {
      const p = {
        ...DEFAULT_PREFERENCES,
        distance,
        interests: [interest],
        budget: 'free',
      };
      const ideas = dateIdeas(p);
      assert.ok(ideas.length > 0, interest + ':' + distance);
      assert.ok(
        ideas.every(
          (idea) =>
            idea.cost === 'free' &&
            idea.interest === interest &&
            idea.distance === distance,
        ),
      );
    }
  }
  const p = {
    ...DEFAULT_PREFERENCES,
    interests: ['food', 'culture'],
    budget: 'low',
  };
  assert.ok(
    dateIdeas(p).every(
      (idea) =>
        ['food', 'culture'].includes(idea.interest) && idea.cost !== 'any',
    ),
  );
  const coffee = dateIdeas(p).find((idea) => idea.id === 'coffee');
  assert.match(dateSearchQuery(coffee, p), /^affordable /);
  assert.doesNotMatch(
    dateSearchQuery(coffee, { ...p, budget: 'any' }),
    /^affordable /,
  );
  const free = dateIdeas({ ...p, budget: 'free' }).find((idea) => idea.query);
  assert.equal(dateSearchQuery(free, p), free.query);
});

test('date budgets support low, medium, high and unrestricted spending', () => {
  const p = { ...DEFAULT_PREFERENCES, interests: [], distance: false };
  const low = dateIdeas({ ...p, budget: 'low' });
  const medium = dateIdeas({ ...p, budget: 'medium' });
  const high = dateIdeas({ ...p, budget: 'high' });
  assert.ok(low.every((idea) => ['free', 'low'].includes(idea.cost)));
  assert.ok(medium.some((idea) => idea.cost === 'medium'));
  assert.ok(medium.every((idea) => idea.cost !== 'high'));
  assert.ok(high.some((idea) => idea.cost === 'high'));
  assert.deepEqual(
    dateIdeas({ ...p, budget: 'any' })
      .map((i) => i.id)
      .sort(),
    high.map((i) => i.id).sort(),
  );
});

test('chosen budget comes first and high-budget venue searches target upscale cafes and restaurants', () => {
  for (const budget of ['low', 'medium', 'high']) {
    const p = { ...DEFAULT_PREFERENCES, interests: ['food'], budget };
    const ideas = dateIdeas(p);
    assert.equal(ideas[0].cost, budget);
    if (budget === 'high') {
      const cafe = ideas.find((i) => i.id === 'coffee');
      const restaurant = ideas.find((i) => i.id === 'restaurant');
      assert.equal(cafe.cost, 'high');
      assert.match(dateSearchQuery(cafe, p), /upscale cafes/);
      assert.match(dateSearchQuery(restaurant, p), /fine dining restaurants/);
      assert.doesNotMatch(dateSearchQuery(cafe, p), /affordable/);
    }
  }
});
