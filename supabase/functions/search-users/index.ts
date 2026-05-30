/**
 * Search Users Edge Function
 * 
 * This function provides username search with autocomplete functionality:
 * - Case-insensitive search
 * - Minimum 2 characters required
 * - Results ordered by reputation score
 * - Filters for role (umpire/user/all)
 * - Excludes inactive/banned accounts
 * - Rate limiting (100 searches per hour)
 * - Returns max 20 results
 * 
 * Endpoint: /functions/v1/search-users
 * Method: GET
 * 
 * Query Parameters:
 * - query: string (required, min 2 chars)
 * - filterRole?: 'umpire' | 'user' | 'all' (default: 'all')
 * - excludeUserIds?: string (comma-separated UUIDs)
 * - limit?: number (default: 10, max: 20)
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": [
 *     {
 *       "id": "uuid",
 *       "username": "string",
 *       "display_name": "string | null",
 *       "reputation_score": number,
 *       "is_umpire": boolean,
 *       "umpire_verified": boolean,
 *       "total_bets_created": number,
 *       "total_bets_won": number
 *     }
 *   ]
 * }
 * 
 * Validates: Requirements FR-4.1 through FR-4.8
 */

import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';
import { createAuthenticatedClient } from '../_shared/supabase.ts';
import {
  successResponse,
  errorResponse,
  authenticationError,
  validationError,
  internalServerError,
} from '../_shared/response.ts';

interface UserSearchResult {
  id: string;
  username: string;
  display_name: string | null;
  reputation_score: number;
  is_umpire: boolean;
  umpire_verified: boolean;
  total_bets_created: number;
  total_bets_won: number;
}

// Rate limiting: 100 searches per hour per user
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX_REQUESTS = 100;

// In-memory rate limiting store (in production, use Redis or similar)
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

/**
 * Check rate limit for user (FR-4.7)
 */
function checkRateLimit(userId: string): { allowed: boolean; error?: string } {
  const now = Date.now();
  const userLimit = rateLimitStore.get(userId);

  if (!userLimit || now > userLimit.resetAt) {
    // Reset or initialize rate limit
    rateLimitStore.set(userId, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return { allowed: true };
  }

  if (userLimit.count >= RATE_LIMIT_MAX_REQUESTS) {
    const resetInMinutes = Math.ceil((userLimit.resetAt - now) / (1000 * 60));
    return {
      allowed: false,
      error: `Rate limit exceeded. Try again in ${resetInMinutes} minutes.`,
    };
  }

  // Increment count
  userLimit.count++;
  return { allowed: true };
}

/**
 * Validate search query (FR-4.2)
 */
function validateSearchQuery(query: string | null): { valid: boolean; error?: string } {
  if (!query || typeof query !== 'string') {
    return { valid: false, error: 'Query parameter is required' };
  }

  const trimmed = query.trim();

  if (trimmed.length < 2) {
    return { valid: false, error: 'Query must be at least 2 characters' };
  }

  if (trimmed.length > 50) {
    return { valid: false, error: 'Query must be 50 characters or less' };
  }

  // Validate query contains only valid characters
  const validQueryRegex = /^[a-zA-Z0-9_]+$/;
  if (!validQueryRegex.test(trimmed)) {
    return { valid: false, error: 'Query can only contain letters, numbers, and underscores' };
  }

  return { valid: true };
}

/**
 * Sanitize and parse exclude user IDs
 */
function parseExcludeUserIds(excludeParam: string | null): string[] {
  if (!excludeParam) {
    return [];
  }

  const ids = excludeParam.split(',').map(id => id.trim()).filter(id => id.length > 0);
  
  // Validate UUIDs
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return ids.filter(id => uuidRegex.test(id));
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return handleCorsPreflightRequest();
  }

  try {
    // Only allow GET requests
    if (req.method !== 'GET') {
      return errorResponse('METHOD_NOT_ALLOWED', 'Only GET requests are allowed', 405);
    }

    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return authenticationError('Authorization header is required');
    }

    // Create authenticated Supabase client
    const supabase = createAuthenticatedClient(authHeader);

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return authenticationError('Invalid or expired token');
    }

    // Check rate limit (FR-4.7)
    const rateLimitCheck = checkRateLimit(user.id);
    if (!rateLimitCheck.allowed) {
      return errorResponse('RATE_LIMIT_EXCEEDED', rateLimitCheck.error!, 429);
    }

    // Parse query parameters
    const url = new URL(req.url);
    const query = url.searchParams.get('query');
    const filterRole = url.searchParams.get('filterRole') || 'all';
    const excludeParam = url.searchParams.get('excludeUserIds');
    const limitParam = url.searchParams.get('limit');

    // Validate query (FR-4.2)
    const queryValidation = validateSearchQuery(query);
    if (!queryValidation.valid) {
      return validationError(queryValidation.error!);
    }

    const sanitizedQuery = query!.trim().toLowerCase();

    // Validate filterRole
    if (!['umpire', 'user', 'all'].includes(filterRole)) {
      return validationError('filterRole must be "umpire", "user", or "all"');
    }

    // Parse limit (FR-4.5)
    let limit = 10;
    if (limitParam) {
      const parsedLimit = parseInt(limitParam, 10);
      if (isNaN(parsedLimit) || parsedLimit < 1) {
        return validationError('limit must be a positive integer');
      }
      limit = Math.min(parsedLimit, 20); // Max 20 results
    }

    // Parse exclude user IDs
    const excludeUserIds = parseExcludeUserIds(excludeParam);

    // Build query
    let dbQuery = supabase
      .from('users')
      .select(`
        id,
        username,
        display_name,
        reputation_score,
        is_umpire,
        umpire_verified,
        total_bets_created,
        total_bets_won
      `)
      .ilike('username_lowercase', `${sanitizedQuery}%`) // FR-4.3: Case-insensitive search
      .eq('account_status', 'active') // FR-4.6: Exclude inactive/banned accounts
      .order('reputation_score', { ascending: false }) // FR-4.4: Order by reputation
      .limit(limit);

    // Apply role filter
    if (filterRole === 'umpire') {
      dbQuery = dbQuery.eq('is_umpire', true).eq('umpire_verified', true);
    } else if (filterRole === 'user') {
      dbQuery = dbQuery.eq('is_umpire', false);
    }

    // Apply exclude filter
    if (excludeUserIds.length > 0) {
      dbQuery = dbQuery.not('id', 'in', `(${excludeUserIds.join(',')})`);
    }

    // Execute query
    const { data: results, error: searchError } = await dbQuery;

    if (searchError) {
      console.error('Search error:', searchError);
      return internalServerError('Failed to search users', searchError);
    }

    // Return results
    return successResponse<UserSearchResult[]>(results || [], 200);
  } catch (error) {
    console.error('Unexpected error:', error);
    return internalServerError('An unexpected error occurred', error);
  }
});
