// The look of the films inside the site's own posts: its paper, ink and terracotta, with Inter and the system's Chinese
// sans. The sheet is 1280 x 720, so that 22-unit text is still about 12 px in the 720 px reading column.

import { ramp, ease } from './engine.js';

export const SIZE = [1280, 720];

export const theme = {
  sans: "Inter, 'PingFang SC', 'Noto Sans CJK SC', 'Microsoft YaHei', sans-serif",
  mono: "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace",
  paper: '#f3f0e7',
  ink: '#141413',
  ink2: '#3d3c38',
  ink3: '#6f6d66',
  hair: '#c4c0b3',
  faint: '#e2ded2',
  card: '#fffefb',
  cardEdge: '#e6e2d6',
  accent: '#c6613f',
  blue: '#2f6f9f',
  red: '#b8322a',
  green: '#4f7a4a',
  chip: {
    accent: ['#f7e4da', '#a84c2d'],
    blue: ['#dfeaf2', '#24597f'],
    quiet: ['#efece2', '#6f6d66'],
    raised: ['#fffefb', '#141413'],
  },
  caption: { x: 48, y: 30, h: 56, size: 26 },
};

export const fonts = ['500 22px Inter', '600 22px Inter', '700 26px Inter'];

/** Paper with three soft lights that drift. Each makes whole turns in one loop, so the film has no seam. */
export function backdrop(pen, t, duration) {
  const turn = (n, shift = 0) => Math.sin((2 * Math.PI * n * t) / duration + shift);
  pen.alpha(1);
  pen.ctx.fillStyle = theme.paper;
  pen.ctx.fillRect(0, 0, pen.w, pen.h);
  pen.glow(1010 + 40 * turn(2), 200 + 30 * turn(1, 1.6), 400, '#e9a27f', 0.3, theme.paper);
  pen.glow(250 + 45 * turn(1, 1.6), 610 + 25 * turn(2), 380, '#b9c79a', 0.3, theme.paper);
  pen.glow(760 + 50 * turn(1, 1), 680, 300, '#e8cd8a', 0.28, theme.paper);
}

/** Put scenes and captions together into a film that engine.js can play. */
export function film({ duration, poster, scenes, captions }) {
  return {
    theme,
    fonts,
    size: SIZE,
    duration,
    poster,
    draw(pen, t) {
      backdrop(pen, t, duration);
      scenes.forEach((s) => t >= s.from && t < s.to && s.draw(pen, t));
      captions.forEach((c) => t >= c.from && pen.caption(t, c));
    },
  };
}

/** A small note in the bottom right corner, for what a reader must know about the picture. */
export const note = (pen, str) => pen.text(str, pen.w - 48, pen.h - 22, { size: 18, color: theme.ink3, align: 'right' });

/** Wrap Latin text to a width. */
export function wrap(pen, str, width, style) {
  const lines = [''];
  str.split(' ').forEach((word) => {
    const longer = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (pen.measure(longer, style) > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = longer;
  });
  return lines;
}

export const springIn = (t, at, len = 0.5) => ramp(t, at, len, ease.back);
