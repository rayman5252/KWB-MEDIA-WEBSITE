// Stats for every unit and building. Tune via AI-vs-AI runs. Times are in ticks (20 per second).
// armor: infantry | vehicle | structure. dmgVs scales a weapon's damage by the target's armor (default 1).
export const TICKS_PER_SEC = 20;
export const SUPPLY_HARD_CAP = 100;
const s = sec => sec * TICKS_PER_SEC;

export const UNITS = {
  worker:     { sight: 7, cost: 50,  hp: 40,  supply: 1, buildTicks: s(12), speed: 2.4, dmg: 0,  cooldown: 10, range: 0, carry: 8, mineTicks: 10, builtBy: 'hq', armor: 'infantry' },
  rifleman:   { sight: 8, cost: 50,  hp: 45,  supply: 1, buildTicks: s(14), speed: 2.6, dmg: 6,  cooldown: 10, range: 4, builtBy: 'barracks', armor: 'infantry', dmgVs: { vehicle: 0.5 } },
  lighttank:  { sight: 9, cost: 125, hp: 140, supply: 2, buildTicks: s(24), speed: 3.2, dmg: 15, cooldown: 15, range: 5, builtBy: 'factory', armor: 'vehicle', dmgVs: { infantry: 1.5 } },
  antitank:   { sight: 8, cost: 75,  hp: 50,  supply: 1, buildTicks: s(16), speed: 2.5, dmg: 12, cooldown: 14, range: 5, builtBy: 'barracks', requires: 'techlab', armor: 'infantry', dmgVs: { vehicle: 2.5, infantry: 0.5, structure: 0.6 } },
  mediumtank: { sight: 9, cost: 175, hp: 260, supply: 3, buildTicks: s(32), speed: 2.8, dmg: 22, cooldown: 16, range: 5.5, builtBy: 'factory', requires: 'techlab', armor: 'vehicle' },
  artillery:  { sight: 8, cost: 200, hp: 90,  supply: 3, buildTicks: s(36), speed: 2.0, dmg: 30, cooldown: 52, range: 12, minRange: 3, splash: 1.5, builtBy: 'factory', requires: 'techlab', armor: 'vehicle', dmgVs: { structure: 1.5 } },
  heavytank:  { sight: 9, cost: 300, hp: 520, supply: 5, buildTicks: s(45), speed: 2.2, dmg: 38, cooldown: 22, range: 6, builtBy: 'factory', requires: 'labx', armor: 'vehicle', dmgVs: { vehicle: 1.2, infantry: 0.8 } },
  repairrig:  { sight: 7, cost: 125, hp: 120, supply: 2, buildTicks: s(28), speed: 2.8, dmg: 0,  cooldown: 20, range: 0, healRange: 3, healPerSec: 6, builtBy: 'factory', requires: 'labx', armor: 'vehicle' },
};

export const BUILDINGS = {
  hq:       { sight: 12, cost: 400, hp: 1500, size: 3, buildTicks: s(60), supplyProvided: 10, requires: 'barracks', trains: ['worker'], armor: 'structure' },
  depot:    { sight: 6, cost: 100, hp: 400,  size: 2, buildTicks: s(20), supplyProvided: 8,  trains: [], armor: 'structure' },
  barracks: { sight: 8, cost: 150, hp: 700,  size: 3, buildTicks: s(40), supplyProvided: 0,  requires: 'hq',       trains: ['rifleman', 'antitank'], armor: 'structure' },
  factory:  { sight: 8, cost: 200, hp: 900,  size: 3, buildTicks: s(50), supplyProvided: 0,  requires: 'barracks', trains: ['lighttank', 'mediumtank', 'artillery', 'heavytank', 'repairrig'], armor: 'structure' },
  techlab:  { sight: 8, cost: 150, hp: 600,  size: 3, buildTicks: s(35), supplyProvided: 0,  requires: 'barracks', trains: [], armor: 'structure' },
  labx:     { sight: 9, cost: 250, hp: 800,  size: 3, buildTicks: s(45), supplyProvided: 0,  requires: 'techlab',  trains: [], researches: ['armor', 'firerate'], armor: 'structure' },
  turret:   { sight: 11, cost: 125, hp: 350,  size: 2, buildTicks: s(25), supplyProvided: 0,  requires: 'techlab',  trains: [], armor: 'structure', dmg: 14, cooldown: 12, range: 7, dmgVs: { vehicle: 0.8 } },
};

export const UPGRADES = {
  armor:    { cost: 200, buildTicks: s(40), label: 'Armor Plating' },
  firerate: { cost: 200, buildTicks: s(40), label: 'Rapid Fire' },
};

export function damageMultiplier(attackerKind, target) {
  const att = UNITS[attackerKind] || BUILDINGS[attackerKind];
  const tgt = UNITS[target.kind] || BUILDINGS[target.kind];
  return (att && att.dmgVs && tgt && att.dmgVs[tgt.armor]) ?? 1;
}

export const MARSH_SPEED = 0.5; // units move at this fraction of their speed while standing in marsh
export const START_ORE = 400;
export const START_WORKERS = 4;
export const BASE_BUILD_RADIUS = 20;
export const QUEUE_MAX = 5;
