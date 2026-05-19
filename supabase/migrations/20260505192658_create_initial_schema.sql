-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table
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
    last_active_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_account_status CHECK (account_status IN ('active', 'suspended', 'banned', 'pending'))
);

-- Create bets table
CREATE TABLE bets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID REFERENCES users(id) NOT NULL,
    acceptor_id UUID REFERENCES users(id),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    stake_amount DECIMAL(10,2) NOT NULL,
    category VARCHAR(50) NOT NULL,
    deadline TIMESTAMP WITH TIME ZONE NOT NULL,
    status VARCHAR(20) DEFAULT 'proposed',
    winner_id UUID REFERENCES users(id),
    resolution_method VARCHAR(20), -- 'mutual' or 'umpire'
    platform_fee DECIMAL(8,2),
    umpire_fee DECIMAL(8,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    accepted_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days'),
    
    CONSTRAINT valid_stake_amount CHECK (stake_amount >= 500 AND stake_amount <= 100000),
    CONSTRAINT valid_status CHECK (status IN ('proposed', 'accepted', 'active', 'resolved', 'cancelled', 'expired')),
    CONSTRAINT valid_resolution_method CHECK (resolution_method IN ('mutual', 'umpire') OR resolution_method IS NULL),
    CONSTRAINT valid_category CHECK (category IN ('sports', 'politics', 'crypto', 'entertainment', 'other'))
);

-- Create bet_umpires table for umpire assignments
CREATE TABLE bet_umpires (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bet_id UUID REFERENCES bets(id) NOT NULL,
    umpire_id UUID REFERENCES users(id) NOT NULL,
    proposed_by VARCHAR(20) NOT NULL, -- 'creator' or 'acceptor'
    status VARCHAR(20) DEFAULT 'proposed',
    accepted_at TIMESTAMP WITH TIME ZONE,
    decision TEXT,
    decision_confidence INTEGER, -- 1-10 scale
    submitted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_confidence CHECK (decision_confidence >= 1 AND decision_confidence <= 10),
    CONSTRAINT valid_umpire_status CHECK (status IN ('proposed', 'accepted', 'declined', 'decided')),
    CONSTRAINT valid_proposed_by CHECK (proposed_by IN ('creator', 'acceptor'))
);

-- Create transactions table
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL,
    bet_id UUID REFERENCES bets(id),
    transaction_type VARCHAR(20) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    fee_amount DECIMAL(8,2) DEFAULT 0.00,
    payment_provider VARCHAR(50),
    provider_transaction_id VARCHAR(100),
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    
    CONSTRAINT valid_transaction_type CHECK (transaction_type IN ('deposit', 'withdrawal', 'escrow', 'release', 'fee', 'refund')),
    CONSTRAINT valid_transaction_status CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
    CONSTRAINT valid_payment_provider CHECK (payment_provider IN ('paystack', 'flutterwave', 'opay') OR payment_provider IS NULL)
);

-- Create reputation_events table for tracking reputation changes
CREATE TABLE reputation_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL,
    bet_id UUID REFERENCES bets(id),
    event_type VARCHAR(50) NOT NULL,
    reputation_change DECIMAL(5,2) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_event_type CHECK (event_type IN ('bet_won', 'bet_lost', 'umpire_decision', 'user_rating', 'penalty', 'bonus'))
);

-- Create bet_evidence table for storing evidence and arguments
CREATE TABLE bet_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bet_id UUID REFERENCES bets(id) NOT NULL,
    submitted_by UUID REFERENCES users(id) NOT NULL,
    evidence_type VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    file_url VARCHAR(500),
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_evidence_type CHECK (evidence_type IN ('argument', 'image', 'link', 'document'))
);

-- Create notifications table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL,
    bet_id UUID REFERENCES bets(id),
    notification_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_notification_type CHECK (notification_type IN ('bet_proposal', 'bet_accepted', 'umpire_request', 'decision_required', 'funds_received', 'deadline_approaching'))
);

