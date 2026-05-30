# Process Invitation Expiration Edge Function

## Overview

This edge function is a scheduled job that automatically expires bet invitations after 7 days. It runs every hour to check for expired invitations, update their status, cancel associated bets, and send notifications to affected users.

## Functionality

The function performs the following operations:

1. **Query Expired Invitations** (Subtask 5.2)
   - Finds all invitations where `expires_at < NOW()` AND `status = 'pending'`
   - Orders by expiration date for consistent processing

2. **Update Invitation Status** (Subtask 5.3)
   - Changes invitation status from 'pending' to 'expired'
   - Sets `responded_at` timestamp

3. **Cancel Associated Bets** (Subtask 5.4)
   - Updates bet status to 'cancelled' if still in 'pending' state
   - Sets `cancelled_at` timestamp and cancellation reason

4. **Send Notifications** (Subtask 5.5)
   - Notifies bet creator (inviter) that invitation expired
   - Notifies invited user that invitation expired

5. **Error Handling** (Subtask 5.6)
   - Continues processing even if individual invitations fail
   - Logs all errors for monitoring
   - Returns detailed error report

6. **Logging** (Subtask 5.7)
   - Logs processing start and completion
   - Logs each invitation processed
   - Logs errors and warnings

## Configuration

### Cron Job Setup (Subtask 5.8)

#### Option 1: Supabase Platform (Recommended for Production)

1. **Using Supabase Dashboard:**
   - Go to your Supabase project dashboard
   - Navigate to Database → Extensions
   - Enable the `pg_cron` extension
   - Go to SQL Editor and run:

   ```sql
   -- Create cron job to run every hour
   SELECT cron.schedule(
     'process-invitation-expiration',  -- Job name
     '0 * * * *',                       -- Cron expression (every hour at minute 0)
     $$
     SELECT
       net.http_post(
         url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/process-invitation-expiration',
         headers := jsonb_build_object(
           'Content-Type', 'application/json',
           'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
         ),
         body := '{}'::jsonb
       ) as request_id;
     $$
   );
   ```

2. **Set the service role key as a database setting:**
   ```sql
   ALTER DATABASE postgres SET app.settings.service_role_key TO 'your-service-role-key';
   ```

3. **Verify the cron job:**
   ```sql
   SELECT * FROM cron.job;
   ```

#### Option 2: External Cron Service (Alternative)

Use an external service like:
- **GitHub Actions** (free for public repos)
- **Vercel Cron** (if using Vercel)
- **AWS EventBridge**
- **Google Cloud Scheduler**

Example GitHub Actions workflow (`.github/workflows/invitation-expiration.yml`):

```yaml
name: Process Invitation Expiration

on:
  schedule:
    # Run every hour at minute 0
    - cron: '0 * * * *'
  workflow_dispatch: # Allow manual trigger

jobs:
  process-expiration:
    runs-on: ubuntu-latest
    steps:
      - name: Call expiration function
        run: |
          curl -X POST \
            https://YOUR_PROJECT_REF.supabase.co/functions/v1/process-invitation-expiration \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_ROLE_KEY }}" \
            -H "Content-Type: application/json"
```

#### Option 3: Local Development

For local testing, you can manually trigger the function:

```bash
# Using curl
curl -X POST http://localhost:54321/functions/v1/process-invitation-expiration \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json"

# Using Supabase CLI
supabase functions invoke process-invitation-expiration \
  --method POST \
  --headers '{"Authorization":"Bearer YOUR_SERVICE_ROLE_KEY"}'
```

### Environment Variables

The function requires the following environment variables:

- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Service role key (for admin operations)
- `CRON_SECRET` (optional): Additional secret for cron job authentication

Set these in your Supabase project:

```bash
supabase secrets set CRON_SECRET=your-random-secret-string
```

## Authentication

The function requires service role authentication to perform admin operations. It accepts either:

1. **Service Role Key**: Standard Supabase service role key in Authorization header
2. **Cron Secret**: Custom secret for cron job authentication

Example request:

```bash
curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/process-invitation-expiration \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json"
```

## Response Format

