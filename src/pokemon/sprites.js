/**
 * Chargement des sprites Pokémon fournis par l'utilisateur :
 *   public/sprites/{id}.png       (face)
 *   public/sprites/back/{id}.png  (dos)
 * id = numéro du Pokédex national sans zéros (25.png = Pikachu), comme le dossier
 * "black-white" de PokeAPI/sprites. Aucun sprite officiel n'est fourni avec le jeu.
 * Si un fichier manque, on génère une silhouette de remplacement avec le nom.
 */

const BASE = import.meta.env.BASE_URL || './';

// Noms de fichiers façon Pokémon Essentials (Graphics/Pokemon/Front/PIKACHU.png)
const ESS_EXCEPTIONS = { nidoranf: 'NIDORANfE', nidoranm: 'NIDORANmA' };
export function essentialsName(speciesId) {
  const id = String(speciesId).toLowerCase().replace(/[^a-z0-9]/g, '');
  return ESS_EXCEPTIONS[id] || id.toUpperCase();
}

export function spriteUrl(num, back = false) {
  return `${BASE}sprites/${back ? 'back/' : ''}${num}.png`;
}

/** Sprite au format Essentials : public/sprites/Front/PIKACHU.png, public/sprites/Back/PIKACHU.png */
export function essentialsSpriteUrl(speciesId, back = false) {
  return `${BASE}sprites/${back ? 'Back' : 'Front'}/${essentialsName(speciesId)}.png`;
}

/** Charge une image ; renvoie null si absente ou illisible. */
export function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth ? img : null);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function seeded(seed) {
  let x = (seed * 2654435761) >>> 0 || 1;
  return () => {
    x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
}

/**
 * Silhouette de remplacement (96x96) : une forme sombre différente pour chaque
 * numéro, un "?" et le nom du Pokémon.
 */
export function silhouetteCanvas(num, name, back = false) {
  const c = document.createElement('canvas');
  c.width = 96; c.height = 96;
  const g = c.getContext('2d');
  const rnd = seeded(num + (back ? 1000 : 0));
  g.fillStyle = back ? '#2e2e3a' : '#3a3a4a';
  // corps
  const bw = 26 + rnd() * 14, bh = 20 + rnd() * 14;
  g.beginPath(); g.ellipse(48, 78 - bh / 2, bw, bh, 0, 0, Math.PI * 2); g.fill();
  // tête
  const hr = 13 + rnd() * 8, hx = 48 + (rnd() - 0.5) * 16, hy = 78 - bh * 1.4 - hr * 0.5;
  g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.fill();
  // oreilles / appendices
  const n = 1 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
    const len = 8 + rnd() * 16;
    g.beginPath();
    g.moveTo(hx + Math.cos(ang - 0.35) * hr * 0.8, hy + Math.sin(ang - 0.35) * hr * 0.8);
    g.lineTo(hx + Math.cos(ang) * (hr + len), hy + Math.sin(ang) * (hr + len));
    g.lineTo(hx + Math.cos(ang + 0.35) * hr * 0.8, hy + Math.sin(ang + 0.35) * hr * 0.8);
    g.fill();
  }
  // queue
  if (rnd() > 0.4) {
    g.beginPath(); g.ellipse(48 + bw * 0.9, 66 - rnd() * 16, 6 + rnd() * 6, 12 + rnd() * 6, 0.6, 0, Math.PI * 2); g.fill();
  }
  // point d'interrogation
  g.fillStyle = '#c8c8d8';
  g.font = 'bold 22px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', hx, hy + 1);
  // nom
  if (name) {
    g.font = 'bold 10px sans-serif';
    g.lineWidth = 3;
    g.strokeStyle = '#1a1a22';
    g.strokeText(name, 48, 90);
    g.fillStyle = '#ffffff';
    g.fillText(name, 48, 90);
  }
  return c;
}

/** Nombre de lignes transparentes sous le sprite (pour poser les pieds sur le socle). */
export function bottomPadding(img) {
  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    for (let y = c.height - 1; y >= 0; y--) {
      for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 16) return c.height - 1 - y;
    }
  } catch { /* image d'une autre origine : pas de mesure */ }
  return 0;
}

/**
 * Image (ou silhouette) d'un Pokémon pour le canvas.
 * Ordre : sprites Essentials (x2, affichés à l'échelle 0,5), puis sprites numérotés 96x96.
 */
export async function pokemonImage(num, name, back = false, speciesId = null) {
  if (speciesId) {
    const ess = await loadImage(essentialsSpriteUrl(speciesId, back));
    if (ess) return { source: ess, placeholder: false, scale: ess.naturalWidth > 120 ? 0.5 : 1 };
  }
  const img = await loadImage(spriteUrl(num, back));
  if (img) return { source: img, placeholder: false };
  // Pas de sprite de dos ? On essaie la face avant de passer à la silhouette.
  if (back) {
    const front = await loadImage(spriteUrl(num, false));
    if (front) return { source: front, placeholder: false, flipped: true };
    if (speciesId) {
      const essFront = await loadImage(essentialsSpriteUrl(speciesId, false));
      if (essFront) return { source: essFront, placeholder: false, flipped: true, scale: essFront.naturalWidth > 120 ? 0.5 : 1 };
    }
  }
  return { source: silhouetteCanvas(num, name, back), placeholder: true };
}

/** Élément <img> pour les menus HTML, avec silhouette automatique en cas d'absence. */
export function spriteImg(num, name, className = '', speciesId = null) {
  const img = document.createElement('img');
  img.className = className;
  img.alt = name;
  img.draggable = false;
  const urls = [speciesId && essentialsSpriteUrl(speciesId, false), spriteUrl(num, false)].filter(Boolean);
  let i = 0;
  img.onerror = () => {
    i += 1;
    if (i < urls.length) img.src = urls[i];
    else { img.onerror = null; img.src = silhouetteCanvas(num, name).toDataURL(); }
  };
  img.src = urls[0];
  return img;
}
