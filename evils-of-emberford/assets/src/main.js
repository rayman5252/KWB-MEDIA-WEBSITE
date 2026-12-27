// Game flow: title, town, shops, quests, dungeon and combat.
import * as R from './rules.js';
import * as UI from './ui.js';
import { generateFloor } from './dungeon.js';
import { World, TILE } from './world.js';
import { loadModels } from './models.js';
import { speeches } from './mayor.js';
import * as Sound from './audio.js';
import * as Dice from './dice.js';
import { play } from './cutscene.js';
import { notice, canSee } from './aggro.js';

const SAVE = 'the-dungeon-save';
const world = new World(document.getElementById('view'));
let hero, floor = null, seen = new Set(), fight = null;

const store = {
  read() { try { return localStorage.getItem(SAVE); } catch { return null; } },
  write(s) { try { localStorage.setItem(SAVE, s); } catch { UI.toast('Your browser is blocking saves.'); } },
};
const save = () => store.write(R.serialize(hero));
function refresh() {
  UI.hud(hero, floor ? `Dungeon floor ${floor.floor}` : 'The town of Emberford');
  const button = document.getElementById('sneak');
  button.hidden = hero.classId !== 'rogue';
  if (button.hidden || !floor) world.sneaking = false;
  button.disabled = !floor;
  const detect = document.getElementById('detect');
  detect.disabled = !floor || !(hero.classId === 'wizard' ? hero.mp >= R.DETECT_COST : hero.potions.detect > 0);
  detect.textContent = hero.classId === 'wizard' ? `Detect magic (V) · ${R.DETECT_COST} mana` : `Detect magic (V) · ${hero.potions.detect ?? 0} scroll${hero.potions.detect === 1 ? '' : 's'}`;
  button.textContent = !floor ? 'Sneak (Z): dungeon only'
    : `Sneak (Z): ${world.sneaking ? 'on' : 'off'} · ${R.sneakChance(hero, floor.floor)}%`;
}

function toggleSneak() {
  if (!hero || world.frozen || !floor || hero.classId !== 'rogue') return;
  world.sneaking = !world.sneaking;
  refresh();
}

function resume() {
  UI.close();
  world.frozen = false;
  refresh();
}

function pause() {
  world.frozen = true;
  world.keys.clear();
  UI.prompt(null);
}

// ---------- title ----------
function title() {
  pause();
  const saved = R.deserialize(store.read() ?? '');
  Sound.music('town');
  UI.open(`<h1>The Evils of Emberford</h1>
    <p>Beneath the town of Emberford the old halls go down ten floors, and something at the bottom is waking.</p>
    ${saved ? `<div class="actions"><button data-do="load">Continue as ${UI.esc(saved.name)}, level ${saved.level}</button></div><p class="dim">Or start a new hero (this replaces the saved one):</p>` : ''}
    <p><input id="name" maxlength="16" placeholder="Hero's name"></p>
    <p class="choose">Play as <label><input type="radio" name="sex" value="m" checked> a man</label> <label><input type="radio" name="sex" value="f"> a woman</label></p>
    ${Object.entries(R.CLASSES).map(([id, c]) => `<div class="row"><span><b>${c.name}</b><br><span class="dim">HP ${c.hp} · Mana ${c.mp} · ${c.ability.name}: ${c.ability.text}</span></span><button data-do="new:${id}">Choose</button></div>`).join('')}`,
  {
    load: () => { hero = saved; town(); },
    new: id => { hero = R.newHero(id, document.getElementById('name').value.trim(), document.querySelector('input[name=sex]:checked').value); town(); UI.toast('Talk to the townsfolk marked with ! for quests.'); },
  }, 'title');
}

// ---------- town ----------
const PEOPLE = [
  ['npc_innkeeper', 'Joy the Innkeeper', -5.2, -6, Math.PI / 2],
  ['npc_tobin', 'Old Tobin', 3, 1, -Math.PI / 2],
  ['npc_hale', 'Widow Hale', 5, -7, -0.6],
  ['npc_captain', 'Captain Bren', 3.2, -11.5, 0],
];

function town() {
  floor = null;
  R.stockOffers(hero);
  Sound.music('town');
  world.showTown(R.heroModel(hero).slice(5));
  world.place('npc_smith', 1.8, -5.6, 4.6, Math.PI / 2);
  world.thing({ x: -5.6, z: 4.6, label: 'Trade with the blacksmith', type: 'smith' });
  world.place('npc_merchant', 1.8, 5.6, 4.6, -Math.PI / 2);
  world.thing({ x: 5.6, z: 4.6, label: 'Shop at the general store', type: 'store' });
  for (const [model, name, x, z, rot] of PEOPLE) {
    const ready = hero.quests.some(a => a.done && a.giver === name);
    const fresh = R.offerQuests(hero).some(q => q.giver === name);
    world.addPerson(model, name, x, z, rot, 'person', ready ? 'ready' : fresh ? 'new' : null);
  }
  // The mayor is larger than life.
  world.addPerson('npc_mayor', 'Mayor Ray', -3.4, 2.5, 0.5, 'mayor', null, 2.7);
  UI.map(null);
  save();
  resume();
}

