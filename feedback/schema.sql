-- Votes and notes from visitors. Every table and column is explained in docs/feedback.md.
-- `who` is a code for one visitor on one day. The night after, the codes and the salt they were made with are deleted.
CREATE TABLE IF NOT EXISTS votes (day TEXT NOT NULL, page TEXT NOT NULL, who TEXT NOT NULL, vote INTEGER NOT NULL CHECK (vote IN (-1, 1)), PRIMARY KEY (day, page, who)) WITHOUT ROWID;
-- Votes of past days, added up. No `who`.
CREATE TABLE IF NOT EXISTS tally (page TEXT NOT NULL, month TEXT NOT NULL, up INTEGER NOT NULL, down INTEGER NOT NULL, PRIMARY KEY (page, month)) WITHOUT ROWID;
-- `status`: new, opening (an issue is being made), done, spam, or "issue 123". `handled`: the day it left new, or empty.
CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('wrong', 'request')), page TEXT NOT NULL, text TEXT NOT NULL, day TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', handled TEXT);
CREATE INDEX IF NOT EXISTS notes_status ON notes (status);
-- How much came in today, for the limits. An empty `who` is the total of the day.
CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, kind TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, who)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL) WITHOUT ROWID;
