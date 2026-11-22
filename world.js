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
  const BARRIER = { none: 0, fox: 1, wall: 2 }; // per cell: fox barriers block foxes, walls block every animal
  const BLOCKS = { rabbits: [BARRIER.wall], foxes: [BARRIER.fox, BARRIER.wall] };
  const TRIES = 8; // fresh headings a blocked animal tries before staying put for this step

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

  // barriers: an optional grid to copy (Restart keeps the barriers of the world it replaces).
  function createWorld(p, initial, seed, size = DEFAULTS.size, barriers) {
    const random = rng(seed);
    const cols = Math.floor(size.width / size.cell), rows = Math.floor(size.height / size.cell);
    const grass = new Uint8Array(cols * rows).map(() => (random() < initial.grass ? 1 : 0));
    const w = {
      width: size.width, height: size.height, cell: size.cell, cols, rows, grass, random, tick: 0,
      barriers: barriers ? Uint8Array.from(barriers) : new Uint8Array(cols * rows),
      history: { t: [], G: [], R: [], F: [] },
    };
    // ponytail: rejection sampling; a world fully walled for a kind gives up after 100 tries and places it anyway.
    const spawn = (n, breed, kind) => Array.from({ length: n }, () => {
      let x, y, tries = 0;
      do { x = random() * size.width; y = random() * size.height; } while (blocked(w, kind, x, y) && ++tries < 100);
      return { x, y, heading: random() * 2 * Math.PI, energy: random() * breed };
    });
    w.rabbits = spawn(initial.rabbits, p.rabbitBreed, 'rabbits');
    w.foxes = spawn(initial.foxes, p.foxBreed, 'foxes');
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

  const cellAt = (w, c, r) => wrap(r, w.rows) * w.cols + wrap(c, w.cols);
  const blocked = (w, kind, x, y) =>
    BLOCKS[kind].includes(w.barriers[cellAt(w, Math.floor(x / w.cell), Math.floor(y / w.cell))]);

  // A step reaches at most the next cell (speed < cell). It is free if the destination does not block, and, on a
  // diagonal, neither do the two side cells: a stair-step line has no gaps at its corners.
  function free(w, kind, from, x, y) {
    const c0 = Math.floor(from.x / w.cell), r0 = Math.floor(from.y / w.cell);
    const c1 = Math.floor(x / w.cell), r1 = Math.floor(y / w.cell);
    const stops = (c, r) => BLOCKS[kind].includes(w.barriers[cellAt(w, c, r)]);
    return !stops(c1, r1) && !(c0 !== c1 && r0 !== r1 && (stops(c1, r0) || stops(c0, r1)));
  }

  // ponytail: no pathfinding; a blocked animal tries a few random headings, else waits a step and tries again.
  function move(w, a, kind, speed, cost) {
    a.energy -= cost;
    const trapped = blocked(w, kind, a.x, a.y); // a barrier was painted over it: let it walk out
    let heading = a.heading + (w.random() - 0.5) * 2 * TURN;
    for (let i = 0; i <= TRIES; i++) {
      const x = wrap(a.x + Math.cos(heading) * speed, w.width), y = wrap(a.y + Math.sin(heading) * speed, w.height);
      if (trapped || free(w, kind, a, x, y)) { Object.assign(a, { x, y, heading }); return; }
      heading = w.random() * 2 * Math.PI;
    }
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
      move(w, r, 'rabbits', SPEED.rabbits, p.rabbitCost);
      const cell = Math.floor(r.y / w.cell) * w.cols + Math.floor(r.x / w.cell);
      if (w.grass[cell]) { w.grass[cell] = 0; r.energy += p.rabbitGain; }
    }
    for (const f of w.foxes) {
      move(w, f, 'foxes', SPEED.foxes, p.foxCost);
      // ponytail: O(foxes × rabbits) nearest scan; a spatial hash if populations reach the thousands.
      let prey = null, best = REACH * REACH;
      for (const r of w.rabbits) {
        const d = r.eaten || blocked(w, 'foxes', r.x, r.y) ? Infinity : dist2(w, f, r); // a fox barrier shelters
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

  // Set every cell along the segment (world pixels) to kind; BARRIER.none erases. Off-world points are skipped.
  function paintLine(w, x0, y0, x1, y1, kind) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (w.cell / 2)) || 1;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (x < 0 || y < 0 || x >= w.width || y >= w.height) continue;
      w.barriers[cellAt(w, Math.floor(x / w.cell), Math.floor(y / w.cell))] = kind;
    }
  }

  function clearBarriers(w) { w.barriers.fill(BARRIER.none); }

  const World = { DEFAULTS, BARRIER, rng, createWorld, step, classify, paintLine, clearBarriers };
  if (typeof module === 'object' && module.exports) module.exports = World;
  else root.World = World;
})(this);
