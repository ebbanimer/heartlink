import rawChoices from './choices.json';
import rawMissions from './missions.json';
import rawPerformances from './performances.json';
import type { ChoiceCard, Mission, RemoteGame } from './types';
export const choices = rawChoices as Record<
  'who-knows' | 'same-brain',
  ChoiceCard[]
>;
export const missions = rawMissions as Mission[];
export const performances = rawPerformances;
export const CATEGORIES = {
  'who-knows': {
    preferences: 'Preferences',
    habits: 'Everyday habits',
    memories: 'Memories',
    dreams: 'Dreams',
  },
  'same-brain': {
    everyday: 'Everyday',
    adventure: 'Adventure',
    'date-night': 'Date night',
  },
};
export function shuffled<T>(values: T[], random = secureRandom): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function secureRandom() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
}
export function deckFor(
  game: RemoteGame,
  category: string,
  random = secureRandom,
) {
  if (game === 'secret-mission') return [];
  return shuffled(
    choices[game].filter((card) => card.category === category),
    random,
  );
}
