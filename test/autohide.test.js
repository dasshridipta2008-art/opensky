const test = require("node:test");
const assert = require("node:assert/strict");
const { AutoHide, edge, dwell, stay } = require("../app/autohide");

function setup(options = {}) {
  const state = {
    time: 1000,
    at: { x: 800, y: 500 },
    visible: true,
    focused: false,
    busy: false,
    enabled: true,
    ...options,
  };
  const sent = [];
  const win = {
    isDestroyed: () => false,
    isVisible: () => state.visible,
    isFocused: () => state.focused,
    getBounds: () => ({ x: 700, y: 7, width: 240, height: 42 }),
    setIgnoreMouseEvents: (value) => sent.push(["ignore", value]),
  };
  const screen = {
    getCursorScreenPoint: () => state.at,
    getDisplayMatching: () => ({
      bounds: { x: 0, y: 0, width: 1600, height: 900 },
    }),
  };
  const hide = new AutoHide({
    win,
    screen,
    enabled: () => state.enabled,
    busy: () => state.busy,
    send: (tucked) => sent.push(["tuck", tucked]),
    now: () => state.time,
  });
  hide.until = state.time + stay;
  const wait = (ms) => {
    // Step in small ticks, like the real timer.
    for (let spent = 0; spent < ms; spent += 80) {
      state.time += 80;
      hide.tick();
    }
  };
  return { hide, state, sent, wait };
}

test("an idle bar tucks away a couple of seconds after the pointer leaves", () => {
  const { hide, sent, wait } = setup();
  wait(1500);
  assert.equal(hide.tucked, false);
  wait(1000);
  assert.equal(hide.tucked, true);
  assert.deepEqual(sent, [
    ["ignore", true],
    ["tuck", true],
  ]);
});

test("the bar stays while the pointer is on it or it has the keyboard", () => {
  const { hide, state, wait } = setup({ at: { x: 800, y: 30 } });
  wait(5000);
  assert.equal(hide.tucked, false);
  state.at = { x: 800, y: 500 };
  state.focused = true;
  wait(5000);
  assert.equal(hide.tucked, false);
  state.focused = false;
  wait(2400);
  assert.equal(hide.tucked, true);
});

test("resting the pointer on the top edge brings it back, passing by does not", () => {
  const { hide, state, wait } = setup({ at: { x: 800, y: 500 } });
  wait(3000);
  assert.equal(hide.tucked, true);
  // Under the tucked bar is not the edge.
  state.at = { x: 800, y: 30 };
  wait(1000);
  assert.equal(hide.tucked, true);
  // A quick pass over the edge.
  state.at = { x: 800, y: 2 };
  wait(160);
  state.at = { x: 800, y: 300 };
  wait(500);
  assert.equal(hide.tucked, true);
  // Far to the side doesn't count either.
  state.at = { x: 100, y: 2 };
  wait(1000);
  assert.equal(hide.tucked, true);
  state.at = { x: 800, y: edge };
  wait(dwell + 160);
  assert.equal(hide.tucked, false);
});

test("it shows while Opensky is listening or working, then tucks after", () => {
  const { hide, state, wait } = setup({ at: { x: 100, y: 500 } });
  wait(3000);
  assert.equal(hide.tucked, true);
  state.busy = true;
  wait(160);
  assert.equal(hide.tucked, false);
  wait(6000);
  assert.equal(hide.tucked, false);
  state.busy = false;
  wait(1500);
  assert.equal(hide.tucked, false);
  wait(1000);
  assert.equal(hide.tucked, true);
});

test("the shortcut, or a message to read, brings it back right away", () => {
  const { hide, wait } = setup({ at: { x: 100, y: 500 } });
  wait(3000);
  assert.equal(hide.tucked, true);
  hide.reveal();
  assert.equal(hide.tucked, false);
  wait(1500);
  assert.equal(hide.tucked, false);
  hide.reveal(8000);
  wait(7000);
  assert.equal(hide.tucked, false);
  wait(2000);
  assert.equal(hide.tucked, true);
});

test("when it is off, or the bar is hidden, nothing stays tucked", () => {
  const { hide, state, wait } = setup({ at: { x: 100, y: 500 } });
  wait(3000);
  assert.equal(hide.tucked, true);
  state.enabled = false;
  wait(160);
  assert.equal(hide.tucked, false);
  state.enabled = true;
  state.visible = false;
  wait(3000);
  assert.equal(hide.tucked, false);
  // Shown again later, it gets its couple of seconds first.
  state.visible = true;
  wait(1500);
  assert.equal(hide.tucked, false);
  wait(1000);
  assert.equal(hide.tucked, true);
});
