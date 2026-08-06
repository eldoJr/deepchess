import 'dotenv/config';
import { db } from './config/database';

async function test() {
  console.log('Testing Supabase connection...');
  const { data, error } = await db.from('users').select('count').limit(1);
  if (error) {
    console.error('❌ Supabase connection failed:', error.message);
    process.exit(1);
  }
  console.log('✓ Supabase connected successfully');
}

test();
