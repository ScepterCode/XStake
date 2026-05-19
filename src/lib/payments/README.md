# Payment Provider Integration

This module provides integration with Nigerian payment providers (Paystack, Flutterwave, and Opay) for the XStake platform.

## Features

- **Multi-Provider Support**: Seamlessly switch between Paystack, Flutterwave, and Opay
- **Secure Payment Processing**: Industry-standard security with webhook verification
- **Deposit & Withdrawal**: Full support for wallet deposits and bank transfers
- **Bank Account Resolution**: Verify bank account details before transfers
- **Webhook Handling**: Automated payment status updates via webhooks
- **Type-Safe**: Full TypeScript support with comprehensive type definitions

## Architecture

```
src/lib/payments/
├── types.ts                    # Type definitions and interfaces
├── payment-service.ts          # Main payment service
├── providers/
│   ├── paystack.ts            # Paystack implementation
│   ├── flutterwave.ts         # Flutterwave implementation
│   └── opay.ts                # Opay implementation
└── index.ts                   # Public exports

supabase/functions/
├── initialize-payment/        # Payment initialization endpoint
├── verify-payment/            # Payment verification endpoint
└── payment-webhook/           # Webhook handler for all providers
```

## Environment Variables

Add the following to your `.env.local` file:

```env
# Paystack
PAYSTACK_PUBLIC_KEY=pk_test_xxxxx
PAYSTACK_SECRET_KEY=sk_test_xxxxx
PAYSTACK_WEBHOOK_SECRET=xxxxx

# Flutterwave
FLUTTERWAVE_PUBLIC_KEY=FLWPUBK_TEST-xxxxx
FLUTTERWAVE_SECRET_KEY=FLWSECK_TEST-xxxxx
FLUTTERWAVE_ENCRYPTION_KEY=FLWSECK_TESTxxxxx
FLUTTERWAVE_WEBHOOK_SECRET=xxxxx

# Opay
OPAY_PUBLIC_KEY=OPAYPUB-xxxxx
OPAY_SECRET_KEY=OPAYPRV-xxxxx
OPAY_WEBHOOK_SECRET=xxxxx

# Default provider (optional)
DEFAULT_PAYMENT_PROVIDER=paystack
```

## Usage

### Client-Side (Frontend)

#### Initialize a Payment

```typescript
import { getPaymentService } from '@/lib/payments';

// Initialize payment
const paymentService = getPaymentService();

const response = await paymentService.initializePayment({
  amount: 5000, // NGN 5,000
  email: 'user@example.com',
  userId: 'user-uuid',
  returnUrl: 'https://xstake.ng/wallet?payment=success',
}, 'paystack'); // Optional: specify provider

if (response.success) {
  // Redirect user to payment URL
  window.location.href = response.paymentUrl;
}
```

#### Verify a Payment

```typescript
// After user returns from payment gateway
const verification = await paymentService.verifyPayment(
  'XSTAKE_PAYSTACK_1234567890',
  'paystack'
);

if (verification.success && verification.status === 'completed') {
  console.log('Payment successful!', verification.amount);
}
```

#### Process a Withdrawal

```typescript
const withdrawal = await paymentService.processWithdrawal({
  amount: 10000, // NGN 10,000
  bankAccount: {
    accountNumber: '0123456789',
    bankCode: '058', // GTBank
    accountName: 'John Doe',
  },
  userId: 'user-uuid',
  narration: 'Withdrawal from XStake wallet',
}, 'paystack');

if (withdrawal.success) {
  console.log('Withdrawal initiated:', withdrawal.reference);
}
```

#### Get Banks List

```typescript
const banks = await paymentService.getBanks('paystack');
console.log(banks); // [{ code: '058', name: 'GTBank' }, ...]
```

#### Resolve Bank Account

```typescript
const accountDetails = await paymentService.resolveAccountNumber(
  '0123456789',
  '058',
  'paystack'
);

console.log(accountDetails.accountName); // 'John Doe'
```

### Server-Side (Edge Functions)

#### Initialize Payment Endpoint

```bash
POST /functions/v1/initialize-payment
Authorization: Bearer <user-token>
Content-Type: application/json

{
  "amount": 5000,
  "provider": "paystack",
  "returnUrl": "https://xstake.ng/wallet?payment=success"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "paymentUrl": "https://checkout.paystack.com/xxxxx",
    "reference": "XSTAKE_PAYSTACK_1234567890",
    "transactionId": "uuid",
    "provider": "paystack"
  }
}
```

