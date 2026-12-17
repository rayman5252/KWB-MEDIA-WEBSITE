import { UNITS, BUILDINGS, damageMultiplier } from '../data/defs.js';
import { moveToward, nextOrder } from './movement.js';
import { remove } from './world.js';
import { mod } from '../data/factions.js';

export const AUTO_EXTRA = 2; // idle units notice enemies this far beyond weapon range

// Distance from attacker to the nearest edge of target.
const edgeDist = (a, t) => Math.hypot(t.x - a.x, t.y - a.y) - (t.size ? t.size / 2 : 0);
const isEnemy = (a, t) => t.owner >= 0 && t.owner !== a.owner && (t.type === 'unit' || t.type === 'building') && t.hp > 0;

export function nearestEnemy(game, a, maxDist, minDist = 0) {
  let best = null, bd = maxDist;
  for (const t of game.entities.values()) {
    if (!isEnemy(a, t)) continue;
    const d = edgeDist(a, t);
    if (d <= bd && d >= minDist) { bd = d; best = t; }
  }
  return best;
}

// Damage after armor class and the defender's Armor Plating upgrade.
function hitDamage(game, a, t, def) {
  let d = def.dmg * damageMultiplier(a.kind, t) * (a.type === 'unit' && game.players[a.owner] ? mod(game.players[a.owner].faction, 'dmg') : 1);
  if (t.type === 'unit' && UNITS[t.kind].armor === 'vehicle' && game.players[t.owner].upgrades.armor) d *= 0.85;
  return Math.round(d * 10) / 10;
}

function fire(game, a, t, def) {
  a.cooldown = game.players[a.owner].upgrades.firerate ? Math.ceil(def.cooldown * 0.8) : def.cooldown;
  const dmg = hitDamage(game, a, t, def);
  t.hp = Math.max(0, t.hp - dmg);
  a.heading = Math.atan2(t.y - a.y, t.x - a.x);
  game.events.push({ type: 'shot', from: a.id, to: t.id, kind: a.kind, x: a.x, y: a.y, tx: t.x, ty: t.y });
  game.events.push({ type: 'hit', id: t.id, x: t.x, y: t.y });
  if (def.splash) { // area damage: every enemy near the impact, never friendly
    for (const v of game.entities.values()) {
      if (v === t || !isEnemy(a, v)) continue;
      if (Math.hypot(v.x - t.x, v.y - t.y) - (v.size ? v.size / 2 : 0) > def.splash) continue;
      v.hp = Math.max(0, v.hp - hitDamage(game, a, v, def));
      game.events.push({ type: 'hit', id: v.id, x: v.x, y: v.y });
    }
  }
}

// Engage target t: close in if out of range, shoot when ready. Returns false if it cannot get in range.
export function engage(game, a, t, def) {
  if (def.minRange && edgeDist(a, t) < def.minRange) return false; // too close to shell: drop this order so the unit can use another target
  if (edgeDist(a, t) > def.range) {
    const r = moveToward(game, a, t.x, t.y, def.range + (t.size ? t.size / 2 : 0) - 0.2);
    if (r === 'arrived' && edgeDist(a, t) > def.range + 0.5) return false;
    return true;
  }
  a.path = null;
  if (a.cooldown <= 0) fire(game, a, t, def);
  return true;
}

function updateWinner(game) {
  for (const p of game.players) {
    const had = p.alive;
    p.alive = [...game.entities.values()].some(e => e.owner === p.id && e.type === 'building' && e.hp > 0);
    if (had && !p.alive) {
      game.events.push({ type: 'eliminated', player: p.id });
      if (game.players.length > 2) for (const e of [...game.entities.values()]) if (e.owner === p.id) remove(game, e.id, true); // a fallen army in a free-for-all leaves the map
    }
  }
  const alive = game.players.filter(p => p.alive);
  if (game.winner === null && alive.length === 1) game.winner = alive[0].id;
}

export function combatStep(game) {
  for (const e of [...game.entities.values()]) if ((e.type === 'unit' || e.type === 'building') && e.hp <= 0) remove(game, e.id);
  for (const a of game.entities.values()) {
    if (a.type !== 'unit' && a.type !== 'building') continue;
    if (a.cooldown > 0) a.cooldown--;
    const def = UNITS[a.kind] || BUILDINGS[a.kind];
    if (a.type === 'building') { // turrets: stationary, shoot whatever walks into range
      if (!a.built || !def.dmg) continue;
      const t = nearestEnemy(game, a, def.range);
      if (t && a.cooldown <= 0) fire(game, a, t, def);
      continue;
    }
    if (!def.dmg) { if (a.order && a.order.type === 'attack') nextOrder(a); continue; }
    if (a.hold && !a.order) { // hold position: shoot what is already in range, never move
      const t = nearestEnemy(game, a, def.range, def.minRange || 0);
      if (t) { a.path = null; a.heading = Math.atan2(t.y - a.y, t.x - a.x); if (a.cooldown <= 0) fire(game, a, t, def); }
      continue;
    }
    if (a.order && a.order.type === 'attack') {
      const t = game.entities.get(a.order.targetId);
      if (!t || !isEnemy(a, t) || !engage(game, a, t, def)) nextOrder(a);
    } else if (!a.order) {
      const t = nearestEnemy(game, a, def.range + AUTO_EXTRA, def.minRange || 0);
      if (t) engage(game, a, t, def);
    }
  }
  updateWinner(game);
}
