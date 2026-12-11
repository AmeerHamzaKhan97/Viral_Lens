import path from 'path';
import { Pool } from 'pg';
import fs from 'fs';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const BUCKET_NAME = 'documents';

async function runMigrations(pool: Pool): Promise<void> {
  const migrationsDir = path.resolve(__dirname, '../../migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    console.log('No migration files found.');
    return;
  }

  const client = await pool.connect();
  try {
    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      console.log(`  Running migration: ${file}`);
      await client.query(sql);
      console.log(`  ✓ ${file}`);
    }
  } finally {
    client.release();
  }
}

async function confirmBucket(): Promise<void> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.warn('  ⚠ SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set — skipping bucket check');
    return;
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) {
    console.warn(`  ⚠ Could not list storage buckets: ${error.message}`);
    return;
  }

  const exists = buckets?.some((b) => b.name === BUCKET_NAME);
  if (exists) {
    console.log(`  ✓ Storage bucket "${BUCKET_NAME}" exists`);
  } else {
    console.error(`  ✗ Storage bucket "${BUCKET_NAME}" NOT found.`);
    console.error(`    Create it in Supabase dashboard → Storage → New bucket → name: "${BUCKET_NAME}" → private`);
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('ERROR: DATABASE_URL is not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl, max: 1 });

  console.log('\n── Migrations ───────────────────────────────');
  try {
    await runMigrations(pool);
    console.log('All migrations applied successfully.\n');
  } catch (err) {
    console.error('Migration failed:', err instanceof Error ? err.message : err);
    await pool.end();
    process.exit(1);
  }

  await pool.end();

  console.log('── Storage ──────────────────────────────────');
  await confirmBucket();

  console.log('\n✓ Setup complete.\n');
}

main();
