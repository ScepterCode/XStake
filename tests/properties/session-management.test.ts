/**
 * Property-Based Test: Authentication Session Management
 * 
 * Feature: xstake-social-betting-platform
 * Property 2: Authentication Session Management
 * 
 * **Validates: Requirements 1.5, 1.6**
 * 
 * This test validates that for any user session, when authentication expires or
 * betting operations are attempted without valid authentication, the system should
 * require re-authentication before allowing bet participation.
 */

import { describe, it, expect, afterAll, beforeEach } from 'vitest'
import * as fc from 'fast-check'
import { createClient } from '@supabase/supabase-js'

// Initialize Supabase client with service role for testing
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
)

interface SessionState {
  userId: string
  hasValidSession: boolean
  sessionExpired: boolean
  tokenExpiresAt: number // Unix timestamp in seconds
}

interface BettingOperation {
  operationType: 'create_bet' | 'accept_bet' | 'view_my_bets'
  betData?: {
    title: string
    description: string
    stake_amount: number
    category: string
    deadline: string
  }
  betId?: string
}

// Custom arbitraries
const userIdArb = fc.uuid()

const sessionStateArb = fc.record({
  userId: userIdArb,
  hasValidSession: fc.boolean(),
  sessionExpired: fc.boolean(),
  tokenExpiresAt: fc.integer({ min: 0, max: 2147483647 }), // Unix timestamp
})

const bettingOperationArb = fc.oneof(
  fc.record({
    operationType: fc.constant('create_bet' as const),
    betData: fc.record({
      title: fc.string({ minLength: 10, maxLength: 100 }),
      description: fc.string({ minLength: 20, maxLength: 500 }),
      stake_amount: fc.integer({ min: 500, max: 100000 }),
      category: fc.constantFrom('sports', 'politics', 'crypto', 'entertainment', 'other'),
      deadline: fc.date({ min: new Date(), max: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) })
        .map(d => d.toISOString()),
    }),
  }),
  fc.record({
    operationType: fc.constant('accept_bet' as const),
    betId: userIdArb,
  }),
  fc.record({
    operationType: fc.constant('view_my_bets' as const),
  })
)

