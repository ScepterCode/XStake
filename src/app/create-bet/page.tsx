/**
 * Create Bet Redirect Page
 * 
 * Redirects /create-bet to /bets/create for manifest compatibility.
 */

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function CreateBetRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the actual create bet page
    router.replace('/bets/create');
  }, [router]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    </div>
  );
}
