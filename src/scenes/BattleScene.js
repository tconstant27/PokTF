/**
 * Scène de combat.
 *
 * Données d'entrée (scene.start('Battle', data)) :
 *   kind        'wild' | 'trainer'
 *   foeParty    Pokémon persistants adverses (createPokemon)
 *   trainer     fiche dresseur (src/data/trainers) si kind = 'trainer'
 *   background  décor Essentials ('field', 'indoor1', 'city'…) ou généré ('grass', 'gym', 'indoor', 'cave', 'night')
 *   bases       (facultatif) socles Essentials à utiliser à la place de ceux du décor (ex. 'grass')
 *   introShown  true si le dresseur a déjà dit son intro sur la carte
 *   returnTo    { scene, data } : où revenir après le combat (par défaut la carte)
 *
 * Le résultat est rangé dans data.returnTo.data.battleResult :
 *   'win' | 'lose' | 'caught' | 'fled'
 */
import Phaser from 'phaser';
import { BattleSession, PLAYER_SIDE, FOE_SIDE } from '../battle/BattleSession.js';
import { translate, parseIdent } from '../battle/protocol.js';
import { BattleHud } from '../ui/BattleHud.js';
import { TextBox, confirmChoice, clearLayer, el, layer, navigate, wait, pushKeys, popKeys } from '../ui/dom.js';
import { pickPokemon, pickItem, showSummary, monName, typeBadge } from '../ui/panels.js';
import { game, saveGame, addPokemon, removeItem, markSeen, addItem } from '../core/state.js';
import {
  getSpecies, expGain, addExp, expProgress, movesLearnedAt, levelEvolution, evolve,
  captureRateOf, maxPP, healMon, dex,
} from '../pokemon/dex.js';
import { pokemonImage, loadImage, bottomPadding } from '../pokemon/sprites.js';
import { portraitDataURL } from '../art/portraits.js';
import { ITEMS } from '../data/items.js';
import { showTouchPad } from '../ui/TouchPad.js';
import { useDsView } from '../core/view.js';
import { moveName, speciesName } from '../core/i18n.js';

const W = 256;
const H = 192;
// Positions des Pokémon : décors générés / décors Essentials (fond 512x288 + socles)
const LAYOUT_GENERATED = { foe: { x: 188, y: 92 }, ally: { x: 66, y: 158 }, allyScale: 1.25 };
const LAYOUT_ESSENTIALS = { foe: { x: 192, y: 80 }, ally: { x: 64, y: 150 }, allyScale: 1 };
let FOE_POS = LAYOUT_GENERATED.foe;
let ALLY_POS = LAYOUT_GENERATED.ally;
let ALLY_SCALE = LAYOUT_GENERATED.allyScale; // les sprites de dos sont affichés plus grands
const AUTO = 1100; // ms avant passage automatique au message suivant

// ---------------------------------------------------------------------------
// Décors générés (remplaçables : public/backgrounds/<nom>.png en 256x192)
// ---------------------------------------------------------------------------
const THEMES = {
  grass: { sky: ['#a8d8f8', '#e8f4ff'], ground: ['#88c870', '#58a050'], plat: '#c8e898', platEdge: '#5a9048', hills: '#78b860' },
  gym: { sky: ['#40385a', '#6a5a88'], ground: ['#8a7aa8', '#5a4a78'], plat: '#c8b8e8', platEdge: '#4a3a68', hills: null },
  indoor: { sky: ['#e8dcc0', '#f8f0dc'], ground: ['#c8b088', '#a89068'], plat: '#f0e0b8', platEdge: '#8a7048', hills: null },
  cave: { sky: ['#3a2a20', '#5a4232'], ground: ['#7a5a40', '#4a3424'], plat: '#a88a68', platEdge: '#3a2a1a', hills: '#2a1e16' },
  night: { sky: ['#101830', '#2a3460'], ground: ['#3a4a70', '#22304a'], plat: '#6878a8', platEdge: '#18203a', hills: '#1a2440', stars: true },
};

