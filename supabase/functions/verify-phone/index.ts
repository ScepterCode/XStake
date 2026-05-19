/**
 * Phone Verification Edge Function
 * 
 * Handles phone number verification via SMS.
 * Endpoints:
 * - POST /send-code: Send verification code to phone number
 * - POST /verify-code: Verify submitted code and update user profile
 */

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'
import { errorResponse, successResponse } from '../_shared/response.ts'

// SMS Provider Configuration
interface SMSConfig {
  provider: 'twilio' | 'termii'
  twilioAccountSid?: string
  twilioAuthToken?: string
  twilioVerifyServiceSid?: string
  termiiApiKey?: string
  termiiSenderId?: string
}

// In-memory storage for verification codes (Termii only)
// In production, use Redis or Supabase for persistence
const verificationCodes = new Map<string, { code: string; expiresAt: number }>()

/**
 * Get SMS provider configuration
 */
function getSMSConfig(): SMSConfig {
  const provider = (Deno.env.get('SMS_PROVIDER') || 'twilio') as 'twilio' | 'termii'

  if (provider === 'twilio') {
    return {
      provider: 'twilio',
      twilioAccountSid: Deno.env.get('TWILIO_ACCOUNT_SID'),
      twilioAuthToken: Deno.env.get('TWILIO_AUTH_TOKEN'),
      twilioVerifyServiceSid: Deno.env.get('TWILIO_VERIFY_SERVICE_SID'),
    }
  } else {
    return {
      provider: 'termii',
      termiiApiKey: Deno.env.get('TERMII_API_KEY'),
      termiiSenderId: Deno.env.get('TERMII_SENDER_ID') || 'XStake',
    }
  }
}

/**
 * Validate Nigerian phone number
 */
function validateNigerianPhoneNumber(phoneNumber: string): {
  valid: boolean
  normalized?: string
  error?: string
} {
  const cleaned = phoneNumber.replace(/[\s-]/g, '')

  const patterns = [
    /^\+234[789]\d{9}$/,
    /^234[789]\d{9}$/,
    /^0[789]\d{9}$/,
  ]

  const isValid = patterns.some((pattern) => pattern.test(cleaned))

  if (!isValid) {
    return {
      valid: false,
      error: 'Invalid Nigerian phone number format',
    }
  }

  let normalized = cleaned
  if (normalized.startsWith('0')) {
    normalized = '+234' + normalized.substring(1)
  } else if (normalized.startsWith('234')) {
    normalized = '+' + normalized
  }

  return { valid: true, normalized }
}

/**
 * Generate 6-digit verification code
 */
function generateVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

/**
 * Send verification code via Twilio
 */
