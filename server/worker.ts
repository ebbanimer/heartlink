import { connectDatabase } from './postgres';
import type { Database } from './database';
import { readPlays, handlePlay, cleanPlays } from './play';
import { PlayError } from '../src/app/play/engine';
import { readOur, handleOur, OurError } from './our';
import { buildPushPayload } from '@block65/webcrypto-web-push';
import {
  DEFAULT_PREFERENCES,
  DEFAULT_REMINDER,
  EMPTY_GAME,
  type Preferences,
  type GameState,
  type Seat,
} from '../src/app/types';
import {
  dailyQuestion,
  localDay,
  nextGame,
  reminderDue,
} from '../src/app/logic';
interface Env {
  DB: Database;
  DATABASE_URL?: string;
  DATABASE_CA?: string;
  HYPERDRIVE?: { connectionString: string };
  ASSETS: Fetcher;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
}
type Member = { id: string; couple_id: string; seat: Seat; name: string };
class ApiError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
export async function hash(value: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)),
    ),
  )
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
}
function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((n) => n.toString(16).padStart(2, '0'))
    .join('');
}
function text(value: unknown, max = 100) {
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    throw new ApiError('Please check the entered text.');
  return value.trim();
}
function timezone(value: unknown) {
  const zone = text(value, 80);
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone }).format();
  } catch {
    throw new ApiError('Choose a valid time zone.');
  }
  return zone;
}
async function member(request: Request, env: Env) {
  const token =
    request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  if (!/^[a-f0-9]{64}$/.test(token))
    throw new ApiError('Reconnect using your access key.', 401);
  const row = await env.DB.prepare(
    'SELECT id,couple_id,seat,name FROM members WHERE token_hash=?',
  )
    .bind(await hash(token))
    .first<Member>();
  if (!row)
    throw new ApiError(
      'Your connection has expired. Reconnect with your access key.',
      401,
    );
  return row;
}
async function preferences(env: Env, m: Member) {
  const row = await env.DB.prepare('SELECT preferences FROM couples WHERE id=?')
    .bind(m.couple_id)
    .first<{ preferences: string }>();
  if (!row) throw new ApiError('This shared space was removed.', 401);
  return JSON.parse(row.preferences) as Preferences;
}
async function state(env: Env, m: Member) {
  const prefs = await preferences(env, m),
    day = localDay(new Date(), prefs.timezone);
  await env.DB.prepare('INSERT OR IGNORE INTO daily_questions VALUES(?,?,?)')
    .bind(m.couple_id, day, dailyQuestion(day))
    .run();
  const savedQuestion = await env.DB.prepare(
    'SELECT question FROM daily_questions WHERE couple_id=? AND day=?',
  )
    .bind(m.couple_id, day)
    .first<{ question: string }>();
  const members = await env.DB.prepare(
    'SELECT seat,name FROM members WHERE couple_id=? ORDER BY seat',
  )
    .bind(m.couple_id)
    .all();
  const answers = await env.DB.prepare(
    'SELECT seat,text FROM answers WHERE couple_id=? AND day=?',
  )
    .bind(m.couple_id, day)
    .all<{ seat: number; text: string }>();
  const own = answers.results.find((a) => a.seat === m.seat),
    other = answers.results.find((a) => a.seat !== m.seat);
  const discussion = await env.DB.prepare(
    'SELECT done FROM discussions WHERE couple_id=? AND day=?',
  )
    .bind(m.couple_id, day)
    .first<{ done: number }>();
  const game = await env.DB.prepare(
    'SELECT version,data FROM games WHERE couple_id=?',
  )
    .bind(m.couple_id)
    .first<{ version: number; data: string }>();
  const data: GameState = JSON.parse(game!.data);
  if (data.choices.some((c) => c === null)) data.choices[1 - m.seat] = null;
  const reminder = await env.DB.prepare(
    'SELECT enabled,weekday,time,timezone FROM reminders WHERE member_id=?',
  )
    .bind(m.id)
    .first<{
      enabled: number;
      weekday: number;
      time: string;
      timezone: string;
    }>();
  return {
    self: { id: m.id, seat: m.seat, name: m.name },
    members: members.results,
    preferences: prefs,
    day,
    question: savedQuestion!.question,
    answer: own?.text ?? '',
    partnerAnswer: own ? (other?.text ?? null) : null,
    partnerAnswered: !!other,
    discussed: !!discussion?.done,
    game: { version: game!.version, data },
    reminder: reminder
      ? { ...reminder, enabled: !!reminder.enabled }
      : DEFAULT_REMINDER,
    pushPublicKey: env.VAPID_PUBLIC_KEY ?? null,
    ...(await readOur(env.DB, m, day)),
    playSessions: await readPlays(env.DB, m),
  };
}
export function validatePush(value: any) {
  try {
    const url = new URL(value.endpoint);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      ![
        'web.push.apple.com',
        'fcm.googleapis.com',
        'updates.push.services.mozilla.com',
      ].includes(url.hostname)
    )
      throw Error();
    if (
      typeof value.keys?.p256dh !== 'string' ||
      typeof value.keys?.auth !== 'string' ||
      value.keys.p256dh.length > 120 ||
      value.keys.auth.length > 50
    )
      throw Error();
    const decode = (s: string) =>
      Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) =>
        c.charCodeAt(0),
      );
    if (
      decode(value.keys.p256dh).length !== 65 ||
      decode(value.keys.auth).length !== 16
    )
      throw Error();
    return {
      endpoint: url.href,
      keys: { p256dh: value.keys.p256dh, auth: value.keys.auth },
      expirationTime: null,
    };
  } catch {
    throw new ApiError('This notification subscription is invalid.');
  }
}
async function send(env: Env, row: { endpoint: string; data: string }) {
  if (!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY || !env.VAPID_SUBJECT)
    throw new ApiError(
      'Notifications are not configured on the server yet.',
      503,
    );
  const subscription = validatePush(JSON.parse(row.data));
  const payload = await buildPushPayload(
    {
      data: JSON.stringify({
        title: 'Time for us',
        body: 'Ready for a conversation together?',
        url: '/?conversation=1',
      }),
      options: { ttl: 3600 },
    },
    subscription,
    {
      subject: env.VAPID_SUBJECT,
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
    },
  );
  const result = await fetch(subscription.endpoint, {
    ...payload,
    redirect: 'error',
  });
  if (result.status === 404 || result.status === 410) {
    await env.DB.prepare('DELETE FROM subscriptions WHERE endpoint=?')
      .bind(row.endpoint)
      .run();
    return;
  }
  if (!result.ok)
    throw new ApiError(
      'The notification service could not deliver the reminder. Try again.',
      502,
    );
}
export async function handleApi(request: Request, env: Env) {
  const url = new URL(request.url),
    path = url.pathname;
  if (!env.DB)
    throw new ApiError(
      'Shared space is not connected yet. Finish the Supabase setup.',
      503,
    );
  if (
    request.method !== 'GET' &&
    request.headers.get('Origin') &&
    request.headers.get('Origin') !== url.origin
  )
    throw new ApiError('Please open Hartlink directly.', 403);
  if (
    Number(request.headers.get('Content-Length') ?? 0) >
    (path === '/api/photos' ? 220000 : 16000)
  )
    throw new ApiError('Request too large.', 413);
  if (request.method !== 'GET') {
    const ip = await hash(request.headers.get('CF-Connecting-IP') ?? 'local');
    const bucket = Math.floor(Date.now() / 60000),
      key =
        ip + ':' + (path === '/api/create' ? 'create' : 'write') + ':' + bucket;
    const limit = path === '/api/create' ? 5 : 60;
    const rate = await env.DB.prepare(
      'INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=rate_limits.count+1 RETURNING count',
    )
      .bind(key, bucket * 60 + 120)
      .first<{ count: number }>();
    if (rate!.count > limit)
      throw new ApiError('Please wait a minute and try again.', 429);
  }
  let body: any = {};
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method)) {
    if (!request.headers.get('Content-Type')?.includes('application/json'))
      throw new ApiError('JSON request required.', 415);
    const raw = await request.text();
    if (raw.length > (path === '/api/photos' ? 220000 : 16000))
      throw new ApiError('Request too large.', 413);
    try {
      body = JSON.parse(raw);
      if (!body || typeof body !== 'object' || Array.isArray(body))
        throw Error();
    } catch {
      throw new ApiError('Invalid request.');
    }
  }
  if (path === '/api/create' && request.method === 'POST') {
    const name = text(body.name, 40),
      zone = timezone(body.timezone);
    const id = crypto.randomUUID(),
      memberId = crypto.randomUUID(),
      token = secret(),
      invite = secret();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO couples VALUES(?,?,?)').bind(
        id,
        JSON.stringify({ ...DEFAULT_PREFERENCES, timezone: zone }),
        new Date().toISOString(),
      ),
      env.DB.prepare('INSERT INTO members VALUES(?,?,0,?,?)').bind(
        memberId,
        id,
        name,
        await hash(token),
      ),
      env.DB.prepare('INSERT INTO invites VALUES(?,?,?)').bind(
        await hash(invite),
        id,
        Date.now() + 86400000,
      ),
      env.DB.prepare('INSERT INTO games(couple_id,data) VALUES(?,?)').bind(
        id,
        JSON.stringify(EMPTY_GAME()),
      ),
    ]);
    return json({ token, invite }, 201);
  }
  if (path === '/api/join' && request.method === 'POST') {
    const invite = text(body.invite, 64),
      name = text(body.name, 40),
      token = secret(),
      id = crypto.randomUUID();
    if (!/^[a-f0-9]{64}$/.test(invite))
      throw new ApiError('Paste the full invitation link or code.');
    const digest = await hash(invite);
    try {
      const joined = await env.DB.prepare(
        'INSERT INTO members(id,couple_id,seat,name,token_hash) SELECT ?,couple_id,1,?,? FROM invites WHERE token_hash=? AND expires_at>? RETURNING couple_id',
      )
        .bind(id, name, await hash(token), digest, Date.now())
        .first();
      if (!joined)
        throw new ApiError('This invitation expired. Ask for a new one.');
    } catch (error) {
      if (
        error instanceof ApiError ||
        error instanceof OurError ||
        error instanceof PlayError
      )
        throw error;
      throw new ApiError('This invitation has already been used.', 409);
    }
    await env.DB.prepare('DELETE FROM invites WHERE token_hash=?')
      .bind(digest)
      .run();
    return json({ token }, 201);
  }
  const m = await member(request, env);
  if (
    (path === '/api/play' || path === '/api/play-report') &&
    request.method === 'POST'
  ) {
    await handlePlay(path, body, env.DB, m);
    return json(await state(env, m));
  }
  const our = await handleOur(
    path,
    request.method,
    body,
    env.DB,
    m,
    localDay(new Date(), (await preferences(env, m)).timezone),
  );
  if (our !== undefined) return json(our.changed ? await state(env, m) : our);
  if (path === '/api/state' && request.method === 'GET')
    return json(await state(env, m));
  if (path === '/api/invite' && request.method === 'POST') {
    if (m.seat !== 0)
      throw new ApiError(
        'Only the person who created this space can invite a partner.',
        403,
      );
    const count = await env.DB.prepare(
      'SELECT count(*) AS count FROM members WHERE couple_id=?',
    )
      .bind(m.couple_id)
      .first<{ count: number }>();
    if (count!.count >= 2)
      throw new ApiError('Your partner is already connected.', 409);
    const invite = secret();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM invites WHERE couple_id=?').bind(m.couple_id),
      env.DB.prepare('INSERT INTO invites VALUES(?,?,?)').bind(
        await hash(invite),
        m.couple_id,
        Date.now() + 86400000,
      ),
    ]);
    return json({ invite });
  }
  if (path === '/api/preferences' && request.method === 'PATCH') {
    const old = await preferences(env, m);
    const prefs: Preferences = {
      city:
        typeof body.city === 'string'
          ? body.city.trim().slice(0, 100)
          : old.city,
      partnerCity:
        typeof body.partnerCity === 'string'
          ? body.partnerCity.trim().slice(0, 100)
          : old.partnerCity,
      distance:
        typeof body.distance === 'boolean' ? body.distance : old.distance,
      interests: Array.isArray(body.interests)
        ? body.interests
            .filter(
              (v: unknown) =>
                typeof v === 'string' &&
                [
                  'food',
                  'outdoors',
                  'culture',
                  'creative',
                  'playful',
                  'relaxed',
                ].includes(v as string),
            )
            .slice(0, 6)
        : old.interests,
      budget: ['free', 'low', 'medium', 'high', 'any'].includes(body.budget)
        ? body.budget
        : old.budget,
      timezone: body.timezone ? timezone(body.timezone) : old.timezone,
    };
    await env.DB.prepare('UPDATE couples SET preferences=? WHERE id=?')
      .bind(JSON.stringify(prefs), m.couple_id)
      .run();
    return json(await state(env, m));
  }
  if (path === '/api/answer' && request.method === 'POST') {
    const prefs = await preferences(env, m),
      day = localDay(new Date(), prefs.timezone);
    if (body.day !== day)
      throw new ApiError('A new day has started. Refresh your question.', 409);
    await env.DB.prepare(
      'INSERT INTO answers VALUES(?,?,?,?) ON CONFLICT(couple_id,day,seat) DO UPDATE SET text=excluded.text',
    )
      .bind(m.couple_id, day, m.seat, text(body.text, 1200))
      .run();
    return json(await state(env, m));
  }
  if (path === '/api/discussed' && request.method === 'POST') {
    const prefs = await preferences(env, m),
      day = localDay(new Date(), prefs.timezone);
    if (body.day !== day) throw new ApiError('Refresh today’s question.', 409);
    await env.DB.prepare(
      'INSERT INTO discussions VALUES(?,?,?) ON CONFLICT(couple_id,day) DO UPDATE SET done=excluded.done',
    )
      .bind(m.couple_id, day, body.done ? 1 : 0)
      .run();
    return json(await state(env, m));
  }
  if (path === '/api/game' && request.method === 'POST') {
    const count = await env.DB.prepare(
      'SELECT count(*) AS count FROM members WHERE couple_id=?',
    )
      .bind(m.couple_id)
      .first<{ count: number }>();
    if (count!.count < 2) throw new ApiError('Connect your partner to play.');
    const row = await env.DB.prepare(
      'SELECT version,data FROM games WHERE couple_id=?',
    )
      .bind(m.couple_id)
      .first<{ version: number; data: string }>();
    if (body.version !== row!.version)
      throw new ApiError(
        'Your partner just played. Refresh and try again.',
        409,
      );
    let next;
    try {
      next = nextGame(JSON.parse(row!.data), m.seat, body);
    } catch (error) {
      throw new ApiError((error as Error).message);
    }
    const result = await env.DB.prepare(
      'UPDATE games SET data=?,version=version+1 WHERE couple_id=? AND version=?',
    )
      .bind(JSON.stringify(next), m.couple_id, row!.version)
      .run();
    if (!result.meta.changes)
      throw new ApiError('Your partner just played. Try again.', 409);
    return json(await state(env, m));
  }
  if (path === '/api/reminder' && request.method === 'PUT') {
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT)
      throw new ApiError(
        'Notifications are not configured on the server yet.',
        503,
      );
    if (
      !Number.isInteger(body.weekday) ||
      body.weekday < 0 ||
      body.weekday > 6 ||
      !/^([01]\d|2[0-3]):(00|15|30|45)$/.test(body.time)
    )
      throw new ApiError('Choose a weekday and quarter-hour time.');
    const zone = timezone(body.timezone),
      subscription = validatePush(body.subscription);
    const existing = await env.DB.prepare(
      'SELECT member_id FROM subscriptions WHERE endpoint=?',
    )
      .bind(subscription.endpoint)
      .first<{ member_id: string }>();
    if (existing && existing.member_id !== m.id)
      throw new ApiError(
        'This phone already receives another account’s reminders. Disable those first.',
        409,
      );
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO reminders VALUES(?,1,?,?,?) ON CONFLICT(member_id) DO UPDATE SET enabled=1,weekday=excluded.weekday,time=excluded.time,timezone=excluded.timezone',
      ).bind(m.id, body.weekday, body.time, zone),
      env.DB.prepare(
        'INSERT INTO subscriptions VALUES(?,?,?,NULL) ON CONFLICT(endpoint) DO UPDATE SET data=excluded.data',
      ).bind(subscription.endpoint, m.id, JSON.stringify(subscription)),
    ]);
    return json(await state(env, m));
  }
  if (path === '/api/reminder' && request.method === 'DELETE') {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM subscriptions WHERE member_id=?').bind(m.id),
      env.DB.prepare('DELETE FROM reminders WHERE member_id=?').bind(m.id),
    ]);
    return json(await state(env, m));
  }
  if (path === '/api/push-test' && request.method === 'POST') {
    const rows = await env.DB.prepare(
      'SELECT endpoint,data FROM subscriptions WHERE member_id=?',
    )
      .bind(m.id)
      .all<{ endpoint: string; data: string }>();
    if (!rows.results.length)
      throw new ApiError('Enable reminders on this phone first.');
    await Promise.all(rows.results.map((row) => send(env, row)));
    return json({ ok: true });
  }
  if (path === '/api/space' && request.method === 'DELETE') {
    if (body.confirm !== 'DELETE')
      throw new ApiError('Confirm deletion first.');
    await env.DB.prepare('DELETE FROM couples WHERE id=?')
      .bind(m.couple_id)
      .run();
    return json({ ok: true });
  }
  throw new ApiError('Not found.', 404);
}
export async function scheduled(env: Env, now = new Date()) {
  await cleanPlays(env.DB, now.getTime());
  await env.DB.prepare('DELETE FROM rate_limits WHERE expires_at<?')
    .bind(Math.floor(now.getTime() / 1000))
    .run();
  await env.DB.prepare('DELETE FROM invites WHERE expires_at<?')
    .bind(now.getTime())
    .run();
  const rows = await env.DB.prepare(
    'SELECT s.endpoint,s.data,s.last_day,r.weekday,r.time,r.timezone FROM subscriptions s JOIN reminders r ON s.member_id=r.member_id WHERE r.enabled=1',
  ).all<{
    endpoint: string;
    data: string;
    last_day: string | null;
    weekday: number;
    time: string;
    timezone: string;
  }>();
  for (const row of rows.results) {
    if (!reminderDue(now, row)) continue;
    const day = localDay(now, row.timezone);
    const claim = await env.DB.prepare(
      'UPDATE subscriptions SET last_day=? WHERE endpoint=? AND (last_day IS NULL OR last_day<>?)',
    )
      .bind(day, row.endpoint, day)
      .run();
    if (!claim.meta.changes) continue;
    try {
      await send(env, row);
    } catch {
      await env.DB.prepare(
        'UPDATE subscriptions SET last_day=NULL WHERE endpoint=? AND last_day=?',
      )
        .bind(row.endpoint, day)
        .run();
      console.error(
        'Weekly reminder delivery failed; no private content logged.',
      );
    }
  }
}
type RuntimeEnv = Omit<Env, 'DB'> & { DB?: Database };
export default {
  async fetch(request: Request, env: RuntimeEnv) {
    if (!new URL(request.url).pathname.startsWith('/api/'))
      return env.ASSETS.fetch(request);
    let db = env.DB;
    try {
      if (!db) {
        if (!env.HYPERDRIVE && !env.DATABASE_URL)
          throw new ApiError(
            'The Supabase database is not configured yet.',
            503,
          );
        db = connectDatabase(
          env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL!,
          env.DATABASE_CA,
          !!env.HYPERDRIVE,
        );
      }
      return await handleApi(request, { ...env, DB: db });
    } catch (error) {
      if (
        error instanceof ApiError ||
        error instanceof OurError ||
        error instanceof PlayError
      )
        return json({ error: error.message }, error.status);
      console.error(
        'Heartlink database request failed.',
        error instanceof Error
          ? {
              name: error.name,
              code: String(
                (error as Error & { code?: string }).code ?? 'unknown',
              ),
            }
          : 'Unknown error',
      );
      return json(
        {
          error: 'The shared service is unavailable. Please try again shortly.',
        },
        503,
      );
    } finally {
      if (!env.DB) await db?.close?.().catch(() => {});
    }
  },
  scheduled(_event: ScheduledEvent, env: RuntimeEnv, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        let db = env.DB;
        try {
          if (!db) {
            if (!env.HYPERDRIVE && !env.DATABASE_URL) return;
            db = connectDatabase(
              env.HYPERDRIVE?.connectionString ?? env.DATABASE_URL!,
              env.DATABASE_CA,
              !!env.HYPERDRIVE,
            );
          }
          await scheduled({ ...env, DB: db });
        } finally {
          if (!env.DB) await db?.close?.().catch(() => {});
        }
      })(),
    );
  },
};
