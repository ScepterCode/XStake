/**
 * Twitter/X OAuth 2.0 Integration
 * 
 * This module handles Twitter OAuth authentication flow using Supabase Auth.
 * Implements Requirements 1.1, 1.5, 1.6 from the spec.
 */

import { createClient } from '@/lib/supabase/server'
import { createBrowserClient } from '@supabase/ssr'

/**
 * Twitter OAuth configuration
 */
export interface TwitterOAuthConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
}

/**
 * Authentication result
 */
export interface AuthResult {
  success: boolean
  user?: {
    id: string
    twitter_id: string
    twitter_handle: string
    email?: string
  }
  error?: string
  session?: {
    access_token: string
    refresh_token: string
    expires_at: number
  }
}

/**
 * Get Twitter OAuth configuration from environment
 */
export function getTwitterOAuthConfig(): TwitterOAuthConfig {
  const clientId = process.env.TWITTER_CLIENT_ID
  const clientSecret = process.env.TWITTER_CLIENT_SECRET
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`

  if (!clientId || !clientSecret) {
    throw new Error('Twitter OAuth credentials not configured')
  }

  return {
    clientId,
    clientSecret,
    redirectUri,
  }
}

/**
 * Initiate Twitter OAuth flow (client-side)
 * 
 * This function redirects the user to Twitter's OAuth consent screen.
 * After authorization, Twitter redirects back to the callback URL.
 * 
 * @returns Promise that resolves when redirect is initiated
 */
export async function initiateTwitterOAuth(): Promise<void> {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'twitter',
    options: {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
      scopes: 'tweet.read users.read offline.access',
    },
  })

  if (error) {
    throw new Error(`Twitter OAuth initiation failed: ${error.message}`)
  }

  // Supabase will automatically redirect to Twitter
}

/**
 * Handle OAuth callback and exchange code for tokens (server-side)
 * 
 * This function is called after Twitter redirects back to our app.
 * It exchanges the authorization code for access and refresh tokens.
 * 
 * @param code - Authorization code from Twitter
 * @returns Authentication result with user data and session
 */
export async function handleOAuthCallback(code: string): Promise<AuthResult> {
  try {
    const supabase = await createClient()

    // Exchange code for session
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      return {
        success: false,
        error: `OAuth callback failed: ${error.message}`,
      }
    }

    if (!data.session || !data.user) {
      return {
        success: false,
        error: 'No session or user data received',
      }
    }

    // Extract Twitter user data from the session
    const twitterId = data.user.user_metadata?.provider_id || data.user.id
    const twitterHandle = data.user.user_metadata?.user_name || 
                          data.user.user_metadata?.preferred_username ||
                          'unknown'

    return {
      success: true,
      user: {
        id: data.user.id,
        twitter_id: twitterId,
        twitter_handle: twitterHandle,
        email: data.user.email,
      },
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token || '',
        expires_at: data.session.expires_at || 0,
      },
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    }
  }
}

/**
 * Get current authenticated user (server-side)
 * 
 * @returns Current user or null if not authenticated
 */
export async function getCurrentUser() {
  try {
    const supabase = await createClient()
    const { data: { user }, error } = await supabase.auth.getUser()

    if (error || !user) {
      return null
    }

    return {
      id: user.id,
      twitter_id: user.user_metadata?.provider_id || user.id,
      twitter_handle: user.user_metadata?.user_name || 
                      user.user_metadata?.preferred_username ||
                      'unknown',
      email: user.email,
    }
  } catch (error) {
    console.error('Error getting current user:', error)
    return null
  }
}

/**
 * Refresh authentication token (server-side)
 * 
 * Implements automatic token refresh for 30-day session persistence (Requirement 1.5)
 * 
 * @returns New access token or null if refresh failed
 */
export async function refreshAuthToken(): Promise<string | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.refreshSession()

    if (error || !data.session) {
      return null
    }

    return data.session.access_token
  } catch (error) {
    console.error('Error refreshing token:', error)
    return null
  }
}

/**
 * Logout and revoke access tokens (server-side)
 * 
 * Implements Requirement 1.6: Users must be able to log out and revoke access tokens
 * 
 * @returns Success status
 */
export async function logout(): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Logout error:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('Error during logout:', error)
    return false
  }
}

/**
 * Check if user session is valid and not expired
 * 
 * @returns True if session is valid, false otherwise
 */
export async function isSessionValid(): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      return false
    }

    // Check if session is expired
    const expiresAt = session.expires_at || 0
    const now = Math.floor(Date.now() / 1000)

    return expiresAt > now
  } catch (error) {
    console.error('Error checking session validity:', error)
    return false
  }
}

/**
 * Get session expiration time
 * 
 * @returns Expiration timestamp or null if no session
 */
export async function getSessionExpiration(): Promise<number | null> {
  try {
    const supabase = await createClient()
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      return null
    }

    return session.expires_at || null
  } catch (error) {
    console.error('Error getting session expiration:', error)
    return null
  }
}
