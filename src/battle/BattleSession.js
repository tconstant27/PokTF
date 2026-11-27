/**
 * BattleSession : enveloppe autour du simulateur Pokémon Showdown (@pkmn/sim).
 *
 * - Le simulateur gère TOUTES les règles de combat Gen 5 (dégâts, types, statuts,
 *   talents, météo, ordre d'action…).
 * - Ce fichier ajoute ce que Showdown ne connaît pas : capture, fuite, objets du sac,
 *   PV/PP/statuts persistants entre deux combats, montée de niveau en plein combat.
 *
 * Astuce technique : pour qu'une action "hors simulateur" (lancer une Poké Ball,
 * utiliser une Potion, rater une fuite) consomme bien le tour du joueur, chaque
 * Pokémon du joueur reçoit une 5e attaque cachée, Trempette, que l'on joue à sa place.
 * Ses messages sont masqués par le traducteur de protocole.
 *
 * Chaque Pokémon est nommé par son uid dans le simulateur ("p1a: k3j2h1"), ce qui
 * permet de retrouver le Pokémon persistant correspondant dans les logs.
 */
import { Battle } from '@pkmn/sim';
import { dex, maxPP } from '../pokemon/dex.js';
import { chooseFoeAction } from './ai.js';

export const PLAYER_SIDE = 'p1';
export const FOE_SIDE = 'p2';
const HIDDEN_MOVE = 'splash';

/** Convertit un Pokémon persistant en "set" Showdown. */
function toSet(mon, hiddenMove) {
  const moves = mon.moves.map((m) => dex.moves.get(m.id).name);
  const set = {
    name: mon.uid,
    species: mon.species,
    level: mon.level,
    gender: mon.gender === 'N' ? '' : mon.gender,
    nature: mon.nature,
    ability: mon.ability,
    item: mon.item || '',
    ivs: { ...mon.ivs },
    evs: { ...mon.evs },
    moves,
  };
  // Trempette cachée, sauf si le Pokémon la connaît déjà vraiment (Magicarpe !)
  set.hiddenSlot = hiddenMove && !mon.moves.some((m) => m.id === HIDDEN_MOVE);
  if (set.hiddenSlot) set.moves.push(dex.moves.get(HIDDEN_MOVE).name);
  return set;
}

/** Recopie PV / PP / statut persistants dans le Pokémon du simulateur (avant le début). */
function applyPersistent(battle, simMon, mon) {
  simMon.sethp(Math.max(1, Math.min(mon.hp, simMon.maxhp)));
  mon.moves.forEach((m, i) => {
    const slot = simMon.baseMoveSlots[i];
    if (!slot) return;
    slot.maxpp = maxPP(m.id);
    slot.pp = Math.min(m.pp, slot.maxpp);
  });
  if (mon.status) {
    simMon.status = mon.status;
    simMon.statusState = battle.initEffectState({ id: mon.status, target: simMon });
    if (mon.status === 'slp') simMon.statusState.startTime = simMon.statusState.time = 1 + Math.floor(Math.random() * 3);
    if (mon.status === 'tox') simMon.statusState.stage = 0;
  }
}

export class BattleSession {
  /**
   * @param {object} o
   * @param {'wild'|'trainer'} o.kind
   * @param {object[]} o.party      équipe du joueur (Pokémon persistants)
   * @param {object[]} o.foeParty   équipe adverse (Pokémon persistants)
   * @param {string} o.playerName
   * @param {string} o.foeName
   */
  constructor({ kind, party, foeParty, playerName, foeName }) {
    this.kind = kind;
    this.party = party;
    this.foeParty = foeParty;
    this.playerName = playerName;
    this.foeName = foeName;
    this.cursor = 0;
    this.runAttempts = 0;
    this.suppressHidden = false;
    this.byUid = new Map([...party, ...foeParty].map((m) => [m.uid, m]));

    this.battle = new Battle({ formatid: 'gen5customgame@@@!Team Preview' });

    // Seuls les Pokémon encore debout entrent dans le simulateur.
    const fighters = party.filter((m) => m.hp > 0);
    this.battle.setPlayer(PLAYER_SIDE, { name: playerName, team: fighters.map((m) => toSet(m, true)) });
    this.battle.p1.pokemon.forEach((sm, i) => applyPersistent(this.battle, sm, fighters[i]));

    const foes = foeParty.filter((m) => m.hp > 0);
    this.battle.setPlayer(FOE_SIDE, { name: foeName, team: foes.map((m) => toSet(m, false)) });
    this.battle.p2.pokemon.forEach((sm, i) => applyPersistent(this.battle, sm, foes[i]));
    // À partir d'ici, le combat a démarré (envoi des Pokémon, tour 1).
  }

