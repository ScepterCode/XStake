
-- Task 10.3 & 10.5: Reputation-based access controls and decay maintenance

-- ============================================
-- Reputation-based Access Control Functions
-- ============================================

-- Check if user can create bets based on reputation
CREATE OR REPLACE FUNCTION can_create_bet(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_reputation_score DECIMAL(5,2);
    v_account_status VARCHAR(20);
BEGIN
    SELECT reputation_score, account_status
    INTO v_reputation_score, v_account_status
    FROM users
    WHERE id = p_user_id;

    IF v_account_status != 'active' THEN
        RETURN FALSE;
    END IF;

    IF v_reputation_score < 20 THEN
        RETURN FALSE;
    END IF;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Check if user can accept bets based on reputation
CREATE OR REPLACE FUNCTION can_accept_bet(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_reputation_score DECIMAL(5,2);
    v_account_status VARCHAR(20);
BEGIN
    SELECT reputation_score, account_status
    INTO v_reputation_score, v_account_status
    FROM users
    WHERE id = p_user_id;

    IF v_account_status != 'active' THEN
        RETURN FALSE;
    END IF;

    IF v_reputation_score < 30 THEN
        RETURN FALSE;
    END IF;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Check if user can be an umpire based on reputation
CREATE OR REPLACE FUNCTION can_be_umpire(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_reputation_score DECIMAL(5,2);
    v_is_umpire BOOLEAN;
    v_umpire_verified BOOLEAN;
    v_account_status VARCHAR(20);
BEGIN
    SELECT reputation_score, is_umpire, umpire_verified, account_status
    INTO v_reputation_score, v_is_umpire, v_umpire_verified, v_account_status
    FROM users
    WHERE id = p_user_id;

    IF v_account_status != 'active' THEN
        RETURN FALSE;
    END IF;

    IF NOT v_is_umpire OR NOT v_umpire_verified THEN
        RETURN FALSE;
    END IF;

    IF v_reputation_score < 70 THEN
        RETURN FALSE;
    END IF;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Check maximum bet amount based on reputation
CREATE OR REPLACE FUNCTION get_max_bet_amount(p_user_id UUID)
RETURNS DECIMAL(12,2) AS $$
DECLARE
    v_reputation_score DECIMAL(5,2);
BEGIN
    SELECT reputation_score
    INTO v_reputation_score
    FROM users
    WHERE id = p_user_id;

    IF v_reputation_score >= 90 THEN
        RETURN 100000.00;
    ELSIF v_reputation_score >= 70 THEN
        RETURN 50000.00;
    ELSIF v_reputation_score >= 50 THEN
        RETURN 25000.00;
    ELSIF v_reputation_score >= 30 THEN
        RETURN 10000.00;
    ELSE
        RETURN 5000.00;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Reputation Decay Functions
-- ============================================

-- Apply reputation decay to a single user
CREATE OR REPLACE FUNCTION apply_reputation_decay(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
    v_reputation_score DECIMAL(5,2);
    v_last_active_at TIMESTAMP WITH TIME ZONE;
    v_days_inactive INTEGER;
    v_decay_rate DECIMAL := 0.01; -- 1% decay per period
    v_decay_period_days INTEGER := 30;
    v_new_score DECIMAL(5,2);
BEGIN
    SELECT reputation_score, last_active_at
    INTO v_reputation_score, v_last_active_at
    FROM users
    WHERE id = p_user_id;

    IF v_reputation_score IS NULL THEN
        RETURN;
    END IF;

    v_days_inactive := EXTRACT(DAY FROM (NOW() - v_last_active_at));

    IF v_days_inactive < v_decay_period_days THEN
        RETURN;
    END IF;

    DECLARE
        v_decay_periods INTEGER;
    BEGIN
        v_decay_periods := FLOOR(v_days_inactive / v_decay_period_days);
        v_new_score := v_reputation_score * POWER(1 - v_decay_rate, v_decay_periods);
        v_new_score := GREATEST(0, v_new_score);

        IF v_new_score != v_reputation_score THEN
            UPDATE users
            SET reputation_score = v_new_score,
                updated_at = NOW()
            WHERE id = p_user_id;

            INSERT INTO reputation_events (
                user_id,
                event_type,
                reputation_change,
                description
            ) VALUES (
                p_user_id,
                'decay',
                v_new_score - v_reputation_score,
                'Reputation decay due to inactivity'
            );
        END IF;
    END;
END;
$$ LANGUAGE plpgsql;

-- Apply reputation decay to all inactive users
CREATE OR REPLACE FUNCTION apply_reputation_decay_all()
RETURNS INTEGER AS $$
DECLARE
    v_user_id UUID;
    v_updated_count INTEGER := 0;
    v_user_cursor CURSOR FOR
        SELECT id FROM users
        WHERE last_active_at < (NOW() - INTERVAL '30 days')
        AND reputation_score > 0;
BEGIN
    OPEN v_user_cursor;
    LOOP
        FETCH v_user_cursor INTO v_user_id;
        EXIT WHEN NOT FOUND;

        PERFORM apply_reputation_decay(v_user_id);
        v_updated_count := v_updated_count + 1;
    END LOOP;
    CLOSE v_user_cursor;

    RETURN v_updated_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- User Activity Update
-- ============================================

-- Update user's last active timestamp
CREATE OR REPLACE FUNCTION update_user_activity(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE users
    SET last_active_at = NOW(),
        updated_at = NOW()
    WHERE id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Triggers
-- ============================================

-- Update last_active_at when user authenticates or performs actions
-- (This would typically be called from Edge Functions or triggers)

-- ============================================
-- Reputation Threshold Constants (for reference)
-- ============================================
-- Minimum reputation to create bets: 20
-- Minimum reputation to accept bets: 30
-- Minimum reputation to be umpire: 70
-- Reputation decay: 1% per 30 days of inactivity
-- Minimum reputation: 0

