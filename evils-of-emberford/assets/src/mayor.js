// Mayor Ray: political platitudes and dad jokes.
export const PLATITUDES = [
  'My friend! Let me be perfectly clear: I am strongly in favor of good things, and firmly against bad ones.',
  'This town stands at a crossroads. Mostly because that is where we built it.',
  'I hear you. I see you. I will be forming a committee about you.',
  'Our children are our future. Our future is also our future. I have the figures.',
  'Some say the dungeon is a problem. I say it is an opportunity with teeth.',
  'Under my leadership, Emberford has had more days than ever before!',
  'I did not come here to make promises. I came to repeat the old ones with feeling.',
  'We must move forward, not backward, upward, not forward, and always twirling our hats toward tomorrow.',
  'A vote for Ray is a vote for Ray. You cannot argue with that.',
  'Taxes? Let us call them adventure contributions.',
];

export const JOKES = [
  'Why did the skeleton skip the town meeting? He had no body to go with!',
  'I asked the blacksmith how business was. He said he cannot complain, he just keeps hammering away.',
  'What do you call a goblin who tells the truth? Lost!',
  'I used to hate facial hair... but then it grew on me.',
  'Why do dragons sleep all day? So they can fight knights!',
  'I would tell you a joke about the dungeon stairs, but it goes downhill fast.',
  'What is a wizard\'s favorite school subject? Spelling!',
  'The orc wanted to be mayor, but his platform was too club-based.',
  'Did you hear about the ogre who ate a clown? Said it tasted funny.',
  'I am reading a book about anti-gravity magic. Cannot put it down!',
];

// About that glowing doorway at the end of the street.
export const PORTAL = [
  'People keep asking about the glowing portal at the end of the street. What portal? ...Oh. THAT portal. That is mood lighting.',
  'The big fiery doorway? Town heating initiative. Came in well under budget, mostly because nobody built it.',
  'I have looked into the portal. Not very far into it. I am brave, not nosy.',
  'Some call it a gateway to certain death. I call it our number one tourist attraction.',
  'I campaigned on opening new doors for this community. I will admit I did not picture that one.',
  'Why did the portal win the election? It had a glowing record!',
  'We put up a sign by the portal that said "Keep Out". The portal ate the sign.',
  'Is it a hazard? Let me be clear: it is an orange hazard. Very seasonal.',
];

// What Ray tries on a woman adventurer. Smooth it is not.
export const FLIRTS = [
  'Well, hello there. Are you a tax increase? Because you have got my full attention and I am trying not to show it.',
  'Did it hurt? When you fell from heaven? Or down the dungeon stairs? Either way, I have a form for that.',
  'I am not saying you are the reason I combed my beard today. I am saying I combed it twice.',
  'Is that a healing potion, or are you just restoring my health by standing there? ...I rehearsed that one.',
  'You know, the mayor\'s mansion has a very large table. I mostly eat cheese at it. Alone. There is room.',
  'If beauty were gold, you could buy out the General Store and still tip the merchant.',
  'I would slay a dragon for you. Well. I would hold a meeting about slaying a dragon for you.',
  'Come here often? To my town? That I run? I run it, you know. The whole thing.',
  'Vote for me and I promise you dinner. Do not vote for me and I still promise you dinner. I am flexible on the platform.',
  'They say I am larger than life. Life has never complained. Just something to think about.',
];

// Deals lines in a random order without repeats, rotating between kinds.
export function speeches(rng = Math.random) {
  const decks = new Map(), turns = { m: 0, f: 0 };
  return (gender = 'm') => {
    const order = gender === 'f' ? [FLIRTS, PORTAL, PLATITUDES, JOKES] : [PLATITUDES, PORTAL, JOKES];
    const source = order[turns[gender === 'f' ? 'f' : 'm']++ % order.length];
    if (!decks.get(source)?.length) decks.set(source, [...source]);
    const deck = decks.get(source);
    return deck.splice(Math.floor(rng() * deck.length), 1)[0];
  };
}
