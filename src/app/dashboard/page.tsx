/**
 * Dashboard Page
 * 
 * Main dashboard for authenticated users.
 * Shows user stats, active bets, and quick actions.
 */

'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import Link from 'next/link';
import { getMyBets } from '@/lib/api/bets';

export default function DashboardPage() {
  const { user, profile, loading } = useAuth();
  const [stats, setStats] = useState({
    activeBets: 0,
    totalBets: 0,
    walletBalance: 0,
    reputation: 100,
  });
  const [redirecting, setRedirecting] = useState(false);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!loading && !user && !redirecting) {
      setRedirecting(true);
      // Use router.push instead of window.location to avoid full page reload
      const timer = setTimeout(() => {
        window.location.href = '/login';
      }, 100);
      
      return () => clearTimeout(timer);
    }
  }, [user, loading, redirecting]);

  // Load user stats
  useEffect(() => {
    if (user) {
      loadStats();
    }
  }, [user]);

  async function loadStats() {
    try {
      // Fetch active bets count
      const activeBetsResult = await getMyBets({ status: 'active' });
      const activeBetsCount = activeBetsResult.data?.data?.length || 0;

      // Fetch total bets count
      const totalBetsResult = await getMyBets();
      const totalBetsCount = totalBetsResult.data?.data?.length || 0;

      // Get wallet balance and reputation from profile (already loaded in auth context)
      const walletBalance = 0; // TODO: Implement wallet balance API
      const reputation = profile?.reputation_score || 100;

      setStats({
        activeBets: activeBetsCount,
        totalBets: totalBetsCount,
        walletBalance,
        reputation,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  }

  if (loading || redirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header with Theme Toggle */}
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Welcome back!
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Here's what's happening with your bets
            </p>
          </div>
          <ThemeToggle />
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500 dark:text-gray-400">Active Bets</p>
              <svg className="w-8 h-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <p className="text-3xl font-bold text-gray-900 dark:text-white">{stats.activeBets}</p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500 dark:text-gray-400">Total Bets</p>
              <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <p className="text-3xl font-bold text-gray-900 dark:text-white">{stats.totalBets}</p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500 dark:text-gray-400">Wallet Balance</p>
              <svg className="w-8 h-8 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
            <p className="text-3xl font-bold text-gray-900 dark:text-white">
              ₦{stats.walletBalance.toLocaleString()}
            </p>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-500 dark:text-gray-400">Reputation</p>
              <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
            </div>
            <p className="text-3xl font-bold text-gray-900 dark:text-white">{stats.reputation}</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Link
            href="/bets/create"
            className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-lg p-6 transition-colors"
          >
            <div className="flex items-center gap-4">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <div>
                <h3 className="text-xl font-bold mb-1">Create Bet</h3>
                <p className="text-blue-100">Start a new wager</p>
              </div>
            </div>
          </Link>

          <Link
            href="/bets"
            className="bg-green-600 hover:bg-green-700 text-white rounded-lg shadow-lg p-6 transition-colors"
          >
            <div className="flex items-center gap-4">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <div>
                <h3 className="text-xl font-bold mb-1">Browse Bets</h3>
                <p className="text-green-100">Find bets to join</p>
              </div>
            </div>
          </Link>

          <Link
            href="/profile"
            className="bg-purple-600 hover:bg-purple-700 text-white rounded-lg shadow-lg p-6 transition-colors"
          >
            <div className="flex items-center gap-4">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <div>
                <h3 className="text-xl font-bold mb-1">My Profile</h3>
                <p className="text-purple-100">View your stats</p>
              </div>
            </div>
          </Link>
        </div>

        {/* Recent Activity */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
            Recent Activity
          </h2>
          <p className="text-gray-500 dark:text-gray-400 text-center py-8">
            No recent activity. Create your first bet to get started!
          </p>
        </div>
      </div>
    </div>
  );
}
