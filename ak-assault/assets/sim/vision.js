import { UNITS, BUILDINGS } from '../data/defs.js';

const EVERY = 5; // ticks between vision updates

// Rebuilds each player's `visible` grid from their units and finished buildings, then ORs it into `explored`.
// Sight is a plain circle: terrain does not block it.
export function computeVision(game) {
  const { w, h } = game.map;
  for (const p of game.players) p.visible.fill(0);
  for (const e of game.entities.values()) {
    if (e.owner < 0 || (e.type === 'building' && !e.built)) continue;
    const r = (UNITS[e.kind] || BUILDINGS[e.kind]).sight;
    const vis = game.players[e.owner].visible;
    const cx = Math.floor(e.x), cy = Math.floor(e.y), ri = Math.ceil(r);
    for (let y = Math.max(0, cy - ri); y <= Math.min(h - 1, cy + ri); y++)
      for (let x = Math.max(0, cx - ri); x <= Math.min(w - 1, cx + ri); x++)
        if ((x + 0.5 - e.x) ** 2 + (y + 0.5 - e.y) ** 2 <= r * r) vis[y * w + x] = 1;
  }
  for (const p of game.players) for (let i = 0; i < p.visible.length; i++) if (p.visible[i]) p.explored[i] = 1;
  // remember every enemy building the moment it is in sight, so one that appears later on explored ground stays unknown
  for (const e of game.entities.values()) {
    if (e.type !== 'building') continue;
    const i = Math.floor(e.y) * w + Math.floor(e.x);
    for (const p of game.players) if (p.id !== e.owner && p.visible[i]) p.known.add(e.id);
  }
}

export function visionStep(game) { if (game.tick % EVERY === 0) computeVision(game); }

// Own entities are always seen. Enemy units need a visible tile; an enemy building stays known once it has been seen;
// ore crystals stay known once their tile is explored.
export function canSee(game, playerId, e) {
  if (e.owner === playerId) return true;
  const i = Math.floor(e.y) * game.map.w + Math.floor(e.x);
  const p = game.players[playerId];
  if (e.type === 'unit') return p.visible[i] === 1;
  if (e.type === 'building') return p.known.has(e.id);
  return p.explored[i] === 1;
}

// Whether the viewer may see or hear an effect: enemy activity only where they can see it, and enemy completions never.
export function isEventVisible(game, viewer, ev) {
  const at = (x, y) => x !== undefined && game.players[viewer].visible[Math.floor(y) * game.map.w + Math.floor(x)] === 1;
  switch (ev.type) {
    case 'built': case 'researched': return ev.owner === viewer;
    case 'shot': return at(ev.x, ev.y) || at(ev.tx, ev.ty);
    case 'hit': case 'death': case 'heal': return at(ev.x, ev.y);
    default: return true;
  }
}
