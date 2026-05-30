/**
 * Decline Invitation Edge Function
 * 
 * Handles bet invitation decline with bet cancellation.
 * Subtasks: 4.9-4.12 (Invitation decline workflow)
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';
import { parseRequestBody, isValidUUID } from '../_shared/validation.ts';

interface DeclineInvitationRequest {
  invitation_id: string;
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

    // Parse request body (Subtask 4.9)
    const body = await parseRequestBody<DeclineInvitationRequest>(req);
    if (!body || !body.invitation_id) {
      return errorResponse('VALIDATION_ERROR', 'Invitation ID is required', 400);
    }

    if (!isValidUUID(body.invitation_id)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid invitation ID', 400);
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

    // Validate invitation (exists, pending, not expired, correct user)
    const { data: invitation, error: invitationError } = await supabaseAdmin
      .from('bet_invitations')
      .select('*, bets(*)')
      .eq('id', body.invitation_id)
      .single();

    if (invitationError || !invitation) {
      return errorResponse('NOT_FOUND', 'Invitation not found', 404);
    }

    // Check if user is the invited user
    if (invitation.invited_user_id !== user.id) {
      return errorResponse('FORBIDDEN', 'Not authorized to decline this invitation', 403);
    }

    // Check if invitation is pending
    if (invitation.status !== 'pending') {
      return errorResponse(
        'VALIDATION_ERROR',
        `Cannot decline invitation with status: ${invitation.status}`,
        400
      );
    }

    // Check if invitation has expired
    const now = new Date();
    const expiresAt = new Date(invitation.expires_at);
    if (expiresAt < now) {
      // Update invitation status to expired
      await supabaseAdmin
        .from('bet_invitations')
        .update({ status: 'expired', responded_at: now.toISOString() })
        .eq('id', invitation.id);

      return errorResponse('VALIDATION_ERROR', 'This invitation has expired', 400);
    }

    // Get bet details
    const bet = invitation.bets;
    if (!bet) {
      return errorResponse('VALIDATION_ERROR', 'Bet not found', 404);
    }

    try {
      // Subtask 4.10: Update bet status to "cancelled" on decline
      const { data: updatedBet, error: updateBetError } = await supabaseAdmin
        .from('bets')
        .update({
          status: 'cancelled',
          updated_at: now.toISOString(),
        })
        .eq('id', bet.id)
        .select()
        .single();

      if (updateBetError) {
        console.error('Error updating bet:', updateBetError);
        throw new Error('Failed to update bet status');
      }

      // Subtask 4.11: Update invitation status to "declined"
      await supabaseAdmin
        .from('bet_invitations')
        .update({
          status: 'declined',
          responded_at: now.toISOString(),
        })
        .eq('id', invitation.id);

      // Subtask 4.12: Send notification to bet creator
      await supabaseAdmin.from('notifications').insert({
        user_id: bet.creator_id,
        bet_id: bet.id,
        notification_type: 'invitation_declined',
        title: 'Bet Invitation Declined',
        message: `Your bet invitation for "${bet.title}" has been declined.`,
        metadata: {
          invitation_id: invitation.id,
          declined_by: user.id,
        },
      });

      // Send notification to user who declined
      await supabaseAdmin.from('notifications').insert({
        user_id: user.id,
        bet_id: bet.id,
        notification_type: 'bet_cancelled',
        title: 'Bet Invitation Declined',
        message: `You have declined the bet invitation for "${bet.title}".`,
        metadata: {
          invitation_id: invitation.id,
        },
      });

      return successResponse(
        {
          bet: updatedBet,
          message: 'Bet invitation declined successfully',
        },
        200
      );
    } catch (error) {
      console.error('Error in decline invitation:', error);
      return errorResponse(
        'INTERNAL_ERROR',
        error instanceof Error ? error.message : 'Failed to decline invitation',
        500
      );
    }
  } catch (error) {
    console.error('Unexpected error:', error);
    return errorResponse('INTERNAL_ERROR', 'Internal server error', 500);
  }
});
