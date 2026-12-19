CREATE TABLE dipe_syntheses (
  id TEXT PRIMARY KEY,
  an TEXT NOT NULL,
  ief TEXT NOT NULL,
  data TEXT NOT NULL,
  par TEXT NOT NULL,
  ts INTEGER NOT NULL,
  UNIQUE (an, ief)
);
CREATE INDEX idx_dipe_syntheses_ts ON dipe_syntheses(ts);
