# Edge Functions Deployment Guide

This guide covers the deployment pipeline for XStake Supabase Edge Functions, including local development, testing, and production deployment.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Local Development](#local-development)
3. [Testing](#testing)
4. [Deployment](#deployment)
5. [Environment Configuration](#environment-configuration)
6. [CI/CD Integration](#cicd-integration)
7. [Monitoring](#monitoring)
8. [Troubleshooting](#troubleshooting)

## Prerequisites

### Required Tools

1. **Supabase CLI** (v1.0.0+)
   ```bash
   npm install -g supabase
   ```

2. **Deno** (automatically managed by Supabase CLI)
   - Edge Functions run on Deno runtime
   - No manual installation required

3. **Git** (for version control)
   ```bash
   git --version
   ```

### Project Setup

1. **Link Supabase Project**
   ```bash
   cd xstake-platform
   supabase link --project-ref YOUR_PROJECT_REF
   ```

2. **Verify Configuration**
   ```bash
   supabase status
   ```

## Local Development

### Start Local Supabase

```bash
# Start all Supabase services
supabase start

# This starts:
# - PostgreSQL database
# - Auth server
# - Storage server
# - Edge Functions runtime
# - Studio UI
```

### Serve Functions Locally

```bash
# Serve all functions
supabase functions serve

# Serve specific function
supabase functions serve health-check

# Serve with environment variables
supabase functions serve --env-file .env.local

# Serve with custom port
supabase functions serve --port 54321
```

### Hot Reload

Edge Functions support hot reload during development:
- Save changes to function files
- Functions automatically reload
- No need to restart the server

### Access Local Functions

```bash
# Base URL for local functions
http://localhost:54321/functions/v1/FUNCTION_NAME

# Example
curl http://localhost:54321/functions/v1/health-check
```

## Testing

### Manual Testing

#### 1. Health Check (No Auth)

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

#### 2. Authenticated Endpoint

```bash
# Get JWT token from your app first
TOKEN="your_jwt_token_here"

curl http://localhost:54321/functions/v1/get-user-profile \
  -H "Authorization: Bearer $TOKEN"
```

#### 3. POST Request with Body

```bash
curl -X POST http://localhost:54321/functions/v1/my-function \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "key": "value",
    "amount": 1000
  }'
```

### Automated Testing Script

Run the provided test script:

```bash
# Make script executable
chmod +x supabase/functions/test-local.sh

# Run tests
./supabase/functions/test-local.sh
```

### Unit Testing

Create test files for functions:

```typescript
// supabase/functions/my-function/test.ts
import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';

Deno.test('Function validation test', () => {
  // Test logic
  assertEquals(validateInput('test'), true);
});
```

Run tests:
```bash
deno test supabase/functions/my-function/test.ts
```

## Deployment

### Pre-Deployment Checklist

- [ ] All tests passing locally
- [ ] Functions tested with production-like data
- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] RLS policies verified
- [ ] Error handling implemented
- [ ] Logging added for debugging

### Deploy Single Function

```bash
# Deploy specific function
supabase functions deploy health-check

# Deploy with verbose output
supabase functions deploy health-check --debug
```

### Deploy All Functions

```bash
# Using deployment script (recommended)
chmod +x supabase/functions/deploy.sh
./supabase/functions/deploy.sh

# Or manually
supabase functions deploy
```

### Verify Deployment

```bash
# Test deployed function
curl https://YOUR_PROJECT.supabase.co/functions/v1/health-check

# Check function logs
supabase functions logs health-check
```

### Rollback

If deployment fails or causes issues:

```bash
# Redeploy previous version
git checkout PREVIOUS_COMMIT
supabase functions deploy FUNCTION_NAME

# Or restore from backup
git revert HEAD
supabase functions deploy
```

## Environment Configuration

### Local Environment

Create `.env.local` in project root:

```env
# Supabase Configuration
SUPABASE_URL=http://localhost:54321
SUPABASE_ANON_KEY=your_local_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_local_service_role_key

# Environment
ENVIRONMENT=development

# External Services (use test keys)
TWITTER_CLIENT_ID=test_client_id
TWITTER_CLIENT_SECRET=test_client_secret
PAYSTACK_SECRET_KEY=test_paystack_key
FLUTTERWAVE_SECRET_KEY=test_flutterwave_key
```

### Production Environment

Set secrets using Supabase CLI:

```bash
# Set individual secrets
supabase secrets set TWITTER_CLIENT_ID=prod_client_id
supabase secrets set TWITTER_CLIENT_SECRET=prod_client_secret
supabase secrets set PAYSTACK_SECRET_KEY=prod_paystack_key
supabase secrets set FLUTTERWAVE_SECRET_KEY=prod_flutterwave_key
supabase secrets set OPAY_SECRET_KEY=prod_opay_key

# Set from file
supabase secrets set --env-file .env.production

# List secrets (values are hidden)
supabase secrets list

# Unset secret
supabase secrets unset SECRET_NAME
```

### Environment Variables in Functions

Access environment variables in functions:

```typescript
const supabaseUrl = Deno.env.get('SUPABASE_URL');
const apiKey = Deno.env.get('PAYSTACK_SECRET_KEY');
const environment = Deno.env.get('ENVIRONMENT') || 'development';

// Check if variable exists
if (!apiKey) {
  throw new Error('PAYSTACK_SECRET_KEY not configured');
}
```

## CI/CD Integration

### GitHub Actions

Create `.github/workflows/deploy-functions.yml`:

```yaml
name: Deploy Edge Functions

on:
  push:
    branches:
      - main
    paths:
      - 'supabase/functions/**'

jobs:
  deploy:
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Supabase CLI
        uses: supabase/setup-cli@v1
        with:
          version: latest
      
      - name: Link Supabase Project
        run: supabase link --project-ref ${{ secrets.SUPABASE_PROJECT_REF }}
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
      
      - name: Deploy Functions
        run: supabase functions deploy
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
      
      - name: Verify Deployment
        run: |
          curl -f https://${{ secrets.SUPABASE_PROJECT_REF }}.supabase.co/functions/v1/health-check
```

### Required Secrets

Add these secrets to your GitHub repository:
- `SUPABASE_PROJECT_REF`: Your Supabase project reference
- `SUPABASE_ACCESS_TOKEN`: Personal access token from Supabase dashboard

### GitLab CI

Create `.gitlab-ci.yml`:

```yaml
deploy-functions:
  stage: deploy
  image: node:18
  only:
    - main
  script:
    - npm install -g supabase
    - supabase link --project-ref $SUPABASE_PROJECT_REF
    - supabase functions deploy
  variables:
    SUPABASE_ACCESS_TOKEN: $SUPABASE_ACCESS_TOKEN
```

## Monitoring

### View Function Logs

```bash
# View recent logs
supabase functions logs health-check

# Follow logs in real-time
supabase functions logs health-check --follow

# View logs with timestamp
supabase functions logs health-check --timestamps

# Filter by time range
supabase functions logs health-check --since 1h
```

### Supabase Dashboard

1. Navigate to **Functions** section
2. Select function to monitor
3. View:
   - Invocation count
   - Error rate
   - Response time
   - Recent logs
   - Resource usage

### Custom Logging

Add structured logging in functions:

```typescript
// Info logging
console.log('Processing request', {
  userId: user.id,
  action: 'create_bet',
  timestamp: new Date().toISOString(),
});

// Error logging
console.error('Database error', {
  error: error.message,
  code: error.code,
  userId: user.id,
});

// Performance logging
const startTime = Date.now();
// ... operation ...
const duration = Date.now() - startTime;
console.log('Operation completed', { duration, operation: 'fetch_profile' });
```

### Alerts

Set up alerts in Supabase Dashboard:
- High error rate (>5%)
- Slow response time (>2s)
- High invocation count
- Function failures

## Troubleshooting

### Common Issues

#### 1. Function Not Found

**Symptom**: 404 error when calling function

**Solutions**:
```bash
# Verify function is deployed
supabase functions list

# Redeploy function
supabase functions deploy FUNCTION_NAME

# Check function name matches directory name
ls supabase/functions/
```

#### 2. CORS Errors

**Symptom**: Browser blocks requests due to CORS

**Solutions**:
- Ensure `corsHeaders` are included in all responses
- Handle OPTIONS preflight requests
- Check CORS configuration in `_shared/cors.ts`

```typescript
// Correct CORS handling
if (req.method === 'OPTIONS') {
  return handleCorsPreflightRequest();
}

return new Response(JSON.stringify(data), {
  headers: {
    ...corsHeaders,
    'Content-Type': 'application/json',
  },
});
```

#### 3. Authentication Errors

**Symptom**: 401 Unauthorized errors

**Solutions**:
```bash
# Verify token is valid
curl https://YOUR_PROJECT.supabase.co/auth/v1/user \
  -H "Authorization: Bearer YOUR_TOKEN"

# Check token format
# Should be: "Bearer eyJ..."

# Verify RLS policies allow operation
# Check in Supabase Dashboard > Database > Policies
```

#### 4. Environment Variables Not Found

**Symptom**: Function fails with missing environment variable

**Solutions**:
```bash
# List current secrets
supabase secrets list

# Set missing secret
supabase secrets set VARIABLE_NAME=value

# Verify in function
console.log('Environment:', Deno.env.get('VARIABLE_NAME'));
```

#### 5. Function Timeout

**Symptom**: Function exceeds 60-second timeout

**Solutions**:
- Optimize database queries (add indexes)
- Reduce external API calls
- Break into smaller operations
- Use background jobs for long tasks
- Cache frequently accessed data

#### 6. Database Connection Errors

**Symptom**: Cannot connect to database

**Solutions**:
```typescript
// Use correct Supabase client
import { createAuthenticatedClient } from '../_shared/supabase.ts';

// Verify environment variables
const url = Deno.env.get('SUPABASE_URL');
const key = Deno.env.get('SUPABASE_ANON_KEY');

if (!url || !key) {
  throw new Error('Supabase configuration missing');
}
```

### Debug Mode

Enable debug logging:

```bash
# Deploy with debug output
supabase functions deploy FUNCTION_NAME --debug

# Serve with debug output
supabase functions serve --debug

# View detailed logs
supabase functions logs FUNCTION_NAME --level debug
```

### Performance Optimization

1. **Database Queries**
   - Use indexes for frequently queried columns
   - Limit result sets with `.limit()`
   - Use `.select()` to fetch only needed columns
   - Avoid N+1 queries

2. **Caching**
   - Cache static data in memory
   - Use Supabase Storage for large files
   - Implement CDN for static assets

3. **Code Optimization**
   - Minimize dependencies
   - Use efficient algorithms
   - Avoid unnecessary computations
   - Lazy load modules

### Getting Help

1. **Check Logs**
   ```bash
   supabase functions logs FUNCTION_NAME --follow
   ```

2. **Test Locally**
   ```bash
   supabase functions serve FUNCTION_NAME
   ```

3. **Review Documentation**
   - [Supabase Edge Functions Docs](https://supabase.com/docs/guides/functions)
   - [Deno Documentation](https://deno.land/manual)
   - Project README.md

4. **Community Support**
   - Supabase Discord
   - GitHub Discussions
   - Stack Overflow

## Best Practices

### 1. Version Control
- Commit function code to Git
- Use meaningful commit messages
- Tag releases for easy rollback
- Review changes before deployment

### 2. Testing
- Test locally before deploying
- Write unit tests for critical logic
- Test with production-like data
- Verify error handling

### 3. Security
- Never commit secrets to Git
- Use environment variables for sensitive data
- Validate all user input
- Implement rate limiting
- Use RLS policies

### 4. Monitoring
- Add logging for important operations
- Monitor error rates
- Track performance metrics
- Set up alerts for issues

### 5. Documentation
- Document function purpose and usage
- Include example requests/responses
- Document environment variables
- Keep README up to date

## Deployment Checklist

Before deploying to production:

- [ ] Code reviewed and approved
- [ ] All tests passing
- [ ] Functions tested locally
- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] RLS policies verified
- [ ] Error handling implemented
- [ ] Logging added
- [ ] Documentation updated
- [ ] Monitoring configured
- [ ] Rollback plan prepared
- [ ] Team notified of deployment

## Next Steps

1. **Implement Core Functions**
   - Payment processing functions
   - Bet resolution workflows
   - Notification triggers
   - Umpire assignment logic

2. **Set Up Monitoring**
   - Configure alerts
   - Set up error tracking
   - Monitor performance metrics

3. **Optimize Performance**
   - Add database indexes
   - Implement caching
   - Optimize queries

4. **Enhance Security**
   - Implement rate limiting
   - Add request validation
   - Set up audit logging

5. **Automate Deployment**
   - Set up CI/CD pipeline
   - Automate testing
   - Configure staging environment
