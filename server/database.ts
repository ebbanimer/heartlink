export interface Statement {
  bind(...values: unknown[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown[]>;
  close?: () => Promise<void>;
}
export type QueryResult = { rows: Record<string, unknown>[]; count: number };
export interface Executor {
  query(sql: string, values: unknown[]): Promise<QueryResult>;
  transaction<T>(task: (tx: Executor) => Promise<T>): Promise<T>;
}
const TABLES = [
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
export function postgresQuery(input: string) {
  let sql = input.trim().replace(/;$/, '');
  const ignored = /^INSERT OR IGNORE /i.test(sql);
  sql = sql.replace(/^INSERT OR IGNORE /i, 'INSERT ');
  sql = sql.replace(
    new RegExp(
      '\\b(FROM|JOIN|INTO|UPDATE)\\s+(' + TABLES.join('|') + ')\\b',
      'gi',
    ),
    (_, keyword, table) => keyword + ' heartlink.' + table.toLowerCase(),
  );
  let count = 0;
  sql = sql.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\?/g, (token) =>
    token === '?' ? '$' + ++count : token,
  );
  if (ignored) {
    const at = sql.search(/\bRETURNING\b/i);
    sql =
      at < 0
        ? sql + ' ON CONFLICT DO NOTHING'
        : sql.slice(0, at) + ' ON CONFLICT DO NOTHING ' + sql.slice(at);
  }
  return { sql, count };
}
function rowValues(row: Record<string, unknown>) {
  const result = { ...row };
  for (const name of ['count', 'n', 'expires_at', 'at'])
    if (
      typeof result[name] === 'string' &&
      /^\d+$/.test(result[name] as string)
    ) {
      const value = Number(result[name]);
      if (Number.isSafeInteger(value)) result[name] = value;
    }
  return result;
}
class PgStatement implements Statement {
  constructor(
    readonly executor: Executor,
    readonly sql: string,
    readonly values: unknown[] = [],
  ) {}
  bind(...values: unknown[]) {
    return new PgStatement(this.executor, this.sql, values);
  }
  async execute(executor = this.executor) {
    const query = postgresQuery(this.sql);
    if (query.count !== this.values.length)
      throw Error('SQL parameter count mismatch.');
    return executor.query(query.sql, this.values);
  }
  async first<T = Record<string, unknown>>() {
    const result = await this.execute();
    return result.rows[0] ? (rowValues(result.rows[0]) as T) : null;
  }
  async all<T = Record<string, unknown>>() {
    const result = await this.execute();
    return { results: result.rows.map(rowValues) as T[] };
  }
  async run() {
    const result = await this.execute();
    return { meta: { changes: result.count } };
  }
}
export function postgresDatabase(
  executor: Executor,
  close?: () => Promise<void>,
): Database {
  return {
    prepare: (sql) => new PgStatement(executor, sql),
    batch: (statements) =>
      executor.transaction(async (tx) => {
        const result = [];
        for (const statement of statements) {
          if (!(statement instanceof PgStatement))
            throw Error('Invalid database statement.');
          result.push(await statement.execute(tx));
        }
        return result;
      }),
    close,
  };
}
