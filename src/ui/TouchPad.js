/**
 * Commandes tactiles : croix directionnelle + boutons A (parler / valider) et B (menu / retour).
 * Affichées automatiquement sur les écrans tactiles, par-dessus le jeu.
 * Dans un dialogue ou un menu, A et B envoient "valider" / "retour" à l'interface.
 */
import { el, layer, uiAction } from './dom.js';

export const touch = { dir: null, a: false, b: false };

export const isTouchDevice = () => window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;

let mounted = false;

export function mountTouchPad() {
  if (mounted || !isTouchDevice()) return;
  mounted = true;
  const l = layer('touch');
  const dirBtn = (dir, label) => {
    const b = el('button', { class: `tp-dir tp-${dir}`, 'aria-label': dir }, label);
    const down = (e) => {
      e.preventDefault();
      if (uiAction(dir)) return; // navigation dans un menu
      touch.dir = dir;
    };
    const up = (e) => { e.preventDefault(); if (touch.dir === dir) touch.dir = null; };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
    return b;
  };
  const actionBtn = (name, label, uiName) => {
    const b = el('button', { class: `tp-btn tp-${name}` }, label);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (uiAction(uiName)) return;
      touch[name] = true;
    });
    return b;
  };
  l.append(
    el('div', { class: 'touchpad' },
      el('div', { class: 'tp-cross' }, dirBtn('up', '▲'), dirBtn('left', '◀'), dirBtn('right', '▶'), dirBtn('down', '▼')),
      el('div', { class: 'tp-actions' }, actionBtn('b', 'B', 'back'), actionBtn('a', 'A', 'ok'))),
  );
}

export function showTouchPad(visible) {
  const l = document.querySelector('#ui .layer[data-name="touch"]');
  if (l) l.style.display = visible ? '' : 'none';
}

/** Lit et remet à zéro un appui sur A ou B. */
export function consume(name) {
  const v = touch[name];
  touch[name] = false;
  return v;
}
