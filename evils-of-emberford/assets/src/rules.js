// Pure game rules: no DOM, no Three.js.

export const CLASSES = {
  fighter: { name: 'Fighter', hp: 34, mp: 6, attack: 4, ac: 13, die: 8, hpUp: 9, mpUp: 1,
    ability: { name: 'Power Strike', cost: 3, text: 'A mighty blow: triple weapon dice.' } },
  rogue: { name: 'Rogue', hp: 27, mp: 9, attack: 5, ac: 13, die: 7, hpUp: 7, mpUp: 2,
    ability: { name: 'Backstab', cost: 3, text: 'Very likely to hit, double dice.' } },
  wizard: { name: 'Wizard', hp: 22, mp: 18, attack: 3, ac: 11, die: 6, hpUp: 5, mpUp: 4,
    ability: { name: 'Fireball', cost: 4, text: 'Never misses. Grows with your level.' } },
};

// Spells the wizard learns on top of Fireball. They never miss. dice grow with level.
export const SPELLS = {
  frost:     { name: 'Frost Lance',     level: 3, cost: 5,  dice: 1, die: 8,  text: 'Cold damage, and the monster loses its turn.' },
  drain:     { name: 'Life Drain',      level: 5, cost: 7,  dice: 2, die: 6,  text: 'Steals health: heals half the damage done.' },
  lightning: { name: 'Lightning Storm', level: 7, cost: 9,  dice: 4, die: 10, text: 'A heavy bolt of damage.' },
  meteor:    { name: 'Meteor',          level: 9, cost: 14, dice: 8, die: 10, text: 'The mightiest spell there is.' },
};
export const knownSpells = h => h.classId === 'wizard' ? Object.keys(SPELLS).filter(id => h.level >= SPELLS[id].level) : [];

export const MONSTERS = {
  rat:      { name: 'Cellar Rat',     hp: 9,   ac: 10, attack: 2, die: 4,  xp: 15,  gold: 6 },
  goblin:   { name: 'Goblin Sneak',   hp: 14,  ac: 11, attack: 3, die: 6,  xp: 25,  gold: 12 },
  skeleton: { name: 'Restless Bones', hp: 20,  ac: 12, attack: 3, die: 6,  xp: 35,  gold: 16 },
  spider:   { name: 'Cave Spider',    hp: 22,  ac: 12, attack: 4, die: 7,  xp: 40,  gold: 18 },
  orc:      { name: 'Orc Raider',     hp: 30,  ac: 12, attack: 4, die: 9,  xp: 55,  gold: 28 },
  wraith:   { name: 'Grave Wraith',   hp: 34,  ac: 14, attack: 5, die: 9,  xp: 75,  gold: 36 },
  ogre:     { name: 'Ogre Brute',     hp: 50,  ac: 12, attack: 5, die: 12, xp: 100, gold: 55 },
  dragon:   { name: 'Vorrak the Ember Wyrm', hp: 280, ac: 17, attack: 11, die: 18, xp: 1500, gold: 1000 },
};

