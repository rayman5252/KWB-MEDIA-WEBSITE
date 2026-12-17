// 64x64 point-symmetric map: tile (x,y) mirrors to (63-x, 63-y).
const W = 64, H = 64;
// Rock rectangles [x, y, w, h] for the first half; mirrored automatically.
const ROCKS = [[20,14,3,6],[24,24,4,3],[10,26,3,5],[30,18,2,2],[40,8,4,3],[16,40,2,4],[44,26,3,3]];
const NEAR_PATCHES = [[13,10],[10,13]];            // mirrored
const MID_PATCHES = [[28,31],[35,32],[31,28],[32,35]]; // already a mirror-closed set
const ORE = 1500;
// Expansion sites (3x3 footprint, top-left tile) with their ore, for the first player's bank; mirrored for the other. A second Command Center may only be built on a site.
const SITES = [
  { tx: 11, ty: 33, ore: [[7, 32], [7, 35], [10, 38]] },
  { tx: 33, ty: 11, ore: [[32, 7], [35, 7], [38, 10]] },
];
// Mercury river: a 5-tile-thick (in x+y terms) diagonal band along x+y = 63, crossable only at two fords. Point-symmetric by construction.
const RIVER_HALF = 2;
const FORDS = [[19, 24], [39, 44]]; // x ranges left open (mirror images of each other)

// Marsh: walkable alien swamp that halves movement. Ellipses [cx, cy, rx, ry] for the first player's half, roughened with noise and mirrored.
const MARSH = [[20, 30, 5.5, 3.8], [30, 20, 3.8, 5.5], [15, 22, 3.5, 3], [22, 15, 3, 3.5]];
const noise = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

export function isMarsh(map, tx, ty) {
  tx = Math.floor(tx); ty = Math.floor(ty);
  if (!map.marsh || tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return false;
  return map.marsh[ty * map.w + tx] === 1;
}

export function isBlocked(map, tx, ty) {
  tx = Math.floor(tx); ty = Math.floor(ty);
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
  return map.blocked[ty * map.w + tx] === 1;
}

// ---- Bigger maps (96 and 128): mirror-symmetric in x AND y, so all four corners are identical. Starts in player order TL, BR, TR, BL.
// A river cross (vertical + horizontal bands) splits the corners; its arms have fords, and the centre is an open plaza with ore.
const BIG_ROCKS = [[20, 14, 3, 6], [24, 24, 4, 3], [10, 26, 3, 5], [30, 18, 2, 2], [40, 8, 4, 3], [16, 40, 2, 4], [8, 18, 2, 2], [26, 34, 3, 2]]; // quadrant rocks, positions scaled by map size
const BIG_MARSH = [[20, 30, 5.5, 3.8], [30, 20, 3.8, 5.5], [15, 22, 3.5, 3], [22, 15, 3, 3.5], [10, 38, 3.5, 3.5], [38, 10, 3.5, 3.5]];
const SITE_ORE_A = [[-4, -1], [-4, 2], [-1, 5]], SITE_ORE_B = [[-1, -4], [2, -4], [5, -1]]; // offsets from a site's top-left tile

function createBigMap(S) {
  const h = S / 2, f = h / 32, c = h - 0.5;
  const blocked = new Uint8Array(S * S), river = new Uint8Array(S * S), marsh = new Uint8Array(S * S);
  const at = (x, y) => y * S + x;
  const four = (x, y) => [[x, y], [S - 1 - x, y], [x, S - 1 - y], [S - 1 - x, S - 1 - y]];
  const starts = [{ x: 8, y: 8 }, { x: S - 9, y: S - 9 }, { x: S - 9, y: 8 }, { x: 8, y: S - 9 }];
  const PLAZA = 7, FORD_AT = Math.round(h * 0.5), FORD_HALF = 2;
  const edgeD = v => Math.min(v, S - 1 - v);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const vert = Math.abs(x - c) <= 2 && Math.abs(y - c) > PLAZA && Math.abs(edgeD(y) - FORD_AT) > FORD_HALF;
    const horz = Math.abs(y - c) <= 2 && Math.abs(x - c) > PLAZA && Math.abs(edgeD(x) - FORD_AT) > FORD_HALF;
    if (vert || horz) { river[at(x, y)] = 1; blocked[at(x, y)] = 1; }
  }
  const patches = [];
  const addOre = (x, y) => { for (const [px, py] of four(x, y)) patches.push({ x: px, y: py, ore: ORE }); };
  for (const [x, y] of NEAR_PATCHES) addOre(x, y);
  addOre(h - 6, h - 3); addOre(h - 3, h - 6); // the plaza
  const sites = [], sa = Math.round(h * 0.58);
  for (const [tx, ty, offs] of [[11, sa, SITE_ORE_A], [sa, 11, SITE_ORE_B]]) {
    for (const [ox, oy] of offs) addOre(tx + ox, ty + oy);
  }
  // a site is a 3x3 footprint, so its mirrored top-left tile is S-3-tx
  for (const [tx, ty] of [[11, sa], [sa, 11]]) for (const [mx, my] of [[tx, ty], [S - 3 - tx, ty], [tx, S - 3 - ty], [S - 3 - tx, S - 3 - ty]]) sites.push({ tx: mx, ty: my });
  const nearStart = (x, y, r) => starts.some(st => Math.hypot(x - st.x, y - st.y) <= r);
  const nearOre = (x, y, r) => patches.some(p => Math.hypot(x - p.x, y - p.y) <= r);
  const nearSite = (x, y, m) => sites.some(s => x >= s.tx - m && x <= s.tx + 2 + m && y >= s.ty - m && y <= s.ty + 2 + m);
  const nearRiver = (x, y, r) => { for (let yy = Math.max(0, y - r); yy <= Math.min(S - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(S - 1, x + r); xx++) if (river[at(xx, yy)]) return true; return false; };
  const rocks = BIG_ROCKS.map(([x, y, w, hh]) => [Math.round(x * f), Math.round(y * f), w, hh]);
  rocks.push([h - 12, h - 12, 3, 3], [h - 14, h - 5, 2, 2], [h - 5, h - 14, 2, 2]); // a few pillars around the plaza
  for (const [rx, ry, rw, rh] of rocks) {
    let ok = rx + rw < h - 4 && ry + rh < h - 4;
    for (let y = ry; y < ry + rh && ok; y++) for (let x = rx; x < rx + rw; x++) if (nearStart(x, y, 10) || nearOre(x, y, 2.5) || nearSite(x, y, 2) || nearRiver(x, y, 2)) { ok = false; break; }
    if (!ok) continue;
    for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) for (const [mx, my] of four(x, y)) blocked[at(mx, my)] = 1;
  }
  const clear = (x, y) => !blocked[at(x, y)] && !nearStart(x, y, 7.5) && !nearOre(x, y, 1.5) && !nearSite(x, y, 1);
  for (const [cx, cy, rx, ry] of BIG_MARSH) for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
    const d = ((x + 0.5 - cx * f) / (rx * f * 0.62)) ** 2 + ((y + 0.5 - cy * f) / (ry * f * 0.62)) ** 2 + (noise(x, y) - 0.5) * 0.55;
    if (d < 1 && four(x, y).every(([mx, my]) => clear(mx, my))) for (const [mx, my] of four(x, y)) marsh[at(mx, my)] = 1;
  }
  return { w: S, h: S, size: S, blocked, river, marsh, patches, starts, sites, fords: [] };
}

