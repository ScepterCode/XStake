/**
 * Authentication and Database Connection Test Script
 * 
 * Tests:
 * 1. Supabase connection
 * 2. Email authentication setup
 * 3. Twitter OAuth configuration
 * 4. Database connectivity
 * 5. User profile creation
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createClient } from '@supabase/supabase-js'

// Load environment variables
config({ path: resolve(__dirname, '../.env.local') })

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

interface TestResult {
  name: string
  status: 'PASS' | 'FAIL' | 'SKIP'
  message: string
  details?: any
}

const results: TestResult[] = []

function logTest(result: TestResult) {
  results.push(result)
  const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⏭️'
  console.log(`${icon} ${result.name}: ${result.message}`)
  if (result.details) {
    console.log(`   Details:`, result.details)
  }
}

async function testSupabaseConnection() {
  console.log('\n🔍 Testing Supabase Connection...\n')
  
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    
    // Test basic connection
    const { data, error } = await supabase.from('users').select('count').limit(1)
    
    if (error) {
      logTest({
        name: 'Supabase Connection',
        status: 'FAIL',
        message: 'Failed to connect to Supabase',
        details: error.message
      })
      return false
    }
    
    logTest({
      name: 'Supabase Connection',
      status: 'PASS',
      message: 'Successfully connected to Supabase'
    })
    return true
  } catch (error: any) {
    logTest({
      name: 'Supabase Connection',
      status: 'FAIL',
      message: 'Connection error',
      details: error.message
    })
    return false
  }
}

async function testEmailAuthSetup() {
  console.log('\n🔍 Testing Email Authentication Setup...\n')
  
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    
    // Try to sign up with a test email
    const testEmail = `test.user.${Date.now()}@xstake.test`
    const testPassword = 'TestPassword123!'
    
    const { data, error } = await supabase.auth.signUp({
      email: testEmail,
      password: testPassword,
    })
    
    if (error) {
      if (error.message.includes('Email signups are disabled')) {
        logTest({
          name: 'Email Authentication',
          status: 'FAIL',
          message: 'Email authentication is DISABLED in Supabase',
          details: 'Go to Supabase Dashboard → Authentication → Providers → Enable Email'
        })
        return false
      }
      
      logTest({
        name: 'Email Authentication',
        status: 'FAIL',
        message: 'Email auth error',
        details: error.message
      })
      return false
    }
    
    if (data.user) {
      logTest({
        name: 'Email Authentication',
        status: 'PASS',
        message: 'Email authentication is ENABLED and working',
        details: {
          userId: data.user.id,
          email: data.user.email,
          confirmationRequired: !data.session
        }
      })
      
      // Clean up test user
      const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      })
      await adminClient.auth.admin.deleteUser(data.user.id)
      
      return true
    }
    
    logTest({
      name: 'Email Authentication',
      status: 'FAIL',
      message: 'No user created',
      details: 'Unknown error'
    })
    return false
  } catch (error: any) {
    logTest({
      name: 'Email Authentication',
      status: 'FAIL',
      message: 'Test error',
      details: error.message
    })
    return false
  }
}

async function testTwitterOAuthSetup() {
  console.log('\n🔍 Testing Twitter OAuth Configuration...\n')
  
  const twitterClientId = process.env.TWITTER_CLIENT_ID
  const twitterClientSecret = process.env.TWITTER_CLIENT_SECRET
  
  if (!twitterClientId || twitterClientId === 'your_twitter_client_id') {
    logTest({
      name: 'Twitter OAuth Config',
      status: 'SKIP',
      message: 'Twitter OAuth not configured (optional)',
      details: 'Set TWITTER_CLIENT_ID and TWITTER_CLIENT_SECRET in .env.local to enable'
    })
    return false
  }
  
  if (!twitterClientSecret || twitterClientSecret === 'your_twitter_client_secret') {
    logTest({
      name: 'Twitter OAuth Config',
      status: 'FAIL',
      message: 'Twitter Client Secret not configured',
      details: 'Set TWITTER_CLIENT_SECRET in .env.local'
    })
    return false
  }
  
  logTest({
    name: 'Twitter OAuth Config',
    status: 'PASS',
    message: 'Twitter OAuth credentials are configured',
    details: {
      clientId: twitterClientId.substring(0, 10) + '...',
      note: 'Actual OAuth flow requires browser testing'
    }
  })
  return true
}

async function testDatabaseSchema() {
  console.log('\n🔍 Testing Database Schema...\n')
  
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
    
    // Test users table
    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('id')
      .limit(1)
    
    if (usersError) {
      logTest({
        name: 'Database Schema - users table',
        status: 'FAIL',
        message: 'Users table not accessible',
        details: usersError.message
      })
      return false
    }
    
    logTest({
      name: 'Database Schema - users table',
      status: 'PASS',
      message: 'Users table exists and is accessible'
    })
    
    // Test bets table
    const { data: betsData, error: betsError } = await supabase
      .from('bets')
      .select('id')
      .limit(1)
    
    if (betsError) {
      logTest({
        name: 'Database Schema - bets table',
        status: 'FAIL',
        message: 'Bets table not accessible',
        details: betsError.message
      })
      return false
    }
    
    logTest({
      name: 'Database Schema - bets table',
      status: 'PASS',
      message: 'Bets table exists and is accessible'
    })
    
    // Test notifications table
    const { data: notificationsData, error: notificationsError } = await supabase
      .from('notifications')
      .select('id')
      .limit(1)
    
    if (notificationsError) {
      logTest({
        name: 'Database Schema - notifications table',
        status: 'FAIL',
        message: 'Notifications table not accessible',
        details: notificationsError.message
      })
      return false
    }
    
    logTest({
      name: 'Database Schema - notifications table',
      status: 'PASS',
      message: 'Notifications table exists and is accessible'
    })
    
    return true
  } catch (error: any) {
    logTest({
      name: 'Database Schema',
      status: 'FAIL',
      message: 'Schema test error',
      details: error.message
    })
    return false
  }
}

async function testUserProfileCreation() {
  console.log('\n🔍 Testing User Profile Creation...\n')
  
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
    
    // Create test user
    const testEmail = `profile.test.${Date.now()}@xstake.test`
    const testPassword = 'TestPassword123!'
    
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: testEmail,
      password: testPassword,
    })
    
    if (authError || !authData.user) {
      logTest({
        name: 'User Profile Creation',
        status: 'FAIL',
        message: 'Failed to create test user',
        details: authError?.message
      })
      return false
    }
    
    const userId = authData.user.id
    
    // Try to create user profile
    const { data: profileData, error: profileError } = await adminClient
      .from('users')
      .insert({
        id: userId,
        email: testEmail,
        display_name: 'Test User',
        account_status: 'active'
      })
      .select()
      .single()
    
    if (profileError) {
      logTest({
        name: 'User Profile Creation',
        status: 'FAIL',
        message: 'Failed to create user profile',
        details: profileError.message
      })
      
      // Clean up
      await adminClient.auth.admin.deleteUser(userId)
      return false
    }
    
    logTest({
      name: 'User Profile Creation',
      status: 'PASS',
      message: 'User profile created successfully',
      details: {
        userId: profileData.id,
        email: profileData.email,
        displayName: profileData.display_name
      }
    })
    
    // Clean up
    await adminClient.from('users').delete().eq('id', userId)
    await adminClient.auth.admin.deleteUser(userId)
    
    return true
  } catch (error: any) {
    logTest({
      name: 'User Profile Creation',
      status: 'FAIL',
      message: 'Test error',
      details: error.message
    })
    return false
  }
}

async function runAllTests() {
  console.log('╔════════════════════════════════════════════════════════════╗')
  console.log('║   XStake Authentication & Database Connection Tests       ║')
  console.log('╚════════════════════════════════════════════════════════════╝')
  
  const connectionOk = await testSupabaseConnection()
  
  if (!connectionOk) {
    console.log('\n❌ Cannot proceed with tests - Supabase connection failed\n')
    return
  }
  
  await testEmailAuthSetup()
  await testTwitterOAuthSetup()
  await testDatabaseSchema()
  await testUserProfileCreation()
  
  // Summary
  console.log('\n╔════════════════════════════════════════════════════════════╗')
  console.log('║                      Test Summary                          ║')
  console.log('╚════════════════════════════════════════════════════════════╝\n')
  
  const passed = results.filter(r => r.status === 'PASS').length
  const failed = results.filter(r => r.status === 'FAIL').length
  const skipped = results.filter(r => r.status === 'SKIP').length
  
  console.log(`✅ Passed:  ${passed}`)
  console.log(`❌ Failed:  ${failed}`)
  console.log(`⏭️  Skipped: ${skipped}`)
  console.log(`📊 Total:   ${results.length}\n`)
  
  if (failed === 0) {
    console.log('🎉 All tests passed! Your authentication and database are properly configured.\n')
  } else {
    console.log('⚠️  Some tests failed. Please review the errors above and fix the issues.\n')
  }
}

// Run tests
runAllTests().catch(console.error)