-- Create indexes for performance
-- User lookups
CREATE INDEX idx_users_twitter_id ON users(twitter_id);
CREATE INDEX idx_users_phone_number ON users(phone_number);
CREATE INDEX idx_users_reputation ON users(reputation_score DESC);
CREATE INDEX idx_users_account_status ON users(account_status);

-- Bet queries
CREATE INDEX idx_bets_status ON bets(status);
CREATE INDEX idx_bets_creator ON bets(creator_id);
CREATE INDEX idx_bets_acceptor ON bets(acceptor_id);
CREATE INDEX idx_bets_category ON bets(category);
CREATE INDEX idx_bets_deadline ON bets(deadline);
CREATE INDEX idx_bets_created_at ON bets(created_at DESC);
CREATE INDEX idx_bets_expires_at ON bets(expires_at);

-- Transaction history
CREATE INDEX idx_transactions_user ON transactions(user_id, created_at DESC);
CREATE INDEX idx_transactions_bet ON transactions(bet_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_type ON transactions(transaction_type);

-- Umpire assignments
CREATE INDEX idx_bet_umpires_bet ON bet_umpires(bet_id);
CREATE INDEX idx_bet_umpires_umpire ON bet_umpires(umpire_id, status);

-- Reputation events
CREATE INDEX idx_reputation_events_user ON reputation_events(user_id, created_at DESC);
CREATE INDEX idx_reputation_events_bet ON reputation_events(bet_id);

-- Notifications
CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, read_at) WHERE read_at IS NULL;

-- Evidence
CREATE INDEX idx_bet_evidence_bet ON bet_evidence(bet_id, submitted_at DESC);
CREATE INDEX idx_bet_evidence_user ON bet_evidence(submitted_by);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE bets ENABLE ROW LEVEL SECURITY;
ALTER TABLE bet_umpires ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE reputation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE bet_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for users table
CREATE POLICY "Users can view their own profile" ON users
    FOR SELECT USING (auth.uid()::text = id::text);

CREATE POLICY "Users can update their own profile" ON users
    FOR UPDATE USING (auth.uid()::text = id::text);

CREATE POLICY "Public profiles are viewable" ON users
    FOR SELECT USING (true);

-- Create RLS policies for bets table
CREATE POLICY "Anyone can view active bets" ON bets
    FOR SELECT USING (status IN ('proposed', 'active', 'resolved'));

CREATE POLICY "Users can create bets" ON bets
    FOR INSERT WITH CHECK (auth.uid()::text = creator_id::text);

CREATE POLICY "Bet participants can update bets" ON bets
    FOR UPDATE USING (
        auth.uid()::text = creator_id::text OR 
        auth.uid()::text = acceptor_id::text
    );

-- Create RLS policies for transactions table
CREATE POLICY "Users can view their own transactions" ON transactions
    FOR SELECT USING (auth.uid()::text = user_id::text);

CREATE POLICY "Users can create their own transactions" ON transactions
    FOR INSERT WITH CHECK (auth.uid()::text = user_id::text);

-- Create RLS policies for bet_umpires table
CREATE POLICY "Anyone can view umpire assignments" ON bet_umpires
    FOR SELECT USING (true);

CREATE POLICY "Umpires can update their assignments" ON bet_umpires
    FOR UPDATE USING (auth.uid()::text = umpire_id::text);

-- Create RLS policies for notifications table
CREATE POLICY "Users can view their own notifications" ON notifications
    FOR SELECT USING (auth.uid()::text = user_id::text);

CREATE POLICY "Users can update their own notifications" ON notifications
    FOR UPDATE USING (auth.uid()::text = user_id::text);

-- Create RLS policies for bet_evidence table
CREATE POLICY "Anyone can view bet evidence" ON bet_evidence
    FOR SELECT USING (true);

CREATE POLICY "Users can submit evidence for bets they participate in" ON bet_evidence
    FOR INSERT WITH CHECK (
        auth.uid()::text = submitted_by::text AND
        EXISTS (
            SELECT 1 FROM bets 
            WHERE id = bet_id AND 
            (creator_id::text = auth.uid()::text OR acceptor_id::text = auth.uid()::text)
        )
    );

