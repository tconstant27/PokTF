export default {
  id: 'vincc',
  name: 'Vincc',
  title: 'Dresseur',
  sprite: 'characters/trainer_COOLTRAINER_M.png',
  portraitImage: 'trainers/COOLTRAINER_M.png',
  portrait: { skin: '#f0c8a0', hair: '#a8582c', hairStyle: 'long', shirt: '#38a048', accessory: 'glasses' },
  team: [
    { species: 'Growlithe', level: 6 },
    { species: 'Pansear', level: 7 },
  ],
  reward: 560,
  background: 'field',
  dialogue: {
    intro: ['Je t’attendais. Montre-moi ce que vaut ton équipe !'],
    defeat: ['Pas mal du tout…'],
    victory: ['Entraîne-toi encore un peu !'],
  },
};
