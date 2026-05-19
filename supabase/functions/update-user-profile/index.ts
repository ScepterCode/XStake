/**
 * Update User Profile Edge Function
 * 
 * This function handles user profile updates with validation and security.
 * 
 * Features:
 * - User authentication required
 * - Input validation for profile fields
 * - RLS policy enforcement
 * - Verification status tracking
 * - Audit trail for profile changes
 * 
 * Endpoint: /functions/v1/update-user-profile
 * Method: PUT
 * 
 * Request Body:
 * {
 *   "display_name"?: string,
 *   "twitter_handle"?: string,
 *   "phone_number"?: string
 * }
 * 
 * Example Usage:
 * PUT /functions/v1/update-user-profile
 * Body: { "display_name": "John Doe" }
 */

import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';
import { createAuthenticatedClient } from '../_shared/supabase.ts';
import {
  successResponse,
  errorResponse,
  authenticationError,
  validationError,
  internalServerError,
} from '../_shared/response.ts';

interface UpdateProfileRequest {
  display_name?: string;
  twitter_handle?: string;
  phone_number?: string;
}

interface UpdateProfileResponse {
  id: string;
  twitter_handle: string;
  display_name: string | null;
  phone_number: string | null;
  phone_verified: boolean;
  reputation_score: number;
  is_umpire: boolean;
  updated_at: string;
}

/**
 * Validate profile update request
 */
function validateProfileUpdate(data: UpdateProfileRequest): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Validate display_name
  if (data.display_name !== undefined) {
    if (typeof data.display_name !== 'string') {
      errors.push('display_name must be a string');
    } else if (data.display_name.length > 100) {
      errors.push('display_name must be 100 characters or less');
    } else if (data.display_name.trim().length === 0) {
      errors.push('display_name cannot be empty');
    }
  }

  // Validate twitter_handle
  if (data.twitter_handle !== undefined) {
    if (typeof data.twitter_handle !== 'string') {
      errors.push('twitter_handle must be a string');
    } else if (data.twitter_handle.length > 50) {
      errors.push('twitter_handle must be 50 characters or less');
    } else if (!/^@?[a-zA-Z0-9_]{1,15}$/.test(data.twitter_handle)) {
      errors.push('twitter_handle must be a valid Twitter handle (1-15 alphanumeric characters or underscores)');
    }
  }

  // Validate phone_number
  if (data.phone_number !== undefined) {
    if (typeof data.phone_number !== 'string') {
      errors.push('phone_number must be a string');
    } else if (data.phone_number.length > 20) {
      errors.push('phone_number must be 20 characters or less');
    } else if (!/^\+?[1-9]\d{1,14}$/.test(data.phone_number)) {
      errors.push('phone_number must be a valid international phone number');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return handleCorsPreflightRequest();
  }

  try {
    // Only allow PUT requests
    if (req.method !== 'PUT') {
      return errorResponse('METHOD_NOT_ALLOWED', 'Only PUT requests are allowed', 405);
    }

    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return authenticationError('Authorization header is required');
    }

    // Create authenticated Supabase client
    const supabase = createAuthenticatedClient(authHeader);

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return authenticationError('Invalid or expired token');
    }

    // Parse request body
    let updateData: UpdateProfileRequest;
    try {
      updateData = await req.json();
    } catch (error) {
      return validationError('Invalid JSON in request body');
    }

    // Validate at least one field is provided
    if (Object.keys(updateData).length === 0) {
      return validationError('At least one field must be provided for update');
    }

    // Validate profile update data
    const validation = validateProfileUpdate(updateData);
    if (!validation.valid) {
      return validationError(validation.errors.join(', '));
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
      // Note: Changing phone number should reset phone_verified to false
      updateObject.phone_number = updateData.phone_number;
      updateObject.phone_verified = false;
    }

    // Update user profile in database
    const { data: updatedProfile, error: updateError } = await supabase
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
        updated_at
      `)
      .single();

    if (updateError) {
      console.error('Database update error:', updateError);
      
      // Handle unique constraint violations
      if (updateError.code === '23505') {
        if (updateError.message.includes('twitter_handle')) {
          return errorResponse('DUPLICATE_TWITTER_HANDLE', 'This Twitter handle is already in use', 409);
        }
        if (updateError.message.includes('phone_number')) {
          return errorResponse('DUPLICATE_PHONE_NUMBER', 'This phone number is already in use', 409);
        }
      }
      
      return internalServerError('Failed to update user profile', updateError);
    }

    if (!updatedProfile) {
      return internalServerError('Profile update succeeded but no data returned');
    }

    // Return updated profile
    return successResponse<UpdateProfileResponse>(updatedProfile, 'Profile updated successfully');
  } catch (error) {
    console.error('Unexpected error:', error);
    return internalServerError('An unexpected error occurred', error);
  }
});
