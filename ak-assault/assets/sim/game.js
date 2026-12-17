import { createMap } from './map.js';
import { START_ORE, START_WORKERS } from '../data/defs.js';
import { FACTIONS } from '../data/factions.js';
import { spawn, spawnPatch, entitiesOf, recomputeSupply, remove } from './world.js';
import { movementStep } from './movement.js';
import { economyStep } from './economy.js';
import { productionStep } from './production.js';
import { combatStep } from './combat.js';
import { patrolStep } from './patrol.js';
import { supportStep } from './support.js';
import { orderHandlers } from './registry.js';
import { statsStep, newStats } from './stats.js';
import { visionStep, computeVision, canSee } from './vision.js';

export { orderHandlers };
export { spawn, entitiesOf, recomputeSupply, remove };

// Systems run once per tick in this order. Later tasks append to it via registerSystem.
export const systems = [movementStep, patrolStep, economyStep, productionStep, combatStep, supportStep, visionStep, statsStep];
export function registerSystem(fn) { systems.push(fn); }

// mapSize: 'small' (64, the two-army duel), 'normal' (96) or 'large' (128); the big maps have four corner starts (2-4 armies).
export const MAP_SIZES = { small: 64, normal: 96, large: 128 };
export function createGame({ factions = ['frontline', 'vanguard'], mapSize = 'small' } = {}) {
  for (const f of factions) if (!FACTIONS[f]) throw new Error(`unknown army ${f}`);
  if (!MAP_SIZES[mapSize]) throw new Error(`unknown map size ${mapSize}`);
  const map = createMap(MAP_SIZES[mapSize]);
  if (factions.length < 2 || factions.length > map.starts.length) throw new Error(`the ${mapSize} map holds ${map.starts.length === 2 ? 2 : '2 to 4'} armies, not ${factions.length}`);
  const game = {
    tick: 0, map, entities: new Map(), nextId: 1, events: [], winner: null,
    stats: newStats(factions.length),
    occ: new Int32Array(map.w * map.h),
    players: factions.map((_, id) => ({ id, faction: factions[id], ore: START_ORE, supplyUsed: 0, supplyCap: 0, alive: true, visible: new Uint8Array(map.w * map.h), explored: new Uint8Array(map.w * map.h), known: new Set(), upgrades: { armor: false, firerate: false } })),
  };
  for (const p of map.patches) spawnPatch(game, p.x, p.y, p.ore);
  map.starts.slice(0, factions.length).forEach((s, i) => {
    const hx = s.x + 0.5, hy = s.y + 0.5, sx = s.x < map.w / 2 ? 1 : -1, sy = s.y < map.h / 2 ? 1 : -1; // sx/sy point toward the map centre
    spawn(game, i, 'hq', hx, hy);
    for (let w = 0; w < START_WORKERS; w++) spawn(game, i, 'worker', hx + 3 * sx, hy - sy + w * sy);
  });
  computeVision(game);
  return game;
}

export function step(game) {
  game.tick++;
  game.events.length = 0;
  for (const sys of systems) sys(game);
}

// Orders: move/attack/mine are stored on the entity; train/build register handlers in later tasks.
export function issue(game, playerId, order) {
  const owned = (order.ids || []).map(id => game.entities.get(id)).filter(e => e && e.owner === playerId);
  if (!owned.length) return { ok: false, reason: 'no owned entities' };
  if (order.type === 'attack' && order.targetId != null) {
    const t = game.entities.get(order.targetId);
    if (t && !canSee(game, playerId, t)) return { ok: false, reason: 'not visible' };
  }
  if (order.type === 'hold') { // stand still and fight only what comes into weapon range; any other order ends it
    for (const e of owned) if (e.type === 'unit') { e.order = null; e.orderQueue.length = 0; e.path = null; e.hold = true; }
    return { ok: true };
  }
  for (const e of owned) if (e.hold) e.hold = false;
  const handler = orderHandlers[order.type];
  if (handler) return handler(game, playerId, order, owned);
  if (order.type === 'stop') { for (const e of owned) { e.order = null; e.orderQueue.length = 0; e.path = null; } return { ok: true }; }
  for (const e of owned) {
    const o = { type: order.type, x: order.x, y: order.y, targetId: order.targetId };
    if (order.queue && e.order && e.order.type !== 'mine' && e.order.type !== 'patrol') e.orderQueue.push(o); // mining and patrolling never end, so nothing can queue behind them
    else { e.order = o; e.orderQueue.length = 0; }
  }
  return { ok: true };
}