const nextSpeech = speeches();

function mayor() {
  pause();
  UI.open(`<h2>Mayor Ray</h2><div class="portrait"><img src="assets/ray-portrait.jpg" alt="Mayor Ray"></div><p>"${UI.esc(nextSpeech(hero.gender))}"</p>
    <div class="actions"><button data-do="more">Tell me more</button><button data-do="bye">Goodbye</button></div>`,
  { more: mayor, bye: resume });
}

const FACES = { 'Old Tobin': 'tobin', 'Widow Hale': 'hale', 'Captain Bren': 'captain' };
const portrait = (src, name) => `<div class="portrait face"><img src="${src}" alt="${name}"></div>`;

// A secret: type LOVE while talking to Joy.
let typed = '';
addEventListener('keydown', e => {
  if (e.repeat || document.querySelector('#panel:not([hidden]) h2')?.textContent !== 'Joy the Innkeeper') return void (typed = '');
  typed = (typed + e.key.toLowerCase()).slice(-4);
  if (typed !== 'love') return;
  typed = '';
  UI.open(`<h2>Joy the Innkeeper</h2>${portrait('assets/joy-portrait.png', 'Joy')}<p>"Love? Sweetheart, what you need is sleep."</p>`, {});
  setTimeout(() => play('cat', 'Not quite what you had in mind.').then(() => talk('Joy the Innkeeper')), 2500);
});

// Rebuild the town signs without moving the hero.
function townAfterTalk() {
  const { x, z } = world.hero.position, yaw = world.yaw;
  town();
  world.hero.position.set(x, 0, z);
  world.yaw = yaw;
}

const JOY = [
  'Come in, love, you look half frozen. There is stew on and a chair by the fire.',
  'Back in one piece! I had a bet with the blacksmith, and you just won it for me.',
  'Boots off the table, hero or not.',
  'Nobody leaves my inn hungry. That is the one law Mayor Ray has not tried to tax.',
  'Whatever is down there, it can wait until you have eaten.',
];

function talk(name) {
  pause();
  const ready = hero.quests.filter(a => a.done && a.giver === name);
  const offers = R.offerQuests(hero).filter(q => q.giver === name);
  const active = hero.quests.filter(a => !a.done && a.giver === name);
  const card = (q, action) => `<div class="row"><span><b>${q.title}</b><br>${q.text}<br><span class="dim">Floor ${q.floor} · ${q.gold} gold, ${q.xp} XP</span></span>${action}</div>`;
  const joy = name === 'Joy the Innkeeper';
  UI.open(`<h2>${name}</h2>
    ${joy ? portrait('assets/joy-portrait.png', 'Joy') : portrait(`assets/portraits/${FACES[name]}.jpg`, name)}
    ${joy ? `<p>"${JOY[Math.floor(Math.random() * JOY.length)]}"</p>` : ''}
    ${ready.map(q => card(q, `<button data-do="turnin:${q.id}">Collect reward</button>`)).join('')}
    ${offers.map(q => card(q, `<button data-do="accept:${q.id}">Accept</button>`)).join('')}
    ${active.map(q => card(q, '<span class="dim">In progress</span>')).join('')}
    ${ready.length + offers.length + active.length ? '' : '<p>"Nothing for you just now. Come back when you have been deeper."</p>'}
    <div class="actions">${joy ? '<button data-do="rest">Rest by the fire (free)</button>' : ''}<button data-do="bye">Goodbye</button></div>`,
  {
    rest: () => restByFire(() => talk(name)), // back to Joy afterwards
    turnin: id => { const level = hero.level, knew = R.knownSpells(hero); if (R.turnIn(hero, id)) { R.stockOffers(hero); Sound.sfx('coins'); if (hero.level > level) Sound.sfx('levelup', 500); save(); refresh(); const learned = R.knownSpells(hero).filter(s => !knew.includes(s)).map(s => R.SPELLS[s].name); UI.toast(learned.length ? `Reward collected! You learn ${learned.join(' and ')}.` : 'Reward collected!'); talk(name); } },
    accept: id => { const q = offers.find(q => q.id === id); if (q && R.acceptQuest(hero, q)) { save(); refresh(); talk(name); } },
    bye: townAfterTalk,
  });
}

