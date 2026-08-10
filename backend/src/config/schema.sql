CREATE TABLE IF NOT EXISTS users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT UNIQUE NOT NULL,
  username    TEXT NOT NULL,
  password    TEXT NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS games (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pgn         TEXT NOT NULL,
  white       TEXT NOT NULL,
  black       TEXT NOT NULL,
  result      TEXT NOT NULL,
  opening     TEXT,
  date        TEXT,
  moves_count INT DEFAULT 0,
  accuracy    NUMERIC(5,2),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analyses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id      UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  moves        JSONB NOT NULL DEFAULT '[]',
  blunders     INT DEFAULT 0,
  mistakes     INT DEFAULT 0,
  inaccuracies INT DEFAULT 0,
  summary      TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bot_games (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bot_id       TEXT NOT NULL,
  player_color TEXT NOT NULL DEFAULT 'white',
  fen          TEXT NOT NULL,
  pgn          TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'active',
  moves        JSONB NOT NULL DEFAULT '[]',
  moves_count  INT DEFAULT 0,
  accuracy     NUMERIC(5,2),
  opening      TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_stats (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  elo               INT NOT NULL DEFAULT 1200,
  elo_delta_week    INT NOT NULL DEFAULT 0,
  puzzle_accuracy   NUMERIC(5,2) DEFAULT 0,
  puzzles_solved    INT DEFAULT 0,
  streak_current    INT DEFAULT 0,
  streak_last_date  DATE,
  streak_days       BOOLEAN[] DEFAULT ARRAY[false,false,false,false,false,false,false],
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS puzzles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fen         TEXT NOT NULL,
  moves       TEXT[] NOT NULL,
  rating      INT NOT NULL DEFAULT 1500,
  themes      TEXT[] DEFAULT '{}',
  is_daily    BOOLEAN DEFAULT false,
  daily_date  DATE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS puzzle_attempts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id   UUID NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  solved      BOOLEAN NOT NULL,
  time_secs   INT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_activity (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_type   TEXT,
  last_detail TEXT,
  last_href   TEXT,
  last_progress INT DEFAULT 0,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
