import { createClient } from './server'

/**
 * Security configuration for XStake platform
 * Implements AES-256 encryption requirements and security policies
 */

export interface SecurityConfig {
  // Encryption settings (Requirements 13.1)
  encryptionAlgorithm: 'AES-256'
  keyRotationInterval: number // days
  
  // Authentication settings (Requirements 1.5, 1.6, 13.2)
  sessionTimeout: number // minutes
  maxConcurrentSessions: number
  twoFactorThreshold: number // NGN amount
  
  // Rate limiting
  rateLimits: {
    authentication: string
    betCreation: string
    walletOperations: string
    generalAPI: string
  }
}

export const securityConfig: SecurityConfig = {
  encryptionAlgorithm: 'AES-256',
  keyRotationInterval: 90, // 90 days
  
  sessionTimeout: 15, // 15 minutes for access tokens
  maxConcurrentSessions: 3,
  twoFactorThreshold: 10000, // 10,000 NGN
  
  rateLimits: {
    authentication: '5 requests per minute',
    betCreation: '10 requests per hour',
    walletOperations: '20 requests per hour',
    generalAPI: '100 requests per minute'
  }
}

/**
 * Validates user authentication and session
 */
export async function validateUserSession() {
  const supabase = await createClient()
  
  const { data: { user }, error } = await supabase.auth.getUser()
  
  if (error || !user) {
    throw new Error('Authentication required')
  }
  
  return user
}

/**
 * Checks if user has required verification for betting operations
 */
export async function validateBettingEligibility(userId: string) {
  const supabase = await createClient()
  
  const { data: user, error } = await supabase
    .from('users')
    .select('phone_verified, account_status')
    .eq('id', userId)
    .single()
  
  if (error || !user) {
    throw new Error('User not found')
  }
  
  if (!user.phone_verified) {
    throw new Error('Phone verification required for betting')
  }
  
  if (user.account_status !== 'active') {
    throw new Error('Account not active for betting')
  }
  
  return true
}

/**
 * Validates transaction amount for 2FA requirements
 */
export function requiresTwoFactor(amount: number): boolean {
  return amount > securityConfig.twoFactorThreshold
}

/**
 * Audit log function for security events
 */
export async function logSecurityEvent(
  userId: string,
  eventType: string,
  details: Record<string, any>
) {
  const supabase = await createClient()
  
  // Log to a security_audit table (to be created in future migration)
  console.log('Security Event:', {
    userId,
    eventType,
    details,
    timestamp: new Date().toISOString()
  })
  
  // In production, this would write to a dedicated audit table
  // and potentially send alerts for critical events
}

/**
 * Data encryption utilities (placeholder for AES-256 implementation)
 */
export class DataEncryption {
  static async encrypt(data: string): Promise<string> {
    // Placeholder - in production, implement AES-256 encryption
    // This would use a proper encryption library like crypto-js or node:crypto
    return Buffer.from(data).toString('base64')
  }
  
  static async decrypt(encryptedData: string): Promise<string> {
    // Placeholder - in production, implement AES-256 decryption
    return Buffer.from(encryptedData, 'base64').toString()
  }
}

/**
 * PCI DSS compliance helpers for payment data
 */
export class PaymentSecurity {
  static sanitizePaymentData(paymentData: any) {
    // Remove sensitive payment information before logging
    const sanitized = { ...paymentData }
    delete sanitized.cardNumber
    delete sanitized.cvv
    delete sanitized.pin
    return sanitized
  }
  
  static validatePaymentProvider(provider: string): boolean {
    const allowedProviders = ['paystack', 'flutterwave', 'opay']
    return allowedProviders.includes(provider.toLowerCase())
  }
}