const details = id => `<span class="dim">${UI.esc(R.about(hero, id))}</span><br>${UI.esc(R.explain(hero, id))}`;
// Weapons and armor look like what this class actually wears.
function pictureOf(id) {
  const { type, floor: found } = R.ITEMS[id];
  const ownLook = type === 'weapon' || (type === 'armor' && (found || hero.classId !== 'fighter'));
  return ownLook ? `${id}_${hero.classId}` : id;
}

// The treasure has already been equipped; this shows it off.
function treasure(id) {
  pause();
  const name = UI.esc(R.itemName(id, hero.classId));
  Sound.sfx('levelup');
  UI.open(`<h2>You found a treasure!</h2>
    <div class="row loot"><img class="item" tabindex="0" title="Click to enlarge" src="assets/items/${pictureOf(id)}.jpg" alt="${name}">
    <span class="what"><b>${name}</b><br>${details(id)}<br><span class="dim">Now equipped.</span></span></div>
    <div class="actions"><button data-do="ok">Take it</button></div>`, { ok: resume });
}

function myGear() {
  if (!hero || world.frozen) return;
  pause();
  const d = R.derived(hero);
  const row = (id, note, action = '') => {
    const name = UI.esc(R.itemName(id, hero.classId));
    return `<div class="row"><img class="item" tabindex="0" title="Click to enlarge" src="assets/items/${pictureOf(id)}.jpg" alt="${name}">
      <span class="what"><b>${name}</b><br>${note}</span>${action}</div>`;
  };
  const worn = R.gear(hero).map(id => row(id, `${details(id)}${R.ITEMS[id].floor ? '<br><span class="dim">Treasure</span>' : ''}`)).join('');
  const potions = ['health', 'mana'].filter(k => hero.potions[k] > 0).map(k => {
    const [now, max, stat] = k === 'health' ? [hero.hp, d.maxHp, 'health'] : [hero.mp, d.maxMp, 'mana'];
    const full = now >= max; // don't let a potion go to waste
    return row(k, `${details(k)}<br><span class="dim">You have ${hero.potions[k]} · ${stat} ${now}/${max}</span>`,
      `<button data-do="drink:${k}" ${full ? 'disabled' : ''}>${full ? 'Full' : 'Drink'}</button>`);
  }).join('');
  const scrolls = hero.potions.town ?? 0;
  const teleport = scrolls ? row('town', `${details('town')}<br><span class="dim">You have ${scrolls}</span>`,
    `<button data-do="teleport" ${floor ? '' : 'disabled'}>${floor ? 'Drink' : 'In town'}</button>`) : '';
  UI.open(`<h2>My gear</h2>
    <p>Armor class ${d.ac} · Damage bonus ${d.damageBonus} · To hit +${d.attack} · Health ${d.maxHp} · Mana ${d.maxMp}${hero.classId === 'rogue' ? ` · Sneak ${R.sneakChance(hero, floor?.floor ?? 1)}% on floor ${floor?.floor ?? 1}` : ''} · Spot traps ${R.trapChance(hero, floor?.floor ?? 1)}% on floor ${floor?.floor ?? 1}</p>
    ${worn || '<p class="dim">Only your starting kit so far. Buy gear in town or find treasure below.</p>'}${potions}${teleport}
    ${hero.classId !== 'wizard' ? '' : `<h2>Spells</h2><p>Fireball (4 mana): never misses, grows with your level.</p>${Object.values(R.SPELLS).map(s =>
      `<p${hero.level < s.level ? ' class="dim"' : ''}>${s.name} (${s.cost} mana): ${hero.level < s.level ? `learned at level ${s.level}` : s.text}</p>`).join('')}`}
    <div class="actions"><button data-do="bye">Close</button></div>`, { bye: resume, teleport: () => {
    if (!floor || !R.drink(hero, 'town')) return;
    Sound.sfx('potion'); town(); UI.toast('You are back in Emberford.');
  }, drink: kind => {
    if (!R.drink(hero, kind)) return;
    const panel = document.getElementById('panel'), at = panel.scrollTop;
    Sound.sfx('potion'); save(); refresh();
    world.frozen = false; myGear(); // redraw with the new numbers
    panel.scrollTop = at;
  } });
  document.getElementById('panel').dataset.gear = '1';
}

