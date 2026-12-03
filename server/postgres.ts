import postgres from 'postgres';
import { postgresDatabase, type Executor } from './database';
export function connectDatabase(
  connectionString: string,
  ca?: string,
  hyperdrive = false,
) {
  const url = new URL(connectionString);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    !url.password
  )
    throw Error('Configure the server-only Supabase database URL.');
  for (const key of ['sslmode', 'ssl', 'sslrootcert', 'sslcert', 'sslkey'])
    url.searchParams.delete(key);
  const sql = postgres(url.toString(), {
    prepare: hyperdrive,
    fetch_types: false,
    max: 1,
    connect_timeout: 10,
    idle_timeout: 5,
    // Hyperdrive handles verified TLS to Supabase using its uploaded CA.
    // Its Worker binding is a private in-runtime connection.
    ...(hyperdrive
      ? {}
      : {
          ssl: ca ? { rejectUnauthorized: true, ca } : ('verify-full' as const),
        }),
    onnotice: () => {},
  });
  const executor = (client: any): Executor => ({
    async query(query, values) {
      const result = await client.unsafe(query, values, {
        prepare: hyperdrive,
      });
      return {
        rows: Array.from(result) as Record<string, unknown>[],
        count: Number(result.count ?? result.length),
      };
    },
    transaction: (task) => client.begin((tx: any) => task(executor(tx))),
  });
  return postgresDatabase(executor(sql), () => sql.end({ timeout: 5 }));
}
