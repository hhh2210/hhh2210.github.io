// The white flash between two dark pages, slowed down. A static screenshot of either page looks fine; the problem only
// exists in between.

import { clamp, mix, ramp, during, ease } from './engine.js';
import { theme as C, film, springIn, note } from './paper.js';
import { page } from './dark-page.js';

const LIGHT = ['#ffffff', '#dddddd', '#cccccc'];
const DARK = ['#333333', '#4e4e4e', '#5c5c5c'];
const DURATION = 12;
const CLICK = 2.6;
// film seconds after the click at which each thing happens
const PAINT = 0.7;
const MAPPED = 4.4;
const VERDICT = CLICK + MAPPED + 0.5;

const SIDES = [
  { name: '修之前', x: 48, cover: false },
  { name: '先垫一层暗底', x: 652, cover: true },
];

function cursor(pen, x, y, press) {
  const c = pen.ctx;
  pen.ring(x, y, 10 + 26 * press, C.accent, 3, press > 0 ? 1 - press : 0);
  pen.alpha(1);
  c.beginPath();
  [[0, 0], [0, 27], [7, 21], [12, 32], [17, 30], [12, 19], [21, 19]].forEach(([dx, dy], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
  c.closePath();
  c.fillStyle = C.ink;
  c.fill();
  c.strokeStyle = C.card;
  c.lineWidth = 2;
  c.stroke();
}

function navigation(pen, t) {
  const after = t - CLICK;
  SIDES.forEach(({ name, x, cover }, k) => {
    const box = { x: x + 28, y: 164, w: 524, h: 290 };
    pen.card(x, 104, 580, 560, { pop: springIn(t, -1) });
    pen.text(name, x + 28, 146, { size: 24, weight: 600, color: C.ink2 });
    const waiting = after >= PAINT && after < MAPPED;
    // the new page: its own light colors until the mapping has run, or a dark sheet laid down before the first frame
    page(pen, box, (i) => (waiting ? (cover ? '#333333' : LIGHT[i]) : DARK[i]), waiting ? (cover ? '#4a4a4a' : '#1a1a1a') : '#e8e6df');
    const away = ramp(t, CLICK + 0.5, 0.5);
    const come = ramp(t, 1, 1.1);
    if (away < 1) pen.group({ alpha: come * (1 - away) }, () => cursor(pen, mix(box.x + 420, box.x + 88, come), mix(box.y + 280, box.y + 88, come), clamp((t - CLICK) / 0.45)));

    // what the reader saw, as a strip of time
    const [x0, w, y] = [x + 28, 524, 540];
    const q = clamp((after + 0.6) / (MAPPED + 1.6));
    const X = (s) => x0 + (w * (s + 0.6)) / (MAPPED + 1.6);
    pen.text('屏幕上看到的', x0, y - 26, { size: 20, color: C.ink3 });
    pen.bar(x0, y, w, 46, C.faint);
    // fades at the end, so the next loop starts with an empty strip
    pen.group({ alpha: 1 - ramp(t, DURATION - 0.7, 0.6) }, () => {
      pen.bar(x0, y, w * q, 46, DARK[0]);
      const white = clamp(after, PAINT, MAPPED);
      if (!cover && after > PAINT) {
        pen.bar(X(PAINT), y + 1.5, X(white) - X(PAINT), 43, '#ffffff');
        pen.text('白屏', (X(PAINT) + X(MAPPED)) / 2, y + 31, { size: 21, weight: 600, align: 'center', color: C.accent, alpha: ramp(t, CLICK + 2.2, 0.4) });
      }
      if (after > -0.6 && q < 1) pen.bar(x0 + w * q - 1.5, y - 6, 3, 58, C.accent);
      pen.text('点击', X(0), y + 74, { size: 18, align: 'center', color: C.ink3, alpha: ramp(t, CLICK, 0.2) });
      const late = ramp(t, VERDICT + 0.2 * k, 0.4, ease.out);
      pen.chip(cover ? '一直是暗的' : '闪了一下白', x0 + w, y + 88, { tone: cover ? 'accent' : 'quiet', align: 'right', size: 20, weight: 600, mono: false, alpha: late, pop: ease.back(late) });
    });
  });
  pen.group({ alpha: during(t, 0.3, DURATION, 0.3, 0.3) }, () => note(pen, '示意，时间经过放慢'));
}

export default film({
  duration: DURATION,
  poster: 5.5,
  scenes: [{ from: 0, to: DURATION, draw: navigation }],
  captions: [
    { from: 0.3, to: 2.7, text: '暗色 页面 上，*点 一个 链接*。' },
    { from: 3.1, to: 6.8, text: '新页面 先 *白 一下*，才 轮到 变暗。' },
    { from: 7.3, to: 11.4, text: '截图 *看不出* 这个 问题，得 *动起来* 看。' },
  ],
});
