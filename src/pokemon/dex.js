/**
 * Données Pokémon (Gen 5) : espèces, attaques apprises, stats, expérience,
 * évolution. S'appuie sur le Pokédex de @pkmn/sim (Showdown) restreint à la Gen 5,
 * complété par dex-extra.json (XP de base, courbe d'XP, taux de capture).
 */
import { Dex } from '@pkmn/sim';
import EXTRA from '../data/generated/dex-extra.json';

export const dex = Dex.forGen(5);
export const MAX_LEVEL = 100;
export const MAX_DEX = 649;

const toId = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const rand = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rand(arr.length)];

export function getSpecies(nameOrId) {
  const sp = dex.species.get(nameOrId);
  if (!sp.exists) throw new Error(`Espèce inconnue : ${nameOrId}`);
  if (sp.num < 1 || sp.num > MAX_DEX) throw new Error(`${sp.name} n'est pas un Pokémon de la Gen 1 à 5`);
  return sp;
}

/** [baseExp, growthRateId, captureRate] — valeurs par défaut si absentes. */
function extraOf(sp) {
  return EXTRA[sp.id] || EXTRA[toId(sp.baseSpecies)] || [64, 2, 45];
}
export const baseExpOf = (sp) => extraOf(sp)[0];
export const growthOf = (sp) => extraOf(sp)[1];
export const captureRateOf = (sp) => extraOf(sp)[2];

/**
 * XP totale nécessaire pour atteindre le niveau n (formules officielles des 6 courbes).
 * growth : 1 lente, 2 moyenne, 3 rapide, 4 parabolique, 5 erratique, 6 fluctuante.
 */
export function expForLevel(growth, n) {
  if (n <= 1) return 0;
  const n3 = n ** 3;
  switch (growth) {
    case 1: return Math.floor((5 * n3) / 4);
    case 3: return Math.floor((4 * n3) / 5);
    case 4: return Math.floor((6 / 5) * n3 - 15 * n * n + 100 * n - 140);
    case 5:
      if (n <= 50) return Math.floor((n3 * (100 - n)) / 50);
      if (n <= 68) return Math.floor((n3 * (150 - n)) / 100);
      if (n <= 98) return Math.floor((n3 * Math.floor((1911 - 10 * n) / 3)) / 500);
      return Math.floor((n3 * (160 - n)) / 100);
    case 6:
      if (n <= 15) return Math.floor((n3 * (Math.floor((n + 1) / 3) + 24)) / 50);
      if (n <= 36) return Math.floor((n3 * (n + 14)) / 50);
      return Math.floor((n3 * (Math.floor(n / 2) + 32)) / 50);
    default: return n3;
  }
}

/** Attaques apprises par montée de niveau en Gen 5 : [{ id, level }] triées par niveau. */
const learnsetCache = new Map();
export async function levelMoves(speciesId) {
  const sp = getSpecies(speciesId);
  if (learnsetCache.has(sp.id)) return learnsetCache.get(sp.id);
  let data = await dex.learnsets.get(sp.id);
  // Certaines formes n'ont pas leur propre liste : on prend celle de l'espèce de base.
  if (!data?.learnset && sp.baseSpecies !== sp.name) data = await dex.learnsets.get(toId(sp.baseSpecies));
  const list = [];
  for (const [id, sources] of Object.entries(data?.learnset || {})) {
    for (const src of sources) {
      const m = /^5L(\d+)$/.exec(src);
      if (m) list.push({ id, level: +m[1] });
    }
  }
  list.sort((a, b) => a.level - b.level);
  learnsetCache.set(sp.id, list);
  return list;
}

/** Les 4 dernières attaques apprises à ce niveau (comme un Pokémon sauvage). */
export async function defaultMoves(speciesId, level) {
  const learned = (await levelMoves(speciesId)).filter((m) => m.level <= level).map((m) => m.id);
  const unique = [...new Set(learned.reverse())].slice(0, 4).reverse();
  return unique.length ? unique : ['tackle'];
}

/** Attaques apprises exactement à ce niveau. */
export async function movesLearnedAt(speciesId, level) {
  return (await levelMoves(speciesId)).filter((m) => m.level === level).map((m) => m.id);
}

export function maxPP(moveId) {
  // PP de base, sans PP Plus (le simulateur suppose 3 PP Plus : on corrige au lancement du combat)
  return dex.moves.get(moveId).pp || 1;
}

/** Stats calculées avec exactement la même formule que le simulateur. */
export function calcStats(mon) {
  const sp = getSpecies(mon.species);
  const nature = dex.natures.get(mon.nature);
  const out = {};
  for (const s of ['hp', 'atk', 'def', 'spa', 'spd', 'spe']) {
    const base = sp.baseStats[s];
    const iv = mon.ivs[s];
    const ev = Math.floor(mon.evs[s] / 4);
    if (s === 'hp') {
      out.hp = sp.baseStats.hp === 1 ? 1 : Math.floor(((2 * base + iv + ev + 100) * mon.level) / 100 + 10);
      continue;
    }
    let v = Math.floor(((2 * base + iv + ev) * mon.level) / 100 + 5);
    if (nature.plus === s) v = Math.floor((v * 110) / 100);
    if (nature.minus === s) v = Math.floor((v * 90) / 100);
    out[s] = v;
  }
  return out;
}
export const maxHpOf = (mon) => calcStats(mon).hp;

function randomGender(sp) {
  if (sp.gender) return sp.gender === 'N' ? 'N' : sp.gender;
  const ratioM = sp.genderRatio?.M ?? 0.5;
  return Math.random() < ratioM ? 'M' : 'F';
}

