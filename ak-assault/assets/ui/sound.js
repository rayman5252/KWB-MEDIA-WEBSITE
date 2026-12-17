// Sound: recorded samples (FAL / ElevenLabs, in assets/audio) when they have loaded, else tiny synth blips, so the game
// is never silent by accident. Safe everywhere: no AudioContext, or a throwing one, just means silence.
const TONES = { // [start Hz, end Hz, seconds, wave, volume]
  shot: [520, 260, 0.07, 'square', 0.04],
  cannon: [200, 70, 0.16, 'sawtooth', 0.07],
  hit: [180, 90, 0.08, 'sawtooth', 0.05],
  boom: [110, 38, 0.45, 'sawtooth', 0.12],
  built: [440, 660, 0.18, 'triangle', 0.08],
  researched: [520, 880, 0.3, 'triangle', 0.09],
  alert: [880, 660, 0.25, 'square', 0.07],
};
// The generated clips run longer than a game wants, so each is cut to this many seconds with a short fade, at this volume.
const SAMPLE = { shot: [0.8, 0.5], cannon: [1.6, 0.7], hit: [0.6, 0.5], boom: [2.0, 0.9], built: [1.4, 0.6], researched: [2.2, 0.6], alert: [1.6, 0.6] };
const THROTTLE_MS = 80, KEY = 'ak-assault-muted', MUSIC_VOLUME = 0.22, FADE = 0.15;

export function createSound(env = {}) {
  const now = env.now || (() => Date.now());
  const store = env.storage;
  let muted = false, ac = null, music = null, musicUrl = '', musicWanted = false, unlocked = false;
  const lastPlayed = {}, buffers = {};
  try { muted = !!store && store.getItem(KEY) === '1'; } catch { /* storage blocked: stay unmuted */ }

  function syncMusic() {
    if (!music) return;
    try { if (musicWanted && unlocked && !muted) music.play()?.catch?.(() => {}); else music.pause(); } catch { /* ignore */ }
  }
  function unlock() {
    unlocked = true;
    if (env.AudioContext) try { if (!ac) ac = new env.AudioContext(); if (ac.state === 'suspended' && ac.resume) ac.resume(); } catch { ac = null; }
    syncMusic();
  }
  // Fetch and decode the clips; any that fail simply keep their synth tone.
  async function loadSamples(urls) {
    if (!env.fetch || !ac) return;
    await Promise.all(Object.entries(urls).map(async ([name, url]) => {
      try { const r = await env.fetch(url); if (r.ok) buffers[name] = await ac.decodeAudioData(await r.arrayBuffer()); } catch { /* keep the synth tone */ }
    }));
  }
  function play(name) {
    const t = TONES[name];
    if (!t || muted || !ac) return;
    const n = now();
    if (lastPlayed[name] !== undefined && n - lastPlayed[name] < THROTTLE_MS) return;
    lastPlayed[name] = n;
    try {
      const at = ac.currentTime, gain = ac.createGain();
      if (buffers[name]) {
        const [len, vol] = SAMPLE[name], src = ac.createBufferSource(), dur = Math.min(len, buffers[name].duration || len);
        src.buffer = buffers[name]; gain.gain.setValueAtTime(vol, at); gain.gain.setValueAtTime(vol, at + Math.max(0, dur - FADE));
        gain.gain.linearRampToValueAtTime(0.0001, at + dur);
        src.connect(gain); gain.connect(ac.destination); src.start(at); src.stop(at + dur + 0.02);
        return;
      }
      const [f0, f1, dur, wave, vol] = t, osc = ac.createOscillator();
      osc.type = wave; osc.frequency.setValueAtTime(f0, at); osc.frequency.exponentialRampToValueAtTime(f1, at + dur);
      gain.gain.setValueAtTime(vol, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(gain); gain.connect(ac.destination); osc.start(at); osc.stop(at + dur + 0.02);
    } catch { /* never let sound break the game */ }
  }
  function startMusic(url) {
    if (!env.Audio) return;
    try {
      if (music && musicUrl !== url) { music.pause(); music = null; } // a different track: drop the old one
      if (!music) { music = new env.Audio(url); musicUrl = url; music.loop = true; music.volume = MUSIC_VOLUME; musicWanted = false; }
    } catch { music = null; return; }
    if (!musicWanted) try { music.currentTime = 0; } catch { /* ignore */ }
    musicWanted = true; syncMusic();
  }
  // Try to start the music right now, before any click. Resolves true if it is playing (or there is nothing to hear because muted/no music), false if the browser blocked it.
  async function tryAutoplay() {
    if (!music || !musicWanted || muted) return true;
    try { await music.play(); unlocked = true; return true; } catch { return false; }
  }
  function stopMusic() { musicWanted = false; syncMusic(); }
  function setMuted(b) { muted = !!b; try { if (store) store.setItem(KEY, muted ? '1' : '0'); } catch { /* ignore */ } syncMusic(); }
  return { play, setMuted, unlock, loadSamples, startMusic, tryAutoplay, stopMusic, get muted() { return muted; } };
}
