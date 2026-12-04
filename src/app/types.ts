import type { PlayView } from './play/types';
export type Seat = 0 | 1;
export type Preferences = {
  city: string;
  partnerCity: string;
  distance: boolean;
  interests: string[];
  budget: 'free' | 'low' | 'medium' | 'high' | 'any';
  timezone: string;
};
export type Reminder = {
  enabled: boolean;
  weekday: number;
  time: string;
  timezone: string;
};
export type GameState = {
  board: (Seat | null)[];
  round: number;
  choices: (number | null)[];
};
export type SpaceState = {
  self: { id: string; seat: Seat; name: string };
  members: { seat: Seat; name: string }[];
  preferences: Preferences;
  day: string;
  question: string;
  answer: string;
  partnerAnswer: string | null;
  partnerAnswered: boolean;
  discussed: boolean;
  game: { version: number; data: GameState };
  reminder: Reminder;
  pushPublicKey: string | null;
  events?: SharedEvent[];
  photos?: SharedPhoto[];
  appreciationStyle?: AffectionStyle;
  partnerAppreciationStyle?: AffectionStyle;
  kindnessDone?: boolean;
  playSessions?: PlayView[];
};
export const DEFAULT_PREFERENCES: Preferences = {
  city: '',
  partnerCity: '',
  distance: false,
  interests: [],
  budget: 'low',
  timezone: 'Europe/Paris',
};
export const DEFAULT_REMINDER: Reminder = {
  enabled: false,
  weekday: 0,
  time: '19:00',
  timezone: 'Europe/Paris',
};
export const EMPTY_GAME = (): GameState => ({
  board: Array(9).fill(null),
  round: 0,
  choices: [null, null],
});

export type SharedEvent = {
  id: string;
  title: string;
  kind: 'anniversary' | 'birthday' | 'celebration' | 'date-night' | 'milestone';
  date: string;
  annual: boolean;
  reminderDays: number | null;
};
export type SharedPhoto = { id: string; caption: string; date: string };
export type AffectionStyle = 'words' | 'service' | 'time' | 'gifts' | 'touch';
