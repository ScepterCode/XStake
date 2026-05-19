/**
 * Umpire Case Details Page
 * 
 * Detailed view of a specific case with decision interface.
 * Implements Requirement 7: Umpire Dashboard and Decision Interface
 */

'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { subscribeToUmpireCase, unsubscribe } from '@/lib/realtime';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { submitUmpireDecision, getUmpireCaseById } from '@/lib/api/umpire';
import { getBetById } from '@/lib/api/bets';

interface CaseDetails {
  id: string;
  bet_id: string;
  bet_title: string;
  bet_description: string;
  stake_amount: number;
  category: string;
  deadline: string;
  creator_id: string;
  acceptor_id: string;
  creator_argument: string;
  acceptor_argument: string;
  evidence: Array<{
    id: string;
    submitted_by: 'creator' | 'acceptor';
    type: 'text' | 'image' | 'link';
    content: string;
    submitted_at: string;
  }>;
  status: 'pending' | 'decided';
}

export default function UmpireCaseDetailsPage({ 
  params 
}: { 
  params: Promise<{ id: string }> 
}) {
  const resolvedParams = use(params);
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [caseDetails, setCaseDetails] = useState<CaseDetails | null>(null);
  const [decision, setDecision] = useState<'creator' | 'acceptor' | ''>('');
  const [justification, setJustification] = useState('');
  const [confidence, setConfidence] = useState(80);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    loadCase();
  }, [user, resolvedParams.id]);

  // Subscribe to real-time case updates
  useEffect(() => {
    if (!caseDetails) return;

    let channel: RealtimeChannel | null = null;

    channel = subscribeToUmpireCase(caseDetails.id, (payload) => {
      if (payload.eventType === 'UPDATE') {
        // Reload case data when updated
        loadCase();
      }
    });

    return () => {
      if (channel) {
        unsubscribe(channel);
      }
    };
  }, [caseDetails?.id]);

  async function loadCase() {
    setLoading(true);
    try {
      // Fetch case details
      const caseResult = await getUmpireCaseById(resolvedParams.id);
      
      if (caseResult.error || !caseResult.data) {
        setCaseDetails(null);
        setLoading(false);
        return;
      }

      const umpireCase = caseResult.data;

      // Fetch bet details to get creator/acceptor IDs
      const betResult = await getBetById(umpireCase.bet_id);
      
      if (betResult.error || !betResult.data?.bet) {
        setCaseDetails(null);
        setLoading(false);
        return;
      }

      const bet = betResult.data.bet;

      // TODO: Fetch evidence from bet_evidence table
      // For now, using placeholder
      setCaseDetails({
        id: umpireCase.id,
        bet_id: umpireCase.bet_id,
        bet_title: umpireCase.bet_title,
        bet_description: umpireCase.bet_description,
        stake_amount: umpireCase.stake_amount,
        category: umpireCase.category,
        deadline: umpireCase.deadline,
        creator_argument: 'Argument pending...', // TODO: Fetch from bet_evidence
        acceptor_argument: 'Argument pending...', // TODO: Fetch from bet_evidence
        evidence: [], // TODO: Fetch from bet_evidence
        status: umpireCase.status,
        creator_id: bet.creator_id,
        acceptor_id: bet.acceptor_id || bet.creator_id, // Fallback to creator if acceptor is null
      });
    } catch (error) {
      console.error('Error loading case:', error);
      setCaseDetails(null);
    }
    setLoading(false);
  }

  async function handleSubmitDecision() {
    if (!decision || !justification.trim()) {
      setError('Please select a winner and provide justification');
      return;
    }

    if (justification.length < 50) {
      setError('Justification must be at least 50 characters');
      return;
    }

    if (!caseDetails) return;

    setSubmitting(true);
    setError(null);

    // Use correct creator/acceptor IDs instead of bet_id
    const winner_id = decision === 'creator' 
      ? caseDetails.creator_id 
      : caseDetails.acceptor_id;
    
    const result = await submitUmpireDecision({
      case_id: resolvedParams.id,
      winner_id,
      justification,
      confidence,
    });

    if (result.error) {
      setError(result.error);
      setSubmitting(false);
      return;
    }

    // Redirect to dashboard on success
    router.push('/umpire');
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!caseDetails) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">Case not found</p>
          <button
            onClick={() => router.push('/umpire')}
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4">
        <div className="max-w-5xl mx-auto">
          {/* Back Button */}
          <button
            onClick={() => router.back()}
            className="mb-6 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dashboard
          </button>

          {/* Case Header */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  {caseDetails.bet_title}
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                  {caseDetails.bet_description}
                </p>
              </div>
              <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm font-medium">
                Pending Decision
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Stake Amount</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  ₦{caseDetails.stake_amount.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Category</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white capitalize">
                  {caseDetails.category}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Decision Deadline</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">
                  {new Date(caseDetails.deadline).toLocaleDateString()}
                </p>
              </div>
            </div>
          </div>

          {/* Arguments Section */}
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <span className="text-blue-600">👤</span>
                Creator's Argument
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                {caseDetails.creator_argument}
              </p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                <span className="text-green-600">👤</span>
                Acceptor's Argument
              </h2>
              <p className="text-gray-700 dark:text-gray-300">
                {caseDetails.acceptor_argument}
              </p>
            </div>
          </div>

          {/* Evidence Section */}
          {caseDetails.evidence.length > 0 && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Evidence Submitted
              </h2>
              <div className="space-y-3">
                {caseDetails.evidence.map((item) => (
                  <div key={item.id} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-2">
                      <span className={`text-sm font-medium ${
                        item.submitted_by === 'creator' ? 'text-blue-600' : 'text-green-600'
                      }`}>
                        Submitted by {item.submitted_by}
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(item.submitted_at).toLocaleString()}
                      </span>
                    </div>
                    {item.type === 'link' ? (
                      <a 
                        href={item.content} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline text-sm"
                      >
                        {item.content}
                      </a>
                    ) : (
                      <p className="text-sm text-gray-700 dark:text-gray-300">{item.content}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Decision Form */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
              Submit Your Decision
            </h2>

            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
                <p className="text-red-800 dark:text-red-300">{error}</p>
              </div>
            )}

            {/* Winner Selection */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Select Winner *
              </label>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setDecision('creator')}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    decision === 'creator'
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:border-blue-400'
                  }`}
                >
                  <p className="font-semibold text-gray-900 dark:text-white">Creator Wins</p>
                </button>
                <button
                  onClick={() => setDecision('acceptor')}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    decision === 'acceptor'
                      ? 'border-green-600 bg-green-50 dark:bg-green-900/20'
                      : 'border-gray-300 dark:border-gray-600 hover:border-green-400'
                  }`}
                >
                  <p className="font-semibold text-gray-900 dark:text-white">Acceptor Wins</p>
                </button>
              </div>
            </div>

            {/* Justification */}
            <div className="mb-6">
              <label htmlFor="justification" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Justification *
              </label>
              <textarea
                id="justification"
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                rows={6}
                placeholder="Provide a detailed explanation for your decision..."
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Minimum 50 characters required
              </p>
            </div>

            {/* Confidence Level */}
            <div className="mb-6">
              <label htmlFor="confidence" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Confidence Level: {confidence}%
              </label>
              <input
                type="range"
                id="confidence"
                min="50"
                max="100"
                value={confidence}
                onChange={(e) => setConfidence(parseInt(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                <span>50% - Uncertain</span>
                <span>100% - Very Confident</span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              onClick={handleSubmitDecision}
              disabled={submitting || !decision || justification.length < 50}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors disabled:cursor-not-allowed"
            >
              {submitting ? 'Submitting Decision...' : 'Submit Final Decision'}
            </button>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 text-center">
              This decision is final and cannot be changed
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
