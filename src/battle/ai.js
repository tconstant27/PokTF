/**
 * IA adverse.
 * - Pokémon sauvage : attaque au hasard.
 * - Dresseur : préfère les attaques puissantes, efficaces et avec STAB ;
 *   utilise parfois une attaque de statut ; envoie le Pokémon suivant quand le sien est K.O.
 * Pour une IA plus fine (champions, boss), ajuste les poids ci-dessous.
 */
import { dex, typeEffectiveness } from '../pokemon/dex.js';

const rand = (n) => Math.floor(Math.random() * n);

function scoreMove(move, attacker, defender) {
  if (move.category === 'Status') {
    // Statut : utile seulement si la cible n'a pas déjà de statut / boosts raisonnables
    if (move.status && defender.status) return 0;
    if (move.boosts && move.target !== 'self') return 18 + rand(10);
    if (move.status) return 30 + rand(15);
    if (move.boosts && move.target === 'self') return (attacker.boosts.atk + attacker.boosts.spa > 2 ? 0 : 20) + rand(10);
    return 12 + rand(10);
  }
  const eff = typeEffectiveness(move.type, defender.getTypes());
  if (eff === 0) return 0;
  const power = move.basePower || 60; // attaques à puissance variable : estimation
  const stab = attacker.hasType(move.type) ? 1.5 : 1;
  const acc = move.accuracy === true ? 1 : move.accuracy / 100;
  return power * stab * eff * acc * (0.85 + Math.random() * 0.3);
}

export function chooseFoeAction(battle, kind) {
  const side = battle.p2;
  const req = side.activeRequest;

  // Remplacement forcé : le Pokémon suivant encore debout, dans l'ordre de l'équipe
  if (req.forceSwitch) {
    const i = side.pokemon.findIndex((p) => !p.fainted && p.hp > 0 && !p.isActive);
    return i >= 0 ? `switch ${i + 1}` : 'pass';
  }

  const moves = req.active[0].moves
    .map((m, i) => ({ ...m, index: i + 1 }))
    .filter((m) => !m.disabled && (m.pp === undefined || m.pp > 0));
  if (!moves.length) return 'move 1'; // Lutte

  if (kind === 'wild') return `move ${moves[rand(moves.length)].index}`;

  const attacker = side.active[0];
  const defender = battle.p1.active[0];
  let best = moves[0];
  let bestScore = -1;
  for (const m of moves) {
    const s = scoreMove(dex.moves.get(m.id), attacker, defender);
    if (s > bestScore) { best = m; bestScore = s; }
  }
  // 10 % de "erreur" pour garder un peu d'imprévu
  if (Math.random() < 0.1) best = moves[rand(moves.length)];
  return `move ${best.index}`;
}
