CREATE TABLE IF NOT EXISTS proprietor (id INTEGER PRIMARY KEY CHECK(id=1), subject TEXT NOT NULL UNIQUE, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS credentials (digest TEXT PRIMARY KEY, subject TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS versions (id INTEGER PRIMARY KEY AUTOINCREMENT, realm INTEGER NOT NULL CHECK(realm BETWEEN 0 AND 4), kind TEXT NOT NULL CHECK(kind IN ('draft','publish')), doc TEXT NOT NULL, at INTEGER NOT NULL, author INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS by_archive ON versions(realm,kind,id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, bytes INTEGER NOT NULL, at INTEGER NOT NULL);
