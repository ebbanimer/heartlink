const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('database URL handling requires a real server credential and cannot downgrade TLS through URL options', async () => {
  const { databaseConfig } = await import('../scripts/server-env.mjs');
  assert.throws(() => databaseConfig({}), /DATABASE_URL/);
  assert.throws(
    () =>
      databaseConfig({
        DATABASE_URL:
          'postgresql://postgres.PROJECT_REF:YOUR_PASSWORD@YOUR_HOST:6543/postgres',
      }),
    /DATABASE_URL/,
  );
  const result = databaseConfig({
    DATABASE_URL:
      'postgresql://test:fake%40password@example.invalid:6543/postgres?sslmode=disable',
  });
  assert.equal(result.options.prepare, false);
  assert.equal(result.options.ssl, 'verify-full');
  assert.equal(new URL(result.url).searchParams.has('sslmode'), false);
});
test('all current app imports resolve without depending on the retired prototype tree or server secrets', () => {
  const root = path.resolve(__dirname, '..'),
    seen = new Set();
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const source = fs.readFileSync(file, 'utf8');
    assert.ok(!file.startsWith(path.join(root, 'server')));
    for (const match of source.matchAll(
      /(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g,
    )) {
      const base = path.resolve(path.dirname(file), match[1]);
      const found = [
        base,
        base + '.ts',
        base + '.tsx',
        base + '.json',
        base + '.css',
        path.join(base, 'index.ts'),
      ].find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
      assert.ok(found, 'Unresolved ' + match[1]);
      if (/\.(tsx?|css)$/.test(found)) visit(found);
    }
  }
  visit(path.join(root, 'src/main.tsx'));
  for (const file of fs.readdirSync(path.join(root, 'src/app'))) {
    if (/\.(tsx?|css)$/.test(file))
      assert.ok(
        seen.has(path.join(root, 'src/app', file)),
        'Unused app source ' + file,
      );
  }
  assert.ok(!fs.existsSync(path.join(root, 'src/components')));
  assert.ok(!fs.existsSync(path.join(root, 'src/constants')));
});

test('the local setup helper correctly encodes reserved characters and Unicode in database passwords', async () => {
  const { passwordUrl } = await import('../scripts/server-env.mjs');
  const password = 'test@:/%?$#&å';
  const value = new URL(
    passwordUrl(
      'postgresql://postgres.project:PLACEHOLDER@example.invalid:6543/postgres',
      password,
    ),
  );
  assert.equal(decodeURIComponent(value.password), password);
  assert.equal(value.hostname, 'example.invalid');
  assert.throws(() => passwordUrl('https://example.invalid', 'test'));
});
