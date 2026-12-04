import type { Database } from './database';
import { performances } from '../src/app/play/content';
import {
  createPlay,
  applyPlay,
  settlePlay,
  viewPlay,
  PlayError,
} from '../src/app/play/engine';
import type { PlayData, PlayAction } from '../src/app/play/types';
import type { Seat } from '../src/app/types';
type Member = { id: string; couple_id: string; seat: Seat };
type Row = { id: string; version: number; data: string; game_id: string };
export async function readPlays(db: Database, m: Member, now = Date.now()) {
  await db
    .prepare('DELETE FROM play_sessions WHERE couple_id=? AND expires_at<=?')
    .bind(m.couple_id, now)
    .run();
  const rows = await db
    .prepare(
      'SELECT id,version,data,game_id FROM play_sessions WHERE couple_id=?',
    )
    .bind(m.couple_id)
    .all<Row>();
  return rows.results.map((row) =>
    viewPlay(JSON.parse(row.data), m.seat, row.version, now),
  );
}
export async function handlePlay(
  path: string,
  body: any,
  db: Database,
  m: Member,
  now = Date.now(),
) {
  if (path === '/api/play-report') {
    const card = performances.find(
      (p) => p.id === body.promptId && p.version === body.version,
    );
    if (!card) throw new PlayError('Unknown challenge.');
    await db
      .prepare('INSERT INTO play_reports VALUES(?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), m.couple_id, m.id, card.id, card.version, now)
      .run();
    return true;
  }
  if (path !== '/api/play') return false;
  if (body.kind === 'delete') {
    const row = await db
      .prepare(
        'SELECT id,version,data,game_id FROM play_sessions WHERE couple_id=? AND id=?',
      )
      .bind(m.couple_id, body.sessionId ?? '')
      .first<Row>();
    const deleted = await db
      .prepare('DELETE FROM play_sessions WHERE couple_id=? AND id=?')
      .bind(m.couple_id, body.sessionId ?? '')
      .run();
    if (row && deleted.meta.changes)
      await log(
        db,
        m,
        row.id,
        settlePlay(JSON.parse(row.data), now).status === 'completed'
          ? 'delete'
          : 'abandon',
        now,
      );
    return true;
  }
  if (body.kind === 'start') {
    const count = await db
      .prepare('SELECT count(*) AS count FROM members WHERE couple_id=?')
      .bind(m.couple_id)
      .first<{ count: number }>();
    if (count!.count !== 2)
      throw new PlayError(
        'Connect your partner before starting a two-phone game.',
      );
    const old = await db
      .prepare(
        'SELECT id,version,data,game_id FROM play_sessions WHERE couple_id=? AND game_id=?',
      )
      .bind(m.couple_id, body.gameId)
      .first<Row>();
    if (old && settlePlay(JSON.parse(old.data), now).status !== 'completed')
      throw new PlayError(
        'A session is already open. Continue it or end it first.',
        409,
      );
    const next = createPlay(body.gameId, body.category, now, {
      excludeIds: old
        ? (JSON.parse(old.data) as PlayData).deck.map((card) => card.id)
        : [],
      missionHours: body.missionHours,
      custom: body.custom,
    });
    let changes = 0;
    if (old) {
      const result = await db
        .prepare(
          'UPDATE play_sessions SET id=?,version=0,data=?,expires_at=? WHERE couple_id=? AND game_id=? AND version=? AND id=?',
        )
        .bind(
          next.id,
          JSON.stringify(next),
          now + 86400000,
          m.couple_id,
          next.gameId,
          old.version,
          old.id,
        )
        .run();
      changes = result.meta.changes;
    } else {
      const result = await db
        .prepare('INSERT OR IGNORE INTO play_sessions VALUES(?,?,?,0,?,?)')
        .bind(
          m.couple_id,
          next.gameId,
          next.id,
          JSON.stringify(next),
          now + 86400000,
        )
        .run();
      changes = result.meta.changes;
    }
    if (!changes)
      throw new PlayError(
        'Your partner just opened a session. Refresh to join.',
        409,
      );
    await log(db, m, next.id, 'start', now);
    if (old) await log(db, m, next.id, 'rematch', now);
    return true;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await db
      .prepare(
        'SELECT id,version,data,game_id FROM play_sessions WHERE couple_id=? AND id=?',
      )
      .bind(m.couple_id, body.sessionId ?? '')
      .first<Row>();
    if (!row) throw new PlayError('This session was removed or expired.', 404);
    const old = JSON.parse(row.data) as PlayData;
    if (body.round !== old.round)
      throw new PlayError('This round changed. Refresh and try again.', 409);
    const next = applyPlay(old, m.seat, body as PlayAction, now);
    const result = await db
      .prepare(
        'UPDATE play_sessions SET data=?,version=version+1,expires_at=? WHERE couple_id=? AND id=? AND version=?',
      )
      .bind(
        JSON.stringify(next),
        (next.startedAt ?? next.createdAt) + 86400000,
        m.couple_id,
        row.id,
        row.version,
      )
      .run();
    if (!result.meta.changes) continue;
    if (body.kind === 'report') {
      const card =
        old.gameId === 'secret-mission'
          ? old.missions[m.seat].card
          : old.deck[old.round];
      await db
        .prepare('INSERT INTO play_reports VALUES(?,?,?,?,?,?)')
        .bind(
          crypto.randomUUID(),
          m.couple_id,
          m.id,
          card.id,
          card.version,
          now,
        )
        .run();
    }
    if (body.kind !== 'sync')
      await log(
        db,
        m,
        row.id,
        old.status !== 'completed' && next.status === 'completed'
          ? 'completed'
          : body.kind,
        now,
      );
    return true;
  }
  throw new PlayError('Your partner just played. Refresh and try again.', 409);
}
async function log(
  db: Database,
  m: Member,
  sessionId: string,
  kind: string,
  now: number,
) {
  await db
    .prepare('INSERT INTO play_events VALUES(?,?,?,?,?,?)')
    .bind(crypto.randomUUID(), m.couple_id, sessionId, m.id, kind, now)
    .run();
}
export async function cleanPlays(db: Database, now: number) {
  await db
    .prepare('DELETE FROM play_sessions WHERE expires_at<=?')
    .bind(now)
    .run();
  await db
    .prepare('DELETE FROM play_events WHERE at<?')
    .bind(now - 30 * 86400000)
    .run();
}
