/**
 * Payment Webhook Handler
 * 
 * Handles webhook notifications from payment providers
 * (Paystack, Flutterwave, Opay)
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

interface WebhookPayload {
  event: string;
  data: {
    reference: string;
    status: string;
    amount: number;
    customer?: {
      email: string;
    };
    metadata?: {
      userId: string;
      [key: string]: unknown;
    };
  };
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get provider from URL path or header
    const url = new URL(req.url);
    const provider = url.searchParams.get('provider') || req.headers.get('x-payment-provider');

    if (!provider || !['paystack', 'flutterwave', 'opay'].includes(provider)) {
      return new Response(
        JSON.stringify({ error: 'Invalid or missing payment provider' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Verify webhook signature
    const signature = req.headers.get('x-paystack-signature') ||
                     req.headers.get('verif-hash') ||
                     req.headers.get('x-opay-signature');

    if (!signature) {
      return new Response(
        JSON.stringify({ error: 'Missing webhook signature' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const payload: WebhookPayload = await req.json();

    // Verify signature based on provider
    const isValid = await verifyWebhookSignature(provider, payload, signature);

    if (!isValid) {
      return new Response(
        JSON.stringify({ error: 'Invalid webhook signature' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Process webhook based on event type
    await processWebhookEvent(supabaseClient, provider, payload);

    return new Response(
      JSON.stringify({ success: true, message: 'Webhook processed successfully' }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Webhook processing error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * Verify webhook signature based on provider
 */
async function verifyWebhookSignature(
  provider: string,
  payload: WebhookPayload,
  signature: string
): Promise<boolean> {
  const secrets: Record<string, string> = {
    paystack: Deno.env.get('PAYSTACK_WEBHOOK_SECRET') || '',
    flutterwave: Deno.env.get('FLUTTERWAVE_WEBHOOK_SECRET') || '',
    opay: Deno.env.get('OPAY_WEBHOOK_SECRET') || '',
  };

  const secret = secrets[provider];
  if (!secret) {
    console.error(`No webhook secret configured for ${provider}`);
    return false;
  }

  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(JSON.stringify(payload));
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: provider === 'paystack' ? 'SHA-512' : 'SHA-256' },
      false,
      ['sign']
    );

    const signatureBuffer = await crypto.subtle.sign('HMAC', key, data);
    const hashArray = Array.from(new Uint8Array(signatureBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    return hashHex === signature;
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
}

/**
 * Process webhook event and update database
 */
async function processWebhookEvent(
  supabaseClient: any,
  provider: string,
  payload: WebhookPayload
): Promise<void> {
  const { event, data } = payload;

  // Map provider-specific events to internal events
  const eventMap: Record<string, string> = {
    // Paystack events
    'charge.success': 'payment.completed',
    'charge.failed': 'payment.failed',
    'transfer.success': 'withdrawal.completed',
    'transfer.failed': 'withdrawal.failed',
    // Flutterwave events
    'charge.completed': 'payment.completed',
    'charge.failed': 'payment.failed',
    'transfer.completed': 'withdrawal.completed',
    'transfer.failed': 'withdrawal.failed',
    // Opay events
    'payment.success': 'payment.completed',
    'payment.failed': 'payment.failed',
    'transfer.success': 'withdrawal.completed',
    'transfer.failed': 'withdrawal.failed',
  };

  const internalEvent = eventMap[event];
  if (!internalEvent) {
    console.log(`Unhandled webhook event: ${event}`);
    return;
  }

  // Update transaction status in database
  const status = internalEvent.includes('completed') ? 'completed' : 'failed';
  const amount = provider === 'paystack' ? data.amount / 100 : data.amount;

  const { error: updateError } = await supabaseClient
    .from('transactions')
    .update({
      status,
      completed_at: new Date().toISOString(),
      provider_transaction_id: data.reference,
    })
    .eq('provider_transaction_id', data.reference);

  if (updateError) {
    console.error('Error updating transaction:', updateError);
    throw updateError;
  }

  // If payment completed, update user wallet balance
  if (internalEvent === 'payment.completed' && data.metadata?.userId) {
    const { error: walletError } = await supabaseClient.rpc('update_wallet_balance', {
      p_user_id: data.metadata.userId,
      p_amount: amount,
      p_transaction_type: 'deposit',
    });

    if (walletError) {
      console.error('Error updating wallet balance:', walletError);
      throw walletError;
    }
  }

  // If withdrawal completed, deduct from wallet balance
  if (internalEvent === 'withdrawal.completed' && data.metadata?.userId) {
    const { error: walletError } = await supabaseClient.rpc('update_wallet_balance', {
      p_user_id: data.metadata.userId,
      p_amount: -amount,
      p_transaction_type: 'withdrawal',
    });

    if (walletError) {
      console.error('Error updating wallet balance:', walletError);
      throw walletError;
    }
  }

  console.log(`Successfully processed ${internalEvent} for reference ${data.reference}`);
}
