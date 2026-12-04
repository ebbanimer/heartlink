import type { Seat } from '../types';
import type { PlayData, PlayView, PlayAction, RemoteGame } from './types';
import { deckFor, missions, shuffled, secureRandom } from './content';
export class PlayError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function createPlay(
  gameId: RemoteGame,
  category: string,
  now: number,
  options: {
    excludeIds?: string[];
    missionHours?: number;
    custom?: { question: string; options: string[] };
  } = {},
  random = secureRandom,
): PlayData {
  if (!['secret-mission', 'who-knows', 'same-brain'].includes(gameId))
    throw new PlayError('Unknown game.');
  const shuffledDeck = deckFor(gameId, category, random);
  const excluded = new Set(options.excludeIds ?? []);
  const deck = [
      ...shuffledDeck.filter((card) => !excluded.has(card.id)),
      ...shuffledDeck.filter((card) => excluded.has(card.id)),
    ],
    assigned = shuffled(missions, random);
  if (
    gameId !== 'secret-mission' &&
    deck.length < (gameId === 'same-brain' ? 8 : 6)
  )
    throw new PlayError('Choose a valid theme.');
  if (options.custom) {
    const custom = options.custom;
    if (
      gameId !== 'who-knows' ||
      typeof custom.question !== 'string' ||
      !custom.question.trim() ||
      custom.question.length > 160 ||
      !Array.isArray(custom.options) ||
      custom.options.length !== 4 ||
      custom.options.some(
        (v) => typeof v !== 'string' || !v.trim() || v.length > 80,
      ) ||
      new Set(custom.options.map((v) => v.trim().toLowerCase())).size !== 4
    )
      throw new PlayError('Add a question and four different short options.');
    deck.unshift({
      id: 'custom-' + crypto.randomUUID(),
      category: 'custom',
      question: custom.question.trim(),
      options: custom.options.map((v) => v.trim()),
      version: 1,
      locale: 'en',
      sensitivity: 'custom',
    });
  }
  const hours = options.missionHours ?? 4;
  if (![1, 4, 8].includes(hours))
    throw new PlayError('Choose a 1, 4 or 8 hour mission window.');
  return {
    id: crypto.randomUUID(),
    gameId,
    status: 'waiting',
    ready: [false, false],
    category,
    round: 0,
    rounds: gameId === 'same-brain' ? 8 : 6,
    phase: 'answer',
    deck: deck.slice(0, gameId === 'same-brain' ? 8 : 6),
    answers: [null, null],
    history: [],
    missions: assigned.slice(0, 2).map((card) => ({
      card,
      accepted: false,
      result: null,
    })) as PlayData['missions'],
    createdAt: now,
    startedAt: null,
    finishedAt: null,
    deadline: null,
    missionHours: hours,
  };
}
function reveal(state: PlayData, skipped = false) {
  if (state.phase === 'reveal') return;
  state.phase = 'reveal';
  state.history.push({
    promptId: state.deck[state.round].id,
    matched: state.answers.some((v) => v === null)
      ? null
      : state.answers[0] === state.answers[1],
    skipped,
  });
}
export function settlePlay(input: PlayData, now: number) {
  const state = structuredClone(input);
  if (state.status === 'completed') return state;
  if (now >= (state.startedAt ?? state.createdAt) + 86400000) {
    state.status = 'completed';
    state.finishedAt = now;
    state.answers = [null, null];
    return state;
  }
  if (
    state.status === 'playing' &&
    state.deadline !== null &&
    now >= state.deadline
  ) {
    if (state.gameId === 'secret-mission') {
      for (const m of state.missions)
        if (m.result === null) m.result = 'expired';
      state.status = 'completed';
      state.finishedAt = now;
    } else if (state.gameId === 'same-brain') reveal(state);
  }
  return state;
}
export function applyPlay(
  input: PlayData,
  seat: Seat,
  action: PlayAction,
  now: number,
) {
  const state = settlePlay(input, now);
  if (action.kind === 'sync') return state;
  if (
    state.status === 'completed' &&
    !(state.gameId === 'secret-mission' && action.kind === 'react')
  )
    throw new PlayError('This session has finished. Start a fresh one.', 409);
  if (action.round !== undefined && action.round !== state.round)
    throw new PlayError('This round changed. Refresh and try again.', 409);
  if (action.kind === 'ready') {
    state.ready[seat] = true;
    if (state.ready.every(Boolean) && state.status === 'waiting') {
      state.status = 'playing';
      state.startedAt = now;
      state.deadline =
        state.gameId === 'secret-mission'
          ? now + state.missionHours * 3600000
          : state.gameId === 'same-brain'
            ? now + 20000
            : null;
    }
    return state;
  }
  if (state.status !== 'playing' && action.kind !== 'react')
    throw new PlayError('Wait until both partners are ready.');
  if (state.gameId === 'secret-mission') {
    const own = state.missions[seat],
      other = state.missions[1 - seat];
    if (action.kind === 'react') {
      if (
        !['complete', 'caught'].includes(other.result ?? '') ||
        !['😂', '❤️', '👏', '🙌'].includes(action.reaction ?? '')
      )
        throw new PlayError('React after your partner reveals a mission.');
      other.reaction = action.reaction;
      return state;
    }
    if (own.result !== null)
      throw new PlayError('Your mission is already resolved.');
    if (action.kind === 'accept') own.accepted = true;
    else if (['skip', 'report'].includes(action.kind)) own.result = 'skipped';
    else if (action.kind === 'complete' || action.kind === 'caught') {
      if (!own.accepted) throw new PlayError('Accept your mission first.');
      own.result = action.kind;
    } else throw new PlayError('Unknown mission action.');
    if (state.missions.every((m) => m.result !== null)) {
      state.status = 'completed';
      state.finishedAt = now;
    }
    return state;
  }
  if (action.kind === 'lock') {
    if (state.phase !== 'answer')
      throw new PlayError('The reveal has started.', 409);
    if (state.answers[seat] !== null)
      throw new PlayError('Your choice is already locked.', 409);
    const card = state.deck[state.round];
    if (
      !Number.isInteger(action.choice) ||
      action.choice! < 0 ||
      action.choice! >= card.options.length
    )
      throw new PlayError('Choose one of the listed options.');
    state.answers[seat] = action.choice!;
    if (state.answers.every((v) => v !== null)) reveal(state);
  } else if (action.kind === 'skip' || action.kind === 'report') {
    if (state.phase !== 'answer') throw new PlayError('Go to the next round.');
    state.answers = [null, null];
    reveal(state, true);
  } else if (action.kind === 'next') {
    if (state.phase !== 'reveal')
      throw new PlayError('Wait for both choices or skip this round.');
    if (state.round === state.rounds - 1) {
      state.status = 'completed';
      state.finishedAt = now;
      state.answers = [null, null];
    } else {
      state.round++;
      state.answers = [null, null];
      state.phase = 'answer';
      state.deadline = state.gameId === 'same-brain' ? now + 20000 : null;
    }
  } else throw new PlayError('Unknown game action.');
  return state;
}
export function viewPlay(
  input: PlayData,
  seat: Seat,
  version: number,
  now: number,
): PlayView {
  const state = settlePlay(input, now);
  const isMission = state.gameId === 'secret-mission',
    other = state.missions[1 - seat];
  const partnerResolved = ['complete', 'caught'].includes(other.result ?? '');
  return {
    id: state.id,
    gameId: state.gameId,
    status: state.status,
    ready: state.ready,
    category: state.category,
    round: state.round,
    rounds: state.rounds,
    phase: state.phase,
    card: isMission ? undefined : state.deck[state.round],
    ownChoice: state.answers[seat],
    locked: state.answers.map((v) => v !== null) as [boolean, boolean],
    choices: state.phase === 'reveal' ? state.answers : undefined,
    target: (state.round % 2) as Seat,
    history: state.history,
    ownMission:
      isMission && state.ready[seat] ? state.missions[seat] : undefined,
    partnerMission: isMission && partnerResolved ? other : undefined,
    partnerMissionResolved: partnerResolved,
    missionAccepted: state.missions[seat].accepted,
    missionHours: state.missionHours,
    serverNow: now,
    deadline: state.deadline,
    createdAt: state.createdAt,
    startedAt: state.startedAt,
    finishedAt: state.finishedAt,
    version,
  };
}
