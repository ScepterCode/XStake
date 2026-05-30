# How to Become an Umpire on XStake

## Current Process (As Implemented)

### Overview
Currently, there is **NO automated umpire application or verification system** in the platform. The umpire status is managed manually through direct database updates.

### Database Fields
The `users` table has two umpire-related fields:
- `is_umpire` (BOOLEAN, default: FALSE) - Indicates if user has umpire privileges
- `umpire_verified` (BOOLEAN, default: FALSE) - Indicates if umpire has been verified by platform admins

### Manual Process (Current Implementation)

#### Step 1: User Expresses Interest
A user who wants to become an umpire must currently contact platform administrators through:
- Support channels
- Email
- Social media

#### Step 2: Admin Review
Platform administrators manually review the application considering:
- User's reputation score (should be ≥ 80)
- Account history and activity
- Identity verification
- Background check (as per requirements)

#### Step 3: Manual Database Update
An administrator with database access runs SQL commands to grant umpire status:

```sql
-- Grant umpire status
UPDATE users 
SET is_umpire = true, 
    umpire_verified = true 
WHERE twitter_handle = 'user_twitter_handle';

-- Verify the change
SELECT id, twitter_handle, is_umpire, umpire_verified, reputation_score
FROM users 
WHERE twitter_handle = 'user_twitter_handle';
```

#### Step 4: User Gains Access
Once the database is updated:
- User sees "Umpire Dashboard" link in navigation
- User can accept umpire assignments
- User appears in umpire pool for bet resolution
- User can earn umpire fees

### Umpire Selection Criteria (For Bets)

When users need an umpire for bet                                                                                                                                                                                                                                                            , the system selects from users who meet:
- `is_umpire = true`
- `umpire_verified = true`
- `reputation_score ≥ 80`
- Ordered by reputation (highest first)

---

## Planned Future Implementation

According to the requirements and design documents, the following features are **planned but not yet implemented**:

### Automated Umpire Application System

#### 1. Application Form
Users will be able to apply through the platform with:
- Identity verification documents
- Background information
- Relevant experience/expertise
- Category preferences (sports, politics, crypto, entertainment)

#### 2. Verification Process
- Identity verification (KYC)
- Background check
- Reputation score review (minimum threshold)
- Review of betting history and behavior

#### 3. Approval Workflow
- Admin review dashboard
- Automated checks for basic criteria
- Manual approval for final verification
- Notification to applicant

#### 4. Umpire Onboarding
- Training materials
- Guidelines and best practices
- Fee structure explanation
- Dashboard walkthrough

### Requirements from Spec

From **Requirement 5.6** (Umpire Selection):
> "THE XStake_Platform SHALL allow users to apply for umpire status with identity verification and background check"

### Implementation Status

**Current Status**: ❌ Not Implemented
**Priority**: Medium (listed in "Short Term" improvements)
**Complexity**: High (requires KYC integration, admin dashboard, verification workflow)

---

## What Works Now

### For Users Who Are Already Umpires:

1. **Umpire Dashboard Access**
   - Navigate to `/umpire` to see assigned cases
   - View pending decisions
   - Access case details

2. **Case Management**
   - Accept or decline umpire assignments
   - Review evidence from both parties
   - Submit decisions with confidence ratings (1-10)
   - Earn umpire fees for completed cases

3. **Umpire Stats**
   - Track total cases handled
   - View success rate
   - Monitor reputation score
   - See earnings history

### For Regular Users:

1. **Umpire Selection**
   - System suggests qualified umpires for disputes
   - View umpire history and reputation
   - Select from available umpires
   - Umpires must accept within 12 hours

2. **Umpire Fees**
   - Automatically calculated based on stake
   - Deducted from escrow
   - Paid to umpire upon decision submission

---

## Temporary Workaround (For Testing/Development)

If you need to test umpire functionality:

### Option 1: Direct Database Update (Requires Admin Access)
```sql
UPDATE users 
SET is_umpire = true, 
    umpire_verified = true 
WHERE id = 'your-user-id';
```

### Option 2: Supabase Dashboard
1. Log into Supabase Dashboard
2. Navigate to Table Editor → users
3. Find your user record
4. Set `is_umpire` to `true`
5. Set `umpire_verified` to `true`
6. Save changes
7. Refresh the XStake application

---

## Roadmap

### Phase 1: Basic Application System (Not Started)
- [ ] Create umpire application form
- [ ] Basic identity verification
- [ ] Admin approval dashboard
- [ ] Email notifications

### Phase 2: Enhanced Verification (Not Started)
- [ ] KYC integration (e.g., Smile Identity, Youverify)
- [ ] Background check integration
- [ ] Automated reputation checks
- [ ] Category-specific qualifications

### Phase 3: Umpire Management (Not Started)
- [ ] Umpire training materials
- [ ] Performance analytics
- [ ] Earnings withdrawal system
- [ ] Rating and feedback system

---

## Related Files

### Database Schema:
- `supabase/migrations/20260505192658_create_initial_schema.sql` - Users table with umpire fields

### API Endpoints:
- `src/lib/api/umpire.ts` - Umpire-related API functions
- `supabase/functions/get-umpire-stats/index.ts` - Umpire statistics
- `supabase/functions/submit-umpire-decision/index.ts` - Decision submission

### UI Components:
- `src/app/umpire/page.tsx` - Umpire dashboard
- `src/app/umpire/cases/[id]/page.tsx` - Individual case view

### Documentation:
- `BLOCKER_2_UMPIRE_SYSTEM_COMPLETE.md` - Umpire system implementation details
- `COMPREHENSIVE_GAP_ANALYSIS.md` - Missing features analysis

---

## Summary

**Current Reality**: Becoming an umpire requires manual database updates by platform administrators. There is no self-service application process.

**Future Vision**: Users will be able to apply through the platform, undergo automated verification, and receive approval through an admin dashboard.

**For Now**: Contact platform administrators if you want to become an umpire, or use direct database access for testing purposes.
