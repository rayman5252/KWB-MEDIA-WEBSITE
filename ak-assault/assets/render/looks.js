// The look layer: every kind of unit/building/patch is drawn through getLook(kind).
// Placeholder = low-poly meshes built here in code. To swap in FAL art later, drop a PNG in assets/art/
// and register it with setImageUrl('lighttank', 'assets/art/lighttank.png'); if the image fails to load
// the placeholder stays. Gameplay never reads anything from this file.
export const TEAM_COLORS = { 0: 0x3aa0ff, 1: 0xff4a3a, '-1': 0x9fe8d0 };

const IMAGE_URLS = {};
const IMAGE_SCALES = {};
// faction (optional) gives one army its own art for a kind; getLook(kind, faction) falls back to the base art when that army has none.
export function setImageUrl(kind, url, scale = 1, faction = '') { const key = faction ? `${faction}/${kind}` : kind; if (url) { IMAGE_URLS[key] = url; IMAGE_SCALES[key] = scale; } else { delete IMAGE_URLS[key]; delete IMAGE_SCALES[key]; } }

const cache = new Map();
function mat(T, color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!cache.has(key)) cache.set(key, new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.65, metalness: 0.35, ...o }));
  return cache.get(key);
}
const HULL = 0x6b7080, DARK = 0x2b2e3a, LIGHT = 0x9aa0b4;
const glow = (T, c) => mat(T, c, { emissive: c, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0 });
const accent = (T, team) => mat(T, team, { emissive: team, emissiveIntensity: 0.4 });

function add(T, g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mesh = new T.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
}
const box = (T, w, h, d) => new T.BoxGeometry(w, h, d);
const cyl = (T, rt, rb, h, seg = 8) => new T.CylinderGeometry(rt, rb, h, seg);

