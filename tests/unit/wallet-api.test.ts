/**
 * Wallet API Unit Tests
 * 
 * Tests for wallet API client functions
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { formatCurrency } from '@/lib/api/wallet';

describe('Wallet API', () => {
  describe('formatCurrency', () => {
    it('should format currency with thousand separators and 2 decimal places', () => {
      expect(formatCurrency(1234.56)).toBe('₦1,234.56');
      expect(formatCurrency(1000)).toBe('₦1,000.00');
      expect(formatCurrency(0)).toBe('₦0.00');
      expect(formatCurrency(999999.99)).toBe('₦999,999.99');
    });

    it('should handle decimal rounding correctly', () => {
      expect(formatCurrency(1234.567)).toBe('₦1,234.57');
      expect(formatCurrency(1234.564)).toBe('₦1,234.56');
    });

    it('should handle negative numbers', () => {
      expect(formatCurrency(-1234.56)).toBe('₦-1,234.56');
    });

    it('should handle very large numbers', () => {
      expect(formatCurrency(1000000)).toBe('₦1,000,000.00');
      expect(formatCurrency(10000000.50)).toBe('₦10,000,000.50');
    });
  });
});
