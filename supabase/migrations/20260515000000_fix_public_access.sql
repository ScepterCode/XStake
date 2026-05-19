-- Fix public access to users table and other tables
-- This migration ensures anonymous users can view public data

-- Drop and recreate users policy to allow public viewing of active profiles
DROP POLICY IF EXISTS "Users can view their own complete profile" ON users;
DROP POLICY IF EXISTS "Public can view user profiles" ON users;

CREATE POLICY "Public can view active user profiles" ON users
    FOR SELECT 
    USING (true);

-- Ensure bets are publicly viewable
DROP POLICY IF EXISTS "Public can view all bets" ON bets;
CREATE POLICY "Public can view all bets" ON bets
    FOR SELECT 
    USING (true);

-- Ensure bet_umpires are publicly viewable
DROP POLICY IF EXISTS "Public can view umpire assignments" ON bet_umpires;
CREATE POLICY "Public can view umpire assignments" ON bet_umpires
    FOR SELECT 
    USING (true);

-- Ensure bet_evidence is publicly viewable
DROP POLICY IF EXISTS "Public can view bet evidence" ON bet_evidence;
DROP POLICY IF EXISTS "Umpires can view evidence for their assigned bets" ON bet_evidence;

CREATE POLICY "Public can view bet evidence" ON bet_evidence
    FOR SELECT 
    USING (true);

-- Ensure transactions are viewable by owners
DROP POLICY IF EXISTS "Users can view their own transactions" ON transactions;
CREATE POLICY "Users can view their own transactions" ON transactions
    FOR SELECT 
    USING (auth.uid()::text = user_id::text);

-- Ensure notifications are viewable by owners
DROP POLICY IF EXISTS "Users can view their own notifications" ON notifications;
CREATE POLICY "Users can view their own notifications" ON notifications
    FOR SELECT 
    USING (auth.uid()::text = user_id::text);

-- Ensure reputation_events are viewable by owners
DROP POLICY IF EXISTS "Users can view their own reputation history" ON reputation_events;
CREATE POLICY "Users can view their own reputation history" ON reputation_events
    FOR SELECT 
    USING (auth.uid()::text = user_id::text);

-- Grant SELECT permissions to authenticated and anon roles
GRANT SELECT ON users TO authenticated, anon;
GRANT SELECT ON bets TO authenticated, anon;
GRANT SELECT ON bet_umpires TO authenticated, anon;
GRANT SELECT ON bet_evidence TO authenticated, anon;
GRANT SELECT ON transactions TO authenticated;
GRANT SELECT ON notifications TO authenticated;
GRANT SELECT ON reputation_events TO authenticated;
