# Email Confirmation PKCE Error - Fixed

## Problem
User successfully registered with email/password, received a confirmation email, but clicking the confirmation link resulted in a PKCE error:
```
PKCE code verifier not found in storage. This can happen if the auth flow was initiated in a different browser or device, or if the storage was cleared.
```

## Root Cause
Even though `enable_confirmations = false` in `supabase/config.toml`, Supabase local development still sends confirmation emails. When users click these links, the PKCE flow fails because:

1. The confirmation link uses a different auth flow than the initial signup
2. The PKCE code verifier is stored in browser storage during OAuth flows, not email confirmation flows
3. The callback route wasn't properly handling email confirmation callbacks

## Solution Implemented

### 1. Updated Auth Callback Route (`src/app/auth/callback/route.ts`)
Added support for **both** OAuth callbacks AND email confirmation callbacks:

```typescript
// Handle email confirmation links (token_hash present)
if (token_hash && type) {
  const { data, error: verifyError } = await supabase.auth.verifyOtp({
    token_hash,
    type: type as any,
  })
  
  if (data.user) {
    // Email confirmed successfully, redirect to dashboard
    return NextResponse.redirect(`${requestUrl.origin}/dashboard`)
  }
}
```

### 2. Updated Login Page (`src/app/login/page.tsx`)
Modified signup flow to:
- Check if user gets an immediate session (when confirmations are disabled)
- Redirect directly to dashboard if session exists
- Handle profile creation with duplicate key error handling
- Only show "check your email" message if no session is created

```typescript
if (data.user && data.session) {
  // User is immediately signed in (confirmations disabled)
  // Create profile and redirect to dashboard
  router.push('/dashboard')
} else if (data.user && !data.session) {
  // Email confirmation required (shouldn't happen with enable_confirmations=false)
  setSuccess('Account created! You can now sign in.')
}
```

## Current Configuration

In `supabase/config.toml`:
```toml
[auth.email]
enable_signup = true
enable_confirmations = false  # Email confirmation disabled
```

## Expected Behavior Now

### Scenario 1: Normal Signup (Confirmations Disabled)
1. User signs up with email/password
2. User immediately gets a session
3. Profile is created in database
4. User is redirected to `/dashboard`
5. **No email confirmation needed**

### Scenario 2: If Confirmation Email is Sent (Edge Case)
1. User signs up with email/password
2. Supabase sends confirmation email (shouldn't happen but might in some cases)
3. User clicks confirmation link
4. Callback route handles it with `verifyOtp()`
5. User is redirected to `/dashboard`
6. **No PKCE error**

## Testing Instructions

### Test 1: Normal Signup
```bash
1. Go to http://localhost:3000/login
2. Click "Don't have an account? Sign up"
3. Enter email: test@example.com
4. Enter password: password123
5. Confirm password: password123
6. Click "Sign Up"
7. ✅ Should redirect to dashboard immediately
```

### Test 2: Sign In
```bash
1. Go to http://localhost:3000/login
2. Enter email: test@example.com
3. Enter password: password123
4. Click "Sign In"
5. ✅ Should redirect to dashboard
```

### Test 3: Password Reset Flow
```bash
1. Go to http://localhost:3000/login
2. Click "Forgot password?"
3. Enter your email address
4. Click "Send Reset Link"
5. ✅ Check Inbucket (http://localhost:54324) for reset email
6. Click the reset link in the email
7. Enter new password (twice)
8. Click "Update Password"
9. ✅ Should redirect to dashboard with new password
```

### Test 4: Email Confirmation Link (If Received)
```bash
1. If you receive a confirmation email
2. Click the confirmation link
3. ✅ Should redirect to dashboard (no PKCE error)
```

## Files Modified

1. **`src/app/auth/callback/route.ts`**
   - Added email confirmation handling with `verifyOtp()`
   - Handles both OAuth and email confirmation flows

2. **`src/app/login/page.tsx`**
   - Updated signup flow to check for immediate session
   - Redirect to dashboard when session exists
   - Better error handling for profile creation
   - **Added "Forgot password?" link** for password recovery

3. **`src/app/auth/reset-password/page.tsx`** (NEW)
   - Password reset request page
   - Sends password reset email to user
   - Clean UI with success/error states

4. **`src/app/auth/update-password/page.tsx`** (NEW)
   - Password update page (accessed via reset link)
   - Validates session from reset link
   - Updates user password securely
   - Redirects to dashboard on success

## Notes

- Email confirmations are **disabled** in local development for easier testing
- The callback route now handles **both** OAuth and email confirmation flows
- Users should be able to sign up and immediately access the dashboard
- If confirmation emails are still sent, clicking them will work without PKCE errors

## Next Steps

If you still receive confirmation emails:
1. Restart Supabase: `npx supabase stop && npx supabase start`
2. Clear browser storage and cookies
3. Try signing up with a new email address

The system should now work correctly whether confirmations are enabled or disabled!
