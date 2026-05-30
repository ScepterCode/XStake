/**
 * User Search API Client
 * 
 * Client-side API wrapper for user search operations including:
 * - Username search with autocomplete
 * - Umpire search with filtering
 * - Role-based filtering
 * - User exclusion
 * 
 * Validates: Requirements FR-4.1 through FR-4.8
 */

import { createClient } from '@/lib/supabase/client';

/**
 * User search result data structure
 */
export interface UserSearchResult {
  id: string;
  username: string;
  display_name: string | null;
  reputation_score: number;
  is_umpire: boolean;
  umpire_verified: boolean;
  total_bets_created: number;
  total_bets_won: number;
}

/**
 * Search options
 */
export interface UserSearchOptions {
  filterRole?: 'umpire' | 'user' | 'all';
  excludeUserIds?: string[];
  limit?: number;
}

/**
 * API response wrapper
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/**
 * Search users by username with autocomplete
 * 
 * @param query - Search query (minimum 2 characters)
 * @param options - Search options (role filter, exclusions, limit)
 * @returns Array of user search results
 * @throws Error if API request fails or validation fails
 */
export async function searchUsers(
  query: string,
  options: UserSearchOptions = {}
): Promise<UserSearchResult[]> {
  const supabase = createClient();

  // Client-side validation
  if (!query || query.trim().length < 2) {
    return [];
  }

  if (query.trim().length > 50) {
    throw new Error('Query must be 50 characters or less');
  }

  // Get current session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();

  if (sessionError || !session) {
    throw new Error('No active session. Please log in.');
  }

  try {
    // Build query parameters
    const params = new URLSearchParams({
      query: query.trim(),
    });

    if (options.filterRole) {
      params.append('filterRole', options.filterRole);
    }

    if (options.excludeUserIds && options.excludeUserIds.length > 0) {
      params.append('excludeUserIds', options.excludeUserIds.join(','));
    }

    if (options.limit) {
      params.append('limit', options.limit.toString());
    }

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/search-users?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to search users');
    }

    const result: ApiResponse<UserSearchResult[]> = await response.json();

    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'Failed to search users');
    }

    return result.data;
  } catch (error) {
    console.error('Error searching users:', error);
    throw error;
  }
}

/**
 * Search umpires specifically (convenience function)
 * 
 * @param query - Search query
 * @param options - Additional search options
 * @returns Array of umpire search results
 */
export async function searchUmpires(
  query: string,
  options: Omit<UserSearchOptions, 'filterRole'> = {}
): Promise<UserSearchResult[]> {
  return searchUsers(query, {
    ...options,
    filterRole: 'umpire',
  });
}

/**
 * Search regular users (non-umpires)
 * 
 * @param query - Search query
 * @param options - Additional search options
 * @returns Array of user search results
 */
export async function searchRegularUsers(
  query: string,
  options: Omit<UserSearchOptions, 'filterRole'> = {}
): Promise<UserSearchResult[]> {
  return searchUsers(query, {
    ...options,
    filterRole: 'user',
  });
}

/**
 * Get user by exact username (case-insensitive)
 * 
 * @param username - Exact username to find
 * @returns User search result or null if not found
 */
export async function getUserByUsername(
  username: string
): Promise<UserSearchResult | null> {
  const results = await searchUsers(username, { limit: 1 });
  
  // Check for exact match (case-insensitive)
  const exactMatch = results.find(
    user => user.username.toLowerCase() === username.toLowerCase()
  );

  return exactMatch || null;
}

/**
 * Check if username is available
 * 
 * @param username - Username to check
 * @returns True if available, false if taken
 */
export async function isUsernameAvailable(username: string): Promise<boolean> {
  try {
    const user = await getUserByUsername(username);
    return user === null;
  } catch (error) {
    console.error('Error checking username availability:', error);
    // On error, assume not available to be safe
    return false;
  }
}

/**
 * Umpire profile with stats
 */
export interface UmpireProfile {
  id: string;
  username: string;
  display_name: string | null;
  reputation_score: number;
  umpire_verified: boolean;
  total_cases_handled: number;
  successful_resolutions: number;
  success_rate: number;
  average_resolution_time_hours: number;
}

/**
 * Pagination information
 */
export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Umpire search response
 */
export interface SearchUmpiresResponse {
  umpires: UmpireProfile[];
  pagination: PaginationInfo;
}

/**
 * Umpire search options
 */
export interface UmpireSearchOptions {
  query?: string;
  id?: string;
  verifiedOnly?: boolean;
  minReputation?: number;
  sortBy?: 'reputation' | 'cases_handled' | 'success_rate';
  page?: number;
  limit?: number;
}

/**
 * Search umpires with advanced filtering and sorting
 * 
 * @param options - Search options (query, id, filters, sorting, pagination)
 * @returns Umpire profiles with stats and pagination info
 * @throws Error if API request fails or validation fails
 */
export async function searchUmpiresAdvanced(
  options: UmpireSearchOptions = {}
): Promise<SearchUmpiresResponse> {
  const supabase = createClient();

  // Client-side validation
  if (options.query && options.query.trim().length < 2) {
    return {
      umpires: [],
      pagination: {
        page: options.page || 1,
        limit: options.limit || 20,
        total: 0,
        totalPages: 0,
      },
    };
  }

  if (options.query && options.query.trim().length > 50) {
    throw new Error('Query must be 50 characters or less');
  }

  if (options.minReputation !== undefined && (options.minReputation < 0 || options.minReputation > 200)) {
    throw new Error('minReputation must be between 0 and 200');
  }

  try {
    // Build query parameters
    const params = new URLSearchParams();

    if (options.query) {
      params.append('query', options.query.trim());
    }

    if (options.id) {
      params.append('id', options.id);
    }

    if (options.verifiedOnly !== undefined) {
      params.append('verifiedOnly', options.verifiedOnly.toString());
    }

    if (options.minReputation !== undefined) {
      params.append('minReputation', options.minReputation.toString());
    }

    if (options.sortBy) {
      params.append('sortBy', options.sortBy);
    }

    if (options.page) {
      params.append('page', options.page.toString());
    }

    if (options.limit) {
      params.append('limit', options.limit.toString());
    }

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/search-umpires?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to search umpires');
    }

    const result: ApiResponse<SearchUmpiresResponse> = await response.json();

    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'Failed to search umpires');
    }

    return result.data;
  } catch (error) {
    console.error('Error searching umpires:', error);
    throw error;
  }
}

/**
 * Get umpire by ID
 * 
 * @param id - Umpire UUID
 * @returns Umpire profile with stats or null if not found
 */
export async function getUmpireById(id: string): Promise<UmpireProfile | null> {
  try {
    const result = await searchUmpiresAdvanced({ id });
    return result.umpires.length > 0 ? result.umpires[0] : null;
  } catch (error) {
    console.error('Error getting umpire by ID:', error);
    return null;
  }
}

/**
 * Browse all verified umpires with pagination
 * 
 * @param page - Page number (default: 1)
 * @param sortBy - Sort criteria (default: 'reputation')
 * @returns Umpire profiles with stats and pagination info
 */
export async function browseUmpires(
  page: number = 1,
  sortBy: 'reputation' | 'cases_handled' | 'success_rate' = 'reputation'
): Promise<SearchUmpiresResponse> {
  return searchUmpiresAdvanced({
    verifiedOnly: true,
    page,
    sortBy,
    limit: 20,
  });
}
