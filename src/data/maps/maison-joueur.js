export default {
  id: 'maison-joueur',
  name: 'Maison',
  file: 'maison-joueur.json',
  zone: null,
  background: 'indoor1',
  npcs: {
    mom: {
      sprite: 'characters/NPC 28.png',
      facing: 'left',
      heal: true,
      dialogue: ['{joueur} ! Tu as l’air fatigué, repose-toi un peu.'],
      healDone: ['Voilà, toi et {starter} êtes en pleine forme !', 'Sois prudent dehors !'],
    },
  },
};
