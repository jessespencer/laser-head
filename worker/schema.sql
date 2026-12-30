CREATE TABLE IF NOT EXISTS pilots (
  id INTEGER PRIMARY KEY,
  owner TEXT UNIQUE NOT NULL,
  recovery TEXT UNIQUE,
  name TEXT NOT NULL,
  score INTEGER NOT NULL CHECK(score > 0),
  achieved INTEGER NOT NULL,
  posted INTEGER NOT NULL,
  notice INTEGER NOT NULL,
  portrait TEXT,
  consented INTEGER,
  default_head INTEGER NOT NULL DEFAULT 0 CHECK (default_head IN (0, 1)),
  CHECK (portrait IS NULL OR consented IS NOT NULL)
) STRICT;
CREATE INDEX IF NOT EXISTS standings ON pilots(score DESC, achieved, id);

-- Private account data is never selected by the public leaderboard.
CREATE TABLE IF NOT EXISTS profiles (
  owner TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  best INTEGER NOT NULL,
  gear INTEGER NOT NULL,
  pilot TEXT
) STRICT;

-- Cumulative per-device counters make retries safe without storing every run.
CREATE TABLE IF NOT EXISTS profile_stats (
  owner TEXT NOT NULL,
  device TEXT NOT NULL,
  games INTEGER NOT NULL,
  kills INTEGER NOT NULL,
  chain INTEGER NOT NULL,
  PRIMARY KEY(owner, device)
) STRICT;
