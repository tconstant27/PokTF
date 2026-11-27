/**
 * Traductions françaises.
 * Les noms de Pokémon, d'attaques et de talents viennent de
 * src/data/generated/fr-names.json (généré par `npm run data:fr`).
 * Si une traduction manque, on retombe sur le nom anglais de Showdown.
 */
import FR from '../data/generated/fr-names.json';
import { Dex } from '@pkmn/sim';

const dex = Dex.forGen(5);
const toId = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

export function speciesName(speciesOrName) {
  const sp = dex.species.get(speciesOrName);
  const base = toId(sp.baseSpecies || sp.name);
  return FR.species[base] || FR.species[sp.id] || sp.name;
}

export function moveName(move) {
  const m = dex.moves.get(move);
  return FR.moves[m.id] || m.name;
}

export function abilityName(ability) {
  const a = dex.abilities.get(ability);
  return FR.abilities[a.id] || a.name || '—';
}

export const TYPES_FR = {
  Normal: 'Normal', Fire: 'Feu', Water: 'Eau', Electric: 'Électrik', Grass: 'Plante', Ice: 'Glace',
  Fighting: 'Combat', Poison: 'Poison', Ground: 'Sol', Flying: 'Vol', Psychic: 'Psy', Bug: 'Insecte',
  Rock: 'Roche', Ghost: 'Spectre', Dragon: 'Dragon', Dark: 'Ténèbres', Steel: 'Acier', '???': '???',
};

/** Couleurs des types (choisies pour l'interface, proches des conventions habituelles). */
export const TYPE_COLORS = {
  Normal: '#9c9c78', Fire: '#e8702c', Water: '#5888e8', Electric: '#e8c020', Grass: '#60b840',
  Ice: '#78c8c8', Fighting: '#b03028', Poison: '#984098', Ground: '#d0a850', Flying: '#9080e0',
  Psychic: '#f05080', Bug: '#98a820', Rock: '#a89038', Ghost: '#6a5890', Dragon: '#6838f0',
  Dark: '#685848', Steel: '#a8a8c0', '???': '#68a090',
};

export const STATUS_FR = {
  brn: { short: 'BRU', color: '#e8702c', name: 'brûlé' },
  par: { short: 'PAR', color: '#d8b020', name: 'paralysé' },
  psn: { short: 'PSN', color: '#a048a0', name: 'empoisonné' },
  tox: { short: 'PSN', color: '#702070', name: 'gravement empoisonné' },
  slp: { short: 'SOM', color: '#8888a0', name: 'endormi' },
  frz: { short: 'GEL', color: '#58b8e0', name: 'gelé' },
};

export const STATS_FR = { hp: 'PV', atk: 'Attaque', def: 'Défense', spa: 'Atq. Spé.', spd: 'Déf. Spé.', spe: 'Vitesse', accuracy: 'Précision', evasion: 'Esquive' };

export const NATURES_FR = {
  Hardy: 'Hardi', Lonely: 'Solo', Brave: 'Brave', Adamant: 'Rigide', Naughty: 'Mauvais',
  Bold: 'Assuré', Docile: 'Docile', Relaxed: 'Relax', Impish: 'Malin', Lax: 'Lâche',
  Timid: 'Timide', Hasty: 'Pressé', Serious: 'Sérieux', Jolly: 'Jovial', Naive: 'Naïf',
  Modest: 'Modeste', Mild: 'Doux', Quiet: 'Discret', Bashful: 'Pudique', Rash: 'Foufou',
  Calm: 'Calme', Gentle: 'Gentil', Sassy: 'Malpoli', Careful: 'Prudent', Quirky: 'Bizarre',
};

export const WEATHER_FR = {
  RainDance: { start: 'Il commence à pleuvoir !', up: 'La pluie continue de tomber.', end: 'La pluie s’est arrêtée.' },
  SunnyDay: { start: 'Les rayons du soleil brillent !', up: 'Le soleil brille fort.', end: 'Les effets du soleil disparaissent.' },
  Sandstorm: { start: 'Une tempête de sable se lève !', up: 'La tempête de sable fait rage.', end: 'La tempête de sable se calme.' },
  Hail: { start: 'Il commence à grêler !', up: 'La grêle continue de tomber.', end: 'La grêle s’est arrêtée.' },
};
