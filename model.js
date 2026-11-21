// Grass–rabbits–foxes model: derivatives, fixed-step RK4, verdict. No DOM.
// Classic script, not an ES module: index.html loads it from file://, node --test requires it.
(function (root) {
  const DEFAULTS = {
    params: { r: 1, K: 10, a: 0.2, h: 0, e: 0.5, m: 0.1, b: 0.5, f: 0.5, d: 0.5 },
    initial: { G: 5, R: 2, F: 1 },
    run: { dt: 0.05, steps: 20000 },
  };
  const EXTINCT_BELOW = 1e-3;
  const OSCILLATION_AMPLITUDE = 0.05; // (max - min) / mean over the last quarter
  // Sustained only if the last quarter keeps at least this share of the third quarter's amplitude;
  // damped cycles of the defaults keep 15–85 %, a limit cycle ~100 %.
  // ponytail: decay slower than 5 % per quarter of the run reads as sustained; a longer run would resolve it.
  const SUSTAINED_RATIO = 0.95;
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

  // (max - min) / mean of xs between two fractions of its length.
  function amplitude(xs, from, to) {
    const part = xs.slice(Math.floor(xs.length * from), Math.floor(xs.length * to));
    const mean = part.reduce((a, b) => a + b, 0) / part.length;
    return (part.reduce((a, b) => Math.max(a, b)) - part.reduce((a, b) => Math.min(a, b))) / mean;
  }

  function classify(run) {
    const series = [run.G, run.R, run.F];
    const extinct = NAMES.filter((_, i) => series[i][series[i].length - 1] < EXTINCT_BELOW);
    if (extinct.length) return { kind: 'extinction', extinct };
    const oscillates = series.some((xs) => {
      const last = amplitude(xs, 0.75, 1);
      return last > OSCILLATION_AMPLITUDE && last >= SUSTAINED_RATIO * amplitude(xs, 0.5, 0.75);
    });
    return { kind: oscillates ? 'oscillation' : 'stable', extinct };
  }

  const TrophicModel = { DEFAULTS, derivatives, rk4Step, simulate, classify };
  if (typeof module === 'object' && module.exports) module.exports = TrophicModel;
  else root.TrophicModel = TrophicModel;
})(this);
