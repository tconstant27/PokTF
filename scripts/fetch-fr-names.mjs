/**
 * Génère src/data/generated/fr-names.json (noms français des Pokémon (#1-649),
 * des attaques et des talents) et dex-extra.json (XP de base, courbe, taux de
 * capture), à partir des CSV publics de PokeAPI (données texte
 * uniquement, aucune image). Usage : node scripts/fetch-fr-names.mjs
 * Les clés sont les identifiants Showdown (minuscules, sans espace ni tiret).
 */
import { writeFileSync } from 'node:fs';

const BASE = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const FR = '5'; // local_language_id du français dans PokeAPI
const toId = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

async function csv(name) {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`${name} : HTTP ${res.status}`);
  const lines = (await res.text()).trim().split('\n');
  const head = lines.shift().split(',');
  return lines.map((l) => {
    // CSV simple : les noms ne contiennent pas de virgule pour les colonnes utilisées
    const cells = l.split(',');
    return Object.fromEntries(head.map((h, i) => [h, cells[i]]));
  });
}

async function names(entityCsv, namesCsv, idCol, maxId = Infinity) {
  const ents = await csv(entityCsv);
  const idToKey = new Map(ents.filter((e) => +e.id <= maxId).map((e) => [e.id, toId(e.identifier)]));
  const out = {};
  for (const r of await csv(namesCsv)) {
    if (r.local_language_id !== FR) continue;
    const key = idToKey.get(r[idCol]);
    if (key && r.name) out[key] = r.name;
  }
  return out;
}

const data = {
  species: await names('pokemon_species.csv', 'pokemon_species_names.csv', 'pokemon_species_id', 649),
  moves: await names('moves.csv', 'move_names.csv', 'move_id'),
  abilities: await names('abilities.csv', 'ability_names.csv', 'ability_id'),
};
writeFileSync('src/data/generated/fr-names.json', JSON.stringify(data));

// Données de jeu absentes de Showdown : expérience de base, courbe d'XP, taux de capture.
// Format : { "<id showdown>": [baseExp, growthRateId, captureRate] }
// growthRateId PokeAPI : 1 lente, 2 moyenne, 3 rapide, 4 parabolique, 5 erratique, 6 fluctuante
const species = (await csv('pokemon_species.csv')).filter((s) => +s.id <= 649);
const baseExp = new Map((await csv('pokemon.csv')).map((p) => [p.species_id + (p.is_default === '1' ? '' : '-alt'), +p.base_experience]));
const extra = {};
for (const s of species) extra[toId(s.identifier)] = [baseExp.get(s.id) || 64, +s.growth_rate_id, +s.capture_rate];
writeFileSync('src/data/generated/dex-extra.json', JSON.stringify(extra));
console.log(`OK : données d'XP/capture pour ${Object.keys(extra).length} espèces`);
console.log(`OK : ${Object.keys(data.species).length} Pokémon, ${Object.keys(data.moves).length} attaques, ${Object.keys(data.abilities).length} talents`);
