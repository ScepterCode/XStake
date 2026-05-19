
-- Task 14: Regulatory Compliance & Security - Database Migration

-- Enable pgcrypto for secure hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================
-- KYC & Age Verification Tables
-- ============================================

-- KYC Verification Records
CREATE TABLE IF NOT EXISTS kyc_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL,
    verification_type VARCHAR(50) NOT NULL, -- 'age', 'bvn', 'identity'
    document_type VARCHAR(50), -- 'national_id', 'drivers_license', 'passport', 'voters_card'
    document_number VARCHAR(100),
    document_hash VARCHAR(256), -- Hash of uploaded document for privacy
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'verified', 'rejected', 'expired'
    rejection_reason TEXT,
    verified_by UUID REFERENCES users(id),
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_kyc_status CHECK (status IN ('pending', 'verified', 'rejected', 'expired')),
    CONSTRAINT valid_verification_type CHECK (verification_type IN ('age', 'bvn', 'identity'))
);

-- BVN (Bank Verification Number) Records
CREATE TABLE IF NOT EXISTS bvn_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL UNIQUE,
    bvn_hash VARCHAR(256) NOT NULL, -- Hash of BVN for privacy
    bvn_last4 VARCHAR(4), -- Last 4 digits for display
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    date_of_birth DATE,
    phone_number VARCHAR(20),
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'verified', 'failed'
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_bvn_status CHECK (status IN ('pending', 'verified', 'failed'))
);

-- Age Verification Records
CREATE TABLE IF NOT EXISTS age_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL UNIQUE,
    date_of_birth DATE NOT NULL,
    verification_method VARCHAR(50) NOT NULL, -- 'bvn', 'document', 'selfie'
    document_reference VARCHAR(100),
    age_verified BOOLEAN DEFAULT FALSE,
    minimum_age_met BOOLEAN DEFAULT FALSE,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    CONSTRAINT valid_age_method CHECK (verification_method IN ('bvn', 'document', 'selfie'))
);

-- ============================================
-- Responsible Gaming Tables
-- ============================================

