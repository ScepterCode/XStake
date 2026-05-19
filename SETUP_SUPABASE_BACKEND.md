# Supabase Backend Setup Guide

This guide will help you set up the Supabase backend for the XStake platform, including database migrations and edge function deployment.

## Current Issues

Based on the terminal logs, we're seeing these errors:

1. **Database Permission Error**: `permission denied for table users`
   - RLS policies need to be updated to allow public access to certain tables
   
2. **Failed to Fetch Errors**: Edge functions are not deployed
   - Functions like `get-bets`, `get-user-profile` need to be deployed to Supabase

3. **Password Validation Error**: ✅ **FIXED** - Login form now correctly validates passwords only during signup

## Prerequisites

- Node.js and npm installed
- Supabase project created (you already have this)
- `.env.local` configured with Supabase credentials (you already have this)

## Step 1: Install Supabase CLI

### Windows Installation

Open PowerShell as Administrator and run:

```powershell
# Using npm (recommended)
npm install -g supabase

# Verify installation
supabase --version
```

Alternative installation methods:
- **Scoop**: `scoop install supabase`
- **Chocolatey**: `choco install supabase`

## Step 2: Link Your Supabase Project

```bash
cd xstake-platform

# Link to your Supabase project
supabase link --project-ref bojlmeiecjvbkunaubwp
```

When prompted, enter your Supabase database password (you can find this in your Supabase dashboard under Settings > Database).

## Step 3: Apply Database Migrations

### Option A: Using Supabase CLI (Recommended)

```bash
# Apply all pending migrations
supabase db push

# Or apply migrations one by one
supabase migration up
```

### Option B: Using Supabase Dashboard (Manual)

If the CLI doesn't work, you can apply migrations manually:

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/bojlmeiecjvbkunaubwp
2. Navigate to **SQL Editor**
3. Open and run the migration file: `supabase/migrations/20260515000000_fix_public_access.sql`
4. Click **Run** to execute the SQL

The migration will:
- Grant public SELECT access to `users`, `bets`, `bet_umpires`, and `bet_evidence` tables
- Update RLS policies to allow anonymous users to view public data
- Fix the "permission denied" errors

## Step 4: Deploy Edge Functions

### Deploy All Functions

```bash
cd xstake-platform

# Deploy all edge functions
supabase functions deploy
```

### Deploy Individual Functions

If you want to deploy functions one by one:

```bash
# Core functions (deploy these first)
supabase functions deploy health-check
supabase functions deploy get-bets
supabase functions deploy get-user-profile
supabase functions deploy create-bet
supabase functions deploy accept-bet

# Resolution functions
supabase functions deploy propose-resolution
supabase functions deploy accept-resolution
supabase functions deploy escalate-to-umpire

# Umpire functions
supabase functions deploy submit-umpire-decision
supabase functions deploy get-umpire-stats

# Profile functions
supabase functions deploy update-user-profile

# Payment functions
supabase functions deploy initialize-payment
supabase functions deploy verify-payment
supabase functions deploy payment-webhook

# Phone verification
supabase functions deploy verify-phone
```

### Verify Deployment

After deploying, test the functions:

```bash
# Test health check (no auth required)
curl https://bojlmeiecjvbkunaubwp.supabase.co/functions/v1/health-check

# Expected response:
# {"success":true,"data":{"status":"healthy","timestamp":"...","environment":"production","version":"1.0.0"}}
```

## Step 5: Set Environment Variables for Edge Functions

Edge functions need access to environment variables (API keys, secrets, etc.). Set them using:

```bash
# Set secrets for edge functions
supabase secrets set TWITTER_CLIENT_ID=your_twitter_client_id
supabase secrets set TWITTER_CLIENT_SECRET=your_twitter_client_secret
supabase secrets set PAYSTACK_SECRET_KEY=your_paystack_secret_key
supabase secrets set FLUTTERWAVE_SECRET_KEY=your_flutterwave_secret_key
supabase secrets set OPAY_SECRET_KEY=your_opay_secret_key

# For SMS verification (if using Twilio)
supabase secrets set TWILIO_ACCOUNT_SID=your_twilio_account_sid
supabase secrets set TWILIO_AUTH_TOKEN=your_twilio_auth_token
supabase secrets set TWILIO_VERIFY_SERVICE_SID=your_twilio_verify_service_sid

# For SMS verification (if using Termii)
supabase secrets set TERMII_API_KEY=your_termii_api_key
supabase secrets set TERMII_SENDER_ID=XStake

# List all secrets (values are hidden)
supabase secrets list
```

