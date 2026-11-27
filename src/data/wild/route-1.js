/**
 * Zone de rencontres sauvages : un fichier = une zone (herbes hautes d'une route,
 * grotte…). Une carte y fait référence par son id (champ `zone` dans src/data/maps/).
 *  encounters : [{ species, min, max, weight }] — weight = probabilité relative
 */
export default {
  id: 'route-1',
  name: 'Route 1',
  background: 'field',
  encounters: [
    { species: 'Patrat', min: 2, max: 4, weight: 30 },
    { species: 'Lillipup', min: 2, max: 4, weight: 30 },
    { species: 'Pidove', min: 3, max: 5, weight: 15 },
    { species: 'Purrloin', min: 3, max: 5, weight: 12 },
    { species: 'Sewaddle', min: 3, max: 4, weight: 7 },
    { species: 'Pikachu', min: 4, max: 5, weight: 5 },
    { species: 'Eevee', min: 5, max: 5, weight: 1 },
  ],
};
