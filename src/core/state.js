/**
 * État de la partie + sauvegarde dans localStorage.
 * Tout ce qui doit survivre à un rechargement de page vit dans `game`.
 */
import { STORY } from '../data/story.js';
import { getSpecies } from '../pokemon/dex.js';

const SAVE_KEY = 'triforce-pokemon-save-v1';
const SAVE_VERSION = 1;

export const PARTY_MAX = 6;

/** Partie en cours (null tant qu'aucune partie n'est chargée). */
export let game = null;

export function newGame(playerName, look) {
  game = {
    version: SAVE_VERSION,
    player: { name: playerName || STORY.defaultPlayerName, look: { ...STORY.defaultPlayerLook, ...(look || {}) } },
    party: [],
    box: [], // "PC" : Pokémon capturés quand l'équipe est pleine
    bag: { ...STORY.startingBag },
    money: STORY.startingMoney,
    badges: [],
    defeated: [], // id des dresseurs battus
    flags: {}, // drapeaux de scénario libres (ex. flags.starterChosen = true)
    seen: [], // numéros du Pokédex vus
    caught: [], // numéros du Pokédex capturés
    position: { ...STORY.start }, // { map, x, y, facing } ou { map, spawn, facing }
    lastHeal: { ...STORY.start }, // retour après une défaite
    personality: null, // résultat du questionnaire
    playTime: 0,
    createdAt: Date.now(),
  };
  return game;
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.version !== SAVE_VERSION) console.warn('Version de sauvegarde différente, tentative de chargement quand même');
    game = data;
    return game;
  } catch (e) {
    console.error('Sauvegarde illisible', e);
    return null;
  }
}

export function saveGame() {
  if (!game) return false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(game));
    return true;
  } catch (e) {
    console.error('Impossible de sauvegarder', e);
    return false;
  }
}

export function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* rien */ }
  game = null;
}

/** Ajoute un Pokémon à l'équipe, ou au PC si l'équipe est pleine. Renvoie 'party' | 'box'. */
export function addPokemon(mon) {
  markCaught(mon);
  if (game.party.length < PARTY_MAX) { game.party.push(mon); return 'party'; }
  game.box.push(mon);
  return 'box';
}

export function markSeen(num) { if (!game.seen.includes(num)) game.seen.push(num); }
export function markCaught(mon) {
  const num = getSpecies(mon.species).num;
  markSeen(num);
  if ( !game.caught.includes(num)) game.caught.push(num);
}

export function addItem(id, n = 1) { game.bag[id] = (game.bag[id] || 0) + n; }
export function removeItem(id, n = 1) {
  if ((game.bag[id] || 0) < n) return false;
  game.bag[id] -= n;
  if (game.bag[id] <= 0) delete game.bag[id];
  return true;
}

export const firstHealthy = () => game.party.find((m) => m.hp > 0) || null;
export const allFainted = () => !game.party.some((m) => m.hp > 0);
