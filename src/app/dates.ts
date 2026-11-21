import type { Preferences } from './types';
export type DateIdea = {
  id: string;
  title: string;
  description: string;
  interest: string;
  cost: 'free' | 'low' | 'any';
  distance: boolean;
  query?: string;
  emoji: string;
};
export const DATE_IDEAS: DateIdea[] = [
  {
    id: 'coffee',
    title: 'A new café, two favourite orders',
    description: 'Choose somewhere neither of you has tried.',
    interest: 'food',
    cost: 'low',
    distance: false,
    query: 'independent cafe',
    emoji: '☕',
  },
  {
    id: 'park',
    title: 'A walk with a tiny mission',
    description: 'Find the best view. Take one photo together.',
    interest: 'outdoors',
    cost: 'free',
    distance: false,
    query: 'scenic park walk',
    emoji: '🌿',
  },
  {
    id: 'gallery',
    title: 'Pick a portrait of each other',
    description:
      'Visit a gallery. Choose the artwork that feels most like your partner.',
    interest: 'culture',
    cost: 'any',
    distance: false,
    query: 'art galleries',
    emoji: '🎨',
  },
  {
    id: 'picnic',
    title: 'Your five-ingredient picnic',
    description: 'You each choose two things. Pick the fifth together.',
    interest: 'food',
    cost: 'low',
    distance: false,
    query: 'picnic park',
    emoji: '🧺',
  },
  {
    id: 'market',
    title: 'The mystery market challenge',
    description: 'Find each other a tiny surprise within your budget.',
    interest: 'playful',
    cost: 'low',
    distance: false,
    query: 'local markets',
    emoji: '🍊',
  },
  {
    id: 'library',
    title: 'A book picked just for you',
    description: 'Find a book your partner would never choose for themselves.',
    interest: 'culture',
    cost: 'free',
    distance: false,
    query: 'public library',
    emoji: '📚',
  },
  {
    id: 'sketch',
    title: 'Terrible portraits, great company',
    description: 'Ten minutes each. No erasers. Reveal together.',
    interest: 'creative',
    cost: 'free',
    distance: false,
    emoji: '✏️',
  },
  {
    id: 'sunset',
    title: 'The sunset stop',
    description: 'Bring a warm drink and stay until the sky changes.',
    interest: 'relaxed',
    cost: 'free',
    distance: false,
    query: 'sunset viewpoint',
    emoji: '🌅',
  },
  {
    id: 'cook',
    title: 'The same-recipe dinner',
    description:
      'Shop for the same meal. Cook on a video call, then eat together.',
    interest: 'food',
    cost: 'low',
    distance: true,
    emoji: '🍝',
  },
  {
    id: 'parallel',
    title: 'Two cities, one coffee walk',
    description:
      'Head out with a drink and call each other. Share what you see.',
    interest: 'outdoors',
    cost: 'free',
    distance: true,
    query: 'walkable parks',
    emoji: '🌍',
  },
  {
    id: 'watch',
    title: 'Press play together',
    description: 'Pick a film, start at the same time, and keep a call open.',
    interest: 'relaxed',
    cost: 'free',
    distance: true,
    emoji: '🎬',
  },
  {
    id: 'playlist',
    title: 'Five songs about us',
    description:
      'Build a tiny playlist for each other. Listen and explain your picks.',
    interest: 'creative',
    cost: 'free',
    distance: true,
    emoji: '🎵',
  },
  {
    id: 'museum',
    title: 'A virtual gallery date',
    description:
      'Choose an online museum collection and pick your favourite piece for each other.',
    interest: 'culture',
    cost: 'free',
    distance: true,
    emoji: '🖼️',
  },
  {
    id: 'scavenger',
    title: 'The five-minute scavenger hunt',
    description:
      'On a call, race to find something blue, something old and something that reminds you of us.',
    interest: 'playful',
    cost: 'free',
    distance: true,
    emoji: '🔎',
  },
  {
    id: 'future',
    title: 'Plan a visit you can look forward to',
    description: 'Choose one place in each city to visit on your next trip.',
    interest: 'relaxed',
    cost: 'free',
    distance: true,
    query: 'things to do',
    emoji: '📍',
  },
  {
    id: 'gamecall',
    title: 'A game and a video call',
    description:
      'Open Games on both phones. Play a round and keep each other company.',
    interest: 'playful',
    cost: 'free',
    distance: true,
    emoji: '🎲',
  },
];
export function dateIdeas(p: Preferences) {
  const ceiling = { free: 0, low: 1, any: 2 }[p.budget];
  return DATE_IDEAS.filter(
    (idea) =>
      idea.distance === p.distance &&
      { free: 0, low: 1, any: 2 }[idea.cost] <= ceiling,
  )
    .map((idea, index) => ({
      idea,
      index,
      score: p.interests.includes(idea.interest) ? 1 : 0,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((v) => v.idea);
}
export function mapsLink(query: string, city: string) {
  return (
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(query + ' in ' + city.trim())
  );
}
