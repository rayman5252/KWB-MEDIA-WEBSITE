import { UNITS } from '../data/defs.js';

export const newStats = (n = 2) => Array.from({ length: n }, () => ({ built: 0, lost: 0, mined: 0 }));

// Counts units trained and lost per player from this tick's events (ore mined is counted where it is delivered).
export function statsStep(game) {
  for (const ev of game.events) {
    if (!UNITS[ev.kind] || !game.stats[ev.owner]) continue;
    if (ev.type === 'spawn') game.stats[ev.owner].built++;
    else if (ev.type === 'death') game.stats[ev.owner].lost++;
  }
}
