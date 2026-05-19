/**
 * My Bets Page
 * 
 * Displays user's betting history (created and accepted bets).
 * Redirects to /bets with my_bets filter.
 */

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MyBetsPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to bets page with my_bets filter
    router.replace('/bets?filter=my-bets');
  }, [router]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    </div>
  );
}
