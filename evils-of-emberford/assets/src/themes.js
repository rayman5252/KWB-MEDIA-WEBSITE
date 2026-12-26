// What each dungeon floor looks like. The patterns are painted on canvases, so they cost no extra load.
import * as THREE from 'three';

// wall/ground: pattern and colours [stone, gap]. glow: colour of anything that shines.
export const THEMES = [
  { name: 'Old cellar', wall: ['bricks', '#8a4f3c', '#3a2a24'], ground: ['flags', '#736a62', '#35302c'], sky: '#07050a', light: '#ffc27a' },
  { name: 'Goblin tunnels', wall: ['timbered', '#8a6d42', '#3b2c1a'], ground: ['dirt', '#6b5434', '#3d2f1d'], sky: '#0b0804', light: '#ffb25a' },
  { name: 'Mossy crypt', wall: ['ashlar', '#77848a', '#2e3538'], ground: ['flags', '#5c6660', '#283028'], sky: '#050a0a', light: '#d6e8ff', moss: '#4f6b32' },
  { name: 'Catacombs', wall: ['skulls', '#a8977a', '#40372a'], ground: ['dirt', '#7a6c56', '#453b2e'], sky: '#0a0806', light: '#ffd9a0' },
  { name: 'Orc stronghold', wall: ['rubble', '#66705a', '#22261e'], ground: ['dirt', '#4c4a38', '#2a291f'], sky: '#060903', light: '#ffae5c', paint: '#8e1f16' },
  { name: 'Deep forge', wall: ['plates', '#5c5552', '#231c19'], ground: ['grate', '#4a423e', '#17100d'], sky: '#0d0502', light: '#ff9148' },
  { name: 'Cursed halls', wall: ['ashlar', '#5a4a7c', '#1f1830'], ground: ['checker', '#4b3d68', '#201830'], sky: '#0a0516', light: '#c9a8ff', glow: '#b45cff' },
  { name: 'Nightmare depths', wall: ['veins', '#27434a', '#0d191c'], ground: ['dirt', '#213a3c', '#0f1f22'], sky: '#02090a', light: '#8ff0e0', glow: '#2fffc8' },
  { name: 'Burning caverns', wall: ['cracks', '#3b2c2a', '#140c0b'], ground: ['cracks', '#2e2422', '#100a09'], sky: '#160401', light: '#ff8a50', glow: '#ff6a10' },
  { name: "Dragon's lair", wall: ['scales', '#6e1c18', '#1c0605'], ground: ['cracks', '#3a1512', '#120403'], sky: '#1a0302', light: '#ffb070', glow: '#ffb21f' },
];

const SIZE = 256;

function canvas(fill) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  g.fillStyle = fill;
  g.fillRect(0, 0, SIZE, SIZE);
  return [c, g];
}

function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const rand = (a, b) => a + Math.random() * (b - a);

