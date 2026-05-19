/**
 * Paystack Payment Provider Implementation
 * 
 * Integrates with Paystack API for Nigerian payment processing
 * Documentation: https://paystack.com/docs/api/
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

export class PaystackProvider implements IPaymentProvider {
  private config: PaymentProviderConfig;
  private baseUrl: string;

  constructor(config: PaymentProviderConfig) {
    this.config = config;
    this.baseUrl = config.baseUrl || 'https://api.paystack.co';
  }

  /**
   * Initialize a payment transaction with Paystack
   */
  async initializePayment(request: PaymentRequest): Promise<PaymentResponse> {
    try {
      const reference = request.reference || this.generateReference();
      
      const response = await fetch(`${this.baseUrl}/transaction/initialize`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: request.email,
          amount: Math.round(request.amount * 100), // Convert to kobo
          reference,
          callback_url: request.returnUrl,
          metadata: {
            userId: request.userId,
            ...request.metadata,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.status) {
        return {
          success: false,
          reference,
          error: data.message || 'Failed to initialize payment',
        };
      }

      return {
        success: true,
        paymentUrl: data.data.authorization_url,
        reference: data.data.reference,
        accessCode: data.data.access_code,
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
      const response = await fetch(
        `${this.baseUrl}/transaction/verify/${reference}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${this.config.secretKey}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.status) {
        return {
          success: false,
          status: 'failed',
          amount: 0,
          reference,
          error: data.message || 'Failed to verify payment',
        };
      }

      const transaction = data.data;
      const status = this.mapPaystackStatus(transaction.status);

      return {
        success: transaction.status === 'success',
        status,
        amount: transaction.amount / 100, // Convert from kobo to NGN
        reference: transaction.reference,
        paidAt: transaction.paid_at ? new Date(transaction.paid_at) : undefined,
        channel: transaction.channel,
        currency: transaction.currency,
        metadata: transaction.metadata,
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

      // First, create a transfer recipient
      const recipientResponse = await fetch(`${this.baseUrl}/transferrecipient`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'nuban',
          name: request.bankAccount.accountName,
          account_number: request.bankAccount.accountNumber,
          bank_code: request.bankAccount.bankCode,
          currency: 'NGN',
        }),
      });

      const recipientData = await recipientResponse.json();

      if (!recipientResponse.ok || !recipientData.status) {
        return {
          success: false,
          reference,
          status: 'failed',
          error: recipientData.message || 'Failed to create transfer recipient',
        };
      }

      // Initiate the transfer
      const transferResponse = await fetch(`${this.baseUrl}/transfer`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          source: 'balance',
          amount: Math.round(request.amount * 100), // Convert to kobo
          reference,
          recipient: recipientData.data.recipient_code,
          reason: request.narration || 'Withdrawal from XStake wallet',
        }),
      });

      const transferData = await transferResponse.json();

      if (!transferResponse.ok || !transferData.status) {
        return {
          success: false,
          reference,
          status: 'failed',
          error: transferData.message || 'Failed to initiate transfer',
        };
      }

      return {
        success: true,
        reference: transferData.data.reference,
        transferCode: transferData.data.transfer_code,
        status: this.mapPaystackStatus(transferData.data.status),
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
      const response = await fetch(`${this.baseUrl}/bank?currency=NGN`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.status) {
        throw new Error(data.message || 'Failed to fetch banks');
      }

      return data.data.map((bank: { code: string; name: string }) => ({
        code: bank.code,
        name: bank.name,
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
      const response = await fetch(
        `${this.baseUrl}/bank/resolve?account_number=${accountNumber}&bank_code=${bankCode}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${this.config.secretKey}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.status) {
        throw new Error(data.message || 'Failed to resolve account');
      }

      return {
        accountNumber: data.data.account_number,
        accountName: data.data.account_name,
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
    return `XSTAKE_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  /**
   * Map Paystack status to internal status
   */
  private mapPaystackStatus(status: string): PaymentStatus {
    const statusMap: Record<string, PaymentStatus> = {
      'success': 'completed',
      'failed': 'failed',
      'abandoned': 'cancelled',
      'pending': 'pending',
      'processing': 'processing',
      'queued': 'pending',
      'otp': 'processing',
      'reversed': 'cancelled',
    };

    return statusMap[status.toLowerCase()] || 'pending';
  }
}
