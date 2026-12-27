// Music beds and sound effects (Web Audio). Missing files just stay silent.
const MUTE = 'the-dungeon-muted';
const FADE = 4; // seconds of overlap when a music bed loops
const ctx = new AudioContext();
const master = ctx.createGain(), musicBus = ctx.createGain(), sfxBus = ctx.createGain();
master.connect(ctx.destination);
musicBus.connect(master);
sfxBus.connect(master);
musicBus.gain.value = 0.35;
sfxBus.gain.value = 0.8;

const load = async file => ctx.decodeAudioData(await (await fetch(`assets/audio/${file}`)).arrayBuffer());

let muted = false;
try { muted = localStorage.getItem(MUTE) === '1'; } catch {}
master.gain.value = muted ? 0 : 1;

// Browsers only allow sound after a click or key press.
const wake = () => { if (ctx.state !== 'running') ctx.resume(); };
addEventListener('pointerdown', wake, true);
addEventListener('keydown', wake, true);

export function toggleMute() {
  muted = !muted;
  master.gain.value = muted ? 0 : 1;
  try { localStorage.setItem(MUTE, muted ? '1' : '0'); } catch {}
  return muted;
}
export const isMuted = () => muted;

export const state = { track: null, playing: null }; // for playtesting
let current = null;

function stop(track) {
  clearInterval(track.timer);
  const now = ctx.currentTime;
  track.gain.gain.setValueAtTime(track.gain.gain.value, now);
  track.gain.gain.linearRampToValueAtTime(0, now + 1.5);
  for (const s of track.sources) s.stop(now + 1.6);
}

export async function music(name) {
  if (state.track === name) return;
  state.track = name;
  let buffer;
  try { buffer = await load(`${name}.m4a`); } catch { return; }
  if (state.track !== name) return; // moved on while loading
  if (current) stop(current);
  const track = current = { gain: ctx.createGain(), sources: new Set(), next: ctx.currentTime };
  track.gain.connect(musicBus);
  const queue = () => {
    if (ctx.currentTime < track.next - 2) return;
    const at = Math.max(track.next, ctx.currentTime), end = at + buffer.duration;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.connect(gain).connect(track.gain);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(1, at + FADE);
    gain.gain.setValueAtTime(1, end - FADE);
    gain.gain.linearRampToValueAtTime(0, end);
    source.start(at);
    source.onended = () => track.sources.delete(source);
    track.sources.add(source);
    track.next = end - FADE;
  };
  queue();
  track.timer = setInterval(queue, 500);
  state.playing = name;
}

const effects = new Map();
export async function sfx(name, delay = 0) {
  const at = ctx.currentTime + delay / 1000;
  if (!effects.has(name)) effects.set(name, load(`${name}.mp3`).catch(() => null));
  const buffer = await effects.get(name);
  if (!buffer || ctx.state !== 'running') return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(sfxBus);
  source.start(Math.max(at, ctx.currentTime));
}

// ---------- footsteps and dungeon ambience, made here so there is nothing to download ----------
let hiss = null;
function noise() {
  if (hiss) return hiss;
  hiss = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return hiss;
}

// A short sound that starts loud and dies away.
function hit(source, out, at, level, seconds) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  source.connect(gain).connect(out);
  source.start(at);
  source.stop(at + seconds);
}

export const heard = { step: 0, drip: 0, growl: 0 }; // for playtesting

export function step(soft = false) {
  if (ctx.state !== 'running') return;
  heard.step++;
  const at = ctx.currentTime, level = soft ? 0.35 : 1;
  const scuff = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
  scuff.buffer = noise();
  filter.type = 'bandpass';
  filter.frequency.value = 500 + Math.random() * 500;
  filter.connect(sfxBus);
  hit(scuff, filter, at, 0.3 * level, 0.09);
  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(110 + Math.random() * 30, at);
  thump.frequency.exponentialRampToValueAtTime(45, at + 0.09);
  hit(thump, sfxBus, at, 0.25 * level, 0.1);
}

let cave = null; // an echo the drips and growls ring through
function echo() {
  if (cave) return cave;
  cave = ctx.createGain();
  const delay = ctx.createDelay(), back = ctx.createGain();
  delay.delayTime.value = 0.27;
  back.gain.value = 0.38;
  cave.connect(sfxBus);
  cave.connect(delay).connect(back).connect(delay);
  back.connect(sfxBus);
  return cave;
}

function drip() {
  heard.drip++;
  const at = ctx.currentTime, drop = ctx.createOscillator(), pitch = 900 + Math.random() * 900;
  drop.frequency.setValueAtTime(pitch, at);
  drop.frequency.exponentialRampToValueAtTime(pitch * 1.8, at + 0.05);
  hit(drop, echo(), at, 0.09, 0.11);
}

// The monster growl, slowed and muffled so it seems to come from far down a hall.
async function farGrowl() {
  if (!effects.has('growl')) effects.set('growl', load('growl.mp3').catch(() => null));
  const buffer = await effects.get('growl');
  if (!buffer || ctx.state !== 'running') return;
  heard.growl++;
  const source = ctx.createBufferSource(), muffle = ctx.createBiquadFilter(), quiet = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = 0.55 + Math.random() * 0.25;
  muffle.type = 'lowpass';
  muffle.frequency.value = 420;
  quiet.gain.value = 0.3;
  source.connect(muffle).connect(quiet).connect(echo());
  source.start();
}

let nextDrip = 3, nextGrowl = 12; // seconds of dungeon time to go
export function ambience(dt, quiet) {
  if (ctx.state !== 'running') return;
  if ((nextDrip -= dt) <= 0) { nextDrip = 2 + Math.random() * 6; drip(); }
  if (!quiet && (nextGrowl -= dt) <= 0) { nextGrowl = 14 + Math.random() * 22; farGrowl(); }
}

// A log fire: sharp little pops and the odd soft roar, for the given seconds. Returns a way to stop it.
export function fire(seconds = 6) {
  if (ctx.state !== 'running') return () => {};
  const out = ctx.createGain();
  out.connect(sfxBus);
  const start = ctx.currentTime;
  for (let t = 0; t < seconds; t += 0.04 + Math.random() * 0.16) {
    const pop = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    pop.buffer = noise();
    filter.type = 'highpass';
    filter.frequency.value = 1200 + Math.random() * 2500;
    filter.connect(out);
    hit(pop, filter, start + t, 0.04 + Math.random() ** 3 * 0.3, 0.012 + Math.random() * 0.03);
  }
  const roar = ctx.createBufferSource(), low = ctx.createBiquadFilter(), level = ctx.createGain();
  roar.buffer = noise();
  roar.loop = true;
  low.type = 'lowpass';
  low.frequency.value = 260;
  level.gain.value = 0.18;
  roar.connect(low).connect(level).connect(out);
  roar.start();
  roar.stop(start + seconds);
  return () => out.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
}

// A couple of thin, high chirps.
export function squeak() {
  if (ctx.state !== 'running') return;
  for (let i = 0; i < 3; i++) {
    const at = ctx.currentTime + i * 0.09 + Math.random() * 0.04, chirp = ctx.createOscillator(), pitch = 3200 + Math.random() * 1800;
    chirp.type = 'triangle';
    chirp.frequency.setValueAtTime(pitch * 1.3, at);
    chirp.frequency.exponentialRampToValueAtTime(pitch, at + 0.05);
    hit(chirp, echo(), at, 0.05, 0.06);
  }
}
