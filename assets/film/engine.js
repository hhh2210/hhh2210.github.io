// A tiny engine for explainer films on one <canvas>.
//
// A film is a pure function of time: draw(pen, t) paints the whole frame for second t and keeps no state between frames.
// That makes seeking, looping, pausing and exporting the same operation, and any frame can be checked on its own.
// Frames are laid out on a 1920 x 1080 sheet unless the film sets its own `size`; a smaller sheet makes everything on it
// larger on the page. The pen scales the sheet to the canvas's real pixels.

export const W = 1920;
export const H = 1080;

/* ---------- time and easing ---------- */

export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const mix = (a, b, q) => a + (b - a) * q;

export const ease = {
  linear: (q) => q,
  in: (q) => q ** 3,
  out: (q) => 1 - (1 - q) ** 3,
  inOut: (q) => (q < 0.5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2),
  // overshoots by about 10% and settles: the "spring" of every card, chip and node
  back: (q) => 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2,
};

/** Progress of a move that starts at `at` and takes `len` seconds: 0 before it, 1 after it, eased in between. */
export const ramp = (t, at, len, fn = ease.inOut) => fn(clamp((t - at) / len));

/** Visible between `from` and `to`, with a soft start and end. */
export const during = (t, from, to, fadeIn = 0.45, fadeOut = 0.4) =>
  ramp(t, from, fadeIn, ease.out) * (1 - ramp(t, to - fadeOut, fadeOut));

/* ---------- color ---------- */

const rgbOf = new Map();
export function rgb(hex) {
  let c = rgbOf.get(hex);
  if (!c) {
    c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    rgbOf.set(hex, c);
  }
  return c;
}
export const rgba = (hex, a) => `rgba(${rgb(hex).join(',')},${a})`;
export function blend(a, b, q) {
  const A = rgb(a);
  const B = rgb(b);
  return '#' + A.map((v, i) => Math.round(mix(v, B[i], clamp(q))).toString(16).padStart(2, '0')).join('');
}
export const isDark = (hex) => rgb(hex).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0) < 150;

/* ---------- the pen ---------- */

const INVISIBLE = 0.003;

export class Pen {
  constructor(ctx, theme, [w, h] = [W, H]) {
    this.ctx = ctx;
    this.w = w;
    this.h = h;
    this.theme = theme;
    this.base = 1;
    this.scale = 1;
    this.widths = new Map();
  }

  begin(scale) {
    this.scale = scale;
    this.base = 1;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
  }

  /** Draw `fn` as one group: its opacity multiplies into everything inside, and it can spring around a center. */
  group({ alpha = 1, zoom = 1, cx = this.w / 2, cy = this.h / 2, dx = 0, dy = 0 }, fn) {
    if (alpha <= INVISIBLE) return;
    const outer = this.base;
    this.ctx.save();
    this.base = outer * clamp(alpha);
    if (zoom !== 1 || dx || dy) {
      this.ctx.translate(cx + dx, cy + dy);
      this.ctx.scale(zoom, zoom);
      this.ctx.translate(-cx, -cy);
    }
    fn();
    this.ctx.restore();
    this.base = outer;
  }

  alpha(a) {
    this.ctx.globalAlpha = this.base * clamp(a);
    return a > INVISIBLE;
  }

  // canvas shadows ignore the transform, so blur and offset carry the scale themselves
  shadow(blur, dy, color) {
    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = blur * this.scale;
    this.ctx.shadowOffsetY = dy * this.scale;
  }
  noShadow() { this.ctx.shadowColor = 'transparent'; }

  dot(x, y, r, color, a = 1) {
    if (r <= 0 || !this.alpha(a)) return;
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fill();
  }

  ring(x, y, r, color, width, a = 1) {
    if (r <= 0 || !this.alpha(a)) return;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.stroke();
  }

  /** A round light that fades out toward `edge`; give the background's color for a tighter falloff. */
  glow(x, y, r, color, a, edge = color) {
    if (!this.alpha(1) || a <= INVISIBLE) return;
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(1, rgba(edge, 0));
    this.ctx.fillStyle = g;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fill();
  }

