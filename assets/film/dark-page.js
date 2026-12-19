// A mock web page with three layers of background, shared by the two Semantic Dark films.

import { theme as C } from './paper.js';

/** Paint the page in a window. `shade(k)` gives the color of layer k: 0 the page, 1 the side panel, 2 the card. */
export function page(pen, { x, y, w, h }, shade, ink) {
  const fill = (px, py, pw, ph, r, color) => {
    pen.alpha(1);
    pen.box(px, py, pw, ph, r);
    pen.ctx.fillStyle = color;
    pen.ctx.fill();
  };
  fill(x, y, w, h, 14, shade(0));
  fill(x + w * 0.05, y + h * 0.1, w * 0.25, h * 0.8, 10, shade(1));
  fill(x + w * 0.35, y + h * 0.4, w * 0.6, h * 0.5, 10, shade(2));
  const line = (px, py, pw, a = 0.8) => pen.line([[px, py], [px + pw, py]], ink, 7, { alpha: a });
  line(x + w * 0.35, y + h * 0.15, w * 0.42);
  line(x + w * 0.35, y + h * 0.23, w * 0.56, 0.4);
  line(x + w * 0.35, y + h * 0.3, w * 0.48, 0.4);
  [0.2, 0.3, 0.4, 0.5].forEach((v, i) => line(x + w * 0.085, y + h * v, w * (i ? 0.13 : 0.17), i ? 0.4 : 0.8));
  line(x + w * 0.4, y + h * 0.5, w * 0.3);
  line(x + w * 0.4, y + h * 0.59, w * 0.48, 0.4);
  line(x + w * 0.4, y + h * 0.67, w * 0.42, 0.4);
  pen.alpha(1);
  pen.box(x, y, w, h, 14);
  pen.ctx.strokeStyle = C.hair;
  pen.ctx.lineWidth = 1.5;
  pen.ctx.stroke();
}

/** Run `fn` with drawing limited to a rectangle. */
export function within(pen, { x, y, w, h }, fn) {
  if (w <= 0 || h <= 0) return;
  pen.ctx.save();
  pen.ctx.beginPath();
  pen.ctx.rect(x, y, w, h);
  pen.ctx.clip();
  fn();
  pen.ctx.restore();
}
