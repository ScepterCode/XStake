/**
 * Run migration directly via Supabase REST API
 * This script executes the migration SQL using the Supabase client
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
  console.error('❌ Missing Supabase credentials')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function runMigration() {
  console.log('🚀 Running migration: 20260525000000_add_username_and_invitations.sql\n')

  try {
    // Read migration file
    const migrationPath = join(process.cwd(), 'supabase', 'migrations', '20260525000000_add_username_and_invitations.sql')
    const sql = readFileSync(migrationPath, 'utf-8')

    // Execute SQL via REST API
    console.log('🔄 Executing migration SQL...\n')
    
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`
      },
      body: JSON.stringify({ sql_query: sql })
    })

    if (!response.ok) {
      const error = await response.text()
      console.error('❌ Migration failed:', error)
      
      // Try alternative approach: execute statements one by one
      console.log('\n🔄 Trying alternative approach: executing statements individually...\n')
      await executeStatementsIndividually(sql)
    } else {
      console.log('✅ Migration executed successfully!\n')
      await verifyMigration()
    }

  } catch (err: any) {
    console.error('❌ Error:', err.message)
    
    // Try alternative approach
    console.log('\n🔄 Trying alternative approach: executing statements individually...\n')
    const migrationPath = join(process.cwd(), 'supabase', 'migrations', '20260525000000_add_username_and_invitations.sql')
    const sql = readFileSync(migrationPath, 'utf-8')
    await executeStatementsIndividually(sql)
  }
}

async function executeStatementsIndividually(sql: string) {
  // Split SQL into statements
  const statements = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--') && !s.includes('Migration Complete'))

  let successCount = 0
  let skipCount = 0
  let errorCount = 0

  for (let i = 0; i < statements.length; i++) {
    const statement = statements[i]
    
    // Skip comments and empty statements
    if (statement.startsWith('--') || statement.length < 10) {
      continue
    }

    // Skip COMMENT ON statements (not critical)
    if (statement.includes('COMMENT ON')) {
      skipCount++
      continue
    }

    try {
      console.log(`   [${i + 1}/${statements.length}] Executing statement...`)
      
      const response = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseServiceKey,
          'Authorization': `Bearer ${supabaseServiceKey}`
        },
        body: JSON.stringify({ sql_query: statement + ';' })
      })

      if (!response.ok) {
        const error = await response.text()
        
        // Ignore "already exists" errors
        if (error.includes('already exists') || error.includes('duplicate')) {
          console.log(`   ⚠️  Already exists (skipping)`)
          skipCount++
        } else {
          console.error(`   ❌ Error: ${error.substring(0, 100)}`)
          errorCount++
        }
      } else {
        successCount++
      }
    } catch (err: any) {
      console.error(`   ❌ Error: ${err.message}`)
      errorCount++
    }
  }

  console.log(`\n📊 Migration Summary:`)
  console.log(`   ✅ Successful: ${successCount}`)
  console.log(`   ⚠️  Skipped: ${skipCount}`)
  console.log(`   ❌ Errors: ${errorCount}`)

  if (errorCount === 0) {
    console.log('\n✅ Migration completed successfully!\n')
    await verifyMigration()
  } else {
    console.log('\n⚠️  Migration completed with some errors. Please review above.\n')
  }
}

async function verifyMigration() {
  console.log('🔍 Verifying migration...\n')

  // Check username column
  const { data: usersData, error: usersError } = await supabase
    .from('users')
    .select('username, username_lowercase')
    .limit(1)

  if (usersError) {
    console.log('❌ Username columns not found:', usersError.message)
  } else {
    console.log('✅ Username columns exist in users table')
  }

  // Check bet_invitations table
  const { data: invitationsData, error: invitationsError } = await supabase
    .from('bet_invitations')
    .select('*')
    .limit(1)

  if (invitationsError) {
    console.log('❌ bet_invitations table not found:', invitationsError.message)
  } else {
    console.log('✅ bet_invitations table exists')
  }

  console.log('\n✅ Migration verification complete!')
}

runMigration()
