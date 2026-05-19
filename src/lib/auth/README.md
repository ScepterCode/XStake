# Authentication System

This directory contains the complete Twitter/X OAuth 2.0 authentication implementation for the XStake platform.

## Overview

The authentication system implements:
- **Requirement 1.1**: Twitter/X OAuth 2.0 authentication
- **Requirement 1.5**: 30-day session persistence with automatic token refresh
- **Requirement 1.6**: Logout and token revocation

## Architecture

### Components

1. **twitter-oauth.ts** - Server-side OAuth functions
   - OAuth flow initiation
   - Callback handling and code exchange
   - User session management
   - Token refresh and validation

2. **twitter-oauth-client.ts** - Client-side OAuth functions
   - Browser-based authentication
   - Auth state listening
   - Session management

3. **jwt-manager.ts** - JWT token lifecycle management
   - Token validation and expiration checking
   - Automatic token refresh (5-minute buffer)
   - Session duration management (30 days)

4. **auth-context.tsx** - React context provider
   - Global auth state management
   - Automatic token refresh
   - Auth hooks for components

## Usage

### Server-Side (Server Components, API Routes)

```typescript
import { getCurrentUser, logout, refreshAuthToken } from '@/lib/auth'

// Get current user
const user = await getCurrentUser()

// Refresh token
const newToken = await refreshAuthToken()

// Logout
await logout()
```

### Client-Side (Client Components)

```typescript
import { signInWithTwitter, signOut, useAuth } from '@/lib/auth'

// In a component
function LoginButton() {
  const handleLogin = async () => {
    await signInWithTwitter()
  }
  
  return <button onClick={handleLogin}>Login with Twitter</button>
}

// Using the auth hook
function Profile() {
  const { user, loading, signOut } = useAuth()
  
  if (loading) return <div>Loading...</div>
  if (!user) return <div>Not authenticated</div>
  
  return (
    <div>
      <p>Welcome @{user.twitter_handle}</p>
      <button onClick={signOut}>Logout</button>
    </div>
  )
}
```

### Protected Routes

```typescript
import { useRequireAuth } from '@/lib/auth'

function ProtectedPage() {
  const { user, loading } = useRequireAuth()
  
  if (loading) return <div>Loading...</div>
  
  return <div>Protected content for {user.twitter_handle}</div>
}
```

## OAuth Flow

1. User clicks "Login with Twitter" button
2. `signInWithTwitter()` redirects to Twitter OAuth consent screen
3. User authorizes the application
4. Twitter redirects to `/auth/callback` with authorization code
5. Callback handler exchanges code for session tokens
6. User profile is created/updated in database
7. User is redirected to dashboard or phone verification

## Token Management

### Session Duration
- **Access Token**: 1 hour (managed by Supabase)
- **Refresh Token**: 30 days (Requirement 1.5)
- **Auto-refresh**: Triggered when token expires in < 5 minutes

### Token Refresh Strategy

The system automatically refreshes tokens using two mechanisms:

1. **Middleware Refresh**: On each request, middleware checks token validity
2. **Client-side Refresh**: AuthContext checks every minute and refreshes if needed

```typescript
// Manual refresh
import { refreshSession } from '@/lib/auth'

const success = await refreshSession()
```

## Security Features

### Token Storage
- Tokens stored in HTTP-only cookies (managed by Supabase)
- No token exposure to JavaScript
- Secure, SameSite cookie attributes

### Session Validation
- Token expiration checking
- Automatic refresh before expiration
- Graceful handling of expired sessions

### Logout
- Complete token revocation
- Cookie cleanup
- Redirect to login page

## Configuration

### Environment Variables

Required in `.env.local`:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Twitter OAuth (configured in Supabase Dashboard)
TWITTER_CLIENT_ID=your_twitter_client_id
TWITTER_CLIENT_SECRET=your_twitter_client_secret

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Supabase Configuration

1. Go to Supabase Dashboard → Authentication → Providers
2. Enable Twitter provider
3. Add Twitter API credentials:
   - Client ID (from Twitter Developer Portal)
   - Client Secret (from Twitter Developer Portal)
4. Set callback URL: `https://your-project.supabase.co/auth/v1/callback`

### Twitter Developer Setup

1. Create app at https://developer.twitter.com/
2. Enable OAuth 2.0
3. Add callback URL: `https://your-project.supabase.co/auth/v1/callback`
4. Request scopes: `tweet.read`, `users.read`, `offline.access`
5. Copy Client ID and Client Secret to Supabase

## API Reference

### Server Functions

#### `getCurrentUser()`
Returns the currently authenticated user or null.

```typescript
const user = await getCurrentUser()
// Returns: { id, twitter_id, twitter_handle, email } | null
```

#### `refreshAuthToken()`
Refreshes the access token using the refresh token.

```typescript
const newToken = await refreshAuthToken()
// Returns: string | null
```

#### `logout()`
Signs out the user and revokes all tokens.

```typescript
const success = await logout()
// Returns: boolean
```

#### `isSessionValid()`
Checks if the current session is valid and not expired.

```typescript
const valid = await isSessionValid()
// Returns: boolean
```

### Client Functions

#### `signInWithTwitter()`
Initiates Twitter OAuth flow (redirects to Twitter).

```typescript
await signInWithTwitter()
```

#### `signOut()`
Signs out the user (client-side).

```typescript
const success = await signOut()
```

#### `isAuthenticated()`
Checks if user is currently authenticated.

```typescript
const authenticated = await isAuthenticated()
```

#### `onAuthStateChange(callback)`
Listens to authentication state changes.

```typescript
const unsubscribe = onAuthStateChange((user) => {
  console.log('Auth state changed:', user)
})

// Later: unsubscribe()
```

### Hooks

#### `useAuth()`
Access auth state and functions in components.

```typescript
const { user, session, loading, signOut, refreshAuth } = useAuth()
```

#### `useRequireAuth()`
Require authentication, redirect to login if not authenticated.

```typescript
const { user, loading } = useRequireAuth()
```

#### `useRedirectIfAuthenticated(redirectTo?)`
Redirect if already authenticated (for login pages).

```typescript
useRedirectIfAuthenticated('/dashboard')
```

## Testing

### Manual Testing

1. Start development server: `npm run dev`
2. Navigate to `/login`
3. Click "Continue with Twitter"
4. Authorize the application
5. Verify redirect to dashboard
6. Check user profile display
7. Test logout functionality

### Token Refresh Testing

1. Login and wait for token to approach expiration
2. Verify automatic refresh occurs
3. Check console for refresh logs
4. Verify no interruption to user experience

## Troubleshooting

### "Twitter OAuth credentials not configured"
- Ensure `TWITTER_CLIENT_ID` and `TWITTER_CLIENT_SECRET` are set
- Verify credentials are correct in Supabase Dashboard

### "OAuth callback failed"
- Check callback URL matches in Twitter Developer Portal
- Verify Supabase project URL is correct
- Check browser console for detailed error

### "No session or user data received"
- Verify Twitter app has correct scopes enabled
- Check Supabase logs for authentication errors
- Ensure user authorized all requested permissions

### Token refresh fails
- Check refresh token is valid and not expired
- Verify Supabase configuration is correct
- Check network connectivity

## Future Enhancements

- [ ] Add phone verification integration (Task 3.3)
- [ ] Implement two-factor authentication
- [ ] Add session management dashboard
- [ ] Implement device tracking
- [ ] Add suspicious login detection
- [ ] Implement rate limiting for auth endpoints