// Units face +X (the renderer rotates them by heading).
function worker(T, team) {
  const g = new T.Group();
  const body = add(T, g, new T.SphereGeometry(0.28, 7, 5), mat(T, HULL), 0, 0.32, 0); body.scale.set(1.2, 0.8, 1);
  add(T, g, new T.SphereGeometry(0.14, 6, 4), accent(T, team), 0.05, 0.5, 0);
  add(T, g, cyl(T, 0.07, 0.1, 0.15, 6), glow(T, 0x7fe8ff), -0.1, 0.12, 0.2);
  add(T, g, cyl(T, 0.07, 0.1, 0.15, 6), glow(T, 0x7fe8ff), -0.1, 0.12, -0.2);
  add(T, g, box(T, 0.28, 0.06, 0.06), mat(T, DARK), 0.3, 0.3, 0.14);
  add(T, g, box(T, 0.28, 0.06, 0.06), mat(T, DARK), 0.3, 0.3, -0.14);
  return g;
}
function rifleman(T, team) {
  const g = new T.Group();
  for (const a of [0, 2.1, 4.2]) add(T, g, cyl(T, 0.02, 0.03, 0.34, 4), mat(T, DARK), Math.cos(a) * 0.14, 0.17, Math.sin(a) * 0.14, 0, 0, Math.cos(a) * 0.3);
  add(T, g, cyl(T, 0.15, 0.19, 0.36, 6), mat(T, HULL), 0, 0.5, 0);
  add(T, g, new T.SphereGeometry(0.13, 6, 4), mat(T, LIGHT), 0, 0.82, 0);
  add(T, g, box(T, 0.1, 0.06, 0.2), glow(T, 0x7fe8ff), 0.1, 0.83, 0);
  add(T, g, box(T, 0.1, 0.1, 0.3), accent(T, team), 0, 0.62, 0.18);
  add(T, g, box(T, 0.1, 0.1, 0.3), accent(T, team), 0, 0.62, -0.18);
  add(T, g, box(T, 0.55, 0.06, 0.07), mat(T, DARK), 0.3, 0.55, 0.06);
  return g;
}
function lighttank(T, team) {
  const g = new T.Group();
  add(T, g, box(T, 1.15, 0.12, 0.2), mat(T, DARK), 0, 0.12, 0.38);
  add(T, g, box(T, 1.15, 0.12, 0.2), mat(T, DARK), 0, 0.12, -0.38);
  add(T, g, box(T, 1.05, 0.26, 0.62), mat(T, HULL), 0, 0.3, 0);
  add(T, g, box(T, 0.4, 0.2, 0.62), mat(T, HULL), 0.62, 0.26, 0, 0, 0, -0.5);
  add(T, g, box(T, 0.9, 0.04, 0.2), accent(T, team), -0.05, 0.45, 0);
  const turret = new T.Group(); turret.name = 'turret'; turret.position.set(-0.05, 0.5, 0); g.add(turret);
  add(T, turret, cyl(T, 0.22, 0.28, 0.18, 7), mat(T, LIGHT), 0, 0, 0);
  add(T, turret, box(T, 0.7, 0.07, 0.07), mat(T, DARK), 0.5, 0.02, 0);
  add(T, turret, new T.SphereGeometry(0.06, 5, 4), glow(T, 0xffb84a), 0.86, 0.02, 0);
  return g;
}
// Buildings are centred on their footprint.
function hq(T, team) {
  const g = new T.Group();
  add(T, g, cyl(T, 1.45, 1.55, 0.35, 6), mat(T, HULL), 0, 0.17, 0);
  add(T, g, cyl(T, 0.9, 1.1, 0.9, 6), mat(T, LIGHT), 0, 0.75, 0);
  add(T, g, new T.SphereGeometry(0.42, 8, 6), glow(T, 0x7fe8ff), 0, 1.45, 0);
  const ring = add(T, g, new T.TorusGeometry(1.0, 0.07, 5, 18), accent(T, team), 0, 1.22, 0, Math.PI / 2);
  for (const [x, z] of [[1.1, 1.1], [-1.1, 1.1], [1.1, -1.1], [-1.1, -1.1]]) {
    add(T, g, cyl(T, 0.03, 0.05, 1.1, 4), mat(T, DARK), x, 0.9, z);
    add(T, g, new T.SphereGeometry(0.07, 4, 3), glow(T, 0xff4a4a), x, 1.5, z);
  }
  return g;
}
function depot(T, team) {
  const g = new T.Group();
  add(T, g, box(T, 1.5, 0.5, 1.5), mat(T, HULL), 0, 0.25, 0);
  add(T, g, box(T, 0.9, 0.5, 0.9), mat(T, LIGHT), 0.2, 0.7, 0.1);
  add(T, g, new T.SphereGeometry(0.4, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), glow(T, 0x7fe8ff), -0.4, 0.5, -0.35);
  add(T, g, box(T, 1.52, 0.08, 0.2), accent(T, team), 0, 0.4, 0.78);
  return g;
}
function barracks(T, team) {
  const g = new T.Group();
  add(T, g, box(T, 2.4, 0.8, 2.0), mat(T, HULL), 0, 0.4, 0);
  add(T, g, box(T, 2.6, 0.18, 1.6), mat(T, LIGHT), 0, 0.9, 0.1, 0.35);
  add(T, g, box(T, 0.7, 0.55, 0.08), mat(T, DARK), 0, 0.3, 1.02);
  add(T, g, box(T, 0.12, 0.9, 0.12), mat(T, DARK), -1.0, 1.3, -0.8);
  add(T, g, box(T, 0.5, 0.35, 0.05), accent(T, team), -0.78, 1.5, -0.8);
  return g;
}
function factory(T, team) {
  const g = new T.Group();
  add(T, g, box(T, 2.7, 0.9, 2.3), mat(T, HULL), 0, 0.45, 0);
  add(T, g, box(T, 2.2, 0.3, 1.9), mat(T, LIGHT), 0, 1.05, 0);
  for (const x of [-0.8, 0.8]) add(T, g, cyl(T, 0.16, 0.2, 1.0, 6), mat(T, DARK), x, 1.5, -0.7);
  add(T, g, box(T, 1.1, 0.7, 0.08), mat(T, DARK), 0, 0.38, 1.16);
  add(T, g, box(T, 2.72, 0.1, 0.15), accent(T, team), 0, 0.85, 1.14);
  add(T, g, box(T, 0.15, 0.6, 1.6), glow(T, 0xffb84a), 1.3, 1.0, 0);
  return g;
}
function patch(T) {
  const g = new T.Group(); g.name = 'crystals';
  const spec = [[0, 0, 0.7, 0], [0.22, 0.12, 0.45, 0.35], [-0.2, 0.1, 0.5, -0.3], [0.05, -0.22, 0.4, 0.2], [-0.12, -0.18, 0.32, -0.4]];
  for (const [x, z, h, t] of spec) add(T, g, new T.ConeGeometry(0.14, h, 5), glow(T, 0x5ff0c0), x, h / 2, z, t, 0, -t);
  return g;
}


