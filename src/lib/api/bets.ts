/**
 * Bets API Client
 * 
 * Client-side API functions for bet operations.
 * Integrates with Supabase Edge Functions.
 */

import { createClient } from '@/lib/supabase/client';
import type { Bet, ApiResponse, PaginatedResponse } from '@/types';

const FUNCTIONS_URL = process.env.NEXT_PUBLIC_SUPABASE_URL + '/functions/v1';

export interface CreateBetData {
  title: string;
  description: string;
  stake_amount: number;
  category: 'sports' | 'politics' | 'crypto' | 'entertainment' | 'other';
  deadline: string;
  proposed_umpires?: string[];
  invited_username?: string; // Optional username for bet invitation (Subtask 3.8)
}

export interface BetFilters {
  status?: string;
  category?: string;
  page?: number;
  limit?: number;
}

/**
 * Create a new bet
 */
export async function createBet(data: CreateBetData): Promise<ApiResponse<{ bet: Bet }>> {
  try {
    const supabase = createClient();
    
    // Get session token
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return {
        error: 'Authentication required',
      };
    }

    const response = await fetch(`${FUNCTIONS_URL}/create-bet`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        error: result.error || 'Failed to create bet',
      };
    }

    return {
      data: result,
      message: result.message,
    };
  } catch (error) {
    console.error('Error creating bet:', error);
    return {
      error: 'Failed to create bet',
    };
  }
}

/**
 * Get bet feed with optional filters
 */
export async function getBets(filters?: BetFilters): Promise<ApiResponse<PaginatedResponse<Bet>>> {
  try {
    const supabase = createClient();
    
    // Build query parameters
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.category) params.append('category', filters.category);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());

    // Get session token (optional for public feed)
    const { data: { session } } = await supabase.auth.getSession();

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (session) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }

    const response = await fetch(`${FUNCTIONS_URL}/get-bets?${params.toString()}`, {
      method: 'GET',
      headers,
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        error: result.error || 'Failed to fetch bets',
      };
    }

    return {
      data: result,
    };
  } catch (error) {
    console.error('Error fetching bets:', error);
    return {
      error: 'Failed to fetch bets',
    };
  }
}

/**
 * Get a single bet by ID
 */
export async function getBetById(betId: string): Promise<ApiResponse<{ bet: Bet }>> {
  try {
    const supabase = createClient();
    
    // Get session token (optional for public bets)
    const { data: { session } } = await supabase.auth.getSession();

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (session) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }

    const response = await fetch(`${FUNCTIONS_URL}/get-bets?id=${betId}`, {
      method: 'GET',
      headers,
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        error: result.error || 'Failed to fetch bet',
      };
    }

    return {
      data: result,
    };
  } catch (error) {
    console.error('Error fetching bet:', error);
    return {
      error: 'Failed to fetch bet',
    };
  }
}

/**
 * Get current user's bets (created or accepted)
 */
export async function getMyBets(filters?: BetFilters): Promise<ApiResponse<PaginatedResponse<Bet>>> {
  try {
    const supabase = createClient();
    
    // Get session token
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return {
        error: 'Authentication required',
      };
    }

    // Build query parameters
    const params = new URLSearchParams({ my_bets: 'true' });
    if (filters?.status) params.append('status', filters.status);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());

    const response = await fetch(`${FUNCTIONS_URL}/get-bets?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        error: result.error || 'Failed to fetch your bets',
      };
    }

    return {
      data: result,
    };
  } catch (error) {
    console.error('Error fetching user bets:', error);
    return {
      error: 'Failed to fetch your bets',
    };
  }
}

/**
 * Get bets for a specific user
 */
export async function getUserBets(userId: string, filters?: BetFilters): Promise<ApiResponse<PaginatedResponse<Bet>>> {
  try {
    const supabase = createClient();
    
    // Build query parameters
    const params = new URLSearchParams({ user_id: userId });
    if (filters?.status) params.append('status', filters.status);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());

    // Get session token (optional)
    const { data: { session } } = await supabase.auth.getSession();

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (session) {
      headers['Authorization'] = `Bearer ${session.access_token}`;
    }

    const response = await fetch(`${FUNCTIONS_URL}/get-bets?${params.toString()}`, {
      method: 'GET',
      headers,
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        error: result.error || 'Failed to fetch user bets',
      };
    }

    return {
      data: result,
    };
  } catch (error) {
    console.error('Error fetching user bets:', error);
    return {
      error: 'Failed to fetch user bets',
    };
  }
}

/**
 * Accept a bet
 */
export async function acceptBet(betId: string): Promise<ApiResponse<{ bet: Bet }>> {
  try {
    const supabase = createClient();
    
    // Get session token
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return {
        error: 'Authentication required',
      };
    }

    const response = await fetch(`${FUNCTIONS_URL}/accept-bet`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ bet_id: betId }),
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        error: result.error || 'Failed to accept bet',
      };
    }

    return {
      data: result,
      message: result.message,
    };
  } catch (error) {
    console.error('Error accepting bet:', error);
    return {
      error: 'Failed to accept bet',
    };
  }
}

/**
 * Format currency for display
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format date for display
 */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

/**
 * Get time remaining until deadline
 */
export function getTimeRemaining(deadline: string): string {
  const now = new Date();
  const deadlineDate = new Date(deadline);
  const diff = deadlineDate.getTime() - now.getTime();

  if (diff <= 0) {
    return 'Expired';
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) {
    return `${days}d ${hours}h`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
}

/**
 * Get status badge color
 */
export function getStatusColor(status: string): string {
  switch (status) {
    case 'proposed':
      return 'bg-blue-100 text-blue-800';
    case 'accepted':
      return 'bg-green-100 text-green-800';
    case 'active':
      return 'bg-yellow-100 text-yellow-800';
    case 'resolved':
      return 'bg-gray-100 text-gray-800';
    case 'cancelled':
      return 'bg-red-100 text-red-800';
    case 'expired':
      return 'bg-gray-100 text-gray-600';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

/**
 * Get category icon
 */
export function getCategoryIcon(category: string): string {
  switch (category) {
    case 'sports':
      return '⚽';
    case 'politics':
      return '🏛️';
    case 'crypto':
      return '₿';
    case 'entertainment':
      return '🎬';
    case 'other':
      return '📌';
    default:
      return '📌';
  }
}