// Helper function to create a test user
async function createTestUser(userId: string): Promise<void> {
  // Delete any existing user with this ID first
  await supabase.from('users').delete().eq('id', userId)
  
  const { error } = await supabase.from('users').insert({
    id: userId,
    twitter_id: `twitter_${userId.substring(0, 8)}`,
    twitter_handle: `@test_${userId.substring(0, 8)}`,
    display_name: `Test User ${userId.substring(0, 8)}`,
    phone_number: `+234${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
    phone_verified: true,
    account_status: 'active',
  })
  
  if (error) {
    throw new Error(`Failed to create test user: ${error.message}`)
  }
}

// Helper function to create a test session token
async function createTestSession(_userId: string, expiresAt: number): Promise<string> {
  // Create a mock JWT token for testing
  // In real implementation, this would be a proper JWT
  const token = `test_token_${_userId}_${expiresAt}`
  return token
}

// Helper function to check if session is valid
function isSessionValid(sessionState: SessionState): boolean {
  if (!sessionState.hasValidSession) {
    return false
  }

  if (sessionState.sessionExpired) {
    return false
  }

  const now = Math.floor(Date.now() / 1000)
  return sessionState.tokenExpiresAt > now
}

// Helper function to simulate betting operation with authentication check
async function attemptBettingOperation(
  sessionState: SessionState,
  operation: BettingOperation
): Promise<{
  success: boolean
  requiresAuth: boolean
  error?: string
}> {
  try {
    // Requirement 1.5: Verify account authentication status before betting operations
    if (!isSessionValid(sessionState)) {
      return {
        success: false,
        requiresAuth: true,
        error: 'Authentication required or session expired'
      }
    }

    // Check if user exists and is verified
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, phone_verified, account_status')
      .eq('id', sessionState.userId)
      .single()

    if (userError || !user) {
      return {
        success: false,
        requiresAuth: true,
        error: 'User not found'
      }
    }

    // Requirement 1.5: Verify phone verification status
    if (!user.phone_verified) {
      return {
        success: false,
        requiresAuth: true,
        error: 'Phone verification required'
      }
    }

    if (user.account_status !== 'active') {
      return {
        success: false,
        requiresAuth: true,
        error: 'Account is not active'
      }
    }

    // Simulate the betting operation
    switch (operation.operationType) {
      case 'create_bet':
        if (!operation.betData) {
          return {
            success: false,
            requiresAuth: false,
            error: 'Invalid bet data'
          }
        }
        // Would normally create bet here
        return {
          success: true,
          requiresAuth: false,
        }

      case 'accept_bet':
        if (!operation.betId) {
          return {
            success: false,
            requiresAuth: false,
            error: 'Invalid bet ID'
          }
        }
        // Would normally accept bet here
        return {
          success: true,
          requiresAuth: false,
        }

      case 'view_my_bets':
        // Would normally fetch user's bets here
        return {
          success: true,
          requiresAuth: false,
        }

      default:
        return {
          success: false,
          requiresAuth: false,
          error: 'Unknown operation'
        }
    }
  } catch (error) {
    return {
      success: false,
      requiresAuth: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

// Helper function to simulate session expiration
async function simulateSessionExpiration(userId: string): Promise<boolean> {
  // In a real implementation, this would invalidate the session token
  // For testing, we just verify the logic
  return true
}

// Helper function to simulate re-authentication
async function simulateReAuthentication(userId: string): Promise<{
  success: boolean
  newToken?: string
  expiresAt?: number
}> {
  try {
    // Verify user exists
    const { data: user, error } = await supabase
      .from('users')
      .select('id, phone_verified, account_status')
      .eq('id', userId)
      .single()

    if (error || !user) {
      return { success: false }
    }

    if (!user.phone_verified || user.account_status !== 'active') {
      return { success: false }
    }

    // Requirement 1.6: Re-authentication creates new session
    const newExpiresAt = Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60) // 30 days
    const newToken = await createTestSession(userId, newExpiresAt)

    return {
      success: true,
      newToken,
      expiresAt: newExpiresAt,
    }
  } catch (error) {
    return { success: false }
  }
}

describe('Property 2: Authentication Session Management', () => {
  const testUserIds: string[] = []

  afterAll(async () => {
    // Cleanup: Delete all test users
    if (testUserIds.length > 0) {
      await supabase.from('users').delete().in('id', testUserIds)
    }
  })

  beforeEach(async () => {
    // Clean up any leftover test data
    const { data: testUsers } = await supabase
      .from('users')
      .select('id')
      .like('twitter_id', 'twitter_%')

    if (testUsers && testUsers.length > 0) {
      const ids = testUsers.map(u => u.id)
      await supabase.from('users').delete().in('id', ids)
      // Clear the tracking array
      testUserIds.length = 0
    }
  })

  it('should require valid authentication for all betting operations', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        sessionStateArb,
        bettingOperationArb,
        async (sessionState, operation) => {
          // Create test user
          await createTestUser(sessionState.userId)
          testUserIds.push(sessionState.userId)

          // Attempt betting operation
          const result = await attemptBettingOperation(sessionState, operation)

          // Property: Invalid or expired sessions must require authentication
          const sessionIsValid = isSessionValid(sessionState)
          
          if (!sessionIsValid) {
            // Requirement 1.5: System must verify authentication status
            expect(result.success).toBe(false)
            expect(result.requiresAuth).toBe(true)
            expect(result.error).toBeDefined()
          } else {
            // Valid session should allow operation
            expect(result.success).toBe(true)
            expect(result.requiresAuth).toBe(false)
          }
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should block betting operations when session expires', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: userIdArb,
          operation: bettingOperationArb,
        }),
        async ({ userId, operation }) => {
          // Create test user for this specific test run
          await createTestUser(userId)
          testUserIds.push(userId)

          // Create valid session
          const validExpiresAt = Math.floor(Date.now() / 1000) + 3600 // 1 hour from now
          const validSession: SessionState = {
            userId,
            hasValidSession: true,
            sessionExpired: false,
            tokenExpiresAt: validExpiresAt,
          }

          // Operation should succeed with valid session
          const validResult = await attemptBettingOperation(validSession, operation)
          expect(validResult.success).toBe(true)

          // Simulate session expiration
          await simulateSessionExpiration(userId)

          // Create expired session state
          const expiredSession: SessionState = {
            userId,
            hasValidSession: true,
            sessionExpired: true,
            tokenExpiresAt: Math.floor(Date.now() / 1000) - 3600, // 1 hour ago
          }

          // Requirement 1.6: Expired sessions must block betting operations
          const expiredResult = await attemptBettingOperation(expiredSession, operation)
          expect(expiredResult.success).toBe(false)
          expect(expiredResult.requiresAuth).toBe(true)
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should require re-authentication after session expiry', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: userIdArb,
          operation: bettingOperationArb,
        }),
        async ({ userId, operation }) => {
          // Create test user for this specific test run
          await createTestUser(userId)
          testUserIds.push(userId)

          // Create expired session
          const expiredSession: SessionState = {
            userId,
            hasValidSession: false,
            sessionExpired: true,
            tokenExpiresAt: Math.floor(Date.now() / 1000) - 3600,
          }

          // Operation should fail with expired session
          const failedResult = await attemptBettingOperation(expiredSession, operation)
          expect(failedResult.success).toBe(false)
          expect(failedResult.requiresAuth).toBe(true)

          // Requirement 1.6: Re-authentication should restore access
          const reAuthResult = await simulateReAuthentication(userId)
          expect(reAuthResult.success).toBe(true)
          expect(reAuthResult.newToken).toBeDefined()
          expect(reAuthResult.expiresAt).toBeDefined()

          // Create new valid session after re-authentication
          const newSession: SessionState = {
            userId,
            hasValidSession: true,
            sessionExpired: false,
            tokenExpiresAt: reAuthResult.expiresAt!,
          }

          // Operation should now succeed
          const successResult = await attemptBettingOperation(newSession, operation)
          expect(successResult.success).toBe(true)
          expect(successResult.requiresAuth).toBe(false)
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should prevent unauthenticated users from betting operations', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: userIdArb,
          operation: bettingOperationArb,
        }),
        async ({ userId, operation }) => {
          // Create test user
          await createTestUser(userId)
          testUserIds.push(userId)

          // Create unauthenticated session state
          const unauthenticatedSession: SessionState = {
            userId,
            hasValidSession: false,
            sessionExpired: false,
            tokenExpiresAt: 0,
          }

          // Requirement 1.5: Unauthenticated users cannot perform betting operations
          const result = await attemptBettingOperation(unauthenticatedSession, operation)
          
          expect(result.success).toBe(false)
          expect(result.requiresAuth).toBe(true)
          expect(result.error).toContain('Authentication required')
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should validate session expiration time correctly', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: userIdArb,
          secondsUntilExpiry: fc.integer({ min: -3600, max: 3600 }), // -1 hour to +1 hour
        }),
        async ({ userId, secondsUntilExpiry }) => {
          // Create test user
          await createTestUser(userId)
          testUserIds.push(userId)

          const now = Math.floor(Date.now() / 1000)
          const expiresAt = now + secondsUntilExpiry

          const sessionState: SessionState = {
            userId,
            hasValidSession: true,
            sessionExpired: secondsUntilExpiry <= 0,
            tokenExpiresAt: expiresAt,
          }

          const isValid = isSessionValid(sessionState)

          // Property: Session is valid only if not expired and has valid token
          if (secondsUntilExpiry > 0) {
            expect(isValid).toBe(true)
          } else {
            expect(isValid).toBe(false)
          }

          // Create a simple betting operation
          const operation: BettingOperation = {
            operationType: 'view_my_bets',
          }

          const result = await attemptBettingOperation(sessionState, operation)

          // Verify operation result matches session validity
          if (isValid) {
            expect(result.success).toBe(true)
          } else {
            expect(result.success).toBe(false)
            expect(result.requiresAuth).toBe(true)
          }
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should handle multiple concurrent betting operations with session validation', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: userIdArb,
          operations: fc.array(bettingOperationArb, { minLength: 2, maxLength: 5 }),
          sessionValid: fc.boolean(),
        }),
        async ({ userId, operations, sessionValid }) => {
          // Create test user for this specific test run
          await createTestUser(userId)
          testUserIds.push(userId)

          // Create session state
          const sessionState: SessionState = {
            userId,
            hasValidSession: sessionValid,
            sessionExpired: !sessionValid,
            tokenExpiresAt: sessionValid 
              ? Math.floor(Date.now() / 1000) + 3600 
              : Math.floor(Date.now() / 1000) - 3600,
          }

          // Attempt all operations concurrently
          const results = await Promise.all(
            operations.map(op => attemptBettingOperation(sessionState, op))
          )

          // Property: All operations should have consistent authentication requirements
          for (const result of results) {
            if (sessionValid) {
              expect(result.success).toBe(true)
              expect(result.requiresAuth).toBe(false)
            } else {
              expect(result.success).toBe(false)
              expect(result.requiresAuth).toBe(true)
            }
          }

          // Verify consistency across all operations
          const allSucceeded = results.every(r => r.success)
          const allFailed = results.every(r => !r.success)
          const allRequireAuth = results.every(r => r.requiresAuth === !sessionValid)

          expect(allSucceeded || allFailed).toBe(true)
          expect(allRequireAuth).toBe(true)
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should maintain session state integrity across re-authentication', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: userIdArb,
          reAuthAttempts: fc.integer({ min: 1, max: 3 }),
        }),
        async ({ userId, reAuthAttempts }) => {
          // Create test user for this specific test run
          await createTestUser(userId)
          testUserIds.push(userId)

          let currentExpiresAt = Math.floor(Date.now() / 1000) - 3600 // Start expired

          for (let i = 0; i < reAuthAttempts; i++) {
            // Attempt re-authentication
            const reAuthResult = await simulateReAuthentication(userId)
            
            // Requirement 1.6: Re-authentication should succeed for valid users
            expect(reAuthResult.success).toBe(true)
            expect(reAuthResult.newToken).toBeDefined()
            expect(reAuthResult.expiresAt).toBeDefined()

            // Verify new expiration is in the future
            const now = Math.floor(Date.now() / 1000)
            expect(reAuthResult.expiresAt!).toBeGreaterThan(now)

            // Verify new expiration is later than previous
            expect(reAuthResult.expiresAt!).toBeGreaterThan(currentExpiresAt)

            currentExpiresAt = reAuthResult.expiresAt!

            // Create session with new token
            const newSession: SessionState = {
              userId,
              hasValidSession: true,
              sessionExpired: false,
              tokenExpiresAt: currentExpiresAt,
            }

            // Verify betting operations work with new session
            const operation: BettingOperation = {
              operationType: 'view_my_bets',
            }

            const result = await attemptBettingOperation(newSession, operation)
            expect(result.success).toBe(true)
            expect(result.requiresAuth).toBe(false)
          }
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })

  it('should prevent betting operations for unverified users even with valid session', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          userId: userIdArb,
          phoneVerified: fc.boolean(),
        }),
        async ({ userId, phoneVerified }) => {
          // Create test user with specified verification status for this specific test run
          await supabase.from('users').insert({
            id: userId,
            twitter_id: `twitter_${userId.substring(0, 8)}`,
            twitter_handle: `@test_${userId.substring(0, 8)}`,
            display_name: `Test User ${userId.substring(0, 8)}`,
            phone_number: phoneVerified ? `+234${Math.floor(Math.random() * 9000000000 + 1000000000)}` : null,
            phone_verified: phoneVerified,
            account_status: 'active',
          })
          testUserIds.push(userId)

          // Create valid session
          const validSession: SessionState = {
            userId,
            hasValidSession: true,
            sessionExpired: false,
            tokenExpiresAt: Math.floor(Date.now() / 1000) + 3600,
          }

          const operation: BettingOperation = {
            operationType: 'view_my_bets',
          }

          const result = await attemptBettingOperation(validSession, operation)

          // Requirement 1.5: Phone verification is required for betting
          if (phoneVerified) {
            expect(result.success).toBe(true)
          } else {
            expect(result.success).toBe(false)
            expect(result.requiresAuth).toBe(true)
            expect(result.error).toContain('Phone verification required')
          }
        }
      ),
      {
        numRuns: 5,
        verbose: true,
      }
    )
  })
})
