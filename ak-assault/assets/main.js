import { createGame, step, issue as simIssue, MAP_SIZES } from './sim/game.js';
import { UPGRADES } from './data/defs.js';
import { createAI } from './ai/ai.js';
import { PERSONALITIES } from './ai/personalities.js';
import { FACTIONS, RIVALS, PLAYABLE, foeLineup } from './data/factions.js';
import { createRenderer } from './render/scene.js';
import { setImageUrl, TEAM_COLORS } from './render/looks.js';
import { registerArt } from './art/manifest.js';
import { createInput } from './ui/input.js';
import { createHUD } from './ui/hud.js';
import { createMinimap } from './ui/minimap.js';
import { createSound } from './ui/sound.js';
import { isEventVisible } from './sim/vision.js';

const TICK_MS = 50, MAX_CATCHUP = 5;
const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const SPEED = Math.max(1, +(q.get('speed') || 1)); // debug: ?speed=4 multiplies sim speed

let currentFoes = ['vanguard'];
let game = createGame(), ais = [], screen = 'title', paused = false, acc = 0, last = performance.now();
const canvas = $('c');
const AUDIO = { shot: 'shot', cannon: 'cannon', hit: 'hit', boom: 'boom', built: 'built', researched: 'researched', alert: 'alert' };
const sound = createSound({ AudioContext: window.AudioContext || window.webkitAudioContext, Audio: window.Audio, fetch: window.fetch.bind(window), storage: (() => { try { return window.localStorage; } catch { return null; } })() });
const HEAVY = new Set(['lighttank', 'mediumtank', 'heavytank', 'artillery', 'turret']);
let lastAlert = -Infinity;
function playSounds(events) { // enemy action is only heard where the player can see it
  for (const ev of events) {
    if (ev.type === 'shot' && isEventVisible(game, 0, ev)) sound.play(HEAVY.has(ev.kind) ? 'cannon' : 'shot');
    else if (ev.type === 'hit') {
      if (isEventVisible(game, 0, ev)) sound.play('hit');
      const t = game.entities.get(ev.id);
      if (t && t.owner === 0 && t.type === 'building' && game.tick - lastAlert >= 200) { lastAlert = game.tick; sound.play('alert'); hud.toast('Your base is under attack!'); }
    }
    else if (ev.type === 'death' && isEventVisible(game, 0, ev)) sound.play('boom');
    else if (ev.type === 'built' && ev.owner === 0) sound.play('built');
    else if (ev.type === 'researched' && ev.owner === 0) sound.play('researched');
  }
}
const renderer = createRenderer(canvas, game);

const ctx = {
  game, canvas, renderer, box: $('selbox'),
  screen: () => screen,
  issue: order => simIssue(ctx.game, 0, order),
  selection: () => input.selection(),
  placing: () => input.placing(),
  startPlacing: k => input.startPlacing(k), cancelPlacing: () => input.cancelPlacing(),
  startPatrol: () => input.startPatrol(), startRally: () => input.startRally(), patrolling: () => input.patrolling(),
  onJump: (x, z) => { const c = renderer.getCamera(); renderer.setCamera(x, z + 5, c.zoom); },
  onCommand: (x, y, shift) => ctx.commandAt(x, y, shift),
};
const hud = createHUD({ ore: $('ore'), supply: $('supply'), time: $('time'), toast: $('toast'), sel: $('selpanel'), cmd: $('cmdcard') }, ctx);
ctx.hud = hud;
const input = createInput(ctx);
const minimap = createMinimap($('mini'), ctx);

function showScreen(name) {
  screen = name;
  const tv = $('title-video'); if (tv) { if (name === 'title') tv.play().catch(() => {}); else tv.pause(); } // the title video only runs on the title screen
  if (name === 'title') { sound.startMusic('assets/audio/title.mp3'); sound.tryAutoplay().then(ok => $('music-hint').classList.toggle('show', !ok)); } // its own title theme; starts on the first click or key press (browsers block sound before that)
  $('title').hidden = name !== 'title'; $('game').hidden = name === 'title'; $('end').hidden = true;
}

registerArt(setImageUrl);

