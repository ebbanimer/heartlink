import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { loadServerEnv } from './server-env.mjs';
const address = process.argv[2];
try {
  if (new URL(address).protocol !== 'https:') throw Error();
} catch {
  console.error(
    'Usage: npm run push:publish -- https://YOUR-HEARTLINK-ADDRESS',
  );
  process.exit(1);
}
const env = loadServerEnv();
if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
  console.error('Run npm run push:keys first.');
  process.exit(1);
}
const vars = {
  VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: new URL(address).origin,
};
mkdirSync('.local', { recursive: true });
const file = '.local/push-secrets-' + randomUUID() + '.json';
try {
  writeFileSync(file, JSON.stringify(vars), { mode: 0o600 });
  const result = spawnSync(
    process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', 'secret', 'bulk', file],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) process.exitCode = result.status ?? 1;
  else
    console.log(
      'Push keys installed. Open Our in the installed iPhone app to enable a reminder.',
    );
} finally {
  unlinkSync(file);
}
