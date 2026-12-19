// Plays every <canvas data-film="name"> on the page. A film loads when its canvas comes near the screen; a click, Enter
// or Space pauses it, and so does the button in its caption.

import { play } from './engine.js';

const FILMS = {
  'hide-and-seek': () => import('./hide-and-seek.js'),
  'pass-at-k': () => import('./pass-at-k.js'),
  'dark-layers': () => import('./dark-layers.js'),
  'dark-flash': () => import('./dark-flash.js'),
};

async function start(canvas) {
  const { default: film } = await FILMS[canvas.dataset.film]();
  const button = canvas.closest('figure')?.querySelector('[data-film-toggle]');
  const label = (on) => button && (button.textContent = on ? '暂停' : '播放');
  const player = await play(canvas, film, { onFrame: (_, on) => label(on) });
  const toggle = () => player.toggle();
  canvas.addEventListener('click', toggle);
  if (button) {
    button.hidden = false;
    button.addEventListener('click', toggle);
  }
  canvas.player = player;
}

const near = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (!e.isIntersecting) return;
  near.unobserve(e.target);
  start(e.target);
}), { rootMargin: '400px' });
document.querySelectorAll('canvas[data-film]').forEach((c) => near.observe(c));
