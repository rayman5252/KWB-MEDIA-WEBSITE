import { UNITS, BUILDINGS, SUPPLY_HARD_CAP } from '../data/defs.js';

// Supply used = living units; cap = completed buildings' supplyProvided, hard-capped.
export function recomputeSupply(game, playerId) {
  const p = game.players[playerId];
  let used = 0, cap = 0;
  for (const e of game.entities.values()) {
    if (e.owner !== playerId) continue;
    if (e.type === 'unit') used += UNITS[e.kind].supply;
    else if (e.type === 'building' && e.built) cap += BUILDINGS[e.kind].supplyProvided;
  }
  p.supplyUsed = used;
  p.supplyCap = Math.min(cap, SUPPLY_HARD_CAP);
}
