/**
 * Terms of Service Page
 * 
 * Terms and conditions for using XStake platform.
 */

'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function TermsPage() {
  const router = useRouter();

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

          {/* Content */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
              Terms of Service
            </h1>

            <div className="prose dark:prose-invert max-w-none">
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Last updated: May 15, 2026
              </p>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  1. Acceptance of Terms
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  By accessing and using XStake, you accept and agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our platform.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  2. Eligibility
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  You must be at least 18 years old to use XStake. By using our platform, you represent and warrant that you meet this age requirement.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  3. Account Responsibilities
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  You are responsible for:
                </p>
                <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-4">
                  <li>Maintaining the confidentiality of your account</li>
                  <li>All activities that occur under your account</li>
                  <li>Notifying us immediately of any unauthorized use</li>
                  <li>Ensuring your account information is accurate and current</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  4. Betting Rules
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  When creating or accepting bets:
                </p>
                <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-4">
                  <li>Bets must be clear, specific, and verifiable</li>
                  <li>Stake amounts must be within platform limits (₦500 - ₦100,000)</li>
                  <li>Deadlines cannot exceed 30 days from creation</li>
                  <li>Both parties must act in good faith during resolution</li>
                  <li>Umpire decisions are final and binding</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  5. Prohibited Activities
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  You may not:
                </p>
                <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-4">
                  <li>Create bets on illegal activities</li>
                  <li>Manipulate or attempt to manipulate bet outcomes</li>
                  <li>Use the platform for money laundering</li>
                  <li>Harass or abuse other users or umpires</li>
                  <li>Attempt to circumvent platform fees or security measures</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  6. Fees and Payments
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  XStake charges platform fees on completed bets:
                </p>
                <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-4">
                  <li>5% for bets ≤ ₦5,000</li>
                  <li>4% for bets ≤ ₦20,000</li>
                  <li>3% for bets &gt; ₦20,000</li>
                  <li>Additional 1% umpire fee when umpire arbitration is required</li>
                </ul>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  7. Dispute Resolution
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  Disputes should first be resolved through mutual agreement. If parties cannot agree, the bet will be escalated to a neutral umpire whose decision is final.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  8. Limitation of Liability
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  XStake is not liable for any indirect, incidental, or consequential damages arising from your use of the platform. Our total liability is limited to the amount of fees paid by you in the past 12 months.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  9. Changes to Terms
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  We reserve the right to modify these terms at any time. Continued use of the platform after changes constitutes acceptance of the new terms.
                </p>
              </section>

              <section className="mb-8">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-4">
                  10. Contact Information
                </h2>
                <p className="text-gray-700 dark:text-gray-300 mb-4">
                  For questions about these Terms of Service, contact us at:
                </p>
                <p className="text-gray-700 dark:text-gray-300">
                  Email: <a href="mailto:support@xstake.ng" className="text-blue-600 hover:underline">support@xstake.ng</a>
                </p>
              </section>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
              <Link
                href="/"
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
