import { UNITS } from '../data/defs.js';
import { moveToward, nextOrder } from './movement.js';
import { recomputeSupply, remove } from './world.js';

export { recomputeSupply };

const nearestPatch = (game, e) => {
  let best = null, bd = Infinity;
  for (const p of game.entities.values()) {
    if (p.type !== 'patch' || p.ore <= 0) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
};
const nearestHq = (game, e) => {
  let best = null, bd = Infinity;
  for (const b of game.entities.values()) {
    if (b.type !== 'building' || b.kind !== 'hq' || b.owner !== e.owner || !b.built) continue;
    const d = Math.hypot(b.x - e.x, b.y - e.y);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
};

// Worker mining state machine: order.phase is toPatch | mining | toBase.
function mine(game, e) {
  const o = e.order, def = UNITS[e.kind];
  let patch = game.entities.get(o.targetId);
  if (!o.phase) o.phase = e.carrying >= def.carry ? 'toBase' : 'toPatch';
  if (o.phase !== 'toBase' && (!patch || patch.ore <= 0)) {
    if (e.carrying > 0) { o.phase = 'toBase'; }
    else {
      patch = nearestPatch(game, e);
      if (!patch) { nextOrder(e); return; }
      o.targetId = patch.id; o.phase = 'toPatch'; e.path = null;
    }
  }
  if (o.phase === 'toPatch') {
    if (moveToward(game, e, patch.x, patch.y, 1.3) === 'arrived') { o.phase = 'mining'; o.timer = 0; }
  } else if (o.phase === 'mining') {
    if (++o.timer >= def.mineTicks) {
      o.timer = 0; patch.ore--; e.carrying++;
      if (patch.ore <= 0) remove(game, patch.id);
      if (e.carrying >= def.carry || patch.ore <= 0) { o.phase = 'toBase'; e.path = null; }
    }
  } else if (o.phase === 'toBase') {
    const hq = nearestHq(game, e);
    if (!hq) { nextOrder(e); return; }
    if (moveToward(game, e, hq.x, hq.y, hq.size / 2 + 0.9) === 'arrived') {
      game.players[e.owner].ore += e.carrying; game.stats[e.owner].mined += e.carrying; e.carrying = 0; e.path = null;
      o.phase = 'toPatch';
    }
  }
}

export function economyStep(game) {
  for (const e of game.entities.values())
    if (e.type === 'unit' && e.kind === 'worker' && e.order && e.order.type === 'mine') mine(game, e);
}
