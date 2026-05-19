/**
 * SMS Verification Service
 * 
 * Handles phone number verification via SMS using Twilio or Termii.
 * Implements Requirements 1.2, 1.3 from the spec.
 */

/**
 * SMS provider configuration
 */
export interface SMSProviderConfig {
  provider: 'twilio' | 'termii'
  // Twilio config
  twilioAccountSid?: string
  twilioAuthToken?: string
  twilioVerifyServiceSid?: string
  // Termii config
  termiiApiKey?: string
  termiiSenderId?: string
}

/**
 * Verification result
 */
export interface VerificationResult {
  success: boolean
  message: string
  error?: string
}

/**
 * Get SMS provider configuration from environment
 */
export function getSMSProviderConfig(): SMSProviderConfig {
  const provider = (process.env.SMS_PROVIDER || 'twilio') as 'twilio' | 'termii'

  if (provider === 'twilio') {
    const accountSid = process.env.TWILIO_ACCOUNT_SID
    const authToken = process.env.TWILIO_AUTH_TOKEN
    const verifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID

    if (!accountSid || !authToken || !verifyServiceSid) {
      throw new Error('Twilio SMS credentials not configured')
    }

    return {
      provider: 'twilio',
      twilioAccountSid: accountSid,
      twilioAuthToken: authToken,
      twilioVerifyServiceSid: verifyServiceSid,
    }
  } else {
    const apiKey = process.env.TERMII_API_KEY
    const senderId = process.env.TERMII_SENDER_ID || 'XStake'

    if (!apiKey) {
      throw new Error('Termii SMS credentials not configured')
    }

    return {
      provider: 'termii',
      termiiApiKey: apiKey,
      termiiSenderId: senderId,
    }
  }
}

/**
 * Generate a 6-digit verification code
 */
export function generateVerificationCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString()
}

/**
 * Validate Nigerian phone number format
 * Accepts formats: +234XXXXXXXXXX, 234XXXXXXXXXX, 0XXXXXXXXXX
 */
export function validateNigerianPhoneNumber(phoneNumber: string): {
  valid: boolean
  normalized?: string
  error?: string
} {
  // Remove all spaces and dashes
  const cleaned = phoneNumber.replace(/[\s-]/g, '')

  // Check for valid Nigerian phone number patterns
  const patterns = [
    /^\+234[789]\d{9}$/, // +234XXXXXXXXXX
    /^234[789]\d{9}$/, // 234XXXXXXXXXX
    /^0[789]\d{9}$/, // 0XXXXXXXXXX
  ]

  const isValid = patterns.some((pattern) => pattern.test(cleaned))

  if (!isValid) {
    return {
      valid: false,
      error: 'Invalid Nigerian phone number format. Use +234XXXXXXXXXX or 0XXXXXXXXXX',
    }
  }

  // Normalize to international format (+234XXXXXXXXXX)
  let normalized = cleaned
  if (normalized.startsWith('0')) {
    normalized = '+234' + normalized.substring(1)
  } else if (normalized.startsWith('234')) {
    normalized = '+' + normalized
  }

  return {
    valid: true,
    normalized,
  }
}

/**
 * Send verification code via Twilio
 */