### Success Response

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

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "Failed to query expired invitations: ...",
    "details": {
      "result": {
        "expired_count": 3,
        "bets_cancelled": 2,
        "notifications_sent": 5,
        "errors": [
          {
            "invitation_id": "uuid-here",
            "error": "Failed to cancel bet: ..."
          }
        ],
        "processing_time_ms": 567
      }
    }
  }
}
```

## Performance

The function is optimized for performance:

- **Batch Processing**: Processes invitations in batches of 50
- **Indexed Queries**: Uses database indexes for fast lookups
- **Target Performance**: < 5 seconds for 1000 invitations
- **Concurrent Processing**: Processes batches sequentially to avoid database contention

### Performance Monitoring

Monitor function performance in Supabase logs:

```bash
supabase functions logs process-invitation-expiration --follow
```

Key metrics to monitor:
- `processing_time_ms`: Total execution time
- `expired_count`: Number of invitations processed
- `errors`: Any failures during processing

## Error Handling

The function implements robust error handling:

1. **Individual Invitation Failures**: If one invitation fails, others continue processing
2. **Error Logging**: All errors are logged with invitation ID and error message
3. **Partial Success**: Function returns success even if some invitations fail
4. **Error Report**: Detailed error list included in response

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `UNAUTHORIZED` | Missing or invalid auth | Check service role key |
| `Failed to query expired invitations` | Database error | Check database connection and RLS policies |
| `Failed to update invitation` | Database constraint violation | Check invitation status and constraints |
| `Failed to cancel bet` | Bet already in different status | Normal - bet may have been accepted/cancelled |
| `Failed to send notification` | Notification insert error | Check notifications table and RLS policies |

## Testing

### Manual Testing (Subtask 5.9)

To test the expiration logic with short expiration times:

1. **Create test invitation with short expiration:**

```sql
-- Insert test invitation that expires in 1 minute
INSERT INTO bet_invitations (
  bet_id,
  invited_user_id,
  inviter_id,
  status,
  expires_at
) VALUES (
  'test-bet-id',
  'test-invited-user-id',
  'test-inviter-id',
  'pending',
  NOW() + INTERVAL '1 minute'
);
```

2. **Wait for expiration (1 minute)**

3. **Manually trigger the function:**

```bash
curl -X POST http://localhost:54321/functions/v1/process-invitation-expiration \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
```

4. **Verify results:**

```sql
-- Check invitation status
SELECT * FROM bet_invitations WHERE id = 'test-invitation-id';

-- Check bet status
SELECT * FROM bets WHERE id = 'test-bet-id';

-- Check notifications
SELECT * FROM notifications 
WHERE notification_type = 'invitation_expired'
ORDER BY created_at DESC
LIMIT 10;
```

### Automated Testing

Unit tests are located in `tests/unit/invitation-expiration.test.ts`.

Run tests:

```bash
npm test tests/unit/invitation-expiration.test.ts
```

## Monitoring

### Logs

View function logs in real-time:

```bash
supabase functions logs process-invitation-expiration --follow
```

### Metrics to Monitor

1. **Execution Frequency**: Should run every hour
2. **Processing Time**: Should be < 5 seconds for normal load
3. **Error Rate**: Should be < 1% of processed invitations
4. **Expired Count**: Track daily/weekly trends

### Alerts

Set up alerts for:
- Function execution failures
- High error rates (> 5%)
- Long processing times (> 10 seconds)
- No executions for > 2 hours (indicates cron job failure)

## Deployment

Deploy the function to Supabase:

```bash
# Deploy single function
supabase functions deploy process-invitation-expiration

# Deploy with secrets
supabase secrets set CRON_SECRET=your-secret
supabase functions deploy process-invitation-expiration
```

## Troubleshooting

### Function Not Running

1. **Check cron job status:**
   ```sql
   SELECT * FROM cron.job WHERE jobname = 'process-invitation-expiration';
   ```

2. **Check cron job history:**
   ```sql
   SELECT * FROM cron.job_run_details 
   WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'process-invitation-expiration')
   ORDER BY start_time DESC
   LIMIT 10;
   ```

3. **Manually trigger to test:**
   ```bash
   curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/process-invitation-expiration \
     -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY"
   ```

### High Error Rate

1. **Check function logs for specific errors**
2. **Verify database constraints and RLS policies**
3. **Check for database connection issues**
4. **Verify notification table is accessible**

### Slow Performance

1. **Check database indexes:**
   ```sql
   SELECT * FROM pg_indexes 
   WHERE tablename = 'bet_invitations';
   ```

2. **Analyze query performance:**
   ```sql
   EXPLAIN ANALYZE
   SELECT * FROM bet_invitations
   WHERE status = 'pending' AND expires_at < NOW();
   ```

3. **Consider increasing batch size if processing many invitations**

## Related Documentation

- [Bet Invitation System Design](../../../.kiro/specs/bet-invitation-and-user-discovery/design.md)
- [Database Schema](../../../supabase/migrations/20260525000000_add_username_and_invitations.sql)
- [Accept Invitation Function](../accept-invitation/index.ts)
- [Decline Invitation Function](../decline-invitation/index.ts)

## Support

For issues or questions:
- Check function logs: `supabase functions logs process-invitation-expiration`
- Review error messages in response
- Verify cron job configuration
- Test manually to isolate issues
