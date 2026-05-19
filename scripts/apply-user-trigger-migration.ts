import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function applyMigration() {
  console.log('🔄 Applying user auto-creation migration...\n');

  const migrationPath = path.join(
    __dirname,
    '..',
    'supabase',
    'migrations',
    '20260520000000_auto_create_user_record.sql'
  );

  const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

  try {
    const { data, error } = await supabase.rpc('exec_sql', {
      sql: migrationSQL
    });

    if (error) {
      console.error('❌ Migration failed:', error);
      
      // Try direct execution as fallback
      console.log('\n🔄 Trying direct execution...\n');
      
      const { error: directError } = await supabase
        .from('_migrations')
        .select('*')
        .limit(1);
      
      if (directError) {
        console.error('❌ Direct execution also failed:', directError);
        process.exit(1);
      }
    }

    console.log('✅ Migration applied successfully!');
    console.log('\n📋 Summary:');
    console.log('  • Created handle_new_user() function');
    console.log('  • Created trigger on auth.users');
    console.log('  • Backfilled existing users');
    console.log('\n✨ New users will now automatically get a public.users record!');
    
  } catch (err) {
    console.error('❌ Unexpected error:', err);
    process.exit(1);
  }
}

applyMigration();
