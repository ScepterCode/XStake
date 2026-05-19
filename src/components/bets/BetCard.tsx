'use client';

/**
 * BetCard Component
 * 
 * Displays a bet in the feed with key information.
 */

import Link from 'next/link';
import type { Bet } from '@/types';
import {
  formatCurrency,
  formatDate,
  getTimeRemaining,
  getStatusColor,
  getCategoryIcon,
} from '@/lib/api/bets';

interface BetCardProps {
  bet: Bet & {
    creator?: {
      twitter_handle: string;
      display_name?: string;
      reputation_score: number;
    };
    acceptor?: {
      twitter_handle: string;
      display_name?: string;
      reputation_score: number;
    };
  };
}

export default function BetCard({ bet }: BetCardProps) {
  const timeRemaining = getTimeRemaining(bet.deadline);
  const statusColor = getStatusColor(bet.status);
  const categoryIcon = getCategoryIcon(bet.category);

  return (
    <Link href={`/bets/${bet.id}`}>
      <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow p-6 cursor-pointer border border-gray-200">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{categoryIcon}</span>
            <span className="text-sm font-medium text-gray-600 capitalize">
              {bet.category}
            </span>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusColor}`}>
            {bet.status}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-lg font-bold text-gray-900 mb-2 line-clamp-2">
          {bet.title}
        </h3>

        {/* Description */}
        <p className="text-sm text-gray-600 mb-4 line-clamp-2">
          {bet.description}
        </p>

        {/* Stake Amount */}
        <div className="bg-green-50 rounded-lg p-3 mb-4">
          <div className="text-xs text-gray-600 mb-1">Stake Amount</div>
          <div className="text-2xl font-bold text-green-600">
            {formatCurrency(bet.stake_amount)}
          </div>
        </div>

        {/* Participants */}
        <div className="flex items-center justify-between mb-4 text-sm">
          <div>
            <div className="text-xs text-gray-500 mb-1">Creator</div>
            <div className="font-medium text-gray-900">
              @{bet.creator?.twitter_handle || 'Unknown'}
            </div>
            <div className="text-xs text-gray-500">
              Rep: {bet.creator?.reputation_score || 100}
            </div>
          </div>

          {bet.acceptor && (
            <>
              <div className="text-gray-400">vs</div>
              <div className="text-right">
                <div className="text-xs text-gray-500 mb-1">Acceptor</div>
                <div className="font-medium text-gray-900">
                  @{bet.acceptor.twitter_handle}
                </div>
                <div className="text-xs text-gray-500">
                  Rep: {bet.acceptor.reputation_score}
                </div>
              </div>
            </>
          )}

          {!bet.acceptor && bet.status === 'proposed' && (
            <div className="text-right">
              <div className="text-sm font-medium text-blue-600">
                Looking for opponent
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-200">
          <div className="text-xs text-gray-500">
            <div>Deadline</div>
            <div className="font-medium text-gray-700">
              {formatDate(bet.deadline)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-500">Time Remaining</div>
            <div className={`font-medium ${
              timeRemaining === 'Expired' ? 'text-red-600' : 'text-gray-700'
            }`}>
              {timeRemaining}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
