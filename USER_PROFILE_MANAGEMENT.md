# User Profile Management System

## Overview

The User Profile Management System provides comprehensive functionality for storing, retrieving, and updating user profile data with verification status tracking. This implementation validates **Requirements 1.4** (User data storage and retrieval) and **8.4** (Profile update and verification status tracking).

## Components

### 1. Backend - Edge Functions

#### `get-user-profile` Edge Function
**Location:** `supabase/functions/get-user-profile/index.ts`

**Purpose:** Retrieve user profile information

**Endpoint:** `GET /functions/v1/get-user-profile`

**Query Parameters:**
- `userId` (optional): UUID of user to fetch. Defaults to authenticated user.

**Features:**
- User authentication required
- RLS policy enforcement
- Returns public profile information
- Supports fetching own profile or other users' profiles

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "twitter_handle": "string",
    "display_name": "string",
    "reputation_score": 100.00,
    "is_umpire": false,
    "total_bets_created": 0,
    "total_bets_won": 0,
    "total_amount_won": 0.00,
    "created_at": "timestamp"
  }
}
```

#### `update-user-profile` Edge Function
**Location:** `supabase/functions/update-user-profile/index.ts`

**Purpose:** Update user profile information with validation

**Endpoint:** `PUT /functions/v1/update-user-profile`

**Request Body:**
```json
{
  "display_name": "string (optional, max 100 chars)",
  "twitter_handle": "string (optional, max 50 chars, alphanumeric + underscore)",
  "phone_number": "string (optional, max 20 chars, international format)"
}
```

**Features:**
- User authentication required
- Input validation for all fields
- Automatic phone verification reset when phone number changes
- Unique constraint enforcement for phone numbers
- RLS policy enforcement (users can only update their own profile)

**Validation Rules:**
- `display_name`: 1-100 characters, non-empty after trimming
- `twitter_handle`: 1-15 alphanumeric characters or underscores, optional @ prefix
- `phone_number`: Valid international format (E.164), max 20 characters

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "twitter_handle": "string",
    "display_name": "string",
    "phone_number": "string",
    "phone_verified": false,
    "reputation_score": 100.00,
    "is_umpire": false,
    "updated_at": "timestamp"
  },
  "message": "Profile updated successfully"
}
```

### 2. Client-Side API

#### User Profile API
**Location:** `src/lib/api/user-profile.ts`

**Functions:**

##### `getCurrentUserProfile()`
Fetches the authenticated user's profile.

```typescript
const profile = await getCurrentUserProfile();
```

##### `getUserProfile(userId: string)`
Fetches a specific user's profile by ID.

```typescript
const profile = await getUserProfile('user-uuid');
```

##### `updateUserProfile(updateData: UpdateProfileData)`
Updates the current user's profile.

```typescript
const updatedProfile = await updateUserProfile({
  display_name: 'New Name',
  twitter_handle: 'newhandle'
});
```

##### `getUserProfileDirect(userId?: string)`
Fetches profile directly from database (bypasses edge function).

```typescript
const profile = await getUserProfileDirect();
```

##### `updateUserProfileDirect(updateData: UpdateProfileData)`
Updates profile directly in database (bypasses edge function).

```typescript
const profile = await updateUserProfileDirect({
  display_name: 'New Name'
});
```

##### `checkPhoneVerificationStatus()`
Checks if the current user's phone is verified.

```typescript
const isVerified = await checkPhoneVerificationStatus();
```

##### `getVerificationStatus()`
Gets both phone and umpire verification status.

```typescript
const status = await getVerificationStatus();
// { phoneVerified: boolean, umpireVerified: boolean }
```

##### `subscribeToProfileUpdates(userId: string, callback: Function)`
Subscribes to real-time profile updates.

```typescript
const unsubscribe = subscribeToProfileUpdates(userId, (profile) => {
  console.log('Profile updated:', profile);
});

// Later: unsubscribe();
```

### 3. UI Components

#### ProfileManager Component
**Location:** `src/components/profile/ProfileManager.tsx`

**Purpose:** Complete profile management UI with editing capabilities

**Features:**
- Display user profile information
- Edit display name, Twitter handle, and phone number
- Show verification status (phone and umpire)
- Display profile statistics (reputation, bets won, bets created)
- Real-time updates via Supabase subscriptions
- Form validation and error handling
- Success/error message display

**Props:**
```typescript
interface ProfileManagerProps {
  onProfileUpdate?: (profile: UserProfile) => void;
  showVerificationStatus?: boolean;
}
```

**Usage:**
```tsx
<ProfileManager 
  showVerificationStatus={true}
  onProfileUpdate={(profile) => console.log('Updated:', profile)}
/>
```

#### Profile Page
**Location:** `src/app/profile/page.tsx`

**Purpose:** Dedicated page for profile management

**Route:** `/profile`

**Features:**
- Full-page profile management interface
- Responsive design
- SEO metadata

## Database Schema

### Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    twitter_id VARCHAR(50) UNIQUE NOT NULL,
    twitter_handle VARCHAR(50) NOT NULL,
    display_name VARCHAR(100),
    phone_number VARCHAR(20) UNIQUE,
    phone_verified BOOLEAN DEFAULT FALSE,
    reputation_score DECIMAL(5,2) DEFAULT 100.00,
    is_umpire BOOLEAN DEFAULT FALSE,
    umpire_verified BOOLEAN DEFAULT FALSE,
    wallet_balance DECIMAL(12,2) DEFAULT 0.00,
    total_bets_created INTEGER DEFAULT 0,
    total_bets_won INTEGER DEFAULT 0,
    total_amount_won DECIMAL(12,2) DEFAULT 0.00,
    account_status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_active_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### Indexes
