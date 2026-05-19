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
    const { case_id, winner_id, justification, confidence } = await req.json();

    if (!case_id || !winner_id || !justification) {
      return errorResponse('Missing required fields: case_id, winner_id, justification');
    }

    if (!confidence || confidence < 50 || confidence > 100) {
      return errorResponse('Confidence must be between 50 and 100');
    }

    if (justification.length < 50) {
      return errorResponse('Justification must be at least 50 characters');
    }

    // Get umpire case
    const { data: umpireCase, error: caseError } = await supabase
      .from('bet_umpires')
      .select('*, bets(*)')
      .eq('id', case_id)
      .single();

    if (caseError || !umpireCase) {
      return errorResponse('Umpire case not found', 404);
    }

    // Verify user is the assigned umpire
    if (umpireCase.umpire_id !== user.id) {
      return errorResponse('You are not authorized to decide this case', 403);
    }

    // Verify case is not already decided
    if (umpireCase.status === 'decided') {
      return errorResponse('This case has already been decided', 400);
    }

    const bet = umpireCase.bets;

    // Verify winner_id is valid
    if (winner_id !== bet.creator_id && winner_id !== bet.acceptor_id) {
      return errorResponse('Invalid winner_id', 400);
    }

    // Update umpire case with decision
    const { error: updateCaseError } = await supabase
      .from('bet_umpires')
      .update({
        status: 'decided',
        decision: justification,
        decision_confidence: confidence,
        submitted_at: new Date().toISOString(),
      })
      .eq('id', case_id);

    if (updateCaseError) {
      console.error('Error updating umpire case:', updateCaseError);
      return errorResponse('Failed to submit decision');
    }

    // Update bet status to resolved
    const { error: updateBetError } = await supabase
      .from('bets')
      .update({
        status: 'resolved',
        winner_id,
        resolution_method: 'umpire',
        resolved_at: new Date().toISOString(),
      })
      .eq('id', bet.id);

    if (updateBetError) {
      console.error('Error updating bet:', updateBetError);
      return errorResponse('Failed to resolve bet');
    }

    // Calculate fees
    const total_pot = bet.stake_amount * 2;
    const platform_fee = total_pot * 0.03; // 3%
    const umpire_fee = total_pot * 0.01; // 1%
    const winner_amount = total_pot - platform_fee - umpire_fee;

    // Release funds to winner and umpire
    const { error: releaseError } = await supabase.rpc('release_bet_funds_with_umpire', {
      p_bet_id: bet.id,
      p_winner_id: winner_id,
      p_umpire_id: user.id,
      p_winner_amount: winner_amount,
      p_platform_fee: platform_fee,
      p_umpire_fee: umpire_fee,
    });

    if (releaseError) {
      console.error('Error releasing funds:', releaseError);
      // Note: In production, implement proper rollback mechanism
      return errorResponse('Failed to release funds');
    }

    // Create notifications
    await supabase
      .from('notifications')
      .insert([
        {
          user_id: bet.creator_id,
          bet_id: bet.id,
          notification_type: 'funds_received',
          title: 'Umpire Decision Made',
          message: `Umpire has decided on bet "${bet.title}". ${winner_id === bet.creator_id ? 'You won!' : 'You lost.'}`,
        },
        {
          user_id: bet.acceptor_id,
          bet_id: bet.id,
          notification_type: 'funds_received',
          title: 'Umpire Decision Made',
          message: `Umpire has decided on bet "${bet.title}". ${winner_id === bet.acceptor_id ? 'You won!' : 'You lost.'}`,
        },
      ]);

    // Update umpire reputation based on confidence
    // Higher confidence decisions contribute more to reputation
    const reputation_change = confidence >= 90 ? 2 : confidence >= 75 ? 1 : 0.5;
    
    await supabase
      .from('reputation_events')
      .insert({
        user_id: user.id,
        bet_id: bet.id,
        event_type: 'umpire_decision',
        reputation_change,
        description: `Umpire decision with ${confidence}% confidence`,
      });

    return successResponse({
      message: 'Decision submitted successfully',
      case_id,
      bet_id: bet.id,
      winner_id,
      winner_amount,
      umpire_fee,
    });

  } catch (error) {
    console.error('Error in submit-umpire-decision:', error);
    return errorResponse('Internal server error', 500);
  }
});
