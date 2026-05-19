/**
 * Accept Bet Edge Function
 * 
 * Handles bet acceptance with validation and fund escrow.
 * Requirements: 4.1-4.6 (Bet acceptance workflow)
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';
import { parseRequestBody, isValidUUID } from '../_shared/validation.ts';

interface AcceptBetRequest {
  bet_id: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return errorResponse('UNAUTHORIZED', 'Missing authorization header', 401);
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: { Authorization: authHeader },
      },
    });

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return errorResponse('UNAUTHORIZED', 'Unauthorized', 401);
    }

    // Parse request body
    const body = await parseRequestBody<AcceptBetRequest>(req);
    if (!body || !body.bet_id) {
      return errorResponse('VALIDATION_ERROR', 'Bet ID is required', 400);
    }

    if (!isValidUUID(body.bet_id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid bet ID', 400);
    }

    // Get user's database record
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('id, wallet_balance, account_status')
      .eq('id', user.id)
      .single();

    if (userError || !userData) {
      return errorResponse('NOT_FOUND', 'User not found', 404);
    }

    // Check account status
    if (userData.account_status !== 'active') {
      return errorResponse('FORBIDDEN', 'Account is not active', 403);
    }

    // Get bet details
    const { data: bet, error: betError } = await supabase
      .from('bets')
      .select('*')
      .eq('id', body.bet_id)
      .single();

    if (betError || !bet) {
      return errorResponse('NOT_FOUND', 'Bet not found', 404);
    }

    // Validate bet can be accepted
    if (bet.status !== 'proposed') {
      return errorResponse(
        'VALIDATION_ERROR',
        `Cannot accept bet with status: ${bet.status}`,
        400
      );
    }

    // Check if bet has expired
    const now = new Date();
    const expiresAt = new Date(bet.expires_at);
    if (expiresAt < now) {
      // Update bet status to expired
      await supabase
        .from('bets')
        .update({ status: 'expired' })
        .eq('id', bet.id);

      return errorResponse('VALIDATION_ERROR', 'This bet has expired', 400);
    }

    // Check if user is trying to accept their own bet
    if (bet.creator_id === userData.id) {
      return errorResponse('VALIDATION_ERROR', 'Cannot accept your own bet', 400);
    }

    // Check if bet already has an acceptor
    if (bet.acceptor_id) {
      return errorResponse('VALIDATION_ERROR', 'Bet has already been accepted', 400);
    }

    // Check if user has sufficient balance
    if (userData.wallet_balance < bet.stake_amount) {
      return errorResponse(
        'INSUFFICIENT_FUNDS',
        `Insufficient balance. Required: ${bet.stake_amount} NGN, Available: ${userData.wallet_balance} NGN`,
        400
      );
    }

    // Use service role client for database operations
    const supabaseAdmin = createClient(
      supabaseUrl,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Start transaction-like operations
    // 1. Escrow funds from both users
    try {
      // Escrow creator's funds
      const { data: creatorEscrowId, error: creatorEscrowError } = await supabaseAdmin
        .rpc('escrow_bet_funds', {
          p_bet_id: bet.id,
          p_user_id: bet.creator_id,
          p_amount: bet.stake_amount,
        });

      if (creatorEscrowError) {
        console.error('Error escrowing creator funds:', creatorEscrowError);
        throw new Error('Failed to escrow creator funds');
      }

      // Escrow acceptor's funds
      const { data: acceptorEscrowId, error: acceptorEscrowError } = await supabaseAdmin
        .rpc('escrow_bet_funds', {
          p_bet_id: bet.id,
          p_user_id: userData.id,
          p_amount: bet.stake_amount,
        });

      if (acceptorEscrowError) {
        console.error('Error escrowing acceptor funds:', acceptorEscrowError);
        // Refund creator's escrowed funds
        await supabaseAdmin.rpc('refund_bet_funds', { p_bet_id: bet.id });
        throw new Error('Failed to escrow acceptor funds');
      }

      // 2. Update bet with acceptor and change status to accepted
      const { data: updatedBet, error: updateError } = await supabaseAdmin
        .from('bets')
        .update({
          acceptor_id: userData.id,
          status: 'accepted',
          accepted_at: new Date().toISOString(),
        })
        .eq('id', bet.id)
        .select()
        .single();

      if (updateError) {
        console.error('Error updating bet:', updateError);
        // Refund both users' escrowed funds
        await supabaseAdmin.rpc('refund_bet_funds', { p_bet_id: bet.id });
        throw new Error('Failed to update bet');
      }

      // 3. Create notifications for both users
      await supabaseAdmin.from('notifications').insert([
        {
          user_id: bet.creator_id,
          bet_id: bet.id,
          notification_type: 'bet_accepted',
          title: 'Bet Accepted',
          message: `Your bet "${bet.title}" has been accepted!`,
        },
        {
          user_id: userData.id,
          bet_id: bet.id,
          notification_type: 'bet_accepted',
          title: 'Bet Accepted',
          message: `You have accepted the bet "${bet.title}". Funds have been escrowed.`,
        },
      ]);

      return successResponse(
        {
          bet: updatedBet,
          message: 'Bet accepted successfully. Funds have been escrowed.',
          escrow_transactions: {
            creator: creatorEscrowId,
            acceptor: acceptorEscrowId,
          },
        },
        200
      );
    } catch (error) {
      console.error('Error in bet acceptance:', error);
      return errorResponse(
        'INTERNAL_ERROR',
        error instanceof Error ? error.message : 'Failed to accept bet',
        500
      );
    }
  } catch (error) {
    console.error('Unexpected error:', error);
    return errorResponse('INTERNAL_ERROR', 'Internal server error', 500);
  }
});
