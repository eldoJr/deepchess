import 'dotenv/config';
import { db } from './database';
import { readFileSync } from 'fs';
import { join } from 'path';

const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8');

async function migrate() {
  const { error } = await db.rpc('exec_sql', { sql: schema });
  if (error) {
    console.log('⚠  Run this SQL manually in Supabase SQL Editor:\n');
    console.log(schema);
    return;
  }
  console.log('✓ Schema applied');
}

migrate().catch(console.error);
