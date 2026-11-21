import questions from './content/questions.json';
import matches from './content/matches.json';
import type { GameState, Seat } from './types';
export { questions, matches };
export function localDay(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const p = (key: string) => parts.find((p) => p.type === key)!.value;
  return `${p('year')}-${p('month')}-${p('day')}`;
}
export function dailyQuestion(day: string) {
  return questions[
    Math.floor(Date.parse(day + 'T12:00:00Z') / 86400000) % questions.length
  ];
}
export function winner(board: (Seat | null)[]): Seat | null {
  for (const [a, b, c] of [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ])
    if (board[a] !== null && board[a] === board[b] && board[a] === board[c])
      return board[a];
  return null;
}
export function nextGame(
  state: GameState,
  seat: Seat,
  action: { kind: string; cell?: number; choice?: number },
): GameState {
  const next = structuredClone(state);
  if (action.kind === 'move') {
    if (winner(next.board) !== null || next.board.every((c) => c !== null))
      throw Error('Start a new round.');
    if (next.board.filter((c) => c !== null).length % 2 !== seat)
      throw Error('Wait for your partner’s turn.');
    if (
      !Number.isInteger(action.cell) ||
      action.cell! < 0 ||
      action.cell! > 8 ||
      next.board[action.cell!] !== null
    )
      throw Error('Choose an empty square.');
    next.board[action.cell!] = seat;
  } else if (action.kind === 'reset') {
    if (winner(next.board) === null && next.board.some((c) => c === null))
      throw Error('Finish this round first.');
    next.board = Array(9).fill(null);
  } else if (action.kind === 'choose') {
    if (action.choice !== 0 && action.choice !== 1)
      throw Error('Choose one option.');
    if (next.choices[seat] !== null) throw Error('Your choice is saved.');
    next.choices[seat] = action.choice;
  } else if (action.kind === 'next') {
    if (next.choices.some((c) => c === null))
      throw Error('Wait for both choices.');
    next.round++;
    next.choices = [null, null];
  } else throw Error('Unknown game action.');
  return next;
}
export function reminderDue(
  now: Date,
  reminder: { weekday: number; time: string; timezone: string },
) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: reminder.timezone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const p = (key: string) => parts.find((p) => p.type === key)!.value;
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(
    p('weekday'),
  );
  const [hour, minute] = reminder.time.split(':').map(Number);
  const delta =
    Number(p('hour')) * 60 + Number(p('minute')) - hour * 60 - minute;
  return weekday === reminder.weekday && delta >= 0 && delta < 60;
}
