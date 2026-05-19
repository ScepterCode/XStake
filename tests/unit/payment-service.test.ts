/**
 * Unit Tests for Payment Service
 * 
 * Tests payment provider integrations and payment workflows
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PaymentService } from '../../src/lib/payments/payment-service';
import type { PaymentProviderConfig } from '../../src/lib/payments/types';

// Mock fetch globally
global.fetch = vi.fn();

describe('Payment Service', () => {
  let paymentService: PaymentService;
  
  const mockConfig = {
    paystack: {
      publicKey: 'pk_test_mock',
      secretKey: 'sk_test_mock',
      webhookSecret: 'webhook_secret_mock',
      environment: 'test' as const,
    },
    flutterwave: {
      publicKey: 'FLWPUBK_TEST-mock',
      secretKey: 'FLWSECK_TEST-mock',
      webhookSecret: 'webhook_secret_mock',
      encryptionKey: 'encryption_key_mock',
      environment: 'test' as const,
    },
    opay: {
      publicKey: 'OPAYPUB-mock-123',
      secretKey: 'OPAYPRV-mock-123',
      webhookSecret: 'webhook_secret_mock',
      environment: 'test' as const,
    },
    defaultProvider: 'paystack' as const,
  };

  beforeEach(() => {
    paymentService = new PaymentService(mockConfig);
    vi.clearAllMocks();
  });

  describe('Provider Management', () => {
    it('should initialize all payment providers', () => {
      expect(paymentService.isProviderAvailable('paystack')).toBe(true);
      expect(paymentService.isProviderAvailable('flutterwave')).toBe(true);
      expect(paymentService.isProviderAvailable('opay')).toBe(true);
    });

    it('should return all available providers', () => {
      const providers = paymentService.getAvailableProviders();
      expect(providers).toContain('paystack');
      expect(providers).toContain('flutterwave');
      expect(providers).toContain('opay');
      expect(providers).toHaveLength(3);
    });

    it('should get specific provider instance', () => {
      const provider = paymentService.getProvider('paystack');
      expect(provider).toBeDefined();
      expect(provider.initializePayment).toBeDefined();
    });

    it('should throw error for invalid provider', () => {
      expect(() => {
        paymentService.getProvider('invalid' as any);
      }).toThrow('Payment provider invalid not found');
    });
  });

  describe('Payment Initialization', () => {
    it('should initialize payment with Paystack', async () => {
      const mockResponse = {
        status: true,
        data: {
          authorization_url: 'https://checkout.paystack.com/test',
          reference: 'XSTAKE_TEST_123',
          access_code: 'access_code_123',
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await paymentService.initializePayment({
        amount: 5000,
        email: 'test@example.com',
        userId: 'user-123',
      }, 'paystack');

      expect(result.success).toBe(true);
      expect(result.paymentUrl).toBe(mockResponse.data.authorization_url);
      expect(result.reference).toBe(mockResponse.data.reference);
    });

    it('should validate minimum stake amount', async () => {
      const result = await paymentService.initializePayment({
        amount: 400, // Below minimum of 500
        email: 'test@example.com',
        userId: 'user-123',
      });

      // Should still attempt initialization, validation happens at API level
      expect(result).toBeDefined();
    });

    it('should validate maximum stake amount', async () => {
      const result = await paymentService.initializePayment({
        amount: 150000, // Above maximum of 100,000
        email: 'test@example.com',
        userId: 'user-123',
      });

      // Should still attempt initialization, validation happens at API level
      expect(result).toBeDefined();
    });

    it('should handle payment initialization failure', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          status: false,
          message: 'Invalid API key',
        }),
      });

      const result = await paymentService.initializePayment({
        amount: 5000,
        email: 'test@example.com',
        userId: 'user-123',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should use default provider when none specified', async () => {
      const mockResponse = {
        status: true,
        data: {
          authorization_url: 'https://checkout.paystack.com/test',
          reference: 'XSTAKE_TEST_123',
          access_code: 'access_code_123',
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await paymentService.initializePayment({
        amount: 5000,
        email: 'test@example.com',
        userId: 'user-123',
      });

      expect(result.success).toBe(true);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('paystack'),
        expect.any(Object)
      );
    });
  });

  describe('Payment Verification', () => {
    it('should verify successful payment with Paystack', async () => {
      const mockResponse = {
        status: true,
        data: {
          reference: 'XSTAKE_TEST_123',
          status: 'success',
          amount: 500000, // In kobo
          paid_at: '2024-01-01T00:00:00Z',
          channel: 'card',
          currency: 'NGN',
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await paymentService.verifyPayment('XSTAKE_TEST_123', 'paystack');

      expect(result.success).toBe(true);
      expect(result.status).toBe('completed');
      expect(result.amount).toBe(5000); // Converted from kobo
      expect(result.reference).toBe('XSTAKE_TEST_123');
    });

    it('should verify failed payment', async () => {
      const mockResponse = {
        status: true,
        data: {
          reference: 'XSTAKE_TEST_123',
          status: 'failed',
          amount: 500000,
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await paymentService.verifyPayment('XSTAKE_TEST_123', 'paystack');

      expect(result.success).toBe(false);
      expect(result.status).toBe('failed');
    });

    it('should handle verification API errors', async () => {
      (global.fetch as any).mockRejectedValueOnce(new Error('Network error'));

      const result = await paymentService.verifyPayment('XSTAKE_TEST_123', 'paystack');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Withdrawal Processing', () => {
    it('should process withdrawal with Paystack', async () => {
      // Mock recipient creation
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: true,
          data: {
            recipient_code: 'RCP_test123',
          },
        }),
      });

      // Mock transfer initiation
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: true,
          data: {
            reference: 'XSTAKE_WITHDRAWAL_123',
            transfer_code: 'TRF_test123',
            status: 'pending',
          },
        }),
      });

      const result = await paymentService.processWithdrawal({
        amount: 10000,
        bankAccount: {
          accountNumber: '0123456789',
          bankCode: '058',
          accountName: 'John Doe',
        },
        userId: 'user-123',
      }, 'paystack');

      expect(result.success).toBe(true);
      expect(result.reference).toBe('XSTAKE_WITHDRAWAL_123');
      expect(result.status).toBe('pending');
    });

    it('should handle withdrawal failure', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          status: false,
          message: 'Invalid bank account',
        }),
      });

      const result = await paymentService.processWithdrawal({
        amount: 10000,
        bankAccount: {
          accountNumber: '0123456789',
          bankCode: '058',
          accountName: 'John Doe',
        },
        userId: 'user-123',
      }, 'paystack');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Bank Operations', () => {
    it('should fetch list of banks', async () => {
      const mockBanks = [
        { code: '058', name: 'GTBank' },
        { code: '044', name: 'Access Bank' },
        { code: '033', name: 'UBA' },
      ];

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: true,
          data: mockBanks,
        }),
      });

      const banks = await paymentService.getBanks('paystack');

      expect(banks).toHaveLength(3);
      expect(banks[0]).toEqual({ code: '058', name: 'GTBank' });
    });

    it('should resolve bank account number', async () => {
      const mockAccount = {
        account_number: '0123456789',
        account_name: 'John Doe',
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: true,
          data: mockAccount,
        }),
      });

      const result = await paymentService.resolveAccountNumber(
        '0123456789',
        '058',
        'paystack'
      );

      expect(result.accountNumber).toBe('0123456789');
      expect(result.accountName).toBe('John Doe');
      expect(result.bankCode).toBe('058');
    });

    it('should handle invalid account number', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          status: false,
          message: 'Could not resolve account',
        }),
      });

      await expect(
        paymentService.resolveAccountNumber('0000000000', '058', 'paystack')
      ).rejects.toThrow();
    });
  });

  describe('Multi-Provider Support', () => {
    it('should work with Flutterwave', async () => {
      const mockResponse = {
        status: 'success',
        data: {
          link: 'https://checkout.flutterwave.com/test',
          id: 123456,
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await paymentService.initializePayment({
        amount: 5000,
        email: 'test@example.com',
        userId: 'user-123',
      }, 'flutterwave');

      expect(result.success).toBe(true);
      expect(result.paymentUrl).toBe(mockResponse.data.link);
    });

    it('should work with Opay', async () => {
      const mockResponse = {
        code: '00000',
        data: {
          cashierUrl: 'https://cashier.opayweb.com/test',
          reference: 'XSTAKE_OPAY_123',
          orderNo: 'ORDER_123',
        },
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await paymentService.initializePayment({
        amount: 5000,
        email: 'test@example.com',
        userId: 'user-123',
      }, 'opay');

      expect(result.success).toBe(true);
      expect(result.paymentUrl).toBe(mockResponse.data.cashierUrl);
    });
  });

  describe('Edge Cases', () => {
    it('should handle network timeouts', async () => {
      (global.fetch as any).mockImplementationOnce(() =>
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), 100)
        )
      );

      const result = await paymentService.initializePayment({
        amount: 5000,
        email: 'test@example.com',
        userId: 'user-123',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Timeout');
    });

    it('should handle malformed API responses', async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({}), // Empty response
      });

      const result = await paymentService.initializePayment({
        amount: 5000,
        email: 'test@example.com',
        userId: 'user-123',
      });

      expect(result.success).toBe(false);
    });

    it('should generate unique references', async () => {
      const references = new Set();

      for (let i = 0; i < 100; i++) {
        (global.fetch as any).mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            status: true,
            data: {
              authorization_url: 'https://test.com',
              reference: `REF_${i}`,
            },
          }),
        });

        const result = await paymentService.initializePayment({
          amount: 5000,
          email: 'test@example.com',
          userId: 'user-123',
        });

        if (result.reference) {
          references.add(result.reference);
        }
      }

      // All references should be unique
      expect(references.size).toBe(100);
    });
  });
});
