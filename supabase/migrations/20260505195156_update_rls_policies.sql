-- Update RLS policies to allow anonymous access to public data

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Anyone can view active bets" ON bets;
DROP POLICY IF EXISTS "Anyone can view umpire assignments" ON bet_umpires;
DROP POLICY IF EXISTS "Anyone can view bet evidence" ON bet_evidence;

-- Create more permissive policies for public data access
CREATE POLICY "Public can view all bets" ON bets
    FOR SELECT USING (true);

CREATE POLICY "Public can view umpire assignments" ON bet_umpires
    FOR SELECT USING (true);

CREATE POLICY "Public can view bet evidence" ON bet_evidence
    FOR SELECT USING (true);

-- Update users policy to allow viewing public profile information
DROP POLICY IF EXISTS "Public profiles are viewable" ON users;
CREATE POLICY "Public can view user profiles" ON users
    FOR SELECT USING (true);