export const ITEMS = {
  // unlock: the floor you must have reached before the shop will sell it.
  iron_sword:  { name: 'Iron Weapon',    shop: 'smith', type: 'weapon', bonus: 2,  price: 80 },
  steel_sword: { name: 'Steel Weapon',   shop: 'smith', type: 'weapon', bonus: 4,  price: 400,  unlock: 2 },
  rune_sword:  { name: 'Rune Weapon',    shop: 'smith', type: 'weapon', bonus: 7,  price: 1400, unlock: 4 },
  mithril_sword:  { name: 'Mithril Weapon',  shop: 'smith', type: 'weapon', bonus: 9,  price: 3200, unlock: 6 },
  obsidian_sword: { name: 'Obsidian Weapon', shop: 'smith', type: 'weapon', bonus: 11, price: 6500, unlock: 8 },
  leather:     { name: 'Leather Armor',  shop: 'smith', type: 'armor',  bonus: 2,  price: 70 },
  chain:       { name: 'Chain Mail',     shop: 'smith', type: 'armor',  bonus: 4,  price: 450,  unlock: 2 },
  plate:       { name: 'Dragonsteel Plate', shop: 'smith', type: 'armor', bonus: 7, price: 1600, unlock: 4 },
  mithril_armor:  { name: 'Mithril Armor',   shop: 'smith', type: 'armor',  bonus: 8,  price: 3500, unlock: 6 },
  obsidian_armor: { name: 'Obsidian Armor',  shop: 'smith', type: 'armor',  bonus: 9,  price: 7000, unlock: 8 },
  health:      { name: 'Healing Potion', shop: 'store', type: 'potion', price: 20 },
  mana:        { name: 'Mana Potion',    shop: 'store', type: 'potion', price: 25 },
  town:        { name: 'Teleport Potion', shop: 'store', type: 'potion', price: 40 },
  detect:      { name: 'Scroll of Detect Magic', shop: 'store', type: 'potion', price: 30 },
  // Gear for one class. Each type is its own slot, so different types stack.
  shadow_cloak: { name: 'Shadow Cloak',      shop: 'store', for: 'rogue',  type: 'cloak',  stat: 'ac',     bonus: 1,  price: 150, sneak: 10 },
  venom_belt:   { name: 'Venom Vial Belt',   shop: 'store', for: 'rogue',  type: 'belt',   stat: 'damage', bonus: 3,  price: 350, unlock: 2 },
  keen_ring:    { name: "Cutthroat's Ring",  shop: 'store', for: 'rogue',  type: 'ring',   stat: 'hit',    bonus: 2,  price: 600, unlock: 3 },
  night_cloak:  { name: 'Cloak of Nightfall', shop: 'store', for: 'rogue', type: 'cloak',  stat: 'ac',     bonus: 3,  price: 1200, sneak: 20, unlock: 5 },
  spellbook:    { name: 'Spellbook',         shop: 'store', for: 'wizard', type: 'book',   stat: 'mana',   bonus: 8,  price: 150 },
  ember_orb:    { name: 'Ember Orb',         shop: 'store', for: 'wizard', type: 'orb',    stat: 'damage', bonus: 3,  price: 400, unlock: 2 },
  ward_amulet:  { name: 'Warding Amulet',    shop: 'store', for: 'wizard', type: 'amulet', stat: 'ac',     bonus: 2,  price: 550, unlock: 3 },
  grimoire:     { name: 'Black Grimoire',    shop: 'store', for: 'wizard', type: 'book',   stat: 'mana',   bonus: 18, price: 1200, unlock: 5 },
  serpent_belt: { name: "Serpent's Kiss Belt", shop: 'store', for: 'rogue',  type: 'belt',   stat: 'damage', bonus: 6,  price: 2800, unlock: 7 },
  fang_ring:    { name: 'Shadowfang Ring',     shop: 'store', for: 'rogue',  type: 'ring',   stat: 'hit',    bonus: 4,  price: 3200, unlock: 7 },
  storm_orb:    { name: 'Stormheart Orb',      shop: 'store', for: 'wizard', type: 'orb',    stat: 'damage', bonus: 6,  price: 2800, unlock: 7 },
  arch_amulet:  { name: "Archmage's Ward",     shop: 'store', for: 'wizard', type: 'amulet', stat: 'ac',     bonus: 4,  price: 3000, unlock: 7 },
  deep_codex:   { name: 'Codex of the Deep',   shop: 'store', for: 'wizard', type: 'book',   stat: 'mana',   bonus: 32, price: 3500, unlock: 8 },
  war_helm:     { name: 'Iron War Helm',       shop: 'store', for: 'fighter', type: 'helm',   stat: 'ac',     bonus: 1,  price: 200 },
  giant_girdle: { name: 'Girdle of the Ox',    shop: 'store', for: 'fighter', type: 'girdle', stat: 'hp',     bonus: 18, price: 400,  unlock: 2 },
  gauntlets:    { name: "Crusher's Gauntlets", shop: 'store', for: 'fighter', type: 'gloves', stat: 'damage', bonus: 3,  price: 650,  unlock: 3 },
  crown_helm:   { name: 'Horned Helm of Kings', shop: 'store', for: 'fighter', type: 'helm',  stat: 'ac',     bonus: 2,  price: 1800, unlock: 5 },
  titan_girdle: { name: "Titan's Girdle",      shop: 'store', for: 'fighter', type: 'girdle', stat: 'hp',     bonus: 45, price: 3000, unlock: 7 },
  ogre_fists:   { name: 'Ogre Fist Gauntlets', shop: 'store', for: 'fighter', type: 'gloves', stat: 'damage', bonus: 6,  price: 3400, unlock: 7 },
  // Treasures: never sold, only found. floor is the shallowest floor they turn up on.
  bone_charm:   { name: 'Gambler\'s Knucklebone', type: 'charm',  stat: 'hit',    bonus: 1,  floor: 1 },
  troll_heart:  { name: 'Troll Heart Stone',     type: 'heart',  stat: 'hp',     bonus: 12, floor: 2 },
  old_weapon:   { name: "Gravewarden's Blade",   type: 'weapon', bonus: 5,  floor: 3 },
  grave_armor:  { name: "Gravewarden's Mail",    type: 'armor',  bonus: 5,  floor: 4, sneak: 8 },
  moon_band:    { name: 'Moonsilver Band',       type: 'band',   stat: 'ac',     bonus: 2,  floor: 5, sneak: 10 },
  dragon_tooth: { name: "Wyrm's Tooth Talisman", type: 'tooth',  stat: 'damage', bonus: 4,  floor: 7 },
  king_weapon:  { name: 'Sunfire, Blade of Kings', type: 'weapon', bonus: 13, floor: 7 },
  king_armor:   { name: 'Aegis of the Sunken King', type: 'armor', bonus: 10, floor: 8, sneak: 20 },
  warning_ring: { name: 'Ring of Warning', type: 'signet', stat: 'sense', bonus: 25, floor: 1 },
};

