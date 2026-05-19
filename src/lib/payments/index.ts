/**
 * Payment Module
 * 
 * Exports all payment-related functionality for Nigerian payment providers
 */

// Types
export type {
  PaymentProvider,
  PaymentStatus,
  TransactionType,
  BankAccount,
  PaymentRequest,
  PaymentResponse,
  PaymentVerification,
  WithdrawalRequest,
  WithdrawalResponse,
  Transaction,
  WebhookEvent,
  PaymentProviderConfig,
  IPaymentProvider,
  PaymentProviderFactory,
} from './types';

// Services
export { PaymentService, createPaymentService, getPaymentService } from './payment-service';

// Providers
export { PaystackProvider } from './providers/paystack';
export { FlutterwaveProvider } from './providers/flutterwave';
export { OpayProvider } from './providers/opay';
