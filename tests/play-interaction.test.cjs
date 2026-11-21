const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://heartlink.test',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
Object.defineProperty(global, 'navigator', {
  configurable: true,
  value: dom.window.navigator,
});
global.localStorage = dom.window.localStorage;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act } = React;
const { createRoot } = require('react-dom/client');
const { loadTypeScript } = require('./helpers/loadTypeScript.cjs');
const load = (file) =>
  loadTypeScript(path.resolve(__dirname, '../src/app/' + file));
const { TapBattle } = load('play/TapBattle.tsx');
const { DontLaugh } = load('play/DontLaugh.tsx');
const { App } = load('App.tsx');
const space = {
  state: {
    self: { seat: 0, name: 'Alex' },
    members: [
      { seat: 0, name: 'Alex' },
      { seat: 1, name: 'Sam' },
    ],
  },
  busy: false,
  online: true,
  demo: true,
  act: async () => true,
};
async function mount(Component, props = {}) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(React.createElement(Component, props)));
  return {
    host,
    async close() {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}
function button(host, text) {
  const found = [...host.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === text,
  );
  assert.ok(found, 'Missing button ' + text);
  return found;
}
async function click(element) {
  await act(async () =>
    element.dispatchEvent(
      new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }),
    ),
  );
}
function pointer(element, at) {
  const event = new dom.window.Event('pointerdown', {
    bubbles: true,
    cancelable: true,
  });
  Object.defineProperty(event, 'timeStamp', { value: at });
  element.dispatchEvent(event);
}
async function tick(t, ms) {
  await act(async () => t.mock.timers.tick(ms));
}

test('two pointer downs in the same frame are both handled; a tie awards no point and a decoy penalizes the tapper', async (t) => {
  t.mock.timers.enable({
    apis: ['setTimeout', 'setInterval', 'Date'],
    now: 10000,
  });
  const page = await mount(TapBattle, { space, close: () => {} });
  try {
    await click(button(page.host, 'Start a game'));
    await tick(t, 3000);
    await tick(t, 2000);
    assert.ok(page.host.querySelector('.player-0 .shape-0'));
    await act(async () => {
      pointer(page.host.querySelector('.player-0 .shape-0'), 1000);
      pointer(page.host.querySelector('.player-1 .shape-1'), 1010);
    });
    await tick(t, 45);
    assert.match(page.host.textContent, /A tie/);
    assert.match(page.host.querySelector('.tap-toolbar').textContent, /0 : 0/);
    await click(button(page.host, 'Next round'));
    await tick(t, 3000);
    await tick(t, 2000);
    await act(async () =>
      pointer(page.host.querySelector('.player-0 .shape-1'), 2000),
    );
    await tick(t, 45);
    assert.match(page.host.textContent, /Decoy/);
    assert.match(page.host.querySelector('.tap-toolbar').textContent, /0 : 1/);
  } finally {
    await page.close();
    t.mock.timers.reset();
  }
});
test('Don’t Laugh hides the private prompt when the timer starts and pause preserves remaining time and score', async (t) => {
  t.mock.timers.enable({
    apis: ['setTimeout', 'setInterval', 'Date'],
    now: 10000,
  });
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    value: false,
  });
  const page = await mount(DontLaugh, { space });
  try {
    await click(button(page.host, 'Start a game'));
    assert.match(page.host.textContent, /Pass the phone to Alex/);
    await click(button(page.host, 'Show my challenge'));
    assert.ok(page.host.querySelector('.performance-card'));
    await click(button(page.host, 'Start timer'));
    assert.equal(page.host.querySelector('.performance-card'), null);
    await tick(t, 1000);
    assert.equal(page.host.querySelector('.big-timer').textContent, '44');
    await act(async () => {
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        value: true,
      });
      document.dispatchEvent(new dom.window.Event('visibilitychange'));
    });
    assert.match(page.host.textContent, /Paused/);
    await tick(t, 30000);
    assert.match(
      page.host.querySelector('.session-heading').textContent,
      /0 : 0/,
    );
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
    await click(button(page.host, 'Resume'));
    await tick(t, 44000);
    assert.match(page.host.textContent, /Straight face held/);
    assert.match(
      page.host.querySelector('.session-heading').textContent,
      /0 : 1/,
    );
    await click(button(page.host, 'Next round'));
    assert.match(page.host.textContent, /Pass the phone to Sam/);
    assert.equal(page.host.querySelector('.performance-card'), null);
  } finally {
    await page.close();
    t.mock.timers.reset();
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: false,
    });
  }
});
test('the actual local preview can ready both people and switching role conceals the previous person’s mission', async () => {
  global.location = { protocol: 'file:', search: '', hash: '' };
  localStorage.clear();
  const page = await mount(App);
  try {
    await click(button(page.host, 'Games'));
    const mission = [...page.host.querySelectorAll('.catalog-game')].find((b) =>
      b.textContent.includes('Secret Mission'),
    );
    await click(mission);
    await click(button(page.host, 'Start a game'));
    await click(button(page.host, 'I’m ready'));
    await click(button(page.host, 'Partner'));
    await click(button(page.host, 'I’m ready'));
    await click(button(page.host, 'Show my mission'));
    const other = page.host.querySelector('.mission-card h3').textContent;
    await click(button(page.host, 'You'));
    assert.ok(!page.host.textContent.includes(other));
    await click(button(page.host, 'Show my mission'));
    const own = page.host.querySelector('.mission-card h3').textContent;
    assert.notEqual(own, other);
    assert.ok(!page.host.textContent.includes(other));
  } finally {
    await page.close();
    delete global.location;
  }
});

