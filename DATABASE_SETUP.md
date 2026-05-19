# XStake Database Setup Documentation

## Overview

This document describes the database setup for the XStake Social Betting Platform, including schema design, security policies, and configuration details.

## Database Architecture

### Technology Stack
- **Database**: PostgreSQL 15+ (hosted on Supabase)
- **Authentication**: Supabase Auth with Twitter/X OAuth
- **Real-time**: Supabase Real-time subscriptions
- **Security**: Row Level Security (RLS) policies
- **Encryption**: AES-256 encryption at rest and in transit

### Core Tables

#### 1. Users Table
Stores user account information and verification status.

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

**Key Features:**
- Twitter OAuth integration via `twitter_id` and `twitter_handle`
- Phone verification requirement for betting eligibility
- Reputation scoring system (0-200 scale, default 100)
- Umpire verification system
- Wallet balance tracking
- Account status management

#### 2. Bets Table
Core betting functionality with comprehensive bet lifecycle management.

```sql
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
    resolution_method VARCHAR(20),
    platform_fee DECIMAL(8,2),
    umpire_fee DECIMAL(8,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    accepted_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days')
);
```

**Key Features:**
- Stake amount validation (500-100,000 NGN)
- Automatic expiration (7 days from creation)
- Status tracking: proposed → accepted → active → resolved
- Category-based organization
- Fee calculation and tracking

#### 3. Bet Umpires Table
Manages umpire assignments and decisions.

```sql
CREATE TABLE bet_umpires (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bet_id UUID REFERENCES bets(id) NOT NULL,
    umpire_id UUID REFERENCES users(id) NOT NULL,
    proposed_by VARCHAR(20) NOT NULL,
    status VARCHAR(20) DEFAULT 'proposed',
    accepted_at TIMESTAMP WITH TIME ZONE,
    decision TEXT,
    decision_confidence INTEGER,
    submitted_at TIMESTAMP WITH TIME ZONE
);
```

**Key Features:**
- Multiple umpire proposals per bet
- Decision confidence scoring (1-10 scale)
- Umpire acceptance workflow
- Decision tracking and timestamps

#### 4. Transactions Table
Financial transaction management and audit trail.

```sql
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
    completed_at TIMESTAMP WITH TIME ZONE
);
```

**Key Features:**
- Multi-provider support (Paystack, Flutterwave, Opay)
- Transaction type tracking (deposit, withdrawal, escrow, release, fee, refund)
- Automatic wallet balance updates via triggers
- Complete audit trail

#### 5. Supporting Tables
- **reputation_events**: Tracks reputation changes and reasons
- **bet_evidence**: Stores arguments and supporting materials
- **notifications**: User notification system

## Security Implementation

### Row Level Security (RLS)
All tables have RLS enabled with comprehensive policies:

```sql
-- Example: Users can only view their own transactions
CREATE POLICY "Users can view their own transactions" ON transactions
    FOR SELECT USING (auth.uid()::text = user_id::text);

-- Example: Anyone can view active bets
CREATE POLICY "Anyone can view active bets" ON bets
    FOR SELECT USING (status IN ('proposed', 'active', 'resolved'));
```

### Authentication Requirements
- **Twitter OAuth**: Primary authentication method
- **Phone Verification**: Required for betting operations
- **JWT Tokens**: 15-minute expiry for enhanced security
- **Session Management**: Automatic refresh token rotation

### Data Encryption
- **At Rest**: AES-256 encryption via Supabase
- **In Transit**: TLS 1.3 for all communications
- **PII Protection**: Sensitive data encryption utilities

## Database Functions and Triggers

### Automatic Updates
```sql
-- Update user last_active_at on activity
CREATE TRIGGER update_last_active_on_bet_create
    AFTER INSERT ON bets
    FOR EACH ROW
    EXECUTE FUNCTION update_user_last_active();

-- Update wallet balance on transaction completion
CREATE TRIGGER update_wallet_on_transaction_complete
    AFTER UPDATE ON transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_wallet_balance();
```

### Business Logic Functions
```sql
-- Calculate dynamic reputation scores
CREATE OR REPLACE FUNCTION calculate_reputation_score(user_uuid UUID)
RETURNS DECIMAL(5,2);

-- Auto-expire old bet proposals
CREATE OR REPLACE FUNCTION auto_expire_bets()
RETURNS void;

-- Validate bet acceptance rules
CREATE OR REPLACE FUNCTION validate_bet_acceptance()
RETURNS TRIGGER;
```

## Performance Optimization

### Indexes
Critical indexes for query performance:

