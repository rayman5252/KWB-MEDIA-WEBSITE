// Chitin Swarm: cheap infantry flood, early rush, no expansion, lots of raiders.
export const swarm = {
  name: 'Chitin Swarm',
  workerTarget: 11,
  buildOrder: [
    { kind: 'barracks', atSupply: 4 },
    { kind: 'barracks', atSupply: 8 },
    { kind: 'factory',  atSupply: 14 },
    { kind: 'barracks', atSupply: 20 },
    { kind: 'techlab',  atSupply: 26 },
  ],
  armyMix: { rifleman: 6, lighttank: 3, antitank: 1, mediumtank: 1 },
  research: [],
  attackAt: { supply: 22 },
  expansions: 0,
  mainFord: 0,
  raiders: 5,
  retreatBelow: 4,
};
