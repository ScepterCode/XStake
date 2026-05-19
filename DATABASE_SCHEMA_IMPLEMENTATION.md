# Database Schema Implementation - Task 2.2

## Overview

This document describes the complete database schema implementation for the XStake Social Betting Platform, including all tables, indexes, Row Level Security (RLS) policies, and security enhancements.

## Implementation Status

✅ **COMPLETED** - All core database schema requirements have been implemented across multiple migration files.

## Migration Files

### 1. Initial Schema (20260505192658_create_initial_schema.sql)

**Core Tables Created:**

#### Users Table
- Stores user authentication and profile information
- Twitter OAuth integration (twitter_id, twitter_handle)
- Phone verification status tracking
- Reputation scoring system (0-200 scale)
- Umpire eligibility flags
- Wallet balance management
- Betting statistics (total_bets_created, total_bets_won, total_amount_won)
- Account status management (active, suspended, banned, pending)

**Key Fields:**
- `id` (UUID, Primary Key)
- `twitter_id` (VARCHAR, Unique, NOT NULL)
- `twitter_handle` (VARCHAR, NOT NULL)
- `phone_number` (VARCHAR, Unique)
- `phone_verified` (BOOLEAN, Default: FALSE)
- `reputation_score` (DECIMAL, Default: 100.00)
- `wallet_balance` (DECIMAL, Default: 0.00)
- `is_umpire` (BOOLEAN, Default: FALSE)

#### Bets Table
- Manages betting proposals and active bets
- Creator and acceptor relationships
- Bet lifecycle status tracking (proposed → accepted → active → resolved)
- Stake amount validation (500-100,000 NGN)
- Category classification (sports, politics, crypto, entertainment, other)
- Deadline and expiration management
- Winner tracking and resolution method
- Fee calculations (platform_fee, umpire_fee)

**Key Fields:**
- `id` (UUID, Primary Key)
- `creator_id` (UUID, Foreign Key → users)
- `acceptor_id` (UUID, Foreign Key → users)
- `title` (VARCHAR, 200 chars)
- `description` (TEXT)
- `stake_amount` (DECIMAL, 500-100,000 NGN)
- `status` (VARCHAR: proposed, accepted, active, resolved, cancelled, expired)
- `deadline` (TIMESTAMP WITH TIME ZONE)
- `expires_at` (TIMESTAMP, Default: NOW() + 7 days)

#### Bet_Umpires Table
- Tracks umpire assignments for bets
- Proposal and acceptance workflow
- Decision submission with confidence levels (1-10 scale)
- Status management (proposed, accepted, declined, decided)

**Key Fields:**
- `id` (UUID, Primary Key)
- `bet_id` (UUID, Foreign Key → bets)
- `umpire_id` (UUID, Foreign Key → users)
- `proposed_by` (VARCHAR: creator or acceptor)
- `status` (VARCHAR)
- `decision` (TEXT)
- `decision_confidence` (INTEGER, 1-10)

#### Transactions Table
- Wallet operations tracking
- Payment provider integration (Paystack, Flutterwave, Opay)
- Transaction types (deposit, withdrawal, escrow, release, fee, refund)
- Fee management
- Audit trail maintenance

**Key Fields:**
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key → users)
- `bet_id` (UUID, Foreign Key → bets)
- `transaction_type` (VARCHAR)
- `amount` (DECIMAL)
- `fee_amount` (DECIMAL)
- `payment_provider` (VARCHAR)
- `status` (VARCHAR: pending, completed, failed, cancelled)

#### Supporting Tables
- **reputation_events**: Tracks reputation score changes with audit trail
- **bet_evidence**: Stores evidence and arguments submitted by participants
- **notifications**: User notifications for bet updates and system events

**Basic Indexes Created:**
- User lookups (twitter_id, phone_number, reputation_score)
- Bet queries (status, creator, acceptor, category, deadline)
- Transaction history (user_id, bet_id, status)
- Umpire assignments (bet_id, umpire_id)
- Notifications (user_id, unread status)

**Triggers and Functions:**
- `update_updated_at_column()`: Auto-update timestamps
- `update_user_last_active()`: Track user activity
- `update_wallet_balance()`: Automatic wallet balance updates
- `auto_expire_bets()`: Expire unaccepted proposals
- `validate_bet_acceptance()`: Validate bet acceptance rules
- `calculate_reputation_score()`: Reputation calculation

