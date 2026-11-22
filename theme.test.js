const test = require('node:test');
const assert = require('node:assert/strict');
const { PALETTE, THEME } = require('./sprites.js');

// WCAG relative luminance and contrast ratio of two '#rrggbb' colours.
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

test('each chart series has the colour of its sprite', () => {
  assert.equal(THEME.series.G, PALETTE.G, 'grass');
  assert.equal(THEME.series.R, PALETTE.r, 'rabbit fur');
  assert.equal(THEME.series.F, PALETTE.o, 'fox fur');
});

test('chart series stand out from the chart background and from one another', () => {
  const keys = ['G', 'R', 'F'];
  for (const k of keys) {
    const c = contrast(THEME.series[k], THEME.paper);
    assert.ok(c >= 3, `${k}: ${c.toFixed(2)}:1`);
  }
  for (const a of keys) for (const b of keys) {
    if (a >= b) continue;
    const d = Math.hypot(...rgb(THEME.series[a]).map((v, i) => v - rgb(THEME.series[b])[i]));
    assert.ok(d >= 80, `${a}/${b}: distance ${d.toFixed(0)}`);
  }
});

test('chart labels are readable on the chart background', () => {
  const c = contrast(THEME.ink, THEME.paper);
  assert.ok(c >= 4.5, `${c.toFixed(2)}:1`);
});
