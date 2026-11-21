const { DatabaseSync } = require('node:sqlite');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const { loadTypeScript } = require('./loadTypeScript.cjs');
const worker = loadTypeScript(
  path.resolve(__dirname, '../../server/worker.ts'),
);
function fixture() {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync(
    path.resolve(__dirname, '../../server/local-schema'),
  )
    .filter((file) => file.endsWith('.sql'))
    .sort())
    db.exec(
      readFileSync(
        path.resolve(__dirname, '../../server/local-schema', file),
        'utf8',
      ),
    );
  function prepare(sql) {
    let values = [];
    return {
      bind(...args) {
        values = args;
        return this;
      },
      async first() {
        return db.prepare(sql).get(...values) ?? null;
      },
      async all() {
        return { results: db.prepare(sql).all(...values) };
      },
      async run() {
        const result = db.prepare(sql).run(...values);
        return { meta: { changes: Number(result.changes) } };
      },
      execute() {
        return db.prepare(sql).run(...values);
      },
    };
  }
  const env = {
    DB: {
      prepare,
      async batch(items) {
        db.exec('BEGIN');
        try {
          const results = items.map((item) => item.execute());
          db.exec('COMMIT');
          return results;
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      },
    },
    ASSETS: { fetch: async () => new Response('asset') },
  };
  async function api(
    route,
    token = '',
    body,
    method = body === undefined ? 'GET' : 'POST',
    extra = {},
  ) {
    const response = await worker.default.fetch(
      new Request('https://hartlink.test/api/' + route, {
        method,
        headers: {
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...extra,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      env,
    );
    return { status: response.status, data: await response.json() };
  }
  async function pair() {
    const a = (
      await api('create', '', { name: 'Alex', timezone: 'Europe/Paris' })
    ).data;
    const b = (await api('join', '', { name: 'Sam', invite: a.invite })).data;
    return [a, b];
  }
  return { db, env, api, pair };
}

module.exports = { fixture };
