/**
 * Objets du sac. Pour ajouter un objet : une entrée ici suffit.
 *  - ball : multiplicateur de capture
 *  - heal : PV rendus (Infinity = tous)
 *  - cure : statuts soignés (null = tous)
 *  - revive : fraction de PV rendue à un Pokémon K.O. (hors combat uniquement pour l'instant)
 */
export const ITEMS = {
  pokeball:   { name: 'Poké Ball',   pocket: 'balls',    price: 200,  ball: 1,   desc: 'Une Ball standard pour capturer des Pokémon sauvages.' },
  superball:  { name: 'Super Ball',  pocket: 'balls',    price: 600,  ball: 1.5, desc: 'Une Ball plus efficace que la Poké Ball.' },
  hyperball:  { name: 'Hyper Ball',  pocket: 'balls',    price: 1200, ball: 2,   desc: 'Une Ball très performante.' },
  potion:     { name: 'Potion',      pocket: 'medicine', price: 300,  heal: 20,  desc: 'Restaure 20 PV.' },
  superpotion:{ name: 'Super Potion',pocket: 'medicine', price: 700,  heal: 50,  desc: 'Restaure 50 PV.' },
  hyperpotion:{ name: 'Hyper Potion',pocket: 'medicine', price: 1200, heal: 200, desc: 'Restaure 200 PV.' },
  antidote:   { name: 'Antidote',    pocket: 'medicine', price: 100,  cure: ['psn', 'tox'], desc: 'Soigne l’empoisonnement.' },
  paralyheal: { name: 'Anti-Para',   pocket: 'medicine', price: 200,  cure: ['par'], desc: 'Soigne la paralysie.' },
  awakening:  { name: 'Réveil',      pocket: 'medicine', price: 250,  cure: ['slp'], desc: 'Réveille un Pokémon endormi.' },
  burnheal:   { name: 'Anti-Brûle',  pocket: 'medicine', price: 250,  cure: ['brn'], desc: 'Soigne une brûlure.' },
  iceheal:    { name: 'Antigel',     pocket: 'medicine', price: 250,  cure: ['frz'], desc: 'Dégèle un Pokémon.' },
  fullheal:   { name: 'Total Soin',  pocket: 'medicine', price: 600,  cure: null, desc: 'Soigne tous les problèmes de statut.' },
  revive:     { name: 'Rappel',      pocket: 'medicine', price: 1500, revive: 0.5, desc: 'Ranime un Pokémon K.O. avec la moitié de ses PV (hors combat).' },
};

export const POCKETS = { balls: 'Balls', medicine: 'Soins' };
