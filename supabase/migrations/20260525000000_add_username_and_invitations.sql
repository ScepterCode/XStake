-- Migration: Add Username System and Bet Invitations
-- Description: Implements @username system and bet invitation functionality
-- Date: 2026-05-25

-- ============================================================================
-- PART 1: Add Username Fields to Users Table (Subtask 1.1)
-- ============================================================================

-- Add username columns to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS username VARCHAR(20),
ADD COLUMN IF NOT EXISTS username_lowercase VARCHAR(20),
ADD COLUMN IF NOT EXISTS username_set_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS username_change_count INTEGER DEFAULT 0;

-- Create unique index on username_lowercase for case-insensitive uniqueness
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lowercase 
ON users(username_lowercase) 
WHERE username_lowercase IS NOT NULL;

-- Create index for username search (Subtask 1.4)
CREATE INDEX IF NOT EXISTS idx_users_username_search 
ON users(username_lowercase text_pattern_ops) 
WHERE account_status = 'active';

-- Add check constraint for username format (Subtask 1.6)
ALTER TABLE users 
ADD CONSTRAINT chk_username_format 
CHECK (username IS NULL OR username ~ '^[a-zA-Z0-9_]{3,20}$');

-- Add comments
COMMENT ON COLUMN users.username IS 'Unique username for user discovery and invitations (3-20 chars, alphanumeric + underscore)';
COMMENT ON COLUMN users.username_lowercase IS 'Lowercase version of username for case-insensitive search and uniqueness';

-- ============================================================================
-- PART 2: Create Bet Invitations Table (Subtask 1.2)
-- ============================================================================

CREATE TABLE IF NOT EXISTS bet_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bet_id UUID NOT NULL REFERENCES bets(id) ON DELETE CASCADE,
    invited_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    inviter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    responded_at TIMESTAMPTZ,
    
    -- Check constraints (Subtask 1.6)
    CONSTRAINT chk_invitation_status CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
    CONSTRAINT chk_invitation_dates CHECK (expires_at > created_at),
    CONSTRAINT chk_no_self_invitation CHECK (invited_user_id != inviter_id),
    
    -- Ensure only one invitation per bet
    CONSTRAINT uq_bet_invitation UNIQUE (bet_id)
);

-- Add comments
COMMENT ON TABLE bet_invitations IS 'Stores bet invitations sent to specific users by username';
COMMENT ON COLUMN bet_invitations.status IS 'Invitation status: pending, accepted, declined, expired';
COMMENT ON COLUMN bet_invitations.expires_at IS 'Invitation expires 7 days after creation';

-- ============================================================================
-- PART 3: Create Indexes for Performance (Subtask 1.4)
-- ============================================================================

-- Composite index for bet_invitations queries
CREATE INDEX IF NOT EXISTS idx_bet_invitations_bet_status 
ON bet_invitations(bet_id, status);