function tank(T, team, { s = 1, barrels = 1, skirts = false, wide = false }) {
  const g = new T.Group(); const w = 0.62 * s;
  add(T, g, box(T, 1.15 * s, 0.12 * s, 0.2 * s), mat(T, DARK), 0, 0.12 * s, w * 0.62);
  add(T, g, box(T, 1.15 * s, 0.12 * s, 0.2 * s), mat(T, DARK), 0, 0.12 * s, -w * 0.62);
  add(T, g, box(T, 1.05 * s, 0.26 * s, w), mat(T, HULL), 0, 0.3 * s, 0);
  add(T, g, box(T, 0.4 * s, 0.2 * s, w), mat(T, HULL), 0.62 * s, 0.26 * s, 0, 0, 0, -0.5);
  add(T, g, box(T, 0.9 * s, 0.04, 0.2 * s), accent(T, team), -0.05 * s, 0.45 * s, 0);
  if (skirts) for (const z of [1, -1]) add(T, g, box(T, 1.0 * s, 0.22 * s, 0.05), mat(T, LIGHT), 0, 0.26 * s, z * (w / 2 + 0.2 * s));
  const turret = new T.Group(); turret.name = 'turret'; turret.position.set(-0.05 * s, 0.5 * s, 0); g.add(turret);
  add(T, turret, cyl(T, (wide ? 0.3 : 0.22) * s, (wide ? 0.38 : 0.28) * s, 0.2 * s, 7), mat(T, LIGHT), 0, 0, 0);
  for (let i = 0; i < barrels; i++) {
    const z = barrels === 1 ? 0 : (i === 0 ? -0.1 : 0.1) * s;
    add(T, turret, box(T, 0.75 * s, 0.07 * s * (wide ? 1.5 : 1), 0.07 * s * (wide ? 1.5 : 1)), mat(T, DARK), 0.5 * s, 0.02, z);
    add(T, turret, new T.SphereGeometry(0.06 * s, 5, 4), glow(T, 0xffb84a), 0.88 * s, 0.02, z);
  }
  return g;
}
const mediumtank = (T, team) => tank(T, team, { s: 1.25, barrels: 2 });
const heavytank = (T, team) => tank(T, team, { s: 1.55, barrels: 1, skirts: true, wide: true });
function antitank(T, team) {
  const g = rifleman(T, team);
  add(T, g, cyl(T, 0.09, 0.09, 0.7, 6), mat(T, DARK), 0.15, 0.78, -0.16, 0, 0, Math.PI / 2);
  add(T, g, new T.SphereGeometry(0.1, 5, 4), glow(T, 0xff8a3a), 0.52, 0.78, -0.16);
  return g;
}
function artillery(T, team) {
  const g = new T.Group();
  add(T, g, box(T, 1.2, 0.14, 0.2), mat(T, DARK), 0, 0.1, 0.36);
  add(T, g, box(T, 1.2, 0.14, 0.2), mat(T, DARK), 0, 0.1, -0.36);
  add(T, g, box(T, 1.0, 0.2, 0.6), mat(T, HULL), 0, 0.26, 0);
  add(T, g, box(T, 0.5, 0.04, 0.5), accent(T, team), -0.2, 0.38, 0);
  const turret = new T.Group(); turret.name = 'turret'; turret.position.set(-0.2, 0.42, 0); g.add(turret);
  add(T, turret, cyl(T, 0.2, 0.24, 0.16, 7), mat(T, LIGHT), 0, 0, 0);
  add(T, turret, cyl(T, 0.06, 0.08, 1.5, 6), mat(T, DARK), 0.6, 0.35, 0, 0, 0, -1.05);
  add(T, turret, new T.SphereGeometry(0.07, 5, 4), glow(T, 0xffb84a), 1.2, 0.8, 0);
  return g;
}
function repairrig(T, team) {
  const g = new T.Group();
  add(T, g, box(T, 1.0, 0.12, 0.2), mat(T, DARK), 0, 0.12, 0.36);
  add(T, g, box(T, 1.0, 0.12, 0.2), mat(T, DARK), 0, 0.12, -0.36);
  add(T, g, box(T, 0.95, 0.34, 0.62), mat(T, HULL), 0, 0.33, 0);
  add(T, g, box(T, 0.4, 0.05, 0.14), glow(T, 0x59ff8a), -0.2, 0.53, 0);
  add(T, g, box(T, 0.14, 0.05, 0.4), glow(T, 0x59ff8a), -0.2, 0.53, 0);
  add(T, g, box(T, 0.05, 0.6, 0.05), mat(T, LIGHT), 0.3, 0.8, 0);
  add(T, g, box(T, 0.5, 0.05, 0.05), mat(T, LIGHT), 0.52, 1.08, 0, 0, 0, -0.25);
  add(T, g, new T.SphereGeometry(0.07, 5, 4), accent(T, team), 0.78, 1.0, 0);
  return g;
}
function techlab(T, team) {
  const g = new T.Group();
  add(T, g, cyl(T, 1.2, 1.3, 0.4, 6), mat(T, HULL), 0, 0.2, 0);
  add(T, g, box(T, 1.2, 0.7, 1.2), mat(T, LIGHT), 0, 0.75, 0);
  add(T, g, cyl(T, 0.04, 0.05, 0.8, 5), mat(T, DARK), 0.2, 1.5, 0.1);
  const dish = add(T, g, new T.SphereGeometry(0.55, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2.4), mat(T, LIGHT), 0.2, 1.95, 0.1, Math.PI * 0.8, 0, 0.3);
  add(T, g, new T.SphereGeometry(0.08, 5, 4), glow(T, 0x7fe8ff), 0.2, 1.85, 0.3);
  add(T, g, new T.TorusGeometry(0.95, 0.06, 5, 16), accent(T, team), 0, 0.45, 0, Math.PI / 2);
  return g;
}
function labx(T, team) {
  const g = new T.Group();
  add(T, g, cyl(T, 1.35, 1.45, 0.45, 6), mat(T, HULL), 0, 0.22, 0);
  add(T, g, cyl(T, 0.95, 1.1, 1.0, 6), mat(T, LIGHT), 0, 0.95, 0);
  add(T, g, new T.ConeGeometry(0.4, 1.6, 6), glow(T, 0xc07fff), 0, 2.2, 0);
  add(T, g, new T.TorusGeometry(1.05, 0.07, 5, 18), accent(T, team), 0, 1.35, 0, Math.PI / 2);
  for (const [x, z] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) add(T, g, new T.SphereGeometry(0.09, 4, 3), glow(T, 0xff4a4a), x, 0.55, z);
  return g;
}
function turretBuilding(T, team) {
  const g = new T.Group();
  add(T, g, cyl(T, 0.75, 0.85, 0.3, 8), mat(T, HULL), 0, 0.15, 0);
  add(T, g, cyl(T, 0.1, 0.1, 0.3, 6), accent(T, team), 0.55, 0.38, 0.55);
  const head = new T.Group(); head.name = 'turret'; head.position.set(0, 0.55, 0); g.add(head);
  add(T, head, new T.SphereGeometry(0.4, 8, 5, 0, Math.PI * 2, 0, Math.PI / 1.7), mat(T, LIGHT), 0, 0, 0);
  add(T, head, box(T, 0.8, 0.09, 0.09), mat(T, DARK), 0.55, 0.05, 0);
  add(T, head, new T.SphereGeometry(0.07, 5, 4), glow(T, 0xffb84a), 0.96, 0.05, 0);
  return g;
}

