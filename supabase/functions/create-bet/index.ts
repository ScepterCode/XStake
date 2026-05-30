/**
 * Create Bet Edge Function
 * 
 * Handles bet creation with validation and expiration logic.
 * Requirements: 4.1-4.6 (Bet creation workflow)
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';
import { parseRequestBody } from '../_shared/validation.ts';

interface CreateBetRequest {
  title: string;
  description: string;
  stake_amount: number;
  category: 'sports' | 'politics' | 'crypto' | 'entertainment' | 'other';
  deadline: string;
  proposed_umpires?: string[];
  invited_username?: string; // Optional username for bet invitation (Subtask 3.1)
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
      return errorResponse('UNAUTHORIZED', 'Invalid or expired token', 401);
    }

    // Parse request body
    const body = await parseRequestBody<CreateBetRequest>(req);
    if (!body) {
      return errorResponse('VALIDATION_ERROR', 'Invalid request body', 400);
    }

    // Validate required fields
    if (!body.title || body.title.trim().length < 5 || body.title.trim().length > 200) {
      return errorResponse('VALIDATION_ERROR', 'Title must be between 5 and 200 characters', 400);
    }

    if (!body.description || body.description.trim().length < 10 || body.description.trim().length > 2000) {
      return errorResponse('VALIDATION_ERROR', 'Description must be between 10 and 2000 characters', 400);
    }

    if (!body.stake_amount || body.stake_amount < 100 || body.stake_amount > 1000000) {
      return errorResponse('VALIDATION_ERROR', 'Stake amount must be between 100 and 1,000,000 NGN', 400);
    }

    if (!body.category || !['sports', 'politics', 'crypto', 'entertainment', 'other'].includes(body.category)) {
      return errorResponse('VALIDATION_ERROR', 'Invalid category', 400);
    }

    // Validate deadline
    const deadline = new Date(body.deadline);
    const now = new Date();
    const maxDeadline = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000); // 90 days

    if (isNaN(deadline.getTime())) {
      return errorResponse('VALIDATION_ERROR', 'Invalid deadline format', 400);
    }

    if (deadline <= now) {
      return errorResponse('VALIDATION_ERROR', 'Deadline must be in the future', 400);
    }

    if (deadline > maxDeadline) {
      return errorResponse('VALIDATION_ERROR', 'Deadline cannot be more than 90 days in the future', 400);
    }

    // Get user profile
    const { data: userProfile, error: userError } = await supabase
      .from('users')
      .select('id, account_status, total_bets_created, username')
      .eq('id', user.id)
      .single();

    if (userError || !userProfile) {
      return errorResponse('NOT_FOUND', 'User profile not found', 404);
    }

    // Check account status
    if (userProfile.account_status !== 'active') {
      return errorResponse('FORBIDDEN', 'Account is not active', 403);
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

    // Subtask 3.2 & 3.3: Validate invited user if username provided
    let invitedUser: { id: string; username: string; account_status: string } | null = null;
    if (body.invited_username) {
      const invitedUsername = body.invited_username.trim().toLowerCase();
      
      // Validate username format
      if (!/^[a-z0-9_]{3,20}$/.test(invitedUsername)) {
        return errorResponse('VALIDATION_ERROR', 'Invalid username format', 400);
      }

      // Subtask 3.2: Look up user by username
      const { data: foundUser, error: userLookupError } = await supabaseAdmin
        .from('users')
        .select('id, username, account_status')
        .eq('username_lowercase', invitedUsername)
        .single();

      if (userLookupError || !foundUser) {
        return errorResponse('NOT_FOUND', `User @${body.invited_username} not found`, 404);
      }

      // Subtask 3.3: Validate invited user
      if (foundUser.id === user.id) {
        return errorResponse('VALIDATION_ERROR', 'Cannot invite yourself to a bet', 400);
      }

      if (foundUser.account_status !== 'active') {
        return errorResponse('VALIDATION_ERROR', 'Invited user account is not active', 400);
      }

      invitedUser = foundUser;

      // Subtask 3.7: Check rate limiting (10 invitations per day)
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const { count: invitationCount, error: countError } = await supabaseAdmin
        .from('bet_invitations')
        .select('id', { count: 'exact', head: true })
        .eq('inviter_id', user.id)
        .gte('created_at', oneDayAgo.toISOString());

      if (countError) {
        console.error('Error checking invitation count:', countError);
      } else if (invitationCount !== null && invitationCount >= 10) {
        return errorResponse(
          'RATE_LIMIT_EXCEEDED',
          'You have reached the maximum of 10 invitations per day. Please try again tomorrow.',
          429
        );
      }
    }

    // Calculate expires_at (7 days from now)
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Subtask 3.4: Create bet with "pending" status when invitation sent, otherwise "proposed"
    const betStatus = invitedUser ? 'pending' : 'proposed';
    
    // Create the bet
    const { data: bet, error: betError } = await supabaseAdmin
      .from('bets')
      .insert({
        creator_id: user.id,
        title: body.title.trim(),
        description: body.description.trim(),
        stake_amount: body.stake_amount,
        category: body.category,
        deadline: deadline.toISOString(),
        status: betStatus,
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    if (betError) {
      console.error('Error creating bet:', betError);
      return errorResponse('INTERNAL_ERROR', 'Failed to create bet', 500);
    }

    // Subtask 3.5 & 3.6: Create bet_invitation record and send notification if user invited
    if (invitedUser) {
      // Create invitation record
      const { data: invitation, error: invitationError } = await supabaseAdmin
        .from('bet_invitations')
        .insert({
          bet_id: bet.id,
          invited_user_id: invitedUser.id,
          inviter_id: user.id,
          status: 'pending',
          expires_at: expiresAt.toISOString(),
        })
        .select()
        .single();

      if (invitationError) {
        console.error('Error creating invitation:', invitationError);
        // Rollback bet creation
        await supabaseAdmin.from('bets').delete().eq('id', bet.id);
        return errorResponse('INTERNAL_ERROR', 'Failed to create bet invitation', 500);
      }

      // Send invitation notification to invited user
      const inviterUsername = userProfile.username || 'A user';
      await supabaseAdmin.from('notifications').insert({
        user_id: invitedUser.id,
        bet_id: bet.id,
        notification_type: 'bet_invitation',
        title: 'Bet Invitation',
        message: `@${inviterUsername} invited you to a bet: "${body.title.trim()}"`,
        metadata: {
          invitation_id: invitation.id,
          inviter_username: inviterUsername,
          stake_amount: bet.stake_amount,
          expires_at: expiresAt.toISOString(),
        },
      });
    }

    // If umpires are proposed, create umpire assignments
    if (body.proposed_umpires && body.proposed_umpires.length > 0) {
      // Verify umpires exist and are verified
      const { data: umpires, error: umpireCheckError } = await supabaseAdmin
        .from('users')
        .select('id')
        .in('id', body.proposed_umpires)
        .eq('is_umpire', true)
        .eq('umpire_verified', true);

      if (!umpireCheckError && umpires && umpires.length > 0) {
        const umpireAssignments = umpires.map((umpire: { id: string }) => ({
          bet_id: bet.id,
          umpire_id: umpire.id,
          proposed_by: 'creator',
          status: 'proposed',
        }));

        await supabaseAdmin.from('bet_umpires').insert(umpireAssignments);
      }
    }

    // Update user's total_bets_created counter
    await supabaseAdmin
      .from('users')
      .update({ total_bets_created: (userProfile.total_bets_created || 0) + 1 })
      .eq('id', user.id);

    // Create notification for the creator
    const betTitle = body.title.trim();
    const notificationMessage = invitedUser
      ? `Your bet "${betTitle}" has been created and invitation sent to @${invitedUser.username}.`
      : `Your bet "${betTitle}" has been created and is now visible to others.`;
    
    await supabaseAdmin.from('notifications').insert({
      user_id: user.id,
      bet_id: bet.id,
      notification_type: 'bet_proposal',
      title: 'Bet Created',
      message: notificationMessage,
    });

    // Subtask 3.9: Return appropriate message based on invitation
    const responseMessage = invitedUser
      ? `Bet created successfully and invitation sent to @${invitedUser.username}`
      : 'Bet created successfully';

    return successResponse(
      {
        bet,
        invitation: invitedUser ? { invited_username: invitedUser.username } : null,
        message: responseMessage,
      },
      201
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return errorResponse('INTERNAL_ERROR', 'Internal server error', 500);
  }
});
