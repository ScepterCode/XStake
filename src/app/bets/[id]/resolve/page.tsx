/**
 * Bet Resolution Page
 * 
 * Interface for bet parties to declare outcomes and reach mutual agreement.
 * Implements Requirement 6: Bet Resolution Process
 */

'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import type { Bet } from '@/types';
import { subscribeToBet, unsubscribe } from '@/lib/realtime';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getBetById } from '@/lib/api/bets';
import { proposeMutualResolution, escalateToUmpire } from '@/lib/api/resolution';

interface ResolutionData {
  bet: Bet;
  creator_declaration?: 'creator_wins' | 'acceptor_wins' | null;
  acceptor_declaration?: 'creator_wins' | 'acceptor_wins' | null;
  creator_evidence?: string;
  acceptor_evidence?: string;
  can_declare: boolean;
  is_creator: boolean;
  is_acceptor: boolean;
}

export default function BetResolutionPage({ 
  params 
}: { 
  params: Promise<{ id: string }> 
}) {
  const resolvedParams = use(params);
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ResolutionData | null>(null);
  const [myDeclaration, setMyDeclaration] = useState<'creator_wins' | 'acceptor_wins' | ''>('');
  const [evidence, setEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    loadResolutionData();
  }, [user, resolvedParams.id]);

  // Subscribe to real-time bet updates for resolution status
  useEffect(() => {
    if (!data?.bet) return;

    let channel: RealtimeChannel | null = null;

    channel = subscribeToBet(data.bet.id, (payload) => {
      if (payload.eventType === 'UPDATE') {
        // Reload resolution data when bet is updated
        loadResolutionData();
      }
    });

    return () => {
      if (channel) {
        unsubscribe(channel);
      }
    };
  }, [data?.bet?.id]);

  async function loadResolutionData() {
    setLoading(true);
    try {
      // Fetch bet details
      const result = await getBetById(resolvedParams.id);
      
      if (result.error || !result.data?.bet) {
        setData(null);
        setLoading(false);
        return;
      }

      const bet = result.data.bet;

      // Check if user is part of the bet
      const isCreator = user?.id === bet.creator_id;
      const isAcceptor = user?.id === bet.acceptor_id;
      const canDeclare = isCreator || isAcceptor;

      // TODO: Fetch resolution declarations from bet_evidence table
      // For now, using placeholder values
      setData({
        bet,
        creator_declaration: null,
        acceptor_declaration: null,
        can_declare: canDeclare,
        is_creator: isCreator,
        is_acceptor: isAcceptor,
      });
    } catch (error) {
      console.error('Error loading resolution data:', error);
      setData(null);
    }
    setLoading(false);
  }

  async function handleSubmitDeclaration() {
    if (!myDeclaration || !data) {
      setError('Please select an outcome');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // Determine winner_id based on declaration
      const winner_id = myDeclaration === 'creator_wins' 
        ? data.bet.creator_id 
        : (data.bet.acceptor_id || data.bet.creator_id); // Fallback to creator if acceptor is null

      // Submit resolution proposal
      const result = await proposeMutualResolution({
        bet_id: resolvedParams.id,
        winner_id,
        resolution_notes: evidence || undefined,
      });

      if (result.error) {
        setError(result.error);
        setSubmitting(false);
        return;
      }

      // Reload resolution data to show updated state
      await loadResolutionData();
      setSubmitting(false);
    } catch (err) {
      setError('Failed to submit declaration. Please try again.');
      setSubmitting(false);
    }
  }

  async function handleEscalateToUmpire() {
    if (!confirm('Are you sure you want to escalate this to an umpire? This cannot be undone.')) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // Escalate to umpire
      const result = await escalateToUmpire({
        bet_id: resolvedParams.id,
        reason: 'Parties could not reach mutual agreement',
      });

      if (result.error) {
        setError(result.error);
        setSubmitting(false);
        return;
      }

      // Redirect to bet details page
      router.push(`/bets/${resolvedParams.id}`);
    } catch (err) {
      setError('Failed to escalate. Please try again.');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!data || !data.can_declare) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">
            {!data ? 'Bet not found' : 'You cannot declare outcome for this bet'}
          </p>
          <button
            onClick={() => router.push(`/bets/${resolvedParams.id}`)}
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Back to Bet Details
          </button>
        </div>
      </div>
    );
  }

  const bothDeclared = data.creator_declaration && data.acceptor_declaration;
  const agreement = bothDeclared && data.creator_declaration === data.acceptor_declaration;
  const disagreement = bothDeclared && data.creator_declaration !== data.acceptor_declaration;
  const myPreviousDeclaration = data.is_creator ? data.creator_declaration : data.acceptor_declaration;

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
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              Bet Resolution
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {data.bet.title}
            </p>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                Stake: <span className="font-semibold text-gray-900 dark:text-white">
                  ₦{data.bet.stake_amount.toLocaleString()}
                </span>
              </span>
              <span className="text-gray-600 dark:text-gray-400">
                Deadline: <span className="font-semibold text-gray-900 dark:text-white">
                  {new Date(data.bet.deadline).toLocaleDateString()}
                </span>
              </span>
            </div>
          </div>

          {/* Status Messages */}
          {agreement && (
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-6 mb-6">
              <div className="flex items-start gap-3">
                <svg className="w-6 h-6 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <h3 className="font-semibold text-green-900 dark:text-green-100 mb-1">
                    Mutual Agreement Reached!
                  </h3>
                  <p className="text-green-700 dark:text-green-300 text-sm">
                    Both parties agree on the outcome. Funds will be distributed automatically.
                  </p>
                </div>
              </div>
            </div>
          )}

          {disagreement && (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6 mb-6">
              <div className="flex items-start gap-3">
                <svg className="w-6 h-6 text-yellow-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div>
                  <h3 className="font-semibold text-yellow-900 dark:text-yellow-100 mb-1">
                    Disagreement Detected
                  </h3>
                  <p className="text-yellow-700 dark:text-yellow-300 text-sm mb-3">
                    Both parties have declared different outcomes. This case needs to be escalated to an umpire.
                  </p>
                  <button
                    onClick={handleEscalateToUmpire}
                    disabled={submitting}
                    className="bg-yellow-600 hover:bg-yellow-700 disabled:bg-yellow-400 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  >
                    {submitting ? 'Escalating...' : 'Escalate to Umpire'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Declarations Status */}
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <span className="text-blue-600">👤</span>
                Creator's Declaration
              </h3>
              {data.creator_declaration ? (
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
                  <p className="text-sm text-blue-900 dark:text-blue-100 font-medium">
                    Declared: {data.creator_declaration === 'creator_wins' ? 'Creator Wins' : 'Acceptor Wins'}
                  </p>
                </div>
              ) : (
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Waiting for declaration...
                </p>
              )}
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <span className="text-green-600">👤</span>
                Acceptor's Declaration
              </h3>
              {data.acceptor_declaration ? (
                <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
                  <p className="text-sm text-green-900 dark:text-green-100 font-medium">
                    Declared: {data.acceptor_declaration === 'creator_wins' ? 'Creator Wins' : 'Acceptor Wins'}
                  </p>
                </div>
              ) : (
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Waiting for declaration...
                </p>
              )}
            </div>
          </div>

          {/* Declaration Form */}
          {!myPreviousDeclaration && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
                Declare Outcome
              </h2>

              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
                  <p className="text-red-800 dark:text-red-300">{error}</p>
                </div>
              )}

              {/* Outcome Selection */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Who won this bet? *
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setMyDeclaration('creator_wins')}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      myDeclaration === 'creator_wins'
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                        : 'border-gray-300 dark:border-gray-600 hover:border-blue-400'
                    }`}
                  >
                    <p className="font-semibold text-gray-900 dark:text-white">Creator Wins</p>
                  </button>
                  <button
                    onClick={() => setMyDeclaration('acceptor_wins')}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      myDeclaration === 'acceptor_wins'
                        ? 'border-green-600 bg-green-50 dark:bg-green-900/20'
                        : 'border-gray-300 dark:border-gray-600 hover:border-green-400'
                    }`}
                  >
                    <p className="font-semibold text-gray-900 dark:text-white">Acceptor Wins</p>
                  </button>
                </div>
              </div>

              {/* Evidence */}
              <div className="mb-6">
                <label htmlFor="evidence" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Supporting Evidence (Optional)
                </label>
                <textarea
                  id="evidence"
                  value={evidence}
                  onChange={(e) => setEvidence(e.target.value)}
                  rows={4}
                  placeholder="Provide any evidence or explanation for your declaration..."
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>

              {/* Submit Button */}
              <button
                onClick={handleSubmitDeclaration}
                disabled={submitting || !myDeclaration}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:cursor-not-allowed"
              >
                {submitting ? 'Submitting...' : 'Submit Declaration'}
              </button>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 text-center">
                Your declaration cannot be changed once submitted
              </p>
            </div>
          )}

          {myPreviousDeclaration && !agreement && !disagreement && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
              <p className="text-blue-900 dark:text-blue-100">
                You have declared: <span className="font-semibold">
                  {myPreviousDeclaration === 'creator_wins' ? 'Creator Wins' : 'Acceptor Wins'}
                </span>
              </p>
              <p className="text-blue-700 dark:text-blue-300 text-sm mt-2">
                Waiting for the other party to declare their outcome...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
