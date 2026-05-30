# Invitation Expiration System - Quick Start Guide

## Overview

The invitation expiration system automatically expires bet invitations after 7 days. This guide provides quick setup and usage instructions.

## Quick Setup (5 minutes)

### 1. Deploy Edge Function

```bash
cd xstake-platform
supabase functions deploy process-invitation-expiration
```

### 2. Enable Extensions

Run in Supabase SQL Editor:

```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;
```

### 3. Configure Cron Job

Run in Supabase SQL Editor (replace placeholders):

```sql
-- Set your project URL and service role key
ALTER DATABASE postgres SET app.settings.supabase_url TO 'https://YOUR_PROJECT.supabase.co';
ALTER DATABASE postgres SET app.settings.service_role_key TO 'your-service-role-key';

-- Create cron job
SELECT cron.schedule(
  'process-invitation-expiration',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/process-invitation-expiration',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
    ),
    body := '{}'::jsonb
  ) as request_id;
  $$
);
```

### 4. Verify Setup

```sql
SELECT * FROM cron.job WHERE jobname = 'process-invitation-expiration';
```

Expected output: One row with `active = true`

## Testing

### Manual Test

```bash
curl -X POST https://YOUR_PROJECT.supabase.co/functions/v1/process-invitation-expiration \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json"
```

### Test with Short Expiration

Use the test script:

```bash
# Run in Supabase SQL Editor
-- See: scripts/test-invitation-expiration.sql
```

## Monitoring

### View Execution History

```sql
SELECT 
  runid,
  status,
  return_message,
  start_time,
  end_time
FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-invitation-expiration')
ORDER BY start_time DESC
LIMIT 10;
```

### View Function Logs

```bash
supabase functions logs process-invitation-expiration --follow
```

## How It Works

1. **Every Hour**: Cron job triggers at minute 0
2. **Query**: Finds invitations where `expires_at < NOW()` AND `status = 'pending'`
3. **Process**: For each expired invitation:
   - Update invitation status to 'expired'
   - Cancel associated bet
   - Send notifications to creator and invited user
4. **Report**: Returns processing statistics

## Response Format

```json
{
  "success": true,
  "data": {
    "expired_count": 5,
    "bets_cancelled": 5,
    "notifications_sent": 10,
    "errors": [],
    "processing_time_ms": 1234
  }
}
```

## Troubleshooting

### Cron Job Not Running

```sql
-- Check if job exists
SELECT * FROM cron.job WHERE jobname = 'process-invitation-expiration';

-- Check recent executions
SELECT * FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-invitation-expiration')
ORDER BY start_time DESC LIMIT 5;
```

### Function Errors

```bash
# View detailed logs
supabase functions logs process-invitation-expiration --tail 50
```

### Manual Trigger

```bash
# Test the function directly
curl -X POST http://localhost:54321/functions/v1/process-invitation-expiration \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

## Performance

- **Target**: < 5 seconds for 1000 invitations
- **Batch Size**: 50 invitations per batch
- **Typical**: 2-3 seconds for 1000 invitations

## Security

- Requires service role authentication
- Optional CRON_SECRET for additional security
- RLS policies enforce data access

## Files Reference

- **Edge Function**: `supabase/functions/process-invitation-expiration/index.ts`
- **Setup Script**: `scripts/setup-invitation-expiration-cron.sql`
- **Test Script**: `scripts/test-invitation-expiration.sql`
- **Unit Tests**: `tests/unit/invitation-expiration.test.ts`
- **Full Docs**: `supabase/functions/process-invitation-expiration/README.md`

## Support

For detailed documentation, see:
- `TASK_5_INVITATION_EXPIRATION_COMPLETE.md`
- `supabase/functions/process-invitation-expiration/README.md`

For issues:
1. Check function logs
2. Verify cron job configuration
3. Test manually to isolate issues
4. Review error messages in response

