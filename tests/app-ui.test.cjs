const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { loadTypeScript } = require('./helpers/loadTypeScript.cjs');
const load = (file) =>
  loadTypeScript(path.resolve(__dirname, '../src/app/' + file));
const { App } = load('App.tsx');
const { Dates } = load('DatesScreen.tsx');
const { DEFAULT_PREFERENCES, DEFAULT_REMINDER, EMPTY_GAME } = load('types.ts');
function state() {
  return {
    self: { id: 'b', seat: 1, name: 'Sam' },
    members: [
      { seat: 0, name: 'Alex' },
      { seat: 1, name: 'Sam' },
    ],
    preferences: {
      ...DEFAULT_PREFERENCES,
      city: 'Paris',
      partnerCity: 'London',
      distance: true,
      interests: ['outdoors'],
      budget: 'free',
    },
    day: '2026-11-21',
    question: 'What made you smile?',
    answer: '',
    partnerAnswer: null,
    partnerAnswered: false,
    discussed: false,
    game: { version: 0, data: EMPTY_GAME() },
    reminder: DEFAULT_REMINDER,
    pushPublicKey: null,
  };
}
test('local HTML opens directly as a labelled preview with the daily question and both response modes', () => {
  global.location = { protocol: 'file:', search: '', hash: '' };
  try {
    const html = renderToStaticMarkup(React.createElement(App));
    assert.match(html, /Preview/);
    assert.match(html, /Daily question/);
    assert.match(html, /Talk together/);
    assert.match(html, /Answer in app/);
    assert.match(html, /Games/);
    assert.doesNotMatch(html, /Heartlink AI|Deeper love/);
  } finally {
    delete global.location;
  }
});
test('hosted app starts with real connection choices and no invented linked partner', () => {
  global.location = { protocol: 'https:', search: '', hash: '' };
  try {
    const html = renderToStaticMarkup(React.createElement(App));
    assert.match(html, /Sign me up/);
    assert.match(html, /Join my partner/);
    assert.match(html, /Reconnect with a key/);
    assert.doesNotMatch(html, /Emma|Sophie|Linked demo couple/);
  } finally {
    delete global.location;
  }
});
test('long-distance place searches use the authenticated partnerâ€™s city first, then the other city', () => {
  const html = renderToStaticMarkup(
    React.createElement(Dates, {
      space: { state: state(), online: true, busy: false },
    }),
  );
  assert.ok(
    html.indexOf('walkable%20parks%20in%20London') <
      html.indexOf('walkable%20parks%20in%20Paris'),
  );
  assert.match(html, /video call|call/);
  assert.doesNotMatch(html, /A new cafÃ©/);
});

const { nextOccurrence, upcomingEvents, affectionAction } = load('calendar.ts');
const { conversationDeck, CONVERSATION_THEMES } = load('QuestionCards.tsx');
test('annual celebrations roll forward including leap birthdays, while one-off date nights stay one-off', () => {
  const birthday = {
    id: 'b',
    title: 'Birthday',
    kind: 'birthday',
    date: '2000-02-29',
    annual: true,
    reminderDays: 7,
  };
  assert.equal(nextOccurrence(birthday, '2027-02-27'), '2027-02-28');
  assert.equal(nextOccurrence(birthday, '2027-03-01'), '2028-02-29');
  const date = {
    ...birthday,
    kind: 'date-night',
    date: '2026-11-20',
    annual: false,
  };
  assert.equal(nextOccurrence(date, '2026-11-21'), '2026-11-20');
  assert.equal(upcomingEvents([birthday], '2027-02-22')[0].due, true);
  assert.equal(
    upcomingEvents([{ ...birthday, reminderDays: null }], '2027-02-22')[0].due,
    false,
  );
});
test('every conversation theme has cards and appreciation respects long-distance context', () => {
  for (const theme of CONVERSATION_THEMES)
    assert.ok(conversationDeck(theme.id).length > 1);
  assert.match(affectionAction('service', '2026-11-21', false), /task|job/);
  assert.match(affectionAction('touch', '2026-11-21', true), /voice note/);
});
test('preview uses Heartlink branding and keeps appreciation after the daily question', () => {
  global.location = { protocol: 'file:', search: '', hash: '' };
  try {
    const html = renderToStaticMarkup(React.createElement(App));
    assert.match(html, /heartlink/);
    assert.match(html, />Our</);
    assert.match(html, />Questions</);
    assert.ok(
      html.indexOf('Daily question') < html.indexOf('A little appreciation'),
    );
  } finally {
    delete global.location;
  }
});

test('an unpaired user can create or share a partner invitation from the main flow', () => {
  const { InvitePartner } = load('InvitePartner.tsx');
  global.location = { origin: 'https://heartlink.example', pathname: '/' };
  try {
    const space = { online: true, busy: false, invite: '' };
    const empty = renderToStaticMarkup(
      React.createElement(InvitePartner, { space }),
    );
    assert.match(empty, /Create partner invitation/);
    assert.match(empty, /connect your two phones/);
    const ready = renderToStaticMarkup(
      React.createElement(InvitePartner, {
        space: { ...space, invite: 'a'.repeat(64) },
      }),
    );
    assert.match(ready, /https:\/\/heartlink.example\/#join=aaaa/);
    assert.match(ready, /Share invite/);
    assert.match(ready, /Copy invitation link/);
    assert.match(ready, /24 hours/);
  } finally {
    delete global.location;
  }
});

test('partner readiness and locked-answer alerts are visible without revealing their answer', () => {
  const { PartnerReady } = load('play/PartnerReady.tsx');
  const s = state();
  s.playSessions = [
    {
      id: 'test-session',
      gameId: 'who-knows',
      status: 'waiting',
      round: 0,
      phase: 'answer',
      ready: [true, false],
      locked: [false, false],
    },
  ];
  const render = () =>
    renderToStaticMarkup(
      React.createElement(PartnerReady, {
        space: { state: s },
        open: () => {},
      }),
    );
  assert.match(render(), /Alex is ready for Who Knows Who/);
  s.playSessions[0].status = 'playing';
  s.playSessions[0].round = 2;
  s.playSessions[0].locked = [true, false];
  assert.match(render(), /Alex has answered/);
  assert.doesNotMatch(render(), /choices|ownChoice/);
  s.playSessions[0].status = 'completed';
  assert.equal(render(), '');
});
