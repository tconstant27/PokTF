/**
 * Fond animé commun aux écrans de menu (titre, questionnaire) :
 * dégradé + motif de Poké Balls stylisées qui défilent. Dessiné en code.
 */
import Phaser from 'phaser';
import { useDsView } from '../core/view.js';

function patternCanvas(colors) {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = colors[0]; g.fillRect(0, 0, 32, 32);
  g.strokeStyle = colors[1]; g.lineWidth = 2;
  g.beginPath(); g.arc(16, 16, 9, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(7, 16); g.lineTo(25, 16); g.stroke();
  g.beginPath(); g.arc(16, 16, 3, 0, Math.PI * 2); g.stroke();
  return c;
}

export function addMenuBackground(scene, colors = ['#262634', '#30304a']) {
  useDsView(scene);
  const key = `menu-bg-${colors.join('')}`;
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, patternCanvas(colors));
  const bg = scene.add.tileSprite(0, 0, 256, 192, key).setOrigin(0);
  scene.events.on(Phaser.Scenes.Events.UPDATE, (_t, dt) => { bg.tilePositionX += dt * 0.01; bg.tilePositionY += dt * 0.006; });
  scene.add.rectangle(0, 0, 256, 192, 0x000000, 0.3).setOrigin(0);
  return bg;
}
