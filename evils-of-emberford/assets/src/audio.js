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