### 2. RLS Policy Updates (20260505195156_update_rls_policies.sql)

**Updated Policies:**
- Enabled public viewing of bets, umpire assignments, and evidence
- Allowed anonymous access to public user profiles
- Maintained security for sensitive operations

### 3. Service Role Permissions (20260505195933_grant_service_role_permissions.sql)

**Permissions Granted:**
- Full access for service_role on all tables
- SELECT permissions for anonymous users on public data
- Execute permissions on all functions
- Usage permissions on sequences and schema

### 4. Enhanced Security and Performance (20260505200000_enhance_security_and_performance.sql)

#### Performance Optimizations

**Additional Composite Indexes:**
- `idx_bets_status_created`: Bet listing by status and date
- `idx_bets_creator_status`: User's bets by status
- `idx_bets_acceptor_status`: Accepted bets filtering
- `idx_bets_category_status`: Category-based bet discovery
- `idx_bets_expires_status`: Expiration management
- `idx_bets_deadline_status`: Deadline tracking
- `idx_transactions_user_type`: Transaction history by type
- `idx_transactions_status_created`: Transaction status queries
- `idx_transactions_provider`: Payment provider analytics
- `idx_bet_umpires_umpire_status`: Umpire dashboard queries
- `idx_bet_umpires_bet_status`: Bet umpire lookups
- `idx_users_umpire_reputation`: Umpire selection optimization
- `idx_users_active_status`: Active user tracking
- `idx_notifications_user_unread_created`: Unread notifications
- `idx_notifications_type_created`: Notification type filtering

#### Enhanced RLS Policies

**Users Table:**
- Granular profile viewing permissions
- Protected critical fields (wallet_balance, reputation_score) from user modification
- Only service_role can modify financial and reputation data

**Bets Table:**
- Creators can only update proposed bets
- Acceptors can accept bets with proper validation
- Status-based access control

**Transactions Table:**
- Users can create deposit/withdrawal transactions
- Service role handles escrow, release, fee, and refund transactions
- Prevents unauthorized transaction creation

**Bet_Umpires Table:**
- Umpires can accept/decline assignments
- Bet participants can propose umpires
- Protected assignment integrity

**Notifications Table:**
- Users can only mark their own notifications as read
- Service role creates all notifications
- Prevents notification tampering

**Bet_Evidence Table:**
- Only active bet participants can submit evidence
- Umpires can view evidence for their assigned bets
- Evidence integrity protection

**Reputation_Events Table:**
- Users can view their own reputation history
- Only service role can create reputation events
- Audit trail protection

#### Security Enhancements

**State Transition Validation:**
- `validate_bet_status_transition()`: Enforces valid bet status workflows
- Prevents invalid state changes
- Protects finalized bets from modification

**Financial Security:**
- `prevent_negative_balance()`: Ensures wallet balances never go negative
- `validate_transaction_amount()`: Validates transaction amounts and fees
- Checks sufficient balance before withdrawals/escrow

**Automatic Statistics:**
- `update_bet_statistics()`: Updates user statistics on bet resolution
- Tracks wins, amounts won, and bet counts
- Maintains accurate user profiles

#### Data Integrity Constraints

**Additional Constraints:**
- `valid_deadline`: Ensures bet deadlines are in the future
- `valid_expiration`: Ensures expiration dates are after creation
- `valid_reputation_range`: Reputation scores between 0-200
- `decision_requires_confidence`: Decisions must have confidence levels
- `resolved_bets_have_winners`: Resolved bets must have winners

#### Performance Monitoring Views

**Active Bets Summary:**
- Real-time view of active bets
- Participant information
- Umpire and evidence counts
- Useful for dashboard displays

**Umpire Performance:**
- Umpire metrics and statistics
- Case counts (total, decided, pending)
- Average confidence levels
- Performance tracking

**User Transaction Summary:**
- Financial overview per user
- Total deposits, withdrawals, escrow
- Fee tracking
- Wallet reconciliation

#### Maintenance Functions

**Cleanup Functions:**
- `cleanup_expired_bets()`: Marks expired proposals (scheduled job)
- `archive_old_notifications()`: Removes old read notifications (scheduled job)
- Service role only access for maintenance