const DROP_CHANCE = { monster: 0.07, chest: 0.2, boss: 0.35, secret: 0.3 };

// Maybe turns up a treasure better than what the hero has. Equips it and returns its id, or null.
export function findRelic(h, floor, source, rng = Math.random) {
  if (rng() >= DROP_CHANCE[source]) return null;
  const found = h.found ?? [];
  const could = Object.entries(ITEMS).filter(([id, it]) => it.floor <= floor && !found.includes(id)
    && (ITEMS[h[it.type]]?.bonus ?? 0) < it.bonus).map(([id]) => id);
  if (!could.length) return null;
  const id = could[Math.floor(rng() * could.length)];
  wear(h, id);
  h.found = [...found, id];
  return id;
}

function wear(h, id) {
  const before = derived(h);
  h[ITEMS[id].type] = id;
  const after = derived(h);
  h.mp += after.maxMp - before.maxMp; // new mana and health come filled
  h.hp += after.maxHp - before.maxHp;
}

const CLASS_NAMES = {
  fighter: { iron_sword: 'Iron Sword', steel_sword: 'Steel Sword', rune_sword: 'Rune Sword', mithril_sword: 'Mithril Greatsword', obsidian_sword: 'Obsidian Greatsword' },
  rogue: { iron_sword: 'Iron Daggers', steel_sword: 'Steel Daggers', rune_sword: 'Rune Daggers', mithril_sword: 'Mithril Daggers', obsidian_sword: 'Obsidian Daggers',
    mithril_armor: 'Mithril Weave', obsidian_armor: 'Obsidian Scale',
    leather: 'Leather Jerkin', chain: 'Shadow Mail', plate: 'Dragonhide Suit',
    old_weapon: "Gravewarden's Fangs", grave_armor: "Gravewarden's Leathers", king_weapon: 'Whisper and Woe', king_armor: 'Nightking Shroud' },
  wizard: { iron_sword: 'Oak Staff', steel_sword: 'Crystal Staff', rune_sword: 'Rune Staff', mithril_sword: 'Mithril Staff', obsidian_sword: 'Obsidian Staff',
    mithril_armor: 'Starweave Robe', obsidian_armor: 'Voidweave Robe',
    leather: "Apprentice's Robe", chain: 'Warded Robe', plate: 'Dragonweave Robe',
    old_weapon: "Gravewarden's Staff", grave_armor: "Gravewarden's Shroud", king_weapon: 'Staff of the Ember Throne', king_armor: 'Robe of the Sunken King' },
};
export const itemName = (id, classId) => CLASS_NAMES[classId]?.[id] ?? ITEMS[id].name;

