import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { X509Certificate } from 'node:crypto';
const input = process.argv[2];
try {
  if (!input || !existsSync('.env.server')) throw Error();
  const certificate = new X509Certificate(readFileSync(input));
  if (!certificate.ca) throw Error();
  mkdirSync('.secrets', { recursive: true });
  writeFileSync('.secrets/supabase-ca.crt', certificate.toString());
  let source = readFileSync('.env.server', 'utf8');
  const line = 'DATABASE_CA_FILE=.secrets/supabase-ca.crt';
  source = /^#?\s*DATABASE_CA_FILE=.*$/m.test(source)
    ? source.replace(/^#?\s*DATABASE_CA_FILE=.*$/m, line)
    : source.trimEnd() + '\n' + line + '\n';
  writeFileSync('.env.server', source);
  console.log(
    'Project CA configured. TLS verification stays enabled. Run npm run db:diagnose, then npm run db:setup.',
  );
} catch {
  console.error(
    'Certificate not configured. Use: npm run db:certificate -- "PATH-TO-DOWNLOADED-CA". Download the CA from your Supabase dashboard, and make sure .env.server exists.',
  );
  process.exitCode = 1;
}
