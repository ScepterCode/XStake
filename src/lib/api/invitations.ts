/**
 * Bet Invitations API Client
 * 
 * Client functions for accepting and declining bet invitations
 * Subtask 4.13: API client functions
 */

import { createClient } from '@/lib/supabase/client';

/**
 * Response from accept invitation endpoint
 */
export interface AcceptInvitationResponse {
  success: boolean;
  data?: {
    bet: any;
    message: string;
    payment_method?: 'wallet' | 'external';
    requires_payment?: boolean;
    payment_url?: string;
    payment_reference?: string;
    transaction_id?: string;
    provider?: string;
    amount?: number;
    escrow_transactions?: {
      creator: string;
      acceptor: string;
    };
  };
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Response from decline invitation endpoint
 */
export interface DeclineInvitationResponse {
  success: boolean;
  data?: {
    bet: any;
    message: string;
  };
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Accept a bet invitation
 * 
 * @param invitationId - The ID of the invitation to accept
 * @param paymentProvider - Optional payment provider (paystack, flutterwave, opay)
 * @returns Response with bet details or payment URL
 */
export async function acceptInvitation(
  invitationId: string,
  paymentProvider?: 'paystack' | 'flutterwave' | 'opay'
): Promise<AcceptInvitationResponse> {
  try {
    const supabase = createClient();

    // Get current session
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'You must be logged in to accept invitations',
        },
      };
    }

    // Call accept-invitation edge function
    const { data, error } = await supabase.functions.invoke('accept-invitation', {
      body: {
        invitation_id: invitationId,
        payment_provider: paymentProvider,
      },
    });

    if (error) {
      console.error('Error accepting invitation:', error);
      return {
        success: false,
        error: {
          code: error.name || 'UNKNOWN_ERROR',
          message: error.message || 'Failed to accept invitation',
        },
      };
    }

    // Check if response indicates an error
    if (data.error) {
      return {
        success: false,
        error: {
          code: data.error.code || 'UNKNOWN_ERROR',
          message: data.error.message || 'Failed to accept invitation',
        },
      };
    }

    return {
      success: true,
      data: data.data || data,
    };
  } catch (error) {
    console.error('Unexpected error accepting invitation:', error);
    return {
      success: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
      },
    };
  }
}

/**
 * Decline a bet invitation
 * 
 * @param invitationId - The ID of the invitation to decline
 * @returns Response with bet details
 */
export async function declineInvitation(
  invitationId: string
): Promise<DeclineInvitationResponse> {
  try {
    const supabase = createClient();

    // Get current session
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'You must be logged in to decline invitations',
        },
      };
    }

    // Call decline-invitation edge function
    const { data, error } = await supabase.functions.invoke('decline-invitation', {
      body: {
        invitation_id: invitationId,
      },
    });

    if (error) {
      console.error('Error declining invitation:', error);
      return {
        success: false,
        error: {
          code: error.name || 'UNKNOWN_ERROR',
          message: error.message || 'Failed to decline invitation',
        },
      };
    }

    // Check if response indicates an error
    if (data.error) {
      return {
        success: false,
        error: {
          code: data.error.code || 'UNKNOWN_ERROR',
          message: data.error.message || 'Failed to decline invitation',
        },
      };
    }

    return {
      success: true,
      data: data.data || data,
    };
  } catch (error) {
    console.error('Unexpected error declining invitation:', error);
    return {
      success: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
      },
    };
  }
}

/**
 * Get invitations for the current user
 * 
 * @param status - Filter by invitation status (optional)
 * @param type - Filter by 'sent' or 'received' (optional)
 * @returns List of invitations
 */
export async function getInvitations(
  status?: 'pending' | 'accepted' | 'declined' | 'expired',
  type?: 'sent' | 'received'
) {
  try {
    const supabase = createClient();

    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'You must be logged in to view invitations',
        },
      };
    }

    // Build query
    let query = supabase
      .from('bet_invitations')
      .select(`
        *,
        bets(*),
        inviter:users!bet_invitations_inviter_id_fkey(id, username, display_name, reputation_score),
        invited_user:users!bet_invitations_invited_user_id_fkey(id, username, display_name, reputation_score)
      `);

    // Filter by type
    if (type === 'sent') {
      query = query.eq('inviter_id', user.id);
    } else if (type === 'received') {
      query = query.eq('invited_user_id', user.id);
    } else {
      // Get both sent and received
      query = query.or(`inviter_id.eq.${user.id},invited_user_id.eq.${user.id}`);
    }

    // Filter by status
    if (status) {
      query = query.eq('status', status);
    }

    // Order by created_at descending
    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching invitations:', error);
      return {
        success: false,
        error: {
          code: 'FETCH_ERROR',
          message: 'Failed to fetch invitations',
        },
      };
    }

    return {
      success: true,
      data,
    };
  } catch (error) {
    console.error('Unexpected error fetching invitations:', error);
    return {
      success: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
      },
    };
  }
}

/**
 * Get a single invitation by ID
 * 
 * @param invitationId - The ID of the invitation
 * @returns Invitation details
 */
export async function getInvitation(invitationId: string) {
  try {
    const supabase = createClient();

    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'You must be logged in to view invitations',
        },
      };
    }

    const { data, error } = await supabase
      .from('bet_invitations')
      .select(`
        *,
        bets(*),
        inviter:users!bet_invitations_inviter_id_fkey(id, username, display_name, reputation_score),
        invited_user:users!bet_invitations_invited_user_id_fkey(id, username, display_name, reputation_score)
      `)
      .eq('id', invitationId)
      .single();

    if (error) {
      console.error('Error fetching invitation:', error);
      return {
        success: false,
        error: {
          code: 'FETCH_ERROR',
          message: 'Failed to fetch invitation',
        },
      };
    }

    // Check if user is authorized to view this invitation
    if (data.inviter_id !== user.id && data.invited_user_id !== user.id) {
      return {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Not authorized to view this invitation',
        },
      };
    }

    return {
      success: true,
      data,
    };
  } catch (error) {
    console.error('Unexpected error fetching invitation:', error);
    return {
      success: false,
      error: {
        code: 'UNEXPECTED_ERROR',
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
      },
    };
  }
}