export function createMap(size = 64) {
  if (size !== 64) return createBigMap(size);
  const blocked = new Uint8Array(W * H);
  const mark = (x, y) => { blocked[y * W + x] = 1; blocked[(H - 1 - y) * W + (W - 1 - x)] = 1; };
  for (const [rx, ry, rw, rh] of ROCKS) for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) mark(x, y);
  const river = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (Math.abs(x + y - 63) > RIVER_HALF || FORDS.some(([a, b]) => x >= a && x <= b)) continue;
    river[y * W + x] = 1; blocked[y * W + x] = 1;
  }
  const patches = [];
  for (const [x, y] of NEAR_PATCHES) patches.push({ x, y, ore: ORE }, { x: W - 1 - x, y: H - 1 - y, ore: ORE });
  for (const [x, y] of MID_PATCHES) patches.push({ x, y, ore: ORE });
  const sites = [];
  for (const s of SITES) {
    sites.push({ tx: s.tx, ty: s.ty }, { tx: W - 3 - s.tx, ty: H - 3 - s.ty });
    for (const [x, y] of s.ore) patches.push({ x, y, ore: ORE }, { x: W - 1 - x, y: H - 1 - y, ore: ORE });
  }
  const starts = [{ x: 8, y: 8 }, { x: W - 1 - 8, y: H - 1 - 8 }];
  const marsh = new Uint8Array(W * H);
  const clear = (x, y) => !blocked[y * W + x] && starts.every(st => Math.hypot(x - st.x, y - st.y) > 7.5) && patches.every(p => Math.hypot(x - p.x, y - p.y) > 1.5)
    && sites.every(s => x < s.tx - 1 || x > s.tx + 3 || y < s.ty - 1 || y > s.ty + 3);
  for (const [cx, cy, rx, ry] of MARSH) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (noise(x, y) - 0.5) * 0.55; // ragged edge
    if (d < 1 && clear(x, y) && clear(W - 1 - x, H - 1 - y)) { marsh[y * W + x] = 1; marsh[(H - 1 - y) * W + (W - 1 - x)] = 1; }
  }
  const fords = FORDS.map(([a, b]) => ({ x: (a + b + 1) / 2, y: H - (a + b + 1) / 2 })); // crossing centres, on the river line
  return { w: W, h: H, size: 64, blocked, river, marsh, patches, starts, sites, fords };
}
