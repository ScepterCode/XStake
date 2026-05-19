# SMS Verification Setup Guide

This guide explains how to set up phone number verification via SMS for the XStake platform using either Twilio or Termii.

## Overview

The SMS verification system implements Requirements 1.2 and 1.3:
- **Requirement 1.2**: After Twitter OAuth succeeds, users must verify their phone number
- **Requirement 1.3**: Once phone verification is complete, a verified user account is created

## Architecture

The SMS verification system consists of:

1. **Client-side UI** (`src/app/auth/verify-phone/page.tsx`)
   - Phone number input form
   - Verification code input form
   - Error handling and user feedback

2. **API Client** (`src/lib/api/phone-verification.ts`)
   - Wrapper functions for Edge Function calls
   - Type-safe interfaces

3. **Edge Function** (`supabase/functions/verify-phone/index.ts`)
   - `/send-code` endpoint: Sends verification code via SMS
   - `/verify-code` endpoint: Verifies code and updates user profile

4. **SMS Service** (`src/lib/sms/verification-service.ts`)
   - Phone number validation for Nigerian numbers
   - Integration with Twilio or Termii
   - Code generation and verification

## Supported SMS Providers

### Option 1: Twilio (Recommended for Global Coverage)

**Pros:**
- Reliable global SMS delivery
- Built-in Verify API with automatic retry
- Excellent documentation and support
- Fraud detection and security features

**Cons:**
- Higher cost per SMS
- May require international SMS setup

**Setup Steps:**

1. Create a Twilio account at https://www.twilio.com/
2. Create a Verify Service:
   - Go to Verify > Services in Twilio Console
   - Create a new service
   - Note the Service SID
3. Get your credentials:
   - Account SID (from Dashboard)
   - Auth Token (from Dashboard)
   - Verify Service SID (from step 2)
4. Add to `.env.local`:
   ```env
   SMS_PROVIDER=twilio
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=your_auth_token
   TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

### Option 2: Termii (Recommended for Nigerian Market)

**Pros:**
- Optimized for Nigerian phone numbers
- Lower cost for Nigerian SMS
- Local support and compliance
- Fast delivery within Nigeria

**Cons:**
- Limited to Nigerian numbers
- Manual code verification (no built-in Verify API)
- Requires code storage (in-memory or Redis)

**Setup Steps:**

1. Create a Termii account at https://termii.com/
2. Get your API key:
   - Go to API Settings
   - Copy your API Key
3. Register a Sender ID (optional):
   - Go to Sender ID section
   - Register "XStake" as sender ID
   - Wait for approval (usually 24-48 hours)
4. Add to `.env.local`:
   ```env
   SMS_PROVIDER=termii
   TERMII_API_KEY=your_api_key
   TERMII_SENDER_ID=XStake
   ```

## Phone Number Format

The system accepts Nigerian phone numbers in the following formats:

- **International**: `+234XXXXXXXXXX` (e.g., +2348012345678)
- **Local**: `0XXXXXXXXXX` (e.g., 08012345678)

All numbers are automatically normalized to international format (+234XXXXXXXXXX) before processing.

**Valid Nigerian Mobile Prefixes:**
- MTN: 0803, 0806, 0810, 0813, 0814, 0816, 0903, 0906
- Glo: 0805, 0807, 0811, 0815, 0905
- Airtel: 0802, 0808, 0812, 0901, 0902, 0907
- 9mobile: 0809, 0817, 0818, 0909

## User Flow

1. **Twitter OAuth**: User authenticates with Twitter/X
2. **Redirect to Verification**: After OAuth, user is redirected to `/auth/verify-phone`
3. **Enter Phone Number**: User enters Nigerian phone number
4. **Send Code**: System sends 6-digit code via SMS (valid for 10 minutes)
5. **Enter Code**: User enters received code
6. **Verify**: System verifies code and updates user profile
7. **Redirect to Dashboard**: User is redirected to dashboard with verified account

## API Endpoints

### POST /functions/v1/verify-phone/send-code

Send verification code to phone number.

**Request:**
```json
{
  "phoneNumber": "+2348012345678",
  "userId": "uuid"
}
```

**Response (Success):**
```json
{
  "message": "Verification code sent successfully",
  "phoneNumber": "+2348012345678"
}
```

**Response (Error):**
```json
{
  "error": "Phone number already registered to another account"
}
```

### POST /functions/v1/verify-phone/verify-code

Verify submitted code and update user profile.

**Request:**
```json
{
  "phoneNumber": "+2348012345678",
  "code": "123456",
  "userId": "uuid"
}
```

**Response (Success):**
```json
{
  "message": "Phone number verified successfully",
  "phoneNumber": "+2348012345678",
  "verified": true
}
```

**Response (Error):**
```json
{
  "error": "Invalid verification code"
}
```

## Database Schema

The `users` table includes phone verification fields:

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY,
    twitter_id VARCHAR(50) UNIQUE NOT NULL,
    twitter_handle VARCHAR(50) NOT NULL,
    phone_number VARCHAR(20) UNIQUE,
    phone_verified BOOLEAN DEFAULT FALSE,
    -- other fields...
);
```

