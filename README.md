# trophic-lab

An interactive simulator of a three-level food chain: grass, rabbits and foxes.
Move the parameters and watch whether the populations settle into a stable system.

## Use

Open `index.html` by double click. Move a slider: the chart and the verdict (stable, extinction, oscillation) redraw.

## Shape

- `index.html` — native sliders and a Canvas 2D chart. No build step, no dependencies.
- `model.js` — the equations, a fixed-step RK4 integrator and the verdict; no DOM. A classic script (not an ES module,
  which would not load from `file://`): the page loads it with `<script src>`, `node --test` with `require`.
- `model.test.js` — `node --test`.

Agents: see [AGENTS.md](AGENTS.md).
