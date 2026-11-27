export default {
  id: 'centre-pokemon',
  name: 'Centre Pokémon',
  file: 'centre-pokemon.json',
  zone: null,
  background: 'indoor1',
  npcs: {
    nurse: {
      sprite: 'characters/NPC 16.png',
      facing: 'down',
      heal: true,
      dialogue: ['Bienvenue au Centre Pokémon !', 'Je vais soigner tes Pokémon.'],
      healDone: ['Tes Pokémon sont en pleine forme !', 'À bientôt !'],
    },
    bill: {
      sprite: 'characters/NPC 25.png',
      facing: 'left',
      dialogue: ['Quand tu perds un combat, tu reviens au dernier endroit où tu as été soigné.'],
    },
  },
};