## Security Considerations

1. **Rate Limiting**: Implement rate limiting on send-code endpoint to prevent abuse
2. **Code Expiration**: Verification codes expire after 10 minutes
3. **One-Time Use**: Codes are deleted after successful verification
4. **Phone Uniqueness**: Each phone number can only be verified by one account
5. **User Authentication**: All endpoints require valid Supabase session

## Testing

### Development Testing (Without Real SMS)

For development, you can:

1. Use Twilio's test credentials (codes always work)
2. Check server logs for generated codes (Termii only)
3. Implement a test mode that accepts any 6-digit code

### Production Testing

1. Test with your own Nigerian phone number
2. Verify SMS delivery time (should be < 30 seconds)
3. Test code expiration (wait 10+ minutes)
4. Test invalid code handling
5. Test phone number uniqueness constraint

## Troubleshooting

### SMS Not Received

**Twilio:**
- Check Twilio Console logs for delivery status
- Verify phone number format is correct
- Check account balance
- Verify Verify Service is active

**Termii:**
- Check API response for error messages
- Verify API key is correct
- Check account balance
- Verify sender ID is approved (or use default)

### Verification Fails

1. Check code hasn't expired (10 minutes)
2. Verify phone number format matches
3. Check Edge Function logs in Supabase
4. Verify database permissions for users table

### Phone Already Registered Error

This means the phone number is already verified by another account. This is intentional to prevent duplicate accounts.

## Cost Estimation

### Twilio Pricing (Approximate)
- SMS to Nigeria: $0.04 - $0.08 per message
- Verify API: $0.05 per verification
- **Total per user**: ~$0.10 - $0.15

### Termii Pricing (Approximate)
- SMS to Nigeria: ₦2 - ₦4 per message
- No additional API fees
- **Total per user**: ₦2 - ₦4 (~$0.003 - $0.006)

**Recommendation**: Use Termii for Nigerian market to reduce costs significantly.

## Deployment

### Deploy Edge Function

```bash
# Deploy to Supabase
supabase functions deploy verify-phone

# Set environment variables
supabase secrets set SMS_PROVIDER=twilio
supabase secrets set TWILIO_ACCOUNT_SID=your_sid
supabase secrets set TWILIO_AUTH_TOKEN=your_token
supabase secrets set TWILIO_VERIFY_SERVICE_SID=your_service_sid

# Or for Termii
supabase secrets set SMS_PROVIDER=termii
supabase secrets set TERMII_API_KEY=your_api_key
supabase secrets set TERMII_SENDER_ID=XStake
```

### Verify Deployment

```bash
# Test send-code endpoint
curl -X POST \
  https://your-project.supabase.co/functions/v1/verify-phone/send-code \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "+2348012345678", "userId": "test-user-id"}'

# Test verify-code endpoint
curl -X POST \
  https://your-project.supabase.co/functions/v1/verify-phone/verify-code \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber": "+2348012345678", "code": "123456", "userId": "test-user-id"}'
```

## Future Enhancements

1. **Redis Integration**: Store verification codes in Redis instead of in-memory (for Termii)
2. **Rate Limiting**: Add rate limiting to prevent abuse
3. **SMS Templates**: Customize SMS message templates
4. **Multi-Language**: Support multiple languages for SMS messages
5. **Fallback Provider**: Automatically switch providers if one fails
6. **Analytics**: Track verification success rates and delivery times

## Support

For issues or questions:
- Check Supabase Edge Function logs
- Review SMS provider dashboard for delivery status
- Check database for user profile updates
- Review browser console for client-side errors