**Note**: You can skip setting the payment and SMS secrets for now if you're just testing. The core functions (get-bets, get-user-profile) don't require them.

## Step 6: Test the Application

After completing the above steps:

1. **Restart the development server** (if it's still running):
   ```bash
   # Stop the server (Ctrl+C)
   # Start it again
   npm run dev
   ```

2. **Test the Browse Bets page**: http://localhost:3000/bets
   - Should now load without "Failed to fetch" errors

3. **Test the Profile page**: http://localhost:3000/profile
   - Should now load without "permission denied" errors

4. **Test Login**: http://localhost:3000/login
   - Password validation error is now fixed
   - You can sign up and sign in with email/password

## Troubleshooting

### Issue: "supabase: command not found"

**Solution**: Make sure npm global bin directory is in your PATH:

```powershell
# Check npm global bin path
npm config get prefix

# Add to PATH if needed (replace with your npm prefix path)
$env:Path += ";C:\Users\YOUR_USERNAME\AppData\Roaming\npm"
```

### Issue: "Failed to link project"

**Solution**: 
1. Get your database password from Supabase Dashboard > Settings > Database
2. Try linking again with the password

### Issue: "Migration failed"

**Solution**: Apply the migration manually through the Supabase Dashboard SQL Editor (see Option B above)

### Issue: "Function deployment failed"

**Solution**:
1. Check function logs: `supabase functions logs FUNCTION_NAME`
2. Verify the function code has no syntax errors
3. Try deploying one function at a time to identify the problematic one

### Issue: "CORS errors in browser"

**Solution**: Edge functions include CORS headers by default. If you still see CORS errors:
1. Check that the function is deployed correctly
2. Verify the function URL in your `.env.local` matches your Supabase project URL
3. Clear browser cache and try again

## Quick Start (Minimal Setup)

If you just want to get the app running quickly:

1. **Install Supabase CLI**: `npm install -g supabase`
2. **Link project**: `supabase link --project-ref bojlmeiecjvbkunaubwp`
3. **Apply migration**: Run the SQL from `supabase/migrations/20260515000000_fix_public_access.sql` in Supabase Dashboard SQL Editor
4. **Deploy core functions**:
   ```bash
   supabase functions deploy health-check
   supabase functions deploy get-bets
   supabase functions deploy get-user-profile
   supabase functions deploy create-bet
   supabase functions deploy accept-bet
   ```
5. **Restart dev server**: `npm run dev`
6. **Test**: Visit http://localhost:3000/bets

## Next Steps

After the backend is set up:

1. **Configure Twitter OAuth** (optional for now)
   - See `TWITTER_OAUTH_SETUP.md` for instructions

2. **Configure Payment Providers** (optional for now)
   - See `src/lib/payments/README.md` for instructions

3. **Configure SMS Verification** (optional for now)
   - See `SMS_VERIFICATION_SETUP.md` for instructions

4. **Test the full workflow**:
   - Sign up with email/password
   - Create a bet
   - Accept a bet
   - Browse bets feed

## Summary

The main issues were:
1. ✅ **Password validation error** - Fixed in the login form
2. ⏳ **Database permissions** - Need to apply migration
3. ⏳ **Edge functions not deployed** - Need to deploy functions

Once you complete Steps 1-4 above, all three issues will be resolved and the application will work correctly.

## Support

If you encounter any issues:
1. Check the Supabase Dashboard logs
2. Check function logs: `supabase functions logs FUNCTION_NAME`
3. Check the browser console for client-side errors
4. Check the terminal for server-side errors

