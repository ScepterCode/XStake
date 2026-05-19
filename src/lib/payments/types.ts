/**
 * Payment Provider Types and Interfaces
 * 
 * Defines common types and interfaces for Nigerian payment providers
 * (Paystack, Flutterwave, Opay)
 */

export type PaymentProvider = 'paystack' | 'flutterwave' | 'opay';

export type PaymentStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

export type TransactionType = 'deposit' | 'withdrawal' | 'escrow' | 'release' | 'fee' | 'refund';

/**
 * Bank account details for withdrawals
 */
export interface BankAccount {
  accountNumber: string;
  bankCode: string;
  accountName: string;
}

/**
 * Payment initialization request
 */
export interface PaymentRequest {
  amount: number; // Amount in NGN
  email: string;
  userId: string;
  reference?: string; // Optional custom reference
  metadata?: Record<string, unknown>;
  returnUrl?: string;
}

/**
 * Payment initialization response
 */
export interface PaymentResponse {
  success: boolean;
  paymentUrl?: string;
  reference: string;
  accessCode?: string; // For Paystack
  transactionId?: string; // For Flutterwave
  orderNo?: string; // For Opay
  error?: string;
}

/**
 * Payment verification result
 */
export interface PaymentVerification {
  success: boolean;
  status: PaymentStatus;
  amount: number;
  reference: string;
  paidAt?: Date;
  channel?: string; // Payment channel used (card, bank, ussd, etc.)
  currency?: string;
  metadata?: Record<string, unknown>;
  error?: string;
}

/**
 * Withdrawal request
 */
export interface WithdrawalRequest {
  amount: number; // Amount in NGN
  bankAccount: BankAccount;
  userId: string;
  reference?: string;
  narration?: string;
}

/**
 * Withdrawal response
 */
export interface WithdrawalResponse {
  success: boolean;
  reference: string;
  transferCode?: string; // For Paystack
  transactionId?: string; // For Flutterwave
  orderNo?: string; // For Opay
  status: PaymentStatus;
  estimatedCompletion?: Date;
  error?: string;
}

/**
 * Transaction details
 */
export interface Transaction {
  id: string;
  userId: string;
  provider: PaymentProvider;
  type: TransactionType;
  amount: number;
  feeAmount: number;
  status: PaymentStatus;
  reference: string;
  providerReference?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  completedAt?: Date;
}

/**
 * Webhook event data
 */
export interface WebhookEvent {
  provider: PaymentProvider;
  event: string;
  data: unknown;
  signature?: string;
}

/**
 * Payment provider configuration
 */
export interface PaymentProviderConfig {
  publicKey: string;
  secretKey: string;
  webhookSecret?: string;
  encryptionKey?: string; // For Flutterwave
  baseUrl?: string;
  environment?: 'test' | 'production';
}

/**
 * Base payment provider interface
 */
export interface IPaymentProvider {
  /**
   * Initialize a payment transaction
   */
  initializePayment(request: PaymentRequest): Promise<PaymentResponse>;

  /**
   * Verify a payment transaction
   */
  verifyPayment(reference: string): Promise<PaymentVerification>;

  /**
   * Process a withdrawal/transfer
   */
  processWithdrawal(request: WithdrawalRequest): Promise<WithdrawalResponse>;

  /**
   * Verify webhook signature
   */
  verifyWebhook(event: WebhookEvent): Promise<boolean>;

  /**
   * Get list of supported banks
   */
  getBanks(): Promise<Array<{ code: string; name: string }>>;

  /**
   * Resolve bank account details
   */
  resolveAccountNumber(accountNumber: string, bankCode: string): Promise<{
    accountNumber: string;
    accountName: string;
    bankCode: string;
  }>;
}

/**
 * Payment provider factory result
 */
export interface PaymentProviderFactory {
  getProvider(provider: PaymentProvider): IPaymentProvider;
  getAllProviders(): IPaymentProvider[];
}
