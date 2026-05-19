/**
 * Phone Verification API Client
 * 
 * Client-side wrapper for phone verification Edge Functions.
 * Implements Requirements 1.2, 1.3 from the spec.
 */

export interface PhoneVerificationResponse {
  success: boolean
  message: string
  error?: string
  phoneNumber?: string
  verified?: boolean
}

/**
 * Send verification code to phone number
 * 
 * @param phoneNumber - Phone number to verify
 * @param userId - User ID from Supabase Auth
 * @returns Verification response
 */
export async function sendVerificationCode(
  phoneNumber: string,
  userId: string
): Promise<PhoneVerificationResponse> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/verify-phone/send-code`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          phoneNumber,
          userId,
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: 'Failed to send verification code',
        error: data.error || 'Unknown error',
      }
    }

    return {
      success: true,
      message: data.message || 'Verification code sent',
      phoneNumber: data.phoneNumber,
    }
  } catch (error) {
    return {
      success: false,
      message: 'Network error',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Verify submitted verification code
 * 
 * @param phoneNumber - Phone number being verified
 * @param code - 6-digit verification code
 * @param userId - User ID from Supabase Auth
 * @returns Verification response
 */
export async function verifyPhoneCode(
  phoneNumber: string,
  code: string,
  userId: string
): Promise<PhoneVerificationResponse> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/verify-phone/verify-code`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          phoneNumber,
          code,
          userId,
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: 'Verification failed',
        error: data.error || 'Invalid code',
      }
    }

    return {
      success: true,
      message: data.message || 'Phone verified successfully',
      phoneNumber: data.phoneNumber,
      verified: data.verified,
    }
  } catch (error) {
    return {
      success: false,
      message: 'Network error',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Check if user's phone is verified
 * 
 * @param userId - User ID from Supabase Auth
 * @returns True if phone is verified
 */
export async function isPhoneVerified(userId: string): Promise<boolean> {
  try {
    const { createBrowserClient } = await import('@supabase/ssr')
    
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const { data, error } = await supabase
      .from('users')
      .select('phone_verified')
      .eq('id', userId)
      .single()

    if (error || !data) {
      return false
    }

    return data.phone_verified === true
  } catch (error) {
    console.error('Error checking phone verification:', error)
    return false
  }
}
