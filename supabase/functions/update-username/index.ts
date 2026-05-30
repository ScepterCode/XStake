/**
 * Update Username Edge Function
 * 
 * This function handles username validation, setting, and changing with:
 * - Format validation (3-20 chars, alphanumeric + underscore)
 * - Uniqueness check (case-insensitive)
 * - Reserved username blocking
 * - Profanity filter
 * - Change limit enforcement (3 per year)
 * - Username suggestions when taken
 * 
 * Endpoint: /functions/v1/update-username
 * Method: PUT
 * 
 * Request Body:
 * {
 *   "username": string
 * }
 * 
 * Response:
 * {
 *   "success": true,
 *   "data": {
 *     "username": string,
 *     "message": string
 *   }
 * }
 * 
 * Or if username is taken:
 * {
 *   "success": false,
 *   "error": {
 *     "code": "USERNAME_TAKEN",
 *     "message": "Username is already taken",
 *     "details": {
 *       "suggestions": ["username1", "username2", "username3"]
 *     }
 *   }
 * }
 * 
 * Validates: Requirements FR-1.1 through FR-1.7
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

interface UpdateUsernameRequest {
  username: string;
}

interface UpdateUsernameResponse {
  username: string;
  message: string;
}

// Reserved usernames that cannot be used (FR-1.3)
const RESERVED_USERNAMES = [
  'admin',
  'support',
  'system',
  'moderator',
  'xstake',
  'administrator',
  'root',
  'superuser',
  'help',
  'info',
  'contact',
  'official',
  'staff',
  'team',
];

// Basic profanity filter (FR-1.7)
// In production, use a comprehensive profanity filter library
const PROFANITY_LIST = [
  'fuck',
  'shit',
  'damn',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'dick',
  'pussy',
  'cock',
];

/**
 * Validate username format (FR-1.2)
 * Must be 3-20 characters, alphanumeric and underscore only
 */
function validateUsernameFormat(username: string): { valid: boolean; error?: string } {
  if (!username || typeof username !== 'string') {
    return { valid: false, error: 'Username is required' };
  }

  const trimmed = username.trim();

  if (trimmed.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters' };
  }

  if (trimmed.length > 20) {
    return { valid: false, error: 'Username must be 20 characters or less' };
  }

  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
  if (!usernameRegex.test(trimmed)) {
    return { valid: false, error: 'Username can only contain letters, numbers, and underscores' };
  }

  return { valid: true };
}

/**
 * Check if username is reserved (FR-1.3)
 */
function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.includes(username.toLowerCase());
}

/**
 * Check if username contains profanity (FR-1.7)
 */
function containsProfanity(username: string): boolean {
  const lowerUsername = username.toLowerCase();
  return PROFANITY_LIST.some(word => lowerUsername.includes(word));
}

/**
 * Generate username suggestions when requested username is taken (FR-1.6)
 */
async function generateUsernameSuggestions(
  baseUsername: string,
  supabase: ReturnType<typeof createAuthenticatedClient>
): Promise<string[]> {
  const suggestions: string[] = [];
  const base = baseUsername.toLowerCase();

  // Try with numbers 1-99
  for (let i = 1; i <= 99 && suggestions.length < 3; i++) {
    const suggestion = `${base}${i}`;
    
    // Check if this suggestion is available
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .eq('username_lowercase', suggestion)
      .maybeSingle();

    if (error) {
      console.error('Error checking suggestion:', error);
      continue;
    }

    if (!data) {
      suggestions.push(suggestion);
    }
  }

  // Try with underscore suffix if we need more suggestions
  if (suggestions.length < 3) {
    const withUnderscore = `${base}_`;
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .eq('username_lowercase', withUnderscore)
      .maybeSingle();

    if (!error && !data) {
      suggestions.push(withUnderscore);
    }
  }

  // Try with double underscore if we still need more
  if (suggestions.length < 3) {
    const withDoubleUnderscore = `${base}__`;
    const { data, error } = await supabase
      .from('users')
      .select('id')
      .eq('username_lowercase', withDoubleUnderscore)
      .maybeSingle();

    if (!error && !data) {
      suggestions.push(withDoubleUnderscore);
    }
  }

  return suggestions.slice(0, 3);
}

/**
 * Check username change limit (FR-1.4)
 * Users can change username maximum 3 times per year
 */
