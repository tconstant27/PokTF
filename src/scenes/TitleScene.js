/** Écran titre : Continuer / Nouvelle partie / Crédits. */
import Phaser from 'phaser';
import { addMenuBackground } from './MenuBackground.js';
import { el, clearAll, layer, navigate, TextBox, confirmChoice } from '../ui/dom.js';
import { STORY, CREDITS } from '../data/story.js';
import { hasSave, loadGame, deleteSave } from '../core/state.js';
import { showTouchPad } from '../ui/TouchPad.js';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    clearAll();
    showTouchPad(false);
    addMenuBackground(this, ['#2a1e30', '#3e2a48']);
    this.showMenu();
  }

  showMenu() {
    const l = layer('screen');
    l.innerHTML = '';
    const btns = [];
    if (hasSave()) btns.push(el('button', { class: 'btn red', onclick: () => this.continueGame() }, 'Continuer'));
    btns.push(el('button', { class: 'btn blue', onclick: () => this.newGame() }, 'Nouvelle partie'));
    btns.push(el('button', { class: 'btn gray', onclick: () => this.showCredits() }, 'Crédits'));
    l.append(el('div', { class: 'title-screen' },
      el('div', { class: 'logo' }, STORY.gameTitle),
      STORY.subtitle ? el('div', { class: 'sub bw-text-light' }, STORY.subtitle) : null,
      el('div', { class: 'menu' }, btns),
      el('div', { class: 'credits' }, CREDITS.map((c) => el('div', {}, c)))));
    this.nav = navigate(btns);
  }

  leave(scene, data) {
    this.nav?.release();
    layer('screen').innerHTML = '';
    this.scene.start(scene, data);
  }

  continueGame() {
    if (!loadGame()) return;
    this.leave('Overworld', {});
  }

  async newGame() {
    if (hasSave()) {
      this.nav.release();
      const tb = new TextBox('text');
      tb.say('Une sauvegarde existe déjà. L’effacer et recommencer ?', { keep: true });
      const yes = (await confirmChoice(['Effacer', 'Annuler'])) === 0;
      tb.hide();
      if (!yes) { this.showMenu(); return; }
      deleteSave();
    }
    this.leave('Quiz', {});
  }

  async showCredits() {
    this.nav.release();
    const l = layer('screen');
    l.innerHTML = '';
    const back = el('button', { class: 'btn gray', onclick: () => { nav.release(); this.showMenu(); } }, 'Retour');
    l.append(el('div', { class: 'panel' },
      el('h2', { class: 'bw-text-light' }, 'Crédits'),
      ...CREDITS.map((c) => el('div', { class: 'hint', style: { fontSize: 'calc(var(--px) * 8.5)' } }, c)),
      el('div', { class: 'hint' }, 'Sprites des Pokémon : fournis par le joueur (non inclus). Tuiles, portraits et interface : graphismes originaux de remplacement.'),
      el('div', { class: 'footer' }, back)));
    const nav = navigate([back], { onBack: () => back.click() });
  }
}
