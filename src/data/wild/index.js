/** Registre automatique des zones sauvages (même principe que trainers/index.js). */
const modules = import.meta.glob('./*.js', { eager: true });

export const ZONES = {};
for (const [path, mod] of Object.entries(modules)) {
  if (path.endsWith('/index.js') || !mod.default) continue;
  ZONES[mod.default.id] = mod.default;
}

/** Tire une rencontre au hasard selon les poids. */
export function rollEncounter(zoneId) {
  const zone = ZONES[zoneId];
  if (!zone) throw new Error(`Zone inconnue : ${zoneId}`);
  const total = zone.encounters.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of zone.encounters) {
    r -= e.weight;
    if (r < 0) return { species: e.species, level: e.min + Math.floor(Math.random() * (e.max - e.min + 1)), zone };
  }
  const e = zone.encounters[0];
  return { species: e.species, level: e.min, zone };
}
