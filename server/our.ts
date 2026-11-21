import type { Database } from './database';
import type { AffectionStyle } from '../src/app/types';
import { validDate, AFFECTION_STYLES } from '../src/app/calendar';
type Member = { id: string; couple_id: string; seat: number };
export class OurError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function readOur(db: Database, m: Member, day: string) {
  const events = await db
    .prepare(
      'SELECT id,title,kind,date,annual,reminder_days AS reminderDays FROM shared_events WHERE couple_id=? ORDER BY date',
    )
    .bind(m.couple_id)
    .all();
  const photos = await db
    .prepare(
      'SELECT id,caption,date FROM shared_photos WHERE couple_id=? ORDER BY date DESC,id DESC',
    )
    .bind(m.couple_id)
    .all();
  const styles = await db
    .prepare(
      'SELECT members.id,affection.style FROM members LEFT JOIN affection ON members.id=affection.member_id WHERE members.couple_id=?',
    )
    .bind(m.couple_id)
    .all<{ id: string; style: AffectionStyle | null }>();
  const done = await db
    .prepare('SELECT done FROM kindness WHERE couple_id=? AND day=? AND seat=?')
    .bind(m.couple_id, day, m.seat)
    .first<{ done: number }>();
  return {
    events: events.results.map((event) => ({
      ...event,
      annual: !!event.annual,
    })),
    photos: photos.results,
    appreciationStyle:
      styles.results.find((row) => row.id === m.id)?.style ?? 'words',
    partnerAppreciationStyle:
      styles.results.find((row) => row.id !== m.id)?.style ?? undefined,
    kindnessDone: !!done?.done,
  };
}
export async function handleOur(
  path: string,
  method: string,
  body: any,
  db: Database,
  m: Member,
  day: string,
): Promise<any> {
  if (path === '/api/appreciation' && method === 'POST') {
    if (!Object.hasOwn(AFFECTION_STYLES, body.style))
      throw new OurError('Choose an appreciation preference.');
    await db
      .prepare(
        'INSERT INTO affection VALUES(?,?) ON CONFLICT(member_id) DO UPDATE SET style=excluded.style',
      )
      .bind(m.id, body.style)
      .run();
    return { changed: true };
  }
  if (path === '/api/kindness' && method === 'POST') {
    if (body.day !== day) throw new OurError('Refresh today’s reminder.', 409);
    await db
      .prepare(
        'INSERT INTO kindness VALUES(?,?,?,?) ON CONFLICT(couple_id,day,seat) DO UPDATE SET done=excluded.done',
      )
      .bind(m.couple_id, day, m.seat, body.done ? 1 : 0)
      .run();
    return { changed: true };
  }
  if (path === '/api/events' && method === 'POST') {
    if (
      typeof body.title !== 'string' ||
      !body.title.trim() ||
      body.title.length > 100 ||
      ![
        'anniversary',
        'birthday',
        'celebration',
        'date-night',
        'milestone',
      ].includes(body.kind) ||
      typeof body.annual !== 'boolean' ||
      !validDate(body.date) ||
      ![null, 0, 1, 7].includes(body.reminderDays)
    )
      throw new OurError('Check the event title, date and reminder.');
    if (body.id) {
      const result = await db
        .prepare(
          'UPDATE shared_events SET title=?,kind=?,date=?,annual=?,reminder_days=? WHERE id=? AND couple_id=?',
        )
        .bind(
          body.title.trim(),
          body.kind,
          body.date,
          body.annual ? 1 : 0,
          body.reminderDays,
          body.id,
          m.couple_id,
        )
        .run();
      if (!result.meta.changes) throw new OurError('Event not found.', 404);
    } else {
      const result = await db
        .prepare(
          'INSERT INTO shared_events SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM shared_events WHERE couple_id=?)<100',
        )
        .bind(
          crypto.randomUUID(),
          m.couple_id,
          body.title.trim(),
          body.kind,
          body.date,
          body.annual ? 1 : 0,
          body.reminderDays,
          m.couple_id,
        )
        .run();
      if (!result.meta.changes)
        throw new OurError('This space has reached its 100-event limit.');
    }
    return { changed: true };
  }
  if (path === '/api/event-delete' && method === 'POST') {
    await db
      .prepare('DELETE FROM shared_events WHERE id=? AND couple_id=?')
      .bind(body.id ?? '', m.couple_id)
      .run();
    return { changed: true };
  }
  if (path === '/api/photos' && method === 'POST') {
    if (
      typeof body.image !== 'string' ||
      body.image.length > 200000 ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(body.image) ||
      !validDate(body.date) ||
      typeof body.caption !== 'string' ||
      body.caption.length > 120
    )
      throw new OurError('Use a smaller photo and a valid date.');
    let decoded;
    try {
      decoded = atob(body.image.split(',')[1]);
    } catch {
      throw new OurError('Invalid photo.');
    }
    if (!decoded.startsWith('\xff\xd8\xff'))
      throw new OurError('Invalid JPEG photo.');
    const result = await db
      .prepare(
        'INSERT INTO shared_photos SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM shared_photos WHERE couple_id=?)<30',
      )
      .bind(
        crypto.randomUUID(),
        m.couple_id,
        body.caption.trim(),
        body.date,
        body.image,
        m.couple_id,
      )
      .run();
    if (!result.meta.changes)
      throw new OurError(
        'This trial album holds 30 photos. Remove one to add another.',
      );
    return { changed: true };
  }
  if (path.startsWith('/api/photos/') && method === 'GET') {
    const photo = await db
      .prepare('SELECT image FROM shared_photos WHERE id=? AND couple_id=?')
      .bind(path.slice('/api/photos/'.length), m.couple_id)
      .first();
    if (!photo) throw new OurError('Photo not found.', 404);
    return photo;
  }
  if (path === '/api/photo-delete' && method === 'POST') {
    await db
      .prepare('DELETE FROM shared_photos WHERE id=? AND couple_id=?')
      .bind(body.id ?? '', m.couple_id)
      .run();
    return { changed: true };
  }
  return undefined;
}
