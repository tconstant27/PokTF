/**
 * Panneaux réutilisables (combat et hors combat) : équipe, sac, résumé d'un Pokémon.
 */
import { el, clearLayer, navigate } from './dom.js';
import { spriteImg } from '../pokemon/sprites.js';
import { speciesName, moveName, abilityName, TYPES_FR, TYPE_COLORS, STATUS_FR, NATURES_FR, STATS_FR } from '../core/i18n.js';
import { getSpecies, calcStats, maxHpOf, expProgress, expForLevel, growthOf, dex, maxPP } from '../pokemon/dex.js';
import { ITEMS, POCKETS } from '../data/items.js';

export const monName = (mon) => mon.nickname || speciesName(mon.species);

export function genderMark(g) {
  if (g === 'M') return el('span', { class: 'gender-m' }, '♂');
  if (g === 'F') return el('span', { class: 'gender-f' }, '♀');
  return '';
}

export function statusBadge(status) {
  const s = STATUS_FR[status];
  return s ? el('span', { class: 'status', style: { background: s.color } }, s.short) : '';
}

export function typeBadge(type) {
  return el('span', { class: 'type-badge', style: { background: TYPE_COLORS[type] || '#888' } }, TYPES_FR[type] || type);
}

export function hpClass(ratio) { return ratio > 0.5 ? '' : ratio > 0.2 ? 'mid' : 'low'; }

export function hpBar(hp, max) {
  const r = max ? hp / max : 0;
  const fill = el('div', { class: `fill ${hpClass(r)}`, style: { width: `${Math.max(0, r * 100)}%` } });
  return el('div', { class: 'hpbar' }, el('span', {}, 'PV'), el('div', { class: 'track' }, fill));
}

/**
 * Choisir un Pokémon de l'équipe.
 * @param {object} o
 *  o.party, o.title
 *  o.actions(mon) -> [{ label, value, disabled }]  (menu affiché au clic)
 *  o.cancellable (défaut true)
 * @returns Promise<{ mon, action } | null>
 */
export function pickPokemon({ party, title = 'Choisis un Pokémon.', actions, cancellable = true, layerName = 'panel' }) {
  return new Promise((resolve) => {
    const l = clearLayer(layerName);
    let nav = null;
    let sub = null;
    const close = (result) => {
      sub?.release(); nav?.release();
      l.innerHTML = '';
      resolve(result);
    };

    const slots = [];
    for (let i = 0; i < 6; i++) {
      const mon = party[i];
      if (!mon) { slots.push(el('div', { class: 'party-slot empty' })); continue; }
      const max = maxHpOf(mon);
      const sp = getSpecies(mon.species);
      const slot = el('button', { class: `party-slot ${i === 0 ? 'lead' : ''} ${mon.hp <= 0 ? 'fainted' : ''}` },
        spriteImg(sp.num, speciesName(sp.name), 'icon', sp.baseSpecies),
        el('div', { class: 'info' },
          el('div', { class: 'n bw-text-light' }, monName(mon), ' ', genderMark(mon.gender)),
          el('div', { class: 'row' }, el('span', {}, `N.${mon.level} `, statusBadge(mon.status)), el('span', {}, `${mon.hp}/${max}`)),
          hpBar(mon.hp, max),
        ));
      slot.addEventListener('click', () => openActions(mon, slot));
      slots.push(slot);
    }

    const backBtn = cancellable ? el('button', { class: 'btn gray', onclick: () => close(null) }, 'Retour') : null;
    l.append(el('div', { class: 'panel' },
      el('h2', { class: 'bw-text-light' }, title),
      el('div', { class: 'party-grid' }, slots),
      el('div', { class: 'footer' }, backBtn)));

    const openActions = (mon, slot) => {
      const list = actions(mon);
      if (list.length === 1 && !list[0].disabled) return close({ mon, action: list[0].value });
      nav.release();
      const menuEl = el('div', { class: 'context-menu' });
      const btns = [...list, { label: 'Retour', value: null }].map((a) => {
        const b = el('button', { class: 'btn gray', disabled: a.disabled }, a.label);
        b.addEventListener('click', () => {
          if (a.disabled) return;
          if (a.value === null) { closeSub(); return; }
          close({ mon, action: a.value });
        });
        return b;
      });
      menuEl.append(...btns);
      l.querySelector('.panel').append(menuEl);
      const closeSub = () => { sub.release(); sub = null; menuEl.remove(); nav = navigate(focusable(), { onBack, initial: slots.indexOf(slot) }); };
      sub = navigate(btns, { onBack: closeSub });
    };

    const focusable = () => [...slots.filter((s) => s.tagName === 'BUTTON'), backBtn].filter(Boolean);
    const onBack = cancellable ? () => close(null) : undefined;
    nav = navigate(focusable(), { onBack });
  });
}

