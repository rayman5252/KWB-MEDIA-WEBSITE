import { BUILDINGS } from '../data/defs.js';
import { canPlace } from '../sim/production.js';
import { ZOOM_MIN, ZOOM_MAX } from '../render/scene.js';

const PAN_SPEED = 30;      // tiles per second at zoom 1
const EDGE = 12;           // px from canvas edge that scrolls the camera
const DRAG_MIN = 5;        // px before a press becomes a selection box

// Turns mouse/keyboard into issue() orders for player 0. All state that must survive a restart lives in ctx.
export function createInput(ctx) {
  const { canvas, renderer, box } = ctx;
  let selection = new Set(), groups = new Map(), placing = null, drag = null, patrolA = null, patrolMode = false, rallyMode = false, panning = null, lastClick = null;
  const keys = new Set(); let mouse = { x: 0, y: 0, inside: false };

  const alive = id => ctx.game.entities.get(id);
  const rel = ev => { const b = canvas.getBoundingClientRect(); return { x: ev.clientX - b.left, y: ev.clientY - b.top }; };
  const mine = () => [...selection].map(alive).filter(e => e && e.owner === 0);

  function issue(order) { const r = ctx.issue(order); if (!r.ok) ctx.hud.say(r); return r; }
  function setSelection(ids) { selection = new Set(ids); renderer.setSelection(selection); }
  function prune() { for (const id of selection) if (!alive(id)) selection.delete(id); }

  // ---- building placement ----
  const ghostSpot = p => { const size = BUILDINGS[placing.kind].size; return { tx: Math.round(p.x - size / 2), ty: Math.round(p.y - size / 2) }; };
  function updateGhost() {
    if (!placing) return;
    const p = renderer.pickGround(mouse.x, mouse.y); if (!p) return;
    const { tx, ty } = ghostSpot(p);
    renderer.setGhost({ kind: placing.kind, tx, ty, ok: canPlace(ctx.game, 0, placing.kind, tx, ty).ok });
  }
  function startPlacing(kind) { placing = { kind }; updateGhost(); }
  function cancelPlacing() { placing = null; patrolMode = false; patrolA = null; rallyMode = false; renderer.setGhost(null); }

  // ---- rally point: Y (or the Rally button) then click; or just right-click ground with only production buildings selected ----
  const producers = () => mine().filter(e => e.type === 'building' && e.built && BUILDINGS[e.kind].trains.length);
  function startRally() {
    if (!producers().length) return;
    cancelPlacing(); rallyMode = true; ctx.hud.toast('Rally point: click where new units should go (Esc cancels)');
  }
  function setRally(p, targetId) {
    const bs = producers(); if (!bs.length) return false;
    const t = targetId ? alive(targetId) : null;
    const r = issue({ type: 'rally', ids: bs.map(b => b.id), x: p.x, y: p.y, targetId: t && t.type === 'patch' ? t.id : undefined });
    if (r.ok) { renderer.ping(p.x, p.y, 0xffd24a); ctx.hud.toast(t && t.type === 'patch' ? 'Rally set: new workers will mine here' : 'Rally point set'); }
    return true;
  }

  // ---- patrol: P (or the Patrol button), then click point A and point B ----
  function startPatrol() {
    if (!mine().some(e => e.type === 'unit')) return;
    cancelPlacing(); patrolMode = true; patrolA = null; ctx.hud.toast('Patrol: click point A (right-click or Esc cancels)');
  }
  function patrolClick(p) {
    if (!patrolA) { patrolA = { x: p.x, y: p.y }; renderer.ping(p.x, p.y, 0xffd24a); ctx.hud.toast('Patrol: now click point B'); return; }
    const ids = mine().filter(e => e.type === 'unit').map(e => e.id), a = patrolA;
    patrolMode = false; patrolA = null;
    if (ids.length) { const r = issue({ type: 'patrol', ids, ax: a.x, ay: a.y, bx: p.x, by: p.y }); if (r.ok) { renderer.ping(p.x, p.y, 0xffd24a); ctx.hud.toast('Patrolling between A and B (S to stop)'); } }
  }

  // ---- camera: zoom (optionally toward a screen point) and grab-drag ----
  const clampCam = (x, z) => ({ x: Math.max(0, Math.min(ctx.game.map.w, x)), z: Math.max(0, Math.min(ctx.game.map.h, z)) });
  function zoomBy(factor, sx, sy) {
    const c = renderer.getCamera(), nz = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, c.zoom * factor));
    const anchor = sx === undefined ? null : renderer.pickGround(sx, sy);
    renderer.setCamera(c.x, c.z, nz);
    if (anchor) { const q = renderer.pickGround(sx, sy); if (q) { const n = clampCam(c.x + anchor.x - q.x, c.z + anchor.y - q.y); renderer.setCamera(n.x, n.z, nz); } } // keep the point under the cursor fixed
  }
  function panTo(m) { // keeps the ground point grabbed at drag start under the cursor
    const p = renderer.pickGround(m.x, m.y); if (!p || !panning) return;
    const c = renderer.getCamera(), n = clampCam(c.x + panning.x - p.x, c.z + panning.y - p.y);
    renderer.setCamera(n.x, n.z, c.zoom);
  }
  function endPan() { panning = null; canvas.parentElement?.classList.remove('grabbing'); }

  // ---- orders ----
  function contextOrder(p, targetId, queue) {
    const units = mine().filter(e => e.type === 'unit'); if (!units.length) { setRally(p, targetId); return; }
    const t = targetId ? alive(targetId) : null;
    const ids = units.map(u => u.id);
    const attackers = units.filter(u => u.kind !== 'worker');
    if (t && t.owner > 0 && (t.type === 'unit' || t.type === 'building') && attackers.length) { // workers alone just move
      issue({ type: 'attack', ids: attackers.map(u => u.id), targetId: t.id, queue });
      renderer.ping(t.x, t.y, 0xff5a4a); return;
    }
    if (t && t.type === 'patch') {
      const w = units.filter(u => u.kind === 'worker'), rest = units.filter(u => u.kind !== 'worker');
      if (w.length) issue({ type: 'mine', ids: w.map(u => u.id), targetId: t.id, queue });
      if (rest.length) issue({ type: 'move', ids: rest.map(u => u.id), x: t.x, y: t.y, queue });
      renderer.ping(t.x, t.y, 0x5ff0c0); return;
    }
    if (t && t.owner === 0 && t.type === 'building' && !t.built) {
      const w = units.filter(u => u.kind === 'worker');
      if (w.length) { issue({ type: 'construct', ids: w.map(u => u.id), targetId: t.id, queue }); renderer.ping(t.x, t.y); return; }
    }
    issue({ type: 'move', ids, x: p.x, y: p.y, queue });
    renderer.ping(p.x, p.y);
  }
  ctx.commandAt = (x, y, queue) => {
    const u = mine().filter(e => e.type === 'unit'); if (!u.length) return;
    issue({ type: 'move', ids: u.map(e => e.id), x, y, queue }); renderer.ping(x, y);
  };

  // ---- mouse ----
  canvas.addEventListener('contextmenu', ev => ev.preventDefault());
  canvas.addEventListener('mousedown', ev => {
    const m = rel(ev); mouse = { ...mouse, x: m.x, y: m.y, inside: true };
    if (ev.button === 1 || (ev.button === 0 && ev.altKey)) { // grab the map
      ev.preventDefault(); const p = renderer.pickGround(m.x, m.y); if (p) { panning = { x: p.x, y: p.y }; canvas.parentElement?.classList.add('grabbing'); } return;
    }
    if (ev.button === 2) {
      if (placing || patrolMode || rallyMode) { cancelPlacing(); return; }
      const p = renderer.pickGround(m.x, m.y); if (!p) return;
      contextOrder(p, renderer.pickEntity(m.x, m.y), ev.shiftKey); return;
    }
    if (ev.button !== 0) return;
    if (patrolMode) { const p = renderer.pickGround(m.x, m.y); if (p) patrolClick(p); return; }
    if (rallyMode) { const p = renderer.pickGround(m.x, m.y); if (p) { setRally(p, renderer.pickEntity(m.x, m.y)); rallyMode = false; } return; }
    if (placing) {
      const p = renderer.pickGround(m.x, m.y); if (!p) return;
      const { tx, ty } = ghostSpot(p);
      const workers = mine().filter(e => e.kind === 'worker');
      if (!workers.length) { cancelPlacing(); return; }
      // use the worker closest to the site
      workers.sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty));
      const r = issue({ type: 'build', ids: [workers[0].id], kind: placing.kind, x: tx, y: ty, queue: ev.shiftKey });
      if (r.ok && !ev.shiftKey) cancelPlacing(); else updateGhost();
      return;
    }
    drag = { x0: m.x, y0: m.y, x1: m.x, y1: m.y, active: false, shift: ev.shiftKey, box: true }; // a plain left-drag draws a selection box; the map moves with middle-mouse or Alt+drag
  });
  window.addEventListener('mousemove', ev => {
    const m = rel(ev); mouse.x = m.x; mouse.y = m.y;
    mouse.inside = m.x >= 0 && m.y >= 0 && m.x <= canvas.clientWidth && m.y <= canvas.clientHeight && ev.target === canvas;
    if (placing) updateGhost();
    if (panning) { panTo(m); return; }
    if (!drag) return;
    drag.x1 = m.x; drag.y1 = m.y;
    if (!drag.active && Math.hypot(drag.x1 - drag.x0, drag.y1 - drag.y0) > DRAG_MIN) drag.active = true;
    if (drag.active) {
      const b = canvas.getBoundingClientRect();
      Object.assign(box.style, { display: 'block', left: b.left + Math.min(drag.x0, drag.x1) + 'px', top: b.top + Math.min(drag.y0, drag.y1) + 'px', width: Math.abs(drag.x1 - drag.x0) + 'px', height: Math.abs(drag.y1 - drag.y0) + 'px' });
    }
  });
  document.addEventListener('mouseleave', () => { mouse.inside = false; });
  window.addEventListener('mouseup', ev => {
    if (panning && (ev.button === 1 || ev.button === 0)) { endPan(); drag = null; box.style.display = 'none'; return; }
    if (!drag || ev.button !== 0) return;
    box.style.display = 'none';
    const d = drag; drag = null;
    let picked = [];
    if (d.active) { // selection box
      const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1);
      for (const e of ctx.game.entities.values()) {
        if (e.owner !== 0 || e.type !== 'unit') continue;
        const s = renderer.worldToScreen(e.x, e.y);
        if (s.visible && s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1) picked.push(e.id);
      }
    } else {
      const id = renderer.pickEntity(d.x0, d.y0), e = id ? alive(id) : null;
      if (e && e.owner === 0) picked = [id];
      // double-click a unit: select every unit of that kind on screen
      if (e && e.owner === 0 && e.type === 'unit' && lastClick && lastClick.kind === e.kind && ev.timeStamp - lastClick.t < 350) {
        picked = [...ctx.game.entities.values()].filter(u => u.owner === 0 && u.kind === e.kind && renderer.worldToScreen(u.x, u.y).visible
          && renderer.worldToScreen(u.x, u.y).x >= 0 && renderer.worldToScreen(u.x, u.y).x <= canvas.clientWidth && renderer.worldToScreen(u.x, u.y).y >= 0 && renderer.worldToScreen(u.x, u.y).y <= canvas.clientHeight).map(u => u.id);
      }
      lastClick = e && e.owner === 0 ? { kind: e.kind, t: ev.timeStamp } : null;
    }
    if (d.shift) picked = [...new Set([...selection, ...picked])];
    setSelection(picked);
  });
  canvas.addEventListener('wheel', ev => {
    ev.preventDefault();
    const m = rel(ev), dy = Math.max(-120, Math.min(120, ev.deltaY));
    zoomBy(Math.exp(dy * (ev.ctrlKey ? 0.01 : 0.0016)), m.x, m.y); // pinch (ctrl+wheel) is a little faster
  }, { passive: false });

  // ---- keyboard ----
  window.addEventListener('keydown', ev => {
    if (ctx.screen() !== 'playing') return;
    const k = ev.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) { keys.add(k); ev.preventDefault(); return; }
    if (k === 'Escape') { if (placing || patrolMode || rallyMode) cancelPlacing(); else ctx.hud.closeBuildMenu(); return; }
    if (k === '+' || k === '=') { zoomBy(0.85); ev.preventDefault(); return; }
    if (k === '-' || k === '_') { zoomBy(1 / 0.85); ev.preventDefault(); return; }
    if (/^[0-9]$/.test(k) && k !== '0') {
      prune();
      if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); if (selection.size) groups.set(k, [...selection]); else groups.delete(k); return; }
      const g = (groups.get(k) || []).filter(alive);
      if (g.length) { setSelection(g); if (ev.timeStamp - (groups.get('t' + k) || 0) < 350) { const e = alive(g[0]); renderer.setCamera(e.x, e.y + 0, undefined); } groups.set('t' + k, ev.timeStamp); }
      return;
    }
    if (ev.ctrlKey || ev.metaKey || ev.altKey || (ev.shiftKey && ev.code === 'KeyM')) return; // Shift+M is the sound toggle
    const cmd = ctx.hud.commands().find(c => c.key.toLowerCase() === k.toLowerCase());
    if (cmd) { cmd.run(); ev.preventDefault(); }
  });
  window.addEventListener('keyup', ev => keys.delete(ev.key));
  window.addEventListener('blur', () => keys.clear());

  // per-frame camera movement (real time, not sim time)
  function frame(dt) {
    prune();
    renderer.setSelection(selection);
    const c = renderer.getCamera(); let dx = 0, dz = 0;
    if (keys.has('ArrowLeft')) dx -= 1; if (keys.has('ArrowRight')) dx += 1; if (keys.has('ArrowUp')) dz -= 1; if (keys.has('ArrowDown')) dz += 1;
    if (mouse.inside && !drag?.active) {
      if (mouse.x < EDGE) dx -= 1; if (mouse.x > canvas.clientWidth - EDGE) dx += 1;
      if (mouse.y < EDGE) dz -= 1; if (mouse.y > canvas.clientHeight - EDGE) dz += 1;
    }
    if (dx || dz) {
      const n = Math.hypot(dx, dz), m = ctx.game.map;
      renderer.setCamera(Math.max(0, Math.min(m.w, c.x + dx / n * PAN_SPEED * c.zoom * dt)), Math.max(0, Math.min(m.h, c.z + dz / n * PAN_SPEED * c.zoom * dt)), c.zoom);
    }
  }

  return {
    frame, startPlacing, cancelPlacing, startPatrol, startRally, zoomBy, patrolling: () => patrolMode || rallyMode, placing: () => placing, selection: () => selection, setSelection,
    reset() { selection = new Set(); groups = new Map(); cancelPlacing(); drag = null; endPan(); box.style.display = 'none'; renderer.setSelection(selection); },
  };
}
