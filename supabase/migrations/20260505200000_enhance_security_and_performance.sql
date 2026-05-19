-- Enhanced Security and Performance Optimizations (FIXED VERSION)
-- This migration adds additional indexes, security policies, and performance optimizations
-- Fixed: Removed OLD/NEW references from RLS policies (not supported)

-- ============================================================================
-- PERFORMANCE OPTIMIZATIONS
-- ============================================================================

-- Additional composite indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_bets_status_created ON bets(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bets_creator_status ON bets(creator_id, status);
CREATE INDEX IF NOT EXISTS idx_bets_acceptor_status ON bets(acceptor_id, status) WHERE acceptor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bets_category_status ON bets(category, status);

-- Indexes for bet expiration and deadline management
CREATE INDEX IF NOT EXISTS idx_bets_expires_status ON bets(expires_at, status) WHERE status = 'proposed';
CREATE INDEX IF NOT EXISTS idx_bets_deadline_status ON bets(deadline, status) WHERE status IN ('active', 'accepted');

-- Transaction query optimization indexes
CREATE INDEX IF NOT EXISTS idx_transactions_user_type ON transactions(user_id, transaction_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status_created ON transactions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_provider ON transactions(payment_provider, status);

-- Umpire performance indexes
CREATE INDEX IF NOT EXISTS idx_bet_umpires_umpire_status ON bet_umpires(umpire_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bet_umpires_bet_status ON bet_umpires(bet_id, status);

-- Reputation and user activity indexes
CREATE INDEX IF NOT EXISTS idx_users_umpire_reputation ON users(is_umpire, reputation_score DESC) WHERE is_umpire = true;
CREATE INDEX IF NOT EXISTS idx_users_active_status ON users(account_status, last_active_at DESC);

-- Notification optimization indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_created ON notifications(user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_type_created ON notifications(notification_type, created_at DESC);


-- ============================================================================
-- ENHANCED ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Enhanced users table policies
DROP POLICY IF EXISTS "Users can view their own profile" ON users;
DROP POLICY IF EXISTS "Users can update their own profile" ON users;
DROP POLICY IF EXISTS "Public can view user profiles" ON users;

CREATE POLICY "Users can view their own complete profile" ON users
    FOR SELECT 
    USING (
        auth.uid()::text = id::text OR 
        account_status = 'active'
    );

-- Simplified update policy - users can only update their own profile
-- Protected fields (wallet_balance, reputation_score, etc.) are handled by triggers
CREATE POLICY "Users can update only their own profile" ON users
    FOR UPDATE 
    USING (auth.uid()::text = id::text)
    WITH CHECK (auth.uid()::text = id::text);

-- Enhanced bets table policies
DROP POLICY IF EXISTS "Bet participants can update bets" ON bets;
DROP POLICY IF EXISTS "Public can view all bets" ON bets;

CREATE POLICY "Public can view all bets" ON bets
    FOR SELECT USING (true);

CREATE POLICY "Bet creators can update their proposed bets" ON bets
    FOR UPDATE 
    USING (
        auth.uid()::text = creator_id::text AND 
        status = 'proposed'
    );

CREATE POLICY "Bet acceptors can accept bets" ON bets
    FOR UPDATE 
    USING (
        auth.uid()::text = acceptor_id::text OR
        (acceptor_id IS NULL AND status = 'proposed')
    );

-- Enhanced transactions policies with additional security
DROP POLICY IF EXISTS "Users can create their own transactions" ON transactions;
DROP POLICY IF EXISTS "Users can view their own transactions" ON transactions;

CREATE POLICY "Users can view their own transactions" ON transactions
    FOR SELECT 
    USING (auth.uid()::text = user_id::text);

CREATE POLICY "Users can create deposit and withdrawal transactions" ON transactions
    FOR INSERT 
    WITH CHECK (
        auth.uid()::text = user_id::text AND
        transaction_type IN ('deposit', 'withdrawal')
    );

CREATE POLICY "Service role can create all transactions" ON transactions
    FOR INSERT 
    WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Service role can update transactions" ON transactions
    FOR UPDATE 
    USING (auth.role() = 'service_role');


-- Enhanced bet_umpires policies
DROP POLICY IF EXISTS "Umpires can update their assignments" ON bet_umpires;
DROP POLICY IF EXISTS "Public can view umpire assignments" ON bet_umpires;

CREATE POLICY "Public can view umpire assignments" ON bet_umpires
    FOR SELECT USING (true);

CREATE POLICY "Umpires can accept or decline assignments" ON bet_umpires
    FOR UPDATE 
    USING (
        auth.uid()::text = umpire_id::text AND
        status IN ('proposed', 'accepted')
    );

CREATE POLICY "Bet participants can propose umpires" ON bet_umpires
    FOR INSERT 
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM bets 
            WHERE id = bet_id AND 
            (creator_id::text = auth.uid()::text OR acceptor_id::text = auth.uid()::text)
        )
    );

-- Enhanced notifications policies
DROP POLICY IF EXISTS "Users can update their own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can view their own notifications" ON notifications;

CREATE POLICY "Users can view their own notifications" ON notifications
    FOR SELECT 
    USING (auth.uid()::text = user_id::text);

CREATE POLICY "Users can mark their notifications as read" ON notifications
    FOR UPDATE 
    USING (auth.uid()::text = user_id::text);

CREATE POLICY "Service role can create notifications" ON notifications
    FOR INSERT 
    WITH CHECK (auth.role() = 'service_role');

-- Enhanced bet_evidence policies
DROP POLICY IF EXISTS "Users can submit evidence for bets they participate in" ON bet_evidence;
DROP POLICY IF EXISTS "Public can view bet evidence" ON bet_evidence;

CREATE POLICY "Public can view bet evidence" ON bet_evidence
    FOR SELECT USING (true);

CREATE POLICY "Bet participants can submit evidence" ON bet_evidence
    FOR INSERT 
    WITH CHECK (
        auth.uid()::text = submitted_by::text AND
        EXISTS (
            SELECT 1 FROM bets 
            WHERE id = bet_id AND 
            status IN ('active', 'accepted') AND
            (creator_id::text = auth.uid()::text OR acceptor_id::text = auth.uid()::text)
        )
    );

-- Reputation events policies
DROP POLICY IF EXISTS "Users can view their own reputation events" ON reputation_events;

CREATE POLICY "Users can view their own reputation history" ON reputation_events
    FOR SELECT 
    USING (auth.uid()::text = user_id::text);

CREATE POLICY "Service role can create reputation events" ON reputation_events
    FOR INSERT 
    WITH CHECK (auth.role() = 'service_role');


-- ============================================================================
-- SECURITY ENHANCEMENTS - TRIGGERS FOR PROTECTED FIELDS
-- ============================================================================

-- Trigger to prevent users from modifying protected fields
CREATE OR REPLACE FUNCTION protect_user_fields()
RETURNS TRIGGER AS $$
BEGIN
    -- Only service_role can modify these fields
    IF auth.role() != 'service_role' THEN
        -- Prevent modification of protected fields
        NEW.wallet_balance = OLD.wallet_balance;
        NEW.reputation_score = OLD.reputation_score;
        NEW.total_bets_created = OLD.total_bets_created;
        NEW.total_bets_won = OLD.total_bets_won;
        NEW.total_amount_won = OLD.total_amount_won;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS protect_user_fields_trigger ON users;
CREATE TRIGGER protect_user_fields_trigger
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION protect_user_fields();

-- Function to validate bet state transitions
CREATE OR REPLACE FUNCTION validate_bet_status_transition()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status = 'proposed' AND NEW.status NOT IN ('accepted', 'cancelled', 'expired') THEN
        RAISE EXCEPTION 'Invalid status transition from proposed to %', NEW.status;
    END IF;
    
    IF OLD.status = 'accepted' AND NEW.status NOT IN ('active', 'cancelled') THEN
        RAISE EXCEPTION 'Invalid status transition from accepted to %', NEW.status;
    END IF;
    
    IF OLD.status = 'active' AND NEW.status NOT IN ('resolved', 'cancelled') THEN
        RAISE EXCEPTION 'Invalid status transition from active to %', NEW.status;
    END IF;
    
    IF OLD.status IN ('resolved', 'cancelled', 'expired') THEN
        RAISE EXCEPTION 'Cannot modify bet in % status', OLD.status;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS validate_bet_status_trigger ON bets;
CREATE TRIGGER validate_bet_status_trigger
    BEFORE UPDATE ON bets
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION validate_bet_status_transition();

-- Function to prevent negative wallet balances
CREATE OR REPLACE FUNCTION prevent_negative_balance()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.wallet_balance < 0 THEN
        RAISE EXCEPTION 'Wallet balance cannot be negative';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS prevent_negative_balance_trigger ON users;
CREATE TRIGGER prevent_negative_balance_trigger
    BEFORE UPDATE ON users
    FOR EACH ROW
    WHEN (OLD.wallet_balance IS DISTINCT FROM NEW.wallet_balance)
    EXECUTE FUNCTION prevent_negative_balance();

-- Function to validate transaction amounts
CREATE OR REPLACE FUNCTION validate_transaction_amount()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.amount <= 0 THEN
        RAISE EXCEPTION 'Transaction amount must be positive';
    END IF;
    
    IF NEW.fee_amount < 0 THEN
        RAISE EXCEPTION 'Fee amount cannot be negative';
    END IF;
    
    IF NEW.transaction_type IN ('withdrawal', 'escrow') THEN
        IF NOT EXISTS (
            SELECT 1 FROM users 
            WHERE id = NEW.user_id AND wallet_balance >= NEW.amount
        ) THEN
            RAISE EXCEPTION 'Insufficient wallet balance';
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS validate_transaction_trigger ON transactions;
CREATE TRIGGER validate_transaction_trigger
    BEFORE INSERT ON transactions
    FOR EACH ROW
    EXECUTE FUNCTION validate_transaction_amount();

-- Function to update bet statistics on resolution
CREATE OR REPLACE FUNCTION update_bet_statistics()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'resolved' AND OLD.status != 'resolved' AND NEW.winner_id IS NOT NULL THEN
        UPDATE users 
        SET 
            total_bets_won = total_bets_won + 1,
            total_amount_won = total_amount_won + NEW.stake_amount
        WHERE id = NEW.winner_id;
        
        IF OLD.status = 'proposed' THEN
            UPDATE users 
            SET total_bets_created = total_bets_created + 1
            WHERE id = NEW.creator_id;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_bet_statistics_trigger ON bets;
CREATE TRIGGER update_bet_statistics_trigger
    AFTER UPDATE ON bets
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION update_bet_statistics();


-- ============================================================================
-- DATA INTEGRITY CONSTRAINTS
-- ============================================================================

ALTER TABLE bets DROP CONSTRAINT IF EXISTS valid_deadline;
ALTER TABLE bets ADD CONSTRAINT valid_deadline 
    CHECK (deadline > created_at);

ALTER TABLE bets DROP CONSTRAINT IF EXISTS valid_expiration;
ALTER TABLE bets ADD CONSTRAINT valid_expiration 
    CHECK (expires_at > created_at);

ALTER TABLE users DROP CONSTRAINT IF EXISTS valid_reputation_range;
ALTER TABLE users ADD CONSTRAINT valid_reputation_range 
    CHECK (reputation_score >= 0 AND reputation_score <= 200);

ALTER TABLE bet_umpires DROP CONSTRAINT IF EXISTS decision_requires_confidence;
ALTER TABLE bet_umpires ADD CONSTRAINT decision_requires_confidence 
    CHECK (
        (decision IS NULL AND decision_confidence IS NULL) OR
        (decision IS NOT NULL AND decision_confidence IS NOT NULL)
    );

ALTER TABLE bets DROP CONSTRAINT IF EXISTS resolved_bets_have_winners;
ALTER TABLE bets ADD CONSTRAINT resolved_bets_have_winners 
    CHECK (
        (status = 'resolved' AND winner_id IS NOT NULL AND resolution_method IS NOT NULL) OR
        (status != 'resolved')
    );

-- ============================================================================
-- PERFORMANCE MONITORING VIEWS
-- ============================================================================

CREATE OR REPLACE VIEW active_bets_summary AS
SELECT 
    b.id,
    b.title,
    b.status,
    b.stake_amount,
    b.deadline,
    b.created_at,
    u1.twitter_handle as creator_handle,
    u2.twitter_handle as acceptor_handle,
    COUNT(DISTINCT bu.id) as umpire_count,
    COUNT(DISTINCT be.id) as evidence_count
FROM bets b
LEFT JOIN users u1 ON b.creator_id = u1.id
LEFT JOIN users u2 ON b.acceptor_id = u2.id
LEFT JOIN bet_umpires bu ON b.id = bu.bet_id AND bu.status = 'accepted'
LEFT JOIN bet_evidence be ON b.id = be.bet_id
WHERE b.status IN ('proposed', 'accepted', 'active')
GROUP BY b.id, u1.twitter_handle, u2.twitter_handle;

CREATE OR REPLACE VIEW umpire_performance AS
SELECT 
    u.id,
    u.twitter_handle,
    u.reputation_score,
    COUNT(DISTINCT bu.id) as total_cases,
    COUNT(DISTINCT CASE WHEN bu.status = 'decided' THEN bu.id END) as decided_cases,
    COUNT(DISTINCT CASE WHEN bu.status = 'accepted' THEN bu.id END) as pending_cases,
    AVG(CASE WHEN bu.decision_confidence IS NOT NULL THEN bu.decision_confidence END) as avg_confidence,
    MAX(bu.submitted_at) as last_decision_date
FROM users u
LEFT JOIN bet_umpires bu ON u.id = bu.umpire_id
WHERE u.is_umpire = true
GROUP BY u.id, u.twitter_handle, u.reputation_score;

CREATE OR REPLACE VIEW user_transaction_summary AS
SELECT 
    u.id,
    u.twitter_handle,
    u.wallet_balance,
    COUNT(DISTINCT t.id) as total_transactions,
    SUM(CASE WHEN t.transaction_type = 'deposit' AND t.status = 'completed' THEN t.amount ELSE 0 END) as total_deposits,
    SUM(CASE WHEN t.transaction_type = 'withdrawal' AND t.status = 'completed' THEN t.amount ELSE 0 END) as total_withdrawals,
    SUM(CASE WHEN t.transaction_type = 'escrow' AND t.status = 'completed' THEN t.amount ELSE 0 END) as total_escrowed,
    SUM(CASE WHEN t.transaction_type = 'fee' AND t.status = 'completed' THEN t.amount ELSE 0 END) as total_fees_paid
FROM users u
LEFT JOIN transactions t ON u.id = t.user_id
GROUP BY u.id, u.twitter_handle, u.wallet_balance;


-- ============================================================================
-- CLEANUP AND MAINTENANCE FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_expired_bets()
RETURNS INTEGER AS $$
DECLARE
    affected_rows INTEGER;
BEGIN
    UPDATE bets 
    SET status = 'expired'
    WHERE status = 'proposed' 
    AND expires_at < NOW();
    
    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    RETURN affected_rows;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION archive_old_notifications()
RETURNS INTEGER AS $$
DECLARE
    affected_rows INTEGER;
BEGIN
    DELETE FROM notifications 
    WHERE read_at IS NOT NULL 
    AND read_at < NOW() - INTERVAL '90 days';
    
    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    RETURN affected_rows;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT SELECT ON active_bets_summary TO authenticated, anon;
GRANT SELECT ON umpire_performance TO authenticated, anon;
GRANT SELECT ON user_transaction_summary TO authenticated, anon;

GRANT EXECUTE ON FUNCTION cleanup_expired_bets() TO service_role;
GRANT EXECUTE ON FUNCTION archive_old_notifications() TO service_role;

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON TABLE users IS 'Core user accounts with Twitter authentication and wallet management';
COMMENT ON TABLE bets IS 'Betting proposals and active bets with escrow management';
COMMENT ON TABLE bet_umpires IS 'Umpire assignments and decisions for bet resolution';
COMMENT ON TABLE transactions IS 'Financial transactions including deposits, withdrawals, and escrow operations';
COMMENT ON TABLE reputation_events IS 'Audit trail of reputation score changes';
COMMENT ON TABLE bet_evidence IS 'Evidence and arguments submitted by bet participants';
COMMENT ON TABLE notifications IS 'User notifications for bet updates and system events';

COMMENT ON VIEW active_bets_summary IS 'Summary of all active bets with participant and umpire information';
COMMENT ON VIEW umpire_performance IS 'Performance metrics for umpires including case counts and confidence levels';
COMMENT ON VIEW user_transaction_summary IS 'Financial summary for each user including deposits, withdrawals, and fees';

COMMENT ON FUNCTION cleanup_expired_bets() IS 'Maintenance function to mark expired bet proposals - should be run via scheduled job';
COMMENT ON FUNCTION archive_old_notifications() IS 'Maintenance function to remove old read notifications - should be run via scheduled job';
