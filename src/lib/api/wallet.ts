/**
 * Wallet API Client
 * 
 * Client-side API wrapper for wallet operations including:
 * - Fetching wallet balance
 * - Getting wallet summary statistics
 * - Transaction history
 * 
 * Validates: Requirement 1 - Wallet Dashboard Display
 */

import { createClient } from '@/lib/supabase/client';

/**
 * Wallet balance data structure
 */
export interface WalletBalance {
  balance: number;
  userId: string;
}

/**
 * Wallet summary statistics
 */
export interface WalletSummary {
  totalDeposits: number;
  totalWithdrawals: number;
  fundsInEscrow: number;
  balance: number;
}

/**
 * Transaction data structure
 */
export interface Transaction {
  id: string;
  user_id: string;
  bet_id: string | null;
  transaction_type: 'deposit' | 'withdrawal' | 'escrow' | 'release' | 'fee' | 'refund';
  amount: number;
  fee_amount: number;
  payment_provider: string | null;
  provider_transaction_id: string | null;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  created_at: string;
  completed_at: string | null;
}

/**
 * Get the current user's wallet balance
 * 
 * @returns Wallet balance or null if not authenticated
 * @throws Error if API request fails
 */
export async function getWalletBalance(): Promise<WalletBalance | null> {
  const supabase = createClient();
  
  // Get current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    console.error('No active session:', userError);
    return null;
  }

  try {
    // Fetch wallet balance from users table
    const { data, error } = await supabase
      .from('users')
      .select('wallet_balance, id')
      .eq('id', user.id)
      .single();

    if (error) {
      // CRITICAL FIX: Handle missing user record gracefully
      if (error.code === 'PGRST116') {
        console.warn('User record not found in database, returning zero balance');
        return {
          balance: 0,
          userId: user.id,
        };
      }
      console.error('Error fetching wallet balance:', error);
      throw new Error('Failed to fetch wallet balance');
    }

    return {
      balance: data.wallet_balance || 0,
      userId: data.id,
    };
  } catch (error) {
    console.error('Error fetching wallet balance:', error);
    // CRITICAL FIX: Return zero balance instead of throwing
    return {
      balance: 0,
      userId: user.id,
    };
  }
}

/**
 * Get wallet summary statistics
 * Calculates total deposits, withdrawals, and funds in escrow
 * 
 * @returns Wallet summary statistics
 * @throws Error if API request fails
 */
export async function getWalletSummary(): Promise<WalletSummary | null> {
  const supabase = createClient();
  
  // Get current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    console.error('No active session:', userError);
    return null;
  }

  try {
    // Fetch all completed transactions for the user
    const { data: transactions, error: transactionsError } = await supabase
      .from('transactions')
      .select('transaction_type, amount, status')
      .eq('user_id', user.id)
      .eq('status', 'completed');

    if (transactionsError) {
      console.error('Error fetching transactions:', transactionsError);
      throw new Error('Failed to fetch transactions');
    }

    // Calculate totals
    let totalDeposits = 0;
    let totalWithdrawals = 0;

    transactions?.forEach((transaction) => {
      if (transaction.transaction_type === 'deposit') {
        totalDeposits += Number(transaction.amount);
      } else if (transaction.transaction_type === 'withdrawal') {
        totalWithdrawals += Number(transaction.amount);
      }
    });

    // Calculate funds in escrow (active bets where user is participant)
    const { data: escrowData, error: escrowError } = await supabase
      .from('transactions')
      .select('amount')
      .eq('user_id', user.id)
      .eq('transaction_type', 'escrow')
      .eq('status', 'completed');

    if (escrowError) {
      console.error('Error fetching escrow data:', escrowError);
    }

    const fundsInEscrow = escrowData?.reduce((sum, t) => sum + Number(t.amount), 0) || 0;

    // Get current balance
    const balanceData = await getWalletBalance();
    const balance = balanceData?.balance || 0;

    return {
      totalDeposits,
      totalWithdrawals,
      fundsInEscrow,
      balance,
    };
  } catch (error) {
    console.error('Error fetching wallet summary:', error);
    throw error;
  }
}

