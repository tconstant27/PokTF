/**
 * Résolution du jeu. Le canvas fait 512x384 pour accepter aussi bien des tuiles
 * 16x16 (affichées en x2) que 32x32 (format Pokémon Essentials, affichées en x1).
 * Les scènes conçues pour l'écran DS (256x192 : combat, menus) zooment x2.
 */
export const GAME_W = 512;
export const GAME_H = 384;

/** Caméra "écran DS" : affiche la zone 256x192 en plein écran. */
export function useDsView(scene) {
  const cam = scene.cameras.main;
  cam.setZoom(GAME_W / 256);
  cam.centerOn(128, 96);
  return cam;
}
