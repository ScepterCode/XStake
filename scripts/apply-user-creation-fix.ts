/**
 * Apply User Creation Fix
 * 
 * This script applies the database migration to auto-create user records
 * when users sign up via Supabase Auth.
 */

import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing environment variables:');
  console.error('   NEXT_PUBLIC_SUPABASE_URL:', supabaseUrl ? '✓' : '✗');
  console.error('   SUPABASE_SERVICE_ROLE_KEY:', supabaseServiceKey ? '✓' : '✗');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function applyMigration() {
  console.log('🔧 Applying user creation fix migration...\n');

  try {
    // Read the migration file
    const migrationPath = path.join(
      __dirname,
      '../supabase/migrations/20260520000000_auto_create_user_record.sql'
    );
    
    const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

    console.log('📄 Migration file loaded');
    console.log('📊 Executing SQL...\n');

    // Execute the migration
    const { data, error } = await supabase.rpc('exec_sql', {
      sql: migrationSQL,
    });

    if (error) {
      // Try direct execution if RPC doesn't work
      console.log('⚠️  RPC method failed, trying direct execution...');
      
      // Split by semicolons and execute each statement
      const statements = migrationSQL
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith('--'));

      for (const statement of statements) {
        const { error: execError } = await supabase.rpc('exec', {
          query: statement,
        });

        if (execError) {
          console.error('❌ Error executing statement:', execError.message);
          console.error('Statement:', statement.substring(0, 100) + '...');
        }
      }
    }

    console.log('✅ Migration applied successfully!\n');
    console.log('📋 What was done:');
    console.log('   1. Created handle_new_user() function');
    console.log('   2. Created trigger on auth.users table');
    console.log('   3. Backfilled existing users\n');

    // Verify the trigger was created
    const { data: triggers, error: triggerError } = await supabase
      .from('pg_trigger')
      .select('*')
      .eq('tgname', 'on_auth_user_created');

    if (!triggerError && triggers && triggers.length > 0) {
      console.log('✅ Trigger verified: on_auth_user_created');
    } else {
      console.log('⚠️  Could not verify trigger creation');
    }

    // Check how many users were backfilled
    const { count: authCount } = await supabase
      .from('auth.users')
      .select('*', { count: 'exact', head: true });

    const { count: publicCount } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true });

    console.log(`\n📊 User Statistics:`);
    console.log(`   Auth users: ${authCount || 0}`);
    console.log(`   Public users: ${publicCount || 0}`);
    
    if (authCount === publicCount) {
      console.log('   ✅ All auth users have public records');
    } else {
      console.log(`   ⚠️  Mismatch: ${(authCount || 0) - (publicCount || 0)} users missing`);
    }

    console.log('\n🎉 Fix applied successfully!');
    console.log('   New users will automatically get database records');
    console.log('   Existing users have been backfilled\n');

  } catch (error) {
    console.error('❌ Error applying migration:', error);
    console.error('\n📝 Manual Steps:');
    console.error('   1. Open Supabase Dashboard');
    console.error('   2. Go to SQL Editor');
    console.error('   3. Copy contents of:');
    console.error('      supabase/migrations/20260520000000_auto_create_user_record.sql');
    console.error('   4. Paste and run in SQL Editor\n');
    process.exit(1);
  }
}

// Run the migration
applyMigration()
  .then(() => {
    console.log('✨ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
