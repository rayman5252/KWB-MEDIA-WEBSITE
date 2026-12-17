import { UNITS, BUILDINGS, UPGRADES, BASE_BUILD_RADIUS, QUEUE_MAX } from '../data/defs.js';
import { isBlocked } from './map.js';
import { spawn, remove, recomputeSupply, occupy } from './world.js';
import { moveToward, nextOrder } from './movement.js';
import { orderHandlers } from './registry.js';
import { mod } from '../data/factions.js';

const hasBuilt = (game, owner, kind) => [...game.entities.values()].some(e => e.owner === owner && e.kind === kind && e.type === 'building' && e.built);

export const HQ_SPACING = 12; // a Command Center keeps this far (tile centres) from every other one

// tx,ty = top-left tile of the footprint.
export function canPlace(game, playerId, kind, tx, ty) {
  const def = BUILDINGS[kind];
  if (!def) return { ok: false, reason: 'unknown building' };
  const { map } = game;
  tx = Math.floor(tx); ty = Math.floor(ty);
  for (let y = ty; y < ty + def.size; y++) for (let x = tx; x < tx + def.size; x++) {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return { ok: false, reason: 'off map' };
    if (isBlocked(map, x, y)) return { ok: false, reason: 'blocked' };
    if (game.occ[y * map.w + x] !== 0) return { ok: false, reason: 'occupied' };
  }
  if (def.requires && !hasBuilt(game, playerId, def.requires)) return { ok: false, reason: `requires ${def.requires}` };
  if (kind === 'hq') {
    if ([...game.entities.values()].some(e => e.kind === 'hq' && Math.hypot(tx + def.size / 2 - e.x, ty + def.size / 2 - e.y) < HQ_SPACING)) return { ok: false, reason: 'too close to another Command Center' };
  } else if (![...game.entities.values()].some(e => e.owner === playerId && e.kind === 'hq' && e.built && Math.hypot(tx + def.size / 2 - e.x, ty + def.size / 2 - e.y) <= BASE_BUILD_RADIUS)) return { ok: false, reason: 'too far from base' };
  return { ok: true };
}

// Move any unit standing inside the footprint to the nearest free tile outside it.
function evict(game, tx, ty, size) {
  const { map } = game;
  const inside = (x, y) => x >= tx && x < tx + size && y >= ty && y < ty + size;
  for (const u of game.entities.values()) {
    if (u.type !== 'unit' || !inside(Math.floor(u.x), Math.floor(u.y))) continue;
    let best = null, bd = Infinity;
    for (let y = ty - 4; y < ty + size + 4; y++) for (let x = tx - 4; x < tx + size + 4; x++) {
      if (inside(x, y) || isBlocked(map, x, y) || game.occ[y * map.w + x] !== 0) continue;
      const d = Math.hypot(x + 0.5 - u.x, y + 0.5 - u.y);
      if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; }
    }
    if (best) { u.x = best.x; u.y = best.y; u.path = null; }
  }
}

// What a unit costs this player to train (the army's cost modifier applies).
export const unitCost = (game, playerId, kind) => Math.round(UNITS[kind].cost * mod(game.players[playerId].faction, 'cost'));

orderHandlers.train = (game, playerId, order, owned) => {
  const b = owned[0], p = game.players[playerId];
  if (b.type !== 'building' || !b.built) return { ok: false, reason: 'building not ready' };
  const def = UNITS[order.kind];
  if (!def || !BUILDINGS[b.kind].trains.includes(order.kind)) return { ok: false, reason: 'cannot train that here' };
  if (def.requires && !hasBuilt(game, playerId, def.requires)) return { ok: false, reason: `requires ${def.requires}` };
  if (b.queue.length >= QUEUE_MAX) return { ok: false, reason: 'queue full' };
  const cost = unitCost(game, playerId, order.kind);
  if (p.ore < cost) return { ok: false, reason: 'insufficient ore' };
  p.ore -= cost;
  b.queue.push({ kind: order.kind, remaining: def.buildTicks });
  return { ok: true };
};

