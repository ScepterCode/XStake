/**
 * Twitter/X OAuth 2.0 Integration - Client Side
 * 
 * This module provides client-side authentication functions for use in React components.
 */

'use client'

import { createBrowserClient } from '@supabase/ssr'

/**
 * Authentication result for client-side operations
 */
export interface ClientAuthResult {
  success: boolean
  user?: {
    id: string
    twitter_id: string
    twitter_handle: string
    email?: string
  }
  error?: string
}

/**
 * Create a Supabase client for browser usage
 */
function getSupabaseClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

/**
 * Initiate Twitter OAuth flow (client-side)
 * 
 * Redirects the user to Twitter's OAuth consent screen.
 */
export async function signInWithTwitter(): Promise<void> {
  const supabase = getSupabaseClient()

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'twitter',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      scopes: 'tweet.read users.read offline.access',
    },
  })

  if (error) {
    throw new Error(`Twitter OAuth failed: ${error.message}`)
  }
}

/**
 * Get current authenticated user (client-side)
 */
export async function getCurrentUser(): Promise<ClientAuthResult['user'] | null> {
  try {
    const supabase = getSupabaseClient()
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
 * Logout user (client-side)
 */
export async function signOut(): Promise<boolean> {
  try {
    const supabase = getSupabaseClient()
    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error('Sign out error:', error)
      return false
    }

    return true
  } catch (error) {
    console.error('Error during sign out:', error)
    return false
  }
}

/**
 * Check if user is authenticated (client-side)
 */
export async function isAuthenticated(): Promise<boolean> {
  try {
    const supabase = getSupabaseClient()
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      return false
    }

    return true
  } catch (error) {
    console.error('Error checking authentication:', error)
    return false
  }
}

/**
 * Listen to authentication state changes
 * 
 * @param callback - Function to call when auth state changes
 * @returns Unsubscribe function
 */
export function onAuthStateChange(
  callback: (user: ClientAuthResult['user'] | null) => void
) {
  const supabase = getSupabaseClient()

  const { data: { subscription } } = supabase.auth.onAuthStateChange(
    async (event, session) => {
      if (session?.user) {
        callback({
          id: session.user.id,
          twitter_id: session.user.user_metadata?.provider_id || session.user.id,
          twitter_handle: session.user.user_metadata?.user_name || 
                          session.user.user_metadata?.preferred_username ||
                          'unknown',
          email: session.user.email,
        })
      } else {
        callback(null)
      }
    }
  )

  return () => subscription.unsubscribe()
}

/**
 * Refresh the current session
 */
export async function refreshSession(): Promise<boolean> {
  try {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.auth.refreshSession()

    if (error || !data.session) {
      return false
    }

    return true
  } catch (error) {
    console.error('Error refreshing session:', error)
    return false
  }
}

/**
 * Get session information
 */
export async function getSession() {
  try {
    const supabase = getSupabaseClient()
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      return null
    }

    return {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_at: session.expires_at,
      user: {
        id: session.user.id,
        twitter_id: session.user.user_metadata?.provider_id || session.user.id,
        twitter_handle: session.user.user_metadata?.user_name || 
                        session.user.user_metadata?.preferred_username ||
                        'unknown',
        email: session.user.email,
      },
    }
  } catch (error) {
    console.error('Error getting session:', error)
    return null
  }
}
