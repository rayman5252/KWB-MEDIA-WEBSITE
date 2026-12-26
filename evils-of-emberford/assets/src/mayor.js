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

// Deals lines in a random order without repeats, alternating speech and joke.
export function speeches(rng = Math.random) {
  const decks = [[], []], sources = [PLATITUDES, JOKES];
  let turn = 0;
  return () => {
    const i = turn++ % 2;
    if (!decks[i].length) decks[i] = [...sources[i]];
    return decks[i].splice(Math.floor(rng() * decks[i].length), 1)[0];
  };
}
