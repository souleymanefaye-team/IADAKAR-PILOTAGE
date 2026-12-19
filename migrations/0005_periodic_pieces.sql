CREATE TABLE periodic_piece_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nom TEXT NOT NULL COLLATE NOCASE UNIQUE,
  quantite INTEGER NOT NULL CHECK (quantite BETWEEN 1 AND 100),
  actif INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1)),
  par TEXT NOT NULL,
  ts INTEGER NOT NULL
);

CREATE TABLE periodic_piece_status (
  type_id INTEGER NOT NULL REFERENCES periodic_piece_types(id) ON DELETE CASCADE,
  an TEXT NOT NULL,
  mois INTEGER NOT NULL CHECK (mois BETWEEN 1 AND 12),
  ief TEXT NOT NULL,
  piece INTEGER NOT NULL CHECK (piece BETWEEN 1 AND 100),
  etat TEXT NOT NULL CHECK (etat IN ('traite', 'en_cours', 'non')),
  par TEXT NOT NULL,
  ts INTEGER NOT NULL,
  PRIMARY KEY (type_id, an, mois, ief, piece)
);

CREATE INDEX idx_periodic_piece_status_period ON periodic_piece_status(an, mois, ief);
