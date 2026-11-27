/**
 * Réglages généraux de l'aventure (les [crochets] sont à compléter).
 */
export const STORY = {
  gameTitle: 'Pokémon Triforce',
  subtitle: '',
  regionName: '[Région à nommer]',

  defaultPlayerName: 'Mathieu',
  // Apparence du joueur (portrait de combat et sprite sur la carte)
  defaultPlayerLook: { skin: '#f2c9a0', hair: '#3a2a1e', hairStyle: 'short', shirt: '#d8402c', pants: '#384868', accessory: 'cap' },

  // Planche du joueur sur la carte au format Pokémon Essentials (4x4 cadres), ex. 'characters/joueur.png'.
  // null = personnage généré à partir de defaultPlayerLook.
  playerSprite: 'characters/trainer_POKEMONTRAINER_Red.png',
  playerRunSprite: 'characters/boy_run.png', // planche utilisée en courant (facultatif)
  playerBattleImage: 'trainers/POKEMONTRAINER_Red.png',

  starterLevel: 5,
  startingMoney: 3000,
  startingBag: { pokeball: 5, potion: 3 },

  // Où commence la partie, et où l'on revient après une défaite tant qu'on n'a pas été soigné ailleurs
  start: { map: 'maison-joueur', x: 25, y: 6, facing: 'down' },
};

/** Crédit obligatoire, affiché sur l'écran titre et dans le menu. */
export const CREDITS = [
  'Fan game non commercial réalisé par et pour les membres de Triforce Esport.',
  'Pokémon © Nintendo / Game Freak / Creatures. Ce jeu n’est ni affilié ni approuvé par ces sociétés.',
  'Moteur de combat : Pokémon Showdown (@pkmn/sim), licence MIT.',
  'Graphismes et cartes : Pokémon Essentials (Maruno, Poccil, d’après Flameguru) et ses contributeurs.',
];
