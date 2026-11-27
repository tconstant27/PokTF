/**
 * Petite boîte à outils pour l'interface HTML superposée au canvas :
 * création d'éléments, calques, navigation clavier dans les menus,
 * boîte de dialogue avec effet machine à écrire.
 *
 * Commandes : flèches = déplacer, Entrée / Espace / Z = valider, Échap / X = retour.
 * Tout est aussi cliquable / tactile.
 */

const root = () => document.getElementById('ui');

/** el('div', { class: 'x', onclick }, 'texte', autreElement) */
export function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

/** Calque nommé (créé à la demande). Les calques ajoutés plus tard sont au-dessus. */
export function layer(name) {
  let l = root().querySelector(`:scope > .layer[data-name="${name}"]`);
  if (!l) {
    l = el('div', { class: 'layer', 'data-name': name });
    root().append(l);
  }
  return l;
}
export function clearLayer(name) { const l = layer(name); l.innerHTML = ''; return l; }
export function clearAll() { root().querySelectorAll('.layer').forEach((l) => { l.innerHTML = ''; }); keyStack.length = 0; }

// ---------------------------------------------------------------------------
// Clavier : une pile de gestionnaires, seul le dernier reçoit les touches.
// ---------------------------------------------------------------------------
const keyStack = [];
let lastUiAction = 0;
/** true si un dialogue ou un menu attend une touche (la carte doit alors ignorer le clavier). */
export const uiBusy = () => keyStack.length > 0 || performance.now() - lastUiAction < 180;
/** Envoie une action ('ok', 'back', 'up'…) au menu/dialogue actif — utilisé par les boutons tactiles. */
export function uiAction(action) {
  if (!keyStack.length) return false;
  lastUiAction = performance.now();
  keyStack[keyStack.length - 1](action);
  return true;
}
if (import.meta.env.DEV) window.__keys = keyStack; // débogage
export function pushKeys(handler) { keyStack.push(handler); return () => popKeys(handler); }
export function popKeys(handler) { const i = keyStack.lastIndexOf(handler); if (i >= 0) keyStack.splice(i, 1); }

const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  Enter: 'ok', ' ': 'ok', z: 'ok', Z: 'ok', w: 'ok', W: 'ok',
  Escape: 'back', x: 'back', X: 'back', Backspace: 'back',
};
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  const action = KEYMAP[e.key];
  if (!action || !keyStack.length) return;
  e.preventDefault();
  if (e.repeat && action === 'ok') return;
  lastUiAction = performance.now();
  keyStack[keyStack.length - 1](action, e);
});

// ---------------------------------------------------------------------------
// Navigation dans un menu : déplacement "spatial" entre les boutons visibles.
// ---------------------------------------------------------------------------
export function navigate(buttons, { onBack, initial = 0 } = {}) {
  const list = buttons.filter(Boolean);
  let index = Math.min(initial, list.length - 1);
  const focus = (i) => {
    list.forEach((b) => b.classList.remove('focus'));
    index = i;
    list[index]?.classList.add('focus');
  };
  const centre = (b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const move = (dir) => {
    const from = centre(list[index]);
    let best = -1, bestD = Infinity;
    list.forEach((b, i) => {
      if (i === index || b.disabled) return;
      const c = centre(b);
      const dx = c.x - from.x, dy = c.y - from.y;
      const ok = { up: dy < -2, down: dy > 2, left: dx < -2, right: dx > 2 }[dir];
      if (!ok) return;
      const along = dir === 'up' || dir === 'down' ? Math.abs(dy) : Math.abs(dx);
      const across = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
      const d = along + across * 2;
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) focus(best);
  };
  const handler = (action) => {
    if (action === 'ok') list[index]?.click();
    else if (action === 'back') onBack?.();
    else move(action);
  };
  list.forEach((b, i) => b.addEventListener('pointermove', () => { if (index !== i) focus(i); }));
  focus(index);
  pushKeys(handler);
  return { release: () => popKeys(handler), focus };
}

/** Attend une validation (clic ou touche). */
export function waitConfirm(target = root()) {
  return new Promise((resolve) => {
    const done = () => { target.removeEventListener('pointerdown', onPtr); popKeys(onKey); resolve(); };
    const onPtr = (e) => { e.preventDefault(); done(); };
    const onKey = (a) => { if (a === 'ok' || a === 'back') done(); };
    target.addEventListener('pointerdown', onPtr);
    pushKeys(onKey);
  });
}

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Boîte de dialogue
// ---------------------------------------------------------------------------
export class TextBox {
  constructor(layerName = 'text') {
    this.layerName = layerName;
    this.box = null;
    this.speed = 18; // ms par caractère
  }

  show() {
    if (this.box && this.box.isConnected) return this.box;
    this.box = el('div', { class: 'textbox bw-text' });
    layer(this.layerName).append(this.box);
    return this.box;
  }

  hide() { this.box?.remove(); this.box = null; }

  /**
   * Affiche un texte. Résout quand le joueur valide (ou après `auto` ms).
   * Un premier appui pendant l'écriture affiche tout le texte d'un coup.
   */
  say(text, { auto = 0, keep = false } = {}) {
    const box = this.show();
    if (keep) { // texte affiché sans attente (ex. "Que doit faire X ?")
      box.textContent = text;
      return Promise.resolve();
    }
    box.textContent = '';
    return new Promise((resolve) => {
      let i = 0;
      let finished = false;
      let timer = null;
      let autoTimer = null;
      const finishTyping = () => {
        clearInterval(timer);
        box.textContent = text;
        finished = true;
        box.append(el('div', { class: 'arrow' }));
        if (auto) autoTimer = setTimeout(close, auto);
      };
      const close = () => {
        clearTimeout(autoTimer);
        box.removeEventListener('pointerdown', onPtr);
        popKeys(onKey);
        resolve();
      };
      const press = () => (finished ? close() : finishTyping());
      const onPtr = (e) => { e.preventDefault(); lastUiAction = performance.now(); press(); };
      const onKey = (a) => { if (a === 'ok' || a === 'back') press(); };
      box.addEventListener('pointerdown', onPtr);
      pushKeys(onKey);
      timer = setInterval(() => {
        i += 1;
        box.textContent = text.slice(0, i);
        if (i >= text.length) finishTyping();
      }, this.speed);
    });
  }

  async sayAll(lines, opts) { for (const l of lines) await this.say(l, opts); }
}

/** Question oui / non dans un petit menu contextuel. */
export function confirmChoice(options = ['Oui', 'Non'], layerName = 'choice') {
  return new Promise((resolve) => {
    const l = clearLayer(layerName);
    let nav;
    const pick = (i) => { nav.release(); l.innerHTML = ''; resolve(i); };
    const btns = options.map((o, i) => el('button', { class: 'btn gray', onclick: () => pick(i) }, o));
    l.append(el('div', { class: 'context-menu', style: { bottom: 'calc(var(--px) * 52)' } }, btns));
    nav = navigate(btns, { onBack: () => pick(options.length - 1) });
  });
}

export function toast(text) {
  const t = el('div', { class: 'toast' }, text);
  layer('toast').append(t);
  setTimeout(() => t.remove(), 2500);
}
