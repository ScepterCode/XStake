import { createClient } from '../_shared/supabase.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(req);

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return errorResponse('Unauthorized', 401);
    }

    // Parse request body
    const { bet_id, winner_id } = await req.json();

    if (!bet_id || !winner_id) {
      return errorResponse('Missing required fields: bet_id, winner_id');
    }

    // Get bet details
    const { data: bet, error: betError } = await supabase
      .from('bets')
      .select('*')
      .eq('id', bet_id)
      .single();

    if (betError || !bet) {
      return errorResponse('Bet not found', 404);
    }

    // Verify user is part of the bet
    if (bet.creator_id !== user.id && bet.acceptor_id !== user.id) {
      return errorResponse('You are not authorized to resolve this bet', 403);
    }

    // Verify bet is in active status
    if (bet.status !== 'active' && bet.status !== 'accepted') {
      return errorResponse('Bet is not in active status', 400);
    }

    // Update bet status to resolved
    const { error: updateError } = await supabase
      .from('bets')
      .update({
        status: 'resolved',
        winner_id,
        resolution_method: 'mutual',
        resolved_at: new Date().toISOString(),
      })
      .eq('id', bet_id);

    if (updateError) {
      console.error('Error updating bet:', updateError);
      return errorResponse('Failed to resolve bet');
    }

    // Calculate platform and umpire fees
    const platform_fee = bet.stake_amount * 2 * 0.03; // 3% of total pot
    const total_pot = bet.stake_amount * 2;
    const winner_amount = total_pot - platform_fee;

    // Release funds to winner
    const { error: releaseError } = await supabase.rpc('release_bet_funds', {
      p_bet_id: bet_id,
      p_winner_id: winner_id,
      p_winner_amount: winner_amount,
      p_platform_fee: platform_fee,
    });

    if (releaseError) {
      console.error('Error releasing funds:', releaseError);
      // Rollback bet status
      await supabase
        .from('bets')
        .update({ status: 'active' })
        .eq('id', bet_id);
      return errorResponse('Failed to release funds');
    }

    // Create notifications for both parties
    await supabase
      .from('notifications')
      .insert([
        {
          user_id: bet.creator_id,
          bet_id,
          notification_type: 'funds_received',
          title: 'Bet Resolved',
          message: `Bet "${bet.title}" has been resolved. ${winner_id === bet.creator_id ? 'You won!' : 'You lost.'}`,
        },
        {
          user_id: bet.acceptor_id,
          bet_id,
          notification_type: 'funds_received',
          title: 'Bet Resolved',
          message: `Bet "${bet.title}" has been resolved. ${winner_id === bet.acceptor_id ? 'You won!' : 'You lost.'}`,
        },
      ]);

    return successResponse({
      message: 'Bet resolved successfully',
      bet_id,
      winner_id,
      winner_amount,
    });

  } catch (error) {
    console.error('Error in accept-resolution:', error);
    return errorResponse('Internal server error', 500);
  }
});