## Requirements Validation

### Requirement 1.4: User Authentication and Verification ✅
- Twitter authentication fields (twitter_id, twitter_handle)
- Phone verification status tracking
- Account status management

### Requirement 2.6: Escrow Wallet Management ✅
- Wallet balance tracking in users table
- Transaction table with escrow operations
- Payment provider integration fields
- Automatic balance updates via triggers

### Requirement 13.1: Data Security and Privacy ✅
- Row Level Security (RLS) enabled on all tables
- Comprehensive RLS policies for data access control
- Protected sensitive fields from unauthorized modification
- Audit trails for all critical operations
- Service role separation for privileged operations

## Performance Characteristics

### Index Coverage
- **20+ indexes** covering all frequently queried fields
- Composite indexes for common query patterns
- Partial indexes for filtered queries
- Optimized for mobile-first architecture

### Query Optimization
- Bet feed queries: O(log n) with status + created_at index
- User lookups: O(1) with unique indexes on twitter_id and phone_number
- Transaction history: O(log n) with composite user + date index
- Umpire selection: O(log n) with reputation + category indexes

### Real-time Support
- Supabase real-time subscriptions enabled
- Efficient notification queries with unread index
- Active bet monitoring via materialized views

## Security Features

### Row Level Security (RLS)
- ✅ All tables have RLS enabled
- ✅ Granular policies for each operation (SELECT, INSERT, UPDATE, DELETE)
- ✅ User isolation for sensitive data
- ✅ Public access for appropriate data
- ✅ Service role separation for privileged operations

### Data Integrity
- ✅ Foreign key constraints for referential integrity
- ✅ Check constraints for data validation
- ✅ Triggers for business logic enforcement
- ✅ State transition validation
- ✅ Financial transaction validation

### Audit Trail
- ✅ Reputation events tracking
- ✅ Transaction history
- ✅ Timestamp tracking (created_at, updated_at)
- ✅ User activity tracking (last_active_at)

## Testing Recommendations

### Database Testing
1. **Schema Validation**: Verify all tables, indexes, and constraints exist
2. **RLS Policy Testing**: Test each policy with different user roles
3. **Trigger Testing**: Validate all triggers fire correctly
4. **Performance Testing**: Benchmark common queries with realistic data volumes
5. **Constraint Testing**: Verify all check constraints and foreign keys

### Integration Testing
1. **Wallet Operations**: Test deposit, withdrawal, escrow flows
2. **Bet Lifecycle**: Test complete bet workflow from creation to resolution
3. **Umpire Assignment**: Test umpire selection and decision submission
4. **Reputation System**: Test reputation calculation and updates
5. **Notification System**: Test notification creation and delivery

## Migration Execution

To apply all migrations to a fresh database:

```bash
# Start Supabase locally (requires Docker)
cd xstake-platform
npx supabase start

# Reset database and apply all migrations
npx supabase db reset

# Or apply migrations to remote instance
npx supabase db push
```

## Maintenance Tasks

### Scheduled Jobs Required
1. **Expire Old Bets**: Run `cleanup_expired_bets()` every hour
2. **Archive Notifications**: Run `archive_old_notifications()` daily
3. **Reputation Decay**: Implement scheduled job for 90-day inactivity decay
4. **Transaction Reconciliation**: Daily wallet balance verification

### Monitoring
1. Monitor index usage and query performance
2. Track RLS policy performance impact
3. Monitor wallet balance consistency
4. Track bet resolution times
5. Monitor umpire response times

## Next Steps

1. **Task 2.3**: Implement Supabase Edge Functions for business logic
2. **Task 2.4**: Set up real-time subscriptions for bet updates
3. **Task 3.x**: Implement authentication flows
4. **Task 4.x**: Build bet management APIs
5. **Task 5.x**: Implement escrow and payment processing

## Notes

- All migrations use `IF NOT EXISTS` and `IF EXISTS` for idempotency
- Migrations can be safely re-run without errors
- Service role has full access for administrative operations
- Anonymous users have read-only access to public data
- Authenticated users have controlled access based on RLS policies
- All sensitive operations require authentication
- Financial operations have additional validation layers
