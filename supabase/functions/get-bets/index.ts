/**
 * Get Bets Edge Function
 * 
 * Retrieves bets based on various filters (feed, user bets, single bet).
 * Supports pagination and filtering by status, category, etc.
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';
import { isValidUUID } from '../_shared/validation.ts';

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get authorization header (optional for public feed)
    const authHeader = req.headers.get('Authorization');

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: authHeader ? { Authorization: authHeader } : {},
      },
    });

    // Parse query parameters
    const url = new URL(req.url);
    const betId = url.searchParams.get('id');
    const userId = url.searchParams.get('user_id');
    const status = url.searchParams.get('status');
    const category = url.searchParams.get('category');
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '20'), 100);
    const myBets = url.searchParams.get('my_bets') === 'true';

    // Get single bet by ID
    if (betId) {
      if (!isValidUUID(betId)) {
        return errorResponse('INVALID_BET_ID', 'Invalid bet ID', 400);
      }

      const { data: bet, error: betError } = await supabase
        .from('bets')
        .select(`
          *,
          creator:users!bets_creator_id_fkey(
            id,
            twitter_handle,
            display_name,
            reputation_score,
            is_umpire
          ),
          acceptor:users!bets_acceptor_id_fkey(
            id,
            twitter_handle,
            display_name,
            reputation_score,
            is_umpire
          ),
          winner:users!bets_winner_id_fkey(
            id,
            twitter_handle,
            display_name
          ),
          bet_umpires(
            id,
            status,
            proposed_by,
            umpire:users(
              id,
              twitter_handle,
              display_name,
              reputation_score
            )
          )
        `)
        .eq('id', betId)
        .single();

      if (betError || !bet) {
        return errorResponse('BET_NOT_FOUND', 'Bet not found', 404);
      }

      return successResponse({ bet }, 200);
    }

    // Get user's bets (created or accepted)
    if (myBets) {
      if (!authHeader) {
        return errorResponse('AUTHENTICATION_REQUIRED', 'Authentication required', 401);
      }

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return errorResponse('UNAUTHORIZED', 'Unauthorized', 401);
      }

      let query = supabase
        .from('bets')
        .select(`
          *,
          creator:users!bets_creator_id_fkey(
            id,
            twitter_handle,
            display_name,
            reputation_score
          ),
          acceptor:users!bets_acceptor_id_fkey(
            id,
            twitter_handle,
            display_name,
            reputation_score
          )
        `, { count: 'exact' })
        .or(`creator_id.eq.${user.id},acceptor_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (status) {
        query = query.eq('status', status);
      }

      const offset = (page - 1) * limit;
      query = query.range(offset, offset + limit - 1);

      const { data: bets, error: betsError, count } = await query;

      if (betsError) {
        console.error('Error fetching user bets:', betsError);
        return errorResponse('FETCH_FAILED', 'Failed to fetch bets', 500);
      }

      return successResponse(
        {
          data: bets || [],
          page,
          limit,
          count: count || 0,
          total_pages: Math.ceil((count || 0) / limit),
        },
        200
      );
    }

    // Get bets for specific user
    if (userId) {
      if (!isValidUUID(userId)) {
        return errorResponse('INVALID_USER_ID', 'Invalid user ID', 400);
      }

      let query = supabase
        .from('bets')
        .select(`
          *,
          creator:users!bets_creator_id_fkey(
            id,
            twitter_handle,
            display_name,
            reputation_score
          ),
          acceptor:users!bets_acceptor_id_fkey(
            id,
            twitter_handle,
            display_name,
            reputation_score
          )
        `, { count: 'exact' })
        .or(`creator_id.eq.${userId},acceptor_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (status) {
        query = query.eq('status', status);
      }

      const offset = (page - 1) * limit;
      query = query.range(offset, offset + limit - 1);

      const { data: bets, error: betsError, count } = await query;

      if (betsError) {
        console.error('Error fetching user bets:', betsError);
        return errorResponse('FETCH_FAILED', 'Failed to fetch bets', 500);
      }

      return successResponse(
        {
          data: bets || [],
          page,
          limit,
          count: count || 0,
          total_pages: Math.ceil((count || 0) / limit),
        },
        200
      );
    }

    // Get bet feed (public bets)
    let query = supabase
      .from('bets')
      .select(`
        *,
        creator:users!bets_creator_id_fkey(
          id,
          twitter_handle,
          display_name,
          reputation_score,
          is_umpire
        ),
        acceptor:users!bets_acceptor_id_fkey(
          id,
          twitter_handle,
          display_name,
          reputation_score
        )
      `, { count: 'exact' })
      .in('status', ['proposed', 'active', 'resolved'])
      .order('created_at', { ascending: false });

    // Apply filters
    if (status) {
      query = query.eq('status', status);
    }

    if (category) {
      query = query.eq('category', category);
    }

    // Apply pagination
    const offset = (page - 1) * limit;
    query = query.range(offset, offset + limit - 1);

    const { data: bets, error: betsError, count } = await query;

    if (betsError) {
      console.error('Error fetching bets:', betsError);
      return errorResponse('FETCH_FAILED', 'Failed to fetch bets', 500);
    }

    return successResponse(
      {
        data: bets || [],
        page,
        limit,
        count: count || 0,
        total_pages: Math.ceil((count || 0) / limit),
      },
      200
    );
  } catch (error) {
    console.error('Unexpected error:', error);
    return errorResponse('INTERNAL_ERROR', 'Internal server error', 500);
  }
});
