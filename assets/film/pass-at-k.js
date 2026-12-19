// Why pass@k can tell two stories. There is no experiment behind this film: each problem is given a made-up chance p of
// being solved in one try, and everything else is exact arithmetic, 1 - (1 - p)^k. The film says so on screen.

import { clamp, mix, ramp, during, ease, blend } from './engine.js';
import { theme as C, film, springIn, note } from './paper.js';
import { rng } from './rng.js';

const N = 60;
const K = 256;
const BASE = C.blue;
const TUNED = C.accent;

/* ---------- two sets of problems ---------- */

const spread = (r, lo, hi) => Math.exp(mix(Math.log(lo), Math.log(hi), r()));

// Focus: training makes likely answers likelier and lets unlikely ones go. The numbers are set so that the gap at
// k = 128 is about 9 points, the size Yue et al. report on Minerva.
const focus = (() => {
  const r = rng(4);
  const base = Array.from({ length: N }, () => spread(r, 0.002, 0.6)).sort((a, b) => b - a);
  return { base, tuned: base.map((p) => (p > 0.07 ? Math.min(0.97, p * 1.5 + 0.25) : p * 0.5)) };
})();
// Expansion: tasks the base model never solves, however often it tries.
const beyond = (() => {
  const r = rng(9);
  return { base: new Array(N).fill(0), tuned: Array.from({ length: N }, () => mix(0.35, 0.98, r())).sort((a, b) => b - a) };
})();

const solved = (p, k) => 1 - (1 - p) ** k;
const passAt = (ps, k) => ps.reduce((s, p) => s + solved(p, k), 0) / N;
const crossing = (() => {
  let k = 1;
  while (passAt(focus.base, k) < passAt(focus.tuned, k)) k *= 1.01;
  return k;
})();

/* ---------- drawing ---------- */

/** One dot per problem, filled by its chance of having been solved at least once in k tries. */
function grid(pen, ps, k, x, color, title, t, from) {
  pen.card(x, 112, 272, 500, { pop: springIn(t, from) });
  pen.text(title, x + 24, 156, { size: 24, weight: 600, color });
  ps.forEach((p, i) => {
    const cx = x + 43 + (i % 6) * 37.4;
    const cy = 194 + Math.floor(i / 6) * 34;
    const q = solved(p, k);
    pen.ring(cx, cy, 11.5, blend(C.hair, color, q), 1.6);
    pen.dot(cx, cy, 11.5 * Math.sqrt(q), color, 0.35 + 0.65 * q);
  });
  pen.text(`${Math.round(100 * passAt(ps, k))}%`, x + 24, 580, { size: 46, weight: 700, color });
  pen.text('会做', x + 248, 578, { size: 20, color: C.ink3, align: 'right' });
}

function chart(pen, set, k, { x, y, w, h, title, mark = 0, big = true }) {
  const X = (v) => x + (w * Math.log(v)) / Math.log(K);
  const Y = (v) => y + h * (1 - v);
  pen.line([[x, y + h], [x + w, y + h]], C.hair, 1.4);
  pen.line([[x, Y(0.5)], [x + w, Y(0.5)]], C.hair, 1.2, { dash: [2, 6] });
  [1, 4, 16, 64, 256].forEach((v) => {
    pen.bar(X(v) - 0.6, y + h, 1.2, 7, C.hair);
    pen.text(String(v), X(v), y + h + 28, { size: 17, color: C.ink3, align: 'center' });
  });
  pen.text(title, x, y - 24, { size: 20, weight: 600, color: C.ink2 });
  if (big) pen.text('采样次数 k', x + w, y + h + 54, { size: 17, color: C.ink3, align: 'right' });
  [[set.base, BASE, '基座'], [set.tuned, TUNED, 'RL 后']].forEach(([ps, color, name], i) => {
    const points = [];
    for (let g = 0; g <= 90; g++) {
      const v = Math.min(k, K ** (g / 90));
      points.push([X(v), Y(passAt(ps, v))]);
      if (v >= k) break;
    }
    const [px, py] = points.at(-1);
    pen.line(points, color, 4.5);
    pen.glow(px, py, 16, color, 0.35);
    pen.dot(px, py, 6, color);
    const other = passAt(i ? set.base : set.tuned, k);
    const v = passAt(ps, k);
    // clear of the chart's title at the top left and of the ticks at the bottom
    const above = v < 0.1 || (v >= other && !(v > 0.88 && px < x + 260));
    pen.text(name, clamp(px, x + 4, x + w - 46), py + (above ? -16 : 30), { size: 19, weight: 600, color });
  });
  if (mark > 0) {
    const [cx, cy] = [X(crossing), Y(passAt(focus.base, crossing))];
    pen.ring(cx, cy, mix(34, 15, ease.out(clamp(mark))), C.ink, 2.5, mark);
  }
}

