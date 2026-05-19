/**
 * Payment Service
 * 
 * Main service for managing payment operations across multiple providers
 */

import {
  PaymentProvider,
  IPaymentProvider,
  PaymentRequest,
  PaymentResponse,
  PaymentVerification,
  WithdrawalRequest,
  WithdrawalResponse,
  PaymentProviderConfig,
} from './types';
import { PaystackProvider } from './providers/paystack';
import { FlutterwaveProvider } from './providers/flutterwave';
import { OpayProvider } from './providers/opay';

/**
 * Payment service configuration
 */
interface PaymentServiceConfig {
  paystack: PaymentProviderConfig;
  flutterwave: PaymentProviderConfig;
  opay: PaymentProviderConfig;
  defaultProvider?: PaymentProvider;
}

/**
 * Payment service for managing multiple payment providers
 */
export class PaymentService {
  private providers: Map<PaymentProvider, IPaymentProvider>;
  private defaultProvider: PaymentProvider;

  constructor(config: PaymentServiceConfig) {
    this.providers = new Map();
    this.defaultProvider = config.defaultProvider || 'paystack';

    // Initialize providers
    this.providers.set('paystack', new PaystackProvider(config.paystack));
    this.providers.set('flutterwave', new FlutterwaveProvider(config.flutterwave));
    this.providers.set('opay', new OpayProvider(config.opay));
  }

  /**
   * Get a specific payment provider
   */
  getProvider(provider: PaymentProvider): IPaymentProvider {
    const providerInstance = this.providers.get(provider);
    if (!providerInstance) {
      throw new Error(`Payment provider ${provider} not found`);
    }
    return providerInstance;
  }

  /**
   * Initialize a payment with the specified or default provider
   */
  async initializePayment(
    request: PaymentRequest,
    provider?: PaymentProvider
  ): Promise<PaymentResponse> {
    const selectedProvider = provider || this.defaultProvider;
    const providerInstance = this.getProvider(selectedProvider);
    return providerInstance.initializePayment(request);
  }

  /**
   * Verify a payment with the specified or default provider
   */
  async verifyPayment(
    reference: string,
    provider?: PaymentProvider
  ): Promise<PaymentVerification> {
    const selectedProvider = provider || this.defaultProvider;
    const providerInstance = this.getProvider(selectedProvider);
    return providerInstance.verifyPayment(reference);
  }

  /**
   * Process a withdrawal with the specified or default provider
   */
  async processWithdrawal(
    request: WithdrawalRequest,
    provider?: PaymentProvider
  ): Promise<WithdrawalResponse> {
    const selectedProvider = provider || this.defaultProvider;
    const providerInstance = this.getProvider(selectedProvider);
    return providerInstance.processWithdrawal(request);
  }

  /**
   * Get banks from the specified or default provider
   */
  async getBanks(provider?: PaymentProvider): Promise<Array<{ code: string; name: string }>> {
    const selectedProvider = provider || this.defaultProvider;
    const providerInstance = this.getProvider(selectedProvider);
    return providerInstance.getBanks();
  }

  /**
   * Resolve account number with the specified or default provider
   */
  async resolveAccountNumber(
    accountNumber: string,
    bankCode: string,
    provider?: PaymentProvider
  ): Promise<{
    accountNumber: string;
    accountName: string;
    bankCode: string;
  }> {
    const selectedProvider = provider || this.defaultProvider;
    const providerInstance = this.getProvider(selectedProvider);
    return providerInstance.resolveAccountNumber(accountNumber, bankCode);
  }

  /**
   * Get all available providers
   */
  getAvailableProviders(): PaymentProvider[] {
    return Array.from(this.providers.keys());
  }

  /**
   * Check if a provider is available
   */
  isProviderAvailable(provider: PaymentProvider): boolean {
    return this.providers.has(provider);
  }
}

/**
 * Create payment service instance from environment variables
 */
export function createPaymentService(): PaymentService {
  const config: PaymentServiceConfig = {
    paystack: {
      publicKey: process.env.PAYSTACK_PUBLIC_KEY || '',
      secretKey: process.env.PAYSTACK_SECRET_KEY || '',
      webhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET,
      environment: process.env.NODE_ENV === 'production' ? 'production' : 'test',
    },
    flutterwave: {
      publicKey: process.env.FLUTTERWAVE_PUBLIC_KEY || '',
      secretKey: process.env.FLUTTERWAVE_SECRET_KEY || '',
      webhookSecret: process.env.FLUTTERWAVE_WEBHOOK_SECRET,
      encryptionKey: process.env.FLUTTERWAVE_ENCRYPTION_KEY,
      environment: process.env.NODE_ENV === 'production' ? 'production' : 'test',
    },
    opay: {
      publicKey: process.env.OPAY_PUBLIC_KEY || '',
      secretKey: process.env.OPAY_SECRET_KEY || '',
      webhookSecret: process.env.OPAY_WEBHOOK_SECRET,
      environment: process.env.NODE_ENV === 'production' ? 'production' : 'test',
    },
    defaultProvider: (process.env.DEFAULT_PAYMENT_PROVIDER as PaymentProvider) || 'paystack',
  };

  return new PaymentService(config);
}

// Export singleton instance
let paymentServiceInstance: PaymentService | null = null;

export function getPaymentService(): PaymentService {
  if (!paymentServiceInstance) {
    paymentServiceInstance = createPaymentService();
  }
  return paymentServiceInstance;
}
