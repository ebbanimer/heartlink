import type { Preferences } from './types';
export type DateIdea = {
  id: string;
  title: string;
  description: string;
  interest: string;
  cost: 'free' | 'low' | 'medium' | 'high';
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
    query: 'free public scenic park walks',
    emoji: '🌿',
  },
  {
    id: 'gallery',
    title: 'Pick a portrait of each other',
    description:
      'Visit a gallery. Choose the artwork that feels most like your partner.',
    interest: 'culture',
    cost: 'medium',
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
    query: 'public sunset viewpoints',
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
    query: 'free things to do',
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

  {
    id: 'pantry',
    title: 'The pantry challenge',
    description:
      'Make a tasting plate with ingredients you already have. Rate each combination together.',
    interest: 'food',
    cost: 'free',
    distance: false,
    emoji: '🍽️',
  },
  {
    id: 'photo-hunt',
    title: 'A photo hunt for two',
    description:
      'Choose a colour. Take a walk and each capture five things in that colour.',
    interest: 'playful',
    cost: 'free',
    distance: false,
    query: 'public parks',
    emoji: '📷',
  },
  {
    id: 'home-tasting',
    title: 'Two kitchens, one taste test',
    description:
      'Use three things already in your kitchens. Take turns describing them on a call while the other guesses.',
    interest: 'food',
    cost: 'free',
    distance: true,
    emoji: '🍽️',
  },
  {
    id: 'postcards',
    title: 'Postcards from your neighbourhoods',
    description:
      'On a walk, send each other three photos: a detail, a view and something surprising. Call to share the stories.',
    interest: 'outdoors',
    cost: 'free',
    distance: true,
    query: 'public walking trails',
    emoji: '🌳',
  },
  {
    id: 'story',
    title: 'One story, two authors',
    description:
      'Take turns adding a sentence to a story about your imaginary next adventure.',
    interest: 'creative',
    cost: 'free',
    distance: false,
    emoji: '✍️',
  },
  {
    id: 'dance',
    title: 'Your living-room dance lesson',
    description:
      'Pick a free beginner tutorial and learn one short routine together.',
    interest: 'playful',
    cost: 'free',
    distance: false,
    emoji: '💃',
  },
  {
    id: 'free-gallery',
    title: 'An exhibition and a favourite',
    description:
      'Look for a free-entry exhibition. Each choose one piece and tell the other why.',
    interest: 'culture',
    cost: 'free',
    distance: false,
    query: 'free admission art exhibitions',
    emoji: '🖼️',
  },
  {
    id: 'bakery',
    title: 'The shared pastry review',
    description:
      'Choose one pastry to split, then find a spot to sit and give it a dramatic review.',
    interest: 'food',
    cost: 'low',
    distance: false,
    query: 'affordable bakeries',
    emoji: '🥐',
  },
  {
    id: 'craft',
    title: 'Make a little keepsake',
    description:
      'Use paper and supplies you already own to make each other a tiny keepsake.',
    interest: 'creative',
    cost: 'free',
    distance: true,
    emoji: '✂️',
  },
  {
    id: 'quiet-call',
    title: 'A quiet hour together',
    description:
      'Make your usual evening drink, read or draw on a call, then share one thought before saying goodnight.',
    interest: 'relaxed',
    cost: 'free',
    distance: true,
    emoji: '🫖',
  },
  {
    id: 'stargaze',
    title: 'A sky worth slowing down for',
    description:
      'Find a safe public spot, bring a layer and look for the first stars together.',
    interest: 'relaxed',
    cost: 'free',
    distance: false,
    query: 'public scenic viewpoints',
    emoji: '✨',
  },
  {
    id: 'cook-class',
    title: 'Learn a dish together',
    description: 'Book a cooking class and try a new cuisine.',
    interest: 'food',
    cost: 'medium',
    distance: false,
    query: 'couples cooking classes',
    emoji: '🍳',
  },
  {
    id: 'tasting-menu',
    title: 'A special dinner for two',
    description: 'Choose a tasting menu and make an evening of it.',
    interest: 'food',
    cost: 'high',
    distance: false,
    query: 'fine dining tasting menu',
    emoji: '🍽️',
  },
  {
    id: 'kayak',
    title: 'A little adventure on the water',
    description: 'Rent a kayak together and take a gentle route.',
    interest: 'outdoors',
    cost: 'medium',
    distance: false,
    query: 'kayak rental',
    emoji: '🛶',
  },
  {
    id: 'guided-adventure',
    title: 'A guided outdoor escape',
    description: 'Book a private guided excursion that suits your experience.',
    interest: 'outdoors',
    cost: 'high',
    distance: false,
    query: 'private guided outdoor tours',
    emoji: '🏞️',
  },
  {
    id: 'theatre',
    title: 'A show and a conversation',
    description: 'Pick a performance, then compare your favourite moments.',
    interest: 'culture',
    cost: 'medium',
    distance: false,
    query: 'theatre performances',
    emoji: '🎭',
  },
  {
    id: 'concert',
    title: 'Make an evening of live music',
    description: 'Choose a special concert with seats you can enjoy together.',
    interest: 'culture',
    cost: 'high',
    distance: false,
    query: 'concert tickets premium seats',
    emoji: '🎶',
  },
  {
    id: 'pottery',
    title: 'Make something wonderfully imperfect',
    description: 'Take a pottery workshop and keep each other’s creations.',
    interest: 'creative',
    cost: 'medium',
    distance: false,
    query: 'pottery workshops',
    emoji: '🏺',
  },
  {
    id: 'private-art',
    title: 'Your own little art studio',
    description: 'Book a private art lesson together.',
    interest: 'creative',
    cost: 'high',
    distance: false,
    query: 'private art lessons couples',
    emoji: '🎨',
  },
  {
    id: 'escape',
    title: 'Solve it together',
    description: 'Try an escape room and celebrate the clues you solve.',
    interest: 'playful',
    cost: 'medium',
    distance: false,
    query: 'escape rooms',
    emoji: '🗝️',
  },
  {
    id: 'experience',
    title: 'A private playful experience',
    description:
      'Choose a private activity experience you have both wanted to try.',
    interest: 'playful',
    cost: 'high',
    distance: false,
    query: 'private activity experiences couples',
    emoji: '🎯',
  },
  {
    id: 'cinema',
    title: 'A cinema date',
    description: 'Choose a film and leave time for a walk afterwards.',
    interest: 'relaxed',
    cost: 'medium',
    distance: false,
    query: 'cinemas',
    emoji: '🎬',
  },
  {
    id: 'spa',
    title: 'A slow spa afternoon',
    description: 'Book a couples spa package and put your phones away.',
    interest: 'relaxed',
    cost: 'high',
    distance: false,
    query: 'couples spa packages',
    emoji: '🧖',
  },
  {
    id: 'restaurant',
    title: 'Dinner somewhere new',
    description:
      'Choose a restaurant neither of you has tried and make time to linger.',
    interest: 'food',
    cost: 'low',
    distance: false,
    query: 'affordable restaurants',
    emoji: '🍽️',
  },
];
const COST_RANK = { free: 0, low: 1, medium: 2, high: 3 };
function tailorVenue(idea: DateIdea, p: Preferences): DateIdea {
  if (
    !['coffee', 'restaurant'].includes(idea.id) ||
    !['medium', 'high'].includes(p.budget)
  )
    return idea;
  const high = p.budget === 'high';
  return {
    ...idea,
    cost: high ? 'high' : 'medium',
    title:
      idea.id === 'coffee'
        ? high
          ? 'A special café date'
          : 'Find your new favourite café'
        : high
          ? 'Make dinner an occasion'
          : 'Dinner somewhere new',
    description:
      idea.id === 'coffee'
        ? high
          ? 'Look for a luxury hotel lounge or an upscale café. Check the menu before you go.'
          : 'Find a specialty café and take your time over coffee and something sweet.'
        : high
          ? 'Look for fine dining or a tasting menu. Check the menu and reserve a table.'
          : 'Find a sit-down restaurant for a relaxed dinner together.',
    query:
      idea.id === 'coffee'
        ? high
          ? 'upscale cafes luxury hotel afternoon tea lounges'
          : 'specialty cafes coffee and brunch'
        : high
          ? 'fine dining restaurants tasting menus'
          : 'casual dining sit down restaurants',
  };
}
export function dateIdeas(p: Preferences) {
  const ceiling = p.budget === 'any' ? 3 : COST_RANK[p.budget];
  return DATE_IDEAS.map((idea) => tailorVenue(idea, p))
    .filter(
      (idea) =>
        idea.distance === p.distance &&
        COST_RANK[idea.cost] <= ceiling &&
        (!p.interests.length || p.interests.includes(idea.interest)),
    )
    .sort((a, b) =>
      p.budget === 'any'
        ? 0
        : Number(b.cost === p.budget) - Number(a.cost === p.budget) ||
          COST_RANK[b.cost] - COST_RANK[a.cost],
    );
}
export function dateSearchQuery(idea: DateIdea, p: Preferences) {
  const tailored = tailorVenue(idea, p);
  if (!tailored.query) return '';
  if (tailored.cost === 'free') return tailored.query;
  if (
    ['coffee', 'restaurant'].includes(idea.id) &&
    ['medium', 'high'].includes(p.budget)
  )
    return tailored.query;
  if (p.budget === 'high' && tailored.cost === 'high')
    return 'premium ' + tailored.query;
  return p.budget === 'low'
    ? 'affordable ' + tailored.query.replace(/^affordable /, '')
    : tailored.query;
}
export function mapsLink(query: string, city: string) {
  return (
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(query + ' in ' + city.trim())
  );
}
