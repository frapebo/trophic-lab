const test = require('node:test');
const assert = require('node:assert/strict');
const { SPRITES, PALETTE, SPEED, pose, pace } = require('./sprites.js');
const { DEFAULTS, createWorld, step } = require('./world.js');

const FRAME_MS = 1000 / 60;

test('at N steps per second, one second of 60 frames runs exactly N steps', () => {
  for (const sps of [1, 10, 60]) {
    const clock = {};
    let steps = 0;
    for (let i = 0; i < 60; i++) steps += pace(clock, FRAME_MS, sps);
    assert.equal(steps, sps, `${sps} steps per second`);
  }
});

test('after a stalled tab the steps due are capped, not the whole gap', () => {
  const steps = pace({}, 5000, 60);
  assert.ok(steps > 0 && steps <= 60, String(steps));
});

test('speed does not change the outcome: same seed, slowest and fastest, same history', () => {
  const runAt = (sps) => {
    const w = createWorld(DEFAULTS.params, DEFAULTS.initial, 42);
    const clock = {};
    while (w.tick < 300) {
      const n = Math.min(pace(clock, FRAME_MS, sps), 300 - w.tick);
      for (let i = 0; i < n; i++) step(w, DEFAULTS.params);
    }
    return w.history;
  };
  assert.deepEqual(runAt(SPEED.min), runAt(SPEED.max));
});

test('the default speed is far below the old ~120 steps per second and inside the range', () => {
  assert.ok(SPEED.initial <= 30, String(SPEED.initial));
  assert.ok(SPEED.min <= SPEED.initial && SPEED.initial <= SPEED.max);
});

test('an animal heading left is mirrored, heading right is not', () => {
  assert.equal(pose({ heading: Math.PI }, 0, 0).flip, true);
  assert.equal(pose({ heading: 0 }, 0, 0).flip, false);
  assert.equal(pose({ heading: 2 * Math.PI - 0.1 }, 0, 0).flip, false);
});

test('the animation frame alternates over ticks and neighbours are not all in step', () => {
  const a = { heading: 0 };
  const frames = new Set(Array.from({ length: 40 }, (_, t) => pose(a, 0, t).frame));
  assert.deepEqual([...frames].sort(), [0, 1]);
  const now = new Set(Array.from({ length: 10 }, (_, i) => pose(a, i, 0).frame));
  assert.equal(now.size, 2);
});

test('sprites: grass one frame, rabbit and fox two, rectangular, palette only', () => {
  assert.equal(SPRITES.grass.length, 1);
  assert.equal(SPRITES.rabbit.length, 2);
  assert.equal(SPRITES.fox.length, 2);
  for (const [name, frames] of Object.entries(SPRITES)) {
    for (const rows of frames) {
      assert.ok(rows.length > 0, name);
      for (const row of rows) {
        assert.equal(row.length, rows[0].length, `${name}: ${row}`);
        for (const ch of row) assert.ok(ch === '.' || ch in PALETTE, `${name}: ${ch}`);
      }
    }
    assert.ok(frames.every((f) => f.length === frames[0].length && f[0].length === frames[0][0].length), name);
  }
});

test('fox barrier and wall: one frame each, the size of a grass cell, and told apart at a glance', () => {
  for (const name of ['fence', 'wall']) {
    assert.equal(SPRITES[name].length, 1, name);
    assert.equal(SPRITES[name][0].length, SPRITES.grass[0].length, name);
    assert.equal(SPRITES[name][0][0].length, SPRITES.grass[0][0].length, name);
  }
  const colours = (name) => new Set(SPRITES[name][0].join('').replace(/\./g, ''));
  assert.ok([...colours('fence')].every((ch) => !colours('wall').has(ch)), 'no shared colour');
  assert.ok(SPRITES.fence[0].join('').includes('.'), 'the fence lets the grass show through');
});
