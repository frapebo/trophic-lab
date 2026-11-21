# trophic-lab

An interactive simulator of a three-level food chain: grass, rabbits and foxes.
Move the parameters and watch whether the populations settle into a stable system.

## Status

Empty scaffold. The simulator is being built through the factoria lane (see the issues).

## Planned shape

- A single static page (`index.html`): native sliders and a Canvas 2D chart. No build step, no dependencies.
- A pure JavaScript model module (the equations and the integrator), tested with `node --test`.

Agents: see [AGENTS.md](AGENTS.md).
