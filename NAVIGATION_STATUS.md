# Navigation Status Report

## Current Navigation Links

### Public Links (Always Visible)
- ✅ **XStake Logo** → Home page (`/`)
- ✅ **Browse Bets** → Bet feed page (`/bets`)
- ✅ **Create Bet** → Bet creation form (`/bets/create`)

### Authenticated User Links (Visible when logged in)
- ✅ **Wallet** → Wallet page (`/wallet`)
- ✅ **Profile** → User profile page (`/profile`)
- ✅ **Settings** → Settings page (`/settings`)
- ✅ **Logout** → Sign out button

### Umpire-Only Links (Visible when `profile.is_umpire === true`)
- ✅ **Umpire Dashboard** → Umpire cases page (`/umpire`)

## About the Umpire Dashboard Link

The "Umpire Dashboard" link is **conditionally displayed** based on the user's profile:

```typescript
{profile?.is_umpire && (
  <Link href="/umpire">
    Umpire Dashboard
  </Link>
)}
```

### Why You Might Not See It

The Umpire Dashboard link will **only appear** if:
1. ✅ You are logged in (`user` exists)
2. ✅ Your profile is loaded (`profile` exists)
3. ✅ Your profile has `is_umpire` set to `true`

### How to Become an Umpire

To see the Umpire Dashboard link, you need to:

1. **Set yourself as an umpire in the database**:
   ```sql
   UPDATE users 
   SET is_umpire = true, umpire_verified = true 
   WHERE twitter_handle = 'your_twitter_handle';
   ```

2. **Or use the Supabase Dashboard**:
   - Go to your Supabase project
   - Navigate to Table Editor → `users`
   - Find your user record
   - Set `is_umpire` to `true`
   - Set `umpire_verified` to `true` (optional, for verified umpires)

3. **Refresh the page** after updating the database

### Testing Umpire Access

To test the umpire functionality:

1. Update your user record in the database (see above)
2. Log out and log back in (to refresh the profile)
3. The "Umpire Dashboard" link should now appear in the navigation
4. Click it to access `/umpire` page

## Navigation Component Location

**File**: `src/components/layout/Navigation.tsx`

## Summary

✅ **Wallet link** - Added and working  
✅ **Umpire Dashboard link** - Already implemented, conditionally visible  

The umpire dashboard link is working as designed. It's a feature flag that only shows for users who have been designated as umpires in the database.

## Quick SQL to Make Yourself an Umpire

Run this in your Supabase SQL Editor (replace with your actual Twitter handle):

```sql
-- Find your user ID first
SELECT id, twitter_handle, is_umpire 
FROM users 
WHERE twitter_handle = 'your_twitter_handle';

-- Make yourself an umpire
UPDATE users 
SET is_umpire = true, 
    umpire_verified = true 
WHERE twitter_handle = 'your_twitter_handle';

-- Verify the change
SELECT id, twitter_handle, is_umpire, umpire_verified 
FROM users 
WHERE twitter_handle = 'your_twitter_handle';
```

After running this, log out and log back in to see the Umpire Dashboard link!
