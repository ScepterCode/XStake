/**
 * Verify Payment Edge Function
 * 
 * Handles payment verification after user completes payment
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { validateRequest } from '../_shared/validation.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';

interface VerifyPaymentRequest {
  reference: string;
  provider: 'paystack' | 'flutterwave' | 'opay';
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Validate request method
    if (req.method !== 'POST') {
      return errorResponse('Method not allowed', 405);
    }

    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return errorResponse('Missing authorization header', 401);
    }

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return errorResponse('Unauthorized', 401);
    }

    // Parse and validate request body
    const body: VerifyPaymentRequest = await req.json();
    const validation = validateRequest(body, {
      reference: { type: 'string', required: true },
      provider: { type: 'string', required: true, enum: ['paystack', 'flutterwave', 'opay'] },
    });

    if (!validation.valid) {
      return errorResponse(validation.errors.join(', '), 400);
    }

    // Verify payment with provider
    const verificationResult = await verifyProviderPayment(body.provider, body.reference);

    if (!verificationResult.success) {
      return errorResponse(verificationResult.error || 'Payment verification failed', 400);
    }

    // Update transaction in database
    const { data: transaction, error: transactionError } = await supabaseClient
      .from('transactions')
      .update({
        status: verificationResult.status,
        completed_at: verificationResult.paidAt || new Date().toISOString(),
      })
      .eq('provider_transaction_id', body.reference)
      .eq('user_id', user.id)
      .select()
      .single();

    if (transactionError) {
      console.error('Error updating transaction:', transactionError);
      return errorResponse('Failed to update transaction', 500);
    }

    // If payment successful, update wallet balance
    if (verificationResult.status === 'completed') {
      const { error: walletError } = await supabaseClient.rpc('update_wallet_balance', {
        p_user_id: user.id,
        p_amount: verificationResult.amount,
        p_transaction_type: 'deposit',
      });

      if (walletError) {
        console.error('Error updating wallet balance:', walletError);
        return errorResponse('Failed to update wallet balance', 500);
      }
    }

    return successResponse({
      success: verificationResult.success,
      status: verificationResult.status,
      amount: verificationResult.amount,
      reference: body.reference,
      transactionId: transaction.id,
    });
  } catch (error) {
    console.error('Payment verification error:', error);
    return errorResponse(error.message || 'Internal server error', 500);
  }
});

/**
 * Verify payment with specific provider
 */
async function verifyProviderPayment(
  provider: string,
  reference: string
): Promise<{
  success: boolean;
  status: string;
  amount: number;
  paidAt?: string;
  error?: string;
}> {
  try {
    switch (provider) {
      case 'paystack':
        return await verifyPaystack(reference);
      case 'flutterwave':
        return await verifyFlutterwave(reference);
      case 'opay':
        return await verifyOpay(reference);
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  } catch (error) {
    console.error(`Error verifying ${provider} payment:`, error);
    return {
      success: false,
      status: 'failed',
      amount: 0,
      error: error.message || 'Verification failed',
    };
  }
}

/**
 * Verify Paystack payment
 */
async function verifyPaystack(reference: string): Promise<any> {
  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${reference}`,
    {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('PAYSTACK_SECRET_KEY')}`,
      },
    }
  );

  const data = await response.json();

  if (!data.status) {
    return {
      success: false,
      status: 'failed',
      amount: 0,
      error: data.message || 'Verification failed',
    };
  }

  const transaction = data.data;
  return {
    success: transaction.status === 'success',
    status: transaction.status === 'success' ? 'completed' : 'failed',
    amount: transaction.amount / 100,
    paidAt: transaction.paid_at,
  };
}

/**
 * Verify Flutterwave payment
 */
async function verifyFlutterwave(reference: string): Promise<any> {
  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${reference}`,
    {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('FLUTTERWAVE_SECRET_KEY')}`,
      },
    }
  );

  const data = await response.json();

  if (data.status !== 'success') {
    return {
      success: false,
      status: 'failed',
      amount: 0,
      error: data.message || 'Verification failed',
    };
  }

  const transaction = data.data;
  return {
    success: transaction.status === 'successful',
    status: transaction.status === 'successful' ? 'completed' : 'failed',
    amount: transaction.amount,
    paidAt: transaction.created_at,
  };
}

/**
 * Verify Opay payment
 */
async function verifyOpay(reference: string): Promise<any> {
  const response = await fetch('https://api.opayweb.com/api/v3/cashier/status', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPAY_PUBLIC_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ reference }),
  });

  const data = await response.json();

  if (data.code !== '00000') {
    return {
      success: false,
      status: 'failed',
      amount: 0,
      error: data.message || 'Verification failed',
    };
  }

  const transaction = data.data;
  return {
    success: transaction.status === 'SUCCESS',
    status: transaction.status === 'SUCCESS' ? 'completed' : 'failed',
    amount: transaction.amount.total / 100,
    paidAt: transaction.payTime,
  };
}