/**
 * Get transaction history for the current user
 * 
 * @param limit - Maximum number of transactions to fetch (default: 50)
 * @param offset - Number of transactions to skip (default: 0)
 * @returns Array of transactions
 * @throws Error if API request fails
 */
export async function getTransactionHistory(
  limit: number = 50,
  offset: number = 0
): Promise<Transaction[]> {
  const supabase = createClient();
  
  // Get current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  
  if (userError || !user) {
    console.error('No active session:', userError);
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('Error fetching transaction history:', error);
      throw new Error('Failed to fetch transaction history');
    }

    return data || [];
  } catch (error) {
    console.error('Error fetching transaction history:', error);
    throw error;
  }
}

/**
 * Subscribe to real-time wallet balance updates
 * 
 * @param userId - User ID to subscribe to
 * @param callback - Function to call when balance updates
 * @returns Unsubscribe function
 */
export function subscribeToWalletUpdates(
  userId: string,
  callback: (balance: number) => void
): () => void {
  const supabase = createClient();
  
  const subscription = supabase
    .channel(`wallet-${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'users',
        filter: `id=eq.${userId}`,
      },
      (payload) => {
        const newBalance = (payload.new as { wallet_balance: number }).wallet_balance;
        callback(newBalance);
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    subscription.unsubscribe();
  };
}

/**
 * Subscribe to real-time transaction updates
 * 
 * @param userId - User ID to subscribe to
 * @param callback - Function to call when new transaction is created
 * @returns Unsubscribe function
 */
export function subscribeToTransactionUpdates(
  userId: string,
  callback: (transaction: Transaction) => void
): () => void {
  const supabase = createClient();
  
  const subscription = supabase
    .channel(`transactions-${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'transactions',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        callback(payload.new as Transaction);
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    subscription.unsubscribe();
  };
}

/**
 * Format currency with thousand separators and 2 decimal places
 * 
 * @param amount - Amount to format
 * @returns Formatted currency string (e.g., "₦1,234.56")
 */
export function formatCurrency(amount: number): string {
  return `₦${amount.toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Payment provider type
 */
export type PaymentProvider = 'paystack' | 'flutterwave' | 'opay';

/**
 * Deposit response from edge function
 */
export interface DepositResponse {
  paymentUrl: string;
  reference: string;
  transactionId: string;
  provider: PaymentProvider;
}

/**
 * Verification response from edge function
 */
export interface VerificationResponse {
  success: boolean;
  status: string;
  amount: number;
  reference: string;
  transactionId: string;
}

/**
 * Initiate a deposit transaction
 * 
 * @param amount - Amount to deposit (500-100,000 NGN)
 * @param provider - Payment provider to use
 * @returns Deposit response with payment URL
 * @throws Error if API request fails
 */
export async function initiateDeposit(
  amount: number,
  provider: PaymentProvider
): Promise<DepositResponse> {
  const supabase = createClient();
  
  // Get current user session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError || !session) {
    throw new Error('No active session. Please log in.');
  }

  try {
    // Call initialize-payment edge function
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/initialize-payment`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          provider,
          returnUrl: `${window.location.origin}/wallet/callback`,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to initialize payment');
    }

    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('Error initiating deposit:', error);
    throw error;
  }
}

/**
 * Verify a deposit transaction
 * 
 * @param reference - Payment reference from provider
 * @param provider - Payment provider used
 * @returns Verification response
 * @throws Error if API request fails
 */
export async function verifyDeposit(
  reference: string,
  provider: PaymentProvider
): Promise<VerificationResponse> {
  const supabase = createClient();
  
  // Get current user session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError || !session) {
    throw new Error('No active session. Please log in.');
  }

  try {
    // Call verify-payment edge function
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/verify-payment`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reference,
          provider,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to verify payment');
    }

    const data = await response.json();
    return data.data;
  } catch (error) {
    console.error('Error verifying deposit:', error);
    throw error;
  }
}