-- Create RLS policies for reputation_events table
CREATE POLICY "Users can view their own reputation events" ON reputation_events
    FOR SELECT USING (auth.uid()::text = user_id::text);

-- Create functions for automatic updates
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for users table
CREATE TRIGGER update_users_updated_at 
    BEFORE UPDATE ON users 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Create function to update user last_active_at
CREATE OR REPLACE FUNCTION update_user_last_active_bets()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE users 
        SET last_active_at = NOW() 
        WHERE id = NEW.creator_id;
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE users 
        SET last_active_at = NOW() 
        WHERE id = NEW.creator_id OR id = NEW.acceptor_id;
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ language 'plpgsql';

-- Create function to update user last_active_at for transactions
CREATE OR REPLACE FUNCTION update_user_last_active_transactions()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE users 
    SET last_active_at = NOW() 
    WHERE id = NEW.user_id;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers to update last_active_at
CREATE TRIGGER update_last_active_on_bet_create
    AFTER INSERT ON bets
    FOR EACH ROW
    EXECUTE FUNCTION update_user_last_active_bets();

CREATE TRIGGER update_last_active_on_bet_update
    AFTER UPDATE ON bets
    FOR EACH ROW
    EXECUTE FUNCTION update_user_last_active_bets();

CREATE TRIGGER update_last_active_on_transaction
    AFTER INSERT ON transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_user_last_active_transactions();

-- Create function to calculate reputation score
CREATE OR REPLACE FUNCTION calculate_reputation_score(user_uuid UUID)
RETURNS DECIMAL(5,2) AS $$
DECLARE
    base_score DECIMAL(5,2) := 100.00;
    total_change DECIMAL(5,2);
BEGIN
    SELECT COALESCE(SUM(reputation_change), 0) 
    INTO total_change
    FROM reputation_events 
    WHERE user_id = user_uuid;
    
    RETURN GREATEST(0.00, LEAST(200.00, base_score + total_change));
END;
$$ language 'plpgsql';

-- Create function to update wallet balance
CREATE OR REPLACE FUNCTION update_wallet_balance()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
        IF NEW.transaction_type IN ('deposit', 'release') THEN
            UPDATE users 
            SET wallet_balance = wallet_balance + NEW.amount
            WHERE id = NEW.user_id;
        ELSIF NEW.transaction_type IN ('withdrawal', 'escrow', 'fee') THEN
            UPDATE users 
            SET wallet_balance = wallet_balance - NEW.amount
            WHERE id = NEW.user_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for wallet balance updates
CREATE TRIGGER update_wallet_on_transaction_complete
    AFTER UPDATE ON transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_wallet_balance();

-- Create function to auto-expire bets
CREATE OR REPLACE FUNCTION auto_expire_bets()
RETURNS void AS $$
BEGIN
    UPDATE bets 
    SET status = 'expired'
    WHERE status = 'proposed' 
    AND expires_at < NOW();
END;
$$ language 'plpgsql';

-- Create function to validate bet acceptance
CREATE OR REPLACE FUNCTION validate_bet_acceptance()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if bet is still in proposed status
    IF OLD.status != 'proposed' THEN
        RAISE EXCEPTION 'Bet can only be accepted when in proposed status';
    END IF;
    
    -- Check if bet hasn't expired
    IF OLD.expires_at < NOW() THEN
        RAISE EXCEPTION 'Cannot accept expired bet';
    END IF;
    
    -- Check if acceptor is different from creator
    IF NEW.acceptor_id = OLD.creator_id THEN
        RAISE EXCEPTION 'Cannot accept your own bet';
    END IF;
    
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for bet acceptance validation
CREATE TRIGGER validate_bet_acceptance_trigger
    BEFORE UPDATE ON bets
    FOR EACH ROW
    WHEN (OLD.acceptor_id IS NULL AND NEW.acceptor_id IS NOT NULL)
    EXECUTE FUNCTION validate_bet_acceptance();