function shop(kind) {
  pause();
  const d = R.derived(hero);
  const rows = Object.entries(R.ITEMS).filter(([, it]) => it.shop === kind && (!it.for || it.for === hero.classId)).map(([id, it]) => {
    const owned = it.type !== 'potion' && (R.ITEMS[hero[it.type]]?.bonus ?? 0) >= it.bonus;
    const locked = !owned && (it.unlock ?? 1) > hero.deepest;
    const what = `${details(id)}${it.type === 'potion' ? `<br><span class="dim">You have ${hero.potions[id] ?? 0}</span>` : ''}`;
    const name = R.itemName(id, hero.classId);
    const picture = pictureOf(id);
    return `<div class="row"><img class="item" tabindex="0" title="Click to enlarge" src="assets/items/${picture}.jpg" alt="${UI.esc(name)}"><span class="what"><b>${UI.esc(name)}</b><br>${what}</span>
      <button data-do="buy:${id}" ${owned || locked || hero.gold < it.price ? 'disabled' : ''}>${owned ? 'Owned' : locked ? `Reach floor ${it.unlock}<br>${it.price} gold` : `${it.price} gold`}</button></div>`;
  }).join('');
  UI.open(`<h2>${kind === 'smith' ? 'The Blacksmith' : 'General Store'}</h2>
    ${portrait(`assets/portraits/${kind === 'smith' ? 'smith' : 'merchant'}.jpg`, kind === 'smith' ? 'The blacksmith' : 'The merchant')}
    <p>Your gold: ${hero.gold} · Armor class ${d.ac} · Damage bonus ${d.damageBonus}${hero.classId === 'wizard' ? ` · Max mana ${d.maxMp}` : ''}</p>${rows}
    <div class="actions"><button data-do="bye">Leave</button></div>`,
  { buy: id => {
    if (!R.buy(hero, id)) return;
    const panel = document.getElementById('panel'), at = panel.scrollTop;
    Sound.sfx('coins'); save(); refresh(); shop(kind);
    panel.scrollTop = at; // stay where the shopper was in the list
  }, bye: resume });
}

// Both ways of resting (the tavern door and Joy) come through here.
function restByFire(after) {
  R.rest(hero); save(); resume();
  pause(); // hold still while the scene plays
  const hush = Sound.fire(6);
  play('inn', 'The fire is warm, and the stew is hot.').then(() => { hush(); resume(); UI.toast('You feel rested.'); after?.(); });
}

function tavern() {
  pause();
  UI.open(`<h2>The Tavern</h2><p>A warm fire and a soft bed. Resting restores all health and mana.</p>
    <div class="actions"><button data-do="rest">Rest (free)</button><button data-do="bye">Leave</button></div>`,
  { rest: () => restByFire(), bye: resume });
}

let inDoorway = false; // so closing the floor list doesn't reopen it at once

function gate() {
  if (hero.deepest === 1) return dungeon(1);
  pause();
  UI.open(`<h2>The Dungeon</h2><p>Which floor do you go to? You can return to any floor you have reached.</p>
    <div class="actions">${Array.from({ length: hero.deepest }, (_, i) => `<button data-do="go:${i + 1}">Floor ${i + 1}</button>`).join('')}
    <button data-do="bye">Not yet</button></div>`,
  { go: n => dungeon(Number(n)), bye: resume });
}

// ---------- dungeon ----------
function dungeon(n) {
  floor = generateFloor(n, Math.random, hero.quests);
  seen = new Set();
  hero.deepest = Math.max(hero.deepest, n);
  world.showDungeon(floor, R.heroModel(hero).slice(5));
  Sound.music(`floor${n}`);
  // Each scene plays once for a hero: the lair on reaching it, the descent on the next trip down.
  const scene = n === 10 ? 'lair' : 'descent', first = !hero.scenes?.[scene];
  if (first) hero.scenes = { ...hero.scenes, [scene]: true };
  const arrive = () => {
    Sound.sfx('stairs');
    if (n === 10) Sound.sfx('roar', 1500);
    resume();
    UI.toast(n === 10 ? 'The air is hot. Something huge is breathing.' : `Floor ${n}`);
  };
  save();
  explore();
  if (!first) return arrive();
  pause();
  if (n === 10) Sound.sfx('roar', 2500);
  else Sound.sfx('stairs', 800);
  play(scene, n === 10 ? 'Vorrak wakes.' : 'Ten floors down, something is waiting.').then(arrive);
}

const inShutVault = (x, y) => {
  const v = floor.vault;
  return v && !v.open && Math.abs(x - v.chest.x + v.dx) <= 1 && Math.abs(y - v.chest.y + v.dy) <= 1;
};

let lastCell = '';
function explore() {
  const cell = { x: Math.round(world.hero.position.x / TILE), y: Math.round(world.hero.position.z / TILE) };
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++)
      if (dx * dx + dy * dy <= 18 && floor.grid[cell.y + dy]?.[cell.x + dx] && !inShutVault(cell.x + dx, cell.y + dy)) seen.add(`${cell.x + dx},${cell.y + dy}`);
  UI.map(floor, seen, cell);
  lastCell = `${cell.x},${cell.y}`;
}

