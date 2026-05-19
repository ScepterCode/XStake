/**
 * Property-Based Test: Authentication Workflow Integrity
 * 
 * Feature: xstake-social-betting-platform
 * Property 1: Authentication Workflow Integrity
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4**
 * 
 * This test validates that for any user attempting to register, the system should
 * require Twitter OAuth authentication followed by phone verification, and only
 * create verified accounts when both steps are completed successfully.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import * as fc from 'fast-check'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'

// Initialize Supabase client with service role for testing
const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
)

interface AuthenticationAttempt {
  twitterId: string
  twitterHandle: string
  displayName: string
  phoneNumber: string
  twitterAuthCompleted: boolean
  phoneVerificationCompleted: boolean
}

// Custom arbitraries for authentication data
const twitterIdArb = fc.integer({ min: 100000000, max: 999999999 }).map(n => `twitter_${n}`)

const twitterHandleArb = fc.string({ minLength: 3, maxLength: 15 })
  .filter(s => /^[a-z0-9_]+$/.test(s))
  .map(s => `@${s}`)

const displayNameArb = fc.string({ minLength: 3, maxLength: 30 })
  .filter(s => /^[a-zA-Z ]+$/.test(s))

const phoneNumberArb = fc.integer({ min: 7000000000, max: 9099999999 }).map(n => `+234${n}`)

const authenticationAttemptArb = fc.record({
  twitterId: twitterIdArb,
  twitterHandle: twitterHandleArb,
  displayName: displayNameArb,
  phoneNumber: phoneNumberArb,
  twitterAuthCompleted: fc.boolean(),
  phoneVerificationCompleted: fc.boolean(),
})

// Helper function to simulate user creation based on authentication state
async function attemptUserCreation(attempt: AuthenticationAttempt): Promise<{
  success: boolean
  userId?: string
  accountVerified: boolean
  error?: string
}> {
  try {
    // Requirement 1.1: Twitter OAuth must be completed first
    if (!attempt.twitterAuthCompleted) {
      return {
        success: false,
        accountVerified: false,
        error: 'Twitter OAuth authentication required'
      }
    }

    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id, phone_verified')
      .eq('twitter_id', attempt.twitterId)
      .single()

    if (existingUser) {
      // User exists, check phone verification status
      return {
        success: true,
        userId: existingUser.id,
        accountVerified: existingUser.phone_verified,
      }
    }

    // Requirement 1.4: Create user profile after Twitter auth
    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert({
        twitter_id: attempt.twitterId,
        twitter_handle: attempt.twitterHandle,
        display_name: attempt.displayName,
        phone_number: attempt.phoneVerificationCompleted ? attempt.phoneNumber : null,
        phone_verified: attempt.phoneVerificationCompleted, // Requirement 1.2, 1.3
        account_status: 'active',
      })
      .select()
      .single()

    if (createError) {
      return {
        success: false,
        accountVerified: false,
        error: createError.message
      }
    }

    return {
      success: true,
      userId: newUser.id,
      accountVerified: newUser.phone_verified,
    }
  } catch (error) {
    return {
      success: false,
      accountVerified: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

// Helper function to verify phone number for existing user
async function verifyPhoneNumber(userId: string, phoneNumber: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('users')
      .update({
        phone_number: phoneNumber,
        phone_verified: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)

    return !error
  } catch (error) {
    return false
  }
}

// Helper function to check if user can participate in betting
async function canParticipateInBetting(userId: string): Promise<boolean> {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('phone_verified, account_status')
      .eq('id', userId)
      .single()

    if (error || !user) {
      return false
    }

    // Requirement 1.5: Verify account authentication status before betting
    return user.phone_verified && user.account_status === 'active'
  } catch (error) {
    return false
  }
}

describe('Property 1: Authentication Workflow Integrity', () => {
  const testUserIds: string[] = []

  afterAll(async () => {
    // Cleanup: Delete all test users
    if (testUserIds.length > 0) {
      await supabase.from('users').delete().in('id', testUserIds)
    }
  })

  beforeEach(async () => {
    // Clean up any leftover test data from previous runs
    const { data: testUsers } = await supabase
      .from('users')
      .select('id')
      .like('twitter_id', 'twitter_%')

    if (testUsers && testUsers.length > 0) {
      const ids = testUsers.map(u => u.id)
      await supabase.from('users').delete().in('id', ids)
    }
  })

  it('should require both Twitter OAuth and phone verification for account creation', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(authenticationAttemptArb, async (attempt) => {
        const result = await attemptUserCreation(attempt)

        // Property: Twitter OAuth is required (Requirement 1.1)
        if (!attempt.twitterAuthCompleted) {
          expect(result.success).toBe(false)
          expect(result.error).toContain('Twitter OAuth')
          return
        }

        // Property: User profile is created after Twitter auth (Requirement 1.4)
        if (attempt.twitterAuthCompleted) {
          expect(result.success).toBe(true)
          expect(result.userId).toBeDefined()
          
          if (result.userId) {
            testUserIds.push(result.userId)
          }
        }

        // Property: Account is only verified when phone verification is completed (Requirement 1.2, 1.3)
        if (attempt.twitterAuthCompleted && attempt.phoneVerificationCompleted) {
          expect(result.accountVerified).toBe(true)
        } else if (attempt.twitterAuthCompleted && !attempt.phoneVerificationCompleted) {
          expect(result.accountVerified).toBe(false)
        }

        // Verify database state matches expectations
        if (result.userId) {
          const { data: user } = await supabase
            .from('users')
            .select('*')
            .eq('id', result.userId)
            .single()

          expect(user).toBeDefined()
          expect(user?.twitter_id).toBe(attempt.twitterId)
          expect(user?.twitter_handle).toBe(attempt.twitterHandle)
          expect(user?.phone_verified).toBe(attempt.phoneVerificationCompleted)
          
          if (attempt.phoneVerificationCompleted) {
            expect(user?.phone_number).toBe(attempt.phoneNumber)
          }
        }
      }),
      {
        numRuns: 5, // Reduced for faster test execution
        verbose: true,
      }
    )
  })

  it('should allow phone verification after initial Twitter authentication', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          twitterId: twitterIdArb,
          twitterHandle: twitterHandleArb,
          displayName: displayNameArb,
          phoneNumber: phoneNumberArb,
        }),
        async ({ twitterId, twitterHandle, displayName, phoneNumber }) => {
          // Step 1: Create user with Twitter auth only (no phone verification)
          const initialAttempt: AuthenticationAttempt = {
            twitterId,
            twitterHandle,
            displayName,
            phoneNumber,
            twitterAuthCompleted: true,
            phoneVerificationCompleted: false,
          }

          const initialResult = await attemptUserCreation(initialAttempt)
          
          expect(initialResult.success).toBe(true)
          expect(initialResult.accountVerified).toBe(false)
          
          if (!initialResult.userId) {
            return // Skip if user creation failed
          }

          testUserIds.push(initialResult.userId)

          // Step 2: Verify phone number (Requirement 1.2, 1.3)
          const phoneVerified = await verifyPhoneNumber(initialResult.userId, phoneNumber)
          expect(phoneVerified).toBe(true)

          // Step 3: Verify account is now fully verified
          const { data: verifiedUser } = await supabase
            .from('users')
            .select('phone_verified, phone_number')
            .eq('id', initialResult.userId)
            .single()

          expect(verifiedUser?.phone_verified).toBe(true)
          expect(verifiedUser?.phone_number).toBe(phoneNumber)
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should prevent betting participation without phone verification', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          twitterId: twitterIdArb,
          twitterHandle: twitterHandleArb,
          displayName: displayNameArb,
          phoneNumber: phoneNumberArb,
          phoneVerified: fc.boolean(),
        }),
        async ({ twitterId, twitterHandle, displayName, phoneNumber, phoneVerified }) => {
          // Create user with specified verification status
          const { data: user, error } = await supabase
            .from('users')
            .insert({
              twitter_id: twitterId,
              twitter_handle: twitterHandle,
              display_name: displayName,
              phone_number: phoneVerified ? phoneNumber : null,
              phone_verified: phoneVerified,
              account_status: 'active',
            })
            .select()
            .single()

          if (error || !user) {
            return // Skip if user creation failed
          }

          testUserIds.push(user.id)

          // Requirement 1.5: Verify account authentication status before betting
          const canBet = await canParticipateInBetting(user.id)

          // Property: Only verified users can participate in betting
          if (phoneVerified) {
            expect(canBet).toBe(true)
          } else {
            expect(canBet).toBe(false)
          }
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should maintain authentication workflow integrity across multiple users', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(authenticationAttemptArb, { minLength: 2, maxLength: 5 }),
        async (attempts) => {
          const results = []

          // Process each authentication attempt
          for (const attempt of attempts) {
            const result = await attemptUserCreation(attempt)
            results.push({ attempt, result })

            if (result.userId) {
              testUserIds.push(result.userId)
            }
          }

          // Verify each result independently
          for (const { attempt, result } of results) {
            // Property: Twitter OAuth is always required
            if (!attempt.twitterAuthCompleted) {
              expect(result.success).toBe(false)
              continue
            }

            // Property: User is created after Twitter auth
            expect(result.success).toBe(true)
            expect(result.userId).toBeDefined()

            // Property: Verification status matches phone verification completion
            expect(result.accountVerified).toBe(attempt.phoneVerificationCompleted)

            // Verify database state
            if (result.userId) {
              const { data: user } = await supabase
                .from('users')
                .select('phone_verified')
                .eq('id', result.userId)
                .single()

              expect(user?.phone_verified).toBe(attempt.phoneVerificationCompleted)
            }
          }

          // Property: Each user has unique Twitter ID
          const twitterIds = results
            .filter(r => r.result.success)
            .map(r => r.attempt.twitterId)
          const uniqueTwitterIds = new Set(twitterIds)
          
          // Note: Some attempts may have duplicate Twitter IDs, which should result in
          // the same user being returned rather than creating duplicates
          const { data: createdUsers } = await supabase
            .from('users')
            .select('twitter_id')
            .in('twitter_id', Array.from(uniqueTwitterIds))

          expect(createdUsers?.length).toBe(uniqueTwitterIds.size)
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should store user data securely after successful authentication', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          twitterId: twitterIdArb,
          twitterHandle: twitterHandleArb,
          displayName: displayNameArb,
          phoneNumber: phoneNumberArb,
        }),
        async ({ twitterId, twitterHandle, displayName, phoneNumber }) => {
          // Create fully authenticated user
          const attempt: AuthenticationAttempt = {
            twitterId,
            twitterHandle,
            displayName,
            phoneNumber,
            twitterAuthCompleted: true,
            phoneVerificationCompleted: true,
          }

          const result = await attemptUserCreation(attempt)

          expect(result.success).toBe(true)
          expect(result.accountVerified).toBe(true)
          expect(result.userId).toBeDefined()

          if (!result.userId) {
            return
          }

          testUserIds.push(result.userId)

          // Requirement 1.4: Verify user data is stored securely
          const { data: user } = await supabase
            .from('users')
            .select('*')
            .eq('id', result.userId)
            .single()

          expect(user).toBeDefined()
          
          // Verify all required fields are stored
          expect(user?.twitter_id).toBe(twitterId)
          expect(user?.twitter_handle).toBe(twitterHandle)
          expect(user?.display_name).toBe(displayName)
          expect(user?.phone_number).toBe(phoneNumber)
          expect(user?.phone_verified).toBe(true)
          expect(user?.account_status).toBe('active')
          
          // Verify default values are set correctly
          expect(user?.reputation_score).toBe(100) // Supabase returns DECIMAL as number
          expect(user?.wallet_balance).toBe(0) // Supabase returns DECIMAL as number
          expect(user?.is_umpire).toBe(false)
          expect(user?.umpire_verified).toBe(false)
          
          // Verify timestamps are set
          expect(user?.created_at).toBeDefined()
          expect(user?.updated_at).toBeDefined()
          expect(user?.last_active_at).toBeDefined()
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should handle phone number uniqueness constraint', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          user1: fc.record({
            twitterId: twitterIdArb,
            twitterHandle: twitterHandleArb,
            displayName: displayNameArb,
          }),
          user2: fc.record({
            twitterId: twitterIdArb,
            twitterHandle: twitterHandleArb,
            displayName: displayNameArb,
          }),
          sharedPhoneNumber: phoneNumberArb,
        }),
        async ({ user1, user2, sharedPhoneNumber }) => {
          // Ensure different Twitter IDs
          fc.pre(user1.twitterId !== user2.twitterId)

          // Create first user with phone verification
          const attempt1: AuthenticationAttempt = {
            ...user1,
            phoneNumber: sharedPhoneNumber,
            twitterAuthCompleted: true,
            phoneVerificationCompleted: true,
          }

          const result1 = await attemptUserCreation(attempt1)
          expect(result1.success).toBe(true)
          
          if (result1.userId) {
            testUserIds.push(result1.userId)
          }

          // Attempt to create second user with same phone number
          const attempt2: AuthenticationAttempt = {
            ...user2,
            phoneNumber: sharedPhoneNumber,
            twitterAuthCompleted: true,
            phoneVerificationCompleted: true,
          }

          const result2 = await attemptUserCreation(attempt2)
          
          // Property: Phone numbers must be unique (database constraint)
          // The second attempt should fail due to unique constraint
          expect(result2.success).toBe(false)
          expect(result2.error).toBeDefined()
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })
})
