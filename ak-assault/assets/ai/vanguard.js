// Personality = plain data. Stage 4 adds more files like this one without touching ai.js.
export const vanguard = {
  name: 'Vanguard',
  workerTarget: 12,
  buildOrder: [
    { kind: 'barracks', atSupply: 6 },
    { kind: 'factory',  atSupply: 10 },
    { kind: 'barracks', atSupply: 16 },
    { kind: 'techlab',  atSupply: 22 },
    { kind: 'labx',     atSupply: 34 },
    { kind: 'factory',  atSupply: 40, afterResearch: true }, // the expansion's income needs more production
    { kind: 'barracks', atSupply: 46, afterResearch: true },
  ],
  armyMix: { rifleman: 3, antitank: 1, lighttank: 2, mediumtank: 2, artillery: 1, heavytank: 1, repairrig: 1 },
  research: ['armor', 'firerate'],
  attackAt: { supply: 40 },
  expansions: 1,            // extra Command Centers to take
  expandAt: { workers: 10 },
  mainFord: 0,              // the army musters and crosses here; light tanks raid through the other
  raiders: 3,
  retreatBelow: 10,
};