// Shows what was in the chest, with its picture.
function loot(picture, name, note) {
  pause();
  UI.open(`<h2>Inside the chest</h2>
    <div class="row loot"><img class="item" tabindex="0" title="Click to enlarge" src="assets/items/${picture}.jpg" alt="${UI.esc(name)}">
    <span class="what"><b>${UI.esc(name)}</b><br>${note}</span></div>
    <div class="actions"><button data-do="ok">Take it</button></div>`, { ok: resume });
}

function openChest(t) {
  const c = t.data;
  if (c.vault) { world.remove(t); return treasureTrove('The vault chest', 20 + floor.floor * 10); }
  Sound.sfx('chest');
  const relic = c.quest ? null : R.findRelic(hero, floor.floor, 'chest');
  let found = null; // picture, name, note
  if (c.quest) {
    const q = hero.quests.find(q => q.id === c.quest);
    if (R.completeObjective(hero, floor.floor, c.quest))
      found = [R.questPicture(q.item), q.item[0].toUpperCase() + q.item.slice(1), `Take it back to ${UI.esc(q.giver)}.`];
  } else if (!relic && Math.random() < 0.3) {
    const kind = Math.random() < 0.6 ? 'health' : 'mana';
    hero.potions[kind]++;
    found = [kind, R.itemName(kind, hero.classId), details(kind)];
  } else if (!relic) {
    const gold = R.roll(15) + floor.floor * R.roll(10);
    hero.gold += gold;
    Sound.sfx('coins', 700);
    found = ['gold', `${gold} gold`, 'A sack of coins for the shops in town.'];
  }
  c.gone = true;
  world.remove(t);
  save(); refresh(); explore();
  if (relic) treasure(relic);
  else if (found) loot(...found);
}

// A hidden compartment, or the chest in a vault.
function treasureTrove(title, bonus = 0) {
  const got = R.openSecret(hero, floor.floor);
  if (bonus) hero.gold += bonus;
  Sound.sfx('chest');
  save(); refresh(); explore();
  if (got.relic) return treasure(got.relic);
  pause();
  const [picture, name, note] = got.item ? [got.item, R.itemName(got.item, hero.classId), details(got.item)]
    : ['gold', `${got.gold + bonus} gold`, 'Somebody hid this a long time ago.'];
  if (!got.item) Sound.sfx('coins', 700);
  UI.open(`<h2>${title}</h2>
    <div class="row loot"><img class="item" tabindex="0" title="Click to enlarge" src="assets/items/${picture}.jpg" alt="${UI.esc(name)}">
    <span class="what"><b>${UI.esc(name)}</b><br>${note}${got.item && bonus ? `<br>And ${bonus} gold.` : ''}</span></div>
    <div class="actions"><button data-do="ok">Take it</button></div>`, { ok: resume });
}

function openSecret(t) {
  if (t.data.door) {
    world.secrets.openVault(t);
    Sound.sfx('trap');
    refresh(); explore();
    return UI.toast('Stone grinds on stone. A hidden vault!');
  }
  world.secrets.empty(t);
  treasureTrove('A hidden compartment!');
}

function detectMagic() {
  if (!hero || world.frozen || !floor) return;
  if (!R.detectMagic(hero)) return UI.toast(hero.classId === 'wizard' ? 'Not enough mana.' : 'You have no scrolls of Detect Magic. The General Store sells them.');
  const found = world.secrets.detect();
  let traps = 0;
  for (const trap of floor.traps)
    if (!trap.sprung && !trap.found && Math.hypot(trap.x * TILE - world.hero.position.x, trap.y * TILE - world.hero.position.z) < 4.5 * TILE) {
      trap.found = true;
      world.showTrap(trap);
      traps++;
    }
  Sound.sfx('spot');
  save(); refresh(); explore();
  UI.toast(found || traps ? [found && 'Something hidden glows blue.', traps && 'Traps show themselves.'].filter(Boolean).join(' ') : 'Nothing magical stirs nearby.');
}

function rescue(t) {
  if (R.completeObjective(hero, floor.floor, t.data.quest)) UI.toast(`${t.data.name} hugs you and scampers home.`);
  t.data.gone = true;
  world.remove(t);
  save(); refresh(); explore();
}

const TRAPS = { spikes: 'Iron spikes stab up from the floor!', flame: 'A jet of flame roars up beneath you!', gas: 'Poison gas hisses out around you!' };

function spring(trap) {
  trap.sprung = true;
  world.springTrap(trap);
  Sound.sfx('trap');
  Sound.sfx('hurt', 250);
  const dmg = R.springTrap(hero, floor.floor);
  UI.damage(world.screenPoint(world.hero), { dmg }, 'hero');
  refresh();
  if (hero.hp > 0) { save(); return UI.toast(`${TRAPS[trap.kind]} -${dmg} health.`); }
  pause();
  const lost = R.defeat(hero);
  save();
  UI.open(`<h2>You fell</h2><p>${TRAPS[trap.kind]} Townsfolk drag you out of the dark. You wake in the tavern, ${lost} gold lighter.</p>
    <div class="actions"><button data-do="ok">Get up</button></div>`, { ok: town });
}

