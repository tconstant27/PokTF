/**
 * Registre automatique des dresseurs : chaque fichier .js de ce dossier
 * (sauf index.js) qui exporte `default` est chargé. Rien à modifier ici.
 */
const modules = import.meta.glob('./*.js', { eager: true });

export const TRAINERS = {};
for (const [path, mod] of Object.entries(modules)) {
  if (path.endsWith('/index.js') || !mod.default) continue;
  TRAINERS[mod.default.id] = mod.default;
}

export function getTrainer(id) {
  const t = TRAINERS[id];
  if (!t) throw new Error(`Dresseur inconnu : ${id} (crée src/data/trainers/${id}.js)`);
  return t;
}
