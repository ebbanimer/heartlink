const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadTypeScript } = require('./helpers/loadTypeScript.cjs');
const load = (file) =>
  loadTypeScript(path.resolve(__dirname, '../src/app/play/' + file));
const { createPlay, applyPlay, viewPlay, settlePlay } = load('engine.ts');
const { choices, missions, performances } = load('content.ts');
const { judgeTaps, matchWinner } = load('localRules.ts');
const start = (game = 'who-knows', category = 'preferences') => {
  let state = createPlay(game, category, 1000, {}, () => 0.4);
  state = applyPlay(state, 0, { kind: 'ready' }, 1100);
  return applyPlay(state, 1, { kind: 'ready' }, 1200);
};
test('ready is mutual and a two-phone round cannot start with only one person', () => {
  let state = createPlay('who-knows', 'habits', 1000);
  state = applyPlay(state, 0, { kind: 'ready' }, 1100);
  assert.equal(state.status, 'waiting');
  assert.throws(() => applyPlay(state, 0, { kind: 'lock', choice: 0 }, 1150));
  state = applyPlay(state, 1, { kind: 'ready' }, 1200);
  assert.equal(state.status, 'playing');
  assert.equal(state.startedAt, 1200);
});
test('partner guesses are absent from the projected state until both lock, with no raw deck leakage', () => {
  const initial = start();
  const state = applyPlay(
    initial,
    0,
    { kind: 'lock', choice: 2, round: 0 },
    1300,
  );
  const view = viewPlay(state, 1, 1, 1400);
  assert.equal(view.ownChoice, null);
  assert.equal(view.choices, undefined);
  assert.equal(view.deck, undefined);
  assert.deepEqual(view.locked, [true, false]);
  assert.equal(initial.answers[0], null);
  const revealed = applyPlay(
    state,
    1,
    { kind: 'lock', choice: 1, round: 0 },
    1500,
  );
  assert.deepEqual(viewPlay(revealed, 0, 2, 1500).choices, [2, 1]);
  assert.equal(revealed.history[0].matched, false);
});
test('a private mission stays private to its recipient until they complete it or get caught', () => {
  let state = start('secret-mission', 'missions');
  const a = viewPlay(state, 0, 0, 1300),
    b = viewPlay(state, 1, 0, 1300);
  assert.notEqual(a.ownMission.card.id, b.ownMission.card.id);
  assert.equal(a.partnerMission, undefined);
  assert.ok(!JSON.stringify(b).includes(a.ownMission.card.text));
  assert.throws(() => applyPlay(state, 0, { kind: 'complete' }, 1400));
  state = applyPlay(state, 0, { kind: 'accept' }, 1500);
  state = applyPlay(state, 0, { kind: 'complete' }, 1600);
  assert.equal(
    viewPlay(state, 1, 2, 1600).partnerMission.card.text,
    a.ownMission.card.text,
  );
  state = applyPlay(state, 1, { kind: 'skip' }, 1700);
  assert.equal(state.status, 'completed');
  state = applyPlay(state, 1, { kind: 'react', reaction: '👏' }, 1800);
  assert.equal(viewPlay(state, 0, 3, 1800).ownMission.reaction, '👏');
});
test('skipped or expired missions never reveal the partner’s private assignment', () => {
  let state = start('secret-mission', 'missions');
  const privateText = state.missions[0].card.text;
  state = applyPlay(state, 0, { kind: 'skip' }, 1500);
  assert.equal(viewPlay(state, 1, 1, 1500).partnerMission, undefined);
  const expired = settlePlay(state, 1200 + 4 * 3600000);
  assert.equal(expired.status, 'completed');
  assert.equal(expired.missions[1].result, 'expired');
  assert.ok(
    !JSON.stringify(viewPlay(expired, 1, 2, 1200 + 4 * 3600000)).includes(
      privateText,
    ),
  );
});
test('Same Brain times out from the server deadline and reveals missing choices neutrally', () => {
  let state = start('same-brain', 'everyday');
  assert.equal(state.deadline, 21200);
  state = applyPlay(state, 0, { kind: 'lock', choice: 0 }, 1500);
  assert.equal(viewPlay(state, 1, 1, 21199).phase, 'answer');
  const view = viewPlay(state, 1, 1, 21200);
  assert.equal(view.phase, 'reveal');
  assert.deepEqual(view.choices, [0, null]);
  assert.equal(view.history[0].matched, null);
  assert.throws(() => applyPlay(state, 1, { kind: 'lock', choice: 1 }, 21201));
  state = applyPlay(state, 1, { kind: 'next', round: 0 }, 21500);
  assert.equal(state.round, 1);
  assert.equal(state.deadline, 41500);
});
test('both games can be skipped without a penalty, and role rotation is tied to the actual round', () => {
  let state = start();
  state = applyPlay(state, 1, { kind: 'skip', round: 0 }, 1300);
  assert.equal(state.history[0].skipped, true);
  assert.equal(state.history[0].matched, null);
  state = applyPlay(state, 0, { kind: 'next', round: 0 }, 1400);
  assert.equal(viewPlay(state, 0, 2, 1500).target, 1);
  assert.throws(() =>
    applyPlay(state, 0, { kind: 'lock', choice: 0, round: 0 }, 1600),
  );
});
test('session completion clears current answers and keeps only session-level summary outcomes', () => {
  let state = start();
  for (let round = 0; round < 6; round++) {
    state = applyPlay(
      state,
      0,
      { kind: 'lock', round, choice: 0 },
      2000 + round * 10,
    );
    state = applyPlay(
      state,
      1,
      { kind: 'lock', round, choice: 0 },
      2001 + round * 10,
    );
    state = applyPlay(state, 0, { kind: 'next', round }, 2002 + round * 10);
  }
  assert.equal(state.status, 'completed');
  assert.deepEqual(state.answers, [null, null]);
  assert.equal(state.history.length, 6);
  assert.ok(
    state.history.every((row) => row.matched === true && !('answers' in row)),
  );
});
test('custom prompts require four distinct bounded options, and content decks have versioned stable IDs', () => {
  assert.throws(() =>
    createPlay('who-knows', 'habits', 1000, {
      custom: { question: 'Pick?', options: ['A', 'A', 'B', 'C'] },
    }),
  );
  const state = createPlay('who-knows', 'habits', 1000, {
    custom: {
      question: 'Our next recipe?',
      options: ['Pasta', 'Curry', 'Soup', 'Salad'],
    },
  });
  assert.equal(state.deck[0].sensitivity, 'custom');
  const ids = new Set();
  for (const card of [
    ...choices['who-knows'],
    ...choices['same-brain'],
    ...missions,
    ...performances,
  ]) {
    assert.ok(!ids.has(card.id));
    ids.add(card.id);
    assert.equal(card.version, 1);
  }
  assert.ok(performances.filter((v) => v.quiet).length >= 3);
});
test('Tap Battle handles simultaneous pointers, false targets and first-to-three/four results', () => {
  assert.deepEqual(
    judgeTaps([
      { seat: 0, kind: 'correct', at: 100 },
      { seat: 1, kind: 'correct', at: 120 },
    ]),
    { winner: null, reason: 'tie' },
  );
  assert.equal(
    judgeTaps([
      { seat: 1, kind: 'correct', at: 200 },
      { seat: 0, kind: 'correct', at: 100 },
    ]).winner,
    0,
  );
  assert.equal(judgeTaps([{ seat: 0, kind: 'early', at: 100 }]).winner, 1);
  assert.equal(judgeTaps([{ seat: 1, kind: 'decoy', at: 100 }]).winner, 0);
  assert.equal(matchWinner([3, 1], 5), 0);
  assert.equal(matchWinner([3, 3], 7), null);
  assert.equal(matchWinner([3, 4], 7), 1);
});

test('simultaneous false starts do not award a point to another false starter', () => {
  assert.deepEqual(
    judgeTaps([
      { seat: 0, kind: 'early', at: 100 },
      { seat: 1, kind: 'early', at: 115 },
    ]),
    { winner: null, reason: 'tie' },
  );
});

test('Who Knows Who rematches use six different questions in every theme', () => {
  for (const category of ['preferences', 'habits', 'memories', 'dreams']) {
    const first = createPlay('who-knows', category, 1000, {}, () => 0.4);
    const ids = first.deck.map((card) => card.id);
    const second = createPlay(
      'who-knows',
      category,
      2000,
      { excludeIds: ids },
      () => 0.4,
    );
    assert.equal(second.deck.length, 6);
    assert.ok(second.deck.every((card) => !ids.includes(card.id)));
    assert.equal(new Set(second.deck.map((card) => card.id)).size, 6);
  }
});
