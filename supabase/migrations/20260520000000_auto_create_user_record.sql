-- Auto-create user record when auth.users is created
-- This ensures every authenticated user has a corresponding record in public.users
-- Schema uses Twitter OAuth: twitter_id, twitter_handle, display_name, phone_number

-- Create function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (
    id,
    twitter_id,
    twitter_handle,
    display_name,
    phone_number,
    phone_verified,
    wallet_balance,
    is_umpire,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'provider_id', NEW.raw_user_meta_data->>'sub', NEW.id::text),
    COALESCE(NEW.raw_user_meta_data->>'user_name', NEW.raw_user_meta_data->>'preferred_username', 'user_' || substring(NEW.id::text, 1, 8)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'user_name'),
    NEW.phone,
    CASE WHEN NEW.phone IS NOT NULL THEN NEW.phone_confirmed_at IS NOT NULL ELSE FALSE END,
    0, -- Initial wallet balance
    FALSE, -- Not an umpire by default
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING; -- Prevent duplicate inserts
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill existing auth users who don't have records in public.users
INSERT INTO public.users (
  id,
  twitter_id,
  twitter_handle,
  display_name,
  phone_number,
  phone_verified,
  wallet_balance,
  is_umpire,
  created_at,
  updated_at
)
SELECT
  au.id,
  COALESCE(au.raw_user_meta_data->>'provider_id', au.raw_user_meta_data->>'sub', au.id::text),
  COALESCE(au.raw_user_meta_data->>'user_name', au.raw_user_meta_data->>'preferred_username', 'user_' || substring(au.id::text, 1, 8)),
  COALESCE(au.raw_user_meta_data->>'full_name', au.raw_user_meta_data->>'name', au.raw_user_meta_data->>'user_name'),
  au.phone,
  CASE WHEN au.phone IS NOT NULL THEN au.phone_confirmed_at IS NOT NULL ELSE FALSE END,
  0,
  FALSE,
  au.created_at,
  NOW()
FROM auth.users au
LEFT JOIN public.users pu ON au.id = pu.id
WHERE pu.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
