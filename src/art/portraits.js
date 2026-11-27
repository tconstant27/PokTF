/**
 * Portraits de dresseurs en pixel art, générés en SVG à partir d'une petite fiche
 * d'apparence. Graphismes originaux de remplacement : pour mettre ta propre image,
 * renseigne `portraitImage: 'portraits/nom.png'` dans la fiche du dresseur.
 *
 * Fiche : { skin, hair, hairStyle: 'short'|'spiky'|'long'|'slick'|'bun', shirt,
 *           accessory: 'none'|'cap'|'headset'|'glasses'|'crown' }
 * Grille : 32 x 40 "pixels" (affichée à l'échelle 2 en combat).
 */

const W = 32;
const H = 40;

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  const r = c(n >> 16), g = c((n >> 8) & 255), b = c(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function portraitSVG(spec = {}) {
  const s = { skin: '#f2c9a0', hair: '#3a2a1e', hairStyle: 'short', shirt: '#d8402c', accessory: 'none', ...spec };
  const px = [];
  const R = (x, y, w, h, fill) => px.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`);
  const outline = '#1c1c24';

  // Cheveux longs derrière la tête
  if (s.hairStyle === 'long') { R(7, 9, 18, 20, outline); R(8, 10, 16, 18, s.hair); }
  if (s.hairStyle === 'bun') { R(13, 2, 6, 5, outline); R(14, 3, 4, 3, s.hair); }

  // Corps (t-shirt)
  R(4, 29, 24, 11, outline);
  R(5, 30, 22, 10, s.shirt);
  R(5, 30, 22, 2, shade(s.shirt, 30));
  R(5, 36, 22, 4, shade(s.shirt, -25));
  // Badge "T" de l'asso sur le t-shirt
  R(19, 32, 5, 5, '#f0c838'); R(20, 33, 3, 1, outline); R(21, 33, 1, 3, outline);

  // Cou
  R(13, 25, 6, 5, outline); R(14, 25, 4, 5, shade(s.skin, -25));

  // Tête
  R(9, 9, 14, 17, outline);
  R(10, 10, 12, 15, s.skin);
  R(10, 22, 12, 3, shade(s.skin, -12));
  R(8, 15, 2, 4, s.skin); R(22, 15, 2, 4, s.skin); // oreilles
  // Yeux + bouche
  R(12, 16, 2, 3, outline); R(18, 16, 2, 3, outline);
  R(12, 16, 1, 1, '#ffffff'); R(18, 16, 1, 1, '#ffffff');
  R(14, 21, 4, 1, shade(s.skin, -60));

  // Coiffures
  const h = s.hair, hd = shade(s.hair, -30), hl = shade(s.hair, 35);
  switch (s.hairStyle) {
    case 'spiky':
      R(9, 7, 14, 6, h); R(9, 12, 2, 4, h); R(21, 12, 2, 4, h);
      R(9, 4, 3, 3, h); R(13, 3, 3, 4, h); R(17, 4, 3, 3, h); R(21, 5, 2, 3, h);
      R(12, 8, 6, 1, hl);
      break;
    case 'long':
      R(9, 7, 14, 6, h); R(9, 12, 2, 10, h); R(21, 12, 2, 10, h); R(12, 8, 7, 1, hl);
      break;
    case 'slick':
      R(9, 7, 14, 5, h); R(9, 11, 2, 4, h); R(21, 11, 2, 3, h); R(15, 7, 1, 4, hd); R(10, 8, 4, 1, hl);
      break;
    case 'bun':
      R(9, 7, 14, 5, h); R(9, 11, 2, 5, h); R(21, 11, 2, 5, h); R(12, 8, 8, 1, hl);
      break;
    default: // short
      R(9, 7, 14, 5, h); R(9, 11, 2, 4, h); R(21, 11, 2, 4, h); R(11, 11, 4, 1, h); R(12, 8, 6, 1, hl);
  }

  // Accessoires
  switch (s.accessory) {
    case 'cap':
      R(8, 5, 16, 6, outline); R(9, 6, 14, 4, s.shirt); R(9, 6, 14, 1, shade(s.shirt, 40));
      R(15, 10, 12, 2, outline); R(16, 10, 10, 1, shade(s.shirt, -30));
      break;
    case 'headset':
      R(9, 5, 14, 2, outline); R(7, 13, 3, 7, outline); R(22, 13, 3, 7, outline);
      R(8, 14, 1, 5, '#e04848'); R(23, 14, 1, 5, '#e04848');
      R(9, 19, 1, 3, outline); R(10, 22, 4, 1, outline); R(14, 21, 2, 2, '#e04848');
      break;
    case 'glasses':
      R(11, 15, 4, 5, outline); R(17, 15, 4, 5, outline); R(15, 16, 2, 1, outline);
      R(12, 16, 2, 3, '#a8d8f0'); R(18, 16, 2, 3, '#a8d8f0');
      break;
    case 'crown':
      R(10, 2, 12, 5, outline); R(11, 3, 10, 3, '#f0c838');
      R(10, 0, 2, 3, outline); R(15, 0, 2, 3, outline); R(20, 0, 2, 3, outline);
      R(15, 3, 2, 2, '#e04848');
      break;
    default: break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" shape-rendering="crispEdges">${px.join('')}</svg>`;
}

export function portraitDataURL(spec) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(portraitSVG(spec))}`;
}