// What each thing is. Weapons and armor differ by class, so they are worded per class.
const ABOUT = {
  serpent_belt: 'Black vials from something far deadlier than a cellar snake.', fang_ring: 'A ring cut from a fang that never misses its mark.',
  storm_orb: 'A small thunderstorm, trapped in glass.', arch_amulet: 'The ward an archmage wore to the very end.', deep_codex: 'Pages copied from the walls of the lowest halls.',
  war_helm: 'A dented iron helm that has already saved one skull.', crown_helm: 'A horned helm worn by the old kings of Emberford.',
  giant_girdle: 'A broad studded belt that squares your shoulders.', titan_girdle: 'A girdle wide enough for a giant, and as strong.',
  gauntlets: 'Weighted steel gloves that add to every blow.', ogre_fists: 'Gauntlets riveted from ogre hide and black iron.',
  detect: 'A brittle scroll inked in silver.',
  health: 'A flask of bitter red tonic.', mana: 'A blue draught that tastes of cold iron.', town: 'Silver smoke in a bottle, brewed for cowards and survivors.',
  shadow_cloak: 'A dyed wool cloak that drinks the torchlight.', night_cloak: 'A cloak woven so dark that eyes slide off it.',
  venom_belt: 'Vials of poison within reach of your blades.', keen_ring: 'A ring that steadies the hand before a strike.',
  spellbook: 'A working book of formulas that helps you hold more magic.', grimoire: 'A forbidden tome bound in black hide. It holds far more power than an ordinary spellbook.',
  ember_orb: 'A glass orb with a living coal inside that feeds your magic and your blows.', ward_amulet: 'A charm that turns blows aside.',
  bone_charm: 'A gambler\'s lucky bone, worn smooth.', troll_heart: 'A stone that still beats, very slowly.', moon_band: 'An armband of pale silver that shimmers like mist.',
  dragon_tooth: 'A tooth shed by the wyrm, still warm.', warning_ring: 'An eye set in amber that twitches when danger is near.',
};
const CLASS_ABOUT = {
  weapon: { fighter: 'blade', rogue: 'pair of daggers', wizard: 'staff' },
  armor: { fighter: 'armor', rogue: 'armor cut for quiet movement', wizard: 'robe with protections stitched in' },
};
const GRADE = { iron_sword: 'A plain, honest', steel_sword: 'A well forged', rune_sword: 'A rune-carved', mithril_sword: 'A bright mithril', obsidian_sword: 'A wickedly sharp obsidian', mithril_armor: 'A featherlight mithril', obsidian_armor: 'A black volcanic', old_weapon: "A dead warden's", king_weapon: 'A legendary',
  leather: 'A simple', chain: 'A sturdy', plate: 'A superb', grave_armor: "A dead warden's", king_armor: 'A legendary' };
export const about = (h, id) => ABOUT[id] ?? `${GRADE[id]} ${CLASS_ABOUT[ITEMS[id].type][h.classId]}.`;

// What it does, in plain words, and what it would replace.
export function explain(h, id) {
  const it = ITEMS[id];
  if (id === 'health') return 'Drink to restore half your health.';
  if (id === 'mana') return 'Drink to restore most of your mana.';
  if (id === 'detect') return h.classId === 'wizard' ? `You can cast this yourself for ${DETECT_COST} mana (press V).`
    : 'Press V in the dungeon to make hidden compartments, hidden walls and traps near you glow.';
  if (id === 'town') return 'Drink in the dungeon to return to town at once. It will not work against the dragon.';
  const n = it.bonus;
  const does = {
    damage: `+${n} damage: your hits${h.classId === 'wizard' ? ' and spells' : ''} hurt more.`,
    ac: `+${n} armor class: monsters miss you more often.`,
    hit: `+${n} to hit: your attacks miss less.`,
    mana: `+${n} maximum mana: ${h.classId === 'wizard' ? 'more spells before you run dry' : 'more special moves before you run dry'}.`,
    hp: `+${n} maximum health.`,
    sense: `+${n}% chance to spot traps.`,
  }[it.stat ?? { weapon: 'damage', armor: 'ac' }[it.type]];
  const sneak = it.sneak && h.classId === 'rogue' ? ` +${it.sneak}% chance to sneak past monsters.` : '';
  const old = h[it.type];
  return does + sneak + (old && old !== id ? ` Replaces your ${itemName(old, h.classId)}.` : '');
}

// Ids of everything worn: weapon, armor, then the rest.
export function gear(h) {
  const rank = id => ({ weapon: 0, armor: 1 })[ITEMS[id].type] ?? 2;
  return Object.entries(h).filter(([slot, id]) => typeof id === 'string' && Object.hasOwn(ITEMS, id) && ITEMS[id].type === slot)
    .map(([, id]) => id).sort((a, b) => rank(a) - rank(b));
}

// Percent chance a sneaking Rogue goes unnoticed.
export function sneakChance(h, floor, boss = false) {
  const items = gear(h).reduce((sum, id) => sum + (ITEMS[id].sneak ?? 0), 0);
  return Math.max(10, Math.min(90, 35 + 3 * h.level - 3 * (floor - 1) + items - (boss ? 15 : 0)));
}

// Percent chance to notice a trap before stepping on it.
const TRAP_SENSE = { fighter: 15, wizard: 35, rogue: 55 };
export function trapChance(h, floor) {
  return Math.max(5, Math.min(95, TRAP_SENSE[h.classId] + 2 * (h.level - 1) - 2 * (floor - 1) + worn(h, 'sense')));
}

export function springTrap(h, floor, rng = Math.random) {
  const dmg = roll(6, rng) + 3 * floor;
  h.hp = Math.max(0, h.hp - dmg);
  return dmg;
}

