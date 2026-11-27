/**
 * Registre automatique des cartes : chaque fichier .js de ce dossier décrit une
 * carte Tiled (public/maps/<file>) et ce qui s'y trouve. Rien à modifier ici.
 */
const modules = import.meta.glob('./*.js', { eager: true });

export const MAPS = {};
for (const [path, mod] of Object.entries(modules)) {
  if (path.endsWith('/index.js') || !mod.default) continue;
  MAPS[mod.default.id] = mod.default;
}

export function getMap(id) {
  const m = MAPS[id];
  if (!m) throw new Error(`Carte inconnue : ${id} (crée src/data/maps/${id}.js)`);
  return m;
}