function canChangeUsername(
  usernameSetAt: string | null,
  usernameChangeCount: number
): { allowed: boolean; error?: string } {
  // If username has never been set, allow it
  if (!usernameSetAt) {
    return { allowed: true };
  }

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const setDate = new Date(usernameSetAt);

  // If username was set more than a year ago, reset the counter
  if (setDate < oneYearAgo) {
    return { allowed: true };
  }

  // Check if user has reached the limit
  if (usernameChangeCount >= 3) {
    const nextChangeDate = new Date(setDate);
    nextChangeDate.setFullYear(nextChangeDate.getFullYear() + 1);
    const daysUntilNextChange = Math.ceil(
      (nextChangeDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );

    return {
      allowed: false,
      error: `Maximum 3 username changes per year. You can change again in ${daysUntilNextChange} days.`,
    };
  }

  return { allowed: true };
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
    let requestData: UpdateUsernameRequest;
    try {
      requestData = await req.json();
    } catch (error) {
      return validationError('Invalid JSON in request body');
    }

    const { username } = requestData;

    // Validate username format (FR-1.2)
    const formatValidation = validateUsernameFormat(username);
    if (!formatValidation.valid) {
      return validationError(formatValidation.error!);
    }

    const trimmedUsername = username.trim();

    // Check if username is reserved (FR-1.3)
    if (isReservedUsername(trimmedUsername)) {
      return errorResponse(
        'USERNAME_RESERVED',
        'This username is reserved and cannot be used',
        400
      );
    }

    // Check for profanity (FR-1.7)
    if (containsProfanity(trimmedUsername)) {
      return errorResponse(
        'USERNAME_INAPPROPRIATE',
        'Username contains inappropriate content',
        400
      );
    }

    // Get current user profile
    const { data: currentProfile, error: profileError } = await supabase
      .from('users')
      .select('username, username_lowercase, username_set_at, username_change_count')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('Error fetching user profile:', profileError);
      return internalServerError('Failed to fetch user profile', profileError);
    }

    // Check if user is trying to set the same username (case-insensitive)
    if (currentProfile.username_lowercase === trimmedUsername.toLowerCase()) {
      return errorResponse(
        'USERNAME_UNCHANGED',
        'This is already your current username',
        400
      );
    }

    // Check username change limit (FR-1.4)
    const changeLimitCheck = canChangeUsername(
      currentProfile.username_set_at,
      currentProfile.username_change_count
    );
    if (!changeLimitCheck.allowed) {
      return errorResponse('USERNAME_CHANGE_LIMIT', changeLimitCheck.error!, 429);
    }

    // Check username uniqueness (FR-1.1, case-insensitive)
    const { data: existingUser, error: uniquenessError } = await supabase
      .from('users')
      .select('id')
      .eq('username_lowercase', trimmedUsername.toLowerCase())
      .neq('id', user.id)
      .maybeSingle();

    if (uniquenessError) {
      console.error('Error checking username uniqueness:', uniquenessError);
      return internalServerError('Failed to check username availability', uniquenessError);
    }

    if (existingUser) {
      // Username is taken, generate suggestions (FR-1.6)
      const suggestions = await generateUsernameSuggestions(trimmedUsername, supabase);

      return errorResponse(
        'USERNAME_TAKEN',
        'Username is already taken',
        409,
        { suggestions }
      );
    }

    // Update username
    const updateData: Record<string, unknown> = {
      username: trimmedUsername,
      username_lowercase: trimmedUsername.toLowerCase(),
      username_set_at: new Date().toISOString(),
    };

    // Increment change count if user already has a username
    if (currentProfile.username) {
      updateData.username_change_count = currentProfile.username_change_count + 1;
    } else {
      updateData.username_change_count = 0;
    }

    const { error: updateError } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', user.id);

    if (updateError) {
      console.error('Error updating username:', updateError);

      // Handle unique constraint violation (race condition)
      if (updateError.code === '23505') {
        const suggestions = await generateUsernameSuggestions(trimmedUsername, supabase);
        return errorResponse(
          'USERNAME_TAKEN',
          'Username was just taken by another user',
          409,
          { suggestions }
        );
      }

      return internalServerError('Failed to update username', updateError);
    }

    // Return success response
    const response: UpdateUsernameResponse = {
      username: trimmedUsername,
      message: currentProfile.username
        ? 'Username updated successfully'
        : 'Username set successfully',
    };

    return successResponse(response, 200);
  } catch (error) {
    console.error('Unexpected error:', error);
    return internalServerError('An unexpected error occurred', error);
  }
});
