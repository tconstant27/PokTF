/**
 * Scène de carte : exploration case par case façon Pokémon.
 *
 * Lit une carte Tiled (public/maps/*.json) et sa fiche (src/data/maps/*.js) :
 *   - calques de tuiles "sol", "decor", "dessus" (au-dessus des personnages)
 *   - propriétés de tuiles : collision, herbes (rencontres), comptoir (parler par-dessus)
 *   - calque d'objets "objets" : warp (porte / sortie), spawn (point d'arrivée),
 *     npc (personnage, décrit dans la fiche), sign (panneau, propriété "texte")
 *
 * Commandes : flèches = marcher (Maj = courir), Entrée / Espace / Z = parler,
 * X / Échap = menu. Sur écran tactile : croix + boutons A / B.
 */
import Phaser from 'phaser';
import { game, saveGame } from '../core/state.js';
import { STORY } from '../data/story.js';
import { getMap } from '../data/maps/index.js';
import { getTrainer } from '../data/trainers/index.js';
import { rollEncounter } from '../data/wild/index.js';
import { createPokemon, healMon } from '../pokemon/dex.js';
import { characterSheet, frameIndex, FRAME_W, FRAME_H } from '../art/characters.js';
import { GAME_W, GAME_H } from '../core/view.js';
import { TextBox, uiBusy, layer, el, clearLayer } from '../ui/dom.js';
import { openPauseMenu } from '../ui/PauseMenu.js';
import { monName } from '../ui/panels.js';
import { mountTouchPad, showTouchPad, touch, consume } from '../ui/TouchPad.js';

let T = 16; // taille des tuiles, lue dans la carte Tiled (16 ou 32)
const BASE = import.meta.env.BASE_URL || './';
const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const WALK_MS = 220;
const RUN_MS = 120;
const ENCOUNTER_RATE = 0.1; // chance de rencontre par pas dans les herbes hautes

const props = (o) => Object.fromEntries((o.properties || []).map((p) => [p.name, p.value]));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Personnage sur la carte (joueur ou PNJ). */
/**
 * Planche de personnage :
 *  - si `sheetKey` est fourni : image au format Pokémon Essentials (4 colonnes x 4 lignes,
 *    lignes bas / gauche / droite / haut, colonnes = cycle de marche) ;
 *  - sinon : personnage généré à partir de la fiche d'apparence `look`.
 */
const ESS_ROWS = { down: 0, left: 1, right: 2, up: 3 };
const ESS_COL = [0, 1, 3]; // immobile, pas 1, pas 2

class Actor {
  constructor(scene, x, y, look, facing = 'down', sheetKey = null) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.moving = false;
    this.step = 0;
    let key = sheetKey;
    if (key) {
      this.essentials = true;
      const tex = scene.textures.get(key);
      if (!tex.has(15)) {
        const src = tex.getSourceImage();
        const fw = Math.floor(src.width / 4);
        const fh = Math.floor(src.height / 4);
        for (let i = 0; i < 16; i++) tex.add(i, 0, (i % 4) * fw, Math.floor(i / 4) * fh, fw, fh);
      }
    } else {
      key = `char-${JSON.stringify(look)}`;
      if (!scene.textures.exists(key)) {
        const tex = scene.textures.addCanvas(key, characterSheet(look));
        for (let i = 0; i < 12; i++) tex.add(i, 0, (i % 3) * FRAME_W, Math.floor(i / 3) * FRAME_H, FRAME_W, FRAME_H);
      }
    }
    this.sprite = scene.add.sprite(0, 0, key, this.frame(facing, 0)).setOrigin(0.5, 1);
    this.place(x, y);
  }

  frame(dir, step) {
    return this.essentials ? ESS_ROWS[dir] * 4 + ESS_COL[step] : frameIndex(dir, step);
  }

  place(x, y) {
    this.x = x;
    this.y = y;
    this.sprite.setPosition(x * T + T / 2, y * T + T);
    this.sprite.setDepth(this.sprite.y);
  }

  face(dir) {
    this.facing = dir;
    this.sprite.setFrame(this.frame(dir, 0));
  }

  /** Avance d'une case (la case doit être libre). */
  walk(dir, ms = WALK_MS) {
    const [dx, dy] = VEC[dir];
    this.facing = dir;
    this.moving = true;
    this.x += dx;
    this.y += dy;
    this.step = this.step === 1 ? 2 : 1;
    this.sprite.setFrame(this.frame(dir, this.step));
    const half = this.scene.time.delayedCall(ms / 2, () => this.sprite.setFrame(this.frame(dir, 0)));
    return new Promise((resolve) => {
      this.scene.tweens.add({
        targets: this.sprite,
        x: this.x * T + T / 2,
        y: this.y * T + T,
        duration: ms,
        onUpdate: () => this.sprite.setDepth(this.sprite.y),
        onComplete: () => {
          half.remove(false);
          this.sprite.setFrame(this.frame(dir, 0));
          this.moving = false;
          resolve();
        },
      });
    });
  }
}

