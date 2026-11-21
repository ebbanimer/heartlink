import { mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { loadServerEnv, databaseConfig } from './server-env.mjs';
const env = loadServerEnv();
databaseConfig(env);
mkdirSync('.local', { recursive: true });
const file = '.local/database-secret-' + randomUUID() + '.json';
try {
  writeFileSync(file, JSON.stringify({ DATABASE_URL: env.DATABASE_URL }), {
    mode: 0o600,
  });
  const result = spawnSync(
    process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', 'secret', 'bulk', file],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) process.exitCode = result.status ?? 1;
  else
    console.log(
      'Server database secret installed. No database credential is sent to the browser.',
    );
} finally {
  unlinkSync(file);
}
