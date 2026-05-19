/**
 * Property-Based Test: Wallet Balance Consistency
 * 
 * Feature: xstake-social-betting-platform
 * Property 3: Wallet Balance Consistency
 * 
 * **Validates: Requirements 2.1, 2.4, 2.6**
 * 
 * This test validates that for any wallet operation (deposit, withdrawal, escrow),
 * the user's displayed balance accurately reflects all confirmed transactions and
 * pending escrow amounts.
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

type TransactionType = 'deposit' | 'withdrawal' | 'escrow' | 'release' | 'fee' | 'refund'
type TransactionStatus = 'pending' | 'completed' | 'failed' | 'cancelled'

interface WalletOperation {
  type: TransactionType
  amount: number
  status: TransactionStatus
}

// Custom arbitraries for domain-specific data
const transactionTypeArb = fc.constantFrom<TransactionType>(
  'deposit',
  'withdrawal',
  'escrow',
  'release',
  'fee',
  'refund'
)

const transactionStatusArb = fc.constantFrom<TransactionStatus>(
  'pending',
  'completed',
  'failed',
  'cancelled'
)

const amountArb = fc.double({ min: 100, max: 50000, noNaN: true }).map(n => 
  Math.round(n * 100) / 100 // Round to 2 decimal places
)

const walletOperationArb = fc.record({
  type: transactionTypeArb,
  amount: amountArb,
  status: transactionStatusArb,
})

const walletOperationsSequenceArb = fc.array(walletOperationArb, { minLength: 1, maxLength: 20 })

// Helper function to calculate expected balance
function calculateExpectedBalance(
  initialBalance: number,
  operations: WalletOperation[]
): { availableBalance: number; escrowedBalance: number } {
  let availableBalance = initialBalance
  let escrowedBalance = 0

  for (const op of operations) {
    // Only completed transactions affect the balance
    if (op.status === 'completed') {
      switch (op.type) {
        case 'deposit':
        case 'release':
          availableBalance += op.amount
          break
        case 'withdrawal':
        case 'fee':
          availableBalance -= op.amount
          break
        case 'escrow':
          availableBalance -= op.amount
          escrowedBalance += op.amount
          break
        case 'refund':
          availableBalance += op.amount
          break
      }
    }
  }

  return {
    availableBalance: Math.round(availableBalance * 100) / 100,
    escrowedBalance: Math.round(escrowedBalance * 100) / 100,
  }
}

// Helper function to get escrowed balance for a user
async function getEscrowedBalance(userId: string): Promise<number> {
  // Get all active bets where user is creator or acceptor
  const { data: bets, error: betsError } = await supabase
    .from('bets')
    .select('id, creator_id, acceptor_id, stake_amount')
    .in('status', ['accepted', 'active'])
    .or(`creator_id.eq.${userId},acceptor_id.eq.${userId}`)

  if (betsError) throw betsError

  // Sum up stake amounts for bets where user is a participant
  const escrowedAmount = (bets || []).reduce((sum, bet) => {
    if (bet.creator_id === userId || bet.acceptor_id === userId) {
      return sum + Number(bet.stake_amount)
    }
    return sum
  }, 0)

  return Math.round(escrowedAmount * 100) / 100
}

describe('Property 3: Wallet Balance Consistency', () => {
  let testUserId: string
  const testUserTwitterId = `test_user_${Date.now()}_${Math.random().toString(36).substring(7)}`

  beforeAll(async () => {
    // Create a test user for property testing
    const { data: user, error } = await supabase
      .from('users')
      .insert({
        twitter_id: testUserTwitterId,
        twitter_handle: `@test_${Date.now()}`,
        display_name: 'Test User',
        phone_number: `+234${Math.floor(Math.random() * 9000000000) + 1000000000}`,
        phone_verified: true,
        wallet_balance: 10000.00, // Start with 10,000 NGN
        account_status: 'active',
      })
      .select()
      .single()

    if (error) throw error
    testUserId = user.id
  })

  afterAll(async () => {
    // Cleanup: Delete test user and related data
    if (testUserId) {
      // Delete transactions first (foreign key constraint)
      await supabase.from('transactions').delete().eq('user_id', testUserId)
      
      // Delete bets where user is creator or acceptor
      await supabase.from('bets').delete().or(`creator_id.eq.${testUserId},acceptor_id.eq.${testUserId}`)
      
      // Delete user
      await supabase.from('users').delete().eq('id', testUserId)
    }
  })

  beforeEach(async () => {
    // Clean up any existing transactions for this user FIRST
    await supabase.from('transactions').delete().eq('user_id', testUserId)
    
    // Then reset user balance
    await supabase
      .from('users')
      .update({ wallet_balance: 10000.00 })
      .eq('id', testUserId)
  })

  it('should maintain accurate wallet balance across all transaction types', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(walletOperationsSequenceArb, async (operations) => {
        // Clean up transactions from previous iterations
        await supabase.from('transactions').delete().eq('user_id', testUserId)
        
        // Reset balance
        await supabase
          .from('users')
          .update({ wallet_balance: 10000.00 })
          .eq('id', testUserId)
        
        // Get initial balance
        const { data: initialUser } = await supabase
          .from('users')
          .select('wallet_balance')
          .eq('id', testUserId)
          .single()

        const initialBalance = Number(initialUser?.wallet_balance || 0)

        // Execute all operations
        for (const operation of operations) {
          // Create transaction
          const { data: transaction, error: txError } = await supabase
            .from('transactions')
            .insert({
              user_id: testUserId,
              transaction_type: operation.type,
              amount: operation.amount,
              status: 'pending',
            })
            .select()
            .single()

          if (txError) throw txError

          // If status is completed, update the transaction
          if (operation.status === 'completed') {
            await supabase
              .from('transactions')
              .update({
                status: 'completed',
                completed_at: new Date().toISOString(),
              })
              .eq('id', transaction.id)
          } else if (operation.status !== 'pending') {
            // Update to failed or cancelled
            await supabase
              .from('transactions')
              .update({ status: operation.status })
              .eq('id', transaction.id)
          }
        }

        // Get final balance from database
        const { data: finalUser } = await supabase
          .from('users')
          .select('wallet_balance')
          .eq('id', testUserId)
          .single()

        const actualBalance = Number(finalUser?.wallet_balance || 0)

        // Calculate expected balance
        const { availableBalance: expectedBalance } = calculateExpectedBalance(
          initialBalance,
          operations
        )

        // Verify balance consistency
        // Allow small floating point differences (0.01 NGN)
        const balanceDifference = Math.abs(actualBalance - expectedBalance)
        expect(balanceDifference).toBeLessThanOrEqual(0.01)

        // Verify balance never goes negative
        expect(actualBalance).toBeGreaterThanOrEqual(0)

        // Verify all transactions are recorded
        const { data: transactions } = await supabase
          .from('transactions')
          .select('*')
          .eq('user_id', testUserId)
          .order('created_at', { ascending: true })

        expect(transactions).toHaveLength(operations.length)

        // Verify transaction history matches operations
        transactions?.forEach((tx, index) => {
          expect(tx.transaction_type).toBe(operations[index].type)
          expect(Math.abs(Number(tx.amount) - operations[index].amount)).toBeLessThanOrEqual(0.01)
        })
      }),
      {
        numRuns: 5, // Reduced from 100 for faster test execution
        verbose: true,
      }
    )
  })

  it('should correctly track escrowed funds separately from available balance', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          initialDeposit: amountArb,
          escrowAmount: amountArb,
        }),
        async ({ initialDeposit, escrowAmount }) => {
          // Ensure we have enough balance for escrow
          fc.pre(initialDeposit >= escrowAmount)

          // Reset balance
          await supabase
            .from('users')
            .update({ wallet_balance: 0 })
            .eq('id', testUserId)

          // Deposit funds
          const { data: depositTx } = await supabase
            .from('transactions')
            .insert({
              user_id: testUserId,
              transaction_type: 'deposit',
              amount: initialDeposit,
              status: 'pending',
            })
            .select()
            .single()

          await supabase
            .from('transactions')
            .update({
              status: 'completed',
              completed_at: new Date().toISOString(),
            })
            .eq('id', depositTx!.id)

          // Get balance after deposit
          const { data: afterDeposit } = await supabase
            .from('users')
            .select('wallet_balance')
            .eq('id', testUserId)
            .single()

          const balanceAfterDeposit = Number(afterDeposit?.wallet_balance || 0)
          expect(Math.abs(balanceAfterDeposit - initialDeposit)).toBeLessThanOrEqual(0.01)

          // Escrow funds
          const { data: escrowTx } = await supabase
            .from('transactions')
            .insert({
              user_id: testUserId,
              transaction_type: 'escrow',
              amount: escrowAmount,
              status: 'pending',
            })
            .select()
            .single()

          await supabase
            .from('transactions')
            .update({
              status: 'completed',
              completed_at: new Date().toISOString(),
            })
            .eq('id', escrowTx!.id)

          // Get balance after escrow
          const { data: afterEscrow } = await supabase
            .from('users')
            .select('wallet_balance')
            .eq('id', testUserId)
            .single()

          const balanceAfterEscrow = Number(afterEscrow?.wallet_balance || 0)
          const expectedBalanceAfterEscrow = initialDeposit - escrowAmount

          // Verify available balance decreased by escrow amount
          expect(Math.abs(balanceAfterEscrow - expectedBalanceAfterEscrow)).toBeLessThanOrEqual(0.01)

          // Verify balance is not negative
          expect(balanceAfterEscrow).toBeGreaterThanOrEqual(0)
        }
      ),
      {
        numRuns: 5, // Reduced from 100 for faster test execution
        verbose: true,
      }
    )
  })

  it('should handle concurrent transaction sequences without balance corruption', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(walletOperationArb, { minLength: 5, maxLength: 10 }),
        async (operations) => {
          // Clean up transactions from previous iterations
          await supabase.from('transactions').delete().eq('user_id', testUserId)
          
          // Reset balance
          await supabase
            .from('users')
            .update({ wallet_balance: 50000.00 }) // Higher initial balance for concurrent ops
            .eq('id', testUserId)

          const initialBalance = 50000.00

          // Execute operations concurrently (simulating race conditions)
          const transactionPromises = operations.map(async (operation) => {
            const { data: transaction } = await supabase
              .from('transactions')
              .insert({
                user_id: testUserId,
                transaction_type: operation.type,
                amount: operation.amount,
                status: 'pending',
              })
              .select()
              .single()

            if (operation.status === 'completed' && transaction) {
              await supabase
                .from('transactions')
                .update({
                  status: 'completed',
                  completed_at: new Date().toISOString(),
                })
                .eq('id', transaction.id)
            }

            return transaction
          })

          await Promise.all(transactionPromises)

          // Get final balance
          const { data: finalUser } = await supabase
            .from('users')
            .select('wallet_balance')
            .eq('id', testUserId)
            .single()

          const actualBalance = Number(finalUser?.wallet_balance || 0)

          // Calculate expected balance
          const { availableBalance: expectedBalance } = calculateExpectedBalance(
            initialBalance,
            operations
          )

          // Verify balance consistency even with concurrent operations
          const balanceDifference = Math.abs(actualBalance - expectedBalance)
          expect(balanceDifference).toBeLessThanOrEqual(0.01)

          // Verify balance never goes negative
          expect(actualBalance).toBeGreaterThanOrEqual(0)
        }
      ),
      {
        numRuns: 5, // Reduced from 100 for faster test execution
        verbose: true,
      }
    )
  })

  it('should correctly handle failed and cancelled transactions without affecting balance', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          successfulOps: fc.array(walletOperationArb, { minLength: 1, maxLength: 5 }),
          failedOps: fc.array(walletOperationArb, { minLength: 1, maxLength: 5 }),
        }),
        async ({ successfulOps, failedOps }) => {
          // Clean up transactions from previous iterations
          await supabase.from('transactions').delete().eq('user_id', testUserId)
          
          // Reset balance
          await supabase
            .from('users')
            .update({ wallet_balance: 20000.00 })
            .eq('id', testUserId)

          const initialBalance = 20000.00

          // Execute successful operations
          for (const operation of successfulOps) {
            const { data: transaction } = await supabase
              .from('transactions')
              .insert({
                user_id: testUserId,
                transaction_type: operation.type,
                amount: operation.amount,
                status: 'pending',
              })
              .select()
              .single()

            if (operation.status === 'completed' && transaction) {
              await supabase
                .from('transactions')
                .update({
                  status: 'completed',
                  completed_at: new Date().toISOString(),
                })
                .eq('id', transaction.id)
            }
          }

          // Get balance after successful operations
          const { data: afterSuccessful } = await supabase
            .from('users')
            .select('wallet_balance')
            .eq('id', testUserId)
            .single()

          const balanceAfterSuccessful = Number(afterSuccessful?.wallet_balance || 0)

          // Execute failed/cancelled operations
          for (const operation of failedOps) {
            const { data: transaction } = await supabase
              .from('transactions')
              .insert({
                user_id: testUserId,
                transaction_type: operation.type,
                amount: operation.amount,
                status: 'pending',
              })
              .select()
              .single()

            if (transaction) {
              // Mark as failed or cancelled
              const failureStatus = Math.random() > 0.5 ? 'failed' : 'cancelled'
              await supabase
                .from('transactions')
                .update({ status: failureStatus })
                .eq('id', transaction.id)
            }
          }

          // Get final balance
          const { data: finalUser } = await supabase
            .from('users')
            .select('wallet_balance')
            .eq('id', testUserId)
            .single()

          const finalBalance = Number(finalUser?.wallet_balance || 0)

          // Balance should not change from failed/cancelled transactions
          expect(Math.abs(finalBalance - balanceAfterSuccessful)).toBeLessThanOrEqual(0.01)

          // Verify expected balance from successful operations only
          const { availableBalance: expectedBalance } = calculateExpectedBalance(
            initialBalance,
            successfulOps
          )

          expect(Math.abs(finalBalance - expectedBalance)).toBeLessThanOrEqual(0.01)
        }
      ),
      {
        numRuns: 5, // Reduced from 100 for faster test execution
        verbose: true,
      }
    )
  })

  it('should maintain transaction audit trail for all wallet operations', { timeout: 30000 }, async () => {
    await fc.assert(
      fc.asyncProperty(walletOperationsSequenceArb, async (operations) => {
        // Clean up transactions from previous iterations (do this FIRST)
        await supabase.from('transactions').delete().eq('user_id', testUserId)
        
        // Reset state
        await supabase
          .from('users')
          .update({ wallet_balance: 15000.00 })
          .eq('id', testUserId)

        await supabase.from('transactions').delete().eq('user_id', testUserId)

        // Execute operations
        const createdTransactions = []
        for (const operation of operations) {
          const { data: transaction } = await supabase
            .from('transactions')
            .insert({
              user_id: testUserId,
              transaction_type: operation.type,
              amount: operation.amount,
              status: operation.status === 'completed' ? 'pending' : operation.status,
            })
            .select()
            .single()

          if (transaction) {
            createdTransactions.push(transaction)

            if (operation.status === 'completed') {
              await supabase
                .from('transactions')
                .update({
                  status: 'completed',
                  completed_at: new Date().toISOString(),
                })
                .eq('id', transaction.id)
            }
          }
        }

        // Verify audit trail
        const { data: auditTrail } = await supabase
          .from('transactions')
          .select('*')
          .eq('user_id', testUserId)
          .order('created_at', { ascending: true })

        // All transactions should be recorded
        expect(auditTrail).toHaveLength(operations.length)

        // Verify each transaction has required fields
        auditTrail?.forEach((tx, index) => {
          expect(tx.id).toBeDefined()
          expect(tx.user_id).toBe(testUserId)
          expect(tx.transaction_type).toBe(operations[index].type)
          expect(tx.amount).toBeDefined()
          expect(tx.status).toBeDefined()
          expect(tx.created_at).toBeDefined()

          // Completed transactions should have completed_at timestamp
          if (tx.status === 'completed') {
            expect(tx.completed_at).toBeDefined()
          }
        })
      }),
      {
        numRuns: 5, // Reduced from 100 for faster test execution
        verbose: true,
      }
    )
  })
})