```sql
-- User lookups
CREATE INDEX idx_users_twitter_id ON users(twitter_id);
CREATE INDEX idx_users_reputation ON users(reputation_score DESC);

-- Bet queries
CREATE INDEX idx_bets_status ON bets(status);
CREATE INDEX idx_bets_category ON bets(category);
CREATE INDEX idx_bets_created_at ON bets(created_at DESC);

-- Transaction history
CREATE INDEX idx_transactions_user ON transactions(user_id, created_at DESC);
```

### Query Patterns
- **Bet Discovery**: Status-based filtering with category and date sorting
- **User Profiles**: Reputation-based ranking and activity tracking
- **Transaction History**: User-scoped with temporal ordering
- **Umpire Selection**: Reputation and category-based suggestions

## Configuration Files

### Environment Variables (.env.local)
```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://bojlmeiecjvbkunaubwp.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Twitter/X OAuth
TWITTER_CLIENT_ID=your_twitter_client_id
TWITTER_CLIENT_SECRET=your_twitter_client_secret

# Payment Providers
PAYSTACK_PUBLIC_KEY=your_paystack_public_key
PAYSTACK_SECRET_KEY=your_paystack_secret_key
# ... additional provider keys
```

### Supabase Configuration (config.toml)
Key security settings:
- JWT expiry: 900 seconds (15 minutes)
- Twitter/X OAuth enabled
- Enhanced rate limiting
- Row Level Security enabled

## Development Workflow

### 1. Initial Setup
```bash
# Install Supabase CLI
npm install supabase --save-dev

# Login to Supabase
npx supabase login

# Link to project
npx supabase link --project-ref bojlmeiecjvbkunaubwp

# Initialize project
npx supabase init --yes
```

### 2. Schema Management
```bash
# Create new migration
npx supabase migration new migration_name

# Push migrations to hosted database
npx supabase db push

# Generate TypeScript types
npx supabase gen types --linked > src/types/database.types.ts
```

### 3. Local Development
```bash
# Start local Supabase (optional)
npx supabase start

# Reset local database with seed data
npx supabase db reset

# Stop local services
npx supabase stop
```

## Compliance and Regulatory Features

### Nigerian Gambling Regulations
- Age verification (18+ requirement)
- Transaction limits and monitoring
- AML compliance for large transactions (>500,000 NGN)
- Complete audit trail maintenance

### Data Protection
- GDPR compliance features
- Right to erasure implementation
- Data portability support
- Consent management

### Financial Compliance
- PCI DSS compliance through payment providers
- Transaction monitoring and reporting
- Suspicious activity detection
- Regulatory reporting capabilities

## Monitoring and Maintenance

### Health Checks
- Database connection monitoring
- Query performance tracking
- Index usage analysis
- Storage utilization monitoring

### Backup and Recovery
- Automated daily backups via Supabase
- Point-in-time recovery capability
- Cross-region replication
- Disaster recovery procedures

### Security Auditing
- Access log monitoring
- Failed authentication tracking
- Suspicious activity detection
- Regular security assessments

## API Integration

### Database Service Layer
The `DatabaseService` class provides a clean abstraction layer:

```typescript
import { DatabaseService } from '@/lib/supabase/database'

const db = new DatabaseService()

// User management
const user = await db.createUser(userData)
const userBets = await db.getUserBets(userId)

// Bet operations
const bet = await db.createBet(betData)
const activeBets = await db.getActiveBets()

// Transaction handling
const transaction = await db.createTransaction(transactionData)
const balance = await db.getUserWalletBalance(userId)
```

### Security Validation
```typescript
import { validateUserSession, validateBettingEligibility } from '@/lib/supabase/security'

// Validate authentication
const user = await validateUserSession()

// Check betting eligibility
await validateBettingEligibility(userId)
```

## Troubleshooting

### Common Issues
1. **Migration Failures**: Check constraint violations and data types
2. **RLS Policy Errors**: Verify user authentication and policy conditions
3. **Performance Issues**: Review query patterns and index usage
4. **Connection Timeouts**: Check network connectivity and rate limits

### Debug Commands
```bash
# Check migration status
npx supabase migration list

# Validate database schema
npx supabase db diff --linked

# Test database connection
npx supabase projects list
```

## Next Steps

1. **Payment Integration**: Configure payment provider webhooks
2. **Real-time Features**: Implement live bet updates and notifications
3. **Mobile Optimization**: Add PWA-specific database optimizations
4. **Analytics**: Set up performance monitoring and user analytics
5. **Scaling**: Implement read replicas and connection pooling

For additional support, refer to the [Supabase Documentation](https://supabase.com/docs) or the XStake development team.