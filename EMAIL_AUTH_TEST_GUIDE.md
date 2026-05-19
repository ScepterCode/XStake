# Email Authentication Test Guide

## Manual End-to-End Test

### Prerequisites
- Dev server running at http://localhost:3000
- Supabase local instance running

### Test Steps

#### 1. Access the Homepage
1. Open browser to http://localhost:3000
2. Verify you see the landing page with:
   - "Turn Twitter Arguments into Fair Wagers" headline
   - Features grid (Secure Escrow, Neutral Umpires, Social Integration)
   - "Start Betting" and "How It Works" buttons
   - Login and Get Started buttons in header

#### 2. Navigate to Login Page
1. Click "Login" in the header OR "Get Started" button
2. Should redirect to http://localhost:3000/login
3. Verify you see:
   - Email and Password input fields
   - "Sign In" button
   - "Don't have an account? Sign up" link
   - "Continue with Twitter" button
   - "Why XStake?" features list

#### 3. Test Sign Up Flow
1. Click "Don't have an account? Sign up"
2. Form should switch to sign-up mode with:
   - Email field
   - Password field
   - Confirm Password field
   - "Sign Up" button
3. Enter test credentials:
   - Email: `testuser@example.com` (or any valid email format)
   - Password: `TestPass123!`
   - Confirm Password: `TestPass123!`
4. Click "Sign Up"
5. Expected result:
   - Green success message: "Account created! Please check your email to verify your account."
   - Form switches back to sign-in mode
   - (Note: Since email confirmations are disabled in local dev, you can sign in immediately)

#### 4. Test Sign In Flow
1. Enter the same credentials:
   - Email: `testuser@example.com`
   - Password: `TestPass123!`
2. Click "Sign In"
3. Expected result:
   - Should redirect to http://localhost:3000/dashboard
   - Dashboard should show user information
   - Navigation should show user menu

#### 5. Verify Session Persistence
1. Refresh the page (F5)
2. Expected result:
   - Should remain logged in
   - Still on dashboard page
   - User information still visible

#### 6. Test Sign Out
1. Click user menu in navigation
2. Click "Sign Out" or "Logout"
3. Expected result:
   - Should redirect to login page or homepage
   - No longer authenticated

#### 7. Test Invalid Credentials
1. Go to login page
2. Enter invalid credentials:
   - Email: `testuser@example.com`
   - Password: `WrongPassword123!`
3. Click "Sign In"
4. Expected result:
   - Red error message: "Invalid login credentials" or similar
   - Should remain on login page

## Automated Test (Alternative)

If you prefer automated testing, run:

```bash
cd xstake-platform
npx tsx scripts/test-email-auth.ts
```

This will programmatically test the authentication flow.

## Common Issues

### Issue: "Email address is invalid"
- **Cause**: Email format validation
- **Solution**: Use a standard email format like `user@example.com`

### Issue: "User already registered"
- **Cause**: Email already exists in database
- **Solution**: Use a different email or clear the database

### Issue: "Failed to create session"
- **Cause**: Supabase connection issue
- **Solution**: Verify Supabase is running with `npx supabase status`

### Issue: Redirect loop
- **Cause**: Middleware configuration
- **Solution**: Check `.env.local` has correct Supabase URLs

## Database Verification

To verify user was created in database:

```bash
cd xstake-platform
npx supabase db reset
# Then check users table
```

Or use Supabase Studio at http://127.0.0.1:54323

## Next Steps

After successful authentication test:
1. Test Twitter OAuth flow (requires Twitter Developer credentials)
2. Test phone verification flow
3. Test user profile management
4. Test wallet and payment integration