#### Verify Payment Endpoint

```bash
POST /functions/v1/verify-payment
Authorization: Bearer <user-token>
Content-Type: application/json

{
  "reference": "XSTAKE_PAYSTACK_1234567890",
  "provider": "paystack"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "success": true,
    "status": "completed",
    "amount": 5000,
    "reference": "XSTAKE_PAYSTACK_1234567890",
    "transactionId": "uuid"
  }
}
```

#### Webhook Endpoint

```bash
POST /functions/v1/payment-webhook?provider=paystack
X-Paystack-Signature: <signature>
Content-Type: application/json

{
  "event": "charge.success",
  "data": {
    "reference": "XSTAKE_PAYSTACK_1234567890",
    "status": "success",
    "amount": 500000,
    "customer": {
      "email": "user@example.com"
    }
  }
}
```

## Webhook Configuration

### Paystack
1. Go to Settings > Webhooks in your Paystack dashboard
2. Add webhook URL: `https://your-domain.com/functions/v1/payment-webhook?provider=paystack`
3. Copy the webhook secret to `PAYSTACK_WEBHOOK_SECRET`

### Flutterwave
1. Go to Settings > Webhooks in your Flutterwave dashboard
2. Add webhook URL: `https://your-domain.com/functions/v1/payment-webhook?provider=flutterwave`
3. Copy the webhook hash to `FLUTTERWAVE_WEBHOOK_SECRET`

### Opay
1. Contact Opay support to configure webhook URL
2. Webhook URL: `https://your-domain.com/functions/v1/payment-webhook?provider=opay`
3. Copy the webhook secret to `OPAY_WEBHOOK_SECRET`

## Database Functions

The payment system includes several PostgreSQL functions for wallet management:

### `update_wallet_balance(user_id, amount, transaction_type)`
Updates user wallet balance for deposits and withdrawals.

### `get_wallet_balance(user_id)`
Returns available, escrowed, and total balance for a user.

### `escrow_bet_funds(bet_id, user_id, amount)`
Escrows funds from user wallet for a bet.

### `release_bet_funds(bet_id, winner_id, platform_fee, umpire_fee, umpire_id)`
Releases escrowed funds to winner after bet resolution.

### `refund_bet_funds(bet_id)`
Refunds escrowed funds for cancelled bets.

## Security Considerations

1. **Webhook Verification**: All webhooks are verified using HMAC signatures
2. **Environment Variables**: Never expose secret keys in client-side code
3. **Authentication**: All payment operations require user authentication
4. **Amount Validation**: Stake amounts are validated (500 - 100,000 NGN)
5. **Transaction Logging**: All transactions are logged in the database
6. **Idempotency**: Payment references are unique to prevent duplicate charges

## Testing

### Test Mode
All providers support test mode. Use test API keys during development:

- **Paystack**: Use `pk_test_` and `sk_test_` keys
- **Flutterwave**: Use `FLWPUBK_TEST-` and `FLWSECK_TEST-` keys
- **Opay**: Contact Opay for test credentials

### Test Cards

#### Paystack
- Success: `4084084084084081`
- Decline: `5060666666666666666`

#### Flutterwave
- Success: `5531886652142950` (CVV: 564, PIN: 3310)
- Decline: `5143010522339965`

#### Opay
Contact Opay support for test card details.

## Error Handling

All payment operations return structured error responses:

```typescript
{
  success: false,
  error: 'Detailed error message',
  reference: 'XSTAKE_xxxxx'
}
```

Common error scenarios:
- Insufficient balance
- Invalid bank account
- Network timeout
- Provider API errors
- Webhook verification failure

## Monitoring

Monitor payment operations through:
1. Supabase logs for Edge Functions
2. Provider dashboards (Paystack, Flutterwave, Opay)
3. Database transaction logs
4. Application error tracking (Sentry)

## Support

For issues or questions:
- Check provider documentation
- Review Supabase Edge Function logs
- Contact provider support for API issues
- Check webhook delivery logs in provider dashboards

## Requirements Validation

This implementation validates the following requirements:
- **Requirement 2.2**: Payment provider integration ✓
- **Requirement 2.3**: Secure payment processing ✓
- **Requirement 10.3**: Payment provider configuration ✓