const BUILDERS = { worker, rifleman, lighttank, antitank, mediumtank, artillery, heavytank, repairrig, hq, depot, barracks, factory, techlab, labx, turret: turretBuilding, patch };
const HEIGHTS = { worker: 0.8, rifleman: 1.0, lighttank: 0.9, antitank: 1.1, mediumtank: 1.0, artillery: 1.1, heavytank: 1.2, repairrig: 1.2, hq: 1.8, depot: 1.0, barracks: 1.6, factory: 1.9, techlab: 2.4, labx: 3.0, turret: 1.2, patch: 0.9 };

export function getLook(kind, faction = '') {
  const build = BUILDERS[kind];
  if (!build) throw new Error(`no look for ${kind}`);
  const key = faction && IMAGE_URLS[`${faction}/${kind}`] ? `${faction}/${kind}` : kind;
  return { create: (T, team = TEAM_COLORS['-1']) => build(T, team), imageUrl: IMAGE_URLS[key], imageScale: IMAGE_SCALES[key] ?? 1, height: HEIGHTS[kind] };
}

// Z rotation for a flat sprite (rotated -90 degrees about X) whose art faces up the screen, so its nose points along
// the sim heading (heading 0 = +x, +y = down the screen).
export const spriteRotationZ = heading => -Math.PI / 2 - heading;
