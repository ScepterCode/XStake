# XStake Supabase Edge Functions

This directory contains Supabase Edge Functions for the XStake Social Betting Platform. Edge Functions provide serverless compute capabilities for backend business logic, payment processing, bet resolution workflows, and other server-side operations.

## Overview

Edge Functions are deployed globally and run on Deno, providing:
- **Low latency**: Functions run close to users
- **Serverless**: No infrastructure management required
- **TypeScript support**: Full type safety with Deno
- **Secure**: Isolated execution environment
- **Scalable**: Automatic scaling based on demand

## Directory Structure

```
supabase/functions/
├── _shared/              # Shared utilities and helpers
│   ├── cors.ts          # CORS configuration
│   ├── supabase.ts      # Supabase client setup
│   ├── response.ts      # Response formatting utilities
│   └── validation.ts    # Input validation helpers
├── health-check/        # Health check endpoint
│   └── index.ts
├── get-user-profile/    # User profile retrieval
│   └── index.ts
├── deno.json           # Deno configuration
└── README.md           # This file
```

## Prerequisites

1. **Supabase CLI**: Install the Supabase CLI
   ```bash
   npm install -g supabase
   ```

2. **Deno**: Edge Functions run on Deno (automatically managed by Supabase CLI)

3. **Environment Variables**: Configure in `.env.local` or Supabase dashboard
   - `SUPABASE_URL`: Your Supabase project URL
   - `SUPABASE_ANON_KEY`: Public anonymous key
   - `SUPABASE_SERVICE_ROLE_KEY`: Service role key (for elevated permissions)

## Local Development

### Start Supabase Locally

```bash
cd xstake-platform
supabase start
```

This starts all Supabase services including Edge Functions runtime.

### Serve a Function Locally

```bash
# Serve a specific function
supabase functions serve health-check

# Serve all functions
supabase functions serve

# Serve with custom port
supabase functions serve --port 54321
```

### Test a Function Locally

```bash
# Health check (no auth required)
curl http://localhost:54321/functions/v1/health-check

# Get user profile (requires auth)
curl http://localhost:54321/functions/v1/get-user-profile \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# Get specific user profile
curl "http://localhost:54321/functions/v1/get-user-profile?userId=USER_UUID" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Deployment

### Deploy a Single Function

```bash
supabase functions deploy health-check
```

### Deploy All Functions

```bash
supabase functions deploy
```

### Deploy with Secrets

```bash
# Set secrets for production
supabase secrets set TWITTER_CLIENT_ID=your_client_id
supabase secrets set TWITTER_CLIENT_SECRET=your_client_secret
supabase secrets set PAYSTACK_SECRET_KEY=your_paystack_key

# Deploy with secrets
supabase functions deploy
```

## Creating New Functions

### 1. Create Function Directory

```bash
mkdir -p supabase/functions/my-function
```

### 2. Create index.ts

```typescript
// supabase/functions/my-function/index.ts
import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';
import { successResponse, errorResponse } from '../_shared/response.ts';

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return handleCorsPreflightRequest();
  }

  try {
    // Your function logic here
    const data = { message: 'Hello from my function!' };
    return successResponse(data);
  } catch (error) {
    console.error('Error:', error);
    return errorResponse('INTERNAL_ERROR', 'Something went wrong', 500);
  }
});
```

### 3. Test Locally

```bash
supabase functions serve my-function
```

### 4. Deploy

```bash
supabase functions deploy my-function
```

## Shared Utilities

### CORS Handling

```typescript
import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';

// Handle OPTIONS request
if (req.method === 'OPTIONS') {
  return handleCorsPreflightRequest();
}
```

### Supabase Client

```typescript
import { createAuthenticatedClient, createServiceRoleClient } from '../_shared/supabase.ts';

// For user-scoped operations (respects RLS)
const authHeader = req.headers.get('Authorization');
const supabase = createAuthenticatedClient(authHeader);

// For admin operations (bypasses RLS)
const supabaseAdmin = createServiceRoleClient();
```

### Response Formatting

```typescript
import {
  successResponse,
  errorResponse,
  validationError,
  authenticationError,
  notFoundError,
} from '../_shared/response.ts';

// Success response
return successResponse({ id: '123', name: 'John' });

// Error responses
return validationError('Invalid input');
return authenticationError('Token expired');
return notFoundError('User');
```

### Input Validation

```typescript
import {
  isValidUUID,
  isValidEmail,
  isValidStakeAmount,
  hasRequiredFields,
  parseRequestBody,
} from '../_shared/validation.ts';

// Validate UUID
if (!isValidUUID(userId)) {
  return validationError('Invalid user ID');
}

// Validate stake amount (500-100,000 NGN)
if (!isValidStakeAmount(amount)) {
  return validationError('Stake must be between 500 and 100,000 NGN');
}

