-- Test Script: Invitation Expiration Logic
-- Description: Test the invitation expiration system with short expiration times
-- Usage: Run this in Supabase SQL Editor to create test data and verify expiration
-- Task: 5.9 - Test expiration logic with short expiration times

-- ============================================================================
-- STEP 1: Setup Test Data
-- ============================================================================

-- Create test users if they don't exist
DO $$
DECLARE
  test_creator_id UUID;
  test_invited_id UUID;
  test_bet_id UUID;
  test_invitation_id UUID;
BEGIN
  -- Get or create test creator user
  SELECT id INTO test_creator_id
  FROM users
  WHERE username = 'test_creator'
  LIMIT 1;
  
  IF test_creator_id IS NULL THEN
    INSERT INTO users (
      id,
      username,
      username_lowercase,
      display_name,
      email,
      account_status,
      reputation_score
    ) VALUES (
      gen_random_uuid(),
      'test_creator',
      'test_creator',
      'Test Creator',
      'test_creator@example.com',
      'active',
      100
    ) RETURNING id INTO test_creator_id;
  END IF;
  
  -- Get or create test invited user
  SELECT id INTO test_invited_id
  FROM users
  WHERE username = 'test_invited'
  LIMIT 1;
  
  IF test_invited_id IS NULL THEN
    INSERT INTO users (
      id,
      username,
      username_lowercase,
      display_name,
      email,
      account_status,
      reputation_score
    ) VALUES (
      gen_random_uuid(),
      'test_invited',
      'test_invited',
      'Test Invited User',
      'test_invited@example.com',
      'active',
      100
    ) RETURNING id INTO test_invited_id;
  END IF;
  
  RAISE NOTICE 'Test users created/found: creator=%, invited=%', test_creator_id, test_invited_id;
END $$;

-- ============================================================================
-- STEP 2: Create Test Bet with Short Expiration
-- ============================================================================

-- Create a test bet that will expire in 2 minutes
DO $$
DECLARE
  test_creator_id UUID;
  test_invited_id UUID;
  test_bet_id UUID;
  test_invitation_id UUID;
BEGIN
  -- Get test user IDs
  SELECT id INTO test_creator_id FROM users WHERE username = 'test_creator' LIMIT 1;
  SELECT id INTO test_invited_id FROM users WHERE username = 'test_invited' LIMIT 1;
  
  -- Create test bet
  INSERT INTO bets (
    id,
    creator_id,
    title,
    description,
    stake_amount,
    category,
    deadline,
    status,
    created_at
  ) VALUES (
    gen_random_uuid(),
    test_creator_id,
    'Test Bet - Will Expire in 2 Minutes',
    'This is a test bet to verify invitation expiration logic',
    1000,
    'sports',
    NOW() + INTERVAL '1 day',
    'pending',
    NOW()
  ) RETURNING id INTO test_bet_id;
  
  -- Create test invitation with 2-minute expiration
  INSERT INTO bet_invitations (
    id,
    bet_id,
    invited_user_id,
    inviter_id,
    status,
    created_at,
    expires_at
  ) VALUES (
    gen_random_uuid(),
    test_bet_id,
    test_invited_id,
    test_creator_id,
    'pending',
    NOW(),
    NOW() + INTERVAL '2 minutes'  -- Expires in 2 minutes
  ) RETURNING id INTO test_invitation_id;
  
  RAISE NOTICE 'Test bet created: bet_id=%, invitation_id=%', test_bet_id, test_invitation_id;
  RAISE NOTICE 'Invitation will expire at: %', NOW() + INTERVAL '2 minutes';
END $$;

-- ============================================================================
-- STEP 3: Verify Test Data Created
-- ============================================================================

-- View the test invitation
SELECT 
  i.id as invitation_id,
  i.bet_id,
  i.status as invitation_status,
  i.created_at,
  i.expires_at,
  i.expires_at - NOW() as time_until_expiration,
  b.title as bet_title,
  b.status as bet_status,
  creator.username as creator_username,
  invited.username as invited_username
FROM bet_invitations i
JOIN bets b ON i.bet_id = b.id
JOIN users creator ON i.inviter_id = creator.id
JOIN users invited ON i.invited_user_id = invited.id
WHERE creator.username = 'test_creator'
  AND i.status = 'pending'
ORDER BY i.created_at DESC
LIMIT 1;

-- ============================================================================
-- STEP 4: Wait for Expiration
-- ============================================================================

-- WAIT 2-3 MINUTES BEFORE PROCEEDING TO NEXT STEP
-- You can monitor the time remaining with this query:

SELECT 
  id as invitation_id,
  expires_at,
  NOW() as current_time,
  expires_at - NOW() as time_remaining,
  CASE 
    WHEN expires_at < NOW() THEN 'EXPIRED'
    ELSE 'PENDING'
  END as expiration_status
FROM bet_invitations
WHERE inviter_id = (SELECT id FROM users WHERE username = 'test_creator')
  AND status = 'pending'
ORDER BY created_at DESC
LIMIT 1;

-- ============================================================================
-- STEP 5: Manually Trigger Expiration Function
-- ============================================================================

-- After waiting 2-3 minutes, manually trigger the expiration function
-- Option 1: Using SQL (if you have the function URL configured)
/*
SELECT
  net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/process-invitation-expiration',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
    ),
    body := '{}'::jsonb
  ) as request_id;
*/

-- Option 2: Using curl (run in terminal)
-- curl -X POST http://localhost:54321/functions/v1/process-invitation-expiration \
--   -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
--   -H "Content-Type: application/json"

