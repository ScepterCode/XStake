'use client';

/**
 * BetFeed Component
 * 
 * Displays a list of bets with filters and pagination.
 */

import { useState, useEffect } from 'react';
import type { Bet } from '@/types';
import { getBets, type BetFilters } from '@/lib/api/bets';
import BetCard from './BetCard';
import { subscribeToBetsFeed, unsubscribe } from '@/lib/realtime';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface BetFeedProps {
  initialFilters?: BetFilters;
}

export default function BetFeed({ initialFilters }: BetFeedProps) {
  const [bets, setBets] = useState<Bet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<BetFilters>(initialFilters || {});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    total_pages: 0,
  });

  useEffect(() => {
    loadBets();
  }, [filters]);

  // Subscribe to real-time bet feed updates
  useEffect(() => {
    let channel: RealtimeChannel | null = null;

    channel = subscribeToBetsFeed(
      (payload) => {
        if (payload.eventType === 'INSERT') {
          // Add new bet to the top of the feed if it matches current filters
          const matchesFilters = 
            (!filters.status || payload.new.status === filters.status) &&
            (!filters.category || payload.new.category === filters.category);
          
          if (matchesFilters) {
            setBets((prev) => [payload.new, ...prev]);
          }
        } else if (payload.eventType === 'UPDATE') {
          // Update existing bet in the feed
          setBets((prev) =>
            prev.map((bet) => (bet.id === payload.new.id ? payload.new : bet))
          );
        } else if (payload.eventType === 'DELETE' && payload.old) {
          // Remove deleted bet from the feed
          setBets((prev) => prev.filter((bet) => bet.id !== payload.old?.id));
        }
      },
      { status: filters.status, category: filters.category }
    );

    return () => {
      if (channel) {
        unsubscribe(channel);
      }
    };
  }, [filters.status, filters.category]);

  async function loadBets() {
    setLoading(true);
    setError(null);

    const result = await getBets(filters);

    if (result.error) {
      setError(result.error);
      setBets([]); // CRITICAL FIX: Set empty array on error
      setLoading(false);
      return;
    }

    if (result.data) {
      // CRITICAL FIX: Ensure data.data is an array before setting
      const betsData = Array.isArray(result.data.data) ? result.data.data : [];
      setBets(betsData);
      setPagination({
        page: result.data.page || 1,
        limit: result.data.limit || 20,
        total: result.data.count || 0,
        total_pages: result.data.total_pages || 0,
      });
    } else {
      // CRITICAL FIX: Handle case where result.data is undefined
      setBets([]);
    }

    setLoading(false);
  }

  function handleFilterChange(key: keyof BetFilters, value: string) {
    setFilters((prev) => ({
      ...prev,
      [key]: value || undefined,
      page: 1, // Reset to first page on filter change
    }));
  }

  function handlePageChange(newPage: number) {
    setFilters((prev) => ({
      ...prev,
      page: newPage,
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-lg shadow-md p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Status Filter */}
          <div>
            <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-2">
              Status
            </label>
            <select
              id="status"
              value={filters.status || ''}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Statuses</option>
              <option value="proposed">Proposed</option>
              <option value="accepted">Accepted</option>
              <option value="active">Active</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
              Category
            </label>
            <select
              id="category"
              value={filters.category || ''}
              onChange={(e) => handleFilterChange('category', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              <option value="sports">⚽ Sports</option>
              <option value="politics">🏛️ Politics</option>
              <option value="crypto">₿ Crypto</option>
              <option value="entertainment">🎬 Entertainment</option>
              <option value="other">📌 Other</option>
            </select>
          </div>

          {/* Clear Filters */}
          <div className="flex items-end">
            <button
              onClick={() => setFilters({ page: 1 })}
              className="w-full px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading bets...</p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">{error}</p>
          <button
            onClick={loadBets}
            className="mt-2 text-red-600 hover:text-red-800 font-medium"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Bets Grid */}
      {!loading && !error && (
        <>
          {bets.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow-md">
              <p className="text-gray-600 text-lg">No bets found</p>
              <p className="text-gray-500 mt-2">Try adjusting your filters or create a new bet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {bets.map((bet) => (
                <BetCard key={bet.id} bet={bet} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.total_pages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page === 1}
                className="px-4 py-2 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>

              <div className="flex items-center gap-2">
                {Array.from({ length: pagination.total_pages }, (_, i) => i + 1)
                  .filter((page) => {
                    // Show first, last, current, and adjacent pages
                    return (
                      page === 1 ||
                      page === pagination.total_pages ||
                      Math.abs(page - pagination.page) <= 1
                    );
                  })
                  .map((page, index, array) => {
                    // Add ellipsis
                    const prevPage = array[index - 1];
                    const showEllipsis = prevPage && page - prevPage > 1;

                    return (
                      <div key={page} className="flex items-center gap-2">
                        {showEllipsis && <span className="text-gray-400">...</span>}
                        <button
                          onClick={() => handlePageChange(page)}
                          className={`px-4 py-2 rounded-md ${
                            page === pagination.page
                              ? 'bg-blue-600 text-white'
                              : 'bg-white border border-gray-300 hover:bg-gray-50'
                          }`}
                        >
                          {page}
                        </button>
                      </div>
                    );
                  })}
              </div>

              <button
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page === pagination.total_pages}
                className="px-4 py-2 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          )}

          {/* Results Info */}
          <div className="text-center text-sm text-gray-600">
            Showing {bets.length} of {pagination.total} bets
          </div>
        </>
      )}
    </div>
  );
}
