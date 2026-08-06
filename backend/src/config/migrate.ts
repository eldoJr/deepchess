import 'dotenv/config';
import { db } from './database';

const schema = `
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
`;

async function migrate() {
  const { error } = await db.rpc('exec_sql', { sql: schema });
  if (error) {
    // Supabase free tier may not have exec_sql — print instructions
    console.log('⚠ Run this SQL manually in Supabase SQL Editor:\n');
    console.log(schema);
    return;
  }
  console.log('✓ Schema applied');
}

migrate().catch(console.error);