  /** Nouvelles lignes du log depuis le dernier appel (version "omnisciente" des lignes split). */
  takeLines() {
    const log = this.battle.log;
    const out = [];
    while (this.cursor < log.length) {
      const line = log[this.cursor++];
      if (line.startsWith('|split|')) {
        out.push(log[this.cursor]); // ligne secrète (PV exacts)
        this.cursor += 2; // on saute la version publique
        continue;
      }
      out.push(line);
    }
    return out;
  }

  get request() { return this.battle.p1.activeRequest; }
  get ended() { return this.battle.ended; }
  get playerWon() { return this.battle.winner === this.playerName; }

  simMon(uid) {
    return [...this.battle.p1.pokemon, ...this.battle.p2.pokemon].find((p) => p.set.name === uid) || null;
  }
  activeUid(side = PLAYER_SIDE) { return this.battle[side].active[0]?.set.name; }
  activeSim(side = PLAYER_SIDE) { return this.battle[side].active[0]; }
  persistent(uid) { return this.byUid.get(uid); }

  /** Attaques visibles du Pokémon actif (sans la Trempette cachée). */
  visibleMoves() {
    const req = this.request;
    if (!req?.active) return [];
    const sim = this.activeSim();
    const moves = req.active[0].moves.map((m, i) => ({ ...m, choiceIndex: i + 1 }));
    if (sim.set.hiddenSlot && moves.length > 1) {
      const last = moves[moves.length - 1];
      if (last.id === HIDDEN_MOVE) moves.pop();
    }
    return moves;
  }

  /** Position (1-based) d'un Pokémon dans l'équipe du simulateur, pour "switch N". */
  switchIndex(uid) {
    const i = this.battle.p1.pokemon.findIndex((p) => p.set.name === uid);
    return i < 0 ? null : i + 1;
  }

  canSwitchTo(uid) {
    const sm = this.simMon(uid);
    if (!sm || sm.fainted || sm.hp <= 0 || sm.isActive) return false;
    const req = this.request;
    if (req?.active?.[0]?.trapped && !req.forceSwitch) return false;
    return true;
  }

  /** L'IA adverse choisit si le simulateur attend quelque chose d'elle. */
  driveFoe() {
    let guard = 0;
    while (!this.battle.ended && guard++ < 10) {
      const req = this.battle.p2.activeRequest;
      if (!req || req.wait || this.battle.p2.isChoiceDone()) return;
      const choice = chooseFoeAction(this.battle, this.kind);
      if (!this.battle.choose(FOE_SIDE, choice)) this.battle.choose(FOE_SIDE, 'default');
    }
  }

  /** Choix du joueur au format Showdown : "move 2", "switch 3". */
  choose(choice) {
    if (!this.battle.choose(PLAYER_SIDE, choice)) this.battle.choose(PLAYER_SIDE, 'default');
    this.driveFoe();
    return this.takeLines();
  }

  /** Fait passer le tour du joueur (après Poké Ball ratée, objet, fuite ratée). */
  passTurn() {
    const sim = this.activeSim();
    const moves = this.request?.active?.[0]?.moves || [];
    const idx = moves.findIndex((m) => m.id === HIDDEN_MOVE && !m.disabled);
    if (idx >= 0) {
      this.suppressHidden = sim.set.name;
      return this.choose(`move ${idx + 1}`);
    }
    return this.choose('default'); // Pokémon bloqué (Mania, Rechargement…) : il agit quand même
  }

  // --------------------------------------------------------------------------
  // Actions hors simulateur
  // --------------------------------------------------------------------------

  /**
   * Lance une Ball (formule de capture Gen 5).
   * @returns {{caught:boolean, shakes:number}}
   */
  throwBall(ballMultiplier, captureRate) {
    const foe = this.activeSim(FOE_SIDE);
    const M = foe.maxhp;
    const H = foe.hp;
    const statusMult = ['slp', 'frz'].includes(foe.status) ? 2.5 : foe.status ? 1.5 : 1;
    const a = Math.floor((((3 * M - 2 * H) * captureRate * ballMultiplier) / (3 * M)) * statusMult);
    if (a >= 255) return { caught: true, shakes: 3 };
    const b = Math.floor(65536 / (255 / Math.max(1, a)) ** 0.1875);
    let shakes = 0;
    for (let i = 0; i < 4; i++) {
      if (Math.floor(Math.random() * 65536) >= b) break;
      shakes++;
    }
    return { caught: shakes === 4, shakes: Math.min(shakes, 3) };
  }

