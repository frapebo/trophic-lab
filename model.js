// Grass–rabbits–foxes model: derivatives, fixed-step RK4, verdict. No DOM.
// Classic script, not an ES module: index.html loads it from file://, node --test requires it.
(function (root) {
  const DEFAULTS = {
    params: { r: 1, K: 10, a: 0.2, h: 0, e: 0.5, m: 0.1, b: 0.5, f: 0.5, d: 0.5 },
    initial: { G: 5, R: 2, F: 1 },
    run: { dt: 0.05, steps: 20000 },
  };
  const EXTINCT_BELOW = 1e-3; // extinct if the population stays below this over the whole last quarter
  const OSCILLATION_AMPLITUDE = 0.05; // fallback only: (max - min) / mean over the last quarter
  // Stable only if the slowest mode around the equilibrium decays faster than this rate (per time unit):
  // an e-folding time under 10 000, ten runs. Damped defaults (h ≤ 4) decay at ≥ 3e-4; near-neutral
  // satiated cycles at ~1e-5, which on any visible horizon is a sustained oscillation.
  const SLOWEST_STABLE_DECAY = 1e-4;
  const NAMES = ['grass', 'rabbits', 'foxes'];

  function derivatives([G, R, F], p) {
    const eaten = (p.a * G * R) / (1 + p.a * p.h * G);
    return [
      p.r * G * (1 - G / p.K) - eaten,
      p.e * eaten - p.m * R - p.b * R * F,
      p.f * p.b * R * F - p.d * F,
    ];
  }

  const shift = (s, k, c) => s.map((v, i) => v + c * k[i]);

  function rk4Step(s, p, dt) {
    const k1 = derivatives(s, p);
    const k2 = derivatives(shift(s, k1, dt / 2), p);
    const k3 = derivatives(shift(s, k2, dt / 2), p);
    const k4 = derivatives(shift(s, k3, dt), p);
    // ponytail: clamp at 0, a population cannot go negative; RK4 can overshoot near extinction.
    return s.map((v, i) => Math.max(0, v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])));
  }

  function simulate(p, init, { dt, steps }) {
    const out = { t: [0], G: [init.G], R: [init.R], F: [init.F] };
    let s = [init.G, init.R, init.F];
    for (let i = 1; i <= steps; i++) {
      s = rk4Step(s, p, dt);
      out.t.push(i * dt);
      out.G.push(s[0]);
      out.R.push(s[1]);
      out.F.push(s[2]);
    }
    return out;
  }

  const max = (xs) => xs.reduce((a, b) => Math.max(a, b));
  const min = (xs) => xs.reduce((a, b) => Math.min(a, b));
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

  // Interior equilibria: foxes fix R* = d/(f·b); grass solves r(1 − G/K)(1 + a·h·G) = a·R*,
  // i.e. A·G² + B·G + C = 0; then F* = (e·a·G/(1 + a·h·G) − m) / b. Only positive ones are kept.
  function equilibria(p) {
    const R = p.d / (p.f * p.b);
    const A = (-p.r * p.a * p.h) / p.K, B = p.r * (p.a * p.h - 1 / p.K), C = p.r - p.a * R;
    let roots;
    if (A === 0) roots = [-C / B];
    else {
      const disc = B * B - 4 * A * C;
      roots = disc < 0 ? [] : [(-B + Math.sqrt(disc)) / (2 * A), (-B - Math.sqrt(disc)) / (2 * A)];
    }
    return roots
      .map((G) => [G, R, ((p.e * p.a * G) / (1 + p.a * p.h * G) - p.m) / p.b])
      .filter((s) => s.every((v) => Number.isFinite(v) && v > 0));
  }

  // Every eigenvalue of the Jacobian has a real part below −rate. Routh–Hurwitz on J + rate·I
  // (λ³ + c1·λ² + c2·λ + c3): true iff c1 > 0, c3 > 0 and c1·c2 > c3. No eigenvalue solver needed.
  function decaysFaster([G, R, F], p, rate) {
    const q = 1 + p.a * p.h * G;
    const eat = (p.a * G) / q, eatSlope = p.a / (q * q);
    const J = [
      [p.r * (1 - (2 * G) / p.K) - eatSlope * R + rate, -eat, 0],
      [p.e * eatSlope * R, p.e * eat - p.m - p.b * F + rate, -p.b * R],
      [0, p.f * p.b * F, p.f * p.b * R - p.d + rate],
    ];
    const minor = (i, j) => J[i][i] * J[j][j] - J[i][j] * J[j][i];
    const det =
      J[0][0] * (J[1][1] * J[2][2] - J[1][2] * J[2][1]) -
      J[0][1] * (J[1][0] * J[2][2] - J[1][2] * J[2][0]) +
      J[0][2] * (J[1][0] * J[2][1] - J[1][1] * J[2][0]);
    const c1 = -(J[0][0] + J[1][1] + J[2][2]), c2 = minor(0, 1) + minor(0, 2) + minor(1, 2), c3 = -det;
    return c1 > 0 && c3 > 0 && c1 * c2 > c3;
  }

  // Extinction is read from the run's last quarter (its maximum, so a deep trough does not count);
  // stable vs oscillation is decided on the equilibrium the run circles, not on a window of the run.
  // ponytail: local analysis only; a stable equilibrium beside a separate limit cycle would read as stable.
  function classify(run, p) {
    const tails = [run.G, run.R, run.F].map((xs) => xs.slice(Math.floor((xs.length * 3) / 4)));
    const extinct = NAMES.filter((_, i) => max(tails[i]) < EXTINCT_BELOW);
    if (extinct.length) return { kind: 'extinction', extinct };
    const centre = tails.map(mean);
    const near = equilibria(p).sort((x, y) => Math.abs(x[0] - centre[0]) - Math.abs(y[0] - centre[0]))[0];
    // ponytail: no interior equilibrium yet all alive means a slow decline; fall back to the run's own swing.
    if (!near) {
      const swings = tails.some((xs) => (max(xs) - min(xs)) / mean(xs) > OSCILLATION_AMPLITUDE);
      return { kind: swings ? 'oscillation' : 'stable', extinct };
    }
    return { kind: decaysFaster(near, p, SLOWEST_STABLE_DECAY) ? 'stable' : 'oscillation', extinct };
  }

  const TrophicModel = { DEFAULTS, derivatives, rk4Step, simulate, classify };
  if (typeof module === 'object' && module.exports) module.exports = TrophicModel;
  else root.TrophicModel = TrophicModel;
})(this);
