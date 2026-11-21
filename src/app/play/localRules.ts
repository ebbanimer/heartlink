import type { Seat } from '../types';
export type Tap = {
  seat: Seat;
  kind: 'correct' | 'early' | 'decoy';
  at: number;
};
export function judgeTaps(taps: Tap[]) {
  const sorted = [...taps].sort((a, b) => a.at - b.at);
  if (!sorted.length) return { winner: null, reason: 'tie' } as const;
  const first = sorted[0],
    other = sorted.find((t) => t.seat !== first.seat);
  if (
    other &&
    Math.abs(other.at - first.at) <= 25 &&
    (other.kind === 'correct') === (first.kind === 'correct')
  )
    return { winner: null, reason: 'tie' } as const;
  if (first.kind !== 'correct')
    return { winner: (1 - first.seat) as Seat, reason: first.kind };
  return { winner: first.seat, reason: 'correct' } as const;
}
export function targetSlots(
  random: () => number = Math.random,
): [number, number] {
  return [Math.floor(random() * 6), Math.floor(random() * 6)];
}
export function matchWinner(
  scores: [number, number],
  bestOf: 5 | 7,
): Seat | null {
  const needed = Math.ceil(bestOf / 2);
  return scores[0] >= needed ? 0 : scores[1] >= needed ? 1 : null;
}
