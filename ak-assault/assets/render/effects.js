import { TEAM_COLORS } from './looks.js';

// Short-lived visuals driven by sim events (shots, hits, deaths, completions) plus click pings.
export function createEffects(T, scene) {
  const live = [];
  const sphere = new T.SphereGeometry(1, 8, 6);
  const ringGeo = new T.RingGeometry(0.8, 1, 24);
  const unitBox = new T.BoxGeometry(1, 1, 1);
  const basic = (c, o = {}) => new T.MeshBasicMaterial({ color: c, transparent: true, ...o });

  const add = (mesh, life, update) => { scene.add(mesh); live.push({ mesh, life, max: life, update }); };

  function shell(e) { // artillery lob: a glowing shell on a parabola, then a big splash flash
    const m = new T.Mesh(sphere, basic(0xffd27a)); m.scale.setScalar(0.14); scene.add(m);
    const dur = 0.55; let t = 0;
    live.push({ mesh: m, life: dur, max: dur, update: (mesh, k) => {
      t = 1 - k; mesh.position.set(e.x + (e.tx - e.x) * t, 0.6 + Math.sin(t * Math.PI) * 3.2, e.y + (e.ty - e.y) * t);
      if (k < 0.04) flash(e.tx, e.ty, 1.5, 0xff9a40, 0.4);
    } });
  }
  function sparkle(x, y) {
    const m = new T.Mesh(sphere, basic(0x59ff8a)); m.scale.setScalar(0.1); m.position.set(x + (Math.random() - 0.5) * 0.6, 0.3, y + (Math.random() - 0.5) * 0.6);
    add(m, 0.6, (mesh, k) => { mesh.position.y += 0.012; mesh.material.opacity = k; });
  }
  function tracer(e) {
    if (e.kind === 'artillery') { shell(e); return; }
    const from = new T.Vector3(e.x, 0.6, e.y), to = new T.Vector3(e.tx, 0.5, e.ty);
    const len = from.distanceTo(to);
    const m = new T.Mesh(unitBox, basic(e.kind === 'lighttank' ? 0xffc060 : 0xaef0ff));
    m.scale.set(len, 0.05, 0.05);
    m.position.copy(from).lerp(to, 0.5);
    m.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
    add(m, 0.09, (mesh, k) => { mesh.material.opacity = k; });
  }
  function flash(x, y, size, color, life) {
    const m = new T.Mesh(sphere, basic(color)); m.position.set(x, 0.5, y); m.scale.setScalar(size);
    add(m, life, (mesh, k) => { mesh.material.opacity = k; mesh.scale.setScalar(size * (1.6 - k * 0.6)); });
  }
  function puffs(x, y, n, size, color) {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(sphere, basic(color)); const a = Math.random() * 6.28, s = 0.5 + Math.random();
      m.position.set(x, 0.4, y); m.scale.setScalar(size * (0.5 + Math.random() * 0.6));
      const vx = Math.cos(a) * s, vz = Math.sin(a) * s, vy = 0.6 + Math.random();
      add(m, 0.7 + Math.random() * 0.4, (mesh, k) => { mesh.position.x += vx * 0.016; mesh.position.z += vz * 0.016; mesh.position.y += vy * 0.016 * k; mesh.material.opacity = k * 0.8; });
    }
  }
  function ping(x, y, color = 0x7dff9a) {
    const m = new T.Mesh(ringGeo, basic(color, { side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, y);
    add(m, 0.5, (mesh, k) => { mesh.scale.setScalar(0.3 + (1 - k) * 0.7); mesh.material.opacity = k; });
  }

  function handle(events) {
    for (const e of events) {
      if (e.type === 'shot') tracer(e);
      else if (e.type === 'heal') sparkle(e.x, e.y);
      else if (e.type === 'hit') flash(e.x, e.y, 0.18, 0xffe9a0, 0.18);
      else if (e.type === 'death') {
        if (e.kind in { hq: 1, depot: 1, barracks: 1, factory: 1 }) { puffs(e.x, e.y, 14, 0.7, 0x555555); flash(e.x, e.y, 1.6, 0xff9a40, 0.5); }
        else { puffs(e.x, e.y, 5, 0.25, 0x666666); flash(e.x, e.y, 0.5, 0xff9a40, 0.3); }
      } else if (e.type === 'built' || e.type === 'researched') ping(e.x ?? 0, e.y ?? 0, e.type === 'researched' ? 0xc07fff : TEAM_COLORS[e.owner]);
    }
  }

  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const f = live[i]; f.life -= dt;
      if (f.life <= 0) { scene.remove(f.mesh); f.mesh.material.dispose?.(); live.splice(i, 1); continue; }
      f.update(f.mesh, f.life / f.max);
    }
  }
  return { handle, update, ping };
}
