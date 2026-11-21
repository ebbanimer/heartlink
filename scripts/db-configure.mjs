import {
  copyFileSync,
  constants,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { passwordUrl } from './server-env.mjs';
if (existsSync('.env.server')) {
  console.log(
    '.env.server already exists and was kept unchanged. Edit it locally to change the connection.',
  );
  process.exit(0);
}
if (!process.stdin.isTTY || !process.stdout.isTTY) {
  copyFileSync('.env.server.example', '.env.server', constants.COPYFILE_EXCL);
  console.log(
    'Template created. Fill .env.server locally using SUPABASE-SETUP.md; never paste its contents in chat.',
  );
  process.exit(0);
}
const readline = createInterface({
  input: process.stdin,
  output: process.stdout,
});
const template = (
  await readline.question(
    'Supabase Transaction pooler URI (leave the password placeholder in it): ',
  )
).trim();
readline.close();
function hiddenPassword() {
  return new Promise((resolve, reject) => {
    let password = '';
    const input = process.stdin,
      wasRaw = input.isRaw;
    process.stdout.write('Database password (hidden): ');
    input.setRawMode(true);
    input.resume();
    function cleanup() {
      input.off('data', read);
      input.setRawMode(!!wasRaw);
      input.pause();
      process.stdout.write('\n');
    }
    function read(chunk) {
      for (const char of chunk.toString()) {
        if (char === '\u0003') {
          cleanup();
          reject(Error('Cancelled.'));
          return;
        }
        if (char === '\r' || char === '\n') {
          cleanup();
          resolve(password);
          return;
        }
        if (char === '\u007f' || char === '\b') {
          if (password) {
            password = password.slice(0, -1);
            process.stdout.write('\b \b');
          }
        } else if (char.charCodeAt(0) >= 32) {
          password += char;
          process.stdout.write('*');
        }
      }
    }
    input.on('data', read);
  });
}
try {
  passwordUrl(template, 'placeholder');
  const password = await hiddenPassword(),
    url = passwordUrl(template, password);
  const source = readFileSync('.env.server.example', 'utf8').replace(
    /^DATABASE_URL=.*$/m,
    () => 'DATABASE_URL=' + url,
  );
  writeFileSync('.env.server', source, { flag: 'wx', mode: 0o600 });
  console.log(
    'Saved the private server connection. Run npm run db:setup, then npm run db:check.',
  );
} catch {
  console.error(
    'Configuration cancelled or invalid. No password printed. See SUPABASE-SETUP.md.',
  );
  process.exitCode = 1;
}
