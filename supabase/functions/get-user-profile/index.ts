/**
 * Get User Profile Edge Function
 * 
 * This function demonstrates:
 * - User authentication
 * - Database queries with RLS
 * - Input validation
 * - Error handling
 * - Proper response formatting
 * 
 * Endpoint: /functions/v1/get-user-profile
 * Method: GET
 * Query Parameters: userId (optional - defaults to authenticated user)
 * 
 * Example Usage:
 * GET /functions/v1/get-user-profile
 * GET /functions/v1/get-user-profile?userId=<uuid>
 */

import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';
import { createAuthenticatedClient } from '../_shared/supabase.ts';
import {
  successResponse,
  errorResponse,
  authenticationError,
  notFoundError,
  internalServerError,
} from '../_shared/response.ts';
import { isValidUUID } from '../_shared/validation.ts';

interface UserProfile {
  id: string;
  twitter_handle: string;
  display_name: string | null;
  reputation_score: number;
  is_umpire: boolean;
  total_bets_created: number;
  total_bets_won: number;
  total_amount_won: number;
  created_at: string;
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

    // Parse query parameters
    const url = new URL(req.url);
    const requestedUserId = url.searchParams.get('userId');

    // Determine which user profile to fetch
    let targetUserId: string;
    if (requestedUserId) {
      // Validate UUID format
      if (!isValidUUID(requestedUserId)) {
        return errorResponse('INVALID_USER_ID', 'Invalid user ID format', 400);
      }
      targetUserId = requestedUserId;
    } else {
      // Default to authenticated user's profile
      targetUserId = user.id;
    }

    // Fetch user profile from database
    const { data: profile, error: dbError } = await supabase
      .from('users')
      .select(`
        id,
        twitter_handle,
        display_name,
        reputation_score,
        is_umpire,
        total_bets_created,
        total_bets_won,
        total_amount_won,
        created_at
      `)
      .eq('id', targetUserId)
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      
      if (dbError.code === 'PGRST116') {
        return notFoundError('User profile');
      }
      
      return internalServerError('Failed to fetch user profile', dbError);
    }

    if (!profile) {
      return notFoundError('User profile');
    }

    // Return user profile
    return successResponse<UserProfile>(profile);
  } catch (error) {
    console.error('Unexpected error:', error);
    return internalServerError('An unexpected error occurred', error);
  }
});
