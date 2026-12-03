# Heartlink

Daily questions, appreciation reminders, date ideas, conversation cards, games and a private shared space for two partners.

## Start here

- [Supabase setup](SUPABASE-SETUP.md): create the project, configure the private connection and apply database scripts.
- [iPhone installation](INSTALL-IPHONE.md): deploy, pair the phones and enable reminders.
- [Games](docs/games.md): controls, editable content and privacy.
- [Data model](docs/data-model.md): current tables and access model.

## Development

    npm install
    npm run build
    npm run dev:server

Open http://127.0.0.1:8787. Without a Supabase connection this uses local SQLite demo data. With DATABASE_URL in .env.server it uses real Supabase data; the terminal labels the active mode. For frontend hot reload, also run npm run dev and open http://localhost:5173.

Start Heartlink.cmd builds and starts the complete development server on Windows. In WebStorm, open this folder containing package.json.

## Useful commands

    npm run db:configure
    npm run db:setup
    npm run db:check
    npm run cloud:login
    npm run deploy
    npm run db:publish

See SUPABASE-SETUP.md before running the database commands. No database password belongs in browser code.

    npm test
    npm run typecheck
    npm run typecheck:server
    npm run format:check
    npm run build:standalone

The last command updates ../Heartlink.html as a one-device preview. It cannot sync two phones or send notifications.

## Structure

    src/app/                 Current React app
      content/               Daily and conversation questions
      play/                  Game screens, rules and content
      lib/                   Image helper
      theme.ts, theme.css    Persistent light/dark/system preference and palette
      styles.css             Layout and component styling
    server/                  API, Postgres adapter and notification scheduler
      local-schema/          SQLite schema for offline demos/tests only
    supabase/migrations/     Production Postgres migrations
    scripts/                 Setup, development and deployment tools
    tests/                   Current app, game, Postgres and theme checks
    public/                  Manifest, service worker, icons and startup theme

UI text is in src/app/copy.ts, ourCopy.ts and play/copy.ts. Appearance is in the header and Our → Appearance; system mode follows the device setting.

Supabase Postgres holds production data. Cloudflare hosts the app/API and runs scheduled push notifications. Existing private device keys and partner invitations remain the identity model; these scripts do not enable Supabase Auth. The Worker name is heartlink; existing browser storage keys are retained for continuity.

## Cleanup

Retired prototype source, obsolete D1 setup, old launchers, the unused importer and legacy-only tests were removed. A source backup is outside the project at ../../work/heartlink-before-cleanup-20261121.zip. Local demo data, IDE settings and browser storage were preserved. Existing old previews outside this source folder were left intact; the build now produces only Heartlink.html.
