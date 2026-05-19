/**
 * Bets Feed Page
 * 
 * Main page for browsing and discovering bets.
 * Implements Requirements 3.4, 3.5
 */

'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import BetFeed from '@/components/bets/BetFeed';

export default function BetsPage() {
  const { user, loading } = useAuth();
  const [redirecting, setRedirecting] = useState(false);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!loading && !user && !redirecting) {
      setRedirecting(true);
      window.location.href = '/login';
    }
  }, [user, loading, redirecting]);

  if (loading || redirecting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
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
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Active Bets
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Browse and join bets from the community
          </p>
        </div>

        <BetFeed />
      </div>
    </div>
  );
}
