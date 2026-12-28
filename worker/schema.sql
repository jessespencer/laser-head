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
