export default {
  id: 'arene-cedolan',
  name: 'Arène de Cédolan',
  file: 'arene-cedolan.json',
  zone: null,
  background: 'indoor1',
  npcs: {
    'gym-guy': {
      sprite: 'characters/NPC 15.png',
      facing: 'down',
      dialogue: ['Salut, futur champion !', 'L’arène est encore en travaux : son champion arrive bientôt.'],
    },
    brock: {
      sprite: 'characters/trainer_LEADER_Brock.png',
      facing: 'down',
      dialogue: ['[Champion à définir]', 'Reviens quand l’arène sera ouverte !'],
    },
  },
};
