/**
 * Apply a single migration directly to Supabase
 * This bypasses the migration tracking system
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { join } from 'path'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase credentials in .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function applySQLDirectly(sql: string) {
  try {
    console.log('🔄 Applying SQL...')
    
    // Split SQL into individual statements
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'))
    
    console.log(`📝 Found ${statements.length} SQL statements`)
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i] + ';'
      console.log(`\n[${i + 1}/${statements.length}] Executing statement...`)
      
      const { data, error } = await supabase.rpc('exec_sql', { 
        sql_query: statement 
      })
      
      if (error) {
        console.error(`❌ Statement ${i + 1} failed:`, error.message)
        // Continue with next statement
      } else {
        console.log(`✅ Statement ${i + 1} succeeded`)
      }
    }
    
    console.log('\n✅ Migration completed!')
  } catch (err: any) {
    console.error('❌ Error:', err.message)
    process.exit(1)
  }
}

// Read the fix_public_access migration
const migrationPath = join(process.cwd(), 'supabase', 'migrations', '20260515000000_fix_public_access.sql')
const sql = readFileSync(migrationPath, 'utf-8')

applySQLDirectly(sql)