const NATURES = ['Hardy', 'Lonely', 'Brave', 'Adamant', 'Naughty', 'Bold', 'Docile', 'Relaxed', 'Impish', 'Lax',
  'Timid', 'Hasty', 'Serious', 'Jolly', 'Naive', 'Modest', 'Mild', 'Quiet', 'Bashful', 'Rash',
  'Calm', 'Gentle', 'Sassy', 'Careful', 'Quirky'];

/**
 * Crée un Pokémon "persistant" (celui qu'on sauvegarde).
 * opts : { moves, nature, ability, gender, ivs, nickname, ot }
 */
export async function createPokemon(species, level, opts = {}) {
  const sp = getSpecies(species);
  const abilities = [sp.abilities[0], sp.abilities[1]].filter(Boolean);
  const moves = opts.moves?.length ? opts.moves.map(toId) : await defaultMoves(sp.id, level);
  const ivs = opts.ivs || Object.fromEntries(['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((s) => [s, rand(32)]));
  const mon = {
    uid: Math.random().toString(36).slice(2, 10),
    species: sp.name,
    nickname: opts.nickname || null,
    level,
    exp: expForLevel(growthOf(sp), level),
    gender: opts.gender || randomGender(sp),
    nature: opts.nature || pick(NATURES),
    ability: opts.ability || pick(abilities),
    ivs,
    evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    moves: moves.map((id) => ({ id, pp: maxPP(id) })),
    hp: 0,
    status: '',
    item: opts.item || '',
    ot: opts.ot || '',
  };
  mon.hp = maxHpOf(mon);
  return mon;
}

export function displayName(mon, speciesNameFn) {
  return mon.nickname || speciesNameFn(mon.species);
}

export function healMon(mon) {
  mon.hp = maxHpOf(mon);
  mon.status = '';
  for (const m of mon.moves) m.pp = maxPP(m.id);
}

/**
 * Expérience gagnée en Gen 5 (formule "à l'échelle" de N/B).
 * @param fainted  le Pokémon K.O. (persistant ou set du simulateur : species + level)
 * @param recipientLevel  niveau du Pokémon qui gagne l'XP
 * @param trainer  true si combat de dresseur (x1,5)
 * @param share   nombre de Pokémon qui se partagent l'XP
 */
export function expGain(fainted, recipientLevel, trainer, share = 1) {
  const sp = getSpecies(fainted.species);
  const a = trainer ? 1.5 : 1;
  const b = baseExpOf(sp);
  const L = fainted.level;
  const Lp = recipientLevel;
  const scale = ((2 * L + 10) / (L + Lp + 10)) ** 2.5;
  return Math.floor(((a * b * L) / (5 * share)) * scale) + 1;
}

/** Ajoute de l'XP ; renvoie la liste des niveaux atteints (peut être vide). */
export function addExp(mon, amount) {
  const sp = getSpecies(mon.species);
  const g = growthOf(sp);
  const cap = expForLevel(g, MAX_LEVEL);
  mon.exp = Math.min(cap, mon.exp + amount);
  const levels = [];
  while (mon.level < MAX_LEVEL && mon.exp >= expForLevel(g, mon.level + 1)) {
    const oldMax = maxHpOf(mon);
    mon.level++;
    const newMax = maxHpOf(mon);
    if (mon.hp > 0) mon.hp = Math.min(newMax, mon.hp + (newMax - oldMax));
    levels.push(mon.level);
  }
  return levels;
}

/** Fraction (0..1) de la barre d'XP vers le niveau suivant. */
export function expProgress(mon) {
  const g = growthOf(getSpecies(mon.species));
  if (mon.level >= MAX_LEVEL) return 1;
  const lo = expForLevel(g, mon.level);
  const hi = expForLevel(g, mon.level + 1);
  return Math.max(0, Math.min(1, (mon.exp - lo) / (hi - lo)));
}

/**
 * Évolution par niveau possible ? Renvoie le nom de l'espèce cible ou null.
 * (Les évolutions par pierre, échange, bonheur… seront ajoutées plus tard.)
 */
export function levelEvolution(mon) {
  const sp = getSpecies(mon.species);
  for (const evoName of sp.evos || []) {
    const evo = dex.species.get(evoName);
    if (!evo.exists || evo.num > MAX_DEX) continue;
    if (evo.evoType || !evo.evoLevel) continue; // seulement l'évolution "classique" par niveau
    if (evo.evoCondition) continue; // conditions spéciales (heure, stats…) non gérées
    if (evo.gender && evo.gender !== mon.gender) continue; // ex. Cheniti
    if (mon.level >= evo.evoLevel) return evo.name;
  }
  return null;
}

/** Fait évoluer en conservant les PV perdus (comme dans les jeux). */
export function evolve(mon, intoSpecies) {
  const oldMax = maxHpOf(mon);
  const lost = oldMax - mon.hp;
  const evo = getSpecies(intoSpecies);
  mon.species = evo.name;
  const abil = [evo.abilities[0], evo.abilities[1]].filter(Boolean);
  if (!abil.includes(mon.ability)) mon.ability = abil[0];
  mon.hp = Math.max(mon.hp > 0 ? 1 : 0, maxHpOf(mon) - lost);
}

export function typeEffectiveness(moveType, defenderTypes) {
  if (!dex.getImmunity(moveType, defenderTypes)) return 0;
  return 2 ** dex.getEffectiveness(moveType, defenderTypes);
}
