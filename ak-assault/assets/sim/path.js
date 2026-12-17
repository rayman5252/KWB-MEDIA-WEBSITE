import { isBlocked, isMarsh } from './map.js';

const MAX_EXPANSIONS = 4096;
export const pathStats = { expansions: 0 }; // last findPath call (used by tests)
const DIRS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

class Heap {
  constructor() { this.a = []; }
  push(n) { const a = this.a; a.push(n); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0;
      for (;;) { const l = 2*i+1, r = l+1; let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l; if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top; }
  get size() { return this.a.length; }
}

// A* over tiles. from/to are tile coords (floored). Returns tile-centre waypoints excluding the start.
// Unreachable goal: returns the path to the reachable tile closest to the goal. Expansion cap: best-so-far.
// reach (tiles): stop as soon as a tile is within reach of the goal, so goals inside buildings/crystals do not flood the map.
export function findPath(map, occupiedFn, from, to, reach = 0) {
  pathStats.expansions = 0;
  const sx = Math.floor(from.x), sy = Math.floor(from.y);
  const gx = Math.min(map.w - 1, Math.max(0, Math.floor(to.x))), gy = Math.min(map.h - 1, Math.max(0, Math.floor(to.y)));
  if (sx === gx && sy === gy) return [];
  if (reach > 0 && Math.hypot(sx - gx, sy - gy) <= reach) return [];
  const free = (x, y) => !isBlocked(map, x, y) && !occupiedFn(x, y);
  const h = (x, y) => Math.max(0, Math.hypot(x - gx, y - gy) - reach);
  const key = (x, y) => y * map.w + x;
  const nodes = new Map();
  const start = { x: sx, y: sy, g: 0, f: h(sx, sy), parent: null };
  nodes.set(key(sx, sy), start);
  const open = new Heap(); open.push(start);
  const closed = new Set();
  let best = start, bestH = h(sx, sy), expansions = 0, goal = null;
  while (open.size) {
    const n = open.pop();
    const nk = key(n.x, n.y);
    if (closed.has(nk)) continue;
    closed.add(nk);
    if ((n.x === gx && n.y === gy) || (reach > 0 && Math.hypot(n.x - gx, n.y - gy) <= reach)) { goal = n; break; }
    const nh = h(n.x, n.y);
    if (nh < bestH) { best = n; bestH = nh; }
    if (++expansions > MAX_EXPANSIONS) break;
    pathStats.expansions = expansions;
    for (const [dx, dy] of DIRS) {
      const x = n.x + dx, y = n.y + dy;
      if (!free(x, y)) continue;
      if (dx && dy && !(free(n.x + dx, n.y) && free(n.x, n.y + dy))) continue; // no corner cutting
      const k = key(x, y);
      if (closed.has(k)) continue;
      const g = n.g + (dx && dy ? Math.SQRT2 : 1) * (isMarsh(map, x, y) ? 2 : 1); // marsh takes twice as long, so cheap detours win
      const ex = nodes.get(k);
      if (ex && ex.g <= g) continue;
      const nn = { x, y, g, f: g + h(x, y), parent: n };
      nodes.set(k, nn); open.push(nn);
    }
  }
  const end = goal || best;
  const out = [];
  for (let n = end; n && n.parent; n = n.parent) out.push({ x: n.x + 0.5, y: n.y + 0.5 });
  return out.reverse();
}
