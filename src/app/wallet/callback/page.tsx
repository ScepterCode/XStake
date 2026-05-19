/**
 * Wallet Payment Callback Page
 * 
 * Handles payment provider redirects after deposit completion
 * Verifies payment and updates wallet balance
 */

'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { verifyDeposit, type PaymentProvider } from '@/lib/api/wallet';

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'success' | 'failed'>('verifying');
  const [message, setMessage] = useState('Verifying your payment...');
  const [amount, setAmount] = useState<number | null>(null);

  useEffect(() => {
    const verifyPayment = async () => {
      try {
        // Get payment reference and provider from URL params
        const reference = searchParams.get('reference') || searchParams.get('trxref') || searchParams.get('tx_ref');
        const provider = (searchParams.get('provider') || 'paystack') as PaymentProvider;

        if (!reference) {
          setStatus('failed');
          setMessage('Payment reference not found. Please contact support if funds were deducted.');
          return;
        }

        // Verify payment with backend
        const result = await verifyDeposit(reference, provider);

        if (result.success && result.status === 'completed') {
          setStatus('success');
          setAmount(result.amount);
          setMessage(`Your deposit of ₦${result.amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} was successful!`);
          
          // Redirect to wallet after 3 seconds
          setTimeout(() => {
            router.push('/wallet?deposit=success');
          }, 3000);
        } else {
          setStatus('failed');
          setMessage('Payment verification failed. Please contact support if funds were deducted.');
        }
      } catch (error) {
        console.error('Payment verification error:', error);
        setStatus('failed');
        setMessage(error instanceof Error ? error.message : 'Failed to verify payment. Please contact support if funds were deducted.');
      }
    };

    verifyPayment();
  }, [searchParams, router]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8">
        {/* Status Icon */}
        <div className="flex justify-center mb-6">
          {status === 'verifying' && (
            <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600"></div>
          )}
          {status === 'success' && (
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center">
              <svg className="w-10 h-10 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          )}
          {status === 'failed' && (
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center">
              <svg className="w-10 h-10 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
          )}
        </div>

        {/* Status Message */}
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {status === 'verifying' && 'Verifying Payment'}
            {status === 'success' && 'Payment Successful!'}
            {status === 'failed' && 'Payment Failed'}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            {message}
          </p>

          {/* Amount Display (Success) */}
          {status === 'success' && amount && (
            <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Amount Deposited</p>
              <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                ₦{amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-3">
            {status === 'verifying' && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Please wait while we confirm your payment...
              </p>
            )}
            
            {status === 'success' && (
              <>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                  Redirecting to your wallet in 3 seconds...
                </p>
                <button
                  onClick={() => router.push('/wallet')}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  Go to Wallet Now
                </button>
              </>
            )}
            
            {status === 'failed' && (
              <>
                <button
                  onClick={() => router.push('/wallet')}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  Return to Wallet
                </button>
                <button
                  onClick={() => router.push('/support')}
                  className="w-full bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white font-semibold py-3 px-6 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Contact Support
                </button>
              </>
            )}
          </div>
        </div>

        {/* Help Text */}
        {status === 'failed' && (
          <div className="mt-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
            <p className="text-xs text-gray-600 dark:text-gray-400">
              <strong>Note:</strong> If money was deducted from your account but the deposit failed, please contact our support team with your transaction reference. We will investigate and credit your wallet within 24 hours.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WalletCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    }>
      <CallbackContent />
    </Suspense>
  );
}
