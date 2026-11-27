/**
 * Nouvelle partie : questionnaire de personnalité à la Donjon Mystère.
 * Les réponses déterminent la personnalité, donc le Pokémon de départ et sa nature.
 * Contenu : src/data/quiz.js
 */
import Phaser from 'phaser';
import { addMenuBackground } from './MenuBackground.js';
import { el, clearLayer, navigate, TextBox, confirmChoice } from '../ui/dom.js';
import { QUESTIONS, QUESTIONS_PER_GAME, PERSONALITIES, INTRO } from '../data/quiz.js';
import { STORY } from '../data/story.js';
import { newGame, saveGame, addPokemon, game } from '../core/state.js';
import { createPokemon, getSpecies } from '../pokemon/dex.js';
import { spriteImg } from '../pokemon/sprites.js';
import { speciesName } from '../core/i18n.js';
import { showTouchPad } from '../ui/TouchPad.js';

const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export class QuizScene extends Phaser.Scene {
  constructor() { super('Quiz'); }

  async create() {
    addMenuBackground(this, ['#101c3c', '#18285a']);
    this.cameras.main.fadeIn(600);
    showTouchPad(true);
    this.text = new TextBox('text');

    for (const line of INTRO) await this.text.say(line);

    let key;
    while (true) {
      key = await this.runQuiz();
      const p = PERSONALITIES[key];
      clearLayer('screen');
      await this.text.say('Merci pour tes réponses.');
      await this.text.say(`Tu sembles être quelqu’un de… ${p.label} !`);
      for (const line of p.text) await this.text.say(line);
      await this.text.say('Le Pokémon qui te ressemble le plus est…');
      this.reveal(p.starter);
      await this.text.say(`${speciesName(p.starter)} !`);
      this.text.say(`Partir à l’aventure avec ${speciesName(p.starter)} ?`, { keep: true });
      const ok = (await confirmChoice(['Oui !', 'Refaire le test'])) === 0;
      if (ok) break;
      clearLayer('screen');
      await this.text.say('D’accord, recommençons depuis le début.');
    }

    const p = PERSONALITIES[key];
    await this.text.say('Une dernière question…');
    this.text.hide();
    const name = await this.askName();

    newGame(name);
    game.personality = p.label;
    const mon = await createPokemon(p.starter, STORY.starterLevel, { nature: p.nature, ot: name });
    addPokemon(mon);
    game.flags.starterChosen = true;
    saveGame();

    clearLayer('screen');
    await this.text.say(`Bienvenue, ${name} !`);
    await this.text.say(`Ton aventure avec ${speciesName(p.starter)} commence maintenant…`);
    this.text.hide();
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.time.delayedCall(650, () => this.scene.start('Overworld', { ...STORY.start, intro: true }));
  }

  /** Pose les questions ; renvoie la clé de personnalité gagnante. */
  async runQuiz() {
    const scores = Object.fromEntries(Object.keys(PERSONALITIES).map((k) => [k, 0]));
    const questions = shuffle(QUESTIONS).slice(0, QUESTIONS_PER_GAME);
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      clearLayer('screen').append(el('div', { class: 'quiz-counter' }, `Question ${i + 1} / ${questions.length}`));
      this.text.say(q.q, { keep: true });
      const answer = await this.ask(q.answers);
      for (const [k, v] of Object.entries(answer.pts)) scores[k] = (scores[k] || 0) + v;
    }
    const best = Math.max(...Object.values(scores));
    const top = Object.keys(scores).filter((k) => scores[k] === best);
    return top[Math.floor(Math.random() * top.length)];
  }

  ask(answers) {
    return new Promise((resolve) => {
      const l = clearLayer('choice');
      const btns = answers.map((a) => el('button', { class: 'btn', onclick: () => { nav.release(); l.innerHTML = ''; resolve(a); } }, a.a));
      l.append(el('div', { class: 'quiz-answers' }, btns));
      const nav = navigate(btns);
    });
  }

  reveal(starter) {
    const sp = getSpecies(starter);
    clearLayer('screen').append(el('div', { class: 'quiz-reveal' }, spriteImg(sp.num, speciesName(sp.name), '', sp.baseSpecies)));
  }

  askName() {
    return new Promise((resolve) => {
      const l = clearLayer('screen');
      const input = el('input', { maxlength: 12, value: STORY.defaultPlayerName, 'aria-label': 'Prénom' });
      const ok = el('button', { class: 'btn red', style: { height: 'calc(var(--px) * 18)', width: 'calc(var(--px) * 100)' } }, 'Valider');
      const submit = () => {
        const v = input.value.trim().slice(0, 12) || STORY.defaultPlayerName;
        l.innerHTML = '';
        resolve(v);
      };
      ok.addEventListener('click', submit);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
      l.append(el('div', { class: 'panel' },
        el('h2', { class: 'bw-text-light' }, 'Comment t’appelles-tu ?'),
        el('div', { class: 'name-entry' }, input, ok)));
      setTimeout(() => input.focus(), 50);
    });
  }
}
