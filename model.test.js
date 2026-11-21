const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS, derivatives, simulate, classify } = require('./model.js');

const run = (overrides = {}) =>
  simulate({ ...DEFAULTS.params, ...overrides }, DEFAULTS.initial, DEFAULTS.run);

test('derivatives vanish at the coexistence equilibrium of the defaults', () => {
  for (const v of derivatives([6, 2, 1], DEFAULTS.params)) assert.ok(Math.abs(v) < 1e-12, v);
});

test('grass alone follows the logistic closed form', () => {
  const p = DEFAULTS.params;
  const G0 = 0.5;
  const out = simulate(p, { G: G0, R: 0, F: 0 }, { dt: 0.05, steps: 400 });
  out.t.forEach((t, i) => {
    const exact = p.K / (1 + ((p.K - G0) / G0) * Math.exp(-p.r * t));
    assert.ok(Math.abs(out.G[i] - exact) < 1e-6, `t=${t}: ${out.G[i]} vs ${exact}`);
  });
});

test('a run has steps + 1 points, starts at the initial state and never goes negative', () => {
  const steps = 2000;
  const out = simulate({ ...DEFAULTS.params, m: 3 }, DEFAULTS.initial, { dt: 0.05, steps });
  for (const k of ['t', 'G', 'R', 'F']) assert.equal(out[k].length, steps + 1);
  assert.equal(out.t[0], 0);
  assert.deepEqual([out.G[0], out.R[0], out.F[0]], [DEFAULTS.initial.G, DEFAULTS.initial.R, DEFAULTS.initial.F]);
  for (const k of ['G', 'R', 'F']) assert.ok(out[k].every((v) => v >= 0), k);
});

test('defaults give stable coexistence', () => {
  assert.deepEqual(classify(run()), { kind: 'stable', extinct: [] });
});

test('high rabbit mortality kills rabbits and foxes', () => {
  assert.deepEqual(classify(run({ m: 3 })), { kind: 'extinction', extinct: ['rabbits', 'foxes'] });
});

test('high fox mortality kills foxes only', () => {
  assert.deepEqual(classify(run({ d: 2 })), { kind: 'extinction', extinct: ['foxes'] });
});

test('slowly damped cycles (defaults, h from 1.5 to 3) are stable, not sustained oscillation', () => {
  for (const h of [1.5, 2, 2.5, 3]) assert.deepEqual(classify(run({ h })), { kind: 'stable', extinct: [] }, `h=${h}`);
});

test('a cycle whose amplitude does not shrink is sustained oscillation', () => {
  const cycle = { r: 2, K: 29, a: 1, h: 2.9, e: 0.6, m: 0.1, b: 0.5, f: 0.9, d: 0.6 };
  assert.deepEqual(classify(run(cycle)), { kind: 'oscillation', extinct: [] });
});