/* ---------- scenes ---------- */

const AT = { focus: [0, 12.4], beyond: [12.4, 19.8], both: [19.8, 25] };
const DURATION = 25;
// k runs on a log clock, so the early tries, where most happens, get their share of time
const tries = (t, from, len) => K ** ease.inOut(clamp((t - from) / len));

function act(set, [from, to], start, length, { mark } = {}) {
  return (pen, t) => pen.group({ alpha: during(t, from, to, 0.45, 0.4) }, () => {
    const k = tries(t, start, length);
    grid(pen, set.base, k, 48, BASE, '基座模型', t, from);
    grid(pen, set.tuned, k, 340, TUNED, 'RL 后', t, from + 0.07);
    pen.card(632, 112, 600, 500, { pop: springIn(t, from + 0.14) });
    pen.chip(`k = ${Math.round(k)}`, 1200, 152, { tone: 'raised', align: 'right', size: 24, weight: 600 });
    chart(pen, set, k, { x: 676, y: 214, w: 510, h: 320, title: 'pass@k：k 次里至少对一次', mark: mark && k >= crossing ? ramp(t, start + length * 0.5, 0.5) : 0 });
    note(pen, '示意：题目难度是编的，曲线按 1 − (1 − p)ᵏ 精确计算，不是论文数据');
  });
}

function both(pen, t) {
  const [from, to] = AT.both;
  pen.group({ alpha: during(t, from, to, 0.45, 0.45) }, () => {
    [[focus, '第一批题', 48, '看起来只是“更专注”'], [beyond, '第二批题', 652, '看起来是“学会了新东西”']].forEach(([set, title, x, verdict], i) => {
      pen.card(x, 112, 580, 500, { pop: springIn(t, from + 0.08 * i) });
      chart(pen, set, K, { x: x + 44, y: 190, w: 470, h: 290, title, big: false });
      const q = ramp(t, from + 0.9 + 0.5 * i, 0.4, ease.out);
      pen.chip(verdict, x + 290, 574, { tone: i ? 'accent' : 'blue', align: 'center', size: 22, weight: 600, mono: false, alpha: q, pop: ease.back(q) });
    });
    note(pen, '示意，不是论文数据');
  });
}

export default film({
  duration: DURATION,
  poster: 11,
  scenes: [
    { from: AT.focus[0], to: AT.focus[1], draw: act(focus, AT.focus, 3.2, 6.6, { mark: true }) },
    { from: AT.beyond[0], to: AT.beyond[1], draw: act(beyond, AT.beyond, 14, 3.6) },
    { from: AT.both[0], to: AT.both[1], draw: both },
  ],
  captions: [
    { from: 0.4, to: 3, text: '60 道题，每题 采样 *k 次*，对 一次 就算 *会*。' },
    { from: 3.4, to: 6, text: '只试 一次，*RL 后* 的 模型 明显 *领先*。' },
    { from: 6.4, to: 12, text: '多试 几次，*基座* 慢慢 追上，最后 *反超*。' },
    { from: 12.8, to: 19.4, text: '换 一批题：基座 试 多少次 都是 *零*。' },
    { from: 20.2, to: 24.6, text: '同一个 指标，换批题 就是 *相反* 的 结论。' },
  ],
});
