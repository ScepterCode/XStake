-- Add RLS Policies for Notifications Table
-- This migration adds Row Level Security policies to allow users to access their own notifications

-- Enable RLS on notifications table (if not already enabled)
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own notifications" ON notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON notifications;
DROP POLICY IF EXISTS "System can insert notifications" ON notifications;

-- Policy: Users can view their own notifications
CREATE POLICY "Users can view their own notifications"
ON notifications
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Policy: Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their own notifications"
ON notifications
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Policy: Service role can insert notifications (for system-generated notifications)
CREATE POLICY "System can insert notifications"
ON notifications
FOR INSERT
TO service_role
WITH CHECK (true);

-- Grant necessary permissions
GRANT SELECT, UPDATE ON notifications TO authenticated;
GRANT ALL ON notifications TO service_role;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id_created_at 
ON notifications(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_read_at 
ON notifications(user_id, read_at) 
WHERE read_at IS NULL;

COMMENT ON POLICY "Users can view their own notifications" ON notifications IS 
'Allows authenticated users to view only their own notifications';

COMMENT ON POLICY "Users can update their own notifications" ON notifications IS 
'Allows authenticated users to update (mark as read) only their own notifications';

COMMENT ON POLICY "System can insert notifications" ON notifications IS 
'Allows service role to insert notifications for any user';