// Rally point: {x, y, targetId?} on a producing building; units it finishes go there (workers rallied onto ore start mining).
orderHandlers.rally = (game, playerId, order, owned) => {
  const bs = owned.filter(b => b.type === 'building' && BUILDINGS[b.kind].trains.length);
  if (!bs.length) return { ok: false, reason: 'only production buildings have a rally point' };
  if (order.clear) { for (const b of bs) b.rally = null; return { ok: true }; }
  const { map } = game;
  if (!Number.isFinite(order.x) || !Number.isFinite(order.y) || order.x < 0 || order.y < 0 || order.x >= map.w || order.y >= map.h) return { ok: false, reason: 'rally point off the map' };
  const t = order.targetId != null ? game.entities.get(order.targetId) : null;
  for (const b of bs) b.rally = { x: order.x, y: order.y, targetId: t && t.type === 'patch' ? t.id : null };
  return { ok: true };
};

function sendToRally(game, b, unit) {
  const r = b.rally; if (!r) return;
  const patch = r.targetId != null ? game.entities.get(r.targetId) : null;
  if (unit.kind === 'worker' && patch && patch.type === 'patch' && patch.ore > 0) unit.order = { type: 'mine', targetId: patch.id };
  else unit.order = { type: 'move', x: r.x, y: r.y };
}

orderHandlers.research = (game, playerId, order, owned) => {
  const lab = owned[0], p = game.players[playerId], up = UPGRADES[order.kind];
  if (lab.type !== 'building' || lab.kind !== 'labx' || !lab.built) return { ok: false, reason: 'needs an advanced lab' };
  if (!up) return { ok: false, reason: 'unknown upgrade' };
  if (p.upgrades[order.kind]) return { ok: false, reason: 'already researched' };
  const mine = [...game.entities.values()].filter(e => e.owner === playerId && e.type === 'building');
  if (mine.some(b => b.queue.some(j => j.research && j.kind === order.kind))) return { ok: false, reason: 'already researching' };
  if (lab.queue.length) return { ok: false, reason: 'lab busy' };
  if (p.ore < up.cost) return { ok: false, reason: 'insufficient ore' };
  p.ore -= up.cost;
  lab.queue.push({ kind: order.kind, research: true, remaining: up.buildTicks });
  return { ok: true };
};

orderHandlers.build = (game, playerId, order, owned) => {
  const worker = owned.find(e => e.kind === 'worker');
  if (!worker) return { ok: false, reason: 'needs a worker' };
  const def = BUILDINGS[order.kind];
  if (!def) return { ok: false, reason: 'unknown building' };
  const placed = canPlace(game, playerId, order.kind, order.x, order.y);
  if (!placed.ok) return placed;
  const p = game.players[playerId];
  if (p.ore < def.cost) return { ok: false, reason: 'insufficient ore' };
  p.ore -= def.cost;
  const tx = Math.floor(order.x), ty = Math.floor(order.y);
  evict(game, tx, ty, def.size);
  const site = spawn(game, playerId, order.kind, tx + def.size / 2, ty + def.size / 2, { built: false, hp: Math.ceil(def.hp * 0.1) });
  const o = { type: 'construct', targetId: site.id };
  if (order.queue && worker.order && worker.order.type !== 'mine') worker.orderQueue.push(o);
  else {
    const resume = worker.order && worker.order.type === 'mine' ? { type: 'mine', targetId: worker.order.targetId } : null;
    worker.order = o; worker.orderQueue.length = 0; worker.path = null;
    if (resume) worker.orderQueue.push(resume); // go back to mining when the building is up
  }
  return { ok: true, siteId: site.id };
};

