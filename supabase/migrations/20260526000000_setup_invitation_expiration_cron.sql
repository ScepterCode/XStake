-- Migration: Setup Invitation Expiration Cron Job
-- Description: Configures pg_cron to run invitation expiration job every hour
-- Date: 2026-05-26
-- Task: 5.8 - Configure cron job to run every hour

-- ============================================================================
-- PART 1: Enable pg_cron Extension
-- ============================================================================

-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Grant usage on cron schema to postgres role
GRANT USAGE ON SCHEMA cron TO postgres;

-- ============================================================================
-- PART 2: Create Cron Job for Invitation Expiration
-- ============================================================================

-- Remove existing job if it exists (for idempotency)
SELECT cron.unschedule('process-invitation-expiration')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'process-invitation-expiration'
);

-- Create cron job to run every hour at minute 0
-- This will call the edge function via HTTP POST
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
-- PART 3: Configure Database Settings
-- ============================================================================

-- Note: These settings need to be configured manually or via environment variables
-- They cannot be set in migrations for security reasons
-- 
-- Run these commands manually in your Supabase SQL Editor:
-- 
-- ALTER DATABASE postgres SET app.settings.supabase_url TO 'https://YOUR_PROJECT_REF.supabase.co';
-- ALTER DATABASE postgres SET app.settings.service_role_key TO 'your-service-role-key';

-- ============================================================================
-- PART 4: Verification Queries
-- ============================================================================

-- View all cron jobs
-- SELECT * FROM cron.job;

-- View cron job execution history
-- SELECT * FROM cron.job_run_details 
-- WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-invitation-expiration')
-- ORDER BY start_time DESC
-- LIMIT 10;

-- ============================================================================
-- PART 5: Comments and Documentation
-- ============================================================================

COMMENT ON EXTENSION pg_cron IS 'Job scheduler for PostgreSQL - used for invitation expiration';

-- ============================================================================
-- Down Migration (Rollback)
-- ============================================================================

-- To rollback this migration, run:
-- 
-- SELECT cron.unschedule('process-invitation-expiration');
-- DROP EXTENSION IF EXISTS pg_cron CASCADE;

-- ============================================================================
-- Migration Complete
-- ============================================================================