test('Who Knows Who custom question setup preserves four newline-separated options in the actual preview', async () => {
  global.location = { protocol: 'file:', search: '', hash: '' };
  localStorage.clear();
  const page = await mount(App);
  async function change(element, value) {
    await act(async () => {
      const proto =
        element.tagName === 'TEXTAREA'
          ? dom.window.HTMLTextAreaElement.prototype
          : dom.window.HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value);
      element.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
  }
  try {
    await click(button(page.host, 'Games'));
    const card = [...page.host.querySelectorAll('.catalog-game')].find((b) =>
      b.textContent.includes('Who Knows Who?'),
    );
    await click(card);
    await change(
      page.host.querySelector('.game-setup input'),
      'Our next dessert?',
    );
    await change(
      page.host.querySelector('.game-setup textarea'),
      'Cake\nFruit\nIce cream\nPie',
    );
    await click(button(page.host, 'Start a game'));
    await click(button(page.host, 'I’m ready'));
    await click(button(page.host, 'Partner'));
    await click(button(page.host, 'I’m ready'));
    assert.match(page.host.textContent, /Our next dessert/);
    assert.ok(button(page.host, 'Cake'));
    assert.ok(button(page.host, 'Pie'));
  } finally {
    await page.close();
    delete global.location;
  }
});

test('Same Brain preview keeps the first pick private and a timed-out round reveals neutral missing picks', async (t) => {
  t.mock.timers.enable({
    apis: ['setTimeout', 'setInterval', 'Date'],
    now: 10000,
  });
  global.location = { protocol: 'file:', search: '', hash: '' };
  localStorage.clear();
  const page = await mount(App);
  try {
    await click(button(page.host, 'Games'));
    await click(
      [...page.host.querySelectorAll('.catalog-game')].find((b) =>
        b.textContent.includes('Same Brain'),
      ),
    );
    await click(button(page.host, 'Start a game'));
    await click(button(page.host, 'I’m ready'));
    await click(button(page.host, 'Partner'));
    await click(button(page.host, 'I’m ready'));
    await click(page.host.querySelectorAll('.match-options button')[1]);
    await click(button(page.host, 'You'));
    assert.equal(
      page.host.querySelectorAll('.match-options button[aria-pressed="true"]')
        .length,
      0,
    );
    assert.equal(page.host.querySelector('.reveal-grid'), null);
    await click(page.host.querySelectorAll('.match-options button')[0]);
    assert.match(page.host.textContent, /Different today/);
    assert.equal(page.host.querySelectorAll('.reveal-grid>div').length, 2);
    await click(button(page.host, 'Next round'));
    await tick(t, 20000);
    assert.match(page.host.textContent, /No picks this round/);
    assert.equal(page.host.querySelectorAll('.reveal-grid>div').length, 2);
  } finally {
    await page.close();
    delete global.location;
    t.mock.timers.reset();
  }
});
