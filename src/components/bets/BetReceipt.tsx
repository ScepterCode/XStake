/**
 * Bet Receipt Component
 * 
 * Displays a detailed receipt for resolved bets.
 */

'use client';

import type { Bet } from '@/types';
import { formatCurrency } from '@/lib/api/bets';

interface BetReceiptProps {
  bet: Bet;
  creatorName?: string;
  acceptorName?: string;
  winnerName?: string;
}

export default function BetReceipt({ 
  bet, 
  creatorName, 
  acceptorName, 
  winnerName 
}: BetReceiptProps) {
  if (bet.status !== 'resolved') {
    return null;
  }

  const totalPot = bet.stake_amount * 2;
  const platformFee = bet.platform_fee || 0;
  const umpireFee = bet.umpire_fee || 0;
  const totalFees = platformFee + umpireFee;
  const winnerPayout = totalPot - totalFees;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 border-2 border-green-500">
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full mb-3">
          <svg className="w-8 h-8 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
          Bet Resolved
        </h2>
        <p className="text-gray-600 dark:text-gray-400">
          Receipt #{bet.id.slice(0, 8)}
        </p>
      </div>

      {/* Winner Announcement */}
      <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 mb-6">
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Winner</p>
        <p className="text-xl font-bold text-green-600 dark:text-green-400">
          {winnerName || 'Unknown'}
        </p>
      </div>

      {/* Bet Details */}
      <div className="space-y-3 mb-6">
        <div className="flex justify-between">
          <span className="text-gray-600 dark:text-gray-400">Bet Title</span>
          <span className="font-medium text-gray-900 dark:text-white text-right max-w-xs truncate">
            {bet.title}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600 dark:text-gray-400">Creator</span>
          <span className="font-medium text-gray-900 dark:text-white">
            {creatorName || 'Unknown'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600 dark:text-gray-400">Acceptor</span>
          <span className="font-medium text-gray-900 dark:text-white">
            {acceptorName || 'Unknown'}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600 dark:text-gray-400">Resolution Method</span>
          <span className="font-medium text-gray-900 dark:text-white capitalize">
            {bet.resolution_method || 'N/A'}
          </span>
        </div>
      </div>

      {/* Financial Breakdown */}
      <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-2">
        <h3 className="font-semibold text-gray-900 dark:text-white mb-3">
          Financial Breakdown
        </h3>
        
        <div className="flex justify-between text-sm">
          <span className="text-gray-600 dark:text-gray-400">Creator Stake</span>
          <span className="text-gray-900 dark:text-white">
            {formatCurrency(bet.stake_amount)}
          </span>
        </div>
        
        <div className="flex justify-between text-sm">
          <span className="text-gray-600 dark:text-gray-400">Acceptor Stake</span>
          <span className="text-gray-900 dark:text-white">
            {formatCurrency(bet.stake_amount)}
          </span>
        </div>
        
        <div className="flex justify-between text-sm font-medium border-t border-gray-200 dark:border-gray-700 pt-2">
          <span className="text-gray-900 dark:text-white">Total Pot</span>
          <span className="text-gray-900 dark:text-white">
            {formatCurrency(totalPot)}
          </span>
        </div>

        {platformFee > 0 && (
          <div className="flex justify-between text-sm text-red-600 dark:text-red-400">
            <span>Platform Fee (5%)</span>
            <span>-{formatCurrency(platformFee)}</span>
          </div>
        )}

        {umpireFee > 0 && (
          <div className="flex justify-between text-sm text-red-600 dark:text-red-400">
            <span>Umpire Fee</span>
            <span>-{formatCurrency(umpireFee)}</span>
          </div>
        )}

        <div className="flex justify-between text-lg font-bold border-t-2 border-gray-300 dark:border-gray-600 pt-3 mt-3">
          <span className="text-green-600 dark:text-green-400">Winner Payout</span>
          <span className="text-green-600 dark:text-green-400">
            {formatCurrency(winnerPayout)}
          </span>
        </div>
      </div>

      {/* Timestamps */}
      <div className="border-t border-gray-200 dark:border-gray-700 mt-6 pt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600 dark:text-gray-400">Created</span>
          <span className="text-gray-900 dark:text-white">
            {new Date(bet.created_at).toLocaleString()}
          </span>
        </div>
        {bet.accepted_at && (
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">Accepted</span>
            <span className="text-gray-900 dark:text-white">
              {new Date(bet.accepted_at).toLocaleString()}
            </span>
          </div>
        )}
        {bet.resolved_at && (
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">Resolved</span>
            <span className="text-gray-900 dark:text-white">
              {new Date(bet.resolved_at).toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Download/Print Button */}
      <button
        onClick={() => window.print()}
        className="w-full mt-6 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg transition-colors flex items-center justify-center gap-2"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
        </svg>
        Print Receipt
      </button>
    </div>
  );
}
