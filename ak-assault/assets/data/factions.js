// The armies. Colour is the team colour (rings, health bars, minimap). mods are small per-army stat multipliers applied by the sim:
// hp and speed and dmg scale every unit the owner has, cost scales what units cost to train.
export const FACTIONS = {
  frontline: { name: 'The Frontline', blurb: 'Your own forces.', perk: 'The standard army. No bonuses and no penalties, so nothing to learn but the basics.', color: 0x3aa0ff, mods: {} },
  vanguard:  { name: 'Vanguard', blurb: 'Balanced. Takes a second base, holds the fords, and flanks with light tanks.', perk: 'Balanced, no bonuses and no penalties. Wears red instead of blue.', color: 0xff4a3a, mods: {} },
  swarm:     { name: 'Chitin Swarm', blurb: 'Cheap, fast and frail. Floods the map with infantry and rushes you early.', perk: 'Units cost 15% less and move 15% faster, but have 10% less health. Win by swarming.', color: 0x8cff2e, mods: { hp: 0.9, speed: 1.15, cost: 0.85 } },
  bastion:   { name: 'Iron Bastion', blurb: 'Tough and slow. Digs in with turrets, then rolls out heavy armour and artillery.', perk: 'Units have 20% more health but move 10% slower. Dig in, then roll out.', color: 0xffb02e, mods: { hp: 1.2, speed: 0.9 } },
  phantom:   { name: 'Void Phantoms', blurb: 'Hard-hitting flankers. Crosses at the far ford and hunts your workers.', perk: 'Units hit 20% harder but have 10% less health. Strike first and strike hard.', color: 0xb36bff, mods: { hp: 0.9, dmg: 1.2 } },
};
export const FACTION_IDS = Object.keys(FACTIONS);
export const RIVALS = ['vanguard', 'swarm', 'bastion', 'phantom'];
export const mod = (factionId, key) => (FACTIONS[factionId] && FACTIONS[factionId].mods[key]) || 1;
export const PLAYABLE = ['frontline', ...RIVALS]; // any of these can be your own army
// Who you fight: the chosen enemy first, then the next rivals in order, never your own army and never the same army twice.
export function foeLineup(mine, foe, n) {
  const pool = RIVALS.filter(r => r !== mine);
  let i = pool.indexOf(foe); if (i < 0) i = Math.max(0, pool.findIndex(r => RIVALS.indexOf(r) > RIVALS.indexOf(foe))); // picked your own army: the next one along steps in
  return Array.from({ length: Math.min(n, pool.length) }, (_, k) => pool[(i + k) % pool.length]);
}
