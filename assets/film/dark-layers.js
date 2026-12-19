// Three greys under two dark mappings. The colors are the ones in the post's table.

import { mix, ramp, during, ease, blend } from './engine.js';
import { theme as C, film, springIn } from './paper.js';
import { page, within } from './dark-page.js';

const LIGHT = ['#ffffff', '#dddddd', '#cccccc'];
const MAPS = [
  { name: '原来的映射', dark: ['#1f1f1f', '#232323', '#252525'], x: 48 },
  { name: 'WebKit 公开函数', dark: ['#333333', '#4e4e4e', '#5c5c5c'], x: 652 },
];
const INK = ['#1a1a1a', '#e8e6df'];
const DURATION = 15;
const WIPE = 3.2;
const BACK = 13.8;

const grey = (hex) => parseInt(hex.slice(1, 3), 16);

function windows(pen, t) {
  MAPS.forEach(({ name, dark, x }, k) => {
    const box = { x: x + 28, y: 164, w: 524, h: 290 };
    // a blind that comes down over the light page and goes up again at the end of the loop
    const q = ramp(t, WIPE + 0.15 * k, 1.3) * (1 - ramp(t, BACK, 1));
    pen.card(x, 104, 580, 560, { pop: springIn(t, -1) });
    pen.text(name, x + 28, 146, { size: 24, weight: 600, color: C.ink2 });
    page(pen, box, (i) => LIGHT[i], INK[0]);
    within(pen, { ...box, h: box.h * q }, () => page(pen, box, (i) => dark[i], INK[1]));
    if (q > 0 && q < 1) pen.line([[box.x, box.y + box.h * q], [box.x + box.w, box.y + box.h * q]], C.accent, 3);

    // where the three layers sit on a ruler of lightness from black to a mid grey
    const ruler = during(t, WIPE + 1.6, BACK + 0.3, 0.5, 0.4);
    pen.group({ alpha: ruler }, () => {
      const [x0, x1, y] = [x + 28, x + 552, 590];
      const X = (hex) => mix(x0, x1, (grey(hex) - 20) / 90);
      pen.line([[x0, y], [x1, y]], C.hair, 2);
      dark.forEach((hex, i) => {
        const out = ramp(t, WIPE + 1.7 + 0.25 * i, 0.7, ease.back);
        const px = mix(x0, X(hex), out);
        pen.dot(px, y, 15, hex);
        pen.ring(px, y, 15, C.card, 3);
      });
      pen.text(dark.join('   '), x0, 640, { size: 20, mono: true, color: C.ink2 });
      const span = grey(dark[2]) - grey(dark[0]);
      const late = ramp(t, WIPE + 3, 0.4, ease.out);
      pen.chip(`最深到最浅${k ? '相差' : '只差'} ${span} 级灰`, x1, 508, { tone: k ? 'accent' : 'quiet', align: 'right', size: 20, weight: 600, mono: false, alpha: late, pop: ease.back(late) });
    });
    const hex = 1 - ramp(t, WIPE, 0.3) + ramp(t, BACK + 0.7, 0.4);
    pen.text(LIGHT.join('   '), x + 28, 500, { size: 20, mono: true, color: blend(C.card, C.ink2, hex), alpha: hex });
  });
}

export default film({
  duration: DURATION,
  poster: 9,
  scenes: [{ from: 0, to: DURATION, draw: windows }],
  captions: [
    { from: 0.3, to: 2.8, text: '同一个 页面，*三层 灰*。' },
    { from: 3.4, to: 7.8, text: '原来的 算法：变暗 之后 *糊成 一团*。' },
    { from: 8.2, to: 13.4, text: 'WebKit 的 函数：三层 还 *分得开*。' },
  ],
});
