// The armies. Colour is the team colour (rings, health bars, minimap). mods are small per-army stat multipliers applied by the sim:
// hp and speed and dmg scale every unit the owner has, cost scales what units cost to train.
export const FACTIONS = {
  frontline: { name: 'The Frontline', blurb: 'Your own forces.', color: 0x3aa0ff, mods: {} },
  vanguard:  { name: 'Vanguard', blurb: 'Balanced. Takes a second base, holds the fords, and flanks with light tanks.', color: 0xff4a3a, mods: {} },
  swarm:     { name: 'Chitin Swarm', blurb: 'Cheap, fast and frail. Floods the map with infantry and rushes you early.', color: 0x8cff2e, mods: { hp: 0.9, speed: 1.15, cost: 0.85 } },
  bastion:   { name: 'Iron Bastion', blurb: 'Tough and slow. Digs in with turrets, then rolls out heavy armour and artillery.', color: 0xffb02e, mods: { hp: 1.2, speed: 0.9 } },
  phantom:   { name: 'Void Phantoms', blurb: 'Hard-hitting flankers. Crosses at the far ford and hunts your workers.', color: 0xb36bff, mods: { hp: 0.9, dmg: 1.2 } },
};
export const FACTION_IDS = Object.keys(FACTIONS);
export const RIVALS = ['vanguard', 'swarm', 'bastion', 'phantom'];
export const mod = (factionId, key) => (FACTIONS[factionId] && FACTIONS[factionId].mods[key]) || 1;
