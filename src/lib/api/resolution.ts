/**
 * Bet Resolution API Client
 * 
 * Client-side API functions for bet resolution operations.
 */

import { createClient } from '@/lib/supabase/client';
import type { ApiResponse } from '@/types';

const FUNCTIONS_URL = process.env.NEXT_PUBLIC_SUPABASE_URL + '/functions/v1';

export interface ProposeResolutionData {
  bet_id: string;
  winner_id: string;
  resolution_notes?: string;
}

export interface AcceptResolutionData {
  bet_id: string;
}

export interface EscalateToUmpireData {
  bet_id: string;
  reason: string;
  evidence_urls?: string[];
}

/**
 * Propose a mutual resolution for a bet
 */
export async function proposeMutualResolution(
  data: ProposeResolutionData
): Promise<ApiResponse<{ message: string }>> {
  try {
    const supabase = createClient();
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return { error: 'Authentication required' };
    }

    const response = await fetch(`${FUNCTIONS_URL}/propose-resolution`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Failed to propose resolution' };
    }

    return { data: result, message: result.message };
  } catch (error) {
    console.error('Error proposing resolution:', error);
    return { error: 'Failed to propose resolution' };
  }
}


/**
 * Accept a proposed mutual resolution
 */
export async function acceptMutualResolution(
  data: AcceptResolutionData
): Promise<ApiResponse<{ message: string }>> {
  try {
    const supabase = createClient();
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return { error: 'Authentication required' };
    }

    const response = await fetch(`${FUNCTIONS_URL}/accept-resolution`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Failed to accept resolution' };
    }

    return { data: result, message: result.message };
  } catch (error) {
    console.error('Error accepting resolution:', error);
    return { error: 'Failed to accept resolution' };
  }
}

/**
 * Escalate bet to umpire for resolution
 */
export async function escalateToUmpire(
  data: EscalateToUmpireData
): Promise<ApiResponse<{ message: string }>> {
  try {
    const supabase = createClient();
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    
    if (sessionError || !session) {
      return { error: 'Authentication required' };
    }

    const response = await fetch(`${FUNCTIONS_URL}/escalate-to-umpire`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok) {
      return { error: result.error || 'Failed to escalate to umpire' };
    }

    return { data: result, message: result.message };
  } catch (error) {
    console.error('Error escalating to umpire:', error);
    return { error: 'Failed to escalate to umpire' };
  }
}
