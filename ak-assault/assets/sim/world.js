import { UNITS, BUILDINGS } from '../data/defs.js';
import { recomputeSupply } from './supply.js';
import { mod } from '../data/factions.js';

export { recomputeSupply };

// Buildings: (x,y) is the footprint centre, (tx,ty) its top-left tile. Units: (x,y) is a float tile position.
export function spawn(game, owner, kind, x, y, opts = {}) {
  const def = UNITS[kind] || BUILDINGS[kind];
  if (!def) throw new Error(`unknown kind ${kind}`);
  const isBuilding = !!BUILDINGS[kind];
  const e = {
    id: game.nextId++, owner, kind, type: isBuilding ? 'building' : 'unit',
    x, y, hp: opts.hp ?? def.hp, maxHp: def.hp, order: null, orderQueue: [], cooldown: 0,
  };
  if (!isBuilding && owner >= 0 && game.players && game.players[owner]) { // the owner's army shapes its units
    const f = game.players[owner].faction; e.maxHp = Math.round(def.hp * mod(f, 'hp')); e.hp = opts.hp ?? e.maxHp;
  }
  if (isBuilding) {
    e.size = def.size; e.tx = Math.round(x - def.size / 2); e.ty = Math.round(y - def.size / 2);
    e.built = opts.built ?? true; e.progress = e.built ? def.buildTicks : 0; e.queue = []; e.rally = null;
    occupy(game, e, e.id);
  } else { e.carrying = 0; }
  game.entities.set(e.id, e);
  if (owner >= 0) recomputeSupply(game, owner);
  game.events.push({ type: 'spawn', id: e.id, kind, owner });
  return e;
}

export function spawnPatch(game, x, y, ore) {
  const e = { id: game.nextId++, owner: -1, kind: 'patch', type: 'patch', x: x + 0.5, y: y + 0.5, tx: x, ty: y, size: 1, ore, hp: 1, maxHp: 1, order: null, orderQueue: [] };
  game.entities.set(e.id, e);
  game.occ[y * game.map.w + x] = e.id;
  return e;
}

export function occupy(game, e, value) {
  for (let y = e.ty; y < e.ty + e.size; y++) for (let x = e.tx; x < e.tx + e.size; x++)
    if (x >= 0 && y >= 0 && x < game.map.w && y < game.map.h) game.occ[y * game.map.w + x] = value;
}

export function remove(game, id, quiet = false) { // quiet: leave the map without a death event (an eliminated army)
  const e = game.entities.get(id);
  if (!e) return;
  game.entities.delete(id);
  if (e.type !== 'unit') occupy(game, e, 0);
  if (e.type !== 'patch' && !quiet) game.events.push({ type: 'death', id, kind: e.kind, owner: e.owner, x: e.x, y: e.y });
  if (e.owner >= 0) recomputeSupply(game, e.owner);
}

export function entitiesOf(game, owner, type) {
  const out = [];
  for (const e of game.entities.values()) if (e.owner === owner && (!type || e.type === type)) out.push(e);
  return out;
}
