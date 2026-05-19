# Twitter OAuth Setup Guide

This guide walks you through setting up Twitter/X OAuth 2.0 authentication for the XStake platform.

## Prerequisites

- Supabase project created and configured
- Twitter Developer account
- Access to Twitter Developer Portal

## Step 1: Create Twitter App

1. Go to [Twitter Developer Portal](https://developer.twitter.com/en/portal/dashboard)
2. Click "Create Project" or select existing project
3. Create a new App within the project
4. Note down your **App ID** (you'll need this later)

## Step 2: Configure Twitter App Settings

### App Settings

1. In your Twitter App dashboard, go to **Settings**
2. Under **User authentication settings**, click **Set up**

### OAuth 2.0 Settings

Configure the following:

**App permissions:**
- ☑ Read
- ☐ Write (optional, if you want to post tweets)
- ☐ Direct Messages (not needed)

**Type of App:**
- Select: **Web App, Automated App or Bot**

**App info:**
- **Callback URI / Redirect URL**: 
  ```
  https://YOUR_SUPABASE_PROJECT_REF.supabase.co/auth/v1/callback
  ```
  Replace `YOUR_SUPABASE_PROJECT_REF` with your actual Supabase project reference.
  
  Example: `https://bojlmeiecjvbkunaubwp.supabase.co/auth/v1/callback`

- **Website URL**: 
  ```
  https://your-domain.com
  ```
  Or for development: `http://localhost:3000`

### OAuth 2.0 Client ID and Secret

After saving, Twitter will generate:
- **Client ID** (looks like: `a1b2c3d4e5f6g7h8i9j0`)
- **Client Secret** (looks like: `a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0`)

**⚠️ IMPORTANT**: Save the Client Secret immediately - you won't be able to see it again!

## Step 3: Configure Supabase

### Enable Twitter Provider

1. Go to your [Supabase Dashboard](https://app.supabase.com)
2. Select your project
3. Navigate to **Authentication** → **Providers**
4. Find **Twitter** in the list
5. Toggle it to **Enabled**

### Add Twitter Credentials

In the Twitter provider settings:

1. **Client ID**: Paste your Twitter Client ID
2. **Client Secret**: Paste your Twitter Client Secret
3. Click **Save**

### Verify Callback URL

Supabase will show you the callback URL. Verify it matches what you entered in Twitter:
```
https://YOUR_SUPABASE_PROJECT_REF.supabase.co/auth/v1/callback
```

## Step 4: Update Environment Variables

Update your `.env.local` file:

```bash
# Supabase Configuration (already set)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_SUPABASE_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Twitter OAuth Configuration
TWITTER_CLIENT_ID=your_twitter_client_id
TWITTER_CLIENT_SECRET=your_twitter_client_secret

# Application Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000  # Change to production URL when deploying
```

## Step 5: Test the Integration

### Local Testing

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Navigate to `http://localhost:3000/login`

3. Click "Continue with Twitter"

4. You should be redirected to Twitter's authorization page

5. Authorize the application

6. You should be redirected back to your app at `/auth/callback`

7. If successful, you'll be redirected to `/dashboard`

### Verify User Creation

1. Go to Supabase Dashboard → **Authentication** → **Users**
2. You should see your user account listed
3. Check the **Provider** column - it should show "twitter"

### Check Database

1. Go to Supabase Dashboard → **Table Editor** → **users**
2. Verify your user profile was created with:
   - `twitter_id`
   - `twitter_handle`
   - `display_name`

## Step 6: Production Deployment

### Update Twitter App for Production

1. Go back to Twitter Developer Portal
2. Add your production callback URL:
   ```
   https://YOUR_SUPABASE_PROJECT_REF.supabase.co/auth/v1/callback
   ```

3. Add your production website URL:
   ```
   https://your-production-domain.com
   ```

### Update Environment Variables

For production deployment, update:

```bash
NEXT_PUBLIC_APP_URL=https://your-production-domain.com
```

## Troubleshooting

### Error: "Invalid callback URL"

**Cause**: Callback URL mismatch between Twitter and Supabase

**Solution**:
1. Verify the callback URL in Twitter Developer Portal exactly matches Supabase
2. Ensure there are no trailing slashes
3. Check for typos in the project reference

### Error: "Invalid client credentials"

**Cause**: Incorrect Client ID or Client Secret

**Solution**:
1. Regenerate credentials in Twitter Developer Portal
2. Update Supabase with new credentials
3. Clear browser cache and try again

### Error: "App not authorized"

**Cause**: Twitter app not properly configured

**Solution**:
1. Verify OAuth 2.0 is enabled in Twitter app settings
2. Check that required permissions are granted
3. Ensure app is not in "Restricted" mode

### User redirected to login after callback

**Cause**: Session not being created properly

**Solution**:
1. Check browser console for errors
2. Verify Supabase configuration is correct
3. Check that cookies are enabled in browser
4. Review Supabase logs for authentication errors

### "No session or user data received"

**Cause**: OAuth flow not completing properly

**Solution**:
1. Verify all OAuth scopes are approved
2. Check network tab for failed requests
3. Ensure Supabase project is not paused
4. Review Twitter app permissions

## Security Best Practices

### Protect Your Credentials

- ✅ Never commit `.env.local` to version control
- ✅ Use different credentials for development and production
- ✅ Rotate credentials regularly
- ✅ Use environment variables for all sensitive data

### Callback URL Security

- ✅ Only whitelist your actual domains
- ✅ Use HTTPS in production
- ✅ Don't use wildcards in callback URLs

### Token Management

- ✅ Tokens are stored in HTTP-only cookies (handled by Supabase)
- ✅ Automatic token refresh is implemented
- ✅ Tokens expire after 30 days of inactivity
- ✅ Users can revoke access at any time

## Additional Resources

- [Twitter OAuth 2.0 Documentation](https://developer.twitter.com/en/docs/authentication/oauth-2-0)
- [Supabase Auth Documentation](https://supabase.com/docs/guides/auth)
- [Supabase Twitter Auth Guide](https://supabase.com/docs/guides/auth/social-login/auth-twitter)

## Support

If you encounter issues:

1. Check Supabase logs: Dashboard → Logs → Auth Logs
2. Check browser console for JavaScript errors
3. Review Twitter Developer Portal for app status
4. Verify all environment variables are set correctly

## Next Steps

After successful Twitter OAuth setup:

1. ✅ Test authentication flow thoroughly
2. ⏭️ Implement phone verification (Task 3.3)
3. ⏭️ Add user profile management
4. ⏭️ Implement wallet functionality
5. ⏭️ Build betting features

---

**Setup Complete!** Your Twitter OAuth integration is now ready for use.
