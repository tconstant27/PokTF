/**
 * Traduction du protocole Showdown en "événements" d'affichage en français.
 * Référence du protocole : https://github.com/smogon/pokemon-showdown/blob/master/sim/SIM-PROTOCOL.md
 *
 * Événements produits :
 *   { t:'text', text, quick? }      (quick : passe tout seul rapidement)
 *   { t:'switch', side, uid, hp, maxhp, status }
 *   { t:'hp', side, uid, hp, maxhp }
 *   { t:'status', side, uid, status }
 *   { t:'move', side, uid, move, targetSide }
 *   { t:'hit', side, uid }              (pour l'animation de dégâts)
 *   { t:'faint', side, uid }   { t:'exp', uid }  (XP pour la mise K.O. d'un adversaire)
 *   { t:'turn', n }   { t:'win', name }
 * Les lignes inconnues sont ignorées : le combat reste correct, seul le message manque.
 */
import { moveName, STATS_FR, WEATHER_FR } from '../core/i18n.js';

const STAT_ARTICLE = {
  atk: 'L’Attaque', def: 'La Défense', spa: 'L’Attaque Spéciale', spd: 'La Défense Spéciale',
  spe: 'La Vitesse', accuracy: 'La Précision', evasion: 'L’Esquive',
};
const BOOST_UP = ['ne peut plus augmenter !', 'augmente !', 'augmente beaucoup !', 'augmente énormément !'];
const BOOST_DOWN = ['ne peut plus baisser !', 'baisse !', 'baisse beaucoup !', 'baisse énormément !'];

/** "de" + nom, avec contraction : de le Ratentif -> du Ratentif */
const de = (name) => (name.startsWith('le ') ? `du ${name.slice(3)}` : `de ${name}`);

export function parseIdent(ident) {
  const m = /^(p[12])[a-z]?: (.+)$/.exec(ident || '');
  return m ? { side: m[1], uid: m[2] } : null;
}

export function parseCondition(cond) {
  // "17/21 par"  |  "0 fnt"
  const [hpPart, status] = String(cond).split(' ');
  const [hp, maxhp] = hpPart.split('/').map(Number);
  return { hp: hp || 0, maxhp: maxhp || 0, status: status && status !== 'fnt' ? status : '' };
}

const fromOf = (parts) => {
  const f = parts.find((p) => p.startsWith('[from]'));
  return f ? f.slice(6).trim().replace(/^(item|ability|move): ?/, '') : '';
};
const ofOf = (parts) => {
  const f = parts.find((p) => p.startsWith('[of]'));
  return f ? f.slice(4).trim() : '';
};

/**
 * @param {string[]} lines
 * @param {object} ctx
 *   ctx.name(ident, {start}) -> nom affiché ("Vipélierre", "Le Ratentif sauvage"…)
 *   ctx.kind, ctx.foeName, ctx.started (muté), ctx.session (pour masquer Trempette cachée)
 */
