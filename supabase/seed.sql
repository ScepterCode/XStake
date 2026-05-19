-- Seed data for XStake Social Betting Platform
-- This file contains initial data for development and testing

-- Insert sample users (for development/testing only)
INSERT INTO users (id, twitter_id, twitter_handle, display_name, phone_number, phone_verified, reputation_score, is_umpire, umpire_verified, account_status) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'twitter_123456', '@john_bettor', 'John Bettor', '+2348012345678', true, 120.50, false, false, 'active'),
  ('550e8400-e29b-41d4-a716-446655440002', 'twitter_789012', '@jane_umpire', 'Jane Umpire', '+2348087654321', true, 185.75, true, true, 'active'),
  ('550e8400-e29b-41d4-a716-446655440003', 'twitter_345678', '@mike_sports', 'Mike Sports', '+2348098765432', true, 95.25, false, false, 'active'),
  ('550e8400-e29b-41d4-a716-446655440004', 'twitter_901234', '@sarah_crypto', 'Sarah Crypto', '+2348076543210', true, 165.00, true, true, 'active'),
  ('550e8400-e29b-41d4-a716-446655440005', 'twitter_567890', '@alex_politics', 'Alex Politics', '+2348065432109', true, 110.25, false, false, 'active');

-- Insert sample bet categories and initial bets
INSERT INTO bets (id, creator_id, title, description, stake_amount, category, deadline, status, expires_at) VALUES
  ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'Manchester United vs Arsenal Result', 'I bet Manchester United will win their next Premier League match against Arsenal by at least 2 goals', 5000.00, 'sports', '2026-05-15 15:00:00+00', 'proposed', '2026-05-12 15:00:00+00'),
  ('660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440003', 'Bitcoin Price Prediction', 'Bitcoin will reach $100,000 USD before the end of 2026', 10000.00, 'crypto', '2026-12-31 23:59:59+00', 'proposed', '2026-05-12 18:30:00+00'),
  ('660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440005', 'Nigerian Election Outcome', 'The ruling party will win the next gubernatorial election in Lagos State', 7500.00, 'politics', '2026-11-30 23:59:59+00', 'proposed', '2026-05-12 20:00:00+00');

-- Insert sample umpire assignments
INSERT INTO bet_umpires (bet_id, umpire_id, proposed_by, status) VALUES
  ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440002', 'creator', 'proposed'),
  ('660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440004', 'creator', 'proposed'),
  ('660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440002', 'creator', 'proposed');

-- Insert sample transactions (wallet deposits for testing)
INSERT INTO transactions (user_id, transaction_type, amount, payment_provider, status, completed_at) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'deposit', 25000.00, 'paystack', 'completed', NOW()),
  ('550e8400-e29b-41d4-a716-446655440003', 'deposit', 15000.00, 'flutterwave', 'completed', NOW()),
  ('550e8400-e29b-41d4-a716-446655440005', 'deposit', 20000.00, 'opay', 'completed', NOW());

-- Update wallet balances based on completed transactions
UPDATE users SET wallet_balance = 25000.00 WHERE id = '550e8400-e29b-41d4-a716-446655440001';
UPDATE users SET wallet_balance = 15000.00 WHERE id = '550e8400-e29b-41d4-a716-446655440003';
UPDATE users SET wallet_balance = 20000.00 WHERE id = '550e8400-e29b-41d4-a716-446655440005';

-- Insert sample reputation events
INSERT INTO reputation_events (user_id, event_type, reputation_change, description) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 'bet_won', 5.50, 'Won bet on football match'),
  ('550e8400-e29b-41d4-a716-446655440002', 'umpire_decision', 15.75, 'Accurate umpire decision with high user ratings'),
  ('550e8400-e29b-41d4-a716-446655440003', 'bet_lost', -2.25, 'Lost bet on crypto prediction'),
  ('550e8400-e29b-41d4-a716-446655440004', 'umpire_decision', 25.00, 'Excellent umpire performance with perfect accuracy'),
  ('550e8400-e29b-41d4-a716-446655440005', 'bet_won', 3.25, 'Won political prediction bet');

