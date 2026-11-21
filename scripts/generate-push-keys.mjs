import { generateKeyPairSync } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';
const file = '.dev.vars';
if (existsSync(file)) {
  console.error(
    '.dev.vars already exists. Keep its keys: changing them invalidates existing subscriptions.',
  );
  process.exit(1);
}
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = privateKey.export({ format: 'jwk' });
const publicKey = Buffer.concat([
  Buffer.from([4]),
  Buffer.from(jwk.x, 'base64url'),
  Buffer.from(jwk.y, 'base64url'),
]).toString('base64url');
writeFileSync(
  file,
  `VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${jwk.d}\nVAPID_SUBJECT=https://example.com\n`,
  { mode: 0o600 },
);
console.log(
  'Saved push keys in ignored .dev.vars. Set VAPID_SUBJECT to your Hartlink HTTPS address. Keep the file private and reuse these keys on the server.',
);
