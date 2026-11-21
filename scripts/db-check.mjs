import { databaseError } from './db-errors.mjs';
import { verifyDatabaseTls } from './db-network.mjs';
import postgres from 'postgres';
import { databaseConfig, loadServerEnv } from './server-env.mjs';
let sql;
try {
  const config = databaseConfig(loadServerEnv());
  await verifyDatabaseTls(config.url, config.options);
  sql = postgres(config.url, config.options);
  const tables = await sql.unsafe(
    "SELECT c.relname,c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='heartlink' AND c.relkind='r'",
  );
  const expected = [
    'couples',
    'members',
    'invites',
    'answers',
    'discussions',
    'games',
    'reminders',
    'subscriptions',
    'rate_limits',
    'daily_questions',
    'shared_events',
    'shared_photos',
    'affection',
    'kindness',
    'play_sessions',
    'play_events',
    'play_reports',
  ];
  if (expected.some((name) => !tables.some((row) => row.relname === name)))
    throw Error('Missing tables');
  if (tables.some((row) => !row.relrowsecurity)) throw Error('RLS missing');
  const grants = await sql.unsafe(
    "SELECT grantee FROM information_schema.role_table_grants WHERE table_schema='heartlink' AND grantee IN ('anon','authenticated','PUBLIC')",
  );
  if (grants.length) throw Error('Unexpected client access');
  console.log(
    'Supabase connected. All 17 app tables exist, RLS is enabled and browser roles have no table grants.',
  );
} catch (error) {
  console.error(databaseError(error));
  process.exitCode = 1;
} finally {
  await sql?.end({ timeout: 5 });
}
