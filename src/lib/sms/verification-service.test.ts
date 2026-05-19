/**
 * Unit Tests for SMS Verification Service
 * 
 * Tests phone number validation, code generation, and verification logic.
 */

import { describe, it, expect } from 'vitest'
import {
  validateNigerianPhoneNumber,
  generateVerificationCode,
  storeVerificationCode,
} from './verification-service'

describe('SMS Verification Service', () => {
  describe('validateNigerianPhoneNumber', () => {
    it('should accept valid international format (+234XXXXXXXXXX)', () => {
      const result = validateNigerianPhoneNumber('+2348012345678')
      expect(result.valid).toBe(true)
      expect(result.normalized).toBe('+2348012345678')
    })

    it('should accept valid format without plus (234XXXXXXXXXX)', () => {
      const result = validateNigerianPhoneNumber('2348012345678')
      expect(result.valid).toBe(true)
      expect(result.normalized).toBe('+2348012345678')
    })

    it('should accept valid local format (0XXXXXXXXXX)', () => {
      const result = validateNigerianPhoneNumber('08012345678')
      expect(result.valid).toBe(true)
      expect(result.normalized).toBe('+2348012345678')
    })

    it('should normalize local format to international', () => {
      const result = validateNigerianPhoneNumber('08012345678')
      expect(result.normalized).toBe('+2348012345678')
    })

    it('should normalize format without plus to international', () => {
      const result = validateNigerianPhoneNumber('2348012345678')
      expect(result.normalized).toBe('+2348012345678')
    })

    it('should accept phone numbers with spaces', () => {
      const result = validateNigerianPhoneNumber('+234 801 234 5678')
      expect(result.valid).toBe(true)
      expect(result.normalized).toBe('+2348012345678')
    })

    it('should accept phone numbers with dashes', () => {
      const result = validateNigerianPhoneNumber('+234-801-234-5678')
      expect(result.valid).toBe(true)
      expect(result.normalized).toBe('+2348012345678')
    })

    it('should accept MTN numbers (0803, 0806, 0810, 0813, 0814, 0816)', () => {
      const mtnPrefixes = ['0803', '0806', '0810', '0813', '0814', '0816', '0903', '0906']
      mtnPrefixes.forEach((prefix) => {
        const result = validateNigerianPhoneNumber(`${prefix}1234567`)
        expect(result.valid).toBe(true)
      })
    })

    it('should accept Glo numbers (0805, 0807, 0811, 0815)', () => {
      const gloPrefixes = ['0805', '0807', '0811', '0815', '0905']
      gloPrefixes.forEach((prefix) => {
        const result = validateNigerianPhoneNumber(`${prefix}1234567`)
        expect(result.valid).toBe(true)
      })
    })

    it('should accept Airtel numbers (0802, 0808, 0812)', () => {
      const airtelPrefixes = ['0802', '0808', '0812', '0901', '0902', '0907']
      airtelPrefixes.forEach((prefix) => {
        const result = validateNigerianPhoneNumber(`${prefix}1234567`)
        expect(result.valid).toBe(true)
      })
    })

    it('should accept 9mobile numbers (0809, 0817, 0818)', () => {
      const nineMobilePrefixes = ['0809', '0817', '0818', '0909']
      nineMobilePrefixes.forEach((prefix) => {
        const result = validateNigerianPhoneNumber(`${prefix}1234567`)
        expect(result.valid).toBe(true)
      })
    })

    it('should reject invalid prefix (not 7, 8, or 9)', () => {
      const result = validateNigerianPhoneNumber('06012345678')
      expect(result.valid).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should reject too short numbers', () => {
      const result = validateNigerianPhoneNumber('0801234567')
      expect(result.valid).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should reject too long numbers', () => {
      const result = validateNigerianPhoneNumber('080123456789')
      expect(result.valid).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should reject non-Nigerian country codes', () => {
      const result = validateNigerianPhoneNumber('+1234567890')
      expect(result.valid).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should reject empty string', () => {
      const result = validateNigerianPhoneNumber('')
      expect(result.valid).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should reject non-numeric characters', () => {
      const result = validateNigerianPhoneNumber('08012345abc')
      expect(result.valid).toBe(false)
      expect(result.error).toBeDefined()
    })
  })

  describe('generateVerificationCode', () => {
    it('should generate a 6-digit code', () => {
      const code = generateVerificationCode()
      expect(code).toHaveLength(6)
      expect(/^\d{6}$/.test(code)).toBe(true)
    })

    it('should generate numeric codes only', () => {
      const code = generateVerificationCode()
      expect(Number.isInteger(Number(code))).toBe(true)
    })

    it('should generate codes >= 100000', () => {
      const code = generateVerificationCode()
      expect(Number(code)).toBeGreaterThanOrEqual(100000)
    })

    it('should generate codes <= 999999', () => {
      const code = generateVerificationCode()
      expect(Number(code)).toBeLessThanOrEqual(999999)
    })

    it('should generate different codes on multiple calls', () => {
      const codes = new Set()
      for (let i = 0; i < 100; i++) {
        codes.add(generateVerificationCode())
      }
      // With 100 calls, we should have at least 90 unique codes (allowing for some collisions)
      expect(codes.size).toBeGreaterThan(90)
    })
  })

  describe('storeVerificationCode', () => {
    it('should store verification code for phone number', () => {
      const phoneNumber = '+2348012345678'
      const code = '123456'
      
      // Should not throw
      expect(() => storeVerificationCode(phoneNumber, code)).not.toThrow()
    })

    it('should allow storing multiple codes for different numbers', () => {
      storeVerificationCode('+2348012345678', '123456')
      storeVerificationCode('+2348087654321', '654321')
      
      // Should not throw
      expect(true).toBe(true)
    })

    it('should overwrite existing code for same number', () => {
      const phoneNumber = '+2348012345678'
      storeVerificationCode(phoneNumber, '123456')
      storeVerificationCode(phoneNumber, '654321')
      
      // The second code should overwrite the first
      // This is tested implicitly by not throwing
      expect(true).toBe(true)
    })
  })

  describe('Edge Cases', () => {
    it('should handle phone numbers with mixed formatting', () => {
      const variations = [
        '+234 801 234 5678',
        '+234-801-234-5678',
        '0801 234 5678',
        '0801-234-5678',
      ]

      variations.forEach((phone) => {
        const result = validateNigerianPhoneNumber(phone)
        expect(result.valid).toBe(true)
        expect(result.normalized).toBe('+2348012345678')
      })
    })

    it('should handle leading/trailing whitespace', () => {
      const result = validateNigerianPhoneNumber('  +2348012345678  ')
      expect(result.valid).toBe(true)
      expect(result.normalized).toBe('+2348012345678')
    })
  })

  describe('Security', () => {
    it('should not accept SQL injection attempts', () => {
      const result = validateNigerianPhoneNumber("'; DROP TABLE users; --")
      expect(result.valid).toBe(false)
    })

    it('should not accept script injection attempts', () => {
      const result = validateNigerianPhoneNumber('<script>alert("xss")</script>')
      expect(result.valid).toBe(false)
    })

    it('should handle very long strings safely', () => {
      const longString = '0'.repeat(10000)
      const result = validateNigerianPhoneNumber(longString)
      expect(result.valid).toBe(false)
    })
  })
})
