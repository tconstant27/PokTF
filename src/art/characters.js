/**
 * Sprites de personnages pour la carte, générés en code à partir d'une fiche
 * d'apparence (la même que pour les portraits de combat) :
 *   { skin, hair, hairStyle: 'short'|'spiky'|'long'|'slick'|'bun', shirt, pants?, accessory }
 *
 * Planche produite : 3 colonnes (immobile, pas 1, pas 2) x 4 lignes (bas, gauche, droite, haut),
 * cadres de 16x20 pixels. Pour utiliser tes propres planches, mets un PNG au même format
 * dans public/characters/<id>.png et renseigne `sprite: 'characters/<id>.png'` dans la fiche.
 */

export const FRAME_W = 16;
export const FRAME_H = 20;
export const DIRS = ['down', 'left', 'right', 'up'];
const OUTLINE = '#20242c';

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `#${((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0')}`;
}

/** Dessine une image 16x20 dans une grille de couleurs, puis ajoute un contour. */
function frame(look, dir, step) {
  const L = { skin: '#f2c9a0', hair: '#3a2a1e', hairStyle: 'short', shirt: '#d8402c', pants: '#384868', accessory: 'none', ...look };
  const g = Array.from({ length: FRAME_H }, () => Array(FRAME_W).fill(null));
  const R = (x, y, w, h, c) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (j >= 0 && j < FRAME_H && i >= 0 && i < FRAME_W) g[j][i] = c;
  };
  const bob = step === 0 ? 0 : 1; // léger rebond pendant la marche
  const y0 = bob;
  const side = dir === 'left' || dir === 'right';

  // Jambes
  const pants = L.pants;
  if (side) {
    if (step === 0) R(6, 15, 4, 5, pants);
    else if (step === 1) { R(5, 15, 3, 4, pants); R(8, 15, 3, 5, shade(pants, -20)); }
    else { R(5, 15, 3, 5, shade(pants, -20)); R(8, 15, 3, 4, pants); }
  } else {
    const lh = step === 1 ? 3 : 4;
    const rh = step === 2 ? 3 : 4;
    R(5, 15 + y0, 3, lh, pants);
    R(8, 15 + y0, 3, rh, pants);
    R(5, 15 + y0 + lh, 3, 1, '#303030');
    R(8, 15 + y0 + rh, 3, 1, '#303030');
  }

  // Corps
  R(4, 10 + y0, 8, 6, L.shirt);
  R(4, 10 + y0, 8, 1, shade(L.shirt, 35));
  if (!side) {
    const swing = step === 0 ? 0 : step === 1 ? 1 : -1;
    R(3, 11 + y0 + swing, 1, 4, L.shirt); R(12, 11 + y0 - swing, 1, 4, L.shirt);
    R(3, 15 + y0 + swing, 1, 1, L.skin); R(12, 15 + y0 - swing, 1, 1, L.skin);
  } else {
    const ax = dir === 'left' ? 9 : 6;
    const swing = step === 0 ? 0 : step === 1 ? -1 : 1;
    R(ax + swing, 11 + y0, 1, 4, shade(L.shirt, -25)); R(ax + swing, 15 + y0, 1, 1, L.skin);
  }

  // Tête
  R(4, 2 + y0, 8, 8, L.skin);
  const h = L.hair, hd = shade(L.hair, -30), hl = shade(L.hair, 40);
  const eye = '#202020';
  if (dir === 'down') {
    R(5, 6 + y0, 1, 2, eye); R(10, 6 + y0, 1, 2, eye);
    R(7, 9 + y0, 2, 1, shade(L.skin, -40));
  } else if (dir === 'left') {
    R(5, 6 + y0, 1, 2, eye);
  } else if (dir === 'right') {
    R(10, 6 + y0, 1, 2, eye);
  }

  // Cheveux
  const back = dir === 'up';
  switch (L.hairStyle) {
    case 'spiky':
      R(3, 1 + y0, 10, 4, h); R(4, 0 + y0, 2, 1, h); R(7, -1 + y0, 2, 2, h); R(10, 0 + y0, 2, 1, h);
      break;
    case 'long':
      R(3, 1 + y0, 10, 4, h); R(3, 5 + y0, 2, 7, h); R(11, 5 + y0, 2, 7, h);
      break;
    case 'slick':
      R(3, 1 + y0, 10, 3, h); R(3, 4 + y0, 2, 2, h); R(11, 4 + y0, 1, 1, h);
      break;
    case 'bun':
      R(3, 1 + y0, 10, 4, h); R(6, -1 + y0, 4, 2, h);
      break;
    default:
      R(3, 1 + y0, 10, 4, h); R(3, 5 + y0, 1, 2, h); R(12, 5 + y0, 1, 2, h);
  }
  R(5, 1 + y0, 4, 1, hl);
  if (back) R(3, 2 + y0, 10, 8, h), R(4, 8 + y0, 8, 1, hd);
  if (side) {
    // nuque côté opposé au regard
    if (dir === 'left') R(10, 2 + y0, 3, 6, h); else R(3, 2 + y0, 3, 6, h);
  }

  // Accessoires
  switch (L.accessory) {
    case 'cap': {
      const c = shade(L.shirt, -10);
      R(3, 0 + y0, 10, 3, c); R(4, 0 + y0, 6, 1, shade(c, 40));
      if (dir === 'down') R(4, 3 + y0, 8, 1, shade(c, -30));
      if (dir === 'left') R(1, 3 + y0, 5, 1, shade(c, -30));
      if (dir === 'right') R(10, 3 + y0, 5, 1, shade(c, -30));
      break;
    }
    case 'headset':
      R(3, 0 + y0, 10, 1, '#303030');
      if (dir !== 'right') R(2, 5 + y0, 2, 3, '#e04848');
      if (dir !== 'left') R(12, 5 + y0, 2, 3, '#e04848');
      break;
    case 'glasses':
      if (dir === 'down') { R(4, 6 + y0, 3, 2, '#303848'); R(9, 6 + y0, 3, 2, '#303848'); R(7, 6 + y0, 2, 1, '#303848'); }
      if (dir === 'left') R(4, 6 + y0, 3, 2, '#303848');
      if (dir === 'right') R(9, 6 + y0, 3, 2, '#303848');
      break;
    case 'crown':
      R(4, -1 + y0, 8, 2, '#f0c838'); R(4, -2 + y0, 1, 1, '#f0c838'); R(7, -2 + y0, 2, 1, '#f0c838'); R(11, -2 + y0, 1, 1, '#f0c838');
      break;
    default: break;
  }

  // Contour
  const out = g.map((row) => row.slice());
  for (let y = 0; y < FRAME_H; y++) {
    for (let x = 0; x < FRAME_W; x++) {
      if (g[y][x]) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx]);
      if (n) out[y][x] = OUTLINE;
    }
  }
  return out;
}

/** Planche complète (canvas 48x80). */
export function characterSheet(look) {
  const c = document.createElement('canvas');
  c.width = FRAME_W * 3;
  c.height = FRAME_H * 4;
  const ctx = c.getContext('2d');
  DIRS.forEach((dir, row) => {
    for (let step = 0; step < 3; step++) {
      const g = frame(look, dir, step);
      for (let y = 0; y < FRAME_H; y++) {
        for (let x = 0; x < FRAME_W; x++) {
          if (!g[y][x]) continue;
          ctx.fillStyle = g[y][x];
          ctx.fillRect(step * FRAME_W + x, row * FRAME_H + y, 1, 1);
        }
      }
    }
  });
  return c;
}

/** Numéro de cadre dans la planche. */
export const frameIndex = (dir, step) => DIRS.indexOf(dir) * 3 + step;
