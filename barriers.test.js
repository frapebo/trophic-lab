const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS, BARRIER, createWorld, step, paintLine, clearBarriers } = require('./world.js');

const SIZE = { width: 200, height: 200, cell: 10 }; // 20 × 20 cells
const params = (overrides = {}) => ({
  ...DEFAULTS.params, grassGrowth: 0, rabbitCost: 0, foxCost: 0, rabbitBreed: 1e9, foxBreed: 1e9, ...overrides,
});
const empty = (p, seed = 1) => createWorld(p, { grass: 0, rabbits: 0, foxes: 0 }, seed, SIZE);
const animal = (x, y, heading = 0) => ({ x, y, heading, energy: 50 });
const at = (w, c, r) => r * w.cols + c;
const cellOf = (w, a) => [Math.floor(a.x / w.cell), Math.floor(a.y / w.cell)];
const kindUnder = (w, a) => w.barriers[at(w, ...cellOf(w, a))];
// Closed square ring of cells from lo to hi (inclusive) on both axes.
function ring(w, kind, lo = 5, hi = 14) {
  for (let c = lo; c <= hi; c++) for (let r = lo; r <= hi; r++) {
    if (c === lo || c === hi || r === lo || r === hi) w.barriers[at(w, c, r)] = kind;
  }
}
const inside = (w, a, lo = 5, hi = 14) => cellOf(w, a).every((v) => v > lo && v < hi);

test('a fox inside a ring of fox barrier never ends a step in the barrier or outside the ring', () => {
  const p = params();
  const w = empty(p);
  ring(w, BARRIER.fox);
  w.foxes = [animal(100, 100)];
  for (let i = 0; i < 2000; i++) {
    step(w, p);
    assert.ok(inside(w, w.foxes[0]), `step ${i}: fox at ${w.foxes[0].x}, ${w.foxes[0].y}`);
  }
});

test('a rabbit inside a ring of fox barrier gets out: fox barriers do not block rabbits', () => {
  const p = params();
  const w = empty(p);
  ring(w, BARRIER.fox);
  w.rabbits = [animal(100, 100)];
  let out = false;
  for (let i = 0; i < 5000 && !out; i++) { step(w, p); out = !inside(w, w.rabbits[0]); }
  assert.ok(out);
});

test('neither a rabbit nor a fox inside a ring of wall ends a step in the wall or outside the ring', () => {
  for (const list of ['rabbits', 'foxes']) {
    const p = params();
    const w = empty(p);
    ring(w, BARRIER.wall);
    w[list] = [animal(100, 100)];
    for (let i = 0; i < 2000; i++) {
      step(w, p);
      assert.ok(inside(w, w[list][0]), `${list}, step ${i}`);
    }
  }
});

test('a fox cannot slip through a ring whose cells touch only at their corners', () => {
  const p = params();
  const w = empty(p);
  for (let c = 0; c < w.cols; c++) for (let r = 0; r < w.rows; r++) {
    if (Math.abs(c - 10) + Math.abs(r - 10) === 5) w.barriers[at(w, c, r)] = BARRIER.fox;
  }
  w.foxes = [animal(105, 105)];
  for (let i = 0; i < 5000; i++) {
    step(w, p);
    const [c, r] = cellOf(w, w.foxes[0]);
    assert.ok(Math.abs(c - 10) + Math.abs(r - 10) < 5, `step ${i}: fox in cell ${c}, ${r}`);
  }
});

test('an animal heading straight into a wall moves another way instead of standing still', () => {
  const p = params();
  const w = empty(p);
  for (let r = 0; r < w.rows; r++) w.barriers[at(w, 10, r)] = BARRIER.wall;
  w.foxes = [animal(98, 100, 0)];
  for (let i = 0; i < 10; i++) {
    const { x, y } = w.foxes[0];
    step(w, p);
    assert.notDeepEqual([w.foxes[0].x, w.foxes[0].y], [x, y], `step ${i}`);
    assert.equal(kindUnder(w, w.foxes[0]), BARRIER.none);
  }
});

test('an animal a wall is painted over walks out of it', () => {
  const p = params();
  const w = empty(p);
  w.barriers[at(w, 10, 10)] = BARRIER.wall;
  w.rabbits = [animal(105, 105)];
  for (let i = 0; i < 50; i++) step(w, p);
  assert.equal(kindUnder(w, w.rabbits[0]), BARRIER.none);
});

test('a rabbit standing in a fox barrier is not eaten by a fox within reach', () => {
  const p = params();
  const w = empty(p);
  for (let c = 9; c <= 11; c++) for (let r = 9; r <= 11; r++) w.barriers[at(w, c, r)] = BARRIER.fox;
  w.rabbits = [animal(91, 105, 0)];
  w.foxes = [animal(85, 105, 0)];
  step(w, p);
  assert.equal(w.rabbits.length, 1);
});

test('bare cells under barriers grow back like any other', () => {
  const p = params({ grassGrowth: 1 });
  const w = empty(p);
  w.barriers.fill(BARRIER.wall, 0, 200);
  w.barriers.fill(BARRIER.fox, 200);
  step(w, p);
  assert.equal(w.grass.reduce((a, b) => a + b, 0), w.grass.length);
});

test('painting a line sets its cells to that kind, erasing sets them to none, clearing removes all', () => {
  const w = empty(params());
  paintLine(w, 15, 15, 85, 15, BARRIER.wall);
  for (let c = 1; c <= 8; c++) assert.equal(w.barriers[at(w, c, 1)], BARRIER.wall, `cell ${c}`);
  assert.equal(w.barriers.reduce((a, b) => a + (b ? 1 : 0), 0), 8);
  paintLine(w, 15, 15, 85, 15, BARRIER.none);
  assert.equal(w.barriers.reduce((a, b) => a + b, 0), 0);
  paintLine(w, 15, 15, 185, 185, BARRIER.fox);
  assert.ok(w.barriers.some((b) => b === BARRIER.fox));
  clearBarriers(w);
  assert.equal(w.barriers.reduce((a, b) => a + b, 0), 0);
});

test('a new world made from old barriers keeps them, and no animal starts where it is blocked', () => {
  const p = params();
  const old = empty(p);
  old.barriers.fill(BARRIER.wall, 0, 150);
  old.barriers.fill(BARRIER.fox, 150, 300);
  const w = createWorld(p, { grass: 0.5, rabbits: 300, foxes: 300 }, 3, SIZE, old.barriers);
  assert.deepEqual(w.barriers, old.barriers);
  assert.notEqual(w.barriers, old.barriers);
  for (const r of w.rabbits) assert.notEqual(kindUnder(w, r), BARRIER.wall);
  for (const f of w.foxes) assert.equal(kindUnder(w, f), BARRIER.none);
});
