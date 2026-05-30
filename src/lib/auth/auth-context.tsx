/**
 * Authentication Context Provider - OVERHAULED
 * 
 * Clean Supabase-based authentication
 */

'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { User, Session } from '@supabase/supabase-js'
import type { UserProfile } from '@/lib/api/user-profile'

interface AuthContextType {
  user: User | null
  session: Session | null
  profile: UserProfile | null
  loading: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  // Fetch user profile when user changes
  useEffect(() => {
    if (!user) {
      setProfile(null)
      return
    }

    const fetchProfile = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', user.id)
          .single()

        if (!error && data) {
          setProfile(data as UserProfile)
        } else if (error) {
          // CRITICAL FIX: Handle missing user record gracefully
          console.warn('User profile not found, creating placeholder:', error.message)
          // Set a minimal profile to prevent crashes
          setProfile({
            id: user.id,
            twitter_handle: user.user_metadata?.user_name || user.email?.split('@')[0] || 'user',
            display_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
            phone_number: user.phone || null,
            phone_verified: false,
            reputation_score: 100,
            is_umpire: false,
            umpire_verified: false,
            total_bets_created: 0,
            total_bets_won: 0,
            total_amount_won: 0,
            account_status: 'active',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          } as UserProfile)
        }
      } catch (err) {
        console.error('Error fetching profile:', err)
        // Set minimal profile on error
        setProfile({
          id: user.id,
          twitter_handle: user.user_metadata?.user_name || user.email?.split('@')[0] || 'user',
          display_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
          phone_number: user.phone || null,
          phone_verified: false,
          reputation_score: 100,
          is_umpire: false,
          umpire_verified: false,
          total_bets_created: 0,
          total_bets_won: 0,
          total_amount_won: 0,
          account_status: 'active',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        } as UserProfile)
      }
    }

    fetchProfile()
  }, [user])

  useEffect(() => {
    // Create client once and reuse it
    const supabase = createClient()
    let mounted = true
    let timeoutId: NodeJS.Timeout | null = null
    let lastSessionUpdate = 0
    
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        setSession(session)
        setUser(session?.user ?? null)
        setLoading(false)
        lastSessionUpdate = Date.now()
      }
    })

    // Listen for auth changes - only update on actual auth events
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Ignore TOKEN_REFRESHED events to prevent refresh loops
      // Only respond to actual auth state changes
      if (event === 'TOKEN_REFRESHED') {
        return
      }
      
      // Prevent updates that happen too quickly (< 500ms apart)
      const now = Date.now()
      if (now - lastSessionUpdate < 500) {
        return
      }
      
      // Clear any pending updates
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
      
      // Debounce state updates to prevent rapid firing
      timeoutId = setTimeout(() => {
        if (mounted) {
          setSession(session)
          setUser(session?.user ?? null)
          setLoading(false)
          lastSessionUpdate = Date.now()
        }
      }, 100)
    })

    return () => {
      mounted = false
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
      subscription.unsubscribe()
    }
  }, []) // Empty deps - only run once on mount

  const signOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    setUser(null)
    setSession(null)
    setProfile(null)
    window.location.href = '/login'
  }

  const value: AuthContextType = {
    user,
    session,
    profile,
    loading,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
