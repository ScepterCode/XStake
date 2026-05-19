/**
 * Bet Status Tracker Component
 * 
 * Visual timeline showing bet progression through different states.
 */

'use client';

import type { Bet } from '@/types';

interface BetStatusTrackerProps {
  bet: Bet;
}

export default function BetStatusTracker({ bet }: BetStatusTrackerProps) {
  const statuses = [
    { key: 'proposed', label: 'Proposed', icon: '📝' },
    { key: 'accepted', label: 'Accepted', icon: '🤝' },
    { key: 'active', label: 'Active', icon: '⚡' },
    { key: 'resolved', label: 'Resolved', icon: '✅' },
  ];

  const currentIndex = statuses.findIndex(s => s.key === bet.status);
  const isCancelled = bet.status === 'cancelled';
  const isExpired = bet.status === 'expired';

  if (isCancelled || isExpired) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{isCancelled ? '❌' : '⏰'}</span>
          <div>
            <p className="font-medium text-red-900 dark:text-red-100">
              {isCancelled ? 'Bet Cancelled' : 'Bet Expired'}
            </p>
            <p className="text-sm text-red-700 dark:text-red-300">
              {isCancelled 
                ? 'This bet was cancelled and will not proceed.' 
                : 'This bet expired before being accepted.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-6">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        Bet Progress
      </h3>

      <div className="relative">
        {/* Progress Line */}
        <div className="absolute top-6 left-0 right-0 h-1 bg-gray-200 dark:bg-gray-700">
          <div 
            className="h-full bg-blue-600 transition-all duration-500"
            style={{ width: `${(currentIndex / (statuses.length - 1)) * 100}%` }}
          />
        </div>

        {/* Status Steps */}
        <div className="relative flex justify-between">
          {statuses.map((status, index) => {
            const isCompleted = index <= currentIndex;
            const isCurrent = index === currentIndex;

            return (
              <div key={status.key} className="flex flex-col items-center">
                {/* Icon Circle */}
                <div className={`
                  w-12 h-12 rounded-full flex items-center justify-center text-xl
                  transition-all duration-300 z-10
                  ${isCompleted 
                    ? 'bg-blue-600 text-white shadow-lg' 
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-400'}
                  ${isCurrent ? 'ring-4 ring-blue-200 dark:ring-blue-900' : ''}
                `}>
                  {status.icon}
                </div>

                {/* Label */}
                <p className={`
                  mt-2 text-sm font-medium text-center
                  ${isCompleted 
                    ? 'text-gray-900 dark:text-white' 
                    : 'text-gray-500 dark:text-gray-400'}
                `}>
                  {status.label}
                </p>

                {/* Timestamp */}
                {isCompleted && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {status.key === 'proposed' && bet.created_at && 
                      new Date(bet.created_at).toLocaleDateString()}
                    {status.key === 'accepted' && bet.accepted_at && 
                      new Date(bet.accepted_at).toLocaleDateString()}
                    {status.key === 'resolved' && bet.resolved_at && 
                      new Date(bet.resolved_at).toLocaleDateString()}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Additional Info */}
      <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-gray-500 dark:text-gray-400">Created</p>
            <p className="font-medium text-gray-900 dark:text-white">
              {new Date(bet.created_at).toLocaleString()}
            </p>
          </div>
          {bet.accepted_at && (
            <div>
              <p className="text-gray-500 dark:text-gray-400">Accepted</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {new Date(bet.accepted_at).toLocaleString()}
              </p>
            </div>
          )}
          <div>
            <p className="text-gray-500 dark:text-gray-400">Deadline</p>
            <p className="font-medium text-gray-900 dark:text-white">
              {new Date(bet.deadline).toLocaleString()}
            </p>
          </div>
          {bet.resolved_at && (
            <div>
              <p className="text-gray-500 dark:text-gray-400">Resolved</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {new Date(bet.resolved_at).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
