# Email Rate Limiting - Complete Fix

## The Problem
You're getting email rate limit errors even though you've only sent a few emails.

## Root Causes Identified

There are **THREE** separate rate limit settings in Supabase:

1. **`[auth.rate_limit] email_sent`** - Total emails per hour (now set to 1000)
2. **`[auth.email] max_frequency`** - Minimum time between emails to SAME address (now set to 0s)
3. **Supabase needs to be restarted** - Config changes don't apply until restart

## Current Configuration

Your `supabase/config.toml` now has:

```toml
[auth.rate_limit]
email_sent = 1000  # Was 100, now 1000 emails per hour

[auth.email]
max_frequency = "0s"  # Was "1s", now disabled (no frequency limit)
```

## CRITICAL: You MUST Restart Supabase

**Config changes do NOT take effect until Supabase is restarted!**

### Step 1: Check if Docker is Running

Open Docker Desktop and make sure it's running. You should see "Docker Desktop is running" in the system tray.

### Step 2: Restart Supabase

```bash
cd xstake-platform
npx supabase stop
npx supabase start
```

### Step 3: Verify the Restart

After `npx supabase start`, you should see output like:

```
Started supabase local development setup.

         API URL: http://127.0.0.1:54321
     GraphQL URL: http://127.0.0.1:54321/graphql/v1
          DB URL: postgresql://postgres:postgres@127.0.0.1:54322/postgres
      Studio URL: http://127.0.0.1:54323
    Inbucket URL: http://127.0.0.1:54324
      JWT secret: ...
        anon key: ...
service_role key: ...
```

## If Restart Fails

### Error: "Docker not running"
1. Open Docker Desktop
2. Wait for it to fully start
3. Try the restart commands again

### Error: "Port already in use"
1. Run: `npx supabase stop`
2. Wait 10 seconds
3. Run: `npx supabase start`

### Error: "Container not found"
1. Run: `npx supabase stop`
2. Run: `docker ps -a` to see all containers
3. Manually stop any supabase containers: `docker stop <container_id>`
4. Run: `npx supabase start`

## Testing After Restart

1. Go to http://localhost:3000/auth/reset-password
2. Enter your email
3. Click "Send Reset Link"
4. Try again immediately (should work now!)
5. Check Inbucket: http://localhost:54324

You should be able to send multiple password reset emails without any rate limit errors.

## Why This Happens

Supabase Auth has **two layers** of email rate limiting:

1. **Global limit** (`email_sent = 1000`) - Total emails per hour across all users
2. **Per-address limit** (`max_frequency = "0s"`) - Time between emails to same address

The second one was catching you! Even though you only sent 1 email, trying to send another to the same address within 1 second would fail.

## Verification Commands

After restarting, verify the config is loaded:

```bash
# Check if Supabase is running
npx supabase status

# View Supabase logs (look for rate limit messages)
docker logs supabase_auth_xstake-platform
```

## If STILL Getting Rate Limits

If you're still getting rate limit errors after restarting:

1. **Clear browser cache and cookies**
2. **Wait 5 minutes** (rate limit window might need to reset)
3. **Try a different email address** for testing
4. **Check Supabase logs**:
   ```bash
   docker logs supabase_auth_xstake-platform --tail 50
   ```

## Alternative: Disable Rate Limiting Entirely

If you want to completely disable rate limiting for development, you can comment out the entire rate_limit section:

```toml
# [auth.rate_limit]
# email_sent = 1000
# sms_sent = 1000
# anonymous_users = 1000
# token_refresh = 1000
# sign_in_sign_ups = 1000
# token_verifications = 1000
# web3 = 1000
```

Then restart Supabase again.

## Summary

The fix is in place, but **you must restart Supabase** for it to work:

```bash
cd xstake-platform
npx supabase stop
npx supabase start
```

After restart, you should be able to send password reset emails without any rate limiting issues!
