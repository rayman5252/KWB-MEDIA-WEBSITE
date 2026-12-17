// Iron Bastion: digs in with turrets, expands, then attacks late with heavy armour and artillery.
export const bastion = {
  name: 'Iron Bastion',
  workerTarget: 13,
  buildOrder: [
    { kind: 'barracks', atSupply: 6 },
    { kind: 'factory',  atSupply: 10 },
    { kind: 'techlab',  atSupply: 14 },
    { kind: 'turret',   atSupply: 16 },
    { kind: 'turret',   atSupply: 18 },
    { kind: 'labx',     atSupply: 24 },
    { kind: 'factory',  atSupply: 34, afterResearch: true },
    { kind: 'turret',   atSupply: 40 },
  ],
  armyMix: { rifleman: 2, antitank: 2, mediumtank: 2, artillery: 3, heavytank: 3, repairrig: 1 },
  research: ['armor', 'firerate'],
  attackAt: { supply: 70 },
  expansions: 1,
  expandAt: { workers: 9 },
  mainFord: 0,
  raiders: 0,
  retreatBelow: 20,
};
