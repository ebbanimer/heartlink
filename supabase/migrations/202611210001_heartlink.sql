CREATE SCHEMA IF NOT EXISTS heartlink;
REVOKE ALL ON SCHEMA heartlink FROM PUBLIC;

CREATE TABLE IF NOT EXISTS heartlink.couples (
  id TEXT PRIMARY KEY,
  preferences TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS heartlink.members (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  seat INTEGER NOT NULL CHECK(seat IN(0,1)),
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  UNIQUE(couple_id,seat)
);
CREATE TABLE IF NOT EXISTS heartlink.invites (
  token_hash TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS heartlink.answers (
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  seat INTEGER NOT NULL,
  text TEXT NOT NULL,
  PRIMARY KEY(couple_id,day,seat)
);
CREATE TABLE IF NOT EXISTS heartlink.discussions (
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  done INTEGER NOT NULL,
  PRIMARY KEY(couple_id,day)
);
CREATE TABLE IF NOT EXISTS heartlink.games (
  couple_id TEXT PRIMARY KEY REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS heartlink.reminders (
  member_id TEXT PRIMARY KEY REFERENCES heartlink.members(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL,
  weekday INTEGER NOT NULL,
  time TEXT NOT NULL,
  timezone TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS heartlink.subscriptions (
  endpoint TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES heartlink.members(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  last_day TEXT
);
CREATE TABLE IF NOT EXISTS heartlink.rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS heartlink.daily_questions (
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  question TEXT NOT NULL,
  PRIMARY KEY(couple_id,day)
);

CREATE TABLE IF NOT EXISTS heartlink.shared_events (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  date TEXT NOT NULL,
  annual INTEGER NOT NULL,
  reminder_days INTEGER
);
CREATE TABLE IF NOT EXISTS heartlink.shared_photos (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  caption TEXT NOT NULL,
  date TEXT NOT NULL,
  image TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS heartlink.affection (
  member_id TEXT PRIMARY KEY REFERENCES heartlink.members(id) ON DELETE CASCADE,
  style TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS heartlink.kindness (
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  seat INTEGER NOT NULL,
  done INTEGER NOT NULL,
  PRIMARY KEY(couple_id,day,seat)
);

CREATE TABLE IF NOT EXISTS heartlink.play_sessions (
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL,
  id TEXT NOT NULL UNIQUE,
  version INTEGER NOT NULL,
  data TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY(couple_id,game_id)
);
CREATE TABLE IF NOT EXISTS heartlink.play_events (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  member_id TEXT NOT NULL REFERENCES heartlink.members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS heartlink.play_reports (
  id TEXT PRIMARY KEY,
  couple_id TEXT NOT NULL REFERENCES heartlink.couples(id) ON DELETE CASCADE,
  member_id TEXT NOT NULL REFERENCES heartlink.members(id) ON DELETE CASCADE,
  prompt_id TEXT NOT NULL,
  prompt_version INTEGER NOT NULL,
  at BIGINT NOT NULL
);

ALTER TABLE heartlink.couples ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.couples FROM PUBLIC;

ALTER TABLE heartlink.members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.members FROM PUBLIC;

ALTER TABLE heartlink.invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.invites FROM PUBLIC;

ALTER TABLE heartlink.answers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.answers FROM PUBLIC;

ALTER TABLE heartlink.discussions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.discussions FROM PUBLIC;

ALTER TABLE heartlink.games ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.games FROM PUBLIC;

ALTER TABLE heartlink.reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.reminders FROM PUBLIC;

ALTER TABLE heartlink.subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.subscriptions FROM PUBLIC;

ALTER TABLE heartlink.rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.rate_limits FROM PUBLIC;

ALTER TABLE heartlink.daily_questions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.daily_questions FROM PUBLIC;

ALTER TABLE heartlink.shared_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.shared_events FROM PUBLIC;

ALTER TABLE heartlink.shared_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.shared_photos FROM PUBLIC;

ALTER TABLE heartlink.affection ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.affection FROM PUBLIC;

ALTER TABLE heartlink.kindness ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.kindness FROM PUBLIC;

ALTER TABLE heartlink.play_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.play_sessions FROM PUBLIC;

ALTER TABLE heartlink.play_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.play_events FROM PUBLIC;

ALTER TABLE heartlink.play_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartlink.play_reports FROM PUBLIC;

DO $$ DECLARE role_name text; BEGIN
 FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
   EXECUTE format('REVOKE ALL ON SCHEMA heartlink FROM %I',role_name);
   EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA heartlink FROM %I',role_name);
  END IF;
 END LOOP;
END $$;
CREATE INDEX IF NOT EXISTS members_couple_idx ON heartlink.members(couple_id);
CREATE INDEX IF NOT EXISTS photos_couple_idx ON heartlink.shared_photos(couple_id);
CREATE INDEX IF NOT EXISTS events_couple_idx ON heartlink.shared_events(couple_id);
CREATE INDEX IF NOT EXISTS play_events_couple_idx ON heartlink.play_events(couple_id,at);
CREATE INDEX IF NOT EXISTS play_reports_couple_idx ON heartlink.play_reports(couple_id,at);
CREATE INDEX IF NOT EXISTS subscriptions_member_idx ON heartlink.subscriptions(member_id);
