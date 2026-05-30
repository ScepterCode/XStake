// Edge Function: Process Invitation Expiration
// Description: Automatically expires pending invitations after 7 days
// Schedule: Runs every hour via pg_cron
// Task: 5.1-5.7

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { corsHeaders } from '../_shared/cors.ts';
import { createErrorResponse, createSuccessResponse } from '../_shared/response.ts';

interface ExpirationResult {
  expired_count: number;
  cancelled_bets: number;
  notifications_sent: number;
  errors: string[];
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Initialize Supabase client with service role key
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    console.log('[Expiration Job] Starting invitation expiration process...');

    const result: ExpirationResult = {
      expired_count: 0,
      cancelled_bets: 0,
      notifications_sent: 0,
      errors: [],
    };

    // ========================================================================
    // STEP 1: Query for expired pending invitations
    // ========================================================================
    
    const { data: expiredInvitations, error: queryError } = await supabase
      .from('bet_invitations')
      .select(`
        id,
        bet_id,
        inviter_id,
        invited_user_id,
        expires_at,
        bets!inner (
          id,
          title,
          creator_id
        )
      `)
      .eq('status', 'pending')
      .lt('expires_at', new Date().toISOString())
      .limit(100); // Process in batches of 100

    if (queryError) {
      console.error('[Expiration Job] Query error:', queryError);
      throw new Error(`Failed to query expired invitations: ${queryError.message}`);
    }

    if (!expiredInvitations || expiredInvitations.length === 0) {
      console.log('[Expiration Job] No expired invitations found');
      return createSuccessResponse({
        message: 'No expired invitations to process',
        result,
      }, { headers: corsHeaders });
    }

    console.log(`[Expiration Job] Found ${expiredInvitations.length} expired invitations`);

    // ========================================================================
    // STEP 2: Process each expired invitation
    // ========================================================================

    for (const invitation of expiredInvitations) {
      try {
        console.log(`[Expiration Job] Processing invitation ${invitation.id} for bet ${invitation.bet_id}`);

        // Start a transaction-like operation
        // Update invitation status to 'expired'
        const { error: updateInvitationError } = await supabase
          .from('bet_invitations')
          .update({
            status: 'expired',
            updated_at: new Date().toISOString(),
          })
          .eq('id', invitation.id)
          .eq('status', 'pending'); // Double-check status hasn't changed

        if (updateInvitationError) {
          console.error(`[Expiration Job] Failed to update invitation ${invitation.id}:`, updateInvitationError);
          result.errors.push(`Invitation ${invitation.id}: ${updateInvitationError.message}`);
          continue;
        }

        result.expired_count++;

        // Update associated bet status to 'cancelled'
        const { error: updateBetError } = await supabase
          .from('bets')
          .update({
            status: 'cancelled',
            updated_at: new Date().toISOString(),
          })
          .eq('id', invitation.bet_id)
          .eq('status', 'pending'); // Only cancel if still pending

        if (updateBetError) {
          console.error(`[Expiration Job] Failed to update bet ${invitation.bet_id}:`, updateBetError);
          result.errors.push(`Bet ${invitation.bet_id}: ${updateBetError.message}`);
          // Continue anyway - invitation is already marked expired
        } else {
          result.cancelled_bets++;
        }

        // Send expiration notification to bet creator
        const { error: notificationError } = await supabase
          .from('notifications')
          .insert({
            user_id: invitation.inviter_id,
            type: 'invitation_expired',
            title: 'Bet Invitation Expired',
            message: `Your bet invitation for "${invitation.bets.title}" has expired and the bet has been cancelled.`,
            data: {
              bet_id: invitation.bet_id,
              invitation_id: invitation.id,
              invited_user_id: invitation.invited_user_id,
              expired_at: invitation.expires_at,
            },
            read: false,
            created_at: new Date().toISOString(),
          });

        if (notificationError) {
          console.error(`[Expiration Job] Failed to send notification for invitation ${invitation.id}:`, notificationError);
          result.errors.push(`Notification for invitation ${invitation.id}: ${notificationError.message}`);
          // Continue anyway - expiration is complete
        } else {
          result.notifications_sent++;
        }

        console.log(`[Expiration Job] Successfully processed invitation ${invitation.id}`);

      } catch (invitationError) {
        console.error(`[Expiration Job] Error processing invitation ${invitation.id}:`, invitationError);
        result.errors.push(`Invitation ${invitation.id}: ${invitationError instanceof Error ? invitationError.message : 'Unknown error'}`);
      }
    }

    // ========================================================================
    // STEP 3: Log summary and return results
    // ========================================================================

    console.log('[Expiration Job] Process complete:', {
      total_found: expiredInvitations.length,
      expired_count: result.expired_count,
      cancelled_bets: result.cancelled_bets,
      notifications_sent: result.notifications_sent,
      error_count: result.errors.length,
    });

    // Return success even if some operations failed
    // The cron job will retry on the next run
    return createSuccessResponse({
      message: `Processed ${result.expired_count} expired invitations`,
      result,
      timestamp: new Date().toISOString(),
    }, { headers: corsHeaders });

  } catch (error) {
    console.error('[Expiration Job] Fatal error:', error);
    
    return createErrorResponse(
      error instanceof Error ? error.message : 'Failed to process invitation expiration',
      500,
      { headers: corsHeaders }
    );
  }
});
