/**
 * Flutterwave Payment Provider Implementation
 * 
 * Integrates with Flutterwave API for Nigerian payment processing
 * Documentation: https://developer.flutterwave.com/docs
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

export class FlutterwaveProvider implements IPaymentProvider {
  private config: PaymentProviderConfig;
  private baseUrl: string;

  constructor(config: PaymentProviderConfig) {
    this.config = config;
    this.baseUrl = config.baseUrl || 'https://api.flutterwave.com/v3';
  }

  /**
   * Initialize a payment transaction with Flutterwave
   */
  async initializePayment(request: PaymentRequest): Promise<PaymentResponse> {
    try {
      const reference = request.reference || this.generateReference();

      const response = await fetch(`${this.baseUrl}/payments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tx_ref: reference,
          amount: request.amount,
          currency: 'NGN',
          redirect_url: request.returnUrl,
          customer: {
            email: request.email,
          },
          customizations: {
            title: 'XStake Wallet Deposit',
            description: 'Add funds to your XStake wallet',
            logo: 'https://xstake.ng/logo.png',
          },
          meta: {
            userId: request.userId,
            ...request.metadata,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok || data.status !== 'success') {
        return {
          success: false,
          reference,
          error: data.message || 'Failed to initialize payment',
        };
      }

      return {
        success: true,
        paymentUrl: data.data.link,
        reference,
        transactionId: data.data.id?.toString(),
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
        `${this.baseUrl}/transactions/verify_by_reference?tx_ref=${reference}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${this.config.secretKey}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || data.status !== 'success') {
        return {
          success: false,
          status: 'failed',
          amount: 0,
          reference,
          error: data.message || 'Failed to verify payment',
        };
      }

      const transaction = data.data;
      const status = this.mapFlutterwaveStatus(transaction.status);

      return {
        success: transaction.status === 'successful',
        status,
        amount: transaction.amount,
        reference: transaction.tx_ref,
        paidAt: transaction.created_at ? new Date(transaction.created_at) : undefined,
        channel: transaction.payment_type,
        currency: transaction.currency,
        metadata: transaction.meta,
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

      const response = await fetch(`${this.baseUrl}/transfers`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          account_bank: request.bankAccount.bankCode,
          account_number: request.bankAccount.accountNumber,
          amount: request.amount,
          currency: 'NGN',
          reference,
          narration: request.narration || 'Withdrawal from XStake wallet',
          beneficiary_name: request.bankAccount.accountName,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.status !== 'success') {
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
        transactionId: data.data.id?.toString(),
        status: this.mapFlutterwaveStatus(data.data.status),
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
        .createHmac('sha256', this.config.webhookSecret)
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
      const response = await fetch(`${this.baseUrl}/banks/NG`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
        },
      });

      const data = await response.json();

      if (!response.ok || data.status !== 'success') {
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
      const response = await fetch(`${this.baseUrl}/accounts/resolve`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          account_number: accountNumber,
          account_bank: bankCode,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.status !== 'success') {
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
    return `XSTAKE_FLW_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  /**
   * Map Flutterwave status to internal status
   */
  private mapFlutterwaveStatus(status: string): PaymentStatus {
    const statusMap: Record<string, PaymentStatus> = {
      'successful': 'completed',
      'failed': 'failed',
      'pending': 'pending',
      'processing': 'processing',
      'cancelled': 'cancelled',
      'new': 'pending',
    };

    return statusMap[status.toLowerCase()] || 'pending';
  }
}
