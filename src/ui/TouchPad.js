/**
 * Boutons de la console Game Boy : croix directionnelle, A / B, Start / Select.
 * Toujours affichés sous l'écran. Dans un dialogue ou un menu, ils envoient
 * "valider" / "retour" / les directions à l'interface ; sur la carte, ils
 * pilotent le joueur.
 *   A = parler / valider   B = retour (ne fait rien sur la carte)   Start = menu   Select = marche / course
 */
import { el, uiAction } from './dom.js';

export const touch = { dir: null, a: false, b: false, start: false, run: false };

export const isTouchDevice = () => window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;

let mounted = false;

export function mountTouchPad() {
  if (mounted) return;
  const host = document.getElementById('gb-controls');
  if (!host) return;
  mounted = true;
  const buzz = () => { try { navigator.vibrate?.(8); } catch { /* ignoré */ } };

  // --- Croix : un seul élément, la direction dépend de l'endroit touché (on peut glisser le pouce) ---
  const cross = el('div', { class: 'gbc-cross' },
    el('div', { class: 'arm h' }), el('div', { class: 'arm v' }), el('div', { class: 'hub' }),
    el('span', { class: 'mark up' }, '▲'), el('span', { class: 'mark down' }, '▼'),
    el('span', { class: 'mark left' }, '◀'), el('span', { class: 'mark right' }, '▶'));
  let current = null;
  const setDir = (dir) => {
    if (dir === current) return;
    current = dir;
    cross.className = `gbc-cross${dir ? ` dir-${dir}` : ''}`;
    if (!dir) { touch.dir = null; return; }
    buzz();
    if (uiAction(dir)) { touch.dir = null; return; } // navigation dans un menu : un appui = un cran
    touch.dir = dir;
  };
  const dirAt = (e) => {
    const r = cross.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.08) return null; // zone morte au centre
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  };
  cross.addEventListener('pointerdown', (e) => { e.preventDefault(); cross.setPointerCapture(e.pointerId); setDir(dirAt(e)); });
  cross.addEventListener('pointermove', (e) => { if (e.buttons || e.pressure > 0) setDir(dirAt(e)); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cross.addEventListener(t, () => setDir(null));

  // --- Boutons ronds A / B ---
  const round = (name, uiName) => {
    const b = el('button', { class: `gbc-btn ${name}`, 'aria-label': name.toUpperCase() });
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.classList.add('pressed');
      buzz();
      if (!uiAction(uiName)) touch[name] = true;
    });
    for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => b.classList.remove('pressed'));
    return b;
  };

  // --- Start (menu) / Select (course) ---
  const pill = (label, onPress) => {
    const b = el('button', { class: 'gbc-pill', 'aria-label': label });
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('pressed'); buzz(); onPress(b); });
    for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => b.classList.remove('pressed'));
    return el('div', { class: 'gbc-pill-wrap' }, b, el('span', { class: 'gbc-pill-lab' }, label.toUpperCase()));
  };

  host.append(el('div', { class: 'gbc' },
    cross,
    el('div', { class: 'gbc-ab' }, round('b', 'back'), round('a', 'ok'), el('span', { class: 'gbc-lab b' }, 'B'), el('span', { class: 'gbc-lab a' }, 'A')),
    el('div', { class: 'gbc-pills' },
      pill('Select', (b) => { touch.run = !touch.run; b.classList.toggle('on', touch.run); }),
      pill('Start', () => { if (!uiAction('back')) touch.start = true; }))));
}

/** Les boutons de la console restent toujours visibles (conservé pour compatibilité). */
export function showTouchPad() {}

/** Lit et remet à zéro un appui (a, b ou start). */
export function consume(name) {
  const v = touch[name];
  touch[name] = false;
  return v;
}