- `idx_users_twitter_id`: Fast lookup by Twitter ID
- `idx_users_phone_number`: Fast lookup by phone number
- `idx_users_reputation`: Sorted reputation queries
- `idx_users_account_status`: Filter by account status

### Row Level Security (RLS) Policies

#### View Own Profile
```sql
CREATE POLICY "Users can view their own complete profile" ON users
    FOR SELECT 
    USING (auth.uid()::text = id::text);
```

#### Update Own Profile
```sql
CREATE POLICY "Users can update only their own profile" ON users
    FOR UPDATE 
    USING (auth.uid()::text = id::text)
    WITH CHECK (auth.uid()::text = id::text);
```

#### View Public Profiles
```sql
CREATE POLICY "Public can view user profiles" ON users
    FOR SELECT 
    USING (true);
```

### Triggers

#### Update Timestamp
Automatically updates `updated_at` when profile is modified:
```sql
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();
```

## Testing

### Unit Tests
**Location:** `tests/unit/user-profile.test.ts`

**Coverage:**
- ✅ User data storage and retrieval (Requirement 1.4)
- ✅ Profile update functionality (Requirement 8.4)
- ✅ Verification status tracking (Requirement 8.4)
- ✅ Input validation
- ✅ Unique constraints
- ✅ Default values
- ✅ Data integrity

**Test Results:** 17/17 tests passing

**Run Tests:**
```bash
npm test -- tests/unit/user-profile.test.ts --run
```

## Security Features

### Authentication
- All profile operations require valid JWT token
- RLS policies enforce user can only update their own profile
- Service role key required for administrative operations

### Input Validation
- Display name: 1-100 characters, trimmed
- Twitter handle: 1-15 alphanumeric/underscore characters
- Phone number: Valid international format (E.164)

### Data Protection
- Phone verification automatically reset when phone number changes
- Unique constraints on twitter_id and phone_number
- Immutable fields (id, twitter_id, created_at) protected

### Error Handling
- Duplicate phone number: 409 Conflict
- Duplicate twitter handle: Allowed (handles can change)
- Invalid input: 400 Bad Request with detailed error messages
- Authentication failure: 401 Unauthorized
- Database errors: 500 Internal Server Error with logging

## API Usage Examples

### Fetch Current User Profile
```typescript
import { getCurrentUserProfile } from '@/lib/api/user-profile';

const profile = await getCurrentUserProfile();
console.log(profile.display_name);
console.log(profile.reputation_score);
```

### Update Profile
```typescript
import { updateUserProfile } from '@/lib/api/user-profile';

try {
  const updated = await updateUserProfile({
    display_name: 'John Doe',
    twitter_handle: 'johndoe'
  });
  console.log('Profile updated:', updated);
} catch (error) {
  console.error('Update failed:', error.message);
}
```

### Check Verification Status
```typescript
import { getVerificationStatus } from '@/lib/api/user-profile';

const status = await getVerificationStatus();
if (!status.phoneVerified) {
  // Prompt user to verify phone
}
```

### Real-time Updates
```typescript
import { subscribeToProfileUpdates } from '@/lib/api/user-profile';

const unsubscribe = subscribeToProfileUpdates(userId, (profile) => {
  // Update UI with new profile data
  setProfile(profile);
});

// Clean up on unmount
return () => unsubscribe();
```

## Edge Function Deployment

### Deploy Update Profile Function
```bash
cd xstake-platform/supabase/functions
supabase functions deploy update-user-profile
```

### Test Locally
```bash
supabase functions serve update-user-profile
```

### Test with curl
```bash
curl -X PUT http://localhost:54321/functions/v1/update-user-profile \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"display_name": "Test User"}'
```

## Requirements Validation

### Requirement 1.4: User data storage and retrieval ✅
- ✅ User profiles stored in PostgreSQL database
- ✅ All required fields (twitter_id, twitter_handle, phone_number, etc.)
- ✅ Efficient retrieval via edge functions and direct database queries
- ✅ RLS policies for secure data access
- ✅ Indexed for performance

### Requirement 8.4: Profile update and verification status tracking ✅
- ✅ Profile update functionality with validation
- ✅ Phone verification status tracking (phone_verified field)
- ✅ Umpire verification status tracking (umpire_verified field)
- ✅ Automatic verification reset when phone number changes
- ✅ Updated_at timestamp tracking
- ✅ Real-time subscription support for status changes

## Future Enhancements

1. **Profile Pictures**: Add avatar upload and storage
2. **Bio/Description**: Add user bio field
3. **Social Links**: Add links to other social media profiles
4. **Privacy Settings**: Allow users to control profile visibility
5. **Profile Completion**: Track and display profile completion percentage
6. **Activity Feed**: Show recent user activity on profile
7. **Badges/Achievements**: Display earned badges on profile
8. **Profile Analytics**: Track profile views and engagement

## Troubleshooting

### Profile Update Fails with 409 Conflict
**Cause:** Phone number already in use by another user
**Solution:** Use a different phone number or contact support

### Profile Not Loading
**Cause:** Authentication token expired or invalid
**Solution:** Re-authenticate the user

### Verification Status Not Updating
**Cause:** Real-time subscription not established
**Solution:** Check Supabase connection and subscription setup

### Edge Function Timeout
**Cause:** Database connection issues or slow query
**Solution:** Check database performance and connection pool

## Related Documentation

- [Authentication System](./src/lib/auth/README.md)
- [Phone Verification](./SMS_VERIFICATION_SETUP.md)
- [Database Schema](./DATABASE_SCHEMA_IMPLEMENTATION.md)
- [Edge Functions](./supabase/functions/README.md)
