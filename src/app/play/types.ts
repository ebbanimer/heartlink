import type { Seat } from '../types';
export type RemoteGame = 'secret-mission' | 'who-knows' | 'same-brain';
export type GameId = RemoteGame | 'tap-battle' | 'dont-laugh';
export type ChoiceCard = {
  id: string;
  category: string;
  question: string;
  options: string[];
  version: number;
  locale: 'en';
  sensitivity: 'light' | 'custom';
};
export type Mission = {
  id: string;
  text: string;
  difficulty: 'easy' | 'playful';
  version: number;
};
export type MissionState = {
  card: Mission;
  accepted: boolean;
  result: 'complete' | 'caught' | 'skipped' | 'expired' | null;
  reaction?: string;
};
export type PlayData = {
  id: string;
  gameId: RemoteGame;
  status: 'waiting' | 'playing' | 'completed';
  ready: [boolean, boolean];
  category: string;
  round: number;
  rounds: number;
  phase: 'answer' | 'reveal';
  deck: ChoiceCard[];
  answers: [number | null, number | null];
  history: { promptId: string; matched: boolean | null; skipped: boolean }[];
  missions: [MissionState, MissionState];
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  deadline: number | null;
  missionHours: number;
};
export type PlayView = {
  id: string;
  gameId: RemoteGame;
  status: PlayData['status'];
  ready: [boolean, boolean];
  category: string;
  round: number;
  rounds: number;
  phase: PlayData['phase'];
  card?: ChoiceCard;
  ownChoice: number | null;
  locked: [boolean, boolean];
  choices?: [number | null, number | null];
  target: Seat;
  history: PlayData['history'];
  ownMission?: MissionState;
  partnerMission?: MissionState;
  partnerMissionResolved: boolean;
  missionAccepted: boolean;
  missionHours: number;
  serverNow: number;
  deadline: number | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  version: number;
};
export type PlayAction = {
  kind:
    | 'sync'
    | 'ready'
    | 'lock'
    | 'next'
    | 'skip'
    | 'report'
    | 'accept'
    | 'complete'
    | 'caught'
    | 'react';
  round?: number;
  choice?: number;
  reaction?: string;
};