function drawBackground(theme) {
  const t = THEMES[theme] || THEMES.grass;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  let grad = g.createLinearGradient(0, 0, 0, 100);
  grad.addColorStop(0, t.sky[0]); grad.addColorStop(1, t.sky[1]);
  g.fillStyle = grad; g.fillRect(0, 0, W, 100);
  if (t.stars) {
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % W, (i * 53) % 80, 1, 1);
  }
  if (t.hills) {
    g.fillStyle = t.hills;
    for (let x = -20; x < W + 40; x += 48) { g.beginPath(); g.ellipse(x, 100, 40, 18 + ((x / 48) % 3) * 6, 0, Math.PI, 0); g.fill(); }
  }
  grad = g.createLinearGradient(0, 100, 0, H);
  grad.addColorStop(0, t.ground[0]); grad.addColorStop(1, t.ground[1]);
  g.fillStyle = grad; g.fillRect(0, 98, W, H - 98);
  // lignes de sol (perspective)
  g.strokeStyle = 'rgba(0,0,0,0.06)';
  for (let y = 104; y < H; y += 8 + (y - 100) / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // plateformes
  const plat = (x, y, rx, ry) => {
    g.fillStyle = t.platEdge; g.beginPath(); g.ellipse(x, y + 2, rx + 2, ry + 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = t.plat; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(x - rx * 0.15, y - ry * 0.25, rx * 0.6, ry * 0.45, 0, 0, Math.PI * 2); g.fill();
  };
  plat(FOE_POS.x, FOE_POS.y - 5, 52, 13);
  plat(ALLY_POS.x, ALLY_POS.y - 6, 70, 16);
  return c;
}

function ballCanvas() {
  const c = document.createElement('canvas');
  c.width = 12; c.height = 12;
  const g = c.getContext('2d');
  g.fillStyle = '#1c1c24'; g.beginPath(); g.arc(6, 6, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e84838'; g.beginPath(); g.arc(6, 6, 5, Math.PI, 0); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(6, 6, 5, 0, Math.PI); g.fill();
  g.fillStyle = '#1c1c24'; g.fillRect(1, 5, 10, 2);
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(6, 6, 2, 0, Math.PI * 2); g.fill();
  return c;
}

export class BattleScene extends Phaser.Scene {
  constructor() { super('Battle'); }

  init(data) {
    this.opts = data;
    this.kind = data.kind;
    this.trainer = data.trainer || null;
    this.finished = false;
    this.result = null;
    this.participants = new Set();
    this.leveled = new Set();
    this.allyUid = null;
    this.foeUid = null;
  }

  async create() {
    showTouchPad(false);
    useDsView(this).setBackgroundColor('#000');
    // Décor : décor Essentials (public/battlebacks/<nom>_bg.png + socles), sinon image
    // public/backgrounds/<nom>.png, sinon décor généré
    const bgName = this.opts.background || 'field';
    const B = import.meta.env.BASE_URL;
    const [essBg, essBase0, essBase1] = await Promise.all([
      loadImage(`${B}battlebacks/${bgName}_bg.png`),
      loadImage(`${B}battlebacks/${this.opts.bases || bgName}_base0.png`),
      loadImage(`${B}battlebacks/${this.opts.bases || bgName}_base1.png`),
    ]);
    const layout = essBg ? LAYOUT_ESSENTIALS : LAYOUT_GENERATED;
    FOE_POS = layout.foe; ALLY_POS = layout.ally; ALLY_SCALE = layout.allyScale;
    const addTex = (key, img) => { if (!this.textures.exists(key)) this.textures.addImage(key, img); return key; };
    if (essBg) {
      // Images Essentials en 512 px affichées à l'échelle 0,5 (= pixel parfait avec le zoom x2)
      this.add.image(0, 0, addTex(`bb-${bgName}`, essBg)).setOrigin(0).setScale(0.5);
      if (essBase1) this.add.image(FOE_POS.x, 72, addTex(`bb1-${this.opts.bases || bgName}`, essBase1)).setOrigin(0.5).setScale(0.5);
      if (essBase0) this.add.image(ALLY_POS.x, 144, addTex(`bb0-${this.opts.bases || bgName}`, essBase0)).setOrigin(0.5, 1).setScale(0.5);
    } else {
      const custom = await loadImage(`${B}backgrounds/${bgName}.png`);
      const bgKey = `bg-${bgName}-${custom ? 'img' : 'gen'}`;
      if (!this.textures.exists(bgKey)) {
        if (custom) this.textures.addImage(bgKey, custom);
        else this.textures.addCanvas(bgKey, drawBackground(bgName));
      }
      this.add.image(0, 0, bgKey).setOrigin(0);
    }
    if (!this.textures.exists('ball')) this.textures.addCanvas('ball', ballCanvas());

    this.foeSprite = this.add.image(FOE_POS.x, FOE_POS.y, '__DEFAULT').setOrigin(0.5, 1).setVisible(false);
    this.allySprite = this.add.image(ALLY_POS.x, ALLY_POS.y, '__DEFAULT').setOrigin(0.5, 1).setVisible(false).setScale(ALLY_SCALE);
    this.trainerSprite = null;

    this.hud = new BattleHud();
    this.text = new TextBox('text');

    this.session = new BattleSession({
      kind: this.kind,
      party: game.party,
      foeParty: this.opts.foeParty,
      playerName: game.player.name,
      foeName: this.trainer ? `${this.trainer.title} ${this.trainer.name}` : 'Sauvage',
    });
    this.ctx = {
      kind: this.kind,
      foeName: this.trainer ? `${this.trainer.title} ${this.trainer.name}` : '',
      started: false,
      session: this.session,
      name: (ident, o) => this.nameOf(ident, o),
    };

    this.events.once('shutdown', () => { this.hud.destroy(); this.text.hide(); clearLayer('panel'); clearLayer('panel2'); clearLayer('choice'); });

    try {
      await this.intro();
      await this.loop();
    } catch (e) {
      console.error(e);
      await this.text.say(`Erreur de combat : ${e.message}`);
      this.result = 'fled';
    }
    await this.finish();
  }

  // -------------------------------------------------------------------------
  // Noms affichés
  // -------------------------------------------------------------------------
  nameOf(ident, { start = true, bare = false } = {}) {
    const id = parseIdent(ident);
    const mon = id && this.session.persistent(id.uid);
    if (!mon) return '???';
    const n = monName(mon);
    if (bare || id.side === PLAYER_SIDE) return n;
    const suffix = this.kind === 'wild' ? 'sauvage' : 'ennemi';
    const art = /^[aeiouyhéèêâîôû]/i.test(n) ? 'l’' : 'le ';
    const s = `${art}${n} ${suffix}`;
    return start ? s[0].toUpperCase() + s.slice(1) : s;
  }

  // -------------------------------------------------------------------------
  // Sprites
  // -------------------------------------------------------------------------
  async setPokemonSprite(sprite, mon, back) {
    const sp = getSpecies(mon.species);
    const name = speciesName(sp.name);
    const key = `pkmn-${back ? 'back' : 'front'}-${sp.num}`;
    if (!this.textures.exists(key)) {
      const res = await pokemonImage(sp.num, name, back, sp.baseSpecies);
      if (!this.textures.exists(key)) {
        if (res.source instanceof HTMLCanvasElement) this.textures.addCanvas(key, res.source);
        else this.textures.addImage(key, res.source);
        this.textures.get(key).customData.flipped = !!res.flipped;
        this.textures.get(key).customData.scale = res.scale || 1;
        this.textures.get(key).customData.pad = res.placeholder ? 0 : bottomPadding(res.source);
      }
    }
    const data = this.textures.get(key).customData;
    sprite.baseScale = data.scale || 1;
    sprite.setTexture(key).setFlipX(!!data.flipped);
    // Les pieds (bas visible de l'image) se posent sur le socle
    const h = sprite.frame.height;
    sprite.setOrigin(0.5, Math.min(1, (h - (data.pad || 0)) / h));
  }

  tween(cfg) { return new Promise((resolve) => this.tweens.add({ ...cfg, onComplete: resolve })); }

  async showTrainer(visible) {
    if (!this.trainer) return;
    if (!this.trainerSprite) {
      const key = `trainer-${this.trainer.id}`;
      if (!this.textures.exists(key)) {
        const img = (this.trainer.portraitImage && await loadImage(`${import.meta.env.BASE_URL}${this.trainer.portraitImage}`))
          || await loadImage(portraitDataURL(this.trainer.portrait));
        this.textures.addImage(key, img);
      }
      this.trainerSprite = this.add.image(W + 40, FOE_POS.y + 6, key).setOrigin(0.5, 1);
      // Images de dresseurs Essentials (128 px) : échelle 0,5 ; portraits générés : ajustés à 80 px
      const h = this.trainerSprite.height;
      this.trainerSprite.setScale(h >= 100 ? 0.5 : Math.min(1.2, 80 / h));
    }
    await this.tween({ targets: this.trainerSprite, x: visible ? FOE_POS.x : W + 40, duration: 450, ease: 'Quad.easeOut' });
  }

  // -------------------------------------------------------------------------
  // Déroulement
  // -------------------------------------------------------------------------
  async intro() {
    if (this.trainer) {
      this.hud.setFoeBalls(this.opts.foeParty.map(() => 'ok'));
      await this.showTrainer(true);
      // Si le dresseur a déjà parlé sur la carte, on ne répète pas son intro
      if (!this.opts.introShown) for (const line of this.trainer.dialogue?.intro || []) await this.text.say(`${this.trainer.name} : ${line}`);
      await this.text.say(`${this.trainer.title} ${this.trainer.name} veut se battre !`);
      await this.showTrainer(false);
      this.hud.hideFoeBalls();
    }
    await this.play(this.session.takeLines());
  }

  async loop() {
    while (!this.session.ended && !this.finished) {
      const req = this.session.request;
      if (!req || req.wait) { await wait(50); continue; }
      if (req.forceSwitch) {
        const mon = await this.pickReplacement();
        await this.play(this.session.choose(`switch ${this.session.switchIndex(mon.uid)}`));
        continue;
      }
      const done = await this.playerTurn();
      if (done) return;
    }
  }

  /** Un tour du joueur. Renvoie true si le combat se termine hors simulateur (capture, fuite). */
  async playerTurn() {
    const active = this.session.persistent(this.session.activeUid());
    while (true) {
      this.text.hide();
      const action = await this.hud.actionMenu(`Que doit faire ${monName(active)} ?`);

      if (action === 'fight') {
        const moves = this.session.visibleMoves();
        const usable = moves.filter((m) => !m.disabled && (m.pp === undefined || m.pp > 0));
        if (!usable.length || (moves.length === 1 && moves[0].id === 'struggle')) {
          await this.text.say(`${monName(active)} n’a plus de capacité utilisable !`, { auto: AUTO });
          await this.play(this.session.choose('move 1'));
          return false;
        }
        const idx = await this.hud.moveMenu(moves);
        if (idx === null) continue;
        await this.play(this.session.choose(`move ${idx}`));
        return false;
      }

      if (action === 'party') {
        const r = await pickPokemon({
          party: this.liveParty(),
          title: 'Quel Pokémon envoyer ?',
          actions: (mon) => [
            { label: 'Envoyer', value: 'switch', disabled: !this.session.canSwitchTo(mon.uid) },
            { label: 'Résumé', value: 'summary' },
          ],
        });
        if (!r) continue;
        if (r.action === 'summary') { await showSummary(r.mon); continue; }
        await this.text.say(`Reviens, ${monName(active)} !`, { auto: 700 });
        await this.tween({ targets: this.allySprite, scale: 0, alpha: 0, duration: 250 });
        this.hud.ally.hide();
        await this.play(this.session.choose(`switch ${this.session.switchIndex(r.mon.uid)}`));
        return false;
      }

      if (action === 'bag') {
        const used = await this.useBagItem();
        if (used === 'cancel') continue;
        return used === 'end';
      }

      if (action === 'run') {
        if (this.kind !== 'wild') {
          await this.text.say('Impossible de fuir un combat de Dresseur !');
          continue;
        }
        if (this.session.tryRun()) {
          await this.text.say('Vous prenez la fuite !');
          this.result = 'fled';
          return true;
        }
        await this.text.say('Impossible de fuir !', { auto: AUTO });
        await this.play(this.session.passTurn());
        return false;
      }
    }
  }

  /** L'équipe telle qu'elle est en ce moment dans le combat (PV, statuts, PP du simulateur). */
  liveParty() { return game.party.map((m) => this.monWithLiveHp(m)); }

  /** Copie du Pokémon persistant avec les PV/statut du simulateur (pour le résumé). */
  monWithLiveHp(mon) {
    const sm = this.session.simMon(mon.uid);
    if (!sm) return mon;
    return { ...mon, hp: sm.hp, status: sm.status === 'fnt' ? '' : sm.status, moves: mon.moves.map((m, i) => ({ ...m, pp: sm.baseMoveSlots[i]?.pp ?? m.pp })) };
  }

  async pickReplacement() {
    while (true) {
      const r = await pickPokemon({
        party: this.liveParty(),
        title: 'Quel Pokémon envoyer ?',
        cancellable: false,
        actions: (mon) => [
          { label: 'Envoyer', value: 'switch', disabled: !this.session.canSwitchTo(mon.uid) },
          { label: 'Résumé', value: 'summary' },
        ],
      });
      if (r?.action === 'summary') { await showSummary(r.mon); continue; }
      if (r?.mon) return r.mon;
    }
  }

  /** Sac en combat. Renvoie 'cancel' | 'turn' | 'end'. */
  async useBagItem() {
    const id = await pickItem({ bag: game.bag, title: 'Sac', filter: (it) => it.ball || it.heal || it.cure !== undefined });
    if (!id) return 'cancel';
    const item = ITEMS[id];

    if (item.ball) {
      if (this.kind !== 'wild') {
        removeItem(id);
        await this.text.say(`${game.player.name} lance une ${item.name} !`, { auto: 700 });
        await this.text.say('Le Dresseur dévie la Ball ! Voler, c’est mal !', { auto: AUTO });
        await this.play(this.session.passTurn());
        return 'turn';
      }
      removeItem(id);
      return (await this.throwBall(item)) ? 'end' : 'turn';
    }

    // Soins : choisir la cible
    const r = await pickPokemon({ party: this.liveParty(), title: `Utiliser ${item.name} sur… ?`, actions: () => [{ label: 'Utiliser', value: 'use' }] });
    if (!r) return 'cancel';
    const sm = this.session.simMon(r.mon.uid);
    const name = monName(r.mon);
    if (!sm || sm.fainted || sm.hp <= 0) { await this.text.say('Ça n’aura aucun effet.'); return 'cancel'; }

    let msg = null;
    if (item.heal) {
      if (sm.hp >= sm.maxhp) { await this.text.say('Ça n’aura aucun effet.'); return 'cancel'; }
      const healed = this.session.healInBattle(r.mon.uid, item.heal);
      msg = `Les PV de ${name} sont restaurés de ${healed} !`;
    } else if (item.cure !== undefined) {
      if (!this.session.cureInBattle(r.mon.uid, item.cure)) { await this.text.say('Ça n’aura aucun effet.'); return 'cancel'; }
      msg = `${name} est guéri !`;
    }
    removeItem(id);
    await this.text.say(`${game.player.name} utilise ${item.name} !`, { auto: 700 });
    if (r.mon.uid === this.allyUid) {
      this.hud.ally.setStatus(sm.status);
      await this.hud.ally.animateHp(sm.hp, sm.maxhp);
    }
    await this.text.say(msg, { auto: AUTO });
    await this.play(this.session.passTurn());
    return 'turn';
  }

  /** Lancer de Ball. Renvoie true si capturé. */
  async throwBall(item) {
    const snap = this.session.foeSnapshot();
    const foeName = monName(snap.mon);
    await this.text.say(`${game.player.name} lance une ${item.name} !`, { auto: 600 });

    const ball = this.add.image(40, 150, 'ball').setScale(1.2);
    await new Promise((resolve) => {
      const start = { x: 40, y: 150 };
      const end = { x: FOE_POS.x, y: FOE_POS.y - 40 };
      this.tweens.addCounter({
        from: 0, to: 1, duration: 550,
        onUpdate: (tw) => {
          const t = tw.getValue();
          ball.x = start.x + (end.x - start.x) * t;
          ball.y = start.y + (end.y - start.y) * t - Math.sin(t * Math.PI) * 50;
          ball.rotation = t * 12;
        },
        onComplete: resolve,
      });
    });
    await this.tween({ targets: this.foeSprite, scale: 0, alpha: 0, duration: 300 });
    await this.tween({ targets: ball, y: FOE_POS.y - 8, duration: 300, ease: 'Bounce.easeOut' });

    const { caught, shakes } = this.session.throwBall(item.ball, captureRateOf(getSpecies(snap.mon.species)));
    for (let i = 0; i < shakes; i++) {
      await wait(250);
      await this.tween({ targets: ball, angle: { from: 0, to: -25 }, duration: 120, yoyo: true });
      await this.tween({ targets: ball, angle: { from: 0, to: 25 }, duration: 120, yoyo: true });
    }
    await wait(300);

    if (caught) {
      ball.setTint(0x888888);
      await this.text.say(`Et hop ! ${foeName} est attrapé !`);
      const mon = snap.mon;
      mon.hp = snap.hp;
      mon.status = snap.status;
      mon.ot = game.player.name;
      // PP actuels du simulateur
      const sm = this.session.activeSim(FOE_SIDE);
      mon.moves.forEach((m, i) => { const s = sm.baseMoveSlots[i]; if (s?.id === m.id) m.pp = Math.min(s.pp, maxPP(m.id)); });
      const where = addPokemon(mon);
      if (where === 'box') await this.text.say(`${foeName} est envoyé dans le PC.`);
      this.result = 'caught';
      return true;
    }

    ball.destroy();
    this.foeSprite.setAlpha(1);
    await this.tween({ targets: this.foeSprite, scale: this.foeSprite.baseScale || 1, duration: 250 });
    const fail = ['Oh non ! Le Pokémon s’est libéré !', 'Raah ! Ça y était presque !', 'Aaaah ! Presque !', 'Mince ! Ça y était presque !'][shakes];
    await this.text.say(fail, { auto: AUTO });
    await this.play(this.session.passTurn());
    return false;
  }

  // -------------------------------------------------------------------------
  // Lecture des événements du simulateur
  // -------------------------------------------------------------------------
  async play(lines) {
    const events = translate(lines, this.ctx);
    for (const e of events) await this.handle(e);
  }

  async handle(e) {
    switch (e.t) {
      case 'text':
        // Les annonces d'attaque défilent vite : l'animation suit pendant que le texte reste affiché
        await this.text.say(e.text, { auto: e.quick ? 350 : AUTO });
        break;
      case 'switch': {
        const mon = this.session.persistent(e.uid);
        const box = this.hud.box(e.side);
        if (e.replace) { // Illusion dissipée : on change juste l'apparence
          await this.setPokemonSprite(e.side === FOE_SIDE ? this.foeSprite : this.allySprite, mon, e.side === PLAYER_SIDE);
        } else if (e.side === FOE_SIDE) {
          this.foeUid = e.uid;
          this.participants = new Set(this.allyUid ? [this.allyUid] : []);
          markSeen(getSpecies(mon.species).num);
          await this.setPokemonSprite(this.foeSprite, mon, false);
          this.foeSprite.setVisible(true).setAlpha(1).setScale(this.kind === 'wild' ? this.foeSprite.baseScale : 0);
          if (this.kind === 'wild') {
            this.foeSprite.x = FOE_POS.x + 140;
            await this.tween({ targets: this.foeSprite, x: FOE_POS.x, duration: 500, ease: 'Quad.easeOut' });
          } else {
            this.foeSprite.x = FOE_POS.x;
            await this.tween({ targets: this.foeSprite, scale: this.foeSprite.baseScale, duration: 300, ease: 'Back.easeOut' });
          }
        } else {
          this.allyUid = e.uid;
          this.participants.add(e.uid);
          await this.setPokemonSprite(this.allySprite, mon, true);
          this.allySprite.setVisible(true).setAlpha(1).setScale(0).setPosition(ALLY_POS.x, ALLY_POS.y);
          await this.tween({ targets: this.allySprite, scale: ALLY_SCALE * this.allySprite.baseScale, duration: 300, ease: 'Back.easeOut' });
        }
        box.set({ name: monName(mon), gender: mon.gender, level: mon.level, hp: e.hp, maxhp: e.maxhp, status: e.status, xp: expProgress(mon) });
        box.show();
        break;
      }
      case 'move': {
        if (e.still || !e.targetSide || e.targetSide === e.side) break;
        const s = e.side === PLAYER_SIDE ? this.allySprite : this.foeSprite;
        const dx = e.side === PLAYER_SIDE ? 14 : -14;
        const dy = e.side === PLAYER_SIDE ? -6 : 6;
        await this.tween({ targets: s, x: s.x + dx, y: s.y + dy, duration: 90, yoyo: true });
        break;
      }
      case 'hit': {
        const s = e.side === PLAYER_SIDE ? this.allySprite : this.foeSprite;
        for (let i = 0; i < 3; i++) { s.setAlpha(0.2); await wait(60); s.setAlpha(1); await wait(60); }
        break;
      }
      case 'hp':
        await this.hud.box(e.side).animateHp(e.hp, e.maxhp);
        break;
      case 'status':
        if (e.side) this.hud.box(e.side).setStatus(e.status);
        break;
      case 'faint': {
        const s = e.side === PLAYER_SIDE ? this.allySprite : this.foeSprite;
        await this.tween({ targets: s, y: s.y + 40, alpha: 0, duration: 400, ease: 'Quad.easeIn' });
        s.setVisible(false).setY(e.side === PLAYER_SIDE ? ALLY_POS.y : FOE_POS.y);
        this.hud.box(e.side).hide();
        break;
      }
      case 'exp':
        await this.awardExp(e.uid);
        break;
      default: break;
    }
  }

  // -------------------------------------------------------------------------
  // Expérience, niveaux, capacités
  // -------------------------------------------------------------------------
  async awardExp(foeUid) {
    const foe = this.session.persistent(foeUid);
    const recipients = [...this.participants]
      .map((uid) => this.session.persistent(uid))
      .filter((m) => m && this.session.simMon(m.uid) && !this.session.simMon(m.uid).fainted && this.session.simMon(m.uid).hp > 0);
    for (const mon of recipients) {
      if (mon.level >= 100) continue;
      const gain = expGain(foe, mon.level, this.kind === 'trainer', recipients.length);
      await this.text.say(`${monName(mon)} gagne ${gain} points d’Exp. !`, { auto: AUTO });
      const levels = addExp(mon, gain);
      const isActive = mon.uid === this.allyUid;
      if (!levels.length) { if (isActive) this.hud.ally.setXp(expProgress(mon)); await wait(isActive ? 600 : 0); continue; }
      for (const lvl of levels) {
        if (isActive) { this.hud.ally.setXp(1); await wait(600); this.hud.ally.setXp(0, true); }
        this.session.syncLevel(mon.uid);
        this.leveled.add(mon.uid);
        if (isActive) {
          const sm = this.session.simMon(mon.uid);
          this.hud.ally.setLevel(lvl);
          this.hud.ally.applyHp(sm.hp, sm.maxhp);
        }
        await this.text.say(`${monName(mon)} monte au N. ${lvl} !`);
        for (const moveId of await movesLearnedAt(mon.species, lvl)) await this.learnMove(mon, moveId);
      }
      if (isActive) this.hud.ally.setXp(expProgress(mon));
    }
  }

  /** Apprentissage d'une capacité (avec remplacement si 4 capacités). */
  async learnMove(mon, moveId, inBattle = true) {
    if (mon.moves.some((m) => m.id === moveId)) return;
    const name = monName(mon);
    const mv = moveName(moveId);
    if (mon.moves.length < 4) {
      mon.moves.push({ id: moveId, pp: maxPP(moveId) });
      if (inBattle) this.session.syncMove(mon.uid, moveId, -1);
      await this.text.say(`${name} apprend ${mv} !`);
      return;
    }
    await this.text.say(`${name} veut apprendre ${mv}.`);
    await this.text.say(`Mais ${name} connaît déjà quatre capacités.`);
    this.text.say(`Oublier une capacité pour apprendre ${mv} ?`, { keep: true });
    if ((await confirmChoice(['Oui', 'Non'])) === 0) {
      const slot = await this.pickMoveToForget(mon, moveId);
      if (slot !== null) {
        const old = moveName(mon.moves[slot].id);
        mon.moves[slot] = { id: moveId, pp: maxPP(moveId) };
        if (inBattle) this.session.syncMove(mon.uid, moveId, slot);
        await this.text.say('1, 2 et… Tadaaa !');
        await this.text.say(`${name} oublie ${old}… et apprend ${mv} !`);
        return;
      }
    }
    await this.text.say(`${name} n’a pas appris ${mv}.`);
  }

  pickMoveToForget(mon, newMove) {
    return new Promise((resolve) => {
      const l = clearLayer('panel');
      const pick = (v) => { nav.release(); l.innerHTML = ''; resolve(v); };
      const btns = mon.moves.map((m, i) => el('button', { class: 'btn gray', onclick: () => pick(i) },
        el('span', {}, moveName(m.id)), el('span', {}, `PP ${m.pp}/${maxPP(m.id)}`)));
      const cancel = el('button', { class: 'btn red', onclick: () => pick(null) }, `Ne pas apprendre ${moveName(newMove)}`);
      l.append(el('div', { class: 'panel' }, el('h2', { class: 'bw-text-light' }, 'Quelle capacité oublier ?'),
        el('div', { class: 'list' }, btns), el('div', { class: 'hint' }, `Nouvelle capacité : ${moveName(newMove)} `, typeBadge(dex.moves.get(newMove).type),
          ` — Puissance ${dex.moves.get(newMove).basePower || '—'}`),
        el('div', { class: 'footer' }, cancel)));
      const nav = navigate([...btns, cancel], { onBack: () => pick(null) });
    });
  }

  // -------------------------------------------------------------------------
  // Fin du combat
  // -------------------------------------------------------------------------
  async finish() {
    this.finished = true;
    this.hud.clearMenus();
    if (!this.result) this.result = this.session.ended && this.session.playerWon ? 'win' : 'lose';
    this.session.writeBack();

    if (this.result === 'win' && this.trainer) {
      await wait(300);
      await this.showTrainer(true);
      await this.text.say(`Vous avez battu ${this.trainer.title} ${this.trainer.name} !`);
      for (const line of this.trainer.dialogue?.defeat || []) await this.text.say(`${this.trainer.name} : ${line}`);
      const reward = this.trainer.reward || 0;
      if (reward) {
        game.money += reward;
        await this.text.say(`Vous remportez ${reward} Pokédollars !`);
      }
      if (!game.defeated.includes(this.trainer.id)) game.defeated.push(this.trainer.id);
      if (this.trainer.badge && !game.badges.includes(this.trainer.badge)) game.badges.push(this.trainer.badge);
      for (const [id, n] of Object.entries(this.trainer.rewardItems || {})) addItem(id, n);
    }

    if (this.result === 'lose') {
      if (this.trainer) {
        await this.showTrainer(true);
        for (const line of this.trainer.dialogue?.victory || []) await this.text.say(`${this.trainer.name} : ${line}`);
      }
      await this.text.say(`${game.player.name} n’a plus de Pokémon en état de se battre !`);
      const highest = Math.max(...game.party.map((m) => m.level));
      const mult = [8, 16, 24, 36, 48, 64, 80, 100, 120][Math.min(8, game.badges.length)];
      const lost = Math.min(game.money, highest * mult);
      game.money -= lost;
      if (lost) await this.text.say(`${game.player.name} panique et perd ${lost} Pokédollars…`);
      await this.text.say('… Tout devient noir !');
      game.party.forEach(healMon); // retour au dernier Centre Pokémon
    }

    this.session.destroy();
    await this.evolutions();
    saveGame();

    this.cameras.main.fadeOut(300, 0, 0, 0);
    await wait(320);
    const back = this.opts.returnTo || { scene: 'Overworld', data: {} };
    this.scene.start(back.scene, { ...back.data, battleResult: this.result });
  }

  async evolutions() {
    for (const uid of this.leveled) {
      const mon = game.party.find((m) => m.uid === uid);
      if (!mon || mon.hp <= 0) continue;
      const into = levelEvolution(mon);
      if (!into) continue;
      await this.evolutionSequence(mon, into);
    }
  }

  async evolutionSequence(mon, into) {
    this.hud.destroy();
    this.foeSprite.setVisible(false);
    this.allySprite.setVisible(false);
    this.trainerSprite?.setVisible(false);
    const dim = this.add.rectangle(0, 0, W, H, 0x101018).setOrigin(0).setAlpha(0);
    await this.tween({ targets: dim, alpha: 1, duration: 400 });
    const s = this.add.image(W / 2, 120, '__DEFAULT').setOrigin(0.5, 1);
    await this.setPokemonSprite(s, mon, false);
    const before = monName(mon);
    await this.text.say(`Hein ? ${before} évolue !`);

    // Comme dans les jeux, on peut interrompre l'évolution (bouton ou Échap / X)
    let cancelled = false;
    const onKey = (a) => { if (a === 'back') cancelled = true; };
    pushKeys(onKey);
    const cancelBtn = el('button', { class: 'btn gray', style: { position: 'absolute', right: 'calc(var(--px) * 6)', top: 'calc(var(--px) * 6)' }, onclick: () => { cancelled = true; } }, 'Annuler (X)');
    layer('menu').append(cancelBtn);
    this.text.say(`${before} évolue…`, { keep: true });
    for (let i = 0; i < 8 && !cancelled; i++) {
      s.setTintFill(0xffffff);
      await this.tween({ targets: s, scaleX: (s.baseScale || 1) * 0.6, scaleY: (s.baseScale || 1) * 0.6, duration: 160 - i * 12, yoyo: true });
      s.clearTint();
      await wait(80);
    }
    popKeys(onKey);
    cancelBtn.remove();
    if (cancelled) {
      s.clearTint().setScale(s.baseScale || 1);
      await this.text.say(`${before} n’a pas évolué.`);
      s.destroy();
      dim.destroy();
      return;
    }
    evolve(mon, into);
    s.setTintFill(0xffffff);
    await this.setPokemonSprite(s, mon, false);
    await wait(250);
    s.clearTint();
    this.cameras.main.flash(300, 255, 255, 255);
    await this.text.say(`Félicitations ! ${before} a évolué en ${speciesName(into)} !`);
    for (const moveId of await movesLearnedAt(mon.species, mon.level)) await this.learnMove(mon, moveId, false);
    s.destroy();
    dim.destroy();
  }
}

