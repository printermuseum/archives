-- Votes and notes from visitors. `who` is a one-day code: its salt is deleted the next day, so it leads back to nobody.
CREATE TABLE IF NOT EXISTS votes (page TEXT NOT NULL, day TEXT NOT NULL, who TEXT NOT NULL, vote INTEGER NOT NULL CHECK (vote IN (-1, 1)), PRIMARY KEY (page, day, who)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('wrong', 'request')), page TEXT NOT NULL, text TEXT NOT NULL, day TEXT NOT NULL, who TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new');
CREATE INDEX IF NOT EXISTS notes_status ON notes (status);
CREATE INDEX IF NOT EXISTS votes_who ON votes (day, who);
CREATE INDEX IF NOT EXISTS notes_day ON notes (day, who);
CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL);
