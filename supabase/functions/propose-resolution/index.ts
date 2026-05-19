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
    const { bet_id, winner_id, resolution_notes } = await req.json();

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

    // Verify winner_id is valid (either creator or acceptor)
    if (winner_id !== bet.creator_id && winner_id !== bet.acceptor_id) {
      return errorResponse('Invalid winner_id', 400);
    }

    // Store resolution proposal in bet_evidence table
    const { error: evidenceError } = await supabase
      .from('bet_evidence')
      .insert({
        bet_id,
        submitted_by: user.id,
        evidence_type: 'argument',
        content: `Resolution proposal: Winner is ${winner_id === bet.creator_id ? 'Creator' : 'Acceptor'}. ${resolution_notes || ''}`,
      });

    if (evidenceError) {
      console.error('Error storing resolution proposal:', evidenceError);
      return errorResponse('Failed to store resolution proposal');
    }

    // Create notification for the other party
    const other_party_id = user.id === bet.creator_id ? bet.acceptor_id : bet.creator_id;
    
    await supabase
      .from('notifications')
      .insert({
        user_id: other_party_id,
        bet_id,
        notification_type: 'decision_required',
        title: 'Resolution Proposed',
        message: `A resolution has been proposed for bet: ${bet.title}`,
      });

    return successResponse({
      message: 'Resolution proposal submitted successfully',
      bet_id,
      winner_id,
    });

  } catch (error) {
    console.error('Error in propose-resolution:', error);
    return errorResponse('Internal server error', 500);
  }
});