  /** Tentative de fuite (formule Gen 3-5). */
  tryRun() {
    this.runAttempts++;
    const mine = this.activeSim().getStat('spe');
    const theirs = this.activeSim(FOE_SIDE).getStat('spe') || 1;
    if (mine >= theirs) return true;
    const f = Math.floor((mine * 128) / theirs) + 30 * this.runAttempts;
    return f > 255 || Math.floor(Math.random() * 256) < f % 256;
  }

  /** Soigne un Pokémon du joueur dans le simulateur (Potion…). Renvoie les PV rendus. */
  healInBattle(uid, amount) {
    const sm = this.simMon(uid);
    const before = sm.hp;
    sm.sethp(Math.min(sm.maxhp, sm.hp + amount));
    return sm.hp - before;
  }

  cureInBattle(uid, statuses) {
    const sm = this.simMon(uid);
    if (!sm.status || (statuses && !statuses.includes(sm.status))) return false;
    sm.status = '';
    sm.statusState = this.battle.initEffectState({});
    if (sm.volatiles.confusion && !statuses) delete sm.volatiles.confusion;
    return true;
  }

  /**
   * Répercute une montée de niveau dans le simulateur (stats et PV max).
   * Le Pokémon persistant a déjà été mis à jour par addExp().
   */
  syncLevel(uid) {
    const sm = this.simMon(uid);
    const mon = this.persistent(uid);
    if (!sm || !mon) return;
    sm.set.level = mon.level;
    sm.level = mon.level;
    const stats = this.battle.spreadModify(sm.species.baseStats, sm.set);
    sm.baseStoredStats = stats;
    if (!sm.transformed) for (const s in sm.storedStats) sm.storedStats[s] = stats[s];
    const oldMax = sm.maxhp;
    sm.baseMaxhp = stats.hp;
    sm.maxhp = stats.hp;
    if (sm.hp > 0) sm.hp = Math.min(sm.maxhp, sm.hp + (sm.maxhp - oldMax));
    sm.details = sm.getUpdatedDetails?.() ?? sm.details;
  }

  /** Remplace (slot) ou ajoute (slot = -1) une attaque dans le simulateur. */
  syncMove(uid, moveId, slot) {
    const sm = this.simMon(uid);
    if (!sm) return;
    const move = dex.moves.get(moveId);
    const newSlot = { move: move.name, id: move.id, pp: maxPP(move.id), maxpp: maxPP(move.id), target: move.target, disabled: false, disabledSource: '', used: false };
    const lists = sm.transformed ? [sm.baseMoveSlots] : [sm.baseMoveSlots, sm.moveSlots];
    for (const list of [...new Set(lists)]) {
      if (slot >= 0) list[slot] = newSlot;
      else if (sm.set.hiddenSlot) list.splice(list.length - 1, 0, newSlot);
      else list.push(newSlot);
    }
  }

  /** Fin du combat : PV, PP et statuts du simulateur -> Pokémon persistants. */
  writeBack() {
    for (const sm of this.battle.p1.pokemon) {
      const mon = this.persistent(sm.set.name);
      if (!mon) continue;
      mon.hp = sm.fainted ? 0 : Math.min(sm.hp, sm.maxhp);
      mon.status = sm.fainted || sm.status === 'fnt' ? '' : sm.status || '';
      mon.moves.forEach((m, i) => {
        const slot = sm.baseMoveSlots[i];
        if (slot && slot.id === m.id) m.pp = Math.min(slot.pp, maxPP(m.id));
      });
    }
  }

  /** État d'un Pokémon adverse (pour la capture). */
  foeSnapshot() {
    const sm = this.activeSim(FOE_SIDE);
    const mon = this.persistent(sm.set.name);
    return { mon, hp: sm.hp, maxhp: sm.maxhp, status: sm.status && sm.status !== 'fnt' ? sm.status : '' };
  }

  destroy() {
    try { this.battle.destroy(); } catch { /* déjà détruit */ }
  }
}