async function sendCodeTwilio(phoneNumber: string, config: SMSConfig): Promise<Response> {
  const { twilioAccountSid, twilioAuthToken, twilioVerifyServiceSid } = config

  if (!twilioAccountSid || !twilioAuthToken || !twilioVerifyServiceSid) {
    return errorResponse('TWILIO_NOT_CONFIGURED', 'Twilio credentials not configured', 500)
  }

  const url = `https://verify.twilio.com/v2/Services/${twilioVerifyServiceSid}/Verifications`

  const auth = btoa(`${twilioAccountSid}:${twilioAuthToken}`)

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${auth}`,
    },
    body: new URLSearchParams({
      To: phoneNumber,
      Channel: 'sms',
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    return errorResponse('SMS_SEND_FAILED', error.message || 'Failed to send code', response.status)
  }

  return successResponse({
    message: 'Verification code sent successfully',
    phoneNumber,
  }, 200)
}

/**
 * Send verification code via Termii
 */
async function sendCodeTermii(
  phoneNumber: string,
  code: string,
  config: SMSConfig
): Promise<Response> {
  const { termiiApiKey, termiiSenderId } = config

  if (!termiiApiKey) {
    return errorResponse('TERMII_NOT_CONFIGURED', 'Termii API key not configured', 500)
  }

  const url = 'https://api.ng.termii.com/api/sms/send'

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: phoneNumber,
      from: termiiSenderId,
      sms: `Your XStake verification code is: ${code}. Valid for 10 minutes.`,
      type: 'plain',
      channel: 'generic',
      api_key: termiiApiKey,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    return errorResponse('SMS_SEND_FAILED', error.message || 'Failed to send code', response.status)
  }

  const result = await response.json()

  if (!result.message_id) {
    return errorResponse('SMS_SEND_FAILED', result.message || 'Failed to send code', 400)
  }

  // Store code for verification
  verificationCodes.set(phoneNumber, {
    code,
    expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
  })

  return successResponse({
    message: 'Verification code sent successfully',
    phoneNumber,
  }, 200)
}

/**
 * Verify code via Twilio
 */
async function verifyCodeTwilio(
  phoneNumber: string,
  code: string,
  config: SMSConfig
): Promise<{ success: boolean; error?: string }> {
  const { twilioAccountSid, twilioAuthToken, twilioVerifyServiceSid } = config

  if (!twilioAccountSid || !twilioAuthToken || !twilioVerifyServiceSid) {
    return { success: false, error: 'Twilio credentials not configured' }
  }

  const url = `https://verify.twilio.com/v2/Services/${twilioVerifyServiceSid}/VerificationCheck`

  const auth = btoa(`${twilioAccountSid}:${twilioAuthToken}`)

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${auth}`,
    },
    body: new URLSearchParams({
      To: phoneNumber,
      Code: code,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    return { success: false, error: error.message || 'Verification failed' }
  }

  const result = await response.json()

  if (result.status === 'approved') {
    return { success: true }
  } else {
    return { success: false, error: 'Invalid verification code' }
  }
}

/**
 * Verify code via Termii (manual verification)
 */
function verifyCodeTermii(
  phoneNumber: string,
  code: string
): { success: boolean; error?: string } {
  const stored = verificationCodes.get(phoneNumber)

  if (!stored) {
    return { success: false, error: 'No verification code found' }
  }

  if (Date.now() > stored.expiresAt) {
    verificationCodes.delete(phoneNumber)
    return { success: false, error: 'Verification code expired' }
  }

  if (stored.code !== code) {
    return { success: false, error: 'Invalid verification code' }
  }

  verificationCodes.delete(phoneNumber)
  return { success: true }
}

/**
 * Handle send-code request
 */
async function handleSendCode(req: Request): Promise<Response> {
  try {
    const { phoneNumber, userId } = await req.json()

    if (!phoneNumber || !userId) {
      return errorResponse('VALIDATION_ERROR', 'Phone number and user ID are required', 400)
    }

    // Validate phone number
    const validation = validateNigerianPhoneNumber(phoneNumber)
    if (!validation.valid) {
      return errorResponse('VALIDATION_ERROR', validation.error || 'Invalid phone number', 400)
    }

    const normalizedPhone = validation.normalized!

    // Check if phone number is already verified by another user
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    const { data: existingUser } = await supabase
      .from('users')
      .select('id, phone_verified')
      .eq('phone_number', normalizedPhone)
      .neq('id', userId)
      .single()

    if (existingUser && existingUser.phone_verified) {
      return errorResponse('PHONE_ALREADY_REGISTERED', 'Phone number already registered to another account', 409)
    }

    // Get SMS configuration
    const config = getSMSConfig()

    // Send code based on provider
    if (config.provider === 'twilio') {
      return await sendCodeTwilio(normalizedPhone, config)
    } else {
      const code = generateVerificationCode()
      return await sendCodeTermii(normalizedPhone, code, config)
    }
  } catch (error) {
    console.error('Send code error:', error)
    return errorResponse(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Internal server error',
      500
    )
  }
}

/**
 * Handle verify-code request
 */
async function handleVerifyCode(req: Request): Promise<Response> {
  try {
    const { phoneNumber, code, userId } = await req.json()

    if (!phoneNumber || !code || !userId) {
      return errorResponse('VALIDATION_ERROR', 'Phone number, code, and user ID are required', 400)
    }

    // Validate phone number
    const validation = validateNigerianPhoneNumber(phoneNumber)
    if (!validation.valid) {
      return errorResponse('VALIDATION_ERROR', validation.error || 'Invalid phone number', 400)
    }

    const normalizedPhone = validation.normalized!

    // Get SMS configuration
    const config = getSMSConfig()

    // Verify code based on provider
    let verificationResult: { success: boolean; error?: string }

    if (config.provider === 'twilio') {
      verificationResult = await verifyCodeTwilio(normalizedPhone, code, config)
    } else {
      verificationResult = verifyCodeTermii(normalizedPhone, code)
    }

    if (!verificationResult.success) {
      return errorResponse(
        'VERIFICATION_FAILED',
        verificationResult.error || 'Verification failed',
        400
      )
    }

    // Update user profile with verified phone number
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    const { error: updateError } = await supabase
      .from('users')
      .update({
        phone_number: normalizedPhone,
        phone_verified: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)

    if (updateError) {
      console.error('Database update error:', updateError)
      return errorResponse('DATABASE_ERROR', 'Failed to update user profile', 500)
    }

    return successResponse({
      message: 'Phone number verified successfully',
      phoneNumber: normalizedPhone,
      verified: true,
    }, 200)
  } catch (error) {
    console.error('Verify code error:', error)
    return errorResponse(
      'INTERNAL_ERROR',
      error instanceof Error ? error.message : 'Internal server error',
      500
    )
  }
}

/**
 * Main handler
 */
Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const path = url.pathname

    if (path.endsWith('/send-code') && req.method === 'POST') {
      const response = await handleSendCode(req)
      return new Response(response.body, {
        status: response.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    } else if (path.endsWith('/verify-code') && req.method === 'POST') {
      const response = await handleVerifyCode(req)
      return new Response(response.body, {
        status: response.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    } else {
      return errorResponse('NOT_FOUND', 'Not found', 404)
    }
  } catch (error) {
    console.error('Handler error:', error)
    return errorResponse('INTERNAL_ERROR', 'Internal server error', 500)
  }
})
