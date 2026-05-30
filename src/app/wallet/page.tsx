/**
 * Wallet Page
 * 
 * Wallet management interface for deposits, withdrawals, and transaction history.
 * Connects to existing payment backend.
 * 
 * Implements: Requirement 1 - Wallet Dashboard Display
 */

'use client';

import { useEffect, useState, Suspense } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  getWalletBalance,
  getWalletSummary,
  getTransactionHistory,
  subscribeToWalletUpdates,
  subscribeToTransactionUpdates,
  formatCurrency,
  initiateDeposit,
  type Transaction,
  type WalletSummary,
  type PaymentProvider,
} from '@/lib/api/wallet';
import DepositModal from '@/components/wallet/DepositModal';

function WalletContent() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [balance, setBalance] = useState(0);
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
      return;
    }

    if (user) {
      loadWalletData();
    }

    // Check for success message from callback
    const depositSuccess = searchParams.get('deposit');
    if (depositSuccess === 'success') {
      setSuccessMessage('Deposit successful! Your wallet has been updated.');
      // Clear the URL parameter
      router.replace('/wallet');
      // Clear message after 5 seconds
      setTimeout(() => setSuccessMessage(null), 5000);
    }
  }, [user, loading, searchParams]);

  // Subscribe to real-time updates
  useEffect(() => {
    if (!user) return;

    // Subscribe to wallet balance updates
    const unsubscribeBalance = subscribeToWalletUpdates(user.id, (newBalance) => {
      setBalance(newBalance);
      // Reload summary when balance changes
      loadWalletSummary();
    });

    // Subscribe to transaction updates
    const unsubscribeTransactions = subscribeToTransactionUpdates(user.id, (newTransaction) => {
      setTransactions((prev) => [newTransaction, ...prev]);
      // Reload summary when new transaction is added
      loadWalletSummary();
    });

    return () => {
      unsubscribeBalance();
      unsubscribeTransactions();
    };
  }, [user]);

  async function loadWalletData() {
    setLoadingData(true);
    setError(null);
    
    try {
      // Load balance, summary, and transactions in parallel
      const [balanceData, summaryData, transactionsData] = await Promise.all([
        getWalletBalance(),
        getWalletSummary(),
        getTransactionHistory(20),
      ]);

      if (balanceData) {
        setBalance(balanceData.balance);
      }

      if (summaryData) {
        setSummary(summaryData);
      }

      setTransactions(transactionsData);
    } catch (error) {
      console.error('Error loading wallet data:', error);
      setError('Failed to load wallet data. Please try again.');
    } finally {
      setLoadingData(false);
    }
  }

  async function loadWalletSummary() {
    try {
      const summaryData = await getWalletSummary();
      if (summaryData) {
        setSummary(summaryData);
      }
    } catch (error) {
      console.error('Error loading wallet summary:', error);
    }
  }

  const handleDeposit = async (amount: number, provider: PaymentProvider) => {
    try {
      const response = await initiateDeposit(amount, provider);
      // Redirect to payment provider
      window.location.href = response.paymentUrl;
    } catch (error) {
      console.error('Deposit error:', error);
      throw error; // Re-throw to be handled by DepositModal
    }
  };

  if (loading || loadingData) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'deposit':
        return '⬇️';
      case 'withdrawal':
        return '⬆️';
      case 'escrow':
        return '🔒';
      case 'release':
        return '🔓';
      case 'fee':
        return '💰';
      case 'refund':
        return '↩️';
      default:
        return '📝';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'text-green-600 dark:text-green-400';
      case 'pending':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'failed':
        return 'text-red-600 dark:text-red-400';
      default:
        return 'text-gray-600 dark:text-gray-400';
    }
  };

  const getTransactionSign = (type: string) => {
    return type === 'withdrawal' || type === 'escrow' || type === 'fee' ? '-' : '+';
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4">
        <div className="max-w-4xl mx-auto">
          {/* Back Button */}
          <button
            onClick={() => router.back()}
            className="mb-6 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>

          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              My Wallet
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Manage your funds and view transaction history
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
              <p className="text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="mb-6 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 flex items-center gap-3">
              <svg className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <p className="text-green-800 dark:text-green-200">{successMessage}</p>
            </div>
          )}

          {/* Balance Card */}
          <div className="bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg shadow-lg p-8 mb-6 text-white">
            <p className="text-sm opacity-90 mb-2">Available Balance</p>
            <p className="text-4xl font-bold mb-6">
              {formatCurrency(balance)}
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => setShowDepositModal(true)}
                className="flex-1 bg-white text-blue-600 font-semibold py-3 px-6 rounded-lg hover:bg-gray-100 transition-colors"
              >
                Deposit
              </button>
              <button
                onClick={() => setShowWithdrawModal(true)}
                disabled={balance === 0}
                className="flex-1 bg-white/20 backdrop-blur text-white font-semibold py-3 px-6 rounded-lg hover:bg-white/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Withdraw
              </button>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Total Deposits</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {formatCurrency(summary?.totalDeposits || 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Total Withdrawals</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {formatCurrency(summary?.totalWithdrawals || 0)}
              </p>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">In Escrow</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">
                {formatCurrency(summary?.fundsInEscrow || 0)}
              </p>
            </div>
          </div>

          {/* Show "Make First Deposit" CTA when balance is zero */}
          {balance === 0 && transactions.length === 0 && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800 rounded-lg p-8 mb-6 text-center">
              <svg className="w-16 h-16 mx-auto text-blue-600 dark:text-blue-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Get Started with Your First Deposit
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Add funds to your wallet to start creating and accepting bets
              </p>
              <button
                onClick={() => setShowDepositModal(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-8 rounded-lg transition-colors"
              >
                Make First Deposit
              </button>
            </div>
          )}

          {/* Transaction History */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Transaction History
              </h2>
            </div>
            <div className="p-6">
              {transactions.length === 0 ? (
                <div className="text-center py-12">
                  <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                  <p className="text-gray-500 dark:text-gray-400 mb-4">
                    No transactions yet
                  </p>
                  <button
                    onClick={() => setShowDepositModal(true)}
                    className="text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Make your first deposit
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg"
                    >
                      <div className="flex items-center gap-4">
                        <span className="text-2xl">{getTransactionIcon(transaction.transaction_type)}</span>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white capitalize">
                            {transaction.transaction_type}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {new Date(transaction.created_at).toLocaleDateString('en-NG', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-gray-900 dark:text-white">
                          {getTransactionSign(transaction.transaction_type)}
                          {formatCurrency(transaction.amount)}
                        </p>
                        <p className={`text-sm capitalize ${getStatusColor(transaction.status)}`}>
                          {transaction.status}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Deposit Modal */}
          {showDepositModal && (
            <DepositModal
              isOpen={showDepositModal}
              onClose={() => setShowDepositModal(false)}
              onDeposit={handleDeposit}
            />
          )}

          {/* Withdraw Modal */}
          {showWithdrawModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full p-6">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                  Withdraw Funds
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Withdrawal functionality will be available soon. The payment backend is fully implemented and ready to use.
                </p>
                <div className="flex gap-4">
                  <button
                    onClick={() => setShowWithdrawModal(false)}
                    className="flex-1 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white font-semibold py-3 px-6 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function WalletPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    }>
      <WalletContent />
    </Suspense>
  );
}