// Parse and validate request body
const body = await parseRequestBody(req);
if (!body || !hasRequiredFields(body, ['title', 'amount'])) {
  return validationError('Missing required fields');
}
```

## Function Use Cases

### Backend Business Logic
- Bet creation validation
- Umpire assignment algorithms
- Reputation score calculations
- Complex business rule enforcement

### Payment Processing
- Paystack integration
- Flutterwave integration
- Opay integration
- Payment verification
- Webhook handling

### Bet Resolution
- Automated bet resolution
- Umpire decision processing
- Fund distribution
- Fee calculation

### Notifications
- Push notification triggers
- Email notifications
- SMS notifications
- Real-time event broadcasting

### Scheduled Tasks
- Deadline monitoring
- Reputation decay
- Automated reminders
- Data cleanup

## Best Practices

### 1. Error Handling
Always wrap function logic in try-catch blocks and return appropriate error responses:

```typescript
try {
  // Function logic
} catch (error) {
  console.error('Error:', error);
  return internalServerError('Operation failed', error);
}
```

### 2. Authentication
Verify user authentication for protected endpoints:

```typescript
const authHeader = req.headers.get('Authorization');
if (!authHeader) {
  return authenticationError();
}

const supabase = createAuthenticatedClient(authHeader);
const { data: { user }, error } = await supabase.auth.getUser();
if (error || !user) {
  return authenticationError('Invalid token');
}
```

### 3. Input Validation
Always validate and sanitize user input:

```typescript
const body = await parseRequestBody(req);
if (!body || !hasRequiredFields(body, ['field1', 'field2'])) {
  return validationError('Missing required fields');
}

if (!isValidUUID(body.userId)) {
  return validationError('Invalid user ID');
}
```

### 4. Logging
Use console.log/error for debugging (visible in Supabase logs):

```typescript
console.log('Processing request:', { userId, action });
console.error('Database error:', error);
```

### 5. Performance
- Keep functions focused and lightweight
- Use database indexes for queries
- Cache frequently accessed data
- Minimize external API calls

### 6. Security
- Never expose service role key in client-side code
- Validate all inputs
- Use RLS policies for data access control
- Sanitize user-provided data
- Rate limit sensitive operations

## Environment Variables

Functions can access environment variables using `Deno.env.get()`:

```typescript
const supabaseUrl = Deno.env.get('SUPABASE_URL');
const apiKey = Deno.env.get('PAYSTACK_SECRET_KEY');
const environment = Deno.env.get('ENVIRONMENT') || 'development';
```

Set secrets in production:
```bash
supabase secrets set MY_SECRET=value
```

## Monitoring and Debugging

### View Function Logs

```bash
# View logs for a specific function
supabase functions logs health-check

# Follow logs in real-time
supabase functions logs health-check --follow
```

### Debug Locally

Functions support Chrome DevTools debugging:

```bash
# Start with inspector
supabase functions serve --inspect-brk

# Connect Chrome DevTools to chrome://inspect
```

## Testing

### Manual Testing

Use curl or Postman to test functions:

```bash
# GET request
curl http://localhost:54321/functions/v1/health-check

# POST request with JSON body
curl -X POST http://localhost:54321/functions/v1/my-function \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"key": "value"}'
```

### Automated Testing

Create test files alongside functions:

```typescript
// supabase/functions/my-function/test.ts
import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';

Deno.test('My function test', async () => {
  // Test logic
  assertEquals(1 + 1, 2);
});
```

Run tests:
```bash
deno test supabase/functions/my-function/test.ts
```

## Troubleshooting

### Function Not Found
- Ensure function is deployed: `supabase functions deploy function-name`
- Check function name matches directory name
- Verify Supabase project is linked

### CORS Errors
- Ensure CORS headers are included in all responses
- Handle OPTIONS preflight requests
- Check `corsHeaders` configuration in `_shared/cors.ts`

### Authentication Errors
- Verify JWT token is valid and not expired
- Check Authorization header format: `Bearer <token>`
- Ensure user has necessary permissions

### Database Errors
- Check RLS policies allow the operation
- Verify table/column names are correct
- Ensure user has appropriate role

### Timeout Errors
- Functions have a 60-second timeout
- Optimize slow queries
- Consider breaking into smaller operations
- Use background jobs for long-running tasks

## Resources

- [Supabase Edge Functions Documentation](https://supabase.com/docs/guides/functions)
- [Deno Documentation](https://deno.land/manual)
- [Deno Deploy](https://deno.com/deploy/docs)
- [XStake Design Document](../../.kiro/specs/xstake-social-betting-platform/design.md)

## Next Steps

1. **Implement Payment Functions**: Create functions for Paystack, Flutterwave, and Opay integration
2. **Bet Resolution Functions**: Implement automated bet resolution workflows
3. **Notification Functions**: Set up push notification and email triggers
4. **Umpire Functions**: Create umpire assignment and decision processing functions
5. **Scheduled Functions**: Implement cron jobs for deadline monitoring and reputation decay

## Support

For issues or questions:
- Check Supabase logs: `supabase functions logs`
- Review function code and shared utilities
- Consult XStake design document for requirements
- Test locally before deploying to production