/**
 * Choisir un objet du sac.
 * @param {object} o  o.bag, o.filter(item, id) -> bool, o.title
 * @returns Promise<string|null> id de l'objet
 */
export function pickItem({ bag, filter = () => true, title = 'Sac', layerName = 'panel' }) {
  return new Promise((resolve) => {
    const l = clearLayer(layerName);
    let nav = null;
    const close = (r) => { nav?.release(); l.innerHTML = ''; resolve(r); };
    const desc = el('div', { class: 'hint' }, ' ');
    const entries = Object.entries(bag).filter(([id, n]) => n > 0 && ITEMS[id] && filter(ITEMS[id], id));
    const btns = entries.map(([id, n]) => {
      const it = ITEMS[id];
      const b = el('button', { class: 'btn gray', onclick: () => close(id) },
        el('span', {}, `${it.name}`), el('span', {}, `x${n}`));
      b.addEventListener('pointerenter', () => { desc.textContent = `${POCKETS[it.pocket] || ''} — ${it.desc}`; });
      b.addEventListener('focusin', () => { desc.textContent = it.desc; });
      return b;
    });
    const backBtn = el('button', { class: 'btn gray', onclick: () => close(null) }, 'Retour');
    l.append(el('div', { class: 'panel' },
      el('h2', { class: 'bw-text-light' }, title),
      btns.length ? el('div', { class: 'list' }, btns) : el('div', { class: 'hint' }, 'Rien d’utilisable ici.'),
      desc,
      el('div', { class: 'footer' }, backBtn)));
    nav = navigate([...btns, backBtn], { onBack: () => close(null) });
  });
}

/** Fiche résumé d'un Pokémon. */
export function showSummary(mon, layerName = 'panel2') {
  return new Promise((resolve) => {
    const l = clearLayer(layerName);
    const sp = getSpecies(mon.species);
    const stats = calcStats(mon);
    const g = growthOf(sp);
    const toNext = mon.level >= 100 ? 0 : expForLevel(g, mon.level + 1) - mon.exp;
    const rows = [
      ['N°', `${String(sp.num).padStart(3, '0')} ${speciesName(sp.name)}`],
      ['Types', el('span', {}, sp.types.map(typeBadge))],
      ['Nature', NATURES_FR[mon.nature] || mon.nature],
      ['Talent', abilityName(mon.ability)],
      ['Exp.', `${mon.exp} (N.suiv. : ${toNext})`],
    ];
    const statCell = (s) => el('div', { class: 'stat' }, el('span', {}, STATS_FR[s]), el('span', {}, s === 'hp' ? `${mon.hp}/${stats.hp}` : String(stats[s])));
    const close = () => { nav.release(); l.innerHTML = ''; resolve(); };
    const backBtn = el('button', { class: 'btn gray', onclick: close }, 'Retour');
    l.append(el('div', { class: 'panel' },
      el('h2', { class: 'bw-text-light' }, monName(mon), ' ', genderMark(mon.gender), `  N.${mon.level} `, statusBadge(mon.status)),
      el('div', { class: 'summary' },
        el('div', { class: 'pic' }, spriteImg(sp.num, speciesName(sp.name), '', sp.baseSpecies),
          el('div', { class: 'xpbar', style: { width: '80%' } }, el('div', { class: 'fill', style: { width: `${expProgress(mon) * 100}%` } }))),
        el('div', { class: 'details' },
          el('table', {}, rows.map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', {}, v)))),
          el('div', { class: 'stats' }, ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map(statCell)),
          el('div', { class: 'moves' }, mon.moves.map((m) => {
            const mv = dex.moves.get(m.id);
            return el('div', { style: { borderLeft: `calc(var(--px) * 3) solid ${TYPE_COLORS[mv.type]}` } },
              el('span', {}, moveName(m.id)), el('span', {}, `${m.pp}/${maxPP(m.id)}`));
          })))),
      el('div', { class: 'footer' }, backBtn)));
    const nav = navigate([backBtn], { onBack: close });
  });
}
