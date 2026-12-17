import { UNITS, BUILDINGS, UPGRADES } from '../data/defs.js';
import { issue } from '../sim/game.js';
import { canPlace, unitCost } from '../sim/production.js';
import { isBlocked } from '../sim/map.js';
import { canSee } from '../sim/vision.js';

const INTERVAL = 10;
const COMBAT = Object.keys(UNITS).filter(k => UNITS[k].dmg > 0); // units that fight (rigs and workers do not)

// Where to look next: the enemy start until it is explored, then the nearest unexplored open tile.
function scoutSpot(g, from, playerId, enemyId) {
  const { w, h, blocked, starts } = g.map, seen = g.players[playerId].explored;
  const s = starts[enemyId];
  if (!seen[Math.floor(s.y) * w + Math.floor(s.x)]) return { x: s.x + 0.5, y: s.y + 0.5 };
  let best = null, bd = Infinity;
  for (let y = 2; y < h; y += 4) for (let x = 2; x < w; x += 4) {
    const i = y * w + x;
    if (seen[i] || blocked[i]) continue;
    const d = Math.hypot(x - from.x, y - from.y);
    if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; }
  }
  return best;
}

// An AI only ever calls issue(), exactly like a human player.
export function createAI(game, playerId, personality) {
  const legacy = game.map.fords.length > 0; // the small map keeps its river-ford geometry; big maps use straight-line approach geometry
  let enemyId = 1 - playerId; // the army we are currently going after (nearest living enemy)
  const stats = { issued: 0, rejected: 0, scouts: 0, reasons: {} };
  let attacking = false, launched = false, musterSince = 0;
  const raiders = new Map(); // unit id -> route stage (0 staging, 1 ford, 2 far bank, 3 hunting)
  const rallied = new Set();
  const doneSteps = new Set(); // build-order entries that were satisfied at least once (so a lost tech building is rebuilt regardless of supply)

  // Ford geometry (small map). dirOut points away from the river on this player's own bank.
  const dirOut = playerId === 0 ? -1 : 1;
  const staging = i => { // a free tile just behind a ford on our own bank
    const f = game.map.fords[i];
    for (const d of [5, 4.5, 4, 3, 2]) { const x = f.x + dirOut * d, y = f.y + dirOut * d; if (!isBlocked(game.map, x, y)) return { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 }; }
    return { x: f.x + dirOut * 2, y: f.y + dirOut * 2 };
  };
  const farBank = i => { const f = game.map.fords[i]; return { x: f.x - dirOut * 4, y: f.y - dirOut * 4 }; };
  // Approach geometry (big maps): muster point 14 tiles from our start toward the enemy we are after, on open ground.
  const openNear = (x, y) => {
    const m = game.map;
    for (let r = 0; r <= 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const tx = Math.floor(x) + dx, ty = Math.floor(y) + dy;
      if (!isBlocked(m, tx, ty) && !(m.marsh && m.marsh[ty * m.w + tx])) return { x: tx + 0.5, y: ty + 0.5 };
    }
    return { x, y };
  };
  const approach = () => {
    const a = game.map.starts[playerId], b = game.map.starts[enemyId], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return openNear(a.x + (b.x - a.x) / d * 14, a.y + (b.y - a.y) / d * 14);
  };
  let crossed = u => playerId === 0 ? u.x + u.y > 63.5 : u.x + u.y < 63.5;
  const expanded = new Set(); // expansion Command Centers whose first workers have been sent over

  const send = order => {
    const r = issue(game, playerId, order);
    stats.issued++; if (!r.ok) { stats.rejected++; stats.reasons[r.reason] = (stats.reasons[r.reason] || 0) + 1; }
    return r;
  };

  function update(g) {
    if (g.tick % INTERVAL !== 0 || g.winner !== null || !g.players[playerId].alive) return;
    const me = g.players[playerId];
    const mine = [...g.entities.values()].filter(e => e.owner === playerId);
    const units = mine.filter(e => e.type === 'unit'), buildings = mine.filter(e => e.type === 'building');
    const built = k => buildings.filter(b => b.kind === k && b.built);
    const hqList = built('hq'), hq = hqList[0];
    { // go after the nearest army still standing (ties go to the lower seat)
      const st = g.map.starts; let best = -1, bd = Infinity;
      const n = g.players.length;
      for (let k = 1; k < n; k++) { const o = g.players[(playerId - k + n) % n]; if (!o.alive) continue; // ties go to the previous seat, which spreads the pressure instead of piling onto seat 0
        const d = Math.hypot(st[o.id].x - st[playerId].x, st[o.id].y - st[playerId].y); if (d < bd - 1e-9) { bd = d; best = o.id; } }
      if (best >= 0) { if (best !== enemyId) rallied.clear(); enemyId = best; } // a new target moves the muster point, so re-rally production
    }
    const mainF = playerId === 0 ? (personality.mainFord ?? 0) : game.map.fords.length - 1 - (personality.mainFord ?? 0), raidF = game.map.fords.length - 1 - mainF;
    const stg = legacy ? staging(mainF) : approach();
    if (!legacy) { const a0 = game.map.starts[playerId], reach = Math.hypot(stg.x - a0.x, stg.y - a0.y); crossed = u => Math.hypot(u.x - a0.x, u.y - a0.y) > reach + 3; } // "crossed" = gone past the muster point
    const anchor = hq || buildings[0] || units[0]; // without an HQ the economy is dead, but the army still fights
    if (!anchor) return;
    const workers = units.filter(u => u.kind === 'worker');
    const count = k => buildings.filter(b => b.kind === k).length; // built or under construction
    let reserve = 0;

    if (hq) { // ---- economy and tech: needs a Command Center to haul ore to ----

    // 0. Finish construction sites nobody is building (builder died or was reassigned).
    const constructing = new Set(workers.filter(w => w.order && w.order.type === 'construct').map(w => w.order.targetId));
    for (const site of buildings) {
      if (site.built || constructing.has(site.id)) continue;
      const w = workers.filter(u => !(u.order && u.order.type === 'construct'))
        .sort((a, b) => Math.hypot(a.x - site.x, a.y - site.y) - Math.hypot(b.x - site.x, b.y - site.y))[0];
      if (w) { send({ type: 'construct', ids: [w.id], targetId: site.id }); constructing.add(site.id); }
    }

    // 1. Idle workers mine the patch nearest the HQ that still has ore.
    const patches = [...g.entities.values()].filter(e => e.type === 'patch' && e.ore > 0)
      .sort((a, b) => Math.hypot(a.x - hq.x, a.y - hq.y) - Math.hypot(b.x - hq.x, b.y - hq.y));
    const miners = new Map(); for (const w of workers) if (w.order && w.order.type === 'mine') miners.set(w.order.targetId, (miners.get(w.order.targetId) || 0) + 1);
    const hqDist = p => Math.min(...hqList.map(h => Math.hypot(h.x - p.x, h.y - p.y)));
    const bestPatch = (list, from) => list.map(p => ({ p, s: Math.hypot(p.x - from.x, p.y - from.y) + 3 * (miners.get(p.id) || 0) })).sort((a, b) => a.s - b.s)[0]?.p;
    const local = patches.filter(p => hqDist(p) <= 16);
    for (const w of workers) if (!w.order && patches.length) { // spread idle workers over the patches near our Command Centers
      const p = bestPatch(local.length ? local : patches, w); send({ type: 'mine', ids: [w.id], targetId: p.id }); miners.set(p.id, (miners.get(p.id) || 0) + 1);
    }
    for (const h of hqList) if (!h.rally || !g.entities.has(h.rally.targetId)) { // new workers walk straight to ore
      const p = bestPatch(patches.filter(q => Math.hypot(q.x - h.x, q.y - h.y) <= 14), h);
      if (p) send({ type: 'rally', ids: [h.id], x: p.x, y: p.y, targetId: p.id });
    }
    for (const b of buildings) if (b.built && b.kind !== 'hq' && BUILDINGS[b.kind].trains.length && !rallied.has(b.id)) { rallied.add(b.id); send({ type: 'rally', ids: [b.id], x: stg.x, y: stg.y }); } // the army forms up at a ford
    for (const h of hqList.slice(1)) if (!expanded.has(h.id)) { // a new expansion: send its nearest workers over to mine there
      expanded.add(h.id);
      const there = patches.filter(q => Math.hypot(q.x - h.x, q.y - h.y) <= 14);
      workers.filter(w => !(w.order && w.order.type === 'construct')).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)).slice(0, 5).forEach(w => {
        const p = bestPatch(there, h); if (p) { send({ type: 'mine', ids: [w.id], targetId: p.id }); miners.set(p.id, (miners.get(p.id) || 0) + 1); }
      });
    }

    // helper: place a building near the HQ, away from ore patches and with a walkway gap.
    const placeBuilding = kind => {
      const size = BUILDINGS[kind].size;
      let best = null, bs = Infinity;
      const span = []; for (let i = -14; i <= 14; i++) span.push(i);
      const spanX = g.map.starts[playerId].x > g.map.w / 2 ? span.slice().reverse() : span, spanY = g.map.starts[playerId].y > g.map.h / 2 ? span.slice().reverse() : span; // mirrored scan order keeps tie-breaks symmetric between corners
      for (const oy of spanY) for (const ox of spanX) {
        const tx = Math.floor(hq.x) + ox, ty = Math.floor(hq.y) + oy;
        if (!canPlace(g, playerId, kind, tx, ty).ok) continue;
        let margin = true;
        for (let y = ty - 1; y <= ty + size && margin; y++) for (let x = tx - 1; x <= tx + size; x++)
          if (x < 0 || y < 0 || x >= g.map.w || y >= g.map.h || g.map.blocked[y * g.map.w + x] || g.occ[y * g.map.w + x]) { margin = false; break; }
        if (!margin) continue;
        const cx = tx + size / 2, cy = ty + size / 2;
        const d = Math.hypot(cx - hq.x, cy - hq.y);
        if (d < 4.5) continue;
        const nearOre = patches.some(p => Math.hypot(p.x - cx, p.y - cy) < 4) ? 30 : 0;
        const s = d + nearOre;
        if (s < bs) { bs = s; best = { tx, ty }; }
      }
      if (!best) return false;
      const builder = workers.filter(w => !w.order || w.order.type === 'mine').sort((a, b) => a.carrying - b.carrying)[0];
      if (!builder) return false;
      return send({ type: 'build', ids: [builder.id], kind, x: best.tx, y: best.ty }).ok;
    };

    // 2. Supply: build a depot when within 3 of the cap (counting queued units), one at a time.
    const queuedSupply = buildings.reduce((s, b) => s + b.queue.reduce((t, j) => t + (j.research ? 0 : UNITS[j.kind].supply), 0), 0);
    const depotPending = buildings.some(b => b.kind === 'depot' && !b.built);
    if (me.supplyCap < 100 && me.supplyCap - me.supplyUsed - queuedSupply <= 3 && !depotPending) {
      if (me.ore >= BUILDINGS.depot.cost) placeBuilding('depot'); else reserve = BUILDINGS.depot.cost;
    }

    // 3. Build order: the next unmet entry whose supply threshold is reached.
    const needed = {};
    for (const [i, step] of personality.buildOrder.entries()) {
      needed[step.kind] = (needed[step.kind] || 0) + 1;
      if (count(step.kind) >= needed[step.kind]) { doneSteps.add(i); continue; }
      if (!doneSteps.has(i) && me.supplyUsed < step.atSupply) break;
      if (step.afterResearch && !(personality.research || []).every(k => me.upgrades[k])) break; // upgrades come before extra production
      const req = BUILDINGS[step.kind].requires;
      if (req && !built(req).length) break;
      if (me.ore >= BUILDINGS[step.kind].cost) placeBuilding(step.kind); else reserve = Math.max(reserve, BUILDINGS[step.kind].cost);
      break;
    }

    // 3a. Expansion: a second Command Center on a free site on our own bank, once the economy and a Barracks can carry it.
    const wantHQ = 1 + (personality.expansions || 0), cost = BUILDINGS.hq.cost;
    if (buildings.filter(b => b.kind === 'hq').length < wantHQ && built('barracks').length && count('labx') >= 1 && workers.length >= (personality.expandAt?.workers ?? 10)) { // tech comes first: the expansion follows the Advanced Lab
      const st = g.map.starts.slice(0, g.players.length), mine0 = st[playerId];
      const site = g.map.sites.filter(s => st.every((o, i) => i === playerId || Math.hypot(s.tx + 1 - mine0.x, s.ty + 1 - mine0.y) < Math.hypot(s.tx + 1 - o.x, s.ty + 1 - o.y)) && canPlace(g, playerId, 'hq', s.tx, s.ty).ok)
        .sort((a, b) => Math.hypot(a.tx - hq.x, a.ty - hq.y) - Math.hypot(b.tx - hq.x, b.ty - hq.y))[0];
      if (site) {
        if (me.ore >= cost) {
          const builder = workers.filter(w => !(w.order && w.order.type === 'construct')).sort((a, b) => Math.hypot(a.x - site.tx, a.y - site.ty) - Math.hypot(b.x - site.tx, b.y - site.ty))[0];
          if (builder) send({ type: 'build', ids: [builder.id], kind: 'hq', x: site.tx, y: site.ty });
        } else if (me.supplyUsed >= 16) reserve = Math.max(reserve, cost); // save up, but only once a small army exists
      }
    }

    // 3b. Research, in the personality's order, at an idle advanced lab.
    const lab = built('labx').find(l => !l.queue.length);
    if (lab) for (const kind of personality.research || []) {
      if (me.upgrades[kind] || buildings.some(b => b.queue.some(j => j.research && j.kind === kind))) continue;
      if (me.ore - reserve >= UPGRADES[kind].cost) send({ type: 'research', ids: [lab.id], kind });
      break;
    }

    // 4. Workers up to target.
    const queuedWorkers = hqList.reduce((s, h) => s + h.queue.filter(j => j.kind === 'worker').length, 0);
    const trainer = hqList.slice().sort((a, b) => a.queue.length - b.queue.length)[0];
    if (workers.length + queuedWorkers < personality.workerTarget + 6 * (hqList.length - 1) && trainer.queue.length < 2 && (me.ore - reserve >= unitCost(g, playerId, 'worker') || (workers.length + queuedWorkers < 3 && me.ore >= unitCost(g, playerId, 'worker')))) // a skeleton crew is never held back by savings: nothing can be built without workers
      send({ type: 'train', ids: [trainer.id], kind: 'worker' });

    // 5. Army: keep the personality's mix.
    const have = k => units.filter(u => u.kind === k).length + buildings.reduce((s, b) => s + b.queue.filter(j => j.kind === k).length, 0);
    const producible = Object.keys(personality.armyMix).filter(k => built(UNITS[k].builtBy).length && (!UNITS[k].requires || built(UNITS[k].requires).length));
    const ratios = producible.map(k => have(k) / personality.armyMix[k]);
    const minRatio = Math.min(...ratios);
    for (const b of buildings) {
      if (!b.built || b.kind === 'hq' || b.queue.length >= 2) continue;
      const kind = BUILDINGS[b.kind].trains.find(k => producible.includes(k) && have(k) / personality.armyMix[k] <= minRatio + 1);
      if (kind && me.ore - reserve >= unitCost(g, playerId, kind)) send({ type: 'train', ids: [b.id], kind });
    }

    } // ---- end of economy ----

    // 6. Attack waves and defence.
    const army = units.filter(u => COMBAT.includes(u.kind));
    const armySupply = army.reduce((s, u) => s + UNITS[u.kind].supply, 0);
    if (!attacking && armySupply >= personality.attackAt.supply) attacking = true;
    if (attacking && armySupply < personality.retreatBelow) attacking = false;
    const oreLeft = [...g.entities.values()].some(e => e.type === 'patch' && e.ore > 0);
    const stranded = hq && !workers.length && !hqList.some(h => h.queue.some(j => j.kind === 'worker')) && me.ore < UNITS.worker.cost; // no crew, no way to buy one
    const allIn = !hq || !oreLeft || stranded; // nothing left to save or wait for
    if (allIn) attacking = true;
    const near = (a, p, r) => Math.hypot(a.x - p.x, a.y - p.y) <= r;
    if (!attacking) { launched = false; musterSince = 0; raiders.clear(); }
    else if (!launched) { // muster at the main ford first, so the wave arrives together
      if (!musterSince) musterSince = g.tick;
      const ready = army.filter(u => near(u, stg, 9) || crossed(u)).length;
      if (allIn || ready >= army.length * 0.7 || g.tick - musterSince > 1200) {
        launched = true;
        if (army.length >= 6) army.filter(u => u.kind === 'lighttank').slice(0, personality.raiders || 0).forEach(u => raiders.set(u.id, legacy ? 0 : 3)); // fast tanks flank (through the other ford on the small map; straight for the workers on big ones) // fast tanks flank through the other ford
      }
    }
    for (const id of raiders.keys()) if (!g.entities.has(id)) raiders.delete(id);
    const enemies = [...g.entities.values()].filter(e => e.owner >= 0 && e.owner !== playerId && g.players[e.owner].alive && (e.type === 'unit' || e.type === 'building') && canSee(g, playerId, e)); // free-for-all: every other army is a foe
    const nearest = (from, list) => list.reduce((b, e) => (!b || Math.hypot(e.x - from.x, e.y - from.y) < Math.hypot(b.x - from.x, b.y - from.y)) ? e : b, null);
    const guards = [...hqList.map(h => ({ x: h.x, y: h.y, r: 12 })), { x: stg.x, y: stg.y, r: 9 }]; // our bases and the ford we hold
    const intruder = nearest(anchor, enemies.filter(e => e.type === 'unit' && guards.some(gd => near(e, gd, gd.r))));
    if (army.length) {
      const cx = army.reduce((t, u) => t + u.x, 0) / army.length, cy = army.reduce((t, u) => t + u.y, 0) / army.length;
      for (const r of units.filter(u => u.kind === 'repairrig')) if (!r.order && Math.hypot(r.x - cx, r.y - cy) > 4) send({ type: 'move', ids: [r.id], x: cx, y: cy });
    }
    for (const u of army) {
      if (u.order) continue;
      const stage = raiders.get(u.id);
      if (stage !== undefined && stage < 3) { // flank route: staging, the other ford, then the far bank
        const p = [staging(raidF), game.map.fords[raidF], farBank(raidF)][stage];
        raiders.set(u.id, stage + 1); stats.scouts++; send({ type: 'move', ids: [u.id], x: p.x, y: p.y }); continue;
      }
      if (intruder) { send({ type: 'attack', ids: [u.id], targetId: intruder.id }); continue; }
      if (!attacking || !launched) { if (!near(u, stg, 6)) send({ type: 'move', ids: [u.id], x: stg.x, y: stg.y }); continue; } // hold the ford, or muster there
      if (stage === undefined && !crossed(u) && !near(u, stg, 8)) { send({ type: 'move', ids: [u.id], x: stg.x, y: stg.y }); continue; } // reinforcements cross at the ford too
      const soldier = nearest(u, enemies.filter(e => COMBAT.includes(e.kind) && Math.hypot(e.x - u.x, e.y - u.y) < 8));
      const worker = stage !== undefined ? nearest(u, enemies.filter(e => e.kind === 'worker')) : null; // raiders go for the economy
      const target = soldier || worker || nearest(u, enemies.filter(e => e.type === 'building')) || nearest(u, enemies);
      if (target) send({ type: 'attack', ids: [u.id], targetId: target.id });
      else { // nothing known to hit: scout the enemy start first, then the nearest unexplored ground
        const spot = scoutSpot(g, u, playerId, enemyId);
        if (spot) { stats.scouts++; send({ type: 'move', ids: [u.id], x: spot.x, y: spot.y }); }
      }
    }
  }

  return { update, stats, get attacking() { return attacking; }, get target() { return enemyId; } };
}
