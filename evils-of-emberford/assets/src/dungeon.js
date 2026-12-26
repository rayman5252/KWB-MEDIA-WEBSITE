// Floor generation: rooms joined by corridors. Grid: 0 wall, 1 floor.
import { POOLS } from './rules.js';

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateFloor(floor, rng = Math.random, quests = []) {
  const w = 34, h = 34;
  const grid = Array.from({ length: h }, () => Array(w).fill(0));
  const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const rooms = [];
  for (let tries = 0; tries < 200 && rooms.length < 9; tries++) {
    const rw = int(4, 7), rh = int(4, 7);
    const r = { x: int(1, w - rw - 2), y: int(1, h - rh - 2), w: rw, h: rh };
    if (rooms.some(o => r.x <= o.x + o.w && o.x <= r.x + r.w && r.y <= o.y + o.h && o.y <= r.y + r.h)) continue;
    rooms.push(r);
  }
  for (const r of rooms)
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) grid[y][x] = 1;

  const mid = r => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });
  for (let i = 1; i < rooms.length; i++) {
    const a = mid(rooms[i - 1]), b = mid(rooms[i]);
    for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) grid[a.y][x] = 1;
    for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++) grid[y][b.x] = 1;
  }

  const used = new Set();
  const key = p => `${p.x},${p.y}`;
  const take = p => { used.add(key(p)); return p; };
  const spot = room => {
    for (let i = 0; i < 100; i++) {
      const p = { x: int(room.x, room.x + room.w - 1), y: int(room.y, room.y + room.h - 1) };
      if (!used.has(key(p))) return take(p);
    }
    for (let y = room.y; y < room.y + room.h; y++)
      for (let x = room.x; x < room.x + room.w; x++)
        if (!used.has(`${x},${y}`)) return take({ x, y });
  };

  const first = rooms[0], last = rooms[rooms.length - 1];
  const start = mid(first);
  take(start);
  const stairsUp = take({ x: start.x - 1, y: start.y });
  const stairsDown = floor < 10 ? take(mid(last)) : null;
  const others = rooms.slice(1);
  const anyRoom = () => others[int(0, others.length - 1)];

  const monsters = [], chests = [], captives = [];
  if (floor === 10) monsters.push({ ...take(mid(last)), id: 'dragon' });
  for (const q of quests) {
    if (q.floor !== floor || q.done) continue;
    if (q.kind === 'slay') {
      const dragon = q.target === 'dragon' && monsters.find(m => m.id === 'dragon');
      if (dragon) dragon.quest = q.id;
      else monsters.push({ ...spot(last), id: q.target, quest: q.id });
    } else if (q.kind === 'recover') chests.push({ ...spot(last), quest: q.id });
    else captives.push({ ...spot(last), quest: q.id, name: q.item });
  }
  const pool = POOLS[floor - 1];
  for (const room of others) {
    const n = int(1, floor > 4 ? 2 : 1);
    for (let i = 0; i < n; i++) monsters.push({ ...spot(room), id: pool[int(0, pool.length - 1)] });
  }
  for (let i = 0; i < 3; i++) chests.push(spot(anyRoom()));

  // Traps go anywhere open beyond the entrance room, corridors included, but never in the dragon's hall.
  const inside = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const open = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (grid[y][x] && !used.has(`${x},${y}`) && !inside(first, x, y) && !(floor === 10 && inside(last, x, y))) open.push({ x, y });
  const traps = [];
  for (let i = 0; i < 3 + Math.floor(floor / 2) && open.length; i++)
    traps.push({ ...open.splice(int(0, open.length - 1), 1)[0], kind: ['spikes', 'flame', 'gas'][int(0, 2)] });

  return { floor, w, h, grid, rooms, traps, start, stairsUp, stairsDown, monsters, chests, captives };
}

export function reachable(d, from) {
  const seen = new Set([`${from.x},${from.y}`]), queue = [from];
  while (queue.length) {
    const { x, y } = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (d.grid[ny]?.[nx] === 1 && !seen.has(k)) { seen.add(k); queue.push({ x: nx, y: ny }); }
    }
  }
  return seen;
}
