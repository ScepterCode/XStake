/**
 * Opay Payment Provider Implementation
 * 
 * Integrates with Opay API for Nigerian payment processing
 * Documentation: https://documentation.opayweb.com/
 */

import crypto from 'crypto';
import {
  IPaymentProvider,
  PaymentRequest,
  PaymentResponse,
  PaymentVerification,
  WithdrawalRequest,
  WithdrawalResponse,
  WebhookEvent,
  PaymentProviderConfig,
  PaymentStatus,
} from '../types';

export class OpayProvider implements IPaymentProvider {
  private config: PaymentProviderConfig;
  private baseUrl: string;
  private merchantId: string;

  constructor(config: PaymentProviderConfig) {
    this.config = config;
    this.baseUrl = config.baseUrl || 'https://api.opayweb.com';
    // Extract merchant ID from public key (format: OPAYPUB-{merchantId}-{random})
    this.merchantId = config.publicKey.split('-')[1] || '';
  }

  /**
   * Initialize a payment transaction with Opay
   */
  async initializePayment(request: PaymentRequest): Promise<PaymentResponse> {
    try {
      const reference = request.reference || this.generateReference();
      const timestamp = Date.now().toString();

      const requestData = {
        reference,
        mchShortName: 'XStake',
        productName: 'Wallet Deposit',
        productDesc: 'Add funds to your XStake wallet',
        userPhone: '', // Optional
        userRequestIp: '', // Optional
        amount: {
          total: Math.round(request.amount * 100), // Convert to kobo
          currency: 'NGN',
        },
        callbackUrl: request.returnUrl || '',
        returnUrl: request.returnUrl || '',
        expireAt: timestamp + (30 * 60 * 1000), // 30 minutes expiry
      };

      const signature = this.generateSignature(requestData, timestamp);

      const response = await fetch(`${this.baseUrl}/api/v3/cashier/initialize`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.publicKey}`,
          'MerchantId': this.merchantId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...requestData,
          signature,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.code !== '00000') {
        return {
          success: false,
          reference,
          error: data.message || 'Failed to initialize payment',
        };
      }

      return {
        success: true,
        paymentUrl: data.data.cashierUrl,
        reference: data.data.reference,
        orderNo: data.data.orderNo,
      };
    } catch (error) {
      return {
        success: false,
        reference: request.reference || '',
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * Verify a payment transaction
   */
  async verifyPayment(reference: string): Promise<PaymentVerification> {
    try {
      const timestamp = Date.now().toString();
      const requestData = { reference };
      const signature = this.generateSignature(requestData, timestamp);

      const response = await fetch(
        `${this.baseUrl}/api/v3/cashier/status`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.config.publicKey}`,
            'MerchantId': this.merchantId,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            reference,
            signature,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || data.code !== '00000') {
        return {
          success: false,
          status: 'failed',
          amount: 0,
          reference,
          error: data.message || 'Failed to verify payment',
        };
      }

      const transaction = data.data;
      const status = this.mapOpayStatus(transaction.status);

      return {
        success: transaction.status === 'SUCCESS',
        status,
        amount: transaction.amount.total / 100, // Convert from kobo to NGN
        reference: transaction.reference,
        paidAt: transaction.payTime ? new Date(transaction.payTime) : undefined,
        channel: transaction.payMethod,
        currency: transaction.amount.currency,
        metadata: transaction,
      };
    } catch (error) {
      return {
        success: false,
        status: 'failed',
        amount: 0,
        reference,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * Process a withdrawal/transfer
   */
  async processWithdrawal(request: WithdrawalRequest): Promise<WithdrawalResponse> {
    try {
      const reference = request.reference || this.generateReference();
      const timestamp = Date.now().toString();

      const requestData = {
        reference,
        amount: {
          total: Math.round(request.amount * 100), // Convert to kobo
          currency: 'NGN',
        },
        receiver: {
          bankAccountNumber: request.bankAccount.accountNumber,
          bankCode: request.bankAccount.bankCode,
          name: request.bankAccount.accountName,
        },
        reason: request.narration || 'Withdrawal from XStake wallet',
      };

      const signature = this.generateSignature(requestData, timestamp);

      const response = await fetch(`${this.baseUrl}/api/v3/transfer/toBank`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'MerchantId': this.merchantId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...requestData,
          signature,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.code !== '00000') {
        return {
          success: false,
          reference,
          status: 'failed',
          error: data.message || 'Failed to initiate transfer',
        };
      }

      return {
        success: true,
        reference: data.data.reference,
        orderNo: data.data.orderNo,
        status: this.mapOpayStatus(data.data.status),
        estimatedCompletion: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      };
    } catch (error) {
      return {
        success: false,
        reference: request.reference || '',
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  /**
   * Verify webhook signature
   */
  async verifyWebhook(event: WebhookEvent): Promise<boolean> {
    try {
      if (!this.config.webhookSecret || !event.signature) {
        return false;
      }

      // Opay uses HMAC-SHA512 for webhook signatures
      const hash = crypto
        .createHmac('sha512', this.config.webhookSecret)
        .update(JSON.stringify(event.data))
        .digest('hex');

      return hash === event.signature;
    } catch (error) {
      console.error('Webhook verification error:', error);
      return false;
    }
  }

  /**
   * Get list of supported banks
   */
  async getBanks(): Promise<Array<{ code: string; name: string }>> {
    try {
      const response = await fetch(`${this.baseUrl}/api/v3/banks/ng`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.config.publicKey}`,
          'MerchantId': this.merchantId,
        },
      });

      const data = await response.json();

      if (!response.ok || data.code !== '00000') {
        throw new Error(data.message || 'Failed to fetch banks');
      }

      return data.data.map((bank: { bankCode: string; bankName: string }) => ({
        code: bank.bankCode,
        name: bank.bankName,
      }));
    } catch (error) {
      console.error('Error fetching banks:', error);
      return [];
    }
  }

  /**
   * Resolve bank account details
   */
  async resolveAccountNumber(
    accountNumber: string,
    bankCode: string
  ): Promise<{
    accountNumber: string;
    accountName: string;
    bankCode: string;
  }> {
    try {
      const timestamp = Date.now().toString();
      const requestData = {
        bankAccountNumber: accountNumber,
        bankCode,
      };
      const signature = this.generateSignature(requestData, timestamp);

      const response = await fetch(`${this.baseUrl}/api/v3/banks/account/verify`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.publicKey}`,
          'MerchantId': this.merchantId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...requestData,
          signature,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.code !== '00000') {
        throw new Error(data.message || 'Failed to resolve account');
      }

      return {
        accountNumber: data.data.bankAccountNumber,
        accountName: data.data.accountName,
        bankCode,
      };
    } catch (error) {
      throw new Error(
        error instanceof Error ? error.message : 'Failed to resolve account'
      );
    }
  }

  /**
   * Generate a unique reference
   */
  private generateReference(): string {
    return `XSTAKE_OPAY_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  /**
   * Generate signature for Opay API requests
   */
  private generateSignature(data: unknown, timestamp: string): string {
    const dataString = JSON.stringify(data);
    const signatureString = `${dataString}${timestamp}${this.config.secretKey}`;
    
    return crypto
      .createHash('sha512')
      .update(signatureString)
      .digest('hex');
  }

  /**
   * Map Opay status to internal status
   */
  private mapOpayStatus(status: string): PaymentStatus {
    const statusMap: Record<string, PaymentStatus> = {
      'SUCCESS': 'completed',
      'FAIL': 'failed',
      'PENDING': 'pending',
      'PROCESSING': 'processing',
      'CLOSE': 'cancelled',
      'INITIAL': 'pending',
    };

    return statusMap[status.toUpperCase()] || 'pending';
  }
}