  bar(x, y, w, h, color, a = 1) {
    if (w <= 0 || !this.alpha(a)) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  line(points, color, width, { alpha = 1, dash } = {}) {
    if (!this.alpha(alpha)) return;
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    if (dash) c.setLineDash(dash);
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    if (dash) c.setLineDash([]);
  }

  /** Add an S-curve from (x0, y0) to (x1, y1) to the current path, up to the fraction `q` of its length. */
  traceEdge(x0, y0, x1, y1, q = 1) {
    const m = (x0 + x1) / 2;
    this.ctx.moveTo(x0, y0);
    if (q >= 1) {
      this.ctx.bezierCurveTo(m, y0, m, y1, x1, y1);
      return;
    }
    // de Casteljau: the first part of a cubic is itself a cubic, so a growing edge costs one curve and no sampling
    const ax = mix(x0, m, q);
    const bx = mix(ax, m, q);
    const cx = mix(m, x1, q);
    const by = mix(y0, mix(y0, y1, q), q);
    const cy = mix(mix(y0, y1, q), y1, q);
    const dx = mix(m, cx, q);
    this.ctx.bezierCurveTo(ax, y0, bx, by, mix(bx, dx, q), mix(by, cy, q));
  }

  /** Stroke many edges [x0, y0, x1, y1, q] of one style as a single path. */
  edges(list, color, width, { alpha = 1, dash } = {}) {
    if (!list.length || !this.alpha(alpha)) return;
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    if (dash) c.setLineDash(dash);
    c.beginPath();
    list.forEach((e) => this.traceEdge(...e));
    c.stroke();
    if (dash) c.setLineDash([]);
  }

  font({ size = 20, weight = 500, mono = false }) {
    return `${weight} ${size}px ${mono ? this.theme.mono : this.theme.sans}`;
  }

  measure(str, style) {
    const font = this.font(style);
    const key = font + str;
    let w = this.widths.get(key);
    if (w == null) {
      this.ctx.font = font;
      w = this.ctx.measureText(str).width;
      if (this.widths.size > 4000) this.widths.clear();
      this.widths.set(key, w);
    }
    return w;
  }

  text(str, x, y, { color = this.theme.ink, alpha = 1, align = 'left', ...style } = {}) {
    if (!this.alpha(alpha)) return;
    this.ctx.font = this.font(style);
    this.ctx.fillStyle = color;
    this.ctx.textAlign = align;
    this.ctx.textBaseline = 'alphabetic';
    this.ctx.fillText(str, x, y);
  }

  box(x, y, w, h, r) {
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, w, h, r);
  }

  /** A floating white card. `pop` runs 0 to 1 (and a little past it) as the card springs in. */
  card(x, y, w, h, { alpha = 1, pop = 1, lit = 0, radius = 26 } = {}) {
    this.group({ alpha, zoom: 0.96 + 0.04 * pop, cx: x + w / 2, cy: y + h / 2, dy: 18 * (1 - pop) }, () => {
      this.alpha(1);
      this.shadow(60, 22, lit ? rgba(this.theme.accent, 0.16 + 0.22 * lit) : rgba(this.theme.ink2, 0.16));
      this.box(x, y, w, h, radius);
      this.ctx.fillStyle = this.theme.card;
      this.ctx.fill();
      this.noShadow();
      this.ctx.strokeStyle = this.theme.cardEdge;
      this.ctx.lineWidth = 1.5;
      this.ctx.stroke();
    });
  }

  /** A rounded label, centered on the line y. Returns its width so that chips can be set in a row. */
  chip(str, x, y, { tone = 'quiet', align = 'left', alpha = 1, pop = 1, swatch, ...style } = {}) {
    const s = { size: 20, weight: 500, mono: true, ...style };
    const lead = swatch ? 40 : 16;
    const w = this.measure(str, s) + lead + 16;
    const h = 36;
    const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    const [fill, ink] = this.theme.chip[tone];
    this.group({ alpha, zoom: 0.85 + 0.15 * pop, cx: left + w / 2, cy: y }, () => {
      this.alpha(1);
      if (tone === 'raised') this.shadow(16, 6, rgba(this.theme.ink2, 0.18));
      this.box(left, y - h / 2, w, h, h / 2);
      this.ctx.fillStyle = fill;
      this.ctx.fill();
      this.noShadow();
      if (swatch) this.dot(left + 22, y, 7, swatch);
      this.text(str, left + lead, y + s.size * 0.35, { ...s, color: ink });
    });
    return w;
  }

