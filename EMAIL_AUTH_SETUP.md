# Email/Password Authentication Setup

## Overview

The XStake platform now supports **dual authentication**:
1. **Email/Password** - For quick development and testing
2. **Twitter OAuth** - For production use (requires Twitter Developer setup)

## Quick Start with Email/Password

### 1. Enable Email Auth in Supabase

1. Go to your [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Navigate to **Authentication** → **Providers**
4. Find **Email** in the list
5. Toggle it to **Enabled**
6. Configure settings:
   - **Enable email confirmations**: Optional (disable for faster testing)
   - **Secure email change**: Enabled (recommended)
   - **Secure password change**: Enabled (recommended)
7. Click **Save**

### 2. Test the Authentication

#### Sign Up
1. Navigate to `http://localhost:3000/login`
2. Enter your email and password
3. Click "Don't have an account? Sign up"
4. Fill in the form and click "Sign Up"
5. If email confirmation is enabled, check your email
6. If disabled, you can sign in immediately

#### Sign In
1. Navigate to `http://localhost:3000/login`
2. Enter your email and password
3. Click "Sign In"
4. You'll be redirected to `/dashboard`

### 3. Create Test Accounts

You can create multiple test accounts for testing betting features:

```
User 1: test1@example.com / password123
User 2: test2@example.com / password123
User 3: test3@example.com / password123
```

## Features

### Email/Password Authentication
- ✅ Sign up with email and password
- ✅ Sign in with email and password
- ✅ Automatic user profile creation
- ✅ Password validation (minimum 6 characters)
- ✅ Email validation
- ✅ Error handling and user feedback
- ✅ Success messages

### Twitter OAuth (Optional)
- ⏸️ Available but requires Twitter Developer setup
- ⏸️ See `TWITTER_OAUTH_SETUP.md` for configuration
- ✅ Can be enabled alongside email auth

## User Profile Creation

When a user signs up with email/password, the system automatically:
1. Creates a Supabase Auth user
2. Creates a user profile in the `users` table with:
   - `id` (from Supabase Auth)
   - `email`
   - `display_name` (derived from email)
   - `account_status` set to 'active'
   - `wallet_balance` initialized to 0
   - Default timestamps

## Switching Between Auth Methods

Users can use either authentication method:
- **Email/Password**: Direct sign-in on the login page
- **Twitter OAuth**: Click "Continue with Twitter" button

Both methods create compatible user profiles in the database.

## Development Workflow

### Quick Testing Flow
1. Start dev server: `npm run dev`
2. Go to `http://localhost:3000/login`
3. Create a test account with email/password
4. Test betting features immediately
5. Create additional accounts for multi-user testing

### Production Deployment
1. Keep email/password enabled for flexibility
2. Configure Twitter OAuth for social login
3. Enable email confirmations for security
4. Set up proper email templates in Supabase

## Security Considerations

### Password Requirements
- Minimum 6 characters (enforced)
- Consider adding complexity requirements for production

### Email Verification
- **Development**: Disable for faster testing
- **Production**: Enable to prevent fake accounts

### Rate Limiting
Supabase provides built-in rate limiting for auth endpoints:
- Sign up: 30 requests per hour per IP
- Sign in: 30 requests per hour per IP
- Password reset: 30 requests per hour per IP

## Troubleshooting

### "Email not confirmed"
- Check your email for confirmation link
- Or disable email confirmation in Supabase settings

### "Invalid login credentials"
- Verify email and password are correct
- Check if account exists
- Try password reset if needed

### "User already registered"
- Email is already in use
- Try signing in instead
- Or use a different email

### Profile not created
- Check Supabase logs for errors
- Verify RLS policies allow inserts
- Check service role permissions

## Database Schema

The `users` table supports both auth methods:

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  email TEXT,
  twitter_id TEXT,
  twitter_handle TEXT,
  display_name TEXT NOT NULL,
  bio TEXT,
  avatar_url TEXT,
  wallet_balance DECIMAL(10,2) DEFAULT 0,
  account_status TEXT DEFAULT 'active',
  -- ... other fields
);
```

## Next Steps

After setting up authentication:
1. ✅ Test sign up and sign in
2. ✅ Create multiple test accounts
3. ✅ Test betting features with different users
4. ⏭️ Configure Twitter OAuth (optional)
5. ⏭️ Set up phone verification (Task 3.3)
6. ⏭️ Configure payment providers

## Support

If you encounter issues:
1. Check Supabase Dashboard → Authentication → Users
2. Review Supabase logs for errors
3. Check browser console for client-side errors
4. Verify environment variables are set correctly

---

**Setup Complete!** You can now use email/password authentication for development and testing.
