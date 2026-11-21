import { spawnSync } from 'node:child_process';
for (const args of [
  ['node_modules/typescript/bin/tsc', '--noEmit'],
  ['node_modules/typescript/bin/tsc', '-p', 'server/tsconfig.json'],
  ['node_modules/vite/bin/vite.js', 'build'],
  ['scripts/db-migrate.mjs'],
  ['node_modules/wrangler/bin/wrangler.js', 'deploy'],
]) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
