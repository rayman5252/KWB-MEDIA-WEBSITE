// HTML panels and heads-up display.
import * as R from './rules.js';

const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const panel = $('panel');
let toastTimer;

// buttons: any element with data-do="name:arg" calls handlers[name](arg).
let handlers = {};
panel.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (!b || b.disabled) return;
  const [name, ...rest] = b.dataset.do.split(':'), arg = rest.length ? rest.join(':') : undefined;
  handlers[name]?.(arg);
});

export function open(html, on, className = '') {
  handlers = on;
  delete panel.dataset.gear;
  panel.className = className;
  panel.innerHTML = html;
  panel.hidden = false;
  document.activeElement?.blur();
}
export const close = () => { panel.hidden = true; handlers = {}; delete panel.dataset.gear; };
export const isOpen = () => !panel.hidden;

export function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3500);
}

export function prompt(label) {
  const el = $('prompt');
  if (!label) el.hidden = true;
  else { el.textContent = `E · ${label}`; el.hidden = false; }
}

const bar = (value, max, color) => `<div class="bar"><i style="width:${Math.max(0, 100 * value / max)}%;background:${color}"></i></div>`;

export function hud(h, place) {
  $('hud').hidden = false;
  const d = R.derived(h), prev = h.level > 1 ? R.xpNeeded(h.level - 1) : 0;
  $('stats').innerHTML = `<b>${esc(h.name)}</b> · ${R.CLASSES[h.classId].name} ${h.level}<br><span class="dim">${esc(place)}</span>
    <div>HP ${h.hp}/${d.maxHp}</div>${bar(h.hp, d.maxHp, '#c0392b')}
    <div>Mana ${h.mp}/${d.maxMp}</div>${bar(h.mp, d.maxMp, '#3a6fd0')}
    <div>XP</div>${bar(h.xp - prev, R.xpNeeded(h.level) - prev, '#d0a53a')}
    <div>Gold ${h.gold} · Potions ${h.potions.health} healing, ${h.potions.mana} mana${h.potions.town ? `, ${h.potions.town} teleport` : ''}</div>`;
  $('quests').innerHTML = '<b>Quests</b>' + (h.quests.length ? h.quests.map(a => {
    const q = a;
    return q ? `<p>${esc(q.title)}<br><span class="dim">${a.done ? `Done! See ${esc(q.giver)}` : `Floor ${q.floor}`}</span></p>` : '';
  }).join('') : '<p class="dim">None yet. Ask around town.</p>');
}

export function map(floor, seen, heroCell) {
  const canvas = $('map');
  canvas.hidden = !floor;
  if (!floor) return;
  const g = canvas.getContext('2d'), s = canvas.width / floor.w;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const dot = (p, color, size = 1) => { g.fillStyle = color; g.fillRect((p.x + 0.5 - size / 2) * s, (p.y + 0.5 - size / 2) * s, s * size, s * size); };
  for (const key of seen) {
    const [x, y] = key.split(',').map(Number);
    dot({ x, y }, '#8d8474');
  }
  if (seen.has(`${floor.stairsUp.x},${floor.stairsUp.y}`)) dot(floor.stairsUp, '#7fd0ff', 1.6);
  if (floor.stairsDown && seen.has(`${floor.stairsDown.x},${floor.stairsDown.y}`)) dot(floor.stairsDown, '#ff9a5a', 1.6);
  for (const t of [...floor.monsters, ...floor.chests, ...floor.captives])
    if (t.quest && !t.gone) dot(t, '#ffd23a', 2);
  // Hidden things the hero has made out.
  for (const s of [...floor.secrets, floor.vault])
    if (s && s.found && !s.done) dot(s, '#5fd8ff', 1.4);
  dot(heroCell, '#ffffff', 1.6);
}

// Big floating number (or MISS) over whoever was swung at.
export function damage({ x, y }, { dmg, crit }, target) {
  const el = document.createElement('div');
  el.className = `popup ${dmg === null ? 'miss' : target === 'hero' ? 'hurt' : 'hit'}${crit ? ' crit' : ''}`;
  el.textContent = dmg === null ? 'MISS' : `-${dmg}${crit ? ' CRIT!' : ''}`;
  el.style.left = `${Math.min(innerWidth - 90, Math.max(90, x))}px`;
  el.style.top = `${Math.min(innerHeight - 60, Math.max(60, y))}px`;
  el.addEventListener('animationend', () => el.remove());
  document.body.append(el);
}

// Click (or press Enter on) a shop picture to see it large; any click or Escape closes it.
let zoomed = null;
const unzoom = () => { zoomed?.remove(); zoomed = null; };
function zoom(img) {
  unzoom();
  zoomed = document.createElement('div');
  zoomed.id = 'zoom';
  const big = new Image();
  big.src = img.src;
  big.alt = img.alt;
  const caption = document.createElement('p');
  caption.textContent = img.alt;
  zoomed.append(big, caption);
  zoomed.addEventListener('click', unzoom);
  document.body.append(zoomed);
}
addEventListener('click', e => { if (e.target.matches('img.item')) zoom(e.target); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (zoomed) e.preventDefault(); unzoom(); }
  else if (e.key === 'Enter' && e.target.matches?.('img.item')) zoom(e.target);
});

// A short floating word over something in the scene.
export function float({ x, y }, text, kind) {
  const el = document.createElement('div');
  el.className = `popup ${kind}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.addEventListener('animationend', () => el.remove());
  document.body.append(el);
}
