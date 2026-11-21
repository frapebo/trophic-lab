const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS, createWorld, step, classify } = require('./world.js');

const params = (overrides = {}) => ({ ...DEFAULTS.params, ...overrides });
const run = (world, p, n) => { for (let i = 0; i < n; i++) step(world, p); return world; };
const grown = (w) => w.grass.reduce((a, b) => a + b, 0);
const animal = (x, y, energy) => ({ x, y, heading: 0, energy });

test('same seed gives the same history, another seed a different one', () => {
  const h = (seed) => run(createWorld(params(), DEFAULTS.initial, seed), params(), 300).history;
  assert.deepEqual(h(7), h(7));
  assert.notDeepEqual(h(7), h(8));
});

test('without animals grass never shrinks and reaches full cover', () => {
  const p = params({ grassGrowth: 0.05 });
  const w = createWorld(p, { grass: 0.2, rabbits: 0, foxes: 0 }, 1);
  let last = grown(w);
  for (let i = 0; i < 500; i++) {
    step(w, p);
    assert.ok(grown(w) >= last);
    last = grown(w);
  }
  assert.equal(last, w.grass.length);
});

test('a rabbit on grown grass eats it and gains the energy per meal', () => {
  const p = params({ grassGrowth: 0, rabbitBreed: 1e9 });
  const w = createWorld(p, { grass: 1, rabbits: 0, foxes: 0 }, 1);
  w.rabbits = [animal(100, 100, 5)];
  step(w, p);
  assert.equal(grown(w), w.grass.length - 1);
  assert.equal(w.rabbits[0].energy, 5 - p.rabbitCost + p.rabbitGain);
});

test('a fox within reach eats the rabbit and gains the fox energy per meal', () => {
  const p = params({ grassGrowth: 0, foxBreed: 1e9 });
  const w = createWorld(p, { grass: 0, rabbits: 0, foxes: 0 }, 1);
  w.rabbits = [animal(100, 100, 50)];
  w.foxes = [animal(100, 100, 20)];
  step(w, p);
  assert.equal(w.rabbits.length, 0);
  assert.equal(w.foxes[0].energy, 20 - p.foxCost + p.foxGain);
});

test('an animal above its reproduction threshold splits its energy with a newborn', () => {
  const p = params({ grassGrowth: 0, rabbitCost: 0, rabbitBreed: 5 });
  const w = createWorld(p, { grass: 0, rabbits: 0, foxes: 0 }, 1);
  w.rabbits = [animal(100, 100, 10)];
  step(w, p);
  assert.equal(w.rabbits.length, 2);
  assert.equal(w.rabbits[0].energy + w.rabbits[1].energy, 10);
});

test('rabbits with no grass to eat run out of energy and die', () => {
  const p = params({ grassGrowth: 0 });
  const w = createWorld(p, { grass: 0, rabbits: 40, foxes: 0 }, 1);
  run(w, p, 1000);
  assert.equal(w.rabbits.length, 0);
  assert.equal(w.history.R.at(-1), 0);
});

test('individuals stay inside the world and each step adds one history point', () => {
  const p = params();
  const w = run(createWorld(p, DEFAULTS.initial, 3), p, 400);
  for (const a of [...w.rabbits, ...w.foxes]) {
    assert.ok(a.x >= 0 && a.x < w.width && a.y >= 0 && a.y < w.height, JSON.stringify(a));
  }
  for (const k of ['t', 'G', 'R', 'F']) assert.equal(w.history[k].length, 401, k);
  assert.deepEqual(w.history.t.slice(0, 3), [0, 1, 2]);
  assert.equal(w.history.R.at(-1), w.rabbits.length);
  assert.equal(w.history.F.at(-1), w.foxes.length);
  assert.equal(w.history.G.at(-1), grown(w));
});

test('verdict: extinction names the species at 0, flat is stable, big swings oscillate', () => {
  const series = (f) => Array.from({ length: 1000 }, (_, i) => f(i));
  const h = (G, R, F) => ({ t: series((i) => i), G: series(G), R: series(R), F: series(F) });
  assert.deepEqual(classify(h(() => 500, () => 80, (i) => (i < 900 ? 10 : 0))), { kind: 'extinction', extinct: ['foxes'] });
  assert.deepEqual(classify(h(() => 500, () => 0, () => 0)), { kind: 'extinction', extinct: ['rabbits', 'foxes'] });
  assert.deepEqual(classify(h(() => 500, (i) => 80 + (i % 2), () => 10)), { kind: 'stable', extinct: [] });
  assert.deepEqual(classify(h(() => 500, (i) => 80 + 60 * Math.sin(i / 20), () => 10)), { kind: 'oscillation', extinct: [] });
});

test('defaults keep grass, rabbits and foxes coexisting over a long run', () => {
  for (const seed of [1, 2, 3]) {
    const w = run(createWorld(params(), DEFAULTS.initial, seed), params(), 4000);
    const { G, R, F } = w.history;
    assert.ok(G.at(-1) > 0 && R.at(-1) > 0 && F.at(-1) > 0, `seed ${seed}: ${G.at(-1)} ${R.at(-1)} ${F.at(-1)}`);
  }
});