CREATE INDEX IF NOT EXISTS idx_bet_invitations_invited_user 
ON bet_invitations(invited_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_bet_invitations_inviter 
ON bet_invitations(inviter_id, created_at DESC);

-- Index for expiration job
CREATE INDEX IF NOT EXISTS idx_bet_invitations_expiration 
ON bet_invitations(expires_at, status) 
WHERE status = 'pending';

-- Composite index for umpire search (Subtask 1.4)
CREATE INDEX IF NOT EXISTS idx_users_umpire_search 
ON users(is_umpire, umpire_verified, reputation_score DESC) 
WHERE is_umpire = true AND account_status = 'active';

-- Index for umpire stats queries
CREATE INDEX IF NOT EXISTS idx_users_umpire_stats 
ON users(is_umpire, total_bets_created, total_bets_won) 
WHERE is_umpire = true;

-- ============================================================================
-- PART 4: Extend Notifications Table (Subtask 1.3)
-- ============================================================================

-- Drop existing constraint if it exists
ALTER TABLE notifications 
DROP CONSTRAINT IF EXISTS valid_notification_type;

-- Add new constraint with extended notification types
ALTER TABLE notifications 
ADD CONSTRAINT valid_notification_type CHECK (
    notification_type IN (
        'bet_proposal',
        'bet_accepted',
        'umpire_request',
        'decision_required',
        'funds_received',
        'deadline_approaching',
        'bet_invitation',
        'invitation_accepted',
        'invitation_declined',
        'invitation_expired'
    )
);

-- Add comment
COMMENT ON CONSTRAINT valid_notification_type ON notifications IS 'Valid notification types including bet invitation notifications';

-- ============================================================================
-- PART 5: Row-Level Security Policies (Subtask 1.5)
-- ============================================================================

-- Enable RLS on bet_invitations table
ALTER TABLE bet_invitations ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view invitations they received
CREATE POLICY "Users can view invitations they received" 
ON bet_invitations
FOR SELECT
USING (auth.uid()::text = invited_user_id::text);

-- Policy: Users can view invitations they sent
CREATE POLICY "Users can view invitations they sent" 
ON bet_invitations
FOR SELECT
USING (auth.uid()::text = inviter_id::text);

-- Policy: Users can update invitations they received (for accepting/declining)
CREATE POLICY "Users can update invitations they received" 
ON bet_invitations
FOR UPDATE
USING (auth.uid()::text = invited_user_id::text)
WITH CHECK (auth.uid()::text = invited_user_id::text);

-- Policy: Service role can insert invitations (for bet creation)
CREATE POLICY "Service role can insert invitations" 
ON bet_invitations
FOR INSERT
WITH CHECK (true);

-- Policy: Service role can update invitations (for expiration job)
CREATE POLICY "Service role can update invitations" 
ON bet_invitations
FOR UPDATE
USING (true)
WITH CHECK (true);

-- Add comments
COMMENT ON POLICY "Users can view invitations they received" ON bet_invitations IS 'Allows users to see invitations sent to them';
COMMENT ON POLICY "Users can view invitations they sent" ON bet_invitations IS 'Allows users to see invitations they created';

-- ============================================================================
-- PART 6: Helper Functions
-- ============================================================================

-- Function to automatically update username_lowercase when username is set
CREATE OR REPLACE FUNCTION update_username_lowercase()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.username IS NOT NULL THEN
        NEW.username_lowercase := LOWER(NEW.username);
    ELSE
        NEW.username_lowercase := NULL;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for username_lowercase update
DROP TRIGGER IF EXISTS trigger_update_username_lowercase ON users;
CREATE TRIGGER trigger_update_username_lowercase
    BEFORE INSERT OR UPDATE OF username ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_username_lowercase();

-- Function to validate invitation response
CREATE OR REPLACE FUNCTION validate_invitation_response()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if invitation is still pending
    IF OLD.status != 'pending' THEN
        RAISE EXCEPTION 'Invitation can only be responded to when in pending status';
    END IF;
    
    -- Check if invitation hasn't expired
    IF OLD.expires_at < NOW() THEN
        RAISE EXCEPTION 'Cannot respond to expired invitation';
    END IF;
    
    -- Set responded_at timestamp
    IF NEW.status IN ('accepted', 'declined') THEN
        NEW.responded_at := NOW();
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for invitation response validation
DROP TRIGGER IF EXISTS trigger_validate_invitation_response ON bet_invitations;
CREATE TRIGGER trigger_validate_invitation_response
    BEFORE UPDATE OF status ON bet_invitations
    FOR EACH ROW
    WHEN (OLD.status = 'pending' AND NEW.status IN ('accepted', 'declined'))
    EXECUTE FUNCTION validate_invitation_response();

-- ============================================================================
-- PART 7: Down Migration (Subtask 1.7 - Rollback Capability)
-- ============================================================================

-- This section documents the rollback steps (to be run manually if needed)
-- 
-- To rollback this migration, run the following commands:
--
-- DROP TRIGGER IF EXISTS trigger_validate_invitation_response ON bet_invitations;
-- DROP TRIGGER IF EXISTS trigger_update_username_lowercase ON users;
-- DROP FUNCTION IF EXISTS validate_invitation_response();
-- DROP FUNCTION IF EXISTS update_username_lowercase();
-- DROP POLICY IF EXISTS "Service role can update invitations" ON bet_invitations;
-- DROP POLICY IF EXISTS "Service role can insert invitations" ON bet_invitations;
-- DROP POLICY IF EXISTS "Users can update invitations they received" ON bet_invitations;
-- DROP POLICY IF EXISTS "Users can view invitations they sent" ON bet_invitations;
-- DROP POLICY IF EXISTS "Users can view invitations they received" ON bet_invitations;
-- ALTER TABLE bet_invitations DISABLE ROW LEVEL SECURITY;
-- DROP TABLE IF EXISTS bet_invitations CASCADE;
-- DROP INDEX IF EXISTS idx_users_umpire_stats;
-- DROP INDEX IF EXISTS idx_users_umpire_search;
-- DROP INDEX IF EXISTS idx_bet_invitations_expiration;
-- DROP INDEX IF EXISTS idx_bet_invitations_inviter;
-- DROP INDEX IF EXISTS idx_bet_invitations_invited_user;
-- DROP INDEX IF EXISTS idx_bet_invitations_bet_status;
-- ALTER TABLE notifications DROP CONSTRAINT IF EXISTS valid_notification_type;
-- ALTER TABLE notifications ADD CONSTRAINT valid_notification_type CHECK (
--     notification_type IN ('bet_proposal', 'bet_accepted', 'umpire_request', 
--                          'decision_required', 'funds_received', 'deadline_approaching')
-- );
-- DROP INDEX IF EXISTS idx_users_username_search;
-- DROP INDEX IF EXISTS idx_users_username_lowercase;
-- ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_username_format;
-- ALTER TABLE users DROP COLUMN IF EXISTS username_change_count;
-- ALTER TABLE users DROP COLUMN IF EXISTS username_set_at;
-- ALTER TABLE users DROP COLUMN IF EXISTS username_lowercase;
-- ALTER TABLE users DROP COLUMN IF EXISTS username;

-- ============================================================================
-- Migration Complete
-- ============================================================================
