const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS, derivatives, simulate, classify } = require('./model.js');

const verdict = (overrides = {}, steps = DEFAULTS.run.steps) => {
  const p = { ...DEFAULTS.params, ...overrides };
  return classify(simulate(p, DEFAULTS.initial, { ...DEFAULTS.run, steps }), p);
};
const CYCLE = { r: 2, K: 29, a: 1, h: 2.9, e: 0.6, m: 0.1, b: 0.5, f: 0.9, d: 0.6 };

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
  assert.deepEqual(verdict(), { kind: 'stable', extinct: [] });
});

test('high rabbit mortality kills rabbits and foxes', () => {
  assert.deepEqual(verdict({ m: 3 }), { kind: 'extinction', extinct: ['rabbits', 'foxes'] });
});

test('high fox mortality kills foxes only', () => {
  assert.deepEqual(verdict({ d: 2 }), { kind: 'extinction', extinct: ['foxes'] });
});

test('slowly damped cycles (defaults, h from 1.5 to 3) are stable, not sustained oscillation', () => {
  for (const h of [1.5, 2, 2.5, 3]) assert.deepEqual(verdict({ h }), { kind: 'stable', extinct: [] }, `h=${h}`);
});

test('a cycle whose amplitude does not shrink is sustained oscillation', () => {
  assert.deepEqual(verdict(CYCLE), { kind: 'oscillation', extinct: [] });
});

test('a limit cycle whose window amplitude wobbles (m = 0.12) is still oscillation', () => {
  assert.deepEqual(verdict({ ...CYCLE, m: 0.12 }), { kind: 'oscillation', extinct: [] });
});

test('boom-and-bust foxes with deep troughs are not extinct (m = 0.14 to 0.18)', () => {
  for (const m of [0.14, 0.15, 0.16, 0.17, 0.18])
    assert.deepEqual(verdict({ ...CYCLE, m }), { kind: 'oscillation', extinct: [] }, `m=${m}`);
});

test('the verdict does not depend on where the run stops', () => {
  const cases = [{}, { h: 1.5 }, { h: 3 }, { m: 3 }, { d: 2 }, ...[0.1, 0.12, 0.14, 0.16, 0.18].map((m) => ({ ...CYCLE, m }))];
  for (const c of cases) assert.deepEqual(verdict(c, 20000), verdict(c, 50000), JSON.stringify(c));
});