-- Insert sample notifications
INSERT INTO notifications (user_id, bet_id, notification_type, title, message) VALUES
  ('550e8400-e29b-41d4-a716-446655440002', '660e8400-e29b-41d4-a716-446655440001', 'umpire_request', 'New Umpire Request', 'You have been requested as an umpire for a sports bet about Manchester United vs Arsenal'),
  ('550e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440002', 'umpire_request', 'New Umpire Request', 'You have been requested as an umpire for a crypto bet about Bitcoin price prediction'),
  ('550e8400-e29b-41d4-a716-446655440001', NULL, 'funds_received', 'Deposit Successful', 'Your deposit of ₦25,000 has been successfully processed'),
  ('550e8400-e29b-41d4-a716-446655440003', NULL, 'funds_received', 'Deposit Successful', 'Your deposit of ₦15,000 has been successfully processed');

-- Insert sample bet evidence (arguments and supporting materials)
INSERT INTO bet_evidence (bet_id, submitted_by, evidence_type, content) VALUES
  ('660e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440001', 'argument', 'Manchester United has been in excellent form this season and their recent signings have strengthened their attack significantly. Arsenal has struggled against top teams this season.'),
  ('660e8400-e29b-41d4-a716-446655440002', '550e8400-e29b-41d4-a716-446655440003', 'argument', 'Bitcoin adoption is accelerating globally with major institutions adding it to their balance sheets. The upcoming halving event and increasing scarcity will drive the price to new all-time highs.'),
  ('660e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440005', 'argument', 'The ruling party has maintained strong support in Lagos State and their infrastructure development projects have been well-received by voters. Opposition parties lack unified leadership.');

-- Create some test data for different bet statuses
INSERT INTO bets (id, creator_id, acceptor_id, title, description, stake_amount, category, deadline, status, accepted_at) VALUES
  ('660e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440003', 'Premier League Top Scorer', 'Erling Haaland will be the Premier League top scorer this season', 3000.00, 'sports', '2026-05-31 23:59:59+00', 'accepted', NOW() - INTERVAL '2 hours');

-- Insert escrow transactions for accepted bet
INSERT INTO transactions (user_id, bet_id, transaction_type, amount, status, completed_at) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', '660e8400-e29b-41d4-a716-446655440004', 'escrow', 3000.00, 'completed', NOW() - INTERVAL '1 hour'),
  ('550e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440004', 'escrow', 3000.00, 'completed', NOW() - INTERVAL '1 hour');

-- Update wallet balances after escrow
UPDATE users SET wallet_balance = wallet_balance - 3000.00 WHERE id = '550e8400-e29b-41d4-a716-446655440001';
UPDATE users SET wallet_balance = wallet_balance - 3000.00 WHERE id = '550e8400-e29b-41d4-a716-446655440003';

-- Update bet status to active after both parties escrowed funds
UPDATE bets SET status = 'active' WHERE id = '660e8400-e29b-41d4-a716-446655440004';

-- Assign umpire to the active bet
INSERT INTO bet_umpires (bet_id, umpire_id, proposed_by, status, accepted_at) VALUES
  ('660e8400-e29b-41d4-a716-446655440004', '550e8400-e29b-41d4-a716-446655440002', 'creator', 'accepted', NOW() - INTERVAL '30 minutes');

-- Add some expired bets for testing
INSERT INTO bets (id, creator_id, title, description, stake_amount, category, deadline, status, expires_at) VALUES
  ('660e8400-e29b-41d4-a716-446655440005', '550e8400-e29b-41d4-a716-446655440005', 'Test Expired Bet', 'This bet should be expired for testing purposes', 1000.00, 'other', '2026-05-01 12:00:00+00', 'expired', '2026-05-01 12:00:00+00');

-- Create a resolved bet example
INSERT INTO bets (id, creator_id, acceptor_id, title, description, stake_amount, category, deadline, status, winner_id, resolution_method, platform_fee, umpire_fee, accepted_at, resolved_at) VALUES
  ('660e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440003', '550e8400-e29b-41d4-a716-446655440005', 'Resolved Test Bet', 'This is a resolved bet for testing purposes', 2000.00, 'sports', '2026-05-01 15:00:00+00', 'resolved', '550e8400-e29b-41d4-a716-446655440003', 'umpire', 100.00, 20.00, NOW() - INTERVAL '3 days', NOW() - INTERVAL '1 day');

-- Insert the umpire decision for resolved bet
INSERT INTO bet_umpires (bet_id, umpire_id, proposed_by, status, decision, decision_confidence, accepted_at, submitted_at) VALUES
  ('660e8400-e29b-41d4-a716-446655440006', '550e8400-e29b-41d4-a716-446655440004', 'creator', 'decided', 'After reviewing all evidence and arguments, the creator has provided sufficient proof to support their position. The outcome clearly favors the creator based on the agreed criteria.', 9, NOW() - INTERVAL '2 days', NOW() - INTERVAL '1 day');