-- Responsible Gaming Settings
CREATE TABLE IF NOT EXISTS responsible_gaming (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL UNIQUE,
    daily_deposit_limit DECIMAL(12,2),
    weekly_deposit_limit DECIMAL(12,2),
    monthly_deposit_limit DECIMAL(12,2),
    daily_bet_limit DECIMAL(12,2),
    weekly_bet_limit DECIMAL(12,2),
    monthly_bet_limit DECIMAL(12,2),
    session_time_limit INTEGER, -- minutes
    self_exclusion_until TIMESTAMP WITH TIME ZONE,
    cooling_off_until TIMESTAMP WITH TIME ZONE,
    reality_check_enabled BOOLEAN DEFAULT TRUE,
    reality_check_interval INTEGER DEFAULT 30, -- minutes
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Gaming Activity Log
CREATE TABLE IF NOT EXISTS gaming_activity_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL,
    activity_type VARCHAR(50) NOT NULL, -- 'deposit', 'bet', 'withdrawal', 'login'
    amount DECIMAL(12,2),
    bet_id UUID REFERENCES bets(id),
    session_start TIMESTAMP WITH TIME ZONE,
    session_end TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- AML & Fraud Detection Tables
-- ============================================

-- Suspicious Activity Reports (SAR)
CREATE TABLE IF NOT EXISTS suspicious_activity_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    transaction_id UUID REFERENCES transactions(id),
    bet_id UUID REFERENCES bets(id),
    risk_score DECIMAL(5,2),
    risk_factors TEXT[],
    description TEXT,
    status VARCHAR(20) DEFAULT 'open', -- 'open', 'investigating', 'resolved', 'dismissed'
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Transaction Monitoring Log
CREATE TABLE IF NOT EXISTS transaction_monitoring (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID REFERENCES transactions(id) NOT NULL,
    user_id UUID REFERENCES users(id) NOT NULL,
    risk_level VARCHAR(20) NOT NULL, -- 'low', 'medium', 'high', 'critical'
    flags TEXT[],
    automated_decision VARCHAR(20), -- 'approve', 'flag', 'hold'
    manual_review_required BOOLEAN DEFAULT FALSE,
    reviewed_by UUID REFERENCES users(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- Audit & Compliance Tables
-- ============================================

-- Audit Log
CREATE TABLE IF NOT EXISTS audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    table_name VARCHAR(100),
    record_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Compliance Reports
CREATE TABLE IF NOT EXISTS compliance_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_type VARCHAR(50) NOT NULL, -- 'monthly', 'quarterly', 'annual', 'suspicious'
    report_period_start DATE,
    report_period_end DATE,
    report_data JSONB,
    generated_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User Consent Records
CREATE TABLE IF NOT EXISTS user_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) NOT NULL,
    consent_type VARCHAR(50) NOT NULL, -- 'terms', 'privacy', 'marketing', 'data_processing'
    granted BOOLEAN DEFAULT FALSE,
    granted_at TIMESTAMP WITH TIME ZONE,
    revoked_at TIMESTAMP WITH TIME ZONE,
    consent_version VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- Indexes for Performance
-- ============================================

CREATE INDEX IF NOT EXISTS idx_kyc_user_id ON kyc_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_kyc_status ON kyc_verifications(status);
CREATE INDEX IF NOT EXISTS idx_bvn_user_id ON bvn_records(user_id);
CREATE INDEX IF NOT EXISTS idx_age_user_id ON age_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_rg_user_id ON responsible_gaming(user_id);
CREATE INDEX IF NOT EXISTS idx_gaming_activity_user ON gaming_activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_sar_user_id ON suspicious_activity_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_sar_status ON suspicious_activity_reports(status);
CREATE INDEX IF NOT EXISTS idx_txn_monitoring_txn ON transaction_monitoring(transaction_id);
CREATE INDEX IF NOT EXISTS idx_txn_monitoring_user ON transaction_monitoring(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_user_id ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_compliance_type ON compliance_reports(report_type);
CREATE INDEX IF NOT EXISTS idx_consent_user_id ON user_consents(user_id);

-- ============================================
-- Row Level Security (RLS) Policies
-- ============================================

ALTER TABLE kyc_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE bvn_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE age_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE responsible_gaming ENABLE ROW LEVEL SECURITY;
ALTER TABLE gaming_activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE suspicious_activity_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_monitoring ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;

-- Users can view their own KYC records
CREATE POLICY "Users can view their own KYC" ON kyc_verifications
    FOR SELECT USING (auth.uid() = user_id);

-- Users can view their own BVN records (only non-sensitive data)
CREATE POLICY "Users can view their own BVN" ON bvn_records
    FOR SELECT USING (auth.uid() = user_id);

-- Users can view their own age verification
CREATE POLICY "Users can view their own age verification" ON age_verifications
    FOR SELECT USING (auth.uid() = user_id);

-- Users can view and manage their responsible gaming settings
CREATE POLICY "Users can view their RG settings" ON responsible_gaming
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their RG settings" ON responsible_gaming
    FOR UPDATE USING (auth.uid() = user_id);

-- Users can view their own gaming activity
CREATE POLICY "Users can view their gaming activity" ON gaming_activity_log
    FOR SELECT USING (auth.uid() = user_id);

-- Users can view their own consents
CREATE POLICY "Users can view their consents" ON user_consents
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their consents" ON user_consents
    FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- Helper Functions
-- ============================================

-- Check if user is age verified
CREATE OR REPLACE FUNCTION is_age_verified(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM age_verifications
        WHERE user_id = p_user_id
        AND age_verified = TRUE
        AND minimum_age_met = TRUE
    );
END;
$$ LANGUAGE plpgsql;

-- Check if user has valid KYC
CREATE OR REPLACE FUNCTION is_kyc_verified(p_user_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM kyc_verifications
        WHERE user_id = p_user_id
        AND status = 'verified'
    );
END;
$$ LANGUAGE plpgsql;

-- Get user's deposit limits
CREATE OR REPLACE FUNCTION get_user_deposit_limits(p_user_id UUID)
RETURNS TABLE (
    daily_limit DECIMAL,
    weekly_limit DECIMAL,
    monthly_limit DECIMAL,
    is_self_excluded BOOLEAN,
    is_cooling_off BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COALESCE(rg.daily_deposit_limit, 100000.00),
        COALESCE(rg.weekly_deposit_limit, 500000.00),
        COALESCE(rg.monthly_deposit_limit, 2000000.00),
        CASE WHEN rg.self_exclusion_until > NOW() THEN TRUE ELSE FALSE END,
        CASE WHEN rg.cooling_off_until > NOW() THEN TRUE ELSE FALSE END
    FROM responsible_gaming rg
    WHERE rg.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Updated at triggers
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_kyc_updated_at BEFORE UPDATE ON kyc_verifications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rg_updated_at BEFORE UPDATE ON responsible_gaming
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

