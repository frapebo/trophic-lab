// How the world is shown: pixel-art sprites, which pose an animal takes, how many steps a frame runs. No DOM.
// Classic script, not an ES module: index.html loads it from file://, node --test requires it.
(function (root) {
  // One character per pixel, '.' transparent. Animals face right; the page mirrors them when they head left.
  const PALETTE = {
    g: '#8fbb74', G: '#5f8f4e', // grass
    r: '#8a77a6', p: '#e3a0a8', // rabbit fur, nose
    o: '#c8642f', w: '#fff6e8', // fox fur, tail tip
    k: '#3a3434', // eyes, legs
    b: '#8a5a33', B: '#c4955e', // fox barrier: rails, posts
    s: '#b5aea3', S: '#7b746b', // wall: stone, mortar
  };
  // Canvas colours: the world's bare ground, the chart's paper and labels, and one chart series per population,
  // each in the colour of its sprite so the chart and the world read as one.
  const THEME = {
    ground: '#e9e1cc', paper: '#fbf9f4', ink: '#5e6b60', grid: '#e4ded0',
    series: { G: PALETTE.G, R: PALETTE.r, F: PALETTE.o },
  };
  const SPRITES = {
    grass: [['gGggg', 'ggggG', 'gGggg', 'gggGg', 'Ggggg']],
    fence: [['B.B.B', 'bbbbb', 'B.B.B', 'bbbbb', 'B.B.B']], // see-through: the grass below shows
    wall: [['sssSs', 'SSSSS', 'sSsss', 'SSSSS', 'sssSs']],
    rabbit: [
      ['.....r.r', '.....r.r', '..rrrrrr', '.rrrrrkr', 'rrrrrrrp', '.rrrrrr.', '.k...k..'],
      ['.....r.r', '.....r.r', '..rrrrrr', '.rrrrrkr', 'rrrrrrrp', '.rrrrrr.', '..k.k...'],
    ],
    fox: [
      ['........o.o', '........oko', 'ww.....oook', 'oooooooooo.', '.ooooooooo.', '..k.....k..'],
      ['........o.o', '........oko', 'ww.....oook', 'oooooooooo.', '.ooooooooo.', '...k...k...'],
    ],
  };
  const SPEED = { min: 1, max: 120, initial: 10 }; // world steps per second; the old fixed pace was ~120
  const STRIDE = 2; // world steps per animation frame
  const MAX_MS = 250; // a stalled tab catches up at most this much time

  // Frame alternates with the world clock, offset by position in the list so a herd does not march in step.
  function pose(a, index, tick) {
    return { frame: (Math.floor(tick / STRIDE) + index) & 1, flip: Math.cos(a.heading) < 0 };
  }

  // Whole steps due after dtMs at stepsPerSecond; the fraction carries over in clock.
  function pace(clock, dtMs, stepsPerSecond) {
    clock.carry = (clock.carry || 0) + (Math.min(dtMs, MAX_MS) * stepsPerSecond) / 1000;
    const n = Math.floor(clock.carry + 1e-9);
    clock.carry -= n;
    return n;
  }

  const Sprites = { PALETTE, THEME, SPRITES, SPEED, pose, pace };
  if (typeof module === 'object' && module.exports) module.exports = Sprites;
  else root.Sprites = Sprites;
})(this);
