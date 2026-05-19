/**
 * CORS Configuration for Supabase Edge Functions
 * 
 * This module provides CORS headers for cross-origin requests
 * to enable frontend applications to communicate with Edge Functions.
 */

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

/**
 * Handle CORS preflight requests
 * @returns Response with CORS headers
 */
export function handleCorsPreflightRequest(): Response {
  return new Response('ok', { headers: corsHeaders });
}
