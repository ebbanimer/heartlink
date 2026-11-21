import { readFileSync, existsSync } from 'node:fs';
export function loadServerEnv() {
  const result = {};
  for (const file of ['.dev.vars', '.env.server'])
    if (existsSync(file))
      for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const match = line.match(/^([A-Z_]+)=(.*)$/);
        if (match)
          result[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, '$2');
      }
  for (const name of [
    'DATABASE_URL',
    'DATABASE_CA_FILE',
    'VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'VAPID_SUBJECT',
  ])
    if (process.env[name]) result[name] = process.env[name];
  return result;
}
export function databaseConfig(env) {
  if (
    !env.DATABASE_URL ||
    /YOUR_PASSWORD|PROJECT_REF|YOUR_HOST/.test(env.DATABASE_URL)
  )
    throw Error(
      'Fill DATABASE_URL in .env.server first. See SUPABASE-SETUP.md.',
    );
  let url;
  try {
    url = new URL(env.DATABASE_URL);
  } catch {
    throw Error('DATABASE_URL must be a complete Postgres connection URL.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    !url.password
  )
    throw Error('Check the database URL, including its encoded password.');
  for (const key of ['ssl', 'sslmode', 'sslrootcert', 'sslcert', 'sslkey'])
    url.searchParams.delete(key);
  return {
    url: url.toString(),
    options: {
      prepare: false,
      max: 1,
      connect_timeout: 15,
      idle_timeout: 5,
      ssl: env.DATABASE_CA_FILE
        ? {
            rejectUnauthorized: true,
            ca: readFileSync(env.DATABASE_CA_FILE, 'utf8'),
          }
        : 'verify-full',
      onnotice: () => {},
    },
  };
}

export function passwordUrl(template, password) {
  let url;
  try {
    url = new URL(template);
  } catch {
    throw Error('Use the complete Supabase Postgres pooler URI.');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    !password
  )
    throw Error('A Postgres URI and database password are required.');
  url.password = encodeURIComponent(password);
  return url.toString();
}
