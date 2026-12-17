import { UNITS, BUILDINGS, UPGRADES, TICKS_PER_SEC } from '../data/defs.js';

const NAMES = { worker: 'Worker', rifleman: 'Rifleman', lighttank: 'Light Tank', antitank: 'Anti-Tank', mediumtank: 'Medium Tank', artillery: 'Artillery', heavytank: 'Heavy Tank', repairrig: 'Repair Rig', hq: 'Command Center', depot: 'Supply Depot', barracks: 'Barracks', factory: 'Factory', techlab: 'Tech Lab', labx: 'Advanced Lab', turret: 'Turret', patch: 'Ore Crystals' };
const KEYS = { worker: 'W', rifleman: 'R', antitank: 'N', lighttank: 'T', mediumtank: 'M', heavytank: 'H', artillery: 'C', repairrig: 'E', hq: 'Q', depot: 'D', barracks: 'A', factory: 'F', techlab: 'L', labx: 'X', turret: 'G', armor: 'Z', firerate: 'V' };
const BUILD_MENU = ['hq', 'depot', 'barracks', 'factory', 'techlab', 'labx', 'turret'];
const REASONS = { 'insufficient ore': 'Not enough ore', 'queue full': 'Production queue is full', 'building not ready': 'Still under construction', 'cannot train that here': 'This building cannot make that', 'too close to another Command Center': 'Too close to another Command Center' };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

