/**
 * Deposit Modal Component
 * 
 * Modal for initiating deposits with payment provider selection
 * Implements: Requirement 2 - Deposit Interface
 */

'use client';

import { useState } from 'react';
import { formatCurrency } from '@/lib/api/wallet';

export type PaymentProvider = 'paystack' | 'flutterwave' | 'opay';

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDeposit: (amount: number, provider: PaymentProvider) => Promise<void>;
}

const PROVIDERS: Array<{
  id: PaymentProvider;
  name: string;
  description: string;
  icon: string;
}> = [
  {
    id: 'paystack',
    name: 'Paystack',
    description: 'Fast and secure payments',
    icon: '💳',
  },
  {
    id: 'flutterwave',
    name: 'Flutterwave',
    description: 'Multiple payment options',
    icon: '🦋',
  },
  {
    id: 'opay',
    name: 'OPay',
    description: 'Quick mobile payments',
    icon: '📱',
  },
];

const MIN_DEPOSIT = 500;
const MAX_DEPOSIT = 100000;
const PLATFORM_FEE_PERCENT = 2.5;

export default function DepositModal({ isOpen, onClose, onDeposit }: DepositModalProps) {
  const [amount, setAmount] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<PaymentProvider>('paystack');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const amountNumber = parseFloat(amount) || 0;
  const platformFee = (amountNumber * PLATFORM_FEE_PERCENT) / 100;
  const totalAmount = amountNumber + platformFee;

  const isValidAmount = amountNumber >= MIN_DEPOSIT && amountNumber <= MAX_DEPOSIT;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidAmount) {
      setError(`Amount must be between ${formatCurrency(MIN_DEPOSIT)} and ${formatCurrency(MAX_DEPOSIT)}`);
      return;
    }

    setIsProcessing(true);
    try {
      await onDeposit(amountNumber, selectedProvider);
      // Modal will be closed by parent component after successful redirect
    } catch (err) {
      console.error('Deposit error:', err);
      setError(err instanceof Error ? err.message : 'Failed to initiate deposit');
      setIsProcessing(false);
    }
  };

  const handleClose = () => {
    if (!isProcessing) {
      setAmount('');
      setError(null);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">
            Deposit Funds
          </h3>
          <button
            onClick={handleClose}
            disabled={isProcessing}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-50"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Amount Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Amount (NGN)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400">
                ₦
              </span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                min={MIN_DEPOSIT}
                max={MAX_DEPOSIT}
                step="0.01"
                disabled={isProcessing}
                className="w-full pl-8 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white disabled:opacity-50"
                required
              />
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Min: {formatCurrency(MIN_DEPOSIT)} • Max: {formatCurrency(MAX_DEPOSIT)}
            </p>
          </div>

          {/* Payment Provider Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              Payment Method
            </label>
            <div className="space-y-2">
              {PROVIDERS.map((provider) => (
                <label
                  key={provider.id}
                  className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-colors ${
                    selectedProvider === provider.id
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                  } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <input
                    type="radio"
                    name="provider"
                    value={provider.id}
                    checked={selectedProvider === provider.id}
                    onChange={(e) => setSelectedProvider(e.target.value as PaymentProvider)}
                    disabled={isProcessing}
                    className="sr-only"
                  />
                  <span className="text-2xl mr-3">{provider.icon}</span>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900 dark:text-white">
                      {provider.name}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {provider.description}
                    </p>
                  </div>
                  {selectedProvider === provider.id && (
                    <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                  )}
                </label>
              ))}
            </div>
          </div>

          {/* Fee Breakdown */}
          {amountNumber > 0 && (
            <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Fee Breakdown
              </h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Deposit Amount</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {formatCurrency(amountNumber)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">
                    Platform Fee ({PLATFORM_FEE_PERCENT}%)
                  </span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {formatCurrency(platformFee)}
                  </span>
                </div>
                <div className="pt-2 border-t border-gray-200 dark:border-gray-600 flex justify-between">
                  <span className="font-medium text-gray-900 dark:text-white">Total</span>
                  <span className="font-bold text-gray-900 dark:text-white">
                    {formatCurrency(totalAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={isProcessing}
              className="flex-1 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white font-semibold py-3 px-6 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValidAmount || isProcessing}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {isProcessing ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                'Continue to Payment'
              )}
            </button>
          </div>
        </form>

        {/* Security Notice */}
        <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <p className="text-xs text-gray-600 dark:text-gray-400 flex items-start gap-2">
            <svg className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
            </svg>
            <span>
              Your payment is secured with industry-standard encryption. You will be redirected to the payment provider to complete your transaction.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
