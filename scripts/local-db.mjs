import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
export function localDatabase(filename) {
  const db = new DatabaseSync(filename);
  db.exec(
    'PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)',
  );
  for (const name of readdirSync('server/local-schema')
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    if (db.prepare('SELECT name FROM local_migrations WHERE name=?').get(name))
      continue;
    db.exec('BEGIN');
    try {
      db.exec(readFileSync('server/local-schema/' + name, 'utf8'));
      db.prepare('INSERT INTO local_migrations VALUES(?)').run(name);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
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
  return {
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
    close: () => db.close(),
  };
}
