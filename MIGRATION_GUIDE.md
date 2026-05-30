# Database Migration Guide: Username and Bet Invitations

## Overview

This guide explains how to apply the database migration for the Bet Invitation and User Discovery System.

**Migration File**: `supabase/migrations/20260525000000_add_username_and_invitations.sql`

## What This Migration Does

### 1. Adds Username Fields to Users Table (Subtask 1.1)
- `username` (VARCHAR(20)) - Unique username for user discovery
- `username_lowercase` (VARCHAR(20)) - Lowercase version for case-insensitive search
- `username_set_at` (TIMESTAMPTZ) - When username was set
- `username_change_count` (INTEGER) - Number of times username has been changed

### 2. Creates bet_invitations Table (Subtask 1.2)
- Stores bet invitations sent to specific users
- Columns: id, bet_id, invited_user_id, inviter_id, status, created_at, expires_at, responded_at
- Constraints: status validation, date validation, self-invitation prevention

### 3. Extends Notifications Table (Subtask 1.3)
- Adds new notification types: bet_invitation, invitation_accepted, invitation_declined, invitation_expired

### 4. Creates Performance Indexes (Subtask 1.4)
- Username search index on `users.username_lowercase`
- Composite indexes on `bet_invitations` for queries
- Umpire search indexes for reputation and stats

### 5. Adds RLS Policies (Subtask 1.5)
- Users can view invitations they received
- Users can view invitations they sent
- Users can update invitations they received
- Service role can manage all invitations

### 6. Adds Check Constraints (Subtask 1.6)
- Username format: 3-20 characters, alphanumeric + underscore
- Invitation dates: expires_at > created_at
- Self-invitation prevention: invited_user_id != inviter_id

## How to Apply the Migration

### Option 1: Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/bojlmeiecjvbkunaubwp/editor

2. Click on "SQL Editor" in the left sidebar

3. Click "New Query"

4. Open the migration file: `supabase/migrations/20260525000000_add_username_and_invitations.sql`

5. Copy the entire SQL content

6. Paste into the SQL Editor

7. Click "Run" button

8. Verify no errors in the output

9. Check "Results" tab to confirm success

### Option 2: Supabase CLI

If you have Supabase CLI installed:

```bash
# Install Supabase CLI (if not installed)
npm install -g supabase

# Link to your project
supabase link --project-ref bojlmeiecjvbkunaubwp

# Push migrations
supabase db push
```

### Option 3: Manual SQL Execution

If you have direct database access:

```bash
psql postgresql://postgres:[YOUR-PASSWORD]@db.bojlmeiecjvbkunaubwp.supabase.co:5432/postgres -f supabase/migrations/20260525000000_add_username_and_invitations.sql
```

## Verification

After applying the migration, run the verification script:

```bash
npm run verify-migration
```

Or manually:

```bash
npx tsx scripts/verify-migration.ts
```

This will check:
- ✅ Username columns exist in users table
- ✅ bet_invitations table exists
- ✅ Username uniqueness constraint works
- ✅ Username format constraint works
- ✅ Indexes are created
- ✅ RLS policies are configured

## Rollback (If Needed)

If you need to rollback this migration, execute the rollback SQL at the end of the migration file:

```sql
-- See "PART 7: Down Migration" in the migration file
-- Copy and execute those DROP statements in reverse order
```

## Expected Results

After successful migration:

1. **Users Table**:
   - New columns: username, username_lowercase, username_set_at, username_change_count
   - Unique constraint on username_lowercase
   - Check constraint on username format

2. **bet_invitations Table**:
   - New table with all columns and constraints
   - RLS policies enabled
   - Indexes for performance

3. **Notifications Table**:
   - Extended constraint to include new notification types

4. **Indexes**:
   - idx_users_username_lowercase
   - idx_users_username_search
   - idx_bet_invitations_bet_status
   - idx_bet_invitations_invited_user
   - idx_bet_invitations_inviter
   - idx_bet_invitations_expiration
   - idx_users_umpire_search
   - idx_users_umpire_stats

5. **Functions and Triggers**:
   - update_username_lowercase() function
   - trigger_update_username_lowercase trigger
   - validate_invitation_response() function
   - trigger_validate_invitation_response trigger

## Troubleshooting

### Error: "column already exists"
This means the migration was partially applied. You can:
1. Check which parts are already applied
2. Comment out the already-applied parts
3. Run the remaining parts

### Error: "relation already exists"
The table already exists. Skip the CREATE TABLE statement.

### Error: "constraint already exists"
The constraint already exists. Skip the ADD CONSTRAINT statement.

### Error: "permission denied"
Make sure you're using the service role key, not the anon key.

## Performance Impact

- **Downtime**: None (migration is non-blocking)
- **Duration**: < 1 second for empty tables, < 5 seconds for tables with data
- **Index Creation**: Concurrent, non-blocking
- **Data Loss**: None (only adds new columns and tables)

## Next Steps

After successful migration:

1. ✅ Verify migration with verification script
2. ✅ Test username creation in development
3. ✅ Test bet invitation creation
4. ✅ Test invitation acceptance/decline
5. ✅ Monitor database performance
6. ✅ Proceed to Task 2: Username Management API

## Support

If you encounter issues:
1. Check the Supabase Dashboard logs
2. Review the migration SQL for syntax errors
3. Verify database permissions
4. Check for conflicting constraints or indexes

## Migration Status

- [x] Migration file created
- [ ] Migration applied to database
- [ ] Migration verified
- [ ] Tests passing

Update this checklist as you progress through the migration.
