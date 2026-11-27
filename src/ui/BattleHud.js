/**
 * Interface HTML du combat : boîtes de PV, pastilles d'équipe, menus Combat / Attaques.
 * Le décor et les sprites sont dessinés par Phaser (BattleScene), le reste ici.
 */
import { el, clearLayer, navigate } from './dom.js';
import { genderMark, statusBadge, hpClass, typeBadge } from './panels.js';
import { moveName, TYPE_COLORS } from '../core/i18n.js';
import { dex } from '../pokemon/dex.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class HpBox {
  constructor(side) {
    this.side = side;
    this.name = el('span', {});
    this.gender = el('span', {});
    this.status = el('span', {});
    this.level = el('span', { class: 'lvl' });
    this.fill = el('div', { class: 'fill' });
    this.hpnum = side === 'ally' ? el('div', { class: 'hpnum' }) : null;
    this.xp = side === 'ally' ? el('div', { class: 'fill' }) : null;
    this.root = el('div', { class: `hpbox ${side} hidden bw-text-light` },
      el('div', { class: 'row1' }, el('span', {}, this.name, ' ', this.gender, this.status), this.level),
      el('div', { class: 'hpbar' }, el('span', {}, 'PV'), el('div', { class: 'track' }, this.fill)),
      this.hpnum,
      this.xp ? el('div', { class: 'xpbar' }, this.xp) : null);
    this.hp = 0;
    this.maxhp = 1;
  }

  set({ name, gender, level, hp, maxhp, status, xp }) {
    this.name.textContent = name;
    this.gender.replaceChildren(genderMark(gender));
    this.setLevel(level);
    this.setStatus(status);
    this.fill.style.transition = 'none';
    this.applyHp(hp, maxhp);
    void this.fill.offsetWidth; // force le rendu avant de réactiver l'animation
    this.fill.style.transition = '';
    if (this.xp) this.setXp(xp ?? 0, true);
  }

  setLevel(level) { this.level.textContent = `N.${level}`; }
  setStatus(status) { this.status.replaceChildren(statusBadge(status)); }

  applyHp(hp, maxhp) {
    this.hp = hp;
    this.maxhp = maxhp || this.maxhp;
    const r = Math.max(0, Math.min(1, hp / this.maxhp));
    this.fill.style.width = `${r * 100}%`;
    this.fill.className = `fill ${hpClass(r)}`;
    if (this.hpnum) this.hpnum.textContent = `${Math.max(0, hp)}/${this.maxhp}`;
  }

  /** Anime la barre de PV (et le compteur pour le joueur). */
  async animateHp(hp, maxhp) {
    const from = this.hp;
    this.applyHp(hp, maxhp);
    if (this.hpnum && from !== hp) {
      const steps = 12;
      for (let i = 1; i <= steps; i++) {
        this.hpnum.textContent = `${Math.round(from + ((hp - from) * i) / steps)}/${this.maxhp}`;
        await wait(40);
      }
    } else await wait(500);
  }

  setXp(ratio, instant = false) {
    if (!this.xp) return;
    if (instant) { this.xp.style.transition = 'none'; this.xp.style.width = `${ratio * 100}%`; void this.xp.offsetWidth; this.xp.style.transition = ''; }
    else this.xp.style.width = `${ratio * 100}%`;
  }

  show() { this.root.classList.remove('hidden'); }
  hide() { this.root.classList.add('hidden'); }
}

export class BattleHud {
  constructor() {
    const l = clearLayer('hud');
    this.foe = new HpBox('foe');
    this.ally = new HpBox('ally');
    this.balls = el('div', { class: 'pokeballs foe' });
    l.append(this.foe.root, this.ally.root, this.balls);
  }

  box(side) { return side === 'p1' ? this.ally : this.foe; }

  /** Pastilles de l'équipe adverse : states = ['ok' | 'ko'] */
  setFoeBalls(states) {
    this.balls.replaceChildren(...Array.from({ length: 6 }, (_, i) => el('i', { class: states[i] || 'empty' })));
  }
  hideFoeBalls() { this.balls.replaceChildren(); }

  /**
   * Menu principal. Résout 'fight' | 'bag' | 'party' | 'run'.
   */
  actionMenu(prompt) {
    return new Promise((resolve) => {
      const l = clearLayer('menu');
      const pick = (v) => { nav.release(); l.innerHTML = ''; resolve(v); };
      const fight = el('button', { class: 'btn red fight', onclick: () => pick('fight') }, 'Combat');
      const bag = el('button', { class: 'btn yellow bag', onclick: () => pick('bag') }, 'Sac');
      const party = el('button', { class: 'btn green party', onclick: () => pick('party') }, 'Pokémon');
      const run = el('button', { class: 'btn blue run', onclick: () => pick('run') }, 'Fuite');
      l.append(el('div', { class: 'action-menu' }, el('div', { class: 'prompt bw-text-light' }, prompt), fight, bag, party, run));
      const nav = navigate([fight, bag, party, run]);
    });
  }

  /**
   * Choix d'une attaque. moves = [{ id, pp, maxpp, disabled, choiceIndex }]
   * Résout l'index Showdown (1-based) ou null pour revenir.
   */
  moveMenu(moves) {
    return new Promise((resolve) => {
      const l = clearLayer('menu');
      const pick = (v) => { nav.release(); l.innerHTML = ''; resolve(v); };
      const btns = moves.map((m) => {
        const mv = dex.moves.get(m.id);
        const empty = m.pp !== undefined && m.pp <= 0;
        const b = el('button', {
          class: 'btn move-btn',
          disabled: m.disabled || empty,
          style: { background: `linear-gradient(${shade(colorOf(mv.type), 30)}, ${colorOf(mv.type)})` },
          onclick: () => pick(m.choiceIndex),
        },
        el('span', { class: 'mname' }, moveName(m.id)),
        el('span', { class: 'minfo' }, typeBadge(mv.type), m.maxpp ? `PP ${m.pp}/${m.maxpp}` : ''));
        return b;
      });
      while (btns.length < 4) btns.push(el('button', { class: 'btn gray move-btn', disabled: true }, '—'));
      const back = el('button', { class: 'btn gray back', onclick: () => pick(null) }, 'Retour');
      l.append(el('div', { class: 'move-menu' }, btns, back));
      const nav = navigate([...btns, back], { onBack: () => pick(null) });
    });
  }

  clearMenus() { clearLayer('menu'); }
  destroy() { clearLayer('hud'); clearLayer('menu'); }
}

const colorOf = (t) => TYPE_COLORS[t] || '#888';
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}
