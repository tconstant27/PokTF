/** Boss final (pas encore placé sur une carte). */
export default {
  id: 'toto',
  name: 'Toto',
  title: 'CEO',
  sprite: 'characters/trainer_ROCKETBOSS.png',
  portraitImage: 'trainers/ROCKETBOSS.png',
  portrait: { skin: '#d8a070', hair: '#2a2420', hairStyle: 'slick', shirt: '#22222a', accessory: 'crown' },
  team: [
    { species: 'Zorua', level: 30 },
    { species: 'Lucario', level: 32 },
    { species: 'Haxorus', level: 35 },
  ],
  reward: 5000,
  background: 'indoor1',
  boss: true,
  dialogue: {
    intro: ['Te voilà enfin.', 'Voyons si tu es à la hauteur.'],
    defeat: ['… Impressionnant.'],
    victory: ['Pas encore. Reviens plus fort.'],
  },
};
