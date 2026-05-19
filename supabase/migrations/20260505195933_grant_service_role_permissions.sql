-- Grant necessary permissions to service_role for all tables

-- Grant permissions on all tables to service_role
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Grant permissions on specific tables
GRANT SELECT, INSERT, UPDATE, DELETE ON users TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON bets TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON bet_umpires TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON transactions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON reputation_events TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON bet_evidence TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO service_role;

-- Grant usage on sequences
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Grant execute on functions
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Ensure anon role has proper permissions for public access
GRANT SELECT ON bets TO anon;
GRANT SELECT ON bet_umpires TO anon;
GRANT SELECT ON bet_evidence TO anon;
GRANT SELECT ON users TO anon;

-- Grant usage on schema
GRANT USAGE ON SCHEMA public TO service_role;
GRANT USAGE ON SCHEMA public TO anon;