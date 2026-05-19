/**
 * Umpire Dashboard Page
 * 
 * Main dashboard for umpires to manage cases and view earnings.
 * Implements Requirement 7: Umpire Dashboard and Decision Interface
 */

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import Link from 'next/link';
import { getUmpireStats, getUmpireCases } from '@/lib/api/umpire';
import type { UmpireStats, UmpireCase } from '@/lib/api/umpire';

export default function UmpireDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<UmpireStats | null>(null);
  const [cases, setCases] = useState<UmpireCase[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'completed'>('pending');

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    loadDashboard();
  }, [user, activeTab]);

  async function loadDashboard() {
    setLoading(true);
    
    // Fetch stats
    const statsResult = await getUmpireStats();
    if (statsResult.data) {
      setStats(statsResult.data);
    }

    // Fetch cases based on active tab
    const casesResult = await getUmpireCases(activeTab === 'pending' ? 'pending' : 'decided');
    if (casesResult.data) {
      setCases(casesResult.data.cases);
    }

    setLoading(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Umpire Dashboard
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Manage your cases and track your earnings
            </p>
          </div>

          {/* Stats Grid */}
          {stats && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Pending Cases
                  </h3>
                  <span className="text-2xl">⚖️</span>
                </div>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">
                  {stats.pending_cases}
                </p>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Completed Cases
                  </h3>
                  <span className="text-2xl">✅</span>
                </div>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">
                  {stats.completed_cases}
                </p>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Total Earnings
                  </h3>
                  <span className="text-2xl">💰</span>
                </div>
                <p className="text-3xl font-bold text-green-600 dark:text-green-400">
                  ₦{stats.total_earnings.toLocaleString()}
                </p>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Reputation Score
                  </h3>
                  <span className="text-2xl">⭐</span>
                </div>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">
                  {stats.reputation_score}/5.0
                </p>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Response Rate
                  </h3>
                  <span className="text-2xl">⚡</span>
                </div>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">
                  {stats.response_rate}%
                </p>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    Accuracy Rate
                  </h3>
                  <span className="text-2xl">🎯</span>
                </div>
                <p className="text-3xl font-bold text-gray-900 dark:text-white">
                  {stats.accuracy_rate}%
                </p>
              </div>
            </div>
          )}

          {/* Cases Section */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
            {/* Tabs */}
            <div className="border-b border-gray-200 dark:border-gray-700">
              <nav className="flex -mb-px">
                <button
                  onClick={() => setActiveTab('pending')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 ${
                    activeTab === 'pending'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Pending Cases ({stats?.pending_cases || 0})
                </button>
                <button
                  onClick={() => setActiveTab('completed')}
                  className={`px-6 py-4 text-sm font-medium border-b-2 ${
                    activeTab === 'completed'
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Completed Cases ({stats?.completed_cases || 0})
                </button>
              </nav>
            </div>

            {/* Cases List */}
            <div className="p-6">
              {cases.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-gray-500 dark:text-gray-400">
                    No {activeTab} cases at the moment
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cases.map((case_) => (
                    <Link
                      key={case_.id}
                      href={`/umpire/cases/${case_.id}`}
                      className="block bg-gray-50 dark:bg-gray-700 rounded-lg p-4 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                            {case_.bet_title}
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                            Stake: ₦{case_.stake_amount.toLocaleString()}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-500">
                            Deadline: {new Date(case_.deadline).toLocaleString()}
                          </p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          case_.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {case_.status}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