// Sum of what the worn class gear adds to one stat.
const worn = (h, stat) => Object.entries(h).reduce((sum, [slot, id]) => {
  const it = ITEMS[id];
  return it?.stat === stat && it.type === slot ? sum + it.bonus : sum;
}, 0);

// Errands are made up on the spot, at about the depth the hero has reached.
export const GIVERS = ['Joy the Innkeeper', 'Old Tobin', 'Widow Hale', 'Captain Bren'];

// The monsters found on each floor.
export const POOLS = [
  ['rat', 'goblin'], ['rat', 'goblin'], ['goblin', 'skeleton'], ['skeleton', 'spider'],
  ['spider', 'orc'], ['orc', 'skeleton'], ['orc', 'wraith'], ['wraith', 'ogre'], ['ogre', 'wraith'], ['ogre', 'wraith'],
];

// {m} monster, {i} item, {k} missing person, {f} floor.
const ERRANDS = {
  'Joy the Innkeeper': {
    slay: [
      ['Pest in the Cellar', 'Something has been at my stores, and it left tracks. A great {m} on floor {f}. Put an end to it.'],
      ['Bad for Business', 'My guests will not stop talking about a great {m} on floor {f}. Kill it so they can talk about my stew.'],
      ['Unpaid Tab', 'A great {m} ran off down to floor {f} with my best cask. I want it dead. The cask you may keep.'],
    ],
    recover: [['Stolen from the Inn', 'Thieves dragged {i} down to floor {f}. Bring it home, love.'], ['The Borrower', 'A lodger left without paying and took {i} with them. They fled to floor {f}. Fetch it back.'], ['Behind the Hearth', 'My mother hid {i} somewhere safe. Safe turned out to mean floor {f}.']],
    rescue: [['The Missing Stable Hand', '{k} went looking for firewood and never came back. I fear floor {f}. Please go.'], ['Empty Bed', '{k} took a room and a candle, and the candle turned up at the stairs. Try floor {f}.'], ['The Kitchen Child', '{k} peels my potatoes and has not been seen since the noise on floor {f}.']],
  },
  'Old Tobin': {
    recover: [
      ['Lost in the Dark', 'My old legs gave out and I left {i} on floor {f}. I want it back before I die.'],
      ['A Family Matter', '{i} was my grandfather\'s. It was last seen on floor {f}.'],
      ['Tobin\'s Map', 'I have a map that puts {i} on floor {f}. The map is mostly stains, but I believe it.'],
    ],
    slay: [['An Old Grudge', 'A great {m} on floor {f} gave me this limp. Return the favor.'], ['Unfinished Business', 'I ran from a great {m} on floor {f} forty years ago. Its kind still lurks there. Finish it for me.'], ['Sleepless', 'I hear a great {m} through my floorboards. It comes from floor {f}. Let an old man sleep.']],
  },
  'Widow Hale': {
    rescue: [
      ['Taken in the Night', 'Little {k} is gone and the tracks lead to floor {f}. Please, hurry.'],
      ['The Dare', '{k} was dared to touch the stones on floor {f}. That was yesterday.'],
    ],
    recover: [['A Keepsake', 'All I had left of my husband was {i}. It was taken down to floor {f}.'], ['What the Dark Took', 'They robbed my cart and carried {i} to floor {f}. It is worth more to me than gold.'], ['A Widow\'s Debt', 'I must have {i} back before the collector calls. My husband lost it on floor {f}.']],
  },
  'Captain Bren': {
    slay: [
      ['Bounty Posted', 'The watch has a price on a great {m} seen on floor {f}. Collect it.'],
      ['Hold the Line', 'A great {m} is gathering others on floor {f}. Cut it down before they climb.'],
      ['For the Fallen', 'I lost a good guard to a great {m} on floor {f}. Settle it.'],
    ],
    recover: [['Watch Property', 'My patrol fled and left {i} on floor {f}. Retrieve it.'], ['Evidence', 'I need {i} to hang a smuggler. It went down to floor {f}.'], ['Lost Dispatch', 'A runner dropped {i} on floor {f}. Get it before something reads it.']],
  },
};

export const ITEMS_LOST = ['a silver locket', 'the old town seal', 'a dented war horn', 'a jeweled cup', 'a sealed letter',
  'a brass compass', 'a wedding band', 'a carved idol', 'the chapel bell clapper', 'a ledger of debts', 'a lucky horseshoe', 'a moonstone brooch'];
export const questPicture = item => 'quest_' + item.replace(/^(a|an|the) /, '').replace(/[^a-z]+/g, '_');
const MISSING = ['Pip', 'Nell', 'Bram', 'Tilly', 'Wren', 'Oswin', 'Maud', 'Colby', 'Ansel', 'Posy'];

