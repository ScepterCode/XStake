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
    const { bet_id, reason, evidence_urls } = await req.json();

    if (!bet_id || !reason) {
      return errorResponse('Missing required fields: bet_id, reason');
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
      return errorResponse('You are not authorized to escalate this bet', 403);
    }

    // Verify bet is in active status
    if (bet.status !== 'active' && bet.status !== 'accepted') {
      return errorResponse('Bet is not in active status', 400);
    }

    // Find available umpires (users with is_umpire = true and high reputation)
    const { data: umpires, error: umpiresError } = await supabase
      .from('users')
      .select('id, reputation_score')
      .eq('is_umpire', true)
      .eq('umpire_verified', true)
      .gte('reputation_score', 80)
      .order('reputation_score', { ascending: false })
      .limit(3);

    if (umpiresError || !umpires || umpires.length === 0) {
      return errorResponse('No available umpires found', 404);
    }

    // Select the umpire with highest reputation
    const selected_umpire = umpires[0];

    // Create umpire case
    const { data: umpireCase, error: caseError } = await supabase
      .from('bet_umpires')
      .insert({
        bet_id,
        umpire_id: selected_umpire.id,
        proposed_by: user.id === bet.creator_id ? 'creator' : 'acceptor',
        status: 'accepted', // Auto-accept for escalation
        accepted_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (caseError) {
      console.error('Error creating umpire case:', caseError);
      return errorResponse('Failed to create umpire case');
    }

    // Store escalation reason as evidence
    await supabase
      .from('bet_evidence')
      .insert({
        bet_id,
        submitted_by: user.id,
        evidence_type: 'argument',
        content: `Escalation reason: ${reason}`,
      });

    // Store evidence URLs if provided
    if (evidence_urls && evidence_urls.length > 0) {
      const evidenceRecords = evidence_urls.map((url: string) => ({
        bet_id,
        submitted_by: user.id,
        evidence_type: 'link',
        content: url,
      }));

      await supabase
        .from('bet_evidence')
        .insert(evidenceRecords);
    }

    // Update bet resolution method
    await supabase
      .from('bets')
      .update({ resolution_method: 'umpire' })
      .eq('id', bet_id);

    // Create notifications
    await supabase
      .from('notifications')
      .insert([
        {
          user_id: selected_umpire.id,
          bet_id,
          notification_type: 'umpire_request',
          title: 'New Umpire Case',
          message: `You have been assigned to resolve bet: ${bet.title}`,
        },
        {
          user_id: bet.creator_id,
          bet_id,
          notification_type: 'umpire_request',
          title: 'Bet Escalated to Umpire',
          message: `Bet "${bet.title}" has been escalated to an umpire for resolution.`,
        },
        {
          user_id: bet.acceptor_id,
          bet_id,
          notification_type: 'umpire_request',
          title: 'Bet Escalated to Umpire',
          message: `Bet "${bet.title}" has been escalated to an umpire for resolution.`,
        },
      ]);

    return successResponse({
      message: 'Bet escalated to umpire successfully',
      bet_id,
      umpire_case_id: umpireCase.id,
      umpire_id: selected_umpire.id,
    });

  } catch (error) {
    console.error('Error in escalate-to-umpire:', error);
    return errorResponse('Internal server error', 500);
  }
});
