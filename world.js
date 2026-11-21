// Grass–rabbits–foxes as individuals: a grass grid, rabbits and foxes that move, eat, breed and die. No DOM.
// Classic script, not an ES module: index.html loads it from file://, node --test requires it.
(function (root) {
  const DEFAULTS = {
    params: {
      grassGrowth: 0.02, // chance per step that a bare cell grows back
      rabbitGain: 4, rabbitCost: 0.3, rabbitBreed: 12, // energy per meal, energy spent per step, reproduction threshold
      foxGain: 8, foxCost: 0.2, foxBreed: 30,
    },
    initial: { grass: 0.5, rabbits: 80, foxes: 10 }, // grass: share of grown cells
    size: { width: 600, height: 400, cell: 10 },
  };
  const SPEED = { rabbits: 2, foxes: 3 };
  const TURN = 0.8; // max heading change per step, radians
  const REACH = 8; // a fox eats a rabbit closer than this
  const WINDOW = 500; // steps the verdict looks back over
  const SWING = 0.5; // (max - min) / mean over the window above which a population oscillates
  const NAMES = ['grass', 'rabbits', 'foxes'];

  // mulberry32: small, fast, seedable; the world's only source of randomness.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createWorld(p, initial, seed, size = DEFAULTS.size) {
    const random = rng(seed);
    const cols = Math.floor(size.width / size.cell), rows = Math.floor(size.height / size.cell);
    const grass = new Uint8Array(cols * rows).map(() => (random() < initial.grass ? 1 : 0));
    const spawn = (n, breed) => Array.from({ length: n }, () => ({
      x: random() * size.width, y: random() * size.height, heading: random() * 2 * Math.PI, energy: random() * breed,
    }));
    const w = {
      width: size.width, height: size.height, cell: size.cell, cols, rows, grass, random, tick: 0,
      rabbits: spawn(initial.rabbits, p.rabbitBreed), foxes: spawn(initial.foxes, p.foxBreed),
      history: { t: [], G: [], R: [], F: [] },
    };
    record(w);
    return w;
  }

  function record(w) {
    w.history.t.push(w.tick);
    w.history.G.push(w.grass.reduce((a, b) => a + b, 0));
    w.history.R.push(w.rabbits.length);
    w.history.F.push(w.foxes.length);
  }

  const wrap = (v, max) => ((v % max) + max) % max;

  function move(w, a, speed, cost) {
    a.heading += (w.random() - 0.5) * 2 * TURN;
    a.x = wrap(a.x + Math.cos(a.heading) * speed, w.width);
    a.y = wrap(a.y + Math.sin(a.heading) * speed, w.height);
    a.energy -= cost;
  }

  // Shortest distance squared on the torus.
  function dist2(w, a, b) {
    const dx = Math.min(Math.abs(a.x - b.x), w.width - Math.abs(a.x - b.x));
    const dy = Math.min(Math.abs(a.y - b.y), w.height - Math.abs(a.y - b.y));
    return dx * dx + dy * dy;
  }

  // Drop the dead, split those with energy to spare.
  function breed(w, list, threshold) {
    const next = [];
    for (const a of list) {
      if (a.energy <= 0) continue;
      next.push(a);
      if (a.energy > threshold) {
        a.energy /= 2;
        next.push({ x: a.x, y: a.y, heading: w.random() * 2 * Math.PI, energy: a.energy });
      }
    }
    return next;
  }

  function step(w, p) {
    for (let i = 0; i < w.grass.length; i++) if (!w.grass[i] && w.random() < p.grassGrowth) w.grass[i] = 1;
    for (const r of w.rabbits) {
      move(w, r, SPEED.rabbits, p.rabbitCost);
      const cell = Math.floor(r.y / w.cell) * w.cols + Math.floor(r.x / w.cell);
      if (w.grass[cell]) { w.grass[cell] = 0; r.energy += p.rabbitGain; }
    }
    for (const f of w.foxes) {
      move(w, f, SPEED.foxes, p.foxCost);
      // ponytail: O(foxes × rabbits) nearest scan; a spatial hash if populations reach the thousands.
      let prey = null, best = REACH * REACH;
      for (const r of w.rabbits) {
        const d = r.eaten ? Infinity : dist2(w, f, r);
        if (d < best) { best = d; prey = r; }
      }
      if (prey) { prey.eaten = true; prey.energy = 0; f.energy += p.foxGain; }
    }
    w.rabbits = breed(w, w.rabbits, p.rabbitBreed);
    w.foxes = breed(w, w.foxes, p.foxBreed);
    w.tick++;
    record(w);
    return w;
  }

  // (max - min) / mean of the last WINDOW points.
  function swing(xs) {
    const part = xs.slice(-WINDOW);
    const mean = part.reduce((a, b) => a + b, 0) / part.length;
    return (Math.max(...part) - Math.min(...part)) / mean;
  }

  function classify(h) {
    const series = [h.G, h.R, h.F];
    const extinct = NAMES.filter((_, i) => series[i].at(-1) === 0);
    if (extinct.length) return { kind: 'extinction', extinct };
    return { kind: series.some((xs) => swing(xs) > SWING) ? 'oscillation' : 'stable', extinct };
  }

  const World = { DEFAULTS, rng, createWorld, step, classify };
  if (typeof module === 'object' && module.exports) module.exports = World;
  else root.World = World;
})(this);
