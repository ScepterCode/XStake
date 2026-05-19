/**
 * JWT Token Management
 * 
 * Handles JWT token lifecycle including validation, refresh, and expiration.
 * Implements Requirement 1.5: Authentication sessions must persist for 30 days with automatic refresh
 */

import { createClient } from '@/lib/supabase/server'

/**
 * Token information
 */
export interface TokenInfo {
  access_token: string
  refresh_token: string
  expires_at: number
  token_type: string
}

/**
 * Token validation result
 */
export interface TokenValidation {
  valid: boolean
  expired: boolean
  expiresIn: number // seconds until expiration
  needsRefresh: boolean // true if token expires in less than 5 minutes
}

/**
 * Session configuration
 */
export const SESSION_CONFIG = {
  // Session duration: 30 days (as per Requirement 1.5)
  SESSION_DURATION_DAYS: 30,
  SESSION_DURATION_SECONDS: 30 * 24 * 60 * 60,
  
  // Refresh token before it expires (5 minutes buffer)
  REFRESH_BUFFER_SECONDS: 5 * 60,
  
  // Token refresh interval check (every minute)
  REFRESH_CHECK_INTERVAL_MS: 60 * 1000,
}

/**
 * Get current token information
 * 
 * @returns Token info or null if no session
 */
export async function getTokenInfo(): Promise<TokenInfo | null> {
  try {
    const supabase = await createClient()
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      return null
    }

    return {
      access_token: session.access_token,
      refresh_token: session.refresh_token || '',
      expires_at: session.expires_at || 0,
      token_type: session.token_type || 'bearer',
    }
  } catch (error) {
    console.error('Error getting token info:', error)
    return null
  }
}

/**
 * Validate JWT token
 * 
 * Checks if token is valid, expired, or needs refresh
 * 
 * @param token - Optional token to validate (uses current session if not provided)
 * @returns Token validation result
 */
export async function validateToken(token?: string): Promise<TokenValidation> {
  try {
    const supabase = await createClient()
    
    // If token provided, verify it directly
    if (token) {
      const { data: { user }, error } = await supabase.auth.getUser(token)
      
      if (error || !user) {
        return {
          valid: false,
          expired: true,
          expiresIn: 0,
          needsRefresh: true,
        }
      }
    }

    // Get current session
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      return {
        valid: false,
        expired: true,
        expiresIn: 0,
        needsRefresh: true,
      }
    }

    const now = Math.floor(Date.now() / 1000)
    const expiresAt = session.expires_at || 0
    const expiresIn = expiresAt - now

    return {
      valid: expiresIn > 0,
      expired: expiresIn <= 0,
      expiresIn: Math.max(0, expiresIn),
      needsRefresh: expiresIn <= SESSION_CONFIG.REFRESH_BUFFER_SECONDS,
    }
  } catch (error) {
    console.error('Error validating token:', error)
    return {
      valid: false,
      expired: true,
      expiresIn: 0,
      needsRefresh: true,
    }
  }
}

/**
 * Refresh JWT token
 * 
 * Automatically refreshes the access token using the refresh token.
 * This ensures 30-day session persistence (Requirement 1.5)
 * 
 * @returns New token info or null if refresh failed
 */
export async function refreshToken(): Promise<TokenInfo | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.refreshSession()

    if (error || !data.session) {
      console.error('Token refresh failed:', error)
      return null
    }

    return {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token || '',
      expires_at: data.session.expires_at || 0,
      token_type: data.session.token_type || 'bearer',
    }
  } catch (error) {
    console.error('Error refreshing token:', error)
    return null
  }
}

/**
 * Automatically refresh token if needed
 * 
 * Checks if token needs refresh and refreshes it automatically.
 * Should be called periodically or before making authenticated requests.
 * 
 * @returns True if token is valid (refreshed if needed), false otherwise
 */
export async function ensureValidToken(): Promise<boolean> {
  try {
    const validation = await validateToken()

    // Token is valid and doesn't need refresh
    if (validation.valid && !validation.needsRefresh) {
      return true
    }

    // Token is expired or needs refresh
    if (validation.expired || validation.needsRefresh) {
      const newToken = await refreshToken()
      return newToken !== null
    }

    return validation.valid
  } catch (error) {
    console.error('Error ensuring valid token:', error)
    return false
  }
}

/**
 * Revoke all tokens and end session
 * 
 * Implements Requirement 1.6: Users must be able to log out and revoke access tokens
 * 
 * @returns Success status
 */
export async function revokeTokens(): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Token revocation failed:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('Error revoking tokens:', error)
    return false
  }
}

/**
 * Get time until token expiration
 * 
 * @returns Seconds until expiration or null if no session
 */
export async function getTimeUntilExpiration(): Promise<number | null> {
  try {
    const tokenInfo = await getTokenInfo()
    
    if (!tokenInfo) {
      return null
    }

    const now = Math.floor(Date.now() / 1000)
    const expiresIn = tokenInfo.expires_at - now

    return Math.max(0, expiresIn)
  } catch (error) {
    console.error('Error getting time until expiration:', error)
    return null
  }
}

/**
 * Check if session will expire soon
 * 
 * @param bufferSeconds - Consider "soon" if expires within this many seconds (default: 5 minutes)
 * @returns True if session expires soon
 */
export async function willExpireSoon(bufferSeconds: number = SESSION_CONFIG.REFRESH_BUFFER_SECONDS): Promise<boolean> {
  try {
    const timeUntilExpiration = await getTimeUntilExpiration()
    
    if (timeUntilExpiration === null) {
      return true // No session = expired
    }

    return timeUntilExpiration <= bufferSeconds
  } catch (error) {
    console.error('Error checking expiration:', error)
    return true
  }
}

/**
 * Format token expiration time as human-readable string
 * 
 * @returns Formatted expiration time or null if no session
 */
export async function getFormattedExpiration(): Promise<string | null> {
  try {
    const timeUntilExpiration = await getTimeUntilExpiration()
    
    if (timeUntilExpiration === null) {
      return null
    }

    const days = Math.floor(timeUntilExpiration / (24 * 60 * 60))
    const hours = Math.floor((timeUntilExpiration % (24 * 60 * 60)) / (60 * 60))
    const minutes = Math.floor((timeUntilExpiration % (60 * 60)) / 60)

    if (days > 0) {
      return `${days} day${days > 1 ? 's' : ''} ${hours} hour${hours !== 1 ? 's' : ''}`
    } else if (hours > 0) {
      return `${hours} hour${hours > 1 ? 's' : ''} ${minutes} minute${minutes !== 1 ? 's' : ''}`
    } else {
      return `${minutes} minute${minutes !== 1 ? 's' : ''}`
    }
  } catch (error) {
    console.error('Error formatting expiration:', error)
    return null
  }
}