// ---- choosing the enemy army on the title screen ----
let foe = (() => { try { const v = localStorage.getItem('ak-foe'); return RIVALS.includes(v) ? v : 'vanguard'; } catch { return 'vanguard'; } })();
let mine = (() => { try { const v = localStorage.getItem('ak-mine'); return PLAYABLE.includes(v) ? v : 'frontline'; } catch { return 'frontline'; } })();
const hex = n => '#' + n.toString(16).padStart(6, '0');
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const load = k => { try { return localStorage.getItem(k); } catch { return null; } };
let mapSize = MAP_SIZES[load('ak-map')] ? load('ak-map') : 'small';
let wantedEnemies = Math.max(1, Math.min(3, Number(load('ak-enemies')) || 1));
// The chosen army is enemy 1; any further enemies are the next rival armies in order, so every army on the map is different.
const enemyCountNow = () => mapSize === 'small' ? 1 : wantedEnemies; // the small map is a duel
const foeList = () => foeLineup(mine, foe, enemyCountNow()); // never your own army, never the same army twice
const SIZE_BLURB = { small: 'DUEL · 64×64', normal: 'SKIRMISH · 96×96', large: 'WAR · 128×128' };
function showFoe() {
  for (const b of $('mine-row').children) b.classList.toggle('on', b.dataset.mine === mine);
  $('mine-blurb').textContent = FACTIONS[mine].perk;
  for (const b of $('foe-row').children) { b.classList.toggle('on', b.dataset.foe === foeList()[0]); b.disabled = b.dataset.foe === mine; } // you cannot fight your own army
  for (const b of $('count-row').children) { b.classList.toggle('on', Number(b.dataset.n) === enemyCountNow()); b.disabled = mapSize === 'small' && Number(b.dataset.n) > 1; }
  for (const b of $('map-row').children) b.classList.toggle('on', b.dataset.size === mapSize);
  const list = foeList();
  $('foe-blurb').textContent = FACTIONS[list[0]].blurb + (list.length > 1 ? `  Also on the map: ${list.slice(1).map(f => FACTIONS[f].name).join(' and ')}, all against each other and you.` : '');
}
for (const n of [1, 2, 3]) {
  const b = document.createElement('button'); b.dataset.n = n; b.innerHTML = `${n} enem${n > 1 ? 'ies' : 'y'}`; b.style.setProperty('--c', '#8fa0d8');
  b.addEventListener('click', () => { if (b.disabled) return; wantedEnemies = n; save('ak-enemies', n); showFoe(); });
  $('count-row').appendChild(b);
}
for (const [id, label] of [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']]) {
  const b = document.createElement('button'); b.dataset.size = id; b.innerHTML = `${label}<small>${SIZE_BLURB[id]}</small>`; b.style.setProperty('--c', '#8fa0d8');
  b.addEventListener('click', () => { mapSize = id; save('ak-map', id); if (id !== 'small' && wantedEnemies === 1 && load('ak-enemies') == null) { wantedEnemies = 2; save('ak-enemies', 2); } showFoe(); }); // Small only caps the count while it is selected; the saved choice comes back on a big map
  $('map-row').appendChild(b);
}
for (const id of PLAYABLE) {
  const b = document.createElement('button'); b.dataset.mine = id; b.textContent = FACTIONS[id].name.replace('The ', ''); b.style.setProperty('--c', hex(FACTIONS[id].color));
  b.addEventListener('click', () => { mine = id; save('ak-mine', id); showFoe(); });
  $('mine-row').appendChild(b);
}
for (const id of RIVALS) {
  const b = document.createElement('button'); b.dataset.foe = id; b.textContent = FACTIONS[id].name; b.style.setProperty('--c', hex(FACTIONS[id].color));
  b.addEventListener('click', () => { foe = id; save('ak-foe', id); showFoe(); });
  $('foe-row').appendChild(b);
}
showFoe();

function startGame() {
  const foes = foeList(); currentFoes = foes;
  game = createGame({ factions: [mine, ...foes], mapSize }); ctx.game = game;
  TEAM_COLORS[0] = FACTIONS[mine].color; foes.forEach((f, i) => { TEAM_COLORS[i + 1] = FACTIONS[f].color; }); // team colours follow the armies
  $('vs-title').textContent = `AK ASSAULT · ${FACTIONS[mine].name.replace('The ', '').toUpperCase()} VS ${foes.map(f => FACTIONS[f].name.toUpperCase()).join(' · ')}`;
  ais = foes.map((f, i) => createAI(game, i + 1, PERSONALITIES[f]));
  renderer.setGame(game); input.reset(); hud.resetMenus();
  renderer.setCamera(14, 18, 1);
  const hq = [...game.entities.values()].find(e => e.owner === 0 && e.kind === 'hq');
  renderer.setCamera(hq.x + 3, hq.y + 3, 1);
  acc = 0; last = performance.now(); paused = false; $('paused').hidden = true; lastAlert = -Infinity;
  showScreen('playing'); renderer.resize(); sound.startMusic('assets/audio/music.mp3');
}

function tick() {
  for (const a of ais) a.update(game);
  step(game);
  renderer.onEvents(game.events); playSounds(game.events);
  for (const ev of game.events) if (ev.type === 'researched' && ev.owner === 0) hud.toast(`${UPGRADES[ev.kind].label} researched`);
  if ((game.winner !== null || !game.players[0].alive) && screen === 'playing') endGame();
}
function endGame() {
  screen = 'ended'; sound.stopMusic();
  const won = game.winner === 0;
  $('end-title').textContent = won ? 'VICTORY' : 'DEFEAT';
  $('end-title').className = won ? 'win' : 'lose';
  const names = currentFoes.map(f => FACTIONS[f].name), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
  $('end-sub').textContent = won ? `The ${list} ${names.length > 1 ? 'are all' : 'are'} destroyed. Planet X392-4 is yours.` : `Your base has fallen to the ${list}.`;
  const st = game.stats[0], secs = Math.floor(game.tick / 20);
  $('end-stats').innerHTML = [['TIME', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`], ['UNITS BUILT', st.built], ['UNITS LOST', st.lost], ['ORE MINED', st.mined]]
    .map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');
  $('end').hidden = false;
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  acc += (now - last) * SPEED; last = now;
  if (screen === 'playing' && !paused) {
    // Cap catch-up so a hidden tab or long stall resumes smoothly instead of freezing on a burst of ticks.
    if (acc > MAX_CATCHUP * SPEED * TICK_MS) acc = TICK_MS;
    let n = 0; while (acc >= TICK_MS && n++ < MAX_CATCHUP * SPEED) { acc -= TICK_MS; tick(); }
  } else if (screen !== 'playing') acc = 0; // while paused keep acc, so units stay where they were drawn
  if (screen !== 'title') { input.frame(dt); hud.update(); minimap.draw(); }
  renderer.render(screen === 'playing' ? Math.min(1, acc / TICK_MS) : paused ? Math.min(1, acc / TICK_MS) : 1);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => renderer.resize());
function showMute() { $('mute').textContent = sound.muted ? 'SOUND OFF' : 'SOUND ON'; $('mute').classList.toggle('off', sound.muted); }
function toggleMute() { sound.setMuted(!sound.muted); showMute(); }
function togglePause() { if (screen !== 'playing') return; paused = !paused; $('paused').hidden = !paused; }
// Browsers keep audio locked until the first click or key press.
let samplesRequested = false;
for (const t of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(t, () => {
  sound.unlock(); $('music-hint').classList.remove('show');
  if (!samplesRequested) { samplesRequested = true; sound.loadSamples(Object.fromEntries(Object.keys(AUDIO).map(k => [k, `assets/audio/${k}.mp3`]))); }
});
window.addEventListener('keydown', ev => {
  if (ev.code === 'Space') { ev.preventDefault(); if (!ev.repeat) togglePause(); }
  else if (ev.code === 'KeyM' && ev.shiftKey && !ev.repeat) toggleMute(); // plain M is the Medium Tank hotkey
});
$('mute').addEventListener('click', toggleMute); showMute();
$('zoomin').addEventListener('click', () => input.zoomBy(0.8)); $('zoomout').addEventListener('click', () => input.zoomBy(1.25));
$('start').addEventListener('click', startGame);
$('again').addEventListener('click', startGame);
$('howto-btn').addEventListener('click', () => $('howto').classList.toggle('open'));

// Debug / test hooks (the Browser pane does not fire requestAnimationFrame while hidden).
window.AK = { sound, togglePause, get paused() { return paused; }, get game() { return game; }, renderer, input, hud, startGame, advance(n) { for (let i = 0; i < n; i++) tick(); renderer.render(1); hud.update(); return game.tick; } };
if (q.get('auto')) startGame();
showScreen(q.get('auto') ? 'playing' : 'title');
requestAnimationFrame(frame);