// ---------- combat ----------
function startFight(t) {
  pause();
  t.moving = false;
  const m = t.data;
  fight = { ...R.startFight(hero, R.makeMonster(m.id, floor.floor, Boolean(m.quest))), thing: t, log: [], busy: false };
  fight.log.push(`${m.id === 'dragon' ? '' : /^[AEIOU]/.test(fight.monster.name) ? 'An ' : 'A '}${fight.monster.name} attacks!`);
  world.fighting = true;
  world.face(t);
  fightPanel();
}

const SPELL_KEYS = ['7', '8', '9', '0'];

function fightPanel() {
  const m = fight.monster, c = R.CLASSES[hero.classId], off = fight.busy || fight.over;
  const hp = fight.shownHp ?? m.hp; // held back while the die is still rolling
  const button = (act, label, can = true) => `<button data-do="act:${act}" ${off || !can ? 'disabled' : ''}>${label}</button>`;
  UI.open(`<h2>${m.name}</h2>
    <div class="bar"><i style="width:${100 * hp / m.maxHp}%;background:#c0392b"></i></div>
    <p class="dim">HP ${hp}/${m.maxHp} · Armor class ${m.ac}</p>
    <div id="log">${fight.log.map(UI.esc).join('<br>')}</div>
    <div class="actions">
      ${button('attack', '1 · Attack')}
      ${button('ability', `2 · ${c.ability.name} (${c.ability.cost} mana)`, hero.mp >= c.ability.cost)}
      ${button('potion', `3 · Heal (${hero.potions.health})`, hero.potions.health > 0)}
      ${button('mana', `4 · Mana (${hero.potions.mana})`, hero.potions.mana > 0)}
      ${button('flee', '5 · Flee', m.id !== 'dragon')}
      ${hero.potions.town ? button('teleport', `6 · Teleport (${hero.potions.town})`, m.id !== 'dragon') : ''}
    </div>
    ${R.knownSpells(hero).length ? `<div class="actions">${R.knownSpells(hero).map((id, i) =>
      button(`spell:${id}`, `${SPELL_KEYS[i]} · ${R.SPELLS[id].name} (${R.SPELLS[id].cost})`, hero.mp >= R.SPELLS[id].cost)).join('')}</div>` : ''}
    <div class="actions"><button data-do="dice">Dice: ${Dice.isOn() ? 'on' : 'off'}</button></div>`,
  { act: turn, dice: () => { Dice.toggle(); fightPanel(); } }, 'fight');
  const log = document.getElementById('log');
  log.scrollTop = log.scrollHeight;
}

