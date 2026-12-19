CREATE TABLE custom_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL COLLATE NOCASE UNIQUE,
  rubriques TEXT NOT NULL,
  lecture INTEGER NOT NULL DEFAULT 0 CHECK (lecture IN (0, 1)),
  saisie INTEGER NOT NULL DEFAULT 0 CHECK (saisie IN (0, 1)),
  gestion INTEGER NOT NULL DEFAULT 0 CHECK (gestion IN (0, 1)),
  calendrier INTEGER NOT NULL DEFAULT 0 CHECK (calendrier IN (0, 1)),
  created INTEGER NOT NULL
);

ALTER TABLE users ADD COLUMN custom_profile_id INTEGER REFERENCES custom_profiles(id) ON DELETE RESTRICT;
CREATE INDEX idx_users_custom_profile ON users(custom_profile_id);

CREATE TABLE cal_ief (
  id TEXT PRIMARY KEY,
  an TEXT NOT NULL,
  r TEXT NOT NULL,
  ief TEXT NOT NULL,
  date TEXT NOT NULL,
  ts INTEGER NOT NULL,
  UNIQUE (an, r, ief)
);
CREATE INDEX idx_cal_ief_ts ON cal_ief(ts);
