import { UNITS } from '../data/defs.js';
import { orderHandlers } from './registry.js';
import { moveToward } from './movement.js';
import { nearestEnemy, engage, AUTO_EXTRA } from './combat.js';

// Patrol: walk to point A, then B, then A again, forever. A fighting unit that notices an enemy on the way stops to deal
// with it (like an idle unit would) and then carries on. Only a new order or "stop" ends a patrol.
orderHandlers.patrol = (game, playerId, order, owned) => {
  const { w, h } = game.map;
  const ok = v => typeof v === 'number' && Number.isFinite(v);
  const inMap = (x, y) => ok(x) && ok(y) && x >= 0 && y >= 0 && x <= w && y <= h;
  if (!inMap(order.ax, order.ay) || !inMap(order.bx, order.by)) return { ok: false, reason: 'bad patrol points' };
  const units = owned.filter(e => e.type === 'unit');
  if (!units.length) return { ok: false, reason: 'only units can patrol' };
  for (const e of units) {
    e.order = { type: 'patrol', ax: order.ax, ay: order.ay, bx: order.bx, by: order.by, leg: 0 }; // leg 0 = heading to A, 1 = heading to B
    e.orderQueue.length = 0; e.path = null;
  }
  return { ok: true };
};

export function patrolStep(game) {
  for (const e of game.entities.values()) {
    if (e.type !== 'unit' || !e.order || e.order.type !== 'patrol') continue;
    const def = UNITS[e.kind], o = e.order;
    if (def.dmg > 0) {
      const t = nearestEnemy(game, e, def.range + AUTO_EXTRA, def.minRange || 0);
      if (t && engage(game, e, t, def)) continue;
    }
    const [gx, gy] = o.leg === 0 ? [o.ax, o.ay] : [o.bx, o.by];
    if (moveToward(game, e, gx, gy, 0.3) === 'arrived') { o.leg = 1 - o.leg; e.path = null; }
  }
}