function turn(action) {
  if (!fight || fight.busy || fight.over) return;
  const hpBefore = fight.monster.hp;
  const lines = R.act(fight, action);
  const events = fight.events ?? [];
  // With dice on, each attack waits for its d20, and nothing gives the result away early.
  const rolled = target => Dice.isOn() ? events.find(e => e.target === target && e.roll) : undefined;
  const mine = rolled('monster'), theirs = rolled('hero');
  const first = mine ? Dice.ROLL_TIME : 0, second = theirs ? Dice.ROLL_TIME : 0;
  const answer = theirs ? lines.findIndex(l => l.includes(' rolls ')) : -1; // where the monster's part of the log starts
  const heroLines = answer < 0 ? lines : lines.slice(0, answer), theirLines = answer < 0 ? [] : lines.slice(answer);
  const current = fight;
  const later = (ms, fn) => ms ? setTimeout(fn, ms) : fn();
  const report = (more) => { current.log.push(...more); if (fight === current) fightPanel(); };
  if (mine) { current.shownHp = hpBefore; Dice.roll('hero', 'You roll', mine); }
  else current.log.push(...heroLines);
  const foe = fight.thing.object;
  if ((action === 'potion' || action === 'mana' || action === 'teleport') && lines.some(l => l.startsWith('You drink'))) Sound.sfx('potion');
  const spell = hero.classId === 'wizard' && events.find(e => e.target === 'monster') && (action === 'ability' ? 'fireball' : action.startsWith('spell:') && action.slice(6));
  if (spell) {
    Sound.sfx(spell, 300);
    setTimeout(() => world.cast(spell, world.hero, foe), 300); // arrives as the number pops up
  } else if (events.some(e => e.target === 'monster')) Sound.sfx('swing', first + 350);
  let wait = 0; // extra time for the hero's attack move before the monster answers
  const popup = (target, after) => {
    const hit = events.find(e => e.target === target);
    if (hit) setTimeout(() => {
      if (target === 'monster' && hit.dmg !== null) { if (!spell) world.splat(foe, hit.crit); fight?.thing.boss?.hurt(hit.crit || Boolean(spell)); }
      if (hit.dmg !== null && !(spell && target === 'monster')) Sound.sfx(target === 'hero' ? 'hurt' : hit.crit ? 'crit' : 'hit');
      if (hit.dmg !== null) world.impact(target === 'hero' ? 0.16 : 0.09, hit.crit);
      UI.damage(world.screenPoint(target === 'hero' ? world.hero : foe), hit, target);
    }, after);
  };
  const swings = (action === 'attack' || action === 'ability' || action.startsWith('spell:')) && events.some(e => e.target === 'monster');
  if (swings && world.hero.userData.walk?.strike) wait = 700;
  later(first, () => {
    if (mine) { current.shownHp = null; report(heroLines); }
    if (!swings) return;
    // Blades step in to reach; the wizard casts from where he stands.
    if (world.strike(1.2)) { if (hero.classId !== 'wizard') world.lunge(world.hero, foe, 1.2); }
    else world.lunge(world.hero, foe);
  });
  popup('monster', first + (wait ? 600 : 180)); // as the swing lands
  // The monster's die follows once the hero's blow has been seen.
  const reply = first + (theirs && swings ? wait + 300 : 0);
  if (theirs) setTimeout(() => Dice.roll('monster', current.monster.name, theirs), reply);
  const struck = theirs ? reply + second : first + wait; // when the monster moves
  popup('hero', struck + (current.thing.boss ? 900 : 560)); // as the monster's attack lands
  const after = fight.thing.boss ? 700 : 0;
  fight.busy = true;
  setTimeout(() => {
    if (theirs) report(theirLines);
    if (current.over !== 'win' && lines.some(l => l.includes(' rolls '))) {
      const boss = current.thing.boss;
      if (boss) { boss.breathe(world.hero.position); Sound.sfx('fireball', 300); Sound.sfx('growl'); }
      else { world.lunge(foe, world.hero); Sound.sfx('growl'); }
    }
  }, struck + 380);
  setTimeout(() => {
    current.shownHp = null;
    current.busy = false;
    refresh();
    if (current.over) endFight(current);
    else fightPanel();
  }, struck + 800 + after);
  fightPanel();
  if (!theirs) refresh(); // otherwise the health bar waits for the blow
}

function endFight(f) {
  const t = f.thing;
  fight = null;
  world.fighting = false;
  if (f.over === 'win') {
    const m = t.data;
    t.dying = true;
    t.radius = 0; t.type = null;
    m.gone = true;
    if (t.boss) t.boss.die();
    else world.fall(t.object, () => world.remove(t));
    Sound.sfx(m.id === 'dragon' ? 'roar' : 'die');
    if (f.log.some(l => l.startsWith('You reach level'))) Sound.sfx('levelup', 900);
    if (m.quest && R.completeObjective(hero, floor.floor, m.quest)) f.log.push('Quest complete! Return to town for your reward.');
    const relic = m.id === 'dragon' ? null : R.findRelic(hero, floor.floor, m.quest ? 'boss' : 'monster');
    save();
    if (m.id === 'dragon') { UI.close(); return setTimeout(victory, 3200); } // watch it fall
    resume(); explore();
    UI.toast(f.log.slice(-2).join(' '));
    if (relic) treasure(relic);
  } else if (f.over === 'teleport') {
    town();
    UI.toast('You are back in Emberford.');
  } else if (f.over === 'fled') {
    t.ignore = true;
    resume();
    UI.toast('You slip away.');
  } else {
    const lost = R.defeat(hero);
    save();
    UI.open(`<h2>You fell</h2><p>Townsfolk drag you out of the dark. You wake in the tavern, ${lost} gold lighter.</p>
      <div class="actions"><button data-do="ok">Get up</button></div>`, { ok: town });
  }
}

function victory() {
  UI.open(`<h2>Victory!</h2><p>Vorrak the Ember Wyrm is dead. ${UI.esc(hero.name)} the ${R.CLASSES[hero.classId].name}, level ${hero.level}, is the hero of Emberford.</p>
    <p class="dim">You can keep playing: collect your rewards and delve again.</p>
    <div class="actions"><button data-do="ok">Return to town</button></div>`, { ok: town });
}

// ---------- input and frame ----------
function interact() {
  if (world.frozen) return;
  const t = world.nearest();
  if (!t || t.type === 'monster') return;
  const act = {
    smith: () => shop('smith'), store: () => shop('store'), tavern,
    person: () => talk(t.giver), mayor, chest: () => openChest(t), captive: () => rescue(t),
    up: town, down: () => dungeon(floor.floor + 1), secret: () => openSecret(t),
  }[t.type];
  act?.();
}

