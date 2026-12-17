import { TEAM_COLORS } from '../render/looks.js';
import { canSee } from '../sim/vision.js';
// Minimap: terrain prerendered once; units/buildings drawn each refresh; camera footprint outlined.
export function createMinimap(canvas, ctx) {
  const c = canvas.getContext('2d'), S = canvas.width;
  let terrain = null, terrainFor = null, fogTick = -1, fogFor = null;
  const fogCanvas = document.createElement('canvas'); fogCanvas.width = fogCanvas.height = ctx.game.map.w;
  let fogCtx = fogCanvas.getContext('2d'), fogImg = fogCtx.createImageData(ctx.game.map.w, ctx.game.map.h);
  const px = () => S / ctx.game.map.w;

  function buildTerrain() {
    const m = ctx.game.map, t = document.createElement('canvas'); t.width = t.height = S;
    const g = t.getContext('2d'); g.fillStyle = '#1c1830'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#4b4468';
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.blocked[y * m.w + x] && !m.river[y * m.w + x]) g.fillRect(x * px(), y * px(), px() + 0.5, px() + 0.5);
    g.fillStyle = '#8fb0d8'; // mercury
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.river[y * m.w + x]) g.fillRect(x * px(), y * px(), px() + 0.5, px() + 0.5);
    if (m.marsh) { g.fillStyle = '#7a2f7e'; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.marsh[y * m.w + x]) g.fillRect(x * px(), y * px(), px() + 0.5, px() + 0.5); } // marsh
    terrain = t; terrainFor = m;
  }

  function draw() {
    if (terrainFor !== ctx.game.map) buildTerrain();
    c.drawImage(terrain, 0, 0);
    const k = px();
    for (const e of ctx.game.entities.values()) {
      if (!canSee(ctx.game, 0, e)) continue;
      if (e.type === 'patch') { c.fillStyle = '#5ff0c0'; c.fillRect(e.x * k - 1.5, e.y * k - 1.5, 3, 3); continue; }
      c.fillStyle = '#' + (TEAM_COLORS[e.owner] ?? 0xffffff).toString(16).padStart(6, '0');
      const s = e.type === 'building' ? e.size * k : 2.5;
      c.fillRect(e.x * k - s / 2, e.y * k - s / 2, s, s);
    }
    // fog: black where never seen, dim where only explored; rebuilt only when the sim has moved on, not every frame
    if (fogTick !== ctx.game.tick || fogFor !== ctx.game) {
      const p = ctx.game.players[0], W = ctx.game.map.w, H = ctx.game.map.h;
      if (fogCanvas.width !== W) { fogCanvas.width = fogCanvas.height = W; fogCtx = fogCanvas.getContext('2d'); fogImg = fogCtx.createImageData(W, H); } // a new game with a different map size
      const d = fogImg.data;
      for (let i = 0; i < W * H; i++) { d[i * 4] = 6; d[i * 4 + 1] = 5; d[i * 4 + 2] = 14; d[i * 4 + 3] = p.visible[i] ? 0 : p.explored[i] ? 128 : 245; }
      fogCtx.putImageData(fogImg, 0, 0); fogTick = ctx.game.tick; fogFor = ctx.game;
    }
    c.imageSmoothingEnabled = false; c.drawImage(fogCanvas, 0, 0, S, S); c.imageSmoothingEnabled = true;
    // camera footprint
    const r = ctx.renderer, el = ctx.canvas, w = el.clientWidth, h = el.clientHeight;
    const pts = [[0, 0], [w, 0], [w, h], [0, h]].map(([sx, sy]) => r.pickGround(sx, sy));
    if (pts.every(Boolean)) {
      c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.beginPath();
      pts.forEach((p, i) => { const x = Math.max(0, Math.min(S, p.x * k)), y = Math.max(0, Math.min(S, p.y * k)); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      c.closePath(); c.stroke();
    }
  }

  const toWorld = ev => { const b = canvas.getBoundingClientRect(); return { x: (ev.clientX - b.left) / b.width * ctx.game.map.w, y: (ev.clientY - b.top) / b.height * ctx.game.map.h }; };
  let dragging = false;
  canvas.addEventListener('mousedown', ev => { if (ev.button === 0) { dragging = true; const p = toWorld(ev); ctx.onJump(p.x, p.y); } });
  window.addEventListener('mousemove', ev => { if (dragging) { const p = toWorld(ev); ctx.onJump(p.x, p.y); } });
  window.addEventListener('mouseup', () => { dragging = false; });
  canvas.addEventListener('contextmenu', ev => { ev.preventDefault(); const p = toWorld(ev); ctx.onCommand(p.x, p.y, ev.shiftKey); });
  return { draw };
}
