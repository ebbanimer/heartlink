import postgres from 'postgres';
import { databaseConfig, loadServerEnv } from './server-env.mjs';
import { verifyDatabaseTls } from './db-network.mjs';
import { databaseError } from './db-errors.mjs';
let sql;
try {
  const config = databaseConfig(loadServerEnv());
  await verifyDatabaseTls(config.url, config.options);
  console.log('Pooler network and TLS certificate verification: passed.');
  sql = postgres(config.url, config.options);
  await sql.unsafe('SELECT 1');
  console.log('Database authentication: passed. No data was changed.');
} catch (error) {
  console.error(databaseError(error));
  process.exitCode = 1;
} finally {
  await sql?.end({ timeout: 2 });
}