const sneakButton = document.getElementById('sneak');
sneakButton.addEventListener('click', () => { sneakButton.blur(); toggleSneak(); });

const detectButton = document.getElementById('detect');
detectButton.addEventListener('click', () => { detectButton.blur(); detectMagic(); });

const gearButton = document.getElementById('gear');
gearButton.addEventListener('click', () => { gearButton.blur(); myGear(); });

addEventListener('keydown', e => {
  if (e.repeat || e.target.tagName === 'INPUT') return;
  // I or Escape shuts the gear screen (Escape first shuts an enlarged picture).
  const close = document.querySelector('#panel[data-gear] [data-do="bye"]');
  if (close && !e.defaultPrevented && (e.code === 'KeyI' || e.key === 'Escape')) return close.click();
  if (e.code === 'KeyI' && !fight) return myGear();
  if (e.code === 'KeyZ' && !fight) return toggleSneak();
  if (e.code === 'KeyV' && !fight) return detectMagic();
  if (fight) {
    const spell = R.knownSpells(hero)[SPELL_KEYS.indexOf(e.key)];
    const action = spell ? `spell:${spell}` : ['attack', 'ability', 'potion', 'mana', 'flee', 'teleport'][Number(e.key) - 1];
    if (action) document.querySelector(`[data-do="act:${action}"]:not(:disabled)`)?.click();
  } else if (e.code === 'KeyE') interact();
  else if (e.code === 'KeyQ' && !world.frozen && R.drink(hero, 'health')) { Sound.sfx('potion'); save(); refresh(); }
});
document.getElementById('prompt').addEventListener('click', interact);

const mute = document.getElementById('mute');
const showMute = () => { mute.textContent = Sound.isMuted() ? 'Sound: off' : 'Sound: on'; };
mute.addEventListener('click', () => { Sound.toggleMute(); showMute(); mute.blur(); });
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && e.target.tagName !== 'INPUT') mute.click(); });
showMute();

world.onStep = soft => Sound.step(soft);
world.onSqueak = () => Sound.squeak();
world.onAmbience = (dt, fighting) => Sound.ambience(dt, fighting);

world.onFrame = dt => {
  if (world.frozen) return;
  const p = world.hero.position;
  for (const t of world.things) {
    if (t.type !== 'monster') continue;
    t.radius0 ??= t.radius;
    const change = notice(t, p, { sneaking: world.sneaking ? hero : null, floor: floor.floor,
      sees: canSee(world.walkable, t, p) });
    if (change) {
      UI.float(world.screenPoint(t.object), change === 'slipped' ? 'Unnoticed' : '!', change);
      if (change === 'spotted') {
        Sound.sfx(t.boss ? 'roar' : 'growl');
        t.boss?.roar();
      }
    }
    t.radius = t.mind === 'unaware' ? 0 : t.radius0; // room to slip by
    t.moving = false;
    if (t.mind !== 'alert') continue;
    if (Math.hypot(t.x - p.x, t.z - p.z) < t.reach) return startFight(t);
    world.chaseStep(t, dt);
  }
  for (const trap of floor?.traps ?? []) {
    const gap = Math.hypot(trap.x * TILE - p.x, trap.y * TILE - p.z);
    if (trap.sprung || trap.found) continue;
    // One look at each trap, from a couple of paces off.
    if (!trap.checked && gap < 5.5 && canSee(world.walkable, { x: trap.x * TILE, z: trap.y * TILE }, p)) {
      trap.checked = true;
      if (Math.random() * 100 < R.trapChance(hero, floor.floor)) {
        trap.found = true;
        world.showTrap(trap);
        Sound.sfx('spot');
        UI.toast('You spot a trap and step around it.');
      }
    }
    if (!trap.found && gap < 1.2) return spring(trap);
  }
  if (world.portal) {
    const inside = Math.abs(p.x - world.portal.x) < 0.75 && p.z < world.portal.z + 0.75;
    const entered = inside && !inDoorway;
    inDoorway = inside;
    if (entered) return gate();
  }
  if (floor && world.secrets.noticed(p)) UI.toast('Something about this wall looks odd...');
  const near = world.nearest();
  UI.prompt(near && near.type !== 'monster' ? near.label : null);
  if (floor && `${Math.round(p.x / TILE)},${Math.round(p.z / TILE)}` !== lastCell) explore();
};

// For playtesting from the browser console.
window.game = { world, sound: Sound.state, heard: Sound.heard, get hero() { return hero; }, get floor() { return floor; }, dungeon, town };

loadModels((n, total) => { document.getElementById('panel').textContent = `Loading models ${n}/${total}...`; })
  .then(title)
  .catch(e => { document.getElementById('panel').textContent = `The game could not start: ${e.message}`; });
