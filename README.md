# trophic-lab

An interactive simulator of a three-level food chain: grass, rabbits and foxes.
Every rabbit and fox is an individual that moves, eats, breeds and dies; watch whether the populations settle,
swing, or die out.

## Use

Open `index.html` by double click. The world runs continuously: grass regrows on its grid, rabbits graze, foxes hunt.
The individual sliders apply live; the start sliders apply on Restart. The speed slider sets how many steps run per
second: it changes only how fast the world is shown, never its outcome. Pause stops the clock. Below the world, the
chart of the three populations and the verdict (stable, oscillation, extinction) over the recent steps.

Barriers: pick a tool — fox barrier (foxes cannot cross, rabbits can), wall (no animal crosses) or erase — and drag on
the world, running or paused. Restart keeps the barriers; Clear barriers removes them. Animals do not plan routes: a
blocked one tries another heading. Grass grows under barriers as anywhere else.

## Shape

- `index.html` — native sliders, a Canvas 2D world and chart. No build step, no dependencies.
- `world.js` — the world: grass grid, barrier grid, rabbits and foxes with energy, one `step`, the verdict, a seedable
  random generator; no DOM. A classic script (not an ES module, which would not load from `file://`): the page loads it with
  `<script src>`, `node --test` with `require`.
- `sprites.js` — how the world is shown: pixel-art sprites as rows of palette characters (no image files), the canvas
  colours (ground, chart paper, one chart series per population in its sprite colour), which
  animation frame and facing an animal takes, how many steps each animation frame runs. No DOM; a classic script too.
- `world.test.js`, `barriers.test.js`, `sprites.test.js`, `theme.test.js` — `node --test`, deterministic through the seed.

Agents: see [AGENTS.md](AGENTS.md).
