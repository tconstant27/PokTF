/**
 * Menu de pause de la carte (comme le menu "X" des jeux) :
 * Pokémon, Sac, Carte de dresseur, Sauvegarder, Fermer.
 */
import { el, clearLayer, navigate, TextBox, toast } from './dom.js';
import { pickPokemon, pickItem, showSummary, monName } from './panels.js';
import { game, saveGame, removeItem } from '../core/state.js';
import { maxHpOf } from '../pokemon/dex.js';
import { ITEMS } from '../data/items.js';
import { CREDITS } from '../data/story.js';

/** Effet d'un objet hors combat ; renvoie le message, ou null si sans effet. */
export function useFieldItem(item, mon) {
  const max = maxHpOf(mon);
  const name = monName(mon);
  if (item.revive) {
    if (mon.hp > 0) return null;
    mon.hp = Math.max(1, Math.floor(max * item.revive));
    return `${name} a repris connaissance !`;
  }
  if (mon.hp <= 0) return null;
  if (item.heal) {
    if (mon.hp >= max) return null;
    const before = mon.hp;
    mon.hp = Math.min(max, mon.hp + item.heal);
    return `Les PV de ${name} sont restaurés de ${mon.hp - before} !`;
  }
  if (item.cure !== undefined) {
    if (!mon.status || (item.cure && !item.cure.includes(mon.status))) return null;
    mon.status = '';
    return `${name} est guéri !`;
  }
  return null;
}

async function openParty() {
  while (true) {
    const r = await pickPokemon({
      party: game.party,
      title: 'Pokémon',
      actions: (mon) => [
        { label: 'Résumé', value: 'summary' },
        { label: 'Mettre en tête', value: 'lead', disabled: game.party[0] === mon },
      ],
    });
    if (!r) return;
    if (r.action === 'summary') await showSummary(r.mon);
    if (r.action === 'lead') {
      game.party.splice(game.party.indexOf(r.mon), 1);
      game.party.unshift(r.mon);
    }
  }
}

async function openBag(text) {
  while (true) {
    const id = await pickItem({ bag: game.bag, title: 'Sac', filter: (it) => it.heal || it.cure !== undefined || it.revive });
    if (!id) return;
    const item = ITEMS[id];
    const r = await pickPokemon({ party: game.party, title: `Utiliser ${item.name} sur… ?`, actions: () => [{ label: 'Utiliser', value: 'use' }] });
    if (!r) continue;
    const msg = useFieldItem(item, r.mon);
    if (msg) removeItem(id);
    await text.say(msg || 'Ça n’aura aucun effet.');
    text.hide();
  }
}

function trainerCard() {
  return new Promise((resolve) => {
    const l = clearLayer('panel');
    const t = game.playTime;
    const time = `${Math.floor(t / 3600)}h${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`;
    const close = () => { nav.release(); l.innerHTML = ''; resolve(); };
    const back = el('button', { class: 'btn gray', onclick: close }, 'Retour');
    l.append(el('div', { class: 'panel' },
      el('h2', { class: 'bw-text-light' }, `Carte de dresseur — ${game.player.name}`),
      el('div', { class: 'list' },
        ...[
          ['Argent', `${game.money} Pokédollars`],
          ['Badges', String(game.badges.length)],
          ['Pokédex', `${game.seen.length} vus, ${game.caught.length} capturés`],
          ['Temps de jeu', time],
          ...(game.personality ? [['Personnalité', game.personality]] : []),
        ].map(([k, v]) => el('div', { class: 'btn gray', style: { justifyContent: 'space-between' } }, el('span', {}, k), el('span', {}, v)))),
      el('div', { class: 'hint', style: { fontSize: 'calc(var(--px) * 6.5)' } }, CREDITS.join(' ')),
      el('div', { class: 'footer' }, back)));
    const nav = navigate([back], { onBack: close });
  });
}

/** Ouvre le menu ; résout quand il est fermé. onSave() enregistre la position avant sauvegarde. */
export function openPauseMenu({ onSave } = {}) {
  const text = new TextBox('text');
  return new Promise((resolve) => {
    let nav;
    const show = () => {
      const l = clearLayer('panel2');
      const run = (fn) => async () => { nav.release(); l.innerHTML = ''; await fn(); show(); };
      const close = () => { nav.release(); l.innerHTML = ''; resolve(); };
      const btns = [
        el('button', { class: 'btn green', disabled: !game.party.length, onclick: run(openParty) }, 'Pokémon'),
        el('button', { class: 'btn yellow', onclick: run(() => openBag(text)) }, 'Sac'),
        el('button', { class: 'btn blue', onclick: run(trainerCard) }, game.player.name),
        el('button', { class: 'btn red', onclick: () => { onSave?.(); saveGame(); toast('Partie sauvegardée !'); } }, 'Sauvegarder'),
        el('button', { class: 'btn gray', onclick: close }, 'Fermer'),
      ];
      l.append(el('div', { class: 'pause-menu' }, btns));
      nav = navigate(btns, { onBack: close });
    };
    show();
  });
}
