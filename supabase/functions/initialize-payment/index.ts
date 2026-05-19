/**
 * Initialize Payment Edge Function
 * 
 * Handles payment initialization requests for deposits
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { validateRequest } from '../_shared/validation.ts';
import { errorResponse, successResponse } from '../_shared/response.ts';

interface InitializePaymentRequest {
  amount: number;
  provider: 'paystack' | 'flutterwave' | 'opay';
  returnUrl?: string;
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
    const body: InitializePaymentRequest = await req.json();
    const validation = validateRequest(body, {
      amount: { type: 'number', required: true, min: 500, max: 100000 },
      provider: { type: 'string', required: true, enum: ['paystack', 'flutterwave', 'opay'] },
      returnUrl: { type: 'string', required: false },
    });

    if (!validation.valid) {
      return errorResponse(validation.errors.join(', '), 400);
    }

    // Get user email
    const { data: userData, error: userError } = await supabaseClient
      .from('users')
      .select('twitter_handle')
      .eq('id', user.id)
      .single();

    if (userError || !userData) {
      return errorResponse('User not found', 404);
    }

    // Generate unique reference
    const reference = `XSTAKE_${body.provider.toUpperCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;

    // Create transaction record
    const { data: transaction, error: transactionError } = await supabaseClient
      .from('transactions')
      .insert({
        user_id: user.id,
        transaction_type: 'deposit',
        amount: body.amount,
        fee_amount: 0,
        payment_provider: body.provider,
        provider_transaction_id: reference,
        status: 'pending',
      })
      .select()
      .single();

    if (transactionError) {
      console.error('Error creating transaction:', transactionError);
      return errorResponse('Failed to create transaction', 500);
    }

    // Initialize payment with selected provider
    const paymentUrl = await initializeProviderPayment(
      body.provider,
      {
        amount: body.amount,
        email: user.email || `${userData.twitter_handle}@xstake.ng`,
        userId: user.id,
        reference,
        returnUrl: body.returnUrl || `${Deno.env.get('APP_URL')}/wallet?payment=success`,
      }
    );

    if (!paymentUrl) {
      return errorResponse('Failed to initialize payment', 500);
    }

    return successResponse({
      paymentUrl,
      reference,
      transactionId: transaction.id,
      provider: body.provider,
    });
  } catch (error) {
    console.error('Payment initialization error:', error);
    return errorResponse(error.message || 'Internal server error', 500);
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
      metadata: { userId: request.userId },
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
        title: 'XStake Wallet Deposit',
        description: 'Add funds to your XStake wallet',
      },
      meta: { userId: request.userId },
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
  const timestamp = Date.now().toString();
  const requestData = {
    reference: request.reference,
    mchShortName: 'XStake',
    productName: 'Wallet Deposit',
    productDesc: 'Add funds to your XStake wallet',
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
