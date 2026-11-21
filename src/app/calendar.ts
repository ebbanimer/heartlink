import type { SharedEvent, AffectionStyle } from './types';
export function validDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value + 'T12:00:00Z')) &&
    new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value
  );
}
export function nextOccurrence(event: SharedEvent, today: string) {
  if (!event.annual) return event.date;
  let year = Number(today.slice(0, 4));
  const monthDay = event.date.slice(5);
  const inYear = (y: number) => {
    const date = y + '-' + monthDay;
    return validDate(date) ? date : y + '-02-28';
  };
  let date = inYear(year);
  if (date < today) date = inYear(++year);
  return date;
}
export function upcomingEvents(events: SharedEvent[], today: string) {
  return events
    .map((event) => {
      const next = nextOccurrence(event, today);
      const days = Math.round(
        (Date.parse(next + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) /
          86400000,
      );
      return {
        ...event,
        next,
        days,
        due:
          event.reminderDays !== null &&
          days >= 0 &&
          days <= event.reminderDays,
      };
    })
    .sort(
      (a, b) =>
        (a.days < 0 ? 1 : 0) - (b.days < 0 ? 1 : 0) ||
        a.next.localeCompare(b.next),
    );
}
export const AFFECTION_STYLES: Record<AffectionStyle, string> = {
  words: 'Kind words',
  service: 'Acts of service',
  time: 'Time together',
  gifts: 'Thoughtful gifts',
  touch: 'Affectionate touch',
};
export const AFFECTION_ACTIONS: Record<AffectionStyle, string[]> = {
  words: [
    'Tell your partner one specific thing you appreciate about them.',
    'Send a short note about a favourite memory together.',
  ],
  service: [
    'Take one small task off your partner’s plate today.',
    'Ask which little job would make their day easier.',
  ],
  time: [
    'Give your partner ten minutes of your full attention.',
    'Plan a short walk or a phone call, just for the two of you.',
  ],
  gifts: [
    'Pick a small treat that reminds you of your partner.',
    'Send a photo of something that made you think of them.',
  ],
  touch: [
    'If you’re together, offer a hug and take a moment to reconnect.',
    'Ask your partner what kind of affection would feel good today.',
  ],
};
export function affectionAction(
  style: AffectionStyle | undefined,
  day: string,
  distance: boolean,
) {
  if (distance && style === 'touch')
    return 'Send a warm voice note and plan how you’ll reconnect next time you meet.';
  const actions = AFFECTION_ACTIONS[style ?? 'words'];
  return actions[
    Math.floor(Date.parse(day + 'T12:00:00Z') / 86400000) % actions.length
  ];
}
