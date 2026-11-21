# Current Heartlink data model

Production uses Supabase Postgres in a private heartlink schema. The React app calls the same-origin Worker API. It does not connect directly through Supabase’s browser SDK.

## Identity and access

- couples: one shared relationship and JSON-encoded preferences.
- members: exactly two possible seats per couple, display names and SHA-256 hashes of independent random device keys.
- invites: hashed single-use invitation codes with expiry.

The server derives membership from the bearer device key on every request. It never trusts a client-supplied seat or couple ID. Database credentials stay in the server environment. Row Level Security is enabled with no browser-role grants/policies, and the private schema is not exposed in the Data API. The owner connection intentionally runs behind server authorization; these scripts do not use Supabase Auth JWTs.

## Daily connection

- daily_questions freezes the selected question text for a couple/date, so content changes do not change a question already answered that day.
- answers holds one editable answer per couple/date/seat; a partner’s answer reveals only after your own answer exists.
- discussions holds shared talked-about status.
- affection holds each person’s chosen appreciation preference.
- kindness tracks that person’s completed daily appreciation action.

## Shared space

- shared_events stores anniversaries, birthdays, celebrations, milestones and date nights, with annual recurrence and in-app reminder windows.
- shared_photos stores metadata plus resized JPEG data for the trial album. Image data loads through an authenticated endpoint, not in every state refresh. The trial cap is 30 photos per couple; no public bucket is used.

## Games

- games stores the retained classic board/choice game.
- play_sessions stores private resumable session state with compare-and-swap versions; current answers and mission assignments are projected separately for each authenticated seat.
- play_events stores first-party session event names/timestamps without answer values, retained for 30 days.
- play_reports stores reported prompt IDs/versions for manual review.

Unused lobbies expire after 24 hours; started session data expires 24 hours after start. Either member can delete a session. See games.md for game-specific rules.

## Reminders and operations

- reminders stores recipient-specific weekday, quarter-hour time and time zone.
- subscriptions stores private Web Push endpoint/key data and a last-sent local date for deduplication.
- rate_limits bounds request rates.
- schema_migrations records applied migration checksums and timestamps.

Foreign keys cascade when the couple is deleted. Millisecond timestamps use BIGINT. Existing JSON-encoded text columns are kept for API compatibility; future schema evolution belongs in new migration files.

## Code and migrations

Production SQL: supabase/migrations. Run npm run db:setup to apply it transactionally and npm run db:check to verify tables, RLS and grants.

server/database.ts is the narrow statement/transaction interface; server/postgres.ts connects to Supabase with TLS verification and prepared statements disabled for transaction pooling. SQLite is retained only for fast offline demos and API tests under server/local-schema. A separate Postgres integration suite runs the actual production SQL against embedded Postgres and checks private-role access, account creation, answer reveal, photos, events, game conflicts and rollback.

The server operator can read database contents. These records are not end-to-end encrypted. Existing local demo/browser data is not silently imported into a new Supabase project.
