# Edge Functions Quick Start Guide

Get started with XStake Supabase Edge Functions in 5 minutes.

## Prerequisites

- Node.js 18+ installed
- Supabase project created (or use local development)
- Basic understanding of TypeScript/JavaScript

## Quick Setup

### 1. Install Dependencies

```bash
cd xstake-platform
npm install
```

This installs the Supabase CLI as a dev dependency.

### 2. Start Local Supabase

```bash
# Using npm script
npm run supabase:start

# Or directly
npx supabase start
```

This starts:
- PostgreSQL database (port 54322)
- Auth server
- Storage server
- Edge Functions runtime
- Studio UI (http://localhost:54323)

**Note**: First start may take a few minutes to download Docker images.

### 3. Serve Edge Functions

```bash
# Using npm script
npm run functions:serve

# Or directly
npx supabase functions serve
```

Functions are now available at: `http://localhost:54321/functions/v1/`

### 4. Test a Function

Open a new terminal and test the health check:

```bash
curl http://localhost:54321/functions/v1/health-check
```

Expected response:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-01T00:00:00.000Z",
    "environment": "development",
    "version": "1.0.0"
  }
}
```

## Available Functions

### 1. health-check
Simple health check endpoint to verify Edge Functions are working.

**Endpoint**: `GET /functions/v1/health-check`

**Example**:
```bash
curl http://localhost:54321/functions/v1/health-check
```

### 2. get-user-profile
Fetch user profile with authentication.

**Endpoint**: `GET /functions/v1/get-user-profile`

**Headers**: `Authorization: Bearer <JWT_TOKEN>`

**Example**:
```bash
curl http://localhost:54321/functions/v1/get-user-profile \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Common Commands

### Supabase Management

```bash
# Start Supabase
npm run supabase:start

# Stop Supabase
npm run supabase:stop

# Check status
npm run supabase:status

# Reset database (WARNING: deletes all data)
npx supabase db reset
```

### Function Management

```bash
# Serve all functions
npm run functions:serve

# Serve specific function
npx supabase functions serve health-check

# List deployed functions
npm run functions:list

# View function logs
npm run functions:logs health-check

# Follow logs in real-time
npx supabase functions logs health-check --follow
```

### Deployment

```bash
# Deploy all functions
npm run functions:deploy

# Deploy specific function
npx supabase functions deploy health-check

# Using PowerShell script (Windows)
.\supabase\functions\deploy.ps1

# Using Bash script (Linux/Mac)
./supabase/functions/deploy.sh
```

## Creating Your First Function

### 1. Create Function Directory

```bash
mkdir supabase/functions/my-first-function
```

### 2. Create index.ts

Create `supabase/functions/my-first-function/index.ts`:

```typescript
import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';
import { successResponse, errorResponse } from '../_shared/response.ts';

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return handleCorsPreflightRequest();
  }

  try {
    // Your logic here
    const data = {
      message: 'Hello from my first function!',
      timestamp: new Date().toISOString(),
    };

    return successResponse(data);
  } catch (error) {
    console.error('Error:', error);
    return errorResponse('INTERNAL_ERROR', 'Something went wrong', 500);
  }
});
```

### 3. Test Locally

```bash
# Serve the function
npx supabase functions serve my-first-function

# Test it
curl http://localhost:54321/functions/v1/my-first-function
```

### 4. Deploy

```bash
npx supabase functions deploy my-first-function
```

## Using Shared Utilities

### CORS Handling

```typescript
import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';

if (req.method === 'OPTIONS') {
  return handleCorsPreflightRequest();
}
```

### Response Formatting

```typescript
import {
  successResponse,
  errorResponse,
  validationError,
  authenticationError,
} from '../_shared/response.ts';

// Success
return successResponse({ id: '123', name: 'John' });

// Errors
return validationError('Invalid input');
return authenticationError('Token expired');
return errorResponse('CUSTOM_ERROR', 'Custom message', 400);
```

### Input Validation

```typescript
import {
  isValidUUID,
  isValidEmail,
  isValidStakeAmount,
  parseRequestBody,
} from '../_shared/validation.ts';

// Parse request body
const body = await parseRequestBody(req);
if (!body) {
  return validationError('Invalid JSON');
}

// Validate fields
if (!isValidUUID(body.userId)) {
  return validationError('Invalid user ID');
}

if (!isValidStakeAmount(body.amount)) {
  return validationError('Stake must be between 500 and 100,000 NGN');
}
```

### Database Access

```typescript
import { createAuthenticatedClient } from '../_shared/supabase.ts';

// Get auth header
const authHeader = req.headers.get('Authorization');
if (!authHeader) {
  return authenticationError();
}

// Create client
const supabase = createAuthenticatedClient(authHeader);

// Query database
const { data, error } = await supabase
  .from('users')
  .select('*')
  .eq('id', userId)
  .single();

if (error) {
  return errorResponse('DB_ERROR', 'Database query failed', 500);
}

return successResponse(data);
```

## Environment Variables

### Local Development

Create `.env.local` in project root:

```env
SUPABASE_URL=http://localhost:54321
SUPABASE_ANON_KEY=your_local_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_local_service_role_key
```

Get keys from:
```bash
npx supabase status
```

### Production

Set secrets using Supabase CLI:

```bash
npx supabase secrets set MY_SECRET=value
```

### Access in Functions

```typescript
const apiKey = Deno.env.get('MY_SECRET');
if (!apiKey) {
  throw new Error('MY_SECRET not configured');
}
```

## Troubleshooting

### Function Not Found

**Problem**: 404 error when calling function

**Solution**:
```bash
# Check if function is served
npm run functions:list

# Restart function server
npm run functions:serve
```

### CORS Errors

**Problem**: Browser blocks requests

**Solution**: Ensure CORS headers are included:
```typescript
import { corsHeaders } from '../_shared/cors.ts';

return new Response(JSON.stringify(data), {
  headers: {
    ...corsHeaders,
    'Content-Type': 'application/json',
  },
});
```

### Authentication Errors

**Problem**: 401 Unauthorized

**Solution**: Verify JWT token:
```bash
# Get token from your app's auth flow
# Test with curl
curl http://localhost:54321/functions/v1/get-user-profile \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Supabase Not Starting

**Problem**: `supabase start` fails

**Solutions**:
1. Check Docker is running
2. Check ports are not in use (54321-54327)
3. Try: `npx supabase stop` then `npx supabase start`
4. Check logs: `npx supabase status`

## Next Steps

1. **Read Full Documentation**
   - [README.md](./README.md) - Complete function documentation
   - [DEPLOYMENT.md](./DEPLOYMENT.md) - Deployment guide

2. **Explore Examples**
   - `health-check/` - Simple GET endpoint
   - `get-user-profile/` - Authenticated endpoint with database

3. **Implement Core Functions**
   - Payment processing
   - Bet resolution
   - Notification triggers
   - Umpire assignment

4. **Set Up CI/CD**
   - Configure GitHub Actions
   - Automate testing
   - Deploy on push to main

## Useful Links

- [Supabase Edge Functions Docs](https://supabase.com/docs/guides/functions)
- [Deno Documentation](https://deno.land/manual)
- [XStake Design Document](../../.kiro/specs/xstake-social-betting-platform/design.md)

## Getting Help

- Check function logs: `npm run functions:logs FUNCTION_NAME`
- Review shared utilities in `_shared/`
- Test locally before deploying
- Consult design document for requirements

---

**Ready to build?** Start with the health-check example and modify it for your needs!