function freeSpawnTile(game, b) {
  const { map } = game, r = b.size / 2 + 0.5;
  for (let a = 0; a < 16; a++) {
    const ang = a / 16 * Math.PI * 2 + (game.map.starts[b.owner] && game.map.starts[b.owner].x > game.map.w / 2 ? Math.PI : 0); // the right-hand corners scan mirrored, so all sides are symmetric (seat 1 on the small map, seats 1 and 2 on big ones)
    const x = b.x + Math.cos(ang) * r * 1.2, y = b.y + Math.sin(ang) * r * 1.2;
    const tx = Math.floor(x), ty = Math.floor(y);
    if (!isBlocked(map, tx, ty) && game.occ[ty * map.w + tx] === 0) return { x: tx + 0.5, y: ty + 0.5 };
  }
  return null;
}

orderHandlers.construct = (game, playerId, order, owned) => {
  const site = game.entities.get(order.targetId);
  if (!site || site.type !== 'building' || site.owner !== playerId || site.built || site.hp <= 0) return { ok: false, reason: 'not an unfinished building of yours' };
  const workers = owned.filter(e => e.kind === 'worker');
  if (!workers.length) return { ok: false, reason: 'only workers construct' };
  for (const w of workers) {
    const o = { type: 'construct', targetId: site.id };
    if (order.queue && w.order && w.order.type !== 'mine') w.orderQueue.push(o); else { w.order = o; w.orderQueue.length = 0; }
  }
  return { ok: true };
};

export function productionStep(game) {
  for (const e of game.entities.values()) {
    if (e.type === 'unit' && e.order && e.order.type === 'construct') construct(game, e);
    if (e.type !== 'building' || !e.built || !e.queue.length) continue;
    const job = e.queue[0];
    if (job.remaining > 0) { job.remaining--; continue; }
    if (job.research) {
      e.queue.shift(); game.players[e.owner].upgrades[job.kind] = true;
      game.events.push({ type: 'researched', owner: e.owner, kind: job.kind, x: e.x, y: e.y });
      continue;
    }
    const p = game.players[e.owner];
    if (p.supplyUsed + UNITS[job.kind].supply > p.supplyCap) continue; // wait for supply
    const spot = freeSpawnTile(game, e);
    if (!spot) continue;
    e.queue.shift();
    sendToRally(game, e, spawn(game, e.owner, job.kind, spot.x, spot.y));
  }
}

// A newly finished Command Center behaves like the first: it rallies new workers onto the nearest ore, and the workers who built it mine there.
function welcomeCommandCenter(game, hq, builder) {
  let patch = null, bd = 14;
  for (const p of game.entities.values()) if (p.type === 'patch' && p.ore > 0) { const d = Math.hypot(p.x - hq.x, p.y - hq.y); if (d <= bd) { bd = d; patch = p; } }
  if (!patch) { nextOrder(builder); return; } // no ore nearby: nothing to rally to
  hq.rally = { x: patch.x, y: patch.y, targetId: patch.id };
  for (const w of game.entities.values())
    if (w.owner === hq.owner && w.kind === 'worker' && w.order && ((w.order.type === 'construct' && w.order.targetId === hq.id) || w === builder)) { w.order = { type: 'mine', targetId: patch.id }; w.orderQueue.length = 0; w.path = null; }
}

function construct(game, w) {
  const site = game.entities.get(w.order.targetId);
  if (!site || site.built || site.hp <= 0) { nextOrder(w); return; }
  if (moveToward(game, w, site.x, site.y, site.size / 2 + 0.9) !== 'arrived') return;
  const def = BUILDINGS[site.kind];
  site.progress++;
  site.hp = Math.min(site.maxHp, site.hp + site.maxHp * 0.9 / def.buildTicks); // gain on top of current hp so damage sticks
  if (site.progress >= def.buildTicks) {
    site.built = true; site.hp = site.maxHp;
    game.events.push({ type: 'built', id: site.id, kind: site.kind, owner: site.owner, x: site.x, y: site.y });
    recomputeSupply(game, site.owner);
    if (site.kind === 'hq') welcomeCommandCenter(game, site, w); else nextOrder(w);
  }
}