// The one quest that never changes.
export const STORY = [
  { id: 'wyrm', giver: 'Captain Bren', floor: 10, kind: 'slay', target: 'dragon', title: 'The Ember Wyrm', text: 'Vorrak sleeps on floor 10. Slay the wyrm and save the town.', gold: 2000, xp: 1000 },
];

export function rollQuest(giver, h, rng = Math.random) {
  const pick = list => list[Math.floor(rng() * list.length)];
  const recent = h.recent ?? [];
  const floor = Math.max(1, Math.min(10, h.deepest + Math.floor(rng() * 3) - 1));
  const kind = pick(Object.keys(ERRANDS[giver]));
  // Steer clear of what was asked lately.
  const fresh = (list, used) => pick(list.filter(x => !used(x)).length ? list.filter(x => !used(x)) : list);
  const [title, text] = fresh(ERRANDS[giver][kind], e => recent.includes(e[0]));
  const target = kind === 'slay' ? fresh(POOLS[floor - 1], m => recent.includes(m)) : undefined;
  const item = kind === 'recover' ? fresh(ITEMS_LOST, i => recent.includes(i))
    : kind === 'rescue' ? fresh(MISSING, k => recent.includes(k)) : undefined;
  const words = { '{m}': target && MONSTERS[target].name, '{i}': item, '{k}': item, '{f}': floor };
  const filled = text.replace(/\{[mikf]\}/g, w => words[w]);
  const worth = base => Math.round(base * (0.9 + rng() * 0.2) / 10) * 10;
  const gold = 30 + 20 * floor + 5 * floor * floor;
  h.questCount = (h.questCount ?? 0) + 1;
  return { id: `q${h.questCount}`, giver, floor, kind, ...(target && { target }), ...(item && { item }),
    title, text: filled[0].toUpperCase() + filled.slice(1), gold: worth(gold), xp: worth(gold * 1.15) };
}

// Everyone without an errand under way gets one to offer. It stays until taken, or the hero outgrows it.
export function stockOffers(h, rng = Math.random) {
  const offers = (h.offers ?? []).filter(o => o.floor >= h.deepest - 1);
  for (const giver of GIVERS) {
    const busy = h.quests.some(a => a.giver === giver && !STORY.some(s => s.id === a.id));
    if (!busy && !offers.some(o => o.giver === giver)) offers.push(rollQuest(giver, h, rng));
  }
  h.offers = offers;
}

export const roll = (sides, rng = Math.random) => 1 + Math.floor(rng() * sides);

export const heroModel = h => `hero_${h.classId}${h.gender === 'f' ? '_f' : ''}`;

export function newHero(classId, name, gender = 'm') {
  const c = CLASSES[classId];
  return { v: 1, classId, gender, name: name || c.name, level: 1, xp: 0, gold: 40, hp: c.hp, mp: c.mp,
    weapon: null, armor: null, potions: { health: 2, mana: 1 }, quests: [], done: [], deepest: 1 };
}

export function derived(h) {
  const c = CLASSES[h.classId], up = h.level - 1;
  return {
    attack: c.attack + Math.floor(h.level / 2) + worn(h, 'hit'),
    damageBonus: 2 + Math.floor(h.level * 0.8) + (ITEMS[h.weapon]?.bonus ?? 0) + worn(h, 'damage'),
    ac: c.ac + Math.floor(h.level / 3) + (ITEMS[h.armor]?.bonus ?? 0) + worn(h, 'ac'),
    maxHp: c.hp + c.hpUp * up + worn(h, 'hp'),
    maxMp: c.mp + c.mpUp * up + worn(h, 'mana'),
  };
}

export const xpNeeded = level => 60 * level * level;

export function gainXp(h, n) {
  h.xp += n;
  let levels = 0;
  while (h.xp >= xpNeeded(h.level)) { h.level++; levels++; }
  if (levels) { const d = derived(h); h.hp = d.maxHp; h.mp = d.maxMp; }
  return levels;
}

// Deeper floors toughen ordinary monsters. Quest bosses get an extra bump.
export function makeMonster(id, floor, boss = false) {
  const m = MONSTERS[id];
  if (id === 'dragon') return { id, ...m, maxHp: m.hp };
  const k = 1 + 0.12 * (floor - 1), b = boss ? 1.5 : 1;
  const hp = Math.round(m.hp * k * b);
  return { id, name: boss ? `Great ${m.name}` : m.name, hp, maxHp: hp,
    ac: m.ac + Math.floor(floor / 3), attack: m.attack + Math.floor(floor / 2),
    die: m.die, bonus: Math.floor(floor * 0.8),
    xp: Math.round(m.xp * k * b), gold: Math.round(m.gold * k * b) };
}

