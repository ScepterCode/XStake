/**
 * Email Authentication End-to-End Test
 * 
 * Tests the complete email/password authentication flow:
 * 1. Sign up with email/password
 * 2. Sign in with email/password
 * 3. Verify session creation
 * 4. Verify user profile creation
 */

import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'
import * as path from 'path'

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

// Test credentials
const testEmail = `test${Date.now()}@example.com`
const testPassword = 'TestPassword123!'

async function testEmailAuth() {
  console.log('🧪 Testing Email/Password Authentication Flow\n')
  console.log('=' .repeat(60))
  
  try {
    // Test 1: Sign Up
    console.log('\n📝 Test 1: Sign Up with Email/Password')
    console.log(`Email: ${testEmail}`)
    
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: testEmail,
      password: testPassword,
    })

    if (signUpError) {
      console.error('❌ Sign up failed:', signUpError.message)
      return false
    }

    if (!signUpData.user) {
      console.error('❌ No user returned from sign up')
      return false
    }

    console.log('✅ Sign up successful')
    console.log(`   User ID: ${signUpData.user.id}`)
    console.log(`   Email: ${signUpData.user.email}`)
    
    const userId = signUpData.user.id

    // Test 2: Create User Profile
    console.log('\n👤 Test 2: Create User Profile')
    
    const { error: profileError } = await supabase
      .from('users')
      .insert({
        id: userId,
        email: testEmail,
        display_name: testEmail.split('@')[0],
        account_status: 'active',
      })

    if (profileError) {
      console.error('❌ Profile creation failed:', profileError.message)
      // Continue anyway - profile might already exist
    } else {
      console.log('✅ User profile created')
    }

    // Test 3: Sign Out
    console.log('\n🚪 Test 3: Sign Out')
    
    const { error: signOutError } = await supabase.auth.signOut()
    
    if (signOutError) {
      console.error('❌ Sign out failed:', signOutError.message)
      return false
    }
    
    console.log('✅ Sign out successful')

    // Test 4: Sign In
    console.log('\n🔐 Test 4: Sign In with Email/Password')
    
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: testEmail,
      password: testPassword,
    })

    if (signInError) {
      console.error('❌ Sign in failed:', signInError.message)
      return false
    }

    if (!signInData.session) {
      console.error('❌ No session created')
      return false
    }

    console.log('✅ Sign in successful')
    console.log(`   Session: ${signInData.session.access_token.substring(0, 20)}...`)
    console.log(`   Expires: ${new Date(signInData.session.expires_at! * 1000).toISOString()}`)

    // Test 5: Verify User Profile
    console.log('\n🔍 Test 5: Verify User Profile')
    
    const { data: profile, error: profileFetchError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single()

    if (profileFetchError) {
      console.error('❌ Failed to fetch profile:', profileFetchError.message)
      return false
    }

    if (!profile) {
      console.error('❌ Profile not found')
      return false
    }

    console.log('✅ User profile verified')
    console.log(`   Display Name: ${profile.display_name}`)
    console.log(`   Account Status: ${profile.account_status}`)
    console.log(`   Created At: ${profile.created_at}`)

    // Test 6: Get Current User
    console.log('\n👥 Test 6: Get Current User')
    
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError) {
      console.error('❌ Failed to get user:', userError.message)
      return false
    }

    if (!user) {
      console.error('❌ No user found')
      return false
    }

    console.log('✅ Current user retrieved')
    console.log(`   User ID: ${user.id}`)
    console.log(`   Email: ${user.email}`)

    // Cleanup
    console.log('\n🧹 Cleanup: Signing out')
    await supabase.auth.signOut()

    console.log('\n' + '='.repeat(60))
    console.log('✅ All tests passed!')
    console.log('\n📋 Summary:')
    console.log('   ✅ Sign up with email/password')
    console.log('   ✅ User profile creation')
    console.log('   ✅ Sign out')
    console.log('   ✅ Sign in with email/password')
    console.log('   ✅ Session creation')
    console.log('   ✅ User profile verification')
    console.log('   ✅ Get current user')
    
    return true

  } catch (error) {
    console.error('\n❌ Unexpected error:', error)
    return false
  }
}

// Run the test
testEmailAuth()
  .then((success) => {
    process.exit(success ? 0 : 1)
  })
  .catch((error) => {
    console.error('Fatal error:', error)
    process.exit(1)
  })
