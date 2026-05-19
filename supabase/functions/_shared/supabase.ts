/**
 * Supabase Client Configuration for Edge Functions
 * 
 * This module provides a configured Supabase client for use in Edge Functions
 * with proper authentication and service role access.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

/**
 * Create a Supabase client with service role access
 * Use this for operations that require elevated permissions
 */
export function createServiceRoleClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

/**
 * Create a Supabase client with user authentication
 * Use this for operations that should respect RLS policies
 * 
 * @param authHeader - Authorization header from the request
 */
export function createAuthenticatedClient(authHeader: string) {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    {
      global: {
        headers: { Authorization: authHeader },
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

/**
 * Alias for createServiceRoleClient for backward compatibility
 * Many edge functions import { createClient } expecting service role access
 */
export { createServiceRoleClient as createClient };
