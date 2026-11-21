const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fixture } = require('./helpers/spaceApi.cjs');
async function open(f, gameId = 'who-knows', category = 'habits') {
  const [a, b] = await f.pair();
  const response = await f.api('play', a.token, {
    kind: 'start',
    gameId,
    category,
  });
  assert.equal(response.status, 200);
  const id = response.data.playSessions[0].id;
  return { a, b, id };
}
async function ready(f, a, b, id) {
  await f.api('play', a.token, { kind: 'ready', sessionId: id, round: 0 });
  await f.api('play', b.token, { kind: 'ready', sessionId: id, round: 0 });
}
test('session API authorizes each actor and prevents private state leaks across partners and couples', async () => {
  const f = fixture();
  try {
    const { a, b, id } = await open(f);
    await ready(f, a, b, id);
    await f.api('play', a.token, {
      kind: 'lock',
      sessionId: id,
      round: 0,
      choice: 3,
      seat: 1,
    });
    let view = (await f.api('state', b.token)).data.playSessions[0];
    assert.equal(view.ownChoice, null);
    assert.equal(view.choices, undefined);
    assert.equal(view.deck, undefined);
    const c = (await f.api('create', '', { name: 'Other', timezone: 'UTC' }))
      .data;
    assert.equal((await f.api('state', c.token)).data.playSessions.length, 0);
    assert.equal(
      (
        await f.api('play', c.token, {
          kind: 'lock',
          sessionId: id,
          round: 0,
          choice: 1,
        })
      ).status,
      404,
    );
    assert.deepEqual(
      (
        await f.api('play', b.token, {
          kind: 'lock',
          sessionId: id,
          round: 0,
          choice: 1,
        })
      ).data.playSessions[0].choices,
      [3, 1],
    );
  } finally {
    f.db.close();
  }
});
test('simultaneous choices merge safely, while stale next-round actions cannot advance twice', async () => {
  const f = fixture();
  try {
    const { a, b, id } = await open(f, 'same-brain', 'everyday');
    await ready(f, a, b, id);
    const locked = await Promise.all([
      f.api('play', a.token, {
        kind: 'lock',
        sessionId: id,
        round: 0,
        choice: 0,
      }),
      f.api('play', b.token, {
        kind: 'lock',
        sessionId: id,
        round: 0,
        choice: 1,
      }),
    ]);
    assert.ok(locked.every((r) => r.status === 200));
    let state = (await f.api('state', a.token)).data.playSessions[0];
    assert.deepEqual(state.choices, [0, 1]);
    const next = await Promise.all([
      f.api('play', a.token, { kind: 'next', sessionId: id, round: 0 }),
      f.api('play', b.token, { kind: 'next', sessionId: id, round: 0 }),
    ]);
    assert.deepEqual(next.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await f.api('state', a.token)).data.playSessions[0].round, 1);
  } finally {
    f.db.close();
  }
});
test('missions can run alongside discovery games and remain private until an authorized reveal', async () => {
  const f = fixture();
  try {
    const { a, b, id } = await open(f, 'secret-mission', 'missions');
    await ready(f, a, b, id);
    let av = (await f.api('state', a.token)).data.playSessions[0],
      bv = (await f.api('state', b.token)).data.playSessions[0];
    assert.ok(!JSON.stringify(bv).includes(av.ownMission.card.text));
    assert.equal(
      (
        await f.api('play', a.token, {
          kind: 'start',
          gameId: 'who-knows',
          category: 'dreams',
        })
      ).status,
      200,
    );
    assert.equal((await f.api('state', b.token)).data.playSessions.length, 2);
    assert.equal(
      (
        await f.api('play', b.token, {
          kind: 'start',
          gameId: 'secret-mission',
          category: 'missions',
        })
      ).status,
      409,
    );
    await f.api('play', a.token, { kind: 'accept', sessionId: id, round: 0 });
    await f.api('play', a.token, { kind: 'caught', sessionId: id, round: 0 });
    bv = (await f.api('state', b.token)).data.playSessions.find(
      (v) => v.id === id,
    );
    assert.equal(bv.partnerMission.card.id, av.ownMission.card.id);
  } finally {
    f.db.close();
  }
});
test('report and deletion controls save content IDs without storing private choices in analytics', async () => {
  const f = fixture();
  try {
    const { a, b, id } = await open(f);
    await ready(f, a, b, id);
    const r = await f.api('play', a.token, {
      kind: 'report',
      sessionId: id,
      round: 0,
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.playSessions[0].history[0].skipped, true);
    assert.equal(
      f.db.prepare('SELECT count(*) AS n FROM play_reports').get().n,
      1,
    );
    const event = f.db.prepare('SELECT * FROM play_events LIMIT 1').get();
    assert.equal(event.answers, undefined);
    assert.equal(event.choice, undefined);
    await f.api('play', b.token, { kind: 'delete', sessionId: id });
    assert.equal((await f.api('state', a.token)).data.playSessions.length, 0);
    assert.equal(
      (
        await f.api('play', a.token, {
          kind: 'lock',
          sessionId: id,
          round: 0,
          choice: 0,
        })
      ).status,
      404,
    );
  } finally {
    f.db.close();
  }
});
test('session raw data expires after one day and local challenge reports require a known versioned card', async () => {
  const f = fixture();
  try {
    const { a } = await open(f);
    f.db.exec('UPDATE play_sessions SET expires_at=0');
    assert.equal((await f.api('state', a.token)).data.playSessions.length, 0);
    assert.equal(
      (await f.api('play-report', a.token, { promptId: 'laugh-1', version: 1 }))
        .status,
      200,
    );
    assert.equal(
      (
        await f.api('play-report', a.token, {
          promptId: 'invented',
          version: 1,
        })
      ).status,
      400,
    );
  } finally {
    f.db.close();
  }
});
