/**
 * Fiche de carte. La géométrie (tuiles, collisions, portes, positions des PNJ) est
 * dans le fichier Tiled public/maps/<file> ; ici, on décrit le comportement.
 *
 *  id, name      identifiant et nom affiché à l'entrée
 *  file          fichier Tiled dans public/maps/
 *  zone          zone de rencontres (src/data/wild/) pour les herbes hautes, ou null
 *  background    décor de combat : nom d'un décor Essentials de public/battlebacks/
 *                ('field', 'indoor1', 'city', 'forest', 'cave1'…), optionnel bases: 'grass'
 *  npcs          clé = nom de l'objet "npc" dans Tiled (un PNJ sans fiche n'apparaît pas)
 *     sprite     planche de personnage (public/characters/…, format Essentials 4x4)
 *     facing     'down' | 'up' | 'left' | 'right'
 *     wander     true : se promène autour de sa position
 *     dialogue   répliques ({joueur} = prénom, {starter} = premier Pokémon)
 *     heal       true : soigne l'équipe (devient le point de retour après une défaite)
 *     trainer    id d'un dresseur (src/data/trainers/) : combat quand il te voit
 *     sight      distance de vue du dresseur (en cases)
 *     after      répliques après avoir été battu
 */
export default {
  id: 'bourg-depart',
  name: 'Bourg-Départ',
  file: 'bourg-depart.json',
  zone: null,
  background: 'field',
  npcs: {
    'door-explainer': {
      sprite: 'characters/NPC 06.png',
      facing: 'down',
      wander: true,
      dialogue: ['Les herbes hautes de la Route 1 sont pleines de Pokémon sauvages.', 'La route commence juste au nord du village.'],
    },
  },
};
