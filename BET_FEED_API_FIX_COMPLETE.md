# Bet Feed API Response Fix - Complete

## Issue Summary

The profile page and browse bets page (/bets) were failing to load due to two critical bugs in the `get-bets` edge function:

1. **Import Name Mismatch**: The function imported non-existent `createSuccessResponse` and `createErrorResponse` functions
2. **Response Format Mismatch**: The function returned `{ bets: [...], pagination: {...} }` but the frontend expected `{ data: [...], page, limit, count, total_pages }`

## Changes Made

### File 1: `supabase/functions/get-bets/index.ts`

#### 1. Fixed Import Statement (Line 10)
```typescript
// Before
import { createErrorResponse, createSuccessResponse } from '../_shared/response.ts';

// After
import { errorResponse, successResponse } from '../_shared/response.ts';
```

#### 2. Fixed All Error Response Calls
Updated all error responses to use the correct function signature with error codes:

- Line 45: `errorResponse('INVALID_BET_ID', 'Invalid bet ID', 400)`
- Line 87: `errorResponse('BET_NOT_FOUND', 'Bet not found', 404)`
- Line 96: `errorResponse('AUTHENTICATION_REQUIRED', 'Authentication required', 401)`
- Line 105: `errorResponse('UNAUTHORIZED', 'Unauthorized', 401)`
- Line 139: `errorResponse('FETCH_FAILED', 'Failed to fetch bets', 500)`
- Line 159: `errorResponse('INVALID_USER_ID', 'Invalid user ID', 400)`
- Line 193: `errorResponse('FETCH_FAILED', 'Failed to fetch bets', 500)`
- Line 247: `errorResponse('FETCH_FAILED', 'Failed to fetch bets', 500)`
- Line 267: `errorResponse('INTERNAL_ERROR', 'Internal server error', 500)`

#### 3. Fixed Paginated Response Format (3 locations)
Changed from nested structure to flat structure matching `PaginatedResponse<T>`:

```typescript
// Before
return createSuccessResponse(
  {
    bets: bets || [],
    pagination: {
      page,
      limit,
      total: count || 0,
      total_pages: Math.ceil((count || 0) / limit),
    },
  },
  corsHeaders
);

// After
return successResponse(
  {
    data: bets || [],
    page,
    limit,
    count: count || 0,
    total_pages: Math.ceil((count || 0) / limit),
  },
  200
);
```

Applied to:
- User's bets endpoint (my_bets=true)
- Specific user bets endpoint (user_id parameter)
- Public bet feed endpoint

#### 4. Fixed Single Bet Response (Line 90)
```typescript
// Before
return createSuccessResponse({ bet }, corsHeaders);

// After
return successResponse({ bet }, 200);
```

## Response Format Changes

### Before (Buggy)
```json
{
  "success": true,
  "data": {
    "bets": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 50,
      "total_pages": 3
    }
  }
}
```

Frontend tried to access: `result.data.data` → **undefined** ❌

### After (Fixed)
```json
{
  "success": true,
  "data": {
    "data": [...],
    "page": 1,
    "limit": 20,
    "count": 50,
    "total_pages": 3
  }
}
```

Frontend can access: `result.data.data` → **Array of bets** ✅

## Deployment Instructions

### File 2: `supabase/functions/verify-phone/index.ts`

Also fixed the same issues in the verify-phone edge function:

#### Import Statement Fixed
```typescript
// Before
import { createErrorResponse, createSuccessResponse } from '../_shared/response.ts';

// After
import { errorResponse, successResponse } from '../_shared/response.ts';
```

#### All Response Calls Updated
- Added error codes to all `errorResponse()` calls
- Updated `successResponse()` calls to include status code
- Error codes: `TWILIO_NOT_CONFIGURED`, `TERMII_NOT_CONFIGURED`, `SMS_SEND_FAILED`, `VALIDATION_ERROR`, `PHONE_ALREADY_REGISTERED`, `VERIFICATION_FAILED`, `DATABASE_ERROR`, `NOT_FOUND`, `INTERNAL_ERROR`

## Deployment Instructions

To deploy the fixed edge functions:

```powershell
# From xstake-platform directory
cd xstake-platform

# Deploy both fixed functions
supabase functions deploy get-bets
supabase functions deploy verify-phone

# Or use the deployment script to deploy all functions
.\supabase\functions\deploy.ps1
```

## Testing

After deployment, test the following endpoints:

1. **Public Bet Feed**
   ```bash
   curl https://YOUR_PROJECT.supabase.co/functions/v1/get-bets
   ```

2. **Filtered Bet Feed**
   ```bash
   curl "https://YOUR_PROJECT.supabase.co/functions/v1/get-bets?status=proposed&category=sports"
   ```

3. **Single Bet**
   ```bash
   curl "https://YOUR_PROJECT.supabase.co/functions/v1/get-bets?id=BET_UUID"
   ```

4. **User's Bets** (requires authentication)
   ```bash
   curl -H "Authorization: Bearer YOUR_TOKEN" \
        "https://YOUR_PROJECT.supabase.co/functions/v1/get-bets?my_bets=true"
   ```

## Expected Results

After deployment:
- ✅ Profile page loads successfully
- ✅ Browse bets page (/bets) loads successfully
- ✅ No CORS errors in console
- ✅ No database permission errors
- ✅ BetFeed component renders bet cards correctly
- ✅ Pagination works correctly
- ✅ Filters work correctly

## Verification

1. Navigate to http://localhost:3000/bets
2. Verify the page loads without errors
3. Check browser console for any errors
4. Verify bets are displayed in a grid
5. Test pagination by clicking page numbers
6. Test filters by selecting status/category

## Related Files

- `supabase/functions/get-bets/index.ts` - Fixed edge function
- `supabase/functions/_shared/response.ts` - Response helper functions
- `src/lib/api/bets.ts` - Frontend API client
- `src/components/bets/BetFeed.tsx` - Component consuming the API
- `src/app/bets/page.tsx` - Browse bets page
- `src/app/profile/page.tsx` - Profile page

## Spec Documentation

Full bugfix specification available at:
- `.kiro/specs/bet-feed-api-response-fix/bugfix.md` - Requirements
- `.kiro/specs/bet-feed-api-response-fix/design.md` - Technical design
- `.kiro/specs/bet-feed-api-response-fix/tasks.md` - Implementation tasks

---

**Status**: ✅ Code changes complete - Ready for deployment
**Date**: 2026-05-15
