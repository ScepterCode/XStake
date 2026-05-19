/**
 * User Profile Management API
 * 
 * Client-side API wrapper for user profile operations including:
 * - Fetching user profiles
 * - Updating profile information
 * - Tracking verification status
 * 
 * Validates: Requirements 1.4, 8.4
 */

import { createClient } from '@/lib/supabase/client';

/**
 * User profile data structure
 */
export interface UserProfile {
  id: string;
  twitter_handle: string;
  display_name: string | null;
  phone_number?: string | null;
  phone_verified: boolean;
  reputation_score: number;
  is_umpire: boolean;
  umpire_verified?: boolean;
  total_bets_created: number;
  total_bets_won: number;
  total_amount_won: number;
  account_status?: string;
  created_at: string;
  updated_at?: string;
  last_active_at?: string;
}

/**
 * Profile update request data
 */
export interface UpdateProfileData {
  display_name?: string;
  twitter_handle?: string;
  phone_number?: string;
}

/**
 * API response wrapper
 */
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  message?: string;
}

/**
 * Get the current authenticated user's profile
 * 
 * @returns User profile data or null if not authenticated
 * @throws Error if API request fails
 */
export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  const supabase = createClient();
  
  // Get current session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError || !session) {
    console.error('No active session:', sessionError);
    return null;
  }

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/get-user-profile`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.error('Edge function failed with status:', response.status);
      // Fall back to direct database query instead of throwing
      return await getUserProfileDirect();
    }

    const result: ApiResponse<UserProfile> = await response.json();
    
    if (!result.success || !result.data) {
      console.error('Edge function returned unsuccessful response');
      // Fall back to direct database query
      return await getUserProfileDirect();
    }

    return result.data;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    // Fall back to direct database query instead of throwing
    return await getUserProfileDirect();
  }
}

/**
 * Get a specific user's profile by ID
 * 
 * @param userId - The UUID of the user to fetch
 * @returns User profile data or null if not found
 * @throws Error if API request fails
 */
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const supabase = createClient();
  
  // Get current session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError || !session) {
    console.error('No active session:', sessionError);
    return null;
  }

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/get-user-profile?userId=${userId}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to fetch user profile');
    }

    const result: ApiResponse<UserProfile> = await response.json();
    
    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'Failed to fetch user profile');
    }

    return result.data;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    throw error;
  }
}

/**
 * Update the current user's profile
 * 
 * @param updateData - Profile fields to update
 * @returns Updated user profile data
 * @throws Error if validation fails or API request fails
 */
export async function updateUserProfile(updateData: UpdateProfileData): Promise<UserProfile> {
  const supabase = createClient();
  
  // Get current session
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError || !session) {
    throw new Error('No active session. Please log in.');
  }

  // Client-side validation
  if (Object.keys(updateData).length === 0) {
    throw new Error('At least one field must be provided for update');
  }

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/update-user-profile`,
      {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to update user profile');
    }

    const result: ApiResponse<UserProfile> = await response.json();
    
    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'Failed to update user profile');
    }

    return result.data;
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
}

/**
 * Get user profile directly from database (bypasses edge function)
 * Useful for real-time subscriptions and direct queries
 * 
 * @param userId - Optional user ID (defaults to current user)
 * @returns User profile data or null if not found
 */
export async function getUserProfileDirect(userId?: string): Promise<UserProfile | null> {
  const supabase = createClient();
  
  let targetUserId = userId;
  
  // If no userId provided, get current user
  if (!targetUserId) {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error('Failed to get current user:', userError);
      return null;
    }
    targetUserId = user.id;
  }

  const { data, error } = await supabase
    .from('users')
    .select(`
      id,
      twitter_handle,
      display_name,
      phone_number,
      phone_verified,
      reputation_score,
      is_umpire,
      umpire_verified,
      total_bets_created,
      total_bets_won,
      total_amount_won,
      account_status,
      created_at,
      updated_at,
      last_active_at
    `)
    .eq('id', targetUserId)
    .single();

  if (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }

  return data;
}

/**
 * Update user profile directly in database (bypasses edge function)
 * Note: This respects RLS policies and only allows users to update their own profile
 * 
 * @param updateData - Profile fields to update
 * @returns Updated user profile data or null if update fails
 */
export async function updateUserProfileDirect(updateData: UpdateProfileData): Promise<UserProfile | null> {
  const supabase = createClient();
  
  // Get current user
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    console.error('Failed to get current user:', userError);
    return null;
  }

  // Prepare update object
  const updateObject: Record<string, unknown> = {};
  
  if (updateData.display_name !== undefined) {
    updateObject.display_name = updateData.display_name.trim();
  }
  
  if (updateData.twitter_handle !== undefined) {
    // Remove @ prefix if present
    const handle = updateData.twitter_handle.startsWith('@') 
      ? updateData.twitter_handle.substring(1) 
      : updateData.twitter_handle;
    updateObject.twitter_handle = handle;
  }
  
  if (updateData.phone_number !== undefined) {
    updateObject.phone_number = updateData.phone_number;
    // Reset phone verification when phone number changes
    updateObject.phone_verified = false;
  }

  const { data, error } = await supabase
    .from('users')
    .update(updateObject)
    .eq('id', user.id)
    .select(`
      id,
      twitter_handle,
      display_name,
      phone_number,
      phone_verified,
      reputation_score,
      is_umpire,
      umpire_verified,
      total_bets_created,
      total_bets_won,
      total_amount_won,
      account_status,
      created_at,
      updated_at,
      last_active_at
    `)
    .single();

  if (error) {
    console.error('Error updating user profile:', error);
    return null;
  }

  return data;
}

/**
 * Check if user's phone number is verified
 * 
 * @returns Verification status or null if user not found
 */
export async function checkPhoneVerificationStatus(): Promise<boolean | null> {
  const profile = await getCurrentUserProfile();
  return profile ? profile.phone_verified : null;
}

/**
 * Get user's verification status (phone and umpire)
 * 
 * @returns Object containing verification statuses
 */
export async function getVerificationStatus(): Promise<{
  phoneVerified: boolean;
  umpireVerified: boolean;
} | null> {
  const profile = await getUserProfileDirect();
  
  if (!profile) {
    return null;
  }

  return {
    phoneVerified: profile.phone_verified,
    umpireVerified: profile.umpire_verified || false,
  };
}

/**
 * Subscribe to real-time profile updates
 * 
 * @param userId - User ID to subscribe to
 * @param callback - Function to call when profile updates
 * @returns Unsubscribe function
 */
export function subscribeToProfileUpdates(
  userId: string,
  callback: (profile: UserProfile) => void
): () => void {
  const supabase = createClient();
  
  const subscription = supabase
    .channel(`profile-${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'users',
        filter: `id=eq.${userId}`,
      },
      (payload) => {
        callback(payload.new as UserProfile);
      }
    )
    .subscribe();

  // Return unsubscribe function
  return () => {
    subscription.unsubscribe();
  };
}
