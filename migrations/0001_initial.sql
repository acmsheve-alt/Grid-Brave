CREATE TABLE IF NOT EXISTS cloud_saves (
  user_id TEXT PRIMARY KEY,
  save_json TEXT NOT NULL,
  save_version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS leaderboard_scores (
  user_id TEXT NOT NULL,
  board_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, board_id)
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_scores_board_score
  ON leaderboard_scores (board_id, score DESC);