// Returns { map, emissiveMap? } for one surface of a theme.
export function surface(theme, part) {
  const [pattern, stone, gap] = theme[part];
  const [c, g] = canvas(gap);
  const [lit, e] = canvas('#000');
  let shines = false;

  const block = (x, y, w, h, round = 3) => {
    g.fillStyle = stone;
    g.globalAlpha = rand(0.65, 1);
    g.beginPath();
    g.roundRect(x + 2, y + 2, w - 4, h - 4, round);
    g.fill();
    g.globalAlpha = 1;
  };
  const rows = (count, across, round) => {
    const h = SIZE / count, w = SIZE / across;
    for (let y = 0; y < count; y++)
      for (let x = -1; x < across; x++) block(x * w + (y % 2) * w / 2, y * h, w, h, round);
  };
  const wander = (ctx, color, width, steps) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    let x = rand(0, SIZE), y = rand(0, SIZE), a = rand(0, 7);
    ctx.moveTo(x, y);
    for (let i = 0; i < steps; i++) {
      a += rand(-0.9, 0.9);
      x += Math.cos(a) * 16;
      y += Math.sin(a) * 16;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  const dot = (ctx, x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  };

  if (pattern === 'bricks') rows(8, 4);
  else if (pattern === 'ashlar') rows(3, 2);
  else if (pattern === 'flags') rows(2, 2, 6);
  else if (pattern === 'rubble') rows(5, 4, 22);
  else if (pattern === 'timbered') {
    rows(6, 5, 18);
    g.fillStyle = '#4a2f18';
    g.fillRect(0, 0, 30, SIZE);
    g.fillRect(0, 0, SIZE, 34);
    for (let i = 0; i < 40; i++) { g.fillStyle = '#2c1b0d'; g.fillRect(rand(2, 26), rand(0, SIZE), 2, rand(20, 60)); g.fillRect(rand(0, SIZE), rand(3, 30), rand(20, 60), 2); }
  } else if (pattern === 'skulls') {
    rows(4, 4, 14);
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 5; x++) {
        const cx = x * 52 + (y % 2) * 26 + 6, cy = 48 + y * 80;
        dot(g, cx, cy, 20, '#d9cba8');
        g.fillStyle = '#d9cba8';
        g.fillRect(cx - 11, cy + 10, 22, 17);
        for (const side of [-8, 8]) dot(g, cx + side, cy + 2, 6, '#150f08');
        g.fillStyle = '#150f08';
        g.fillRect(cx - 2, cy + 10, 4, 6);
        for (let t = -7; t <= 7; t += 5) g.fillRect(cx + t, cy + 20, 2, 7);
      }
  } else if (pattern === 'plates') {
    rows(2, 2, 2);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 4; x++)
        for (const [dx, dy] of [[14, 14], [50, 14], [14, 114], [50, 114]]) dot(g, x * 128 - 64 * (y % 2) + dx, y * 128 + dy, 5, '#a58c7a');
    for (let i = 0; i < 90; i++) dot(g, rand(0, SIZE), rand(0, SIZE), rand(2, 9), 'rgba(150,70,20,0.35)');
  } else if (pattern === 'grate') {
    g.fillStyle = stone;
    for (let x = 0; x < SIZE; x += 32) { g.fillRect(x, 0, 12, SIZE); g.fillRect(0, x, SIZE, 12); }
  } else if (pattern === 'checker') {
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) if ((x + y) % 2) block(x * 64, y * 64, 64, 64, 1);
  } else if (pattern === 'dirt') {
    for (let i = 0; i < 260; i++) { g.globalAlpha = rand(0.3, 0.8); dot(g, rand(0, SIZE), rand(0, SIZE), rand(2, 11), stone); }
    g.globalAlpha = 1;
  } else if (pattern === 'scales') {
    for (let y = -1; y < 9; y++)
      for (let x = -1; x < 7; x++) {
        const cx = x * 43 + (y % 2) * 21, cy = y * 32;
        dot(g, cx, cy, 26, gap);
        dot(g, cx, cy - 2, 23, stone);
        dot(g, cx, cy - 8, 10, 'rgba(255,120,80,0.18)');
      }
  } else if (pattern === 'veins' || pattern === 'cracks') {
    rows(4, 3, 26);
    for (let i = 0; i < 9; i++) wander(g, gap, 7, 12);
  }

  // Details laid over the stone.
  if (theme.moss) for (let i = 0; i < 220; i++) dot(g, rand(0, SIZE), rand(150, SIZE) + rand(-60, 0) * Math.random(), rand(2, 7), theme.moss);
  if (theme.paint && part === 'wall') for (let i = 0; i < 3; i++) wander(g, theme.paint, 9, 4);
  if (theme.glow) {
    if (pattern === 'ashlar') {
      shines = true;
      e.strokeStyle = theme.glow;
      e.lineWidth = 4;
      // Angular runes: an upright with short strokes.
      for (const [x, y] of [[52, 22], [78, 22], [180, 192], [206, 192]]) {
        e.beginPath();
        e.moveTo(x, y);
        e.lineTo(x, y + 42);
        for (let i = 0; i < 2; i++) { const at = y + rand(4, 32); e.moveTo(x, at); e.lineTo(x + rand(8, 15), at + rand(-12, 12)); }
        e.stroke();
      }
    } else if (pattern === 'veins' || pattern === 'cracks') {
      shines = true;
      const count = part === 'wall' ? 6 : 3;
      for (let i = 0; i < count; i++) wander(e, theme.glow, pattern === 'veins' ? 3 : 5, 11);
    } else if (pattern === 'scales') {
      shines = true;
      for (let i = 0; i < 14; i++) dot(e, rand(0, SIZE), rand(0, SIZE), rand(2, 5), theme.glow);
    }
  }
  // Grain.
  for (let i = 0; i < 1800; i++) { g.fillStyle = Math.random() < 0.6 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.12)'; g.fillRect(rand(0, SIZE), rand(0, SIZE), 3, 3); }

  return shines ? { map: texture(c), emissiveMap: texture(lit), emissive: 0xffffff } : { map: texture(c) };
}
