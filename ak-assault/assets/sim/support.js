import { UNITS } from '../data/defs.js';
import { TICKS_PER_SEC } from '../data/defs.js';

// Repair rigs repair every friendly unit and every finished building in reach (never themselves or enemies) once a second.
export function supportStep(game) {
  if (game.tick % TICKS_PER_SEC !== 0) return;
  for (const rig of game.entities.values()) {
    if (rig.type !== 'unit' || rig.kind !== 'repairrig' || rig.hp <= 0) continue;
    const def = UNITS.repairrig;
    for (const v of game.entities.values()) {
      if (v === rig || v.owner !== rig.owner || (v.type !== 'unit' && !(v.type === 'building' && v.built)) || v.hp <= 0 || v.hp >= v.maxHp) continue;
      if (Math.hypot(v.x - rig.x, v.y - rig.y) - (v.size ? v.size / 2 : 0) > def.healRange) continue; // buildings count from their edge
      v.hp = Math.min(v.maxHp, v.hp + def.healPerSec);
      game.events.push({ type: 'heal', id: v.id, x: v.x, y: v.y });
    }
  }
}