async function sendVerificationCodeTwilio(
  phoneNumber: string,
  code: string,
  config: SMSProviderConfig
): Promise<VerificationResult> {
  try {
    const { twilioAccountSid, twilioAuthToken, twilioVerifyServiceSid } = config

    // Use Twilio Verify API
    const url = `https://verify.twilio.com/v2/Services/${twilioVerifyServiceSid}/Verifications`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization:
          'Basic ' +
          Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString('base64'),
      },
      body: new URLSearchParams({
        To: phoneNumber,
        Channel: 'sms',
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      return {
        success: false,
        message: 'Failed to send verification code',
        error: error.message || 'Unknown error',
      }
    }

    return {
      success: true,
      message: 'Verification code sent successfully',
    }
  } catch (error) {
    return {
      success: false,
      message: 'Failed to send verification code',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Send verification code via Termii
 */
async function sendVerificationCodeTermii(
  phoneNumber: string,
  code: string,
  config: SMSProviderConfig
): Promise<VerificationResult> {
  try {
    const { termiiApiKey, termiiSenderId } = config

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
      return {
        success: false,
        message: 'Failed to send verification code',
        error: error.message || 'Unknown error',
      }
    }

    const result = await response.json()

    if (result.message_id) {
      return {
        success: true,
        message: 'Verification code sent successfully',
      }
    } else {
      return {
        success: false,
        message: 'Failed to send verification code',
        error: result.message || 'Unknown error',
      }
    }
  } catch (error) {
    return {
      success: false,
      message: 'Failed to send verification code',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Send verification code to phone number
 * 
 * @param phoneNumber - Phone number to send code to (will be normalized)
 * @returns Verification result
 */
export async function sendVerificationCode(
  phoneNumber: string
): Promise<VerificationResult> {
  // Validate and normalize phone number
  const validation = validateNigerianPhoneNumber(phoneNumber)
  if (!validation.valid) {
    return {
      success: false,
      message: 'Invalid phone number',
      error: validation.error,
    }
  }

  const normalizedPhone = validation.normalized!

  // Generate verification code
  const code = generateVerificationCode()

  // Get SMS provider configuration
  const config = getSMSProviderConfig()

  // Send code based on provider
  if (config.provider === 'twilio') {
    return await sendVerificationCodeTwilio(normalizedPhone, code, config)
  } else {
    return await sendVerificationCodeTermii(normalizedPhone, code, config)
  }
}

/**
 * Verify code via Twilio
 */
async function verifyCodeTwilio(
  phoneNumber: string,
  code: string,
  config: SMSProviderConfig
): Promise<VerificationResult> {
  try {
    const { twilioAccountSid, twilioAuthToken, twilioVerifyServiceSid } = config

    const url = `https://verify.twilio.com/v2/Services/${twilioVerifyServiceSid}/VerificationCheck`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization:
          'Basic ' +
          Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString('base64'),
      },
      body: new URLSearchParams({
        To: phoneNumber,
        Code: code,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      return {
        success: false,
        message: 'Verification failed',
        error: error.message || 'Unknown error',
      }
    }

    const result = await response.json()

    if (result.status === 'approved') {
      return {
        success: true,
        message: 'Phone number verified successfully',
      }
    } else {
      return {
        success: false,
        message: 'Invalid verification code',
        error: 'Code does not match',
      }
    }
  } catch (error) {
    return {
      success: false,
      message: 'Verification failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Verify code via Termii (using in-memory storage for demo)
 * Note: In production, use Redis or database for code storage
 */
const verificationCodes = new Map<
  string,
  { code: string; expiresAt: number }
>()

/**
 * Store verification code (for Termii provider)
 * In production, this should use Redis or database
 */
export function storeVerificationCode(phoneNumber: string, code: string): void {
  const expiresAt = Date.now() + 10 * 60 * 1000 // 10 minutes
  verificationCodes.set(phoneNumber, { code, expiresAt })
}

/**
 * Verify code via Termii (manual verification)
 */
async function verifyCodeTermii(
  phoneNumber: string,
  code: string
): Promise<VerificationResult> {
  const stored = verificationCodes.get(phoneNumber)

  if (!stored) {
    return {
      success: false,
      message: 'No verification code found',
      error: 'Please request a new code',
    }
  }

  if (Date.now() > stored.expiresAt) {
    verificationCodes.delete(phoneNumber)
    return {
      success: false,
      message: 'Verification code expired',
      error: 'Please request a new code',
    }
  }

  if (stored.code !== code) {
    return {
      success: false,
      message: 'Invalid verification code',
      error: 'Code does not match',
    }
  }

  // Code is valid, remove it
  verificationCodes.delete(phoneNumber)

  return {
    success: true,
    message: 'Phone number verified successfully',
  }
}

/**
 * Verify submitted verification code
 * 
 * @param phoneNumber - Phone number to verify (will be normalized)
 * @param code - Verification code submitted by user
 * @returns Verification result
 */
export async function verifyCode(
  phoneNumber: string,
  code: string
): Promise<VerificationResult> {
  // Validate and normalize phone number
  const validation = validateNigerianPhoneNumber(phoneNumber)
  if (!validation.valid) {
    return {
      success: false,
      message: 'Invalid phone number',
      error: validation.error,
    }
  }

  const normalizedPhone = validation.normalized!

  // Get SMS provider configuration
  const config = getSMSProviderConfig()

  // Verify code based on provider
  if (config.provider === 'twilio') {
    return await verifyCodeTwilio(normalizedPhone, code, config)
  } else {
    return await verifyCodeTermii(normalizedPhone, code)
  }
}