-- Insert fund release transactions for resolved bet
INSERT INTO transactions (user_id, bet_id, transaction_type, amount, status, completed_at) VALUES
  ('550e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440006', 'release', 3880.00, 'completed', NOW() - INTERVAL '1 day'), -- Winner gets 2000 + 2000 - 100 - 20 = 3880
  ('550e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440006', 'fee', 20.00, 'completed', NOW() - INTERVAL '1 day'); -- Umpire fee

-- Update reputation events for resolved bet
INSERT INTO reputation_events (user_id, bet_id, event_type, reputation_change, description) VALUES
  ('550e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440006', 'bet_won', 8.00, 'Won resolved bet with umpire decision'),
  ('550e8400-e29b-41d4-a716-446655440005', '660e8400-e29b-41d4-a716-446655440006', 'bet_lost', -3.00, 'Lost resolved bet with umpire decision'),
  ('550e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440006', 'umpire_decision', 12.00, 'Successful umpire decision with high confidence');

-- Final reputation score updates (will be calculated by the function)
UPDATE users SET reputation_score = calculate_reputation_score(id) WHERE id IN (
  '550e8400-e29b-41d4-a716-446655440001',
  '550e8400-e29b-41d4-a716-446655440002',
  '550e8400-e29b-41d4-a716-446655440003',
  '550e8400-e29b-41d4-a716-446655440004',
  '550e8400-e29b-41d4-a716-446655440005'
);

-- Add some additional notifications for testing
INSERT INTO notifications (user_id, bet_id, notification_type, title, message) VALUES
  ('550e8400-e29b-41d4-a716-446655440003', '660e8400-e29b-41d4-a716-446655440006', 'funds_received', 'Bet Won!', 'Congratulations! You won your bet and received ₦3,880 in winnings.'),
  ('550e8400-e29b-41d4-a716-446655440005', '660e8400-e29b-41d4-a716-446655440006', 'bet_proposal', 'Bet Resolved', 'Your bet has been resolved by the umpire. Unfortunately, you did not win this time.'),
  ('550e8400-e29b-41d4-a716-446655440004', '660e8400-e29b-41d4-a716-446655440006', 'funds_received', 'Umpire Fee Received', 'You received ₦20 as umpire fee for resolving a bet.');

-- Create indexes on commonly queried columns (already in migration, but ensuring they exist)
-- These are already created in the migration file, so this is just for reference

-- Set up some test data for different time zones and edge cases
INSERT INTO bets (id, creator_id, title, description, stake_amount, category, deadline, status, expires_at) VALUES
  ('660e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440001', 'Future Entertainment Bet', 'The next Marvel movie will gross over $1 billion worldwide', 5000.00, 'entertainment', '2027-01-01 00:00:00+00', 'proposed', '2026-05-20 12:00:00+00'),
  ('660e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440003', 'Minimum Stake Test', 'Testing minimum stake amount functionality', 500.00, 'other', '2026-06-01 12:00:00+00', 'proposed', '2026-05-15 12:00:00+00'),
  ('660e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 'Maximum Stake Test', 'Testing maximum stake amount functionality', 100000.00, 'crypto', '2026-07-01 12:00:00+00', 'proposed', '2026-05-18 12:00:00+00');

-- Add evidence for the new bets
INSERT INTO bet_evidence (bet_id, submitted_by, evidence_type, content) VALUES
  ('660e8400-e29b-41d4-a716-446655440007', '550e8400-e29b-41d4-a716-446655440001', 'argument', 'Marvel movies have consistently performed well at the box office, and the upcoming movie features popular characters that will drive significant audience interest.'),
  ('660e8400-e29b-41d4-a716-446655440008', '550e8400-e29b-41d4-a716-446655440003', 'argument', 'This is a test bet to verify that the minimum stake amount of 500 NGN is properly enforced by the system.'),
  ('660e8400-e29b-41d4-a716-446655440009', '550e8400-e29b-41d4-a716-446655440005', 'argument', 'This is a test bet to verify that the maximum stake amount of 100,000 NGN is properly enforced by the system.');

-- Final check: Ensure all users have proper reputation scores
UPDATE users SET reputation_score = GREATEST(0.00, LEAST(200.00, reputation_score)) WHERE reputation_score IS NOT NULL;