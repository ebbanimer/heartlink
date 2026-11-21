import { databaseError } from './db-errors.mjs';
import { verifyDatabaseTls } from './db-network.mjs';
import postgres from 'postgres';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { databaseConfig, loadServerEnv } from './server-env.mjs';
export async function migrate(sql) {
  const applied = [];
  await sql.begin(async (tx) => {
    await tx.unsafe('SELECT pg_advisory_xact_lock(701421123)');
    await tx.unsafe('CREATE SCHEMA IF NOT EXISTS heartlink');
    await tx.unsafe(
      'CREATE TABLE IF NOT EXISTS heartlink.schema_migrations(version TEXT PRIMARY KEY,checksum TEXT NOT NULL,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())',
    );
    await tx.unsafe(
      'ALTER TABLE heartlink.schema_migrations ENABLE ROW LEVEL SECURITY',
    );
    await tx.unsafe('REVOKE ALL ON SCHEMA heartlink FROM PUBLIC');
    await tx.unsafe('REVOKE ALL ON heartlink.schema_migrations FROM PUBLIC');
    for (const file of readdirSync('supabase/migrations')
      .filter((file) => /^\d+_[a-z0-9_-]+\.sql$/.test(file))
      .sort()) {
      const source = readFileSync('supabase/migrations/' + file, 'utf8')
          .replace(/\r\n/g, '\n')
          .replace(/^\uFEFF/, ''),
        checksum = createHash('sha256').update(source).digest('hex');
      const previous = await tx.unsafe(
        'SELECT checksum FROM heartlink.schema_migrations WHERE version=$1',
        [file],
      );
      if (previous.length) {
        if (previous[0].checksum !== checksum)
          throw Error('An applied migration changed: ' + file);
        continue;
      }
      await tx.unsafe(source);
      await tx.unsafe(
        'INSERT INTO heartlink.schema_migrations(version,checksum) VALUES($1,$2)',
        [file, checksum],
      );
      applied.push(file);
    }
  });
  for (const file of applied) console.log('Applied ' + file);
  return applied.length;
}
if (process.argv[1]?.endsWith('db-migrate.mjs')) {
  let sql;
  try {
    const config = databaseConfig(loadServerEnv());
    await verifyDatabaseTls(config.url, config.options);
    sql = postgres(config.url, config.options);
    const count = await migrate(sql);
    console.log('Supabase schema ready. New migrations: ' + count);
  } catch (error) {
    console.error(databaseError(error));
    process.exitCode = 1;
  } finally {
    await sql?.end({ timeout: 5 });
  }
}