export function createHUD(els, ctx) {
  let buildMenu = false, toastTimer = 0, cmdSig = '', cmds = [];
  const alive = id => ctx.game.entities.get(id);
  const hasBuilt = kind => [...ctx.game.entities.values()].some(e => e.owner === 0 && e.kind === kind && e.type === 'building' && e.built);

  function toast(text) {
    els.toast.textContent = text; els.toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }
  const say = r => toast(REASONS[r.reason] || cap(r.reason || 'Order refused'));

  function selected() { return [...ctx.selection()].map(alive).filter(e => e && e.owner === 0); }

  function buildCommands() {
    const sel = selected(), p = ctx.game.players[0], ore = p.ore;
    if (ctx.placing() || ctx.patrolling()) return [{ key: 'ESC', label: 'Cancel', enabled: true, run: () => ctx.cancelPlacing() }];
    const out = [];
    const workers = sel.filter(e => e.kind === 'worker');
    if (buildMenu && workers.length) {
      for (const kind of BUILD_MENU) {
        const def = BUILDINGS[kind], req = def.requires && !hasBuilt(def.requires);
        out.push({ key: KEYS[kind], label: NAMES[kind], cost: def.cost, enabled: !req && ore >= def.cost, note: req ? `needs ${NAMES[def.requires]}` : '',
          run: () => { if (req) toast(`Requires ${NAMES[def.requires]}`); else if (ore < def.cost) toast('Not enough ore'); else { buildMenu = false; ctx.startPlacing(kind); } } });
      }
      out.push({ key: 'ESC', label: 'Back', enabled: true, run: () => { buildMenu = false; } });
      return out;
    }
    if (workers.length) out.push({ key: 'B', label: 'Build', enabled: true, run: () => { buildMenu = true; } });
    if (sel.some(e => e.type === 'unit')) out.push({ key: 'S', label: 'Stop', enabled: true, run: () => ctx.issue({ type: 'stop', ids: sel.filter(e => e.type === 'unit').map(e => e.id) }) });
    if (sel.some(e => e.type === 'unit')) out.push({ key: 'H', label: 'Hold', enabled: true, run: () => ctx.issue({ type: 'hold', ids: sel.filter(e => e.type === 'unit').map(e => e.id) }) });
    if (sel.some(e => e.type === 'unit')) out.push({ key: 'P', label: 'Patrol', enabled: true, run: () => ctx.startPatrol() });
    const prod = sel.filter(e => e.type === 'building' && e.built && BUILDINGS[e.kind].trains.length);
    if (prod.length) for (const kind of new Set(prod.flatMap(b => BUILDINGS[b.kind].trains))) {
      const def = UNITS[kind], req = def.requires && !hasBuilt(def.requires);
      out.push({ key: KEYS[kind], label: NAMES[kind], cost: def.cost, enabled: !req && ore >= def.cost, note: req ? `needs ${NAMES[def.requires]}` : '',
        run: () => {
          if (req) { toast(`Requires ${NAMES[def.requires]}`); return; }
          const b = prod.filter(q => BUILDINGS[q.kind].trains.includes(kind)).sort((a, c) => a.queue.length - c.queue.length)[0];
          const r = ctx.issue({ type: 'train', ids: [b.id], kind });
          if (!r.ok) say(r);
          else if (p.supplyUsed + def.supply > p.supplyCap) toast('Supply capped: build a Supply Depot');
        } });
    }
    if (prod.length) out.push({ key: 'Y', label: 'Rally', enabled: true, run: () => ctx.startRally(), note: prod.some(b => b.rally) ? 'set' : '' });
    const labs = sel.filter(e => e.kind === 'labx' && e.built);
    if (labs.length) for (const kind of BUILDINGS.labx.researches) {
      const up = UPGRADES[kind], done = p.upgrades[kind];
      const busy = [...ctx.game.entities.values()].some(e => e.owner === 0 && e.queue && e.queue.some(j => j.research && j.kind === kind));
      out.push({ key: KEYS[kind], label: up.label, cost: up.cost, enabled: !done && !busy && ore >= up.cost && labs.some(l => !l.queue.length), note: done ? 'researched' : busy ? 'researching' : labs.every(l => l.queue.length) ? 'lab busy' : '',
        run: () => { if (done) return; const r = ctx.issue({ type: 'research', ids: [(labs.find(l => !l.queue.length) || labs[0]).id], kind }); if (!r.ok) say(r); } });
    }
    return out;
  }

  function renderCommands() {
    cmds = buildCommands();
    const sig = JSON.stringify(cmds.map(c => [c.key, c.label, c.enabled, c.note]));
    if (sig === cmdSig) return;
    cmdSig = sig;
    els.cmd.innerHTML = cmds.length ? cmds.map((c, i) =>
      `<button class="cmd ${c.enabled ? '' : 'off'}" data-i="${i}"><b>${c.key}</b><span>${c.label}</span>${c.cost !== undefined ? `<i>${c.cost}</i>` : ''}${c.note ? `<em>${c.note}</em>` : ''}</button>`).join('') : '<div class="hint">Select units or a building</div>';
  }
  els.cmd.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b && cmds[+b.dataset.i]) { cmds[+b.dataset.i].run(); renderCommands(); } });

  const bar = (f, c = '') => `<div class="bar ${c}"><div style="width:${Math.max(0, Math.min(1, f)) * 100}%"></div></div>`;
  function renderSelection() {
    const sel = selected();
    if (!sel.length) { els.sel.innerHTML = '<div class="hint">Drag to select · Right-click to command · Wheel or +/− zoom · H holds position · Y sets a rally point<br>Mine ore with workers, build a Depot, Barracks, then Factory</div>'; return; }
    if (sel.length === 1) {
      const e = sel[0];
      let h = `<h3>${NAMES[e.kind]}</h3>${bar(e.hp / e.maxHp, 'hp')}<div class="sub">${Math.ceil(e.hp)} / ${e.maxHp} HP</div>`;
      if (e.kind === 'worker') h += `<div class="sub">Carrying ${e.carrying} ore · ${e.order ? cap(e.order.type) : e.hold ? 'Holding position' : 'Idle'}</div>`;
      else if (e.type === 'unit') h += `<div class="sub">${e.order ? cap(e.order.type) : e.hold ? 'Holding position' : 'Idle'}</div>`;
      if (e.type === 'building' && !e.built) h += `<div class="sub">Under construction ${Math.floor(e.progress / BUILDINGS[e.kind].buildTicks * 100)}%</div>${bar(e.progress / BUILDINGS[e.kind].buildTicks, 'prog')}`;
      if (e.type === 'building' && e.queue && e.queue.length) {
        const j = e.queue[0], total = (j.research ? UPGRADES[j.kind] : UNITS[j.kind]).buildTicks;
        h += `<div class="sub">${j.research ? 'Researching ' + UPGRADES[j.kind].label : 'Training ' + NAMES[j.kind]}${e.queue.length > 1 ? ` (+${e.queue.length - 1} queued)` : ''}${!j.research && j.remaining === 0 ? ' · waiting for supply' : ''}</div>${bar(1 - j.remaining / total, 'prog')}`;
      }
      els.sel.innerHTML = h; return;
    }
    const groups = {}; for (const e of sel) groups[e.kind] = (groups[e.kind] || 0) + 1;
    els.sel.innerHTML = `<h3>${sel.length} selected</h3><div class="chips">${Object.entries(groups).map(([k, n]) => `<span class="chip">${NAMES[k]} ×${n}</span>`).join('')}</div>`;
  }

  function update() {
    const p = ctx.game.players[0];
    els.ore.textContent = Math.floor(p.ore);
    els.supply.textContent = `${p.supplyUsed}/${p.supplyCap}`;
    els.supply.parentElement.classList.toggle('warn', p.supplyUsed >= p.supplyCap);
    const s = Math.floor(ctx.game.tick / TICKS_PER_SEC); els.time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!selected().some(e => e.kind === 'worker')) buildMenu = false;
    renderSelection(); renderCommands();
  }

  return {
    update, toast, say, commands: () => buildCommands(), // fresh each call so hotkeys never see a stale card
    resetMenus() { buildMenu = false; cmdSig = ''; },
    inBuildMenu: () => buildMenu, closeBuildMenu() { buildMenu = false; },
  };
}
