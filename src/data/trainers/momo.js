/**
 * Fiche dresseur : un fichier = un personnage. Le moteur les découvre tout seul
 * (voir trainers/index.js). Pour le placer sur une carte : objet "npc" dans Tiled
 * + `trainer: '<id>'` dans la fiche de la carte (src/data/maps/).
 *
 *  id, name, title   identifiant, nom affiché, titre ("Dresseur", "Champion"…)
 *  portrait          apparence générée, utilisée seulement si sprite / portraitImage sont absents
 *                    skin, hair, hairStyle ('short'|'spiky'|'long'|'slick'|'bun'),
 *                    shirt, pants, accessory ('none'|'cap'|'headset'|'glasses'|'crown')
 *  portraitImage     image de combat (public/trainers/, ex. 'trainers/YOUNGSTER.png')
 *  sprite            planche sur la carte (public/characters/, format Essentials 4x4)
 *  team              [{ species, level, moves?, ability?, nature?, item?, nickname? }]
 *                    species/moves = noms anglais Showdown ; affichés en français
 *  reward            argent gagné
 *  dialogue          intro (quand il te voit), defeat (quand il perd), victory (quand il gagne)
 *  background        décor du combat si la carte n'en impose pas (public/battlebacks/ : 'field', 'indoor1'…)
 *
 * Les répliques ci-dessous sont neutres : remplace-les par les vraies.
 */
export default {
  id: 'momo',
  name: 'Momo',
  title: 'Dresseur',
  sprite: 'characters/trainer_YOUNGSTER.png',
  portraitImage: 'trainers/YOUNGSTER.png',
  portrait: { skin: '#e8b88a', hair: '#1e1a18', hairStyle: 'spiky', shirt: '#2c6ad8', accessory: 'headset' },
  team: [
    { species: 'Patrat', level: 4 },
    { species: 'Lillipup', level: 5 },
  ],
  reward: 400,
  background: 'field',
  dialogue: {
    intro: ['Hé, toi ! Nos regards se sont croisés.', 'Tu sais ce que ça veut dire : combat !'],
    defeat: ['Bien joué, tu m’as eu.'],
    victory: ['Tu feras mieux la prochaine fois !'],
  },
};
