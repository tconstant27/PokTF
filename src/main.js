/**
 * Point d'entrée : configuration de Phaser et enregistrement des scènes.
 * Canvas 512x384 (voir core/view.js), agrandi sans flou (pixelArt).
 */
import Phaser from 'phaser';
import './styles/ui.css';
import { layer } from './ui/dom.js';
import { mountTouchPad } from './ui/TouchPad.js';
import { GAME_W, GAME_H } from './core/view.js';
import { game } from './core/state.js';
import { TitleScene } from './scenes/TitleScene.js';
import { QuizScene } from './scenes/QuizScene.js';
import { OverworldScene } from './scenes/OverworldScene.js';
import { BattleScene } from './scenes/BattleScene.js';

// Ordre d'empilement des calques de l'interface HTML (du plus bas au plus haut)
['screen', 'hud', 'menu', 'text', 'panel', 'choice', 'panel2', 'toast', 'touch'].forEach(layer);
mountTouchPad();

const phaserGame = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  pixelArt: true,
  backgroundColor: '#000000',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, QuizScene, OverworldScene, BattleScene],
});

if (import.meta.env.DEV) window.__phaser = phaserGame; // débogage

// Temps de jeu (en secondes)
setInterval(() => { if (game) game.playTime += 1; }, 1000);
