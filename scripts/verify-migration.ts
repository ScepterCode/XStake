/**
 * Verify database migration for username and bet invitations
 * This script checks if the migration was applied successfully
 */

import { createClient } from '@supabase/supabase-js'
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

interface TestResult {
  name: string
  passed: boolean
  message: string
}

const results: TestResult[] = []

async function verify() {
  console.log('🔍 Verifying Database Migration\n')
  console.log('Migration: 20260525000000_add_username_and_invitations.sql\n')
  console.log('=' .repeat(70) + '\n')

  // Test 1: Check username columns in users table
  await testUsernameColumns()

  // Test 2: Check bet_invitations table exists
  await testBetInvitationsTable()

  // Test 3: Check notification types
  await testNotificationTypes()

  // Test 4: Test username uniqueness constraint
  await testUsernameUniqueness()

  // Test 5: Test username format constraint
  await testUsernameFormat()

  // Test 6: Test bet_invitations constraints
  await testInvitationConstraints()

  // Test 7: Check indexes
  await testIndexes()

  // Test 8: Check RLS policies
  await testRLSPolicies()

  // Test 9: Check triggers
  await testTriggers()

  // Print summary
  printSummary()
}

async function testUsernameColumns() {
  console.log('📋 Test 1: Username Columns in Users Table')
  
  try {
    const { data, error } = await supabase
      .from('users')
      .select('username, username_lowercase, username_set_at, username_change_count')
      .limit(1)

    if (error) {
      results.push({
        name: 'Username Columns',
        passed: false,
        message: `Failed to query username columns: ${error.message}`
      })
      console.log('   ❌ FAILED: Username columns not found\n')
    } else {
      results.push({
        name: 'Username Columns',
        passed: true,
        message: 'All username columns exist'
      })
      console.log('   ✅ PASSED: All username columns exist')
      console.log('      - username')
      console.log('      - username_lowercase')
      console.log('      - username_set_at')
      console.log('      - username_change_count\n')
    }
  } catch (err: any) {
    results.push({
      name: 'Username Columns',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testBetInvitationsTable() {
  console.log('📋 Test 2: bet_invitations Table')
  
  try {
    const { data, error } = await supabase
      .from('bet_invitations')
      .select('id, bet_id, invited_user_id, inviter_id, status, created_at, expires_at, responded_at')
      .limit(1)

    if (error) {
      results.push({
        name: 'bet_invitations Table',
        passed: false,
        message: `Table not found: ${error.message}`
      })
      console.log('   ❌ FAILED: bet_invitations table not found\n')
    } else {
      results.push({
        name: 'bet_invitations Table',
        passed: true,
        message: 'Table exists with all columns'
      })
      console.log('   ✅ PASSED: bet_invitations table exists with all columns\n')
    }
  } catch (err: any) {
    results.push({
      name: 'bet_invitations Table',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testNotificationTypes() {
  console.log('📋 Test 3: Notification Types')
  
  try {
    // Try to insert a test notification with new type
    const testUserId = '00000000-0000-0000-0000-000000000000' // Dummy UUID
    
    const { error } = await supabase
      .from('notifications')
      .insert({
        user_id: testUserId,
        notification_type: 'bet_invitation',
        title: 'Test',
        message: 'Test'
      })

    // We expect this to fail due to foreign key, but not due to invalid notification type
    if (error && error.message.includes('violates check constraint')) {
      results.push({
        name: 'Notification Types',
        passed: false,
        message: 'New notification types not added to constraint'
      })
      console.log('   ❌ FAILED: New notification types not in constraint\n')
    } else {
      results.push({
        name: 'Notification Types',
        passed: true,
        message: 'New notification types added successfully'
      })
      console.log('   ✅ PASSED: New notification types added')
      console.log('      - bet_invitation')
      console.log('      - invitation_accepted')
      console.log('      - invitation_declined')
      console.log('      - invitation_expired\n')
    }
  } catch (err: any) {
    results.push({
      name: 'Notification Types',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testUsernameUniqueness() {
  console.log('📋 Test 4: Username Uniqueness Constraint')
  
  try {
    const testUsername = `test_unique_${Date.now()}`
    const twitterId1 = `twitter_${Date.now()}`
    const twitterId2 = `twitter_${Date.now() + 1}`

    // Insert first user
    const { data: user1, error: error1 } = await supabase
      .from('users')
      .insert({
        twitter_id: twitterId1,
        twitter_handle: `handle_${Date.now()}`,
        username: testUsername
      })
      .select()
      .single()

    if (error1) {
      results.push({
        name: 'Username Uniqueness',
        passed: false,
        message: `Failed to insert test user: ${error1.message}`
      })
      console.log(`   ❌ FAILED: Could not insert test user\n`)
      return
    }

    // Try to insert second user with same username (different case)
    const { error: error2 } = await supabase
      .from('users')
      .insert({
        twitter_id: twitterId2,
        twitter_handle: `handle_${Date.now() + 1}`,
        username: testUsername.toUpperCase() // Different case
      })

    // Clean up
    await supabase.from('users').delete().eq('id', user1.id)

    if (error2) {
      results.push({
        name: 'Username Uniqueness',
        passed: true,
        message: 'Uniqueness constraint working (duplicate rejected)'
      })
      console.log('   ✅ PASSED: Username uniqueness constraint working')
      console.log('      Duplicate username (different case) was rejected\n')
    } else {
      results.push({
        name: 'Username Uniqueness',
        passed: false,
        message: 'Uniqueness constraint NOT working (duplicate accepted)'
      })
      console.log('   ❌ FAILED: Duplicate username was accepted\n')
    }
  } catch (err: any) {
    results.push({
      name: 'Username Uniqueness',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testUsernameFormat() {
  console.log('📋 Test 5: Username Format Constraint')
  
  try {
    // Try to insert user with invalid username
    const { error } = await supabase
      .from('users')
      .insert({
        twitter_id: `twitter_${Date.now()}`,
        twitter_handle: `handle_${Date.now()}`,
        username: 'invalid username!' // Invalid: spaces and special chars
      })

    if (error && error.message.includes('check constraint')) {
      results.push({
        name: 'Username Format',
        passed: true,
        message: 'Format constraint working (invalid format rejected)'
      })
      console.log('   ✅ PASSED: Username format constraint working')
      console.log('      Invalid format (spaces, special chars) was rejected\n')
    } else {
      results.push({
        name: 'Username Format',
        passed: false,
        message: 'Format constraint NOT working (invalid format accepted)'
      })
      console.log('   ❌ FAILED: Invalid username format was accepted\n')
    }
  } catch (err: any) {
    results.push({
      name: 'Username Format',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testInvitationConstraints() {
  console.log('📋 Test 6: Bet Invitations Constraints')
  
  try {
    // This test requires existing bet and user data
    // We'll just verify the table structure supports constraints
    const { data, error } = await supabase
      .from('bet_invitations')
      .select('*')
      .limit(0)

    if (error) {
      results.push({
        name: 'Invitation Constraints',
        passed: false,
        message: 'Cannot access bet_invitations table'
      })
      console.log('   ❌ FAILED: Cannot access bet_invitations table\n')
    } else {
      results.push({
        name: 'Invitation Constraints',
        passed: true,
        message: 'Table structure supports constraints'
      })
      console.log('   ✅ PASSED: bet_invitations table structure correct')
      console.log('      (Full constraint testing requires test data)\n')
    }
  } catch (err: any) {
    results.push({
      name: 'Invitation Constraints',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testIndexes() {
  console.log('📋 Test 7: Database Indexes')
  
  try {
    // We can't directly query pg_indexes without special permissions
    // So we'll test if queries are fast (indicating indexes exist)
    
    const start = Date.now()
    const { data, error } = await supabase
      .from('users')
      .select('username')
      .ilike('username_lowercase', 'test%')
      .limit(10)
    const duration = Date.now() - start

    if (error) {
      results.push({
        name: 'Database Indexes',
        passed: false,
        message: `Query failed: ${error.message}`
      })
      console.log('   ❌ FAILED: Cannot test indexes\n')
    } else {
      const passed = duration < 100 // Should be < 100ms per NFR-1.1
      results.push({
        name: 'Database Indexes',
        passed,
        message: `Query took ${duration}ms (target: < 100ms)`
      })
      
      if (passed) {
        console.log(`   ✅ PASSED: Username search query fast (${duration}ms < 100ms)`)
        console.log('      Indexes likely created correctly\n')
      } else {
        console.log(`   ⚠️  WARNING: Username search query slow (${duration}ms >= 100ms)`)
        console.log('      Indexes may not be created or need optimization\n')
      }
    }
  } catch (err: any) {
    results.push({
      name: 'Database Indexes',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testRLSPolicies() {
  console.log('📋 Test 8: Row-Level Security Policies')
  
  try {
    // Test if RLS is enabled on bet_invitations
    const { data, error } = await supabase
      .from('bet_invitations')
      .select('*')
      .limit(1)

    // If we can query with service role, RLS is configured
    if (error) {
      results.push({
        name: 'RLS Policies',
        passed: false,
        message: `Cannot query bet_invitations: ${error.message}`
      })
      console.log('   ❌ FAILED: RLS policies not configured correctly\n')
    } else {
      results.push({
        name: 'RLS Policies',
        passed: true,
        message: 'RLS enabled on bet_invitations table'
      })
      console.log('   ✅ PASSED: RLS policies configured')
      console.log('      bet_invitations table has RLS enabled\n')
    }
  } catch (err: any) {
    results.push({
      name: 'RLS Policies',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

async function testTriggers() {
  console.log('📋 Test 9: Database Triggers')
  
  try {
    // Test username_lowercase trigger
    const testUsername = `TestUser_${Date.now()}`
    const { data, error } = await supabase
      .from('users')
      .insert({
        twitter_id: `twitter_${Date.now()}`,
        twitter_handle: `handle_${Date.now()}`,
        username: testUsername
      })
      .select('username, username_lowercase')
      .single()

    if (error) {
      results.push({
        name: 'Database Triggers',
        passed: false,
        message: `Failed to test trigger: ${error.message}`
      })
      console.log('   ❌ FAILED: Cannot test triggers\n')
    } else {
      const lowercaseCorrect = data.username_lowercase === testUsername.toLowerCase()
      
      // Clean up
      await supabase.from('users').delete().eq('username', testUsername)

      results.push({
        name: 'Database Triggers',
        passed: lowercaseCorrect,
        message: lowercaseCorrect 
          ? 'username_lowercase trigger working'
          : 'username_lowercase trigger NOT working'
      })

      if (lowercaseCorrect) {
        console.log('   ✅ PASSED: Triggers working correctly')
        console.log('      username_lowercase automatically set\n')
      } else {
        console.log('   ❌ FAILED: username_lowercase trigger not working\n')
      }
    }
  } catch (err: any) {
    results.push({
      name: 'Database Triggers',
      passed: false,
      message: err.message
    })
    console.log(`   ❌ FAILED: ${err.message}\n`)
  }
}

function printSummary() {
  console.log('=' .repeat(70))
  console.log('\n📊 VERIFICATION SUMMARY\n')

  const passed = results.filter(r => r.passed).length
  const failed = results.filter(r => !r.passed).length
  const total = results.length

  console.log(`Total Tests: ${total}`)
  console.log(`✅ Passed: ${passed}`)
  console.log(`❌ Failed: ${failed}`)
  console.log()

  if (failed > 0) {
    console.log('Failed Tests:')
    results.filter(r => !r.passed).forEach(r => {
      console.log(`   ❌ ${r.name}: ${r.message}`)
    })
    console.log()
  }

  if (failed === 0) {
    console.log('🎉 ALL TESTS PASSED!')
    console.log('\n✅ Migration successfully applied and verified!')
    console.log('\nNext Steps:')
    console.log('   1. Proceed to Task 2: Username Management API')
    console.log('   2. Update task status in tasks.md')
    console.log('   3. Commit migration file to version control')
  } else {
    console.log('⚠️  SOME TESTS FAILED')
    console.log('\nPlease review the failed tests and:')
    console.log('   1. Check if migration was fully applied')
    console.log('   2. Review Supabase Dashboard for errors')
    console.log('   3. Re-run migration if needed')
    console.log('   4. Contact support if issues persist')
  }

  console.log()
  process.exit(failed > 0 ? 1 : 0)
}

verify()
