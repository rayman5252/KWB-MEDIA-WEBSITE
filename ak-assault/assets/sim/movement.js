import { TICKS_PER_SEC, UNITS, MARSH_SPEED } from '../data/defs.js';
import { isMarsh } from './map.js';
import { mod } from '../data/factions.js';
import { findPath } from './path.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function nextOrder(e) {
  e.order = e.orderQueue.shift() || null;
  e.path = null;
}

// Moves unit e toward (gx,gy) by one tick. Returns 'moving' | 'arrived'.
// 'arrived' also covers "could not get any closer" (unreachable goal), so callers never loop forever.
export function moveToward(game, e, gx, gy, stopDist = 0.1) {
  const map = game.map;
  gx = clamp(gx, 0.5, map.w - 0.5); gy = clamp(gy, 0.5, map.h - 0.5);
  if (Math.hypot(gx - e.x, gy - e.y) <= stopDist) { e.path = null; return 'arrived'; }
  const key = `${Math.floor(gx)},${Math.floor(gy)}`;
  const occ = (x, y) => game.occ[y * map.w + x] !== 0;
  if (!e.path || e.pathKey !== key) {
    e.path = findPath(map, occ, { x: e.x, y: e.y }, { x: gx, y: gy }, Math.max(0, stopDist - 0.75));
    e.pathKey = key; e.pi = 0;
    const last = e.path[e.path.length - 1];
    if (last && Math.floor(last.x) === Math.floor(gx) && Math.floor(last.y) === Math.floor(gy)) { last.x = gx; last.y = gy; }
  }
  if (e.pi >= e.path.length) { e.path = null; return 'arrived'; }
  const wp = e.path[e.pi];
  if (occ(Math.floor(wp.x), Math.floor(wp.y)) && e.pi < e.path.length - 1) { e.path = null; return 'moving'; } // blocked ahead: repath next tick
  const step = UNITS[e.kind].speed / TICKS_PER_SEC * mod(game.players[e.owner].faction, 'speed') * (isMarsh(map, e.x, e.y) ? MARSH_SPEED : 1); // wading through marsh is slow
  const dx = wp.x - e.x, dy = wp.y - e.y, d = Math.hypot(dx, dy);
  e.heading = Math.atan2(dy, dx);
  if (d <= step) { e.x = wp.x; e.y = wp.y; e.pi++; } else { e.x += dx / d * step; e.y += dy / d * step; }
  return 'moving';
}

function separate(game) {
  const units = [];
  for (const e of game.entities.values()) if (e.type === 'unit') units.push(e);
  const { map } = game;
  const open = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && !map.blocked[Math.floor(y) * map.w + Math.floor(x)] && !game.occ[Math.floor(y) * map.w + Math.floor(x)];
  for (let i = 0; i < units.length; i++) for (let j = i + 1; j < units.length; j++) {
    const a = units[i], b = units[j];
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= 0.5) continue;
    if (d < 1e-6) { dx = ((a.id * 7) % 5) - 2 || 1; dy = ((b.id * 3) % 5) - 2; d = Math.hypot(dx, dy); }
    const push = Math.min(0.06, (0.5 - d) / 2 + 0.01);
    const ux = dx / d * push, uy = dy / d * push;
    if (open(a.x - ux, a.y - uy)) { a.x -= ux; a.y -= uy; }
    if (open(b.x + ux, b.y + uy)) { b.x += ux; b.y += uy; }
  }
}

export function movementStep(game) {
  for (const e of game.entities.values()) {
    if (e.type !== 'unit' || !e.order || e.order.type !== 'move') continue;
    if (moveToward(game, e, e.order.x, e.order.y) === 'arrived') nextOrder(e);
  }
  separate(game);
}
