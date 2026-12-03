# Supabase setup for Heartlink

You need one Supabase project. Cloudflare can keep hosting the app and notifications; Supabase replaces the production D1 database. The server connection is never sent to an iPhone.

## 1. Create the project

Open https://supabase.com/dashboard and create a project in a region near you. Save its database password privately and wait until it is ready.

Open Connect and choose Transaction pooler. Copy the Postgres URI with its password placeholder still present. Use this pooler URI, not the public project HTTPS URL, anon key or service-role key. The shared transaction pooler normally uses port 6543 and supports IPv4; the app disables prepared statements for it.

## 2. Configure locally

In this project’s WebStorm terminal:

    npm install
    npm run db:configure

Paste the pooler URI when asked, then enter the database password at the hidden prompt. The helper URL-encodes the password and writes the ignored .env.server file. It keeps an existing file unchanged. If the terminal cannot use the prompt, it creates a template you can edit locally instead.

Never paste that file into chat, commit it, or use a VITE_ prefix for DATABASE_URL. The checked-in example has placeholders only.

## 3. Initialise and check

    npm run db:setup
    npm run db:check

Setup applies supabase/migrations SQL files transactionally, with a migration lock and checksum history. Unchanged applied migrations are skipped. Editing an applied migration is rejected; add a new file for later changes.

This creates a private heartlink schema and 17 app tables, leaving existing public-schema data alone. All app tables have Row Level Security enabled; browser roles have no schema/table grants. Keep heartlink OUT of the Supabase Data API Exposed schemas list. To inspect records, select the heartlink schema in the table editor or use the SQL editor.

The app keeps its existing authenticated server API and private device keys. It does not use Supabase Auth JWTs or direct browser access. The database owner connection operates behind the server’s membership checks, which scope requests to the correct couple. No anon or service-role key is needed by this architecture.

The initial SQL is in supabase/migrations/202611210001_heartlink.sql if you prefer the SQL editor. The script is recommended because it also records checksums. After applying the SQL manually, db:setup can safely repeat the idempotent baseline and record it.

## 4. Deploy and install the runtime secret

    npm run cloud:login
    npm run deploy
    npm run db:publish

Deploy checks both TypeScript projects, builds, applies pending Supabase migrations and publishes the Worker/assets. db:publish installs only DATABASE_URL as a Worker secret and removes its temporary file. Use the existing Worker named heartlink to retain your address. Open the HTTPS address after publishing the secret.

For GitHub auto-deployment, also add DATABASE_URL as a secret in Cloudflare’s build settings. Build secrets and Worker runtime secrets are separate. Use npm run deploy as the deploy command. Do not commit .env.server to supply the build secret.

## 5. Install on the phones

Follow INSTALL-IPHONE.md. Install on each phone first, then create a space on one and join from the other. Save the individual connection keys privately. Existing standalone/demo records are not automatically uploaded into Supabase.

## TLS and connection problems

Certificate checking remains enabled. Use the pooler hostname copied from Connect; do not disable verification. If local Node tools need the project CA certificate, download it from Supabase Database Settings, put it in the ignored .secrets folder and set DATABASE_CA_FILE in .env.server. This CA file configures Node setup/development. It does not automatically change the Cloudflare Workers trust store; deployment TLS must also be checked.

Check that the project is running, the password is correct and special characters are encoded. The interactive helper handles encoding. Check Supabase network restrictions; use the shared pooler on IPv4-only connections. Errors do not echo your password or connection URL.

## Local data and photos

Without DATABASE_URL, npm run dev:server uses the local .local/hartlink.db demo backend. Those records were preserved during cleanup. Its schema is only for demos/tests; production migrations are in supabase/migrations.

This trial album stores up to 30 resized photos as private database records. No public Storage bucket is created or required.

Sources: [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres), [SSL verification](https://supabase.com/docs/guides/platform/ssl-enforcement), [Cloudflare Postgres](https://developers.cloudflare.com/workers/tutorials/postgres/).


### Certificate-chain error

For SELF_SIGNED_CERT_IN_CHAIN, download the CA certificate from Supabase → Database Settings → SSL configuration → Download certificate. Then run:

    npm run db:certificate -- "C:\path\to\downloaded-certificate.crt"
    npm run db:diagnose
    npm run db:setup

The certificate helper copies only the CA and updates DATABASE_CA_FILE while preserving the existing connection string. It does not disable verification or install a system-wide certificate. The diagnostic checks network/TLS and runs SELECT 1 without changing database data. Do not download a certificate from an untrusted source or paste your database password into chat.

## Current Cloudflare connection (December 2026)

Production uses the HYPERDRIVE binding in wrangler.jsonc. The heartlink-database Hyperdrive configuration connects to Supabase with the uploaded Supabase CA and verify-full certificate verification. Query caching is disabled so partner updates are immediately visible. Keep this binding when deploying from GitHub.

Local migration and check scripts still use .env.server and DATABASE_CA_FILE. If you change the database password or pooler address, update the origin credentials in Cloudflare > Hyperdrive > heartlink-database as well; npm run db:publish alone only changes the legacy Worker secret. Prepared statements are enabled for Hyperdrive and disabled for direct local pooler connections.

See [Cloudflare custom CA support](https://developers.cloudflare.com/hyperdrive/configuration/tls-ssl-certificates-for-hyperdrive/).
