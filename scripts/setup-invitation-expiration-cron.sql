-- Setup Script: Configure Invitation Expiration Cron Job
-- Description: Manual setup script for configuring the invitation expiration cron job
-- Usage: Run this in Supabase SQL Editor after deploying the edge function
-- Task: 5.8 - Configure cron job to run every hour

-- ============================================================================
-- STEP 1: Enable Required Extensions
-- ============================================================================

-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable pg_net extension (for HTTP requests)
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT USAGE ON SCHEMA net TO postgres;

-- ============================================================================
-- STEP 2: Configure Database Settings
-- ============================================================================

-- IMPORTANT: Replace these values with your actual Supabase project details
-- 
-- Get your project URL from: https://app.supabase.com/project/YOUR_PROJECT/settings/api
-- Get your service role key from: https://app.supabase.com/project/YOUR_PROJECT/settings/api
-- 
-- Example:
-- - Supabase URL: https://abcdefghijklmnop.supabase.co
-- - Service Role Key: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

-- Set Supabase URL (replace with your actual URL)
ALTER DATABASE postgres SET app.settings.supabase_url TO 'https://YOUR_PROJECT_REF.supabase.co';

-- Set Service Role Key (replace with your actual key)
ALTER DATABASE postgres SET app.settings.service_role_key TO 'your-service-role-key-here';

-- Reload configuration
SELECT pg_reload_conf();

-- ============================================================================
-- STEP 3: Create Cron Job
-- ============================================================================

-- Remove existing job if it exists
SELECT cron.unschedule('process-invitation-expiration')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'process-invitation-expiration'
);

-- Create cron job to run every hour at minute 0
SELECT cron.schedule(
  'process-invitation-expiration',  -- Job name
  '0 * * * *',                       -- Cron expression (every hour at minute 0)
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/process-invitation-expiration',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
      ),
      body := '{}'::jsonb
    ) as request_id;
  $$
);

-- ============================================================================
-- STEP 4: Verify Setup
-- ============================================================================

-- View all cron jobs
SELECT 
  jobid,
  jobname,
  schedule,
  active,
  database
FROM cron.job
WHERE jobname = 'process-invitation-expiration';

-- Expected output:
-- jobid | jobname                          | schedule   | active | database
-- ------|----------------------------------|------------|--------|----------
-- 1     | process-invitation-expiration    | 0 * * * *  | t      | postgres

-- ============================================================================
-- STEP 5: Test the Cron Job (Optional)
-- ============================================================================

-- Manually trigger the job to test it works
-- This will execute the job immediately without waiting for the scheduled time
SELECT cron.schedule(
  'test-invitation-expiration',  -- Temporary test job
  '* * * * *',                    -- Run every minute
  $$
  SELECT
    net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/process-invitation-expiration',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
      ),
      body := '{}'::jsonb
    ) as request_id;
  $$
);

-- Wait 1-2 minutes, then check execution history
SELECT 
  runid,
  jobid,
  status,
  return_message,
  start_time,
  end_time
FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'test-invitation-expiration')
ORDER BY start_time DESC
LIMIT 5;

-- If test is successful, remove the test job
SELECT cron.unschedule('test-invitation-expiration');

-- ============================================================================
-- STEP 6: Monitor Cron Job Execution
-- ============================================================================

-- View recent execution history
SELECT 
  runid,
  jobid,
  status,
  return_message,
  start_time,
  end_time,
  (end_time - start_time) as duration
FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-invitation-expiration')
ORDER BY start_time DESC
LIMIT 10;

-- View failed executions only
SELECT 
  runid,
  jobid,
  status,
  return_message,
  start_time
FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-invitation-expiration')
  AND status = 'failed'
ORDER BY start_time DESC
LIMIT 10;

-- ============================================================================
-- TROUBLESHOOTING
-- ============================================================================

-- If the cron job is not running:
-- 
-- 1. Check if pg_cron extension is enabled:
--    SELECT * FROM pg_extension WHERE extname = 'pg_cron';
-- 
-- 2. Check if pg_net extension is enabled:
--    SELECT * FROM pg_extension WHERE extname = 'pg_net';
-- 
-- 3. Verify database settings are configured:
--    SELECT name, setting FROM pg_settings 
--    WHERE name LIKE 'app.settings.%';
-- 
-- 4. Check cron job exists and is active:
--    SELECT * FROM cron.job WHERE jobname = 'process-invitation-expiration';
-- 
-- 5. Check for errors in execution history:
--    SELECT * FROM cron.job_run_details 
--    WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-invitation-expiration')
--    ORDER BY start_time DESC LIMIT 5;
-- 
-- 6. Manually test the edge function:
--    curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/process-invitation-expiration \
--      -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
--      -H "Content-Type: application/json"

-- ============================================================================
-- CLEANUP (if needed)
-- ============================================================================

-- To remove the cron job:
-- SELECT cron.unschedule('process-invitation-expiration');

-- To remove database settings:
-- ALTER DATABASE postgres RESET app.settings.supabase_url;
-- ALTER DATABASE postgres RESET app.settings.service_role_key;

