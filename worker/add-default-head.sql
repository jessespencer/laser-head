-- Older entries cannot distinguish private uploads from the default head.
ALTER TABLE pilots ADD COLUMN default_head INTEGER NOT NULL DEFAULT 0 CHECK (default_head IN (0, 1));