export class OverworldScene extends Phaser.Scene {
  constructor() { super('Overworld'); }

  init(data = {}) {
    this.params = data;
    let target = data.map ? data : (game.position || STORY.start);
    if (data.battleResult === 'lose') target = { ...game.lastHeal, facing: 'down' };
    this.target = target;
    this.mapId = target.map;
    this.mapDef = getMap(this.mapId);
    this.mapKey = `map-${this.mapId}`;
    this.locked = true;
    this.turnTimer = 0;
    this.npcs = [];
    this.wanderTimer = 0;
  }

  preload() {
    if (!this.cache.tilemap.exists(this.mapKey)) this.load.tilemapTiledJSON(this.mapKey, `${BASE}maps/${this.mapDef.file}`);
    // Raccords entre cartes (bords de route), facultatif
    if (!this.cache.json.exists('connections')) this.load.json('connections', `${BASE}maps/connections.json`);
  }

  async create() {
    mountTouchPad();
    showTouchPad(true);
    clearLayer('screen');
    this.cameras.main.setBackgroundColor('#101018');
    this.text = new TextBox('text');

    const raw = this.cache.tilemap.get(this.mapKey).data;
    T = raw.tilewidth || 16;
    await this.loadTilesets(raw);
    this.readObjects(raw);
    await this.loadCharacterSheets();
    this.buildMap(raw);

    // Joueur
    const start = this.resolveStart();
    this.player = new Actor(this, start.x, start.y, game.player.look, start.facing || 'down', this.sheetKey(game.player.sprite || STORY.playerSprite));

    // PNJ et décors (portes, arbres…)
    for (const [name, pos] of Object.entries(this.npcSpots)) this.spawnNpc(name, pos);
    for (const d of this.decos) {
      const key = this.sheetKey(d.sprite);
      if (!key) continue;
      const tex = this.textures.get(key);
      if (!tex.has(15)) {
        const src = tex.getSourceImage();
        const fw = Math.floor(src.width / 4);
        const fh = Math.floor(src.height / 4);
        for (let i = 0; i < 16; i++) tex.add(i, 0, (i % 4) * fw, Math.floor(i / 4) * fh, fw, fh);
      }
      d.sprite = this.add.sprite(d.x * T + T / 2, (d.y + 1) * T, key, d.frame).setOrigin(0.5, 1).setDepth((d.y + 1) * T - 1);
    }

    // Caméra : toujours 16 x 12 cases visibles, quelle que soit la taille des tuiles
    const zoom = GAME_W / (16 * T);
    const viewW = GAME_W / zoom;
    const viewH = GAME_H / zoom;
    const mw = this.map.widthInPixels;
    const mh = this.map.heightInPixels;
    const bx = mw < viewW ? -(viewW - mw) / 2 : 0;
    const by = mh < viewH ? -(viewH - mh) / 2 : 0;
    this.cameras.main.setZoom(zoom);
    this.cameras.main.setBounds(bx, by, Math.max(mw, viewW), Math.max(mh, viewH));
    this.cameras.main.startFollow(this.player.sprite, true, 1, 1, 0, T / 2);
    this.cameras.main.setRoundPixels(true);
    this.cameras.main.fadeIn(250);

    // Clavier (sans "capture" pour ne pas gêner les champs de saisie)
    this.keys = this.input.keyboard.addKeys({
      up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
      z: 'Z', space: 'SPACE', enter: 'ENTER', x: 'X', esc: 'ESC', shift: 'SHIFT',
    }, false);

    // Appuis "uniques" (parler, menu) : file d'événements, pour ne rater aucun appui bref
    this.pressQueue = [];
    this.input.keyboard.on('keydown', (ev) => { if (!ev.repeat) this.pressQueue.push(ev.key); });

    this.updatePosition();
    saveGame();
    this.events.once('shutdown', () => { this.text.hide(); clearLayer('screen'); });

    // Messages d'arrivée
    if (this.params.battleResult === 'lose') {
      await this.text.say(`${game.player.name} se précipite pour soigner ses Pokémon…`);
      this.text.hide();
    } else if (this.params.intro) {
      await this.text.say('Flèches : se déplacer (Maj pour courir).\nEntrée / Espace : parler.  X / Échap : menu.');
      this.text.hide();
    } else if (!this.params.battleResult && this.params.map && this.params.from !== this.mapId) {
      this.showMapName();
    }
    this.locked = false;
    // Arrivée sur une porte : on fait un pas pour en sortir, comme dans les jeux
    if (!this.params.battleResult && this.warpAt(this.player.x, this.player.y)) {
      const [dx, dy] = VEC[this.player.facing];
      if (!this.isBlocked(this.player.x + dx, this.player.y + dy)) {
        this.locked = true;
        await this.player.walk(this.player.facing);
        this.updatePosition();
        this.locked = false;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Chargement de la carte
  // ---------------------------------------------------------------------------
  async loadTilesets(raw) {
    const missing = raw.tilesets.filter((ts) => !this.textures.exists(`ts-${ts.name}`));
    if (!missing.length) return;
    for (const ts of missing) {
      if (!ts.image) throw new Error(`Tileset "${ts.name}" externe : dans Tiled, intègre-le à la carte (bouton "Intégrer le jeu de tuiles").`);
      this.load.image(`ts-${ts.name}`, `${BASE}maps/${ts.image}`);
    }
    await new Promise((resolve) => { this.load.once('complete', resolve); this.load.start(); });
  }

  buildMap(raw) {
    this.map = this.make.tilemap({ key: this.mapKey });
    const tilesets = raw.tilesets.map((ts) => this.map.addTilesetImage(ts.name, `ts-${ts.name}`));
    let order = -100;
    for (const l of raw.layers) {
      if (l.type !== 'tilelayer' || l.visible === false) continue; // calques cachés (collisions) : non affichés
      const layerObj = this.map.createLayer(l.name, tilesets, 0, 0);
      // "dessus…" passe au-dessus des personnages, le reste en dessous, dans l'ordre de Tiled
      layerObj?.setDepth(l.name.startsWith('dessus') ? 100000 + order : order);
      order++;
    }
    // Propriétés par case (union de tous les calques de tuiles)
    const gidProps = new Map();
    for (const ts of raw.tilesets) {
      for (const t of ts.tiles || []) gidProps.set(ts.firstgid + t.id, props(t));
    }
    this.w = raw.width;
    this.h = raw.height;
    this.cell = Array.from({ length: this.w * this.h }, () => ({}));
    // Si la carte a un calque "collisions", il est la seule source des collisions
    // (cartes converties depuis Essentials) ; sinon, on utilise la propriété "collision" des tuiles.
    const collLayer = raw.layers.find((l) => l.type === 'tilelayer' && l.name === 'collisions');
    for (const l of raw.layers) {
      if (l.type !== 'tilelayer' || l.name.startsWith('dessus')) continue;
      l.data.forEach((gid, i) => {
        const p = gidProps.get(gid & 0x1fffffff);
        if (!p) return;
        const c = this.cell[i];
        if (p.herbes) c.herbes = true;
        if (p.comptoir) c.comptoir = true;
        if (p.corniche) c.corniche = true;
        if (p.collision && !collLayer) c.collision = true;
      });
    }
    if (collLayer) collLayer.data.forEach((gid, i) => { if (gid) this.cell[i].collision = true; });
    this.mapTitle = this.mapDef.name || props(raw).nom || this.mapId;
    this.connections = (this.cache.json.get('connections') || []).flatMap((c) => [
      { from: c.a, edge: c.edgeA, off: c.offA, to: c.b, toEdge: c.edgeB, toOff: c.offB },
      { from: c.b, edge: c.edgeB, off: c.offB, to: c.a, toEdge: c.edgeA, toOff: c.offA },
    ]).filter((c) => c.from === this.mapId);
  }

  readObjects(raw) {
    this.warps = [];
    this.spawns = {};
    this.signs = new Map();
    this.npcSpots = {};
    this.decos = [];
    for (const l of raw.layers) {
      if (l.type !== 'objectgroup') continue;
      for (const o of l.objects) {
        const type = o.type || o.class || '';
        const p = props(o);
        const x = Math.floor(o.x / T);
        const y = Math.floor(o.y / T);
        const w = Math.max(1, Math.round(o.width / T));
        const h = Math.max(1, Math.round(o.height / T));
        if (type === 'warp') this.warps.push({ x, y, w, h, map: p.map, spawn: p.spawn, tx: p.x, ty: p.y, facing: p.facing });
        else if (type === 'deco') this.decos.push({ x, y, sprite: p.sprite, frame: p.frame || 0, solid: !!p.solide });
        else if (type === 'spawn') this.spawns[o.name] = { x, y };
        else if (type === 'sign') this.signs.set(`${x},${y}`, p.texte || p.text || '');
        else if (type === 'npc') this.npcSpots[o.name] = { x, y };
      }
    }
  }

  resolveStart() {
    const t = this.target;
    if (t.edge) { // arrivée par un bord : première rangée/colonne du côté concerné
      const x = t.edge === 'W' ? 0 : t.edge === 'E' ? this.w - 1 : t.x;
      const y = t.edge === 'N' ? 0 : t.edge === 'S' ? this.h - 1 : t.y;
      return { x, y, facing: t.facing };
    }
    if (Number.isInteger(t.x) && Number.isInteger(t.y)) return { x: t.x, y: t.y, facing: t.facing };
    const s = this.spawns[t.spawn] || Object.values(this.spawns)[0] || { x: Math.floor(this.w / 2), y: Math.floor(this.h / 2) };
    return { x: s.x, y: s.y, facing: t.facing };
  }

  spawnNpc(name, pos) {
    const def = this.mapDef.npcs?.[name];
    if (!def) { console.warn(`PNJ "${name}" placé dans Tiled mais absent de src/data/maps/${this.mapId}.js`); return; }
    const trainer = def.trainer ? getTrainer(def.trainer) : null;
    const look = def.look || trainer?.portrait || {};
    const actor = new Actor(this, pos.x, pos.y, look, def.facing || 'down', this.sheetKey(def.sprite || trainer?.sprite));
    actor.name = name;
    actor.def = def;
    actor.trainer = trainer;
    actor.home = { ...pos };
    this.npcs.push(actor);
  }

  /** Charge les planches de personnages (format Essentials) déclarées dans les fiches. */
  async loadCharacterSheets() {
    const paths = new Set([game.player.sprite || STORY.playerSprite, STORY.playerRunSprite, ...this.decos.map((d) => d.sprite)]);
    for (const name of Object.keys(this.npcSpots || {})) {
      const def = this.mapDef.npcs?.[name];
      if (!def) continue;
      paths.add(def.sprite || (def.trainer ? getTrainer(def.trainer).sprite : null));
    }
    const missing = [...paths].filter((p) => p && !this.textures.exists(`sheet-${p}`));
    if (!missing.length) return;
    missing.forEach((p) => this.load.image(`sheet-${p}`, `${BASE}${p}`));
    this.load.on('loaderror', (f) => console.warn(`Planche introuvable : ${f.src} — personnage généré utilisé à la place`));
    await new Promise((resolve) => { this.load.once('complete', resolve); this.load.start(); });
  }

  sheetKey(path) {
    return path && this.textures.exists(`sheet-${path}`) ? `sheet-${path}` : null;
  }

  showMapName() {
    const l = layer('screen');
    const tag = el('div', { class: 'map-name' }, this.mapTitle);
    l.append(tag);
    setTimeout(() => tag.remove(), 2700);
  }

  // ---------------------------------------------------------------------------
  // Règles de déplacement
  // ---------------------------------------------------------------------------
  cellAt(x, y) { return this.cell[y * this.w + x] || {}; }

  npcAt(x, y) { return this.npcs.find((n) => n.x === x && n.y === y) || null; }

  isBlocked(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    if (this.cellAt(x, y).collision) return true;
    if (this.npcAt(x, y)) return true;
    if (this.decos.some((d) => d.solid && d.x === x && d.y === y)) return true;
    if (this.player && this.player.x === x && this.player.y === y) return true;
    return false;
  }

  warpAt(x, y) {
    return this.warps.find((w) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.h) || null;
  }

  updatePosition() {
    game.position = { map: this.mapId, x: this.player.x, y: this.player.y, facing: this.player.facing };
  }

  // ---------------------------------------------------------------------------
  // Boucle
  // ---------------------------------------------------------------------------
  heldDir() {
    const k = this.keys;
    if (k.up.isDown) return 'up';
    if (k.down.isDown) return 'down';
    if (k.left.isDown) return 'left';
    if (k.right.isDown) return 'right';
    return touch.dir;
  }

  /** Vrai si une des touches a été appuyée depuis le dernier appel (vide la file). */
  takePress(keys) {
    const i = this.pressQueue.findIndex((k) => keys.includes(k));
    if (i < 0) return false;
    this.pressQueue = [];
    return true;
  }

  update(_time, delta) {
    if (!this.player || !this.keys) return;
    this.updateWanderers(delta);
    if (this.locked || this.player.moving) return;
    if (uiBusy()) {
      // On "consomme" les appuis faits pendant un dialogue pour éviter qu'ils ne relancent une action
      this.pressQueue = [];
      consume('a'); consume('b'); consume('start');
      return;
    }
    consume('b'); // B ne fait rien sur la carte : le menu s'ouvre avec Start (ou Échap au clavier)
    if (this.takePress(['Escape', 'Tab']) || consume('start')) { this.openMenu(); return; }
    if (this.takePress(['Enter', ' ', 'z', 'Z']) || consume('a')) { this.interact(); return; }
    this.pressQueue = [];

    const dir = this.heldDir();
    if (!dir) { this.turnTimer = 0; return; }
    if (dir !== this.player.facing) {
      // Un appui bref tourne sur place ; un appui maintenu fait marcher
      this.player.face(dir);
      this.turnTimer = 90;
      return;
    }
    if (this.turnTimer > 0) { this.turnTimer -= delta; return; }
    this.tryMove(dir);
  }

  async tryMove(dir) {
    const [dx, dy] = VEC[dir];
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    // Sortie par un bord relié à une autre carte
    if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) {
      const edge = { up: 'N', down: 'S', left: 'W', right: 'E' }[dir];
      const c = this.connections.find((k) => k.edge === edge);
      if (c) { this.crossEdge(c, nx, ny, dir); return; }
      this.player.face(dir);
      return;
    }
    // Corniche : on saute par-dessus vers le bas, impossible dans les autres sens
    if (this.cellAt(nx, ny).corniche) {
      if (dir === 'down' && !this.isBlocked(nx, ny + 1)) { await this.jump(); await this.onStep(); }
      else this.player.face(dir);
      return;
    }
    if (this.isBlocked(nx, ny)) { this.player.face(dir); return; }
    const run = this.keys.shift.isDown || touch.run;
    this.setRunning(run);
    await this.player.walk(dir, run ? RUN_MS : WALK_MS);
    await this.onStep();
  }

  /** Change la planche du joueur entre marche et course (si une planche de course existe). */
  setRunning(run) {
    const runKey = this.sheetKey(STORY.playerRunSprite);
    const walkKey = this.sheetKey(game.player.sprite || STORY.playerSprite);
    if (!runKey || !walkKey || !this.player.essentials) return;
    const key = run ? runKey : walkKey;
    if (this.player.sprite.texture.key === key) return;
    const tex = this.textures.get(key);
    if (!tex.has(15)) {
      const src = tex.getSourceImage();
      const fw = Math.floor(src.width / 4);
      const fh = Math.floor(src.height / 4);
      for (let i = 0; i < 16; i++) tex.add(i, 0, (i % 4) * fw, Math.floor(i / 4) * fh, fw, fh);
    }
    this.player.sprite.setTexture(key, this.player.frame(this.player.facing, 0));
  }

  jump() {
    const p = this.player;
    p.moving = true;
    p.facing = 'down';
    p.y += 2;
    p.sprite.setFrame(p.frame('down', 1));
    return new Promise((resolve) => {
      this.tweens.add({
        targets: p.sprite,
        y: (p.y + 1) * T,
        duration: 420,
        onUpdate: (tw) => {
          const k = tw.progress;
          p.sprite.y = (p.y - 1 + k * 2) * T - Math.sin(k * Math.PI) * T * 0.6;
          p.sprite.setDepth(p.sprite.y);
        },
        onComplete: () => { p.sprite.setFrame(p.frame('down', 0)); p.place(p.x, p.y); p.moving = false; resolve(); },
      });
    });
  }

  crossEdge(c, nx, ny, dir) {
    this.locked = true;
    let x = nx;
    let y = ny;
    if (c.edge === 'N' || c.edge === 'S') x = nx - c.off + c.toOff;
    else y = ny - c.off + c.toOff;
    const target = { map: c.to, facing: dir, x, y, edge: c.toEdge };
    this.cameras.main.fadeOut(150, 0, 0, 0);
    this.time.delayedCall(160, () => this.scene.restart(target));
  }

  async onStep() {
    this.updatePosition();
    const warp = this.warpAt(this.player.x, this.player.y);
    if (warp) { this.warpTo(warp); return; }

    if (this.cellAt(this.player.x, this.player.y).herbes && this.mapDef.zone && game.party.some((m) => m.hp > 0)) {
      if (Math.random() < ENCOUNTER_RATE) { await this.startWildBattle(); return; }
    }
    await this.checkTrainers();
  }

  async warpTo(warp) {
    if (!warp.map) {
      // Porte qui mène vers une carte pas encore créée
      this.locked = true;
      await this.say(['C’est fermé.']);
      const back = OPPOSITE[this.player.facing];
      if (!this.isBlocked(this.player.x + VEC[back][0], this.player.y + VEC[back][1])) await this.player.walk(back);
      this.updatePosition();
      this.locked = false;
      return;
    }
    this.locked = true;
    this.updatePosition();
    this.cameras.main.fadeOut(200, 0, 0, 0);
    this.time.delayedCall(220, () => {
      this.scene.restart({ map: warp.map, spawn: warp.spawn, x: warp.tx, y: warp.ty, facing: warp.facing || this.player.facing, from: this.mapId });
    });
  }

  // ---------------------------------------------------------------------------
  // PNJ qui se promènent
  // ---------------------------------------------------------------------------
  updateWanderers(delta) {
    this.wanderTimer -= delta;
    if (this.wanderTimer > 0) return;
    this.wanderTimer = 700;
    if (this.locked || uiBusy()) return;
    for (const n of this.npcs) {
      if (!n.def.wander || n.moving || Math.random() < 0.6) continue;
      const dir = Phaser.Utils.Array.GetRandom(['up', 'down', 'left', 'right']);
      const [dx, dy] = VEC[dir];
      const nx = n.x + dx;
      const ny = n.y + dy;
      if (Math.abs(nx - n.home.x) > 2 || Math.abs(ny - n.home.y) > 2 || this.isBlocked(nx, ny) || this.warpAt(nx, ny)) { n.face(dir); continue; }
      n.walk(dir, 300);
    }
  }

  // ---------------------------------------------------------------------------
  // Interactions
  // ---------------------------------------------------------------------------
  fmt(line) {
    const first = game.party[0];
    return line.replaceAll('{joueur}', game.player.name).replaceAll('{starter}', first ? monName(first) : 'ton Pokémon');
  }

  async say(lines) {
    for (const l of lines) await this.text.say(this.fmt(l));
    this.text.hide();
  }

  async interact() {
    const [dx, dy] = VEC[this.player.facing];
    let fx = this.player.x + dx;
    let fy = this.player.y + dy;
    let npc = this.npcAt(fx, fy);
    if (!npc && this.cellAt(fx, fy).comptoir) { fx += dx; fy += dy; npc = this.npcAt(fx, fy); }
    this.locked = true;
    try {
      if (npc && !npc.moving) await this.talk(npc);
      else if (this.signs.has(`${this.player.x + dx},${this.player.y + dy}`)) await this.say(this.signs.get(`${this.player.x + dx},${this.player.y + dy}`).split('\n\n'));
    } finally {
      this.locked = false;
    }
  }

  async talk(npc) {
    npc.face(OPPOSITE[this.player.facing]);
    const def = npc.def;
    if (npc.trainer) {
      if (!game.defeated.includes(npc.trainer.id)) { await this.trainerBattle(npc); return; }
      await this.say((def.after || npc.trainer.dialogue?.defeat || ['…']).map((l) => `${npc.trainer.name} : ${l}`));
      npc.face(def.facing || 'down');
      return;
    }
    if (def.dialogue) await this.say(def.dialogue);
    if (def.heal) await this.healParty(def);
    if (!def.wander) this.time.delayedCall(400, () => { if (!this.locked) npc.face(def.facing || 'down'); });
  }

  async healParty(def) {
    if (!game.party.length) return;
    this.cameras.main.flash(500, 255, 255, 255);
    await wait(700);
    game.party.forEach(healMon);
    // Point de retour après une défaite = ici
    game.lastHeal = { map: this.mapId, x: this.player.x, y: this.player.y };
    this.updatePosition();
    saveGame();
    await this.say(def.healDone || ['Tes Pokémon sont en pleine forme !']);
  }

  // ---------------------------------------------------------------------------
  // Dresseurs : champ de vision et approche
  // ---------------------------------------------------------------------------
  async checkTrainers() {
    for (const n of this.npcs) {
      if (!n.trainer || game.defeated.includes(n.trainer.id) || n.moving) continue;
      const [dx, dy] = VEC[n.facing];
      const sight = n.def.sight ?? 4;
      for (let i = 1; i <= sight; i++) {
        const x = n.x + dx * i;
        const y = n.y + dy * i;
        if (x === this.player.x && y === this.player.y) {
          this.locked = true;
          await this.spotted(n, i);
          return;
        }
        if (this.cellAt(x, y).collision || this.npcAt(x, y)) break;
      }
    }
  }

  async spotted(npc, distance) {
    // Point d'exclamation
    const bx = npc.sprite.x;
    const by = npc.sprite.y - npc.sprite.displayHeight - 6;
    const bubble = this.add.container(bx, by).setDepth(200000);
    bubble.add(this.add.rectangle(0, 0, 10, 11, 0xffffff).setStrokeStyle(1, 0x202020));
    bubble.add(this.add.text(0, 0, '!', { fontFamily: 'Verdana, sans-serif', fontSize: '10px', color: '#e03030', fontStyle: 'bold' }).setOrigin(0.5).setResolution(4));
    await wait(700);
    bubble.destroy();
    // Avance jusqu'à la case juste devant le joueur, en recalculant la distance à chaque pas
    const [vx, vy] = VEC[npc.facing];
    for (let i = 0; i < 20; i++) {
      const nx = npc.x + vx;
      const ny = npc.y + vy;
      if (nx === this.player.x && ny === this.player.y) break; // arrivé au contact
      if (this.isBlocked(nx, ny)) break;
      // Dépassé le joueur ? on s'arrête (sécurité)
      if ((vx !== 0 && (this.player.x - npc.x) * vx <= 0) || (vy !== 0 && (this.player.y - npc.y) * vy <= 0)) break;
      await npc.walk(npc.facing, WALK_MS);
    }
    this.player.face(OPPOSITE[npc.facing]);
    await this.trainerBattle(npc);
  }

  async trainerBattle(npc) {
    const t = npc.trainer;
    await this.say((t.dialogue?.intro || []).map((l) => `${t.name} : ${l}`));
    const team = [];
    for (const p of t.team) {
      team.push(await createPokemon(p.species, p.level, { moves: p.moves, ability: p.ability, nature: p.nature, item: p.item, nickname: p.nickname, gender: p.gender }));
    }
    this.startBattle({ kind: 'trainer', trainer: t, foeParty: team, background: this.mapDef.background || t.background, bases: this.mapDef.bases, introShown: true });
  }

  async startWildBattle() {
    this.locked = true;
    const enc = rollEncounter(this.mapDef.zone);
    const mon = await createPokemon(enc.species, enc.level);
    this.startBattle({ kind: 'wild', foeParty: [mon], background: this.mapDef.background || enc.zone.background, bases: this.mapDef.bases });
  }

  startBattle(data) {
    this.locked = true;
    this.updatePosition();
    saveGame();
    showTouchPad(false);
    const cam = this.cameras.main;
    cam.flash(150, 255, 255, 255);
    this.time.delayedCall(220, () => cam.flash(150, 255, 255, 255));
    this.time.delayedCall(450, () => cam.fadeOut(300, 0, 0, 0));
    this.time.delayedCall(780, () => this.scene.start('Battle', { ...data, returnTo: { scene: 'Overworld', data: {} } }));
  }

  async openMenu() {
    this.locked = true;
    await openPauseMenu({ onSave: () => this.updatePosition() });
    this.locked = false;
  }
}
