/**
 * Create Bet Page
 * 
 * Page for creating new bets.
 * Implements Requirements 3.1, 3.2, 3.7
 */

import { Metadata } from 'next';
import BetCreationForm from '@/components/bets/BetCreationForm';

export const metadata: Metadata = {
  title: 'Create Bet | XStake',
  description: 'Create a new bet on XStake',
};

export default function CreateBetPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4">
        <div className="max-w-3xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Create a Bet
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Set up your bet terms and invite others to participate
            </p>
          </div>

          <BetCreationForm />
        </div>
      </div>
    </div>
  );
}