  /** An agent: a small white card with a colored dot that fills like a clock while the agent works on a step. */
  agent(x, y, color, { alpha = 1, zoom = 1, progress = 1 } = {}) {
    if (alpha <= INVISIBLE) return;
    const c = this.ctx;
    const w = 38 * zoom;
    const h = 26 * zoom;
    const r = 7 * zoom;
    this.alpha(alpha);
    this.shadow(10 * zoom, 3 * zoom, rgba(this.theme.ink2, 0.28));
    this.box(x - w / 2, y - h / 2, w, h, r);
    c.fillStyle = this.theme.card;
    c.fill();
    this.noShadow();
    if (progress >= 1) {
      this.dot(x, y, r, color, alpha);
      return;
    }
    this.ring(x, y, r - zoom, color, 2 * zoom, alpha);
    if (progress <= 0) return;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y);
    c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    c.closePath();
    c.fill();
  }

  /**
   * One sentence on a white pill at the top left. Words rise into place one after another; *marked* words come in the
   * accent color and are underlined as they land. Chinese text is split where the caption has spaces, and those spaces
   * are only drawn next to Latin letters and digits.
   */
  caption(t, { from, to, text }) {
    const out = ramp(t, to, 0.32, ease.in);
    const alpha = ramp(t, from, 0.18, ease.linear) * (1 - out);
    if (alpha <= INVISIBLE) return;
    const { x: x0, y: top, h, size } = this.theme.caption ?? { x: 96, y: 56, h: 66, size: 30 };
    const pad = size * 0.93;
    const space = size * 0.27;
    const y0 = top - 14 * out;
    const words = text.split('*').flatMap((run, k) => run.trim().split(/\s+/).filter(Boolean).map((str) => ({ str, key: k % 2 === 1 })));
    // punctuation right after a marked phrase belongs to its last word
    for (let i = words.length - 1; i > 0; i--) {
      if (/^[.,，。：；？！]$/.test(words[i].str)) words[i - 1].str += words.splice(i, 1)[0].str;
    }
    const latin = /[\x21-\x7e]/;
    const cjk = /[\u3000-\u9fff\uff00-\uffef]/;
    words.forEach((w, i) => {
      const next = words[i + 1]?.str;
      w.style = { size, weight: w.key ? 700 : 500 };
      w.w = this.measure(w.str, w.style);
      w.gap = !next || (cjk.test(w.str.at(-1)) && !latin.test(next[0])) || /[，。：；？！]$/.test(w.str) ? 0 : space;
    });
    const width = words.reduce((s, w) => s + w.w + w.gap, 2 * pad);
    this.group({ alpha, zoom: 0.92 + 0.08 * ramp(t, from, 0.5, ease.back), cx: x0, cy: y0 + h / 2 }, () => {
      this.alpha(1);
      this.shadow(40, 14, rgba(this.theme.ink2, 0.16));
      this.box(x0, y0, width, h, h / 2);
      this.ctx.fillStyle = this.theme.card;
      this.ctx.fill();
      this.noShadow();
      this.ctx.clip();
      let x = x0 + pad;
      const y = y0 + h / 2 + size * 0.36;
      words.forEach((w, i) => {
        const rise = ramp(t, from + 0.04 + i * 0.035, 0.4, ease.out);
        this.text(w.str, x, y + 18 * (1 - rise), { ...w.style, color: w.key ? this.theme.accent : this.theme.ink, alpha: rise * 1.6 });
        if (w.key) {
          const joined = words[i + 1]?.key ? w.gap : 0;
          this.bar(x, y + 6, (w.w + joined) * ramp(t, from + 0.32 + i * 0.035, 0.3), 2.5, this.theme.accent);
        }
        x += w.w + w.gap;
      });
    });
  }
}

/* ---------- the player ---------- */

/**
 * Play a film on a canvas. It draws at the canvas's own pixel size, stops while the canvas is off screen or the tab is
 * hidden, and shows a still frame instead of moving when the reader asked for reduced motion.
 */
export async function play(canvas, film, { onFrame } = {}) {
  const size = film.size ?? [W, H];
  const pen = new Pen(canvas.getContext('2d'), film.theme, size);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = still ? film.poster : 0;
  let wanted = !still;
  let visible = false;
  let last = null;
  let raf = 0;

  const paint = () => {
    pen.begin(canvas.width / size[0]);
    film.draw(pen, t);
    onFrame?.(t, wanted);
  };
  const tick = (now) => {
    if (last != null) t = (t + Math.min(0.25, (now - last) / 1000)) % film.duration;
    last = now;
    paint();
    raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    last = null;
    if (wanted && visible) raf = requestAnimationFrame(tick);
    else paint();
  };

  await Promise.all(film.fonts.map((f) => document.fonts.load(f).catch(() => {})));

  new ResizeObserver(() => {
    const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!w || w === canvas.width) return;
    canvas.width = w;
    canvas.height = Math.round((w * size[1]) / size[0]);
    pen.widths.clear();
    paint();
  }).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    sync();
  }, { rootMargin: '100px' }).observe(canvas);

  return {
    film,
    get time() { return t; },
    get playing() { return wanted; },
    seek(s) { t = ((s % film.duration) + film.duration) % film.duration; last = null; paint(); },
    toggle(on = !wanted) { wanted = on; sync(); },
  };
}