export function translate(lines, ctx) {
  const ev = [];
  const intro = [];
  const N = (ident, start = true) => ctx.name(ident, { start });
  const B = (ident) => ctx.name(ident, { bare: true }); // nom seul, sans "le … sauvage"
  const say = (text) => ev.push({ t: 'text', text });
  let skipNothing = false;

  for (const line of lines) {
    if (!line || line[0] !== '|') continue;
    const parts = line.slice(1).split('|');
    const cmd = parts[0];
    const a = parseIdent(parts[1]);

    switch (cmd) {
      case 'switch':
      case 'drag':
      case 'replace': {
        const c = parseCondition(parts[3]);
        const e = { t: 'switch', side: a.side, uid: a.uid, ...c, replace: cmd === 'replace' };
        let text;
        if (a.side === 'p1') text = `Go ! ${N(parts[1])} !`;
        else if (ctx.kind === 'wild') text = `Un ${B(parts[1])} sauvage apparaît !`;
        else text = `${ctx.foeName} envoie ${B(parts[1])} !`;
        if (cmd === 'drag') text = `${N(parts[1])} est traîné au combat !`;
        if (cmd === 'replace') text = 'L’illusion se dissipe !'; // Zoroark / Zorua
        if (!ctx.started) intro.push({ side: a.side, events: [e, { t: 'text', text }] });
        else { ev.push(e); say(text); }
        break;
      }
      case 'turn':
        if (!ctx.started) {
          ctx.started = true;
          // Dans les jeux, l'adversaire apparaît avant notre Pokémon
          intro.sort((x, y) => (x.side === 'p2' ? -1 : 1) - (y.side === 'p2' ? -1 : 1));
          for (const i of intro) ev.push(...i.events);
        }
        ev.push({ t: 'turn', n: +parts[1] });
        break;
      case 'move': {
        if (ctx.session?.suppressHidden && a.side === 'p1' && a.uid === ctx.session.suppressHidden && parts[2] === 'Splash') {
          ctx.session.suppressHidden = false;
          skipNothing = true;
          break;
        }
        const target = parseIdent(parts[3]);
        ev.push({ t: 'text', text: `${N(parts[1])} utilise ${moveName(parts[2])} !`, quick: true });
        ev.push({ t: 'move', side: a.side, uid: a.uid, move: parts[2], targetSide: target?.side || null, still: parts.includes('[still]') });
        break;
      }
      case '-nothing':
        if (skipNothing) { skipNothing = false; break; }
        say('Mais rien ne se passe !');
        break;
      case '-fail':
        if (skipNothing) { skipNothing = false; break; }
        say('Mais cela échoue !');
        break;
      case '-damage': {
        const c = parseCondition(parts[2]);
        const from = fromOf(parts);
        const fromMove = !from;
        if (fromMove) ev.push({ t: 'hit', side: a.side, uid: a.uid });
        ev.push({ t: 'hp', side: a.side, uid: a.uid, hp: c.hp, maxhp: c.maxhp });
        const who = N(parts[1]);
        if (from === 'brn') say(`${who} souffre de sa brûlure !`);
        else if (from === 'psn' || from === 'tox') say(`${who} souffre du poison !`);
        else if (from === 'Sandstorm') say(`${who} est blessé par la tempête de sable !`);
        else if (from === 'Hail') say(`${who} est blessé par la grêle !`);
        else if (from === 'Recoil') say(`${who} est blessé par le contrecoup !`);
        else if (from === 'confusion') say('Il se blesse dans sa confusion !');
        else if (from === 'Leech Seed') say(`Vampigraine draine l’énergie ${de(N(parts[1], false))} !`);
        else if (from && from !== 'Struggle') say(`${who} est blessé ! (${from})`);
        break;
      }
      case '-heal': {
        const c = parseCondition(parts[2]);
        ev.push({ t: 'hp', side: a.side, uid: a.uid, hp: c.hp, maxhp: c.maxhp });
        if (parts.includes('[silent]')) break;
        const from = fromOf(parts);
        if (from === 'drain') say(`L’énergie ${de(N(ofOf(parts), false))} est drainée !`);
        else if (from === 'Leftovers') say(`${N(parts[1])} récupère un peu de PV grâce aux Restes !`);
        else say(`${N(parts[1])} récupère des PV !`);
        break;
      }
      case '-sethp': {
        const c = parseCondition(parts[2]);
        ev.push({ t: 'hp', side: a.side, uid: a.uid, hp: c.hp, maxhp: c.maxhp });
        break;
      }
      case 'faint':
        ev.push({ t: 'faint', side: a.side, uid: a.uid });
        say(`${N(parts[1])} est K.O. !`);
        if (a.side === 'p2') ev.push({ t: 'exp', uid: a.uid }); // distribution de l'XP après le message
        break;
      case '-supereffective': say('C’est super efficace !'); break;
      case '-resisted': say('Ce n’est pas très efficace…'); break;
      case '-immune': say(`Ça n’affecte pas ${N(parts[1], false)}…`); break;
      case '-crit': say('Coup critique !'); break;
      case '-ohko': say('K.O. en un coup !'); break;
      case '-hitcount': say(`Touché ${parts[2]} fois !`); break;
      case '-miss': {
        const target = parts[2] ? N(parts[2]) : null;
        say(target ? `${target} évite l’attaque !` : `${N(parts[1])} rate son attaque !`);
        break;
      }
      case '-status': {
        ev.push({ t: 'status', side: a.side, uid: a.uid, status: parts[2] });
        const who = N(parts[1]);
        const txt = {
          brn: `${who} est brûlé !`,
          par: `${who} est paralysé ! Il aura du mal à attaquer !`,
          slp: `${who} s’endort !`,
          psn: `${who} est empoisonné !`,
          tox: `${who} est gravement empoisonné !`,
          frz: `${who} est gelé !`,
        }[parts[2]];
        if (txt) say(txt);
        break;
      }
      case '-curestatus': {
        ev.push({ t: 'status', side: a?.side, uid: a?.uid, status: '' });
        if (!a) break;
        const who = N(parts[1]);
        if (parts[2] === 'slp') say(`${who} se réveille !`);
        else if (parts[2] === 'frz') say(`${who} dégèle !`);
        else say(`${who} est guéri !`);
        break;
      }
      case 'cant': {
        const who = N(parts[1]);
        const r = parts[2];
        if (r === 'par') say(`${who} est paralysé ! Il ne peut pas attaquer !`);
        else if (r === 'slp') say(`${who} dort profondément.`);
        else if (r === 'frz') say(`${who} est gelé !`);
        else if (r === 'flinch') say(`${who} a la trouille ! Il ne peut pas attaquer !`);
        else if (r === 'recharge') say(`${who} doit se recharger !`);
        else if (r === 'nopp') say('Mais il n’y a plus de PP pour cette attaque !');
        else say(`${who} ne peut pas attaquer !`);
        break;
      }
      case '-boost':
      case '-unboost': {
        const n = Math.min(3, Math.abs(+parts[3]));
        const stat = STAT_ARTICLE[parts[2]] || STATS_FR[parts[2]] || parts[2];
        const list = cmd === '-boost' ? BOOST_UP : BOOST_DOWN;
        say(`${stat} ${de(N(parts[1], false))} ${list[n]}`);
        break;
      }
      case '-start': {
        const eff = (parts[2] || '').replace(/^move: /, '');
        if (eff === 'confusion') say(`${N(parts[1])} devient confus !`);
        else if (eff === 'Leech Seed') say(`${N(parts[1])} est infecté !`);
        else if (eff === 'Substitute') say(`${N(parts[1])} crée un clone !`);
        break;
      }
      case '-end': {
        const eff = (parts[2] || '').replace(/^move: /, '');
        if (eff === 'confusion') say(`${N(parts[1])} n’est plus confus !`);
        else if (eff === 'Substitute') say(`Le clone ${de(N(parts[1], false))} disparaît !`);
        break;
      }
      case '-activate': {
        const eff = (parts[2] || '').replace(/^move: /, '');
        if (eff === 'confusion') say(`${N(parts[1])} est confus !`);
        else if (eff === 'Protect') say(`${N(parts[1])} se protège !`);
        else if (eff === 'Substitute') say('Le clone encaisse les dégâts !');
        break;
      }
      case '-singleturn':
        if ((parts[2] || '').includes('Protect')) say(`${N(parts[1])} se protège !`);
        break;
      case '-prepare': say(`${N(parts[1])} se prépare !`); break;
      case '-weather': {
        const w = WEATHER_FR[parts[1]];
        if (parts[1] === 'none') say('La météo redevient normale.');
        else if (w) say(parts.includes('[upkeep]') ? w.up : w.start);
        break;
      }
      case '-transform': say(`${N(parts[1])} se transforme !`); break;
      case '-message': say(parts[1]); break;
      case 'win': ev.push({ t: 'win', name: parts[1] }); break;
      case 'tie': ev.push({ t: 'win', name: null }); break;
      default: break; // lignes techniques ou effets non traduits
    }
  }
  return ev;
}
