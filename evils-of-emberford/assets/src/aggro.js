// How monsters notice and chase the hero. Pure maths, so it can be tested without the 3D scene.
import { sneakChance } from './rules.js';

export const NOTICE = 7; // how close the hero must be to be noticed
const SPEED = 2.6;       // slower than the hero, so running away works

export function canSee(walkable, a, b) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
  for (let i = 1; i < steps; i++)
    if (!walkable(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps)) return false;
  return true;
}

// Updates one monster's mind. Returns 'spotted' or 'slipped' when it has just made up its mind.
export function notice(t, hero, { sneaking, floor, sees, rng = Math.random }) {
  const range = t.data.id === 'dragon' ? NOTICE + 2 : NOTICE;
  const d = Math.hypot(t.x - hero.x, t.z - hero.z);
  if (t.ignore) { // just fled from: leave it be until well clear
    if (d > range + 2) t.ignore = false;
    t.mind = 'idle';
    return null;
  }
  if (d > range + (t.mind === 'alert' ? 4 : 2)) t.mind = 'idle';
  else if (t.mind === 'unaware' && !sneaking && d < range && sees) { t.mind = 'alert'; return 'spotted'; }
  else if ((t.mind ?? 'idle') === 'idle' && d < range && sees) {
    const hidden = sneaking && t.data.id !== 'dragon' && rng() * 100 < sneakChance(sneaking, floor, Boolean(t.data.quest));
    t.mind = hidden ? 'unaware' : 'alert';
    return hidden ? 'slipped' : 'spotted';
  }
  return null;
}

// Moves a monster towards the hero, sliding along walls. open(x, z) says whether it may stand there.
export function chase(t, hero, dt, open) {
  const dx = hero.x - t.x, dz = hero.z - t.z, d = Math.hypot(dx, dz);
  if (d < 0.1) return false;
  const step = Math.min(d, SPEED * dt), x = t.x + dx / d * step, z = t.z + dz / d * step;
  const from = { x: t.x, z: t.z };
  if (open(x, t.z)) t.x = x;
  if (open(t.x, z)) t.z = z;
  return t.x !== from.x || t.z !== from.z;
}
