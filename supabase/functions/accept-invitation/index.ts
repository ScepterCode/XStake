/**
 * Accept Invitation Edge Function
 * 
 * Handles bet invitation acceptance with payment integration.
 * Subtasks: 4.1-4.8 (Invitation acceptance workflow)
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';
import { parseRequestBody, isValidUUID } from '../_shared/validation.ts';

interface AcceptInvitationRequest {
  invitation_id: string;
  payment_provider?: 'paystack' | 'flutterwave' | 'opay';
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

    // Parse request body (Subtask 4.1)
    const body = await parseRequestBody<AcceptInvitationRequest>(req);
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

    // Subtask 4.2: Validate invitation (exists, pending, not expired, correct user)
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
      return errorResponse('FORBIDDEN', 'Not authorized to accept this invitation', 403);
    }

    // Check if invitation is pending
    if (invitation.status !== 'pending') {
      return errorResponse(
        'VALIDATION_ERROR',
        `Cannot accept invitation with status: ${invitation.status}`,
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
    if (!bet || bet.status !== 'pending') {
      return errorResponse('VALIDATION_ERROR', 'Bet is no longer available', 400);
    }

    // Get user's database record
    const { data: userData, error: userError } = await supabaseAdmin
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

    // Subtask 4.3: Check user wallet balance
    const hasWalletFunds = userData.wallet_balance >= bet.stake_amount;

    // Subtask 4.4 & 4.5: Process wallet payment or initialize external payment
    if (hasWalletFunds) {
      // Subtask 4.4: Process wallet payment if sufficient balance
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

        // Subtask 4.6: Update bet status to "active" after payment confirmation
        const { data: updatedBet, error: updateError } = await supabaseAdmin
          .from('bets')
          .update({
            acceptor_id: userData.id,
            status: 'active',
            accepted_at: now.toISOString(),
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

        // Subtask 4.7: Update invitation status to "accepted"
        await supabaseAdmin
          .from('bet_invitations')
          .update({
            status: 'accepted',
            responded_at: now.toISOString(),
          })
          .eq('id', invitation.id);

        // Subtask 4.8: Send notification to bet creator
        await supabaseAdmin.from('notifications').insert({
          user_id: bet.creator_id,
          bet_id: bet.id,
          notification_type: 'invitation_accepted',
          title: 'Bet Invitation Accepted',
          message: `Your bet invitation for "${bet.title}" has been accepted!`,
          metadata: {
            invitation_id: invitation.id,
            acceptor_id: userData.id,
          },
        });

        // Send notification to acceptor
        await supabaseAdmin.from('notifications').insert({
          user_id: userData.id,
          bet_id: bet.id,
          notification_type: 'bet_accepted',
          title: 'Bet Accepted',
          message: `You have accepted the bet "${bet.title}". Funds have been escrowed.`,
          metadata: {
            invitation_id: invitation.id,
          },
        });

        return successResponse(
          {
            bet: updatedBet,
            message: 'Bet invitation accepted successfully. Funds have been escrowed from your wallet.',
            payment_method: 'wallet',
            escrow_transactions: {
              creator: creatorEscrowId,
              acceptor: acceptorEscrowId,
            },
          },
          200
        );
      } catch (error) {
        console.error('Error in wallet payment:', error);
        return errorResponse(
          'INTERNAL_ERROR',
          error instanceof Error ? error.message : 'Failed to process wallet payment',
          500
        );
      }
    } else {
      // Subtask 4.5: Initialize external payment if insufficient balance
      const provider = body.payment_provider || 'paystack';
      
      // Generate unique reference
      const reference = `INV_${invitation.id.substring(0, 8)}_${Date.now()}`;

      // Create transaction record
      const { data: transaction, error: transactionError } = await supabaseAdmin
        .from('transactions')
        .insert({
          user_id: user.id,
          bet_id: bet.id,
          transaction_type: 'deposit',
          amount: bet.stake_amount,
          fee_amount: 0,
          payment_provider: provider,
          provider_transaction_id: reference,
          status: 'pending',
        })
        .select()
        .single();

      if (transactionError) {
        console.error('Error creating transaction:', transactionError);
        return errorResponse('INTERNAL_ERROR', 'Failed to create transaction', 500);
      }

      // Initialize payment with selected provider
      const paymentUrl = await initializeProviderPayment(provider, {
        amount: bet.stake_amount,
        email: user.email || `user_${user.id}@xstake.ng`,
        userId: user.id,
        reference,
        returnUrl: `${Deno.env.get('APP_URL')}/bets/${bet.id}?payment=success&invitation=${invitation.id}`,
        metadata: {
          invitation_id: invitation.id,
          bet_id: bet.id,
        },
      });

      if (!paymentUrl) {
        return errorResponse('INTERNAL_ERROR', 'Failed to initialize payment', 500);
      }

      // Update invitation with pending payment
      await supabaseAdmin
        .from('bet_invitations')
        .update({
          status: 'accepted',
          responded_at: now.toISOString(),
        })
        .eq('id', invitation.id);

      return successResponse(
        {
          requires_payment: true,
          payment_url: paymentUrl,
          payment_reference: reference,
          transaction_id: transaction.id,
          provider,
          amount: bet.stake_amount,
          message: 'Please complete payment to activate the bet',
        },
        200
      );
    }
  } catch (error) {
    console.error('Unexpected error:', error);
    return errorResponse('INTERNAL_ERROR', 'Internal server error', 500);
  }
});

/**
 * Initialize payment with specific provider
 */
