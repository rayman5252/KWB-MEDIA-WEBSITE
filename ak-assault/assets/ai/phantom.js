// Void Phantoms: few, hard-hitting units; crosses at the far ford and sends fast raiders after workers.
export const phantom = {
  name: 'Void Phantoms',
  workerTarget: 12,
  buildOrder: [
    { kind: 'barracks', atSupply: 6 },
    { kind: 'factory',  atSupply: 10 },
    { kind: 'techlab',  atSupply: 16 },
    { kind: 'labx',     atSupply: 26 },
    { kind: 'factory',  atSupply: 34, afterResearch: true },
  ],
  armyMix: { lighttank: 4, antitank: 2, rifleman: 1, mediumtank: 2, artillery: 1, repairrig: 1 },
  research: ['firerate', 'armor'],
  attackAt: { supply: 34 },
  expansions: 1,
  expandAt: { workers: 10 },
  mainFord: 1,
  raiders: 6,
  retreatBelow: 8,
};
