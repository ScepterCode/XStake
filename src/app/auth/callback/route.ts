/**
 * Auth Callback Route Handler - OVERHAULED
 * 
 * Handles OAuth callbacks (Twitter) and email confirmation
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const error = requestUrl.searchParams.get('error')
  const errorDescription = requestUrl.searchParams.get('error_description')

  // Handle OAuth errors
  if (error) {
    console.error('OAuth error:', error, errorDescription)
    return NextResponse.redirect(
      `${requestUrl.origin}/login?error=${encodeURIComponent(error)}`
    )
  }

  // Must have code to proceed
  if (!code) {
    return NextResponse.redirect(
      `${requestUrl.origin}/login?error=missing_code`
    )
  }

  try {
    const supabase = await createClient()

    // Exchange code for session
    const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)

    if (exchangeError) {
      console.error('Code exchange error:', exchangeError)
      return NextResponse.redirect(
        `${requestUrl.origin}/login?error=exchange_failed`
      )
    }

    if (!data.session || !data.user) {
      return NextResponse.redirect(
        `${requestUrl.origin}/login?error=no_session`
      )
    }

    // Check if user profile exists
    const { data: profile } = await supabase
      .from('users')
      .select('id')
      .eq('id', data.user.id)
      .single()

    // Create profile if it doesn't exist (Twitter OAuth users)
    if (!profile) {
      const twitterHandle = data.user.user_metadata?.user_name || 
                            data.user.user_metadata?.preferred_username ||
                            'user'
      const displayName = data.user.user_metadata?.name || 
                          data.user.user_metadata?.full_name ||
                          twitterHandle

      await supabase
        .from('users')
        .insert({
          id: data.user.id,
          twitter_id: data.user.user_metadata?.provider_id,
          twitter_handle: twitterHandle,
          display_name: displayName,
          email: data.user.email,
          account_status: 'active',
        })
    }

    // Success - redirect to dashboard
    return NextResponse.redirect(`${requestUrl.origin}/dashboard`)
  } catch (error) {
    console.error('Callback handler error:', error)
    return NextResponse.redirect(
      `${requestUrl.origin}/login?error=server_error`
    )
  }
}