async function initializeProviderPayment(
  provider: string,
  request: {
    amount: number;
    email: string;
    userId: string;
    reference: string;
    returnUrl: string;
    metadata?: Record<string, any>;
  }
): Promise<string | null> {
  try {
    switch (provider) {
      case 'paystack':
        return await initializePaystack(request);
      case 'flutterwave':
        return await initializeFlutterwave(request);
      case 'opay':
        return await initializeOpay(request);
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  } catch (error) {
    console.error(`Error initializing ${provider} payment:`, error);
    return null;
  }
}

/**
 * Initialize Paystack payment
 */
async function initializePaystack(request: any): Promise<string> {
  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('PAYSTACK_SECRET_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: request.email,
      amount: Math.round(request.amount * 100),
      reference: request.reference,
      callback_url: request.returnUrl,
      metadata: { userId: request.userId, ...request.metadata },
    }),
  });

  const data = await response.json();
  if (!data.status) {
    throw new Error(data.message || 'Paystack initialization failed');
  }

  return data.data.authorization_url;
}

/**
 * Initialize Flutterwave payment
 */
async function initializeFlutterwave(request: any): Promise<string> {
  const response = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('FLUTTERWAVE_SECRET_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: request.reference,
      amount: request.amount,
      currency: 'NGN',
      redirect_url: request.returnUrl,
      customer: { email: request.email },
      customizations: {
        title: 'XStake Bet Invitation',
        description: 'Accept bet invitation',
      },
      meta: { userId: request.userId, ...request.metadata },
    }),
  });

  const data = await response.json();
  if (data.status !== 'success') {
    throw new Error(data.message || 'Flutterwave initialization failed');
  }

  return data.data.link;
}

/**
 * Initialize Opay payment
 */
async function initializeOpay(request: any): Promise<string> {
  const requestData = {
    reference: request.reference,
    mchShortName: 'XStake',
    productName: 'Bet Invitation',
    productDesc: 'Accept bet invitation',
    amount: {
      total: Math.round(request.amount * 100),
      currency: 'NGN',
    },
    callbackUrl: request.returnUrl,
    returnUrl: request.returnUrl,
  };

  const response = await fetch('https://api.opayweb.com/api/v3/cashier/initialize', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPAY_PUBLIC_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestData),
  });

  const data = await response.json();
  if (data.code !== '00000') {
    throw new Error(data.message || 'Opay initialization failed');
  }

  return data.data.cashierUrl;
}