export const startFight = (hero, monster) => ({ hero, monster: { ...monster }, over: null });

const dice = (n, sides, rng) => Array.from({ length: n }, () => roll(sides, rng)).reduce((a, b) => a + b, 0);

export function act(fight, action, rng = Math.random) {
  if (fight.over) return [];
  fight.events = []; // swings this turn; dmg null means a miss
  const { hero: h, monster: m } = fight, c = CLASSES[h.classId], d = derived(h), log = [];

  const strike = (nDice, hitBonus, label) => {
    const r = roll(20, rng), total = r + d.attack + hitBonus;
    if (r === 1 || (r !== 20 && total < m.ac)) {
      fight.events.push({ target: 'monster', dmg: null, roll: r, total, need: m.ac });
      return log.push(`${label}: you roll ${r} (${total}) vs ${m.ac}. Miss.`);
    }
    const dmg = dice(r === 20 ? nDice * 2 : nDice, c.die, rng) + d.damageBonus;
    m.hp -= dmg;
    fight.events.push({ target: 'monster', dmg, crit: r === 20, roll: r, total, need: m.ac });
    log.push(`${label}: you roll ${r} (${total}) vs ${m.ac}. ${r === 20 ? 'CRITICAL! ' : 'Hit, '}${dmg} damage.`);
  };

  if (action === 'attack') strike(1, 0, 'Attack');
  else if (action === 'ability') {
    if (h.mp < c.ability.cost) return ['Not enough mana.'];
    h.mp -= c.ability.cost;
    if (h.classId === 'fighter') strike(3, 0, c.ability.name);
    else if (h.classId === 'rogue') strike(2, 5, c.ability.name);
    else {
      const dmg = dice(2 + Math.floor(h.level / 2), 8, rng) + d.damageBonus;
      m.hp -= dmg;
      fight.events.push({ target: 'monster', dmg });
      log.push(`Fireball engulfs the ${m.name}: ${dmg} damage.`);
    }
  } else if (action.startsWith('spell:')) {
    const id = action.slice(6), spell = SPELLS[id];
    if (!knownSpells(h).includes(id)) return ['You have not learned that spell.'];
    if (h.mp < spell.cost) return ['Not enough mana.'];
    h.mp -= spell.cost;
    const dmg = dice(spell.dice + Math.floor(h.level / 2), spell.die, rng) + d.damageBonus * (id === 'meteor' ? 2 : 1);
    m.hp -= dmg;
    fight.events.push({ target: 'monster', dmg, spell: id });
    log.push(`${spell.name} strikes the ${m.name}: ${dmg} damage.`);
    if (id === 'drain') {
      const healed = Math.min(d.maxHp - h.hp, Math.ceil(dmg / 2));
      if (healed > 0) { h.hp += healed; log.push(`You recover ${healed} health.`); }
    }
    if (id === 'frost' && m.hp > 0) {
      if (m.id === 'dragon') log.push('The dragon shrugs off the ice.');
      else { log.push(`The ${m.name} is frozen solid and loses its turn.`); return log; }
    }
  } else if (action === 'potion' || action === 'mana') {
    const kind = action === 'potion' ? 'health' : 'mana';
    if (!drink(h, kind)) return [`You have no ${kind} potion to use.`];
    log.push(`You drink a ${kind} potion.`);
  } else if (action === 'teleport') {
    if (m.id === 'dragon') return ['The dragon\'s presence holds you here.'];
    if (!drink(h, 'town')) return ['You have no teleport potion.'];
    fight.over = 'teleport';
    return ['You drink the teleport potion and the dark falls away.'];
  } else if (action === 'flee') {
    if (m.id !== 'dragon' && roll(20, rng) >= 8) { fight.over = 'fled'; return ['You slip away.']; }
    log.push('You cannot get away!');
  } else return [];

  if (m.hp <= 0) {
    m.hp = 0; fight.over = 'win';
    h.gold += m.gold;
    log.push(`The ${m.name} falls. +${m.xp} XP, +${m.gold} gold.`);
    const knew = knownSpells(h);
    if (gainXp(h, m.xp)) log.push(`You reach level ${h.level}!`);
    for (const id of knownSpells(h)) if (!knew.includes(id)) log.push(`You learn ${SPELLS[id].name}!`);
    return log;
  }

  const r = roll(20, rng), total = r + m.attack;
  if (r !== 1 && (r === 20 || total >= d.ac)) {
    const dmg = dice(r === 20 ? 2 : 1, m.die, rng) + (m.bonus ?? 4);
    h.hp = Math.max(0, h.hp - dmg);
    fight.events.push({ target: 'hero', dmg, crit: r === 20, roll: r, total, need: d.ac });
    log.push(`${m.name} rolls ${r} (${total}) and hits for ${dmg}.`);
    if (h.hp === 0) { fight.over = 'lose'; log.push('You fall...'); }
  } else {
    fight.events.push({ target: 'hero', dmg: null, roll: r, total, need: d.ac });
    log.push(`${m.name} rolls ${r} (${total}) and misses.`);
  }
  return log;
}

