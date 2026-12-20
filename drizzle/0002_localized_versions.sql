-- Keep legacy versions and their realm constraint (0 through 4) intact.
CREATE TABLE IF NOT EXISTS localized_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  realm INTEGER NOT NULL CHECK (realm BETWEEN 10 AND 14 OR realm BETWEEN 20 AND 24),
  kind TEXT NOT NULL CHECK (kind IN ('draft','publish')),
  doc TEXT NOT NULL,
  at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS by_language_archive ON localized_versions(realm,kind,id);
