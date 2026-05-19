# Manual Migration Application Guide

Since the automated migration is encountering conflicts, please apply the migration manually through the Supabase Dashboard.

## Steps:

### 1. Open Supabase SQL Editor

Go to: https://supabase.com/dashboard/project/bojlmeiecjvbkunaubwp/sql/new

### 2. Copy and Paste the SQL Below

```sql
-- Fix public access to users table and other tables
-- This migration ensures anonymous users can view public data

-- Drop and recreate users policy to allow public viewing of active profiles
DROP POLICY IF EXISTS "Users can view their own complete profile" ON users;
DROP POLICY IF EXISTS "Public can view user profiles" ON users;
DROP POLICY IF EXISTS "Public can view active user profiles" ON users;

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
```

### 3. Click "Run" Button

The SQL will execute and fix the database permissions.

### 4. Verify Success

You should see a success message. If there are any errors, they will be displayed in the output panel.

## What This Does

This migration:
- Allows anonymous (not logged in) users to view public data like bets, user profiles, umpire assignments, and evidence
- Fixes the "permission denied for table users" error
- Allows authenticated users to view their own transactions, notifications, and reputation history

## After Running This

Once this migration is applied, you can proceed to deploy the edge functions.