export function drink(h, kind) {
  if (!(h.potions[kind] > 0)) return false;
  const d = derived(h);
  h.potions[kind]--;
  if (kind === 'health') h.hp = Math.min(d.maxHp, h.hp + Math.round(d.maxHp * 0.5));
  else if (kind === 'mana') h.mp = Math.min(d.maxMp, h.mp + Math.round(d.maxMp * 0.6));
  return true;
}

export const DETECT_COST = 3;
// Wizards cast it from their own mana; everyone else burns a scroll.
export function detectMagic(h) {
  if (h.classId === 'wizard' && h.mp >= DETECT_COST) h.mp -= DETECT_COST;
  else if (h.potions.detect > 0) h.potions.detect--;
  else return false;
  return true;
}

// What a hidden compartment or vault chest holds: a treasure if one is due, else gold, potions or a scroll.
export function openSecret(h, floor, rng = Math.random) {
  const relic = findRelic(h, floor, 'secret', rng);
  if (relic) return { relic };
  const pick = rng();
  if (pick < 0.6) {
    const gold = 10 + floor * 6 + roll(floor * 12, rng);
    h.gold += gold;
    return { gold };
  }
  const item = pick < 0.75 ? 'health' : pick < 0.87 ? 'mana' : pick < 0.94 ? 'detect' : 'town';
  h.potions[item] = (h.potions[item] ?? 0) + 1;
  return { item };
}

export function buy(h, id) {
  const it = ITEMS[id];
  if (!it || h.gold < it.price || (it.unlock ?? 1) > h.deepest || (it.for && it.for !== h.classId)) return false;
  if (it.type === 'potion') h.potions[id] = (h.potions[id] ?? 0) + 1;
  else {
    if ((ITEMS[h[it.type]]?.bonus ?? 0) >= it.bonus) return false;
    wear(h, id);
  }
  h.gold -= it.price;
  return true;
}

export function rest(h) { const d = derived(h); h.hp = d.maxHp; h.mp = d.maxMp; }

export function defeat(h) {
  const lost = Math.floor(h.gold * 0.25);
  h.gold -= lost;
  rest(h);
  return lost;
}

// What the townsfolk are asking for right now. The dragon is named once the hero is close.
export const offerQuests = h => [...(h.offers ?? []), ...STORY.filter(s =>
  s.floor <= h.deepest + 1 && !h.done.includes(s.id) && !h.quests.some(a => a.id === s.id))];

export function acceptQuest(h, q) {
  if (h.done.includes(q.id) || h.quests.some(a => a.id === q.id)) return false;
  h.quests.push({ ...q, done: false });
  h.offers = (h.offers ?? []).filter(o => o.id !== q.id);
  h.recent = [...(h.recent ?? []), q.title, q.target ?? q.item].slice(-10);
  return true;
}

export function completeObjective(h, floor, id) {
  const a = h.quests.find(q => q.id === id && !q.done);
  if (!a || a.floor !== floor) return false;
  return (a.done = true);
}

export function turnIn(h, id) {
  const i = h.quests.findIndex(q => q.id === id && q.done);
  if (i < 0) return false;
  const [q] = h.quests.splice(i, 1);
  if (STORY.some(s => s.id === id)) h.done.push(id);
  h.gold += q.gold;
  gainXp(h, q.xp);
  return true;
}

export const serialize = h => JSON.stringify(h);

export function deserialize(s) {
  try {
    const h = JSON.parse(s);
    const nums = ['level', 'xp', 'gold', 'hp', 'mp', 'deepest'];
    if (h?.v !== 1 || !Object.hasOwn(CLASSES, h.classId) || !nums.every(k => Number.isFinite(h[k]))) return null;
    if (typeof h.name !== 'string' || !Array.isArray(h.quests) || !Array.isArray(h.done)) return null;
    if (!Number.isFinite(h.potions?.health) || !Number.isFinite(h.potions?.mana)) return null;
    h.quests = h.quests.map(a => a.title ? a : { ...STORY.find(s => s.id === a.id), done: a.done }).filter(a => a.title);
    return h;
  } catch { return null; }
}
