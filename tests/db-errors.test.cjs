const { test } = require('node:test');
const assert = require('node:assert/strict');
test('database errors identify certificate, auth and network failures without echoing credentials', async () => {
  const { databaseError } = await import('../scripts/db-errors.mjs');
  const secret = 'postgresql://user:NEVER-PRINT@example.invalid/db';
  for (const code of [
    'SELF_SIGNED_CERT_IN_CHAIN',
    '28P01',
    'CONNECT_TIMEOUT',
    'UNKNOWN',
  ]) {
    const text = databaseError({ code, message: secret });
    assert.ok(!text.includes('NEVER-PRINT'));
    assert.ok(!text.includes(secret));
  }
  assert.match(
    databaseError({ code: 'SELF_SIGNED_CERT_IN_CHAIN' }),
    /db:certificate/,
  );
  assert.match(databaseError({ code: '28P01' }), /authentication/i);
  assert.match(databaseError({ code: 'CONNECT_TIMEOUT' }), /network/i);
});

test('Supabase tenant/user-not-found variants point to project status without echoing the private login', async () => {
  const { databaseError } = await import('../scripts/db-errors.mjs');
  for (const message of [
    '(ENOTFOUND) tenant/user PRIVATE-LOGIN not found',
    'Tenant or user not found',
  ]) {
    const result = databaseError({ code: 'XX000', message });
    assert.match(result, /project is paused/i);
    assert.match(result, /Transaction pooler/);
    assert.ok(!result.includes('PRIVATE-LOGIN'));
  }
});