-- ============================================================================
-- STEP 6: Verify Expiration Results
-- ============================================================================

-- Check invitation status (should be 'expired')
SELECT 
  i.id as invitation_id,
  i.status as invitation_status,
  i.responded_at,
  i.expires_at,
  b.id as bet_id,
  b.status as bet_status,
  b.cancelled_at,
  b.cancellation_reason
FROM bet_invitations i
JOIN bets b ON i.bet_id = b.id
WHERE i.inviter_id = (SELECT id FROM users WHERE username = 'test_creator')
ORDER BY i.created_at DESC
LIMIT 1;

-- Expected results:
-- - invitation_status should be 'expired'
-- - responded_at should be set
-- - bet_status should be 'cancelled'
-- - cancelled_at should be set
-- - cancellation_reason should be 'Invitation expired'

-- Check notifications sent (should have 2: one for creator, one for invited user)
SELECT 
  n.id as notification_id,
  n.user_id,
  u.username,
  n.notification_type,
  n.title,
  n.message,
  n.created_at,
  n.metadata
FROM notifications n
JOIN users u ON n.user_id = u.id
WHERE n.notification_type = 'invitation_expired'
  AND n.bet_id = (
    SELECT bet_id FROM bet_invitations 
    WHERE inviter_id = (SELECT id FROM users WHERE username = 'test_creator')
    ORDER BY created_at DESC 
    LIMIT 1
  )
ORDER BY n.created_at DESC;

-- Expected results:
-- - 2 notifications (one for creator, one for invited user)
-- - notification_type should be 'invitation_expired'
-- - metadata should contain invitation details

-- ============================================================================
-- STEP 7: Performance Test (Optional)
-- ============================================================================

-- Create multiple test invitations to test batch processing
DO $$
DECLARE
  test_creator_id UUID;
  test_invited_id UUID;
  i INTEGER;
BEGIN
  SELECT id INTO test_creator_id FROM users WHERE username = 'test_creator' LIMIT 1;
  SELECT id INTO test_invited_id FROM users WHERE username = 'test_invited' LIMIT 1;
  
  -- Create 100 test invitations
  FOR i IN 1..100 LOOP
    DECLARE
      test_bet_id UUID;
    BEGIN
      -- Create bet
      INSERT INTO bets (
        creator_id,
        title,
        description,
        stake_amount,
        category,
        deadline,
        status
      ) VALUES (
        test_creator_id,
        'Performance Test Bet ' || i,
        'Testing batch processing',
        1000,
        'sports',
        NOW() + INTERVAL '1 day',
        'pending'
      ) RETURNING id INTO test_bet_id;
      
      -- Create invitation with 1-minute expiration
      INSERT INTO bet_invitations (
        bet_id,
        invited_user_id,
        inviter_id,
        status,
        expires_at
      ) VALUES (
        test_bet_id,
        test_invited_id,
        test_creator_id,
        'pending',
        NOW() + INTERVAL '1 minute'
      );
    END;
  END LOOP;
  
  RAISE NOTICE 'Created 100 test invitations for performance testing';
END $$;

-- Count pending invitations
SELECT COUNT(*) as pending_invitations
FROM bet_invitations
WHERE status = 'pending'
  AND inviter_id = (SELECT id FROM users WHERE username = 'test_creator');

-- After expiration function runs, check processing time
-- The function should process 100 invitations in < 5 seconds

-- ============================================================================
-- STEP 8: Cleanup Test Data
-- ============================================================================

-- Remove all test data created during testing
DO $$
DECLARE
  test_creator_id UUID;
  test_invited_id UUID;
BEGIN
  SELECT id INTO test_creator_id FROM users WHERE username = 'test_creator' LIMIT 1;
  SELECT id INTO test_invited_id FROM users WHERE username = 'test_invited' LIMIT 1;
  
  -- Delete notifications
  DELETE FROM notifications
  WHERE user_id IN (test_creator_id, test_invited_id);
  
  -- Delete invitations (cascade will handle this, but being explicit)
  DELETE FROM bet_invitations
  WHERE inviter_id = test_creator_id OR invited_user_id = test_invited_id;
  
  -- Delete bets
  DELETE FROM bets
  WHERE creator_id = test_creator_id;
  
  -- Optionally delete test users
  -- DELETE FROM users WHERE id IN (test_creator_id, test_invited_id);
  
  RAISE NOTICE 'Test data cleaned up';
END $$;

-- ============================================================================
-- SUMMARY OF TEST RESULTS
-- ============================================================================

-- Run this query to get a summary of the test
SELECT 
  'Test Summary' as section,
  COUNT(CASE WHEN i.status = 'expired' THEN 1 END) as expired_invitations,
  COUNT(CASE WHEN b.status = 'cancelled' THEN 1 END) as cancelled_bets,
  COUNT(CASE WHEN n.notification_type = 'invitation_expired' THEN 1 END) as notifications_sent
FROM bet_invitations i
LEFT JOIN bets b ON i.bet_id = b.id
LEFT JOIN notifications n ON n.bet_id = b.id AND n.notification_type = 'invitation_expired'
WHERE i.inviter_id = (SELECT id FROM users WHERE username = 'test_creator');

-- Expected results for successful test:
-- - expired_invitations: number of test invitations created
-- - cancelled_bets: same as expired_invitations
-- - notifications_sent: 2x expired_invitations (one for creator, one for invited user)

