/**
 * Bet Details Page
 * 
 * Displays detailed information about a specific bet.
 * Implements Requirements 3.4, 4.1, 4.2
 */

'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Bet } from '@/types';
import { getBetById, acceptBet } from '@/lib/api/bets';
import { useAuth } from '@/lib/auth/auth-context';
import BetShare from '@/components/bets/BetShare';
import BetStatusTracker from '@/components/bets/BetStatusTracker';
import { subscribeToBet, unsubscribe } from '@/lib/realtime';
import type { RealtimeChannel } from '@supabase/supabase-js';

export default function BetDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [bet, setBet] = useState<Bet | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    loadBet();
  }, [resolvedParams.id]);

  // Subscribe to real-time bet updates
  useEffect(() => {
    if (!bet) return;

    let channel: RealtimeChannel | null = null;

    channel = subscribeToBet(bet.id, (payload) => {
      if (payload.eventType === 'UPDATE') {
        setBet(payload.new);
      }
    });

    return () => {
      if (channel) {
        unsubscribe(channel);
      }
    };
  }, [bet?.id]);

  async function loadBet() {
    setLoading(true);
    setError(null);

    const result = await getBetById(resolvedParams.id);

    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    if (result.data) {
      setBet(result.data.bet);
    }

    setLoading(false);
  }

  async function handleAcceptBet() {
    if (!bet || !user) return;

    setAccepting(true);
    setError(null);

    const result = await acceptBet(bet.id);

    if (result.error) {
      setError(result.error);
      setAccepting(false);
      return;
    }

    // Reload bet to show updated status
    await loadBet();
    setAccepting(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !bet) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">{error || 'Bet not found'}</p>
          <button
            onClick={() => router.push('/bets')}
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Back to Bets
          </button>
        </div>
      </div>
    );
  }

  const canAccept = user && bet.creator_id !== user.id && bet.status === 'proposed';
  const isCreator = user && bet.creator_id === user.id;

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

          {/* Bet Card */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
            {/* Status Badge */}
            <div className="mb-4">
              <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                bet.status === 'proposed' ? 'bg-yellow-100 text-yellow-800' :
                bet.status === 'accepted' ? 'bg-blue-100 text-blue-800' :
                bet.status === 'active' ? 'bg-green-100 text-green-800' :
                bet.status === 'resolved' ? 'bg-purple-100 text-purple-800' :
                'bg-gray-100 text-gray-800'
              }`}>
                {bet.status.charAt(0).toUpperCase() + bet.status.slice(1)}
              </span>
            </div>

            {/* Title */}
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
              {bet.title}
            </h1>

            {/* Description */}
            <p className="text-gray-700 dark:text-gray-300 mb-6 whitespace-pre-wrap">
              {bet.description}
            </p>

            {/* Bet Details Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Stake Amount</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  ₦{bet.stake_amount.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Category</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white capitalize">
                  {bet.category}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Deadline</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  {new Date(bet.deadline).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Created</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  {new Date(bet.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            {canAccept && (
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <button
                  onClick={handleAcceptBet}
                  disabled={accepting}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:cursor-not-allowed"
                >
                  {accepting ? 'Accepting...' : `Accept Bet (₦${bet.stake_amount.toLocaleString()})`}
                </button>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 text-center">
                  You will need to deposit ₦{bet.stake_amount.toLocaleString()} to accept this bet
                </p>
              </div>
            )}

            {isCreator && bet.status === 'proposed' && (
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <p className="text-center text-gray-600 dark:text-gray-400">
                  Waiting for someone to accept your bet...
                </p>
              </div>
            )}

            {(bet.status === 'active' || bet.status === 'accepted') && (isCreator || user?.id === bet.acceptor_id) && (
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <button
                  onClick={() => router.push(`/bets/${bet.id}/resolve`)}
                  className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                >
                  Resolve Bet
                </button>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 text-center">
                  Declare the outcome of this bet
                </p>
              </div>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
              <p className="text-red-800 dark:text-red-300">{error}</p>
            </div>
          )}

          {/* Status Tracker */}
          <BetStatusTracker bet={bet} />

          {/* Share Component */}
          <div className="mt-6">
            <BetShare betId={bet.id} betTitle={bet.title} />
          </div>
        </div>
      </div>
    </div>
  );
}
