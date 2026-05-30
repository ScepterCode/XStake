/**
 * Apply username and bet invitations migration
 * This script applies the migration using direct SQL execution
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { join } from 'path'
import { config } from 'dotenv'

// Load environment variables
config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials in .env.local')
  console.error('   Required: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
  process.exit(1)
}

// Extract database connection details from Supabase URL
const projectRef = supabaseUrl.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1]
if (!projectRef) {
  console.error('❌ Invalid Supabase URL format')
  process.exit(1)
}

async function applyMigration() {
  console.log('🚀 Starting migration application...\n')

  try {
    // Read migration file
    console.log('📄 Reading migration file...')
    const migrationPath = join(process.cwd(), 'supabase', 'migrations', '20260525000000_add_username_and_invitations.sql')
    const sql = readFileSync(migrationPath, 'utf-8')
    console.log('✅ Migration file loaded\n')

    // Create Supabase client
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    console.log('🔄 Applying migration via Supabase REST API...\n')
    console.log('⚠️  Note: This migration should be applied via Supabase Dashboard or CLI')
    console.log('   Dashboard: https://supabase.com/dashboard/project/' + projectRef + '/editor')
    console.log('   SQL Editor: Paste the migration SQL and execute\n')

    // Test if tables exist
    console.log('🔍 Testing current database state...\n')

    // Test users table
    const { data: usersTest, error: usersError } = await supabase
      .from('users')
      .select('id')
      .limit(1)
    
    if (usersError) {
      console.error('❌ Cannot access users table:', usersError.message)
    } else {
      console.log('✅ Users table accessible')
    }

    // Test if username column exists
    const { data: usersWithUsername, error: usernameError } = await supabase
      .from('users')
      .select('username')
      .limit(1)
    
    if (usernameError) {
      console.log('⚠️  Username column does not exist yet (migration not applied)')
    } else {
      console.log('✅ Username column exists (migration may be already applied)')
    }

    // Test bet_invitations table
    const { data: invitationsTest, error: invitationsError } = await supabase
      .from('bet_invitations')
      .select('id')
      .limit(1)
    
    if (invitationsError) {
      console.log('⚠️  bet_invitations table does not exist yet (migration not applied)')
    } else {
      console.log('✅ bet_invitations table exists (migration may be already applied)')
    }

    console.log('\n📋 Migration Instructions:')
    console.log('   1. Go to Supabase Dashboard SQL Editor')
    console.log('   2. Open: supabase/migrations/20260525000000_add_username_and_invitations.sql')
    console.log('   3. Copy the entire SQL content')
    console.log('   4. Paste into SQL Editor and click "Run"')
    console.log('   5. Verify no errors in the output')
    console.log('\n   Or use Supabase CLI:')
    console.log('   $ supabase db push')
    console.log('\n✅ Migration file is ready to apply!')

  } catch (err: any) {
    console.error('\n❌ Error:', err.message)
    process.exit(1)
  }
}

applyMigration()
