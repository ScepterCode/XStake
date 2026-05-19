# Quick Fix Guide - Get XStake Running

## TL;DR - 4 Commands to Fix Everything

```bash
# 1. Install Supabase CLI
npm install -g supabase

# 2. Link your project
cd xstake-platform
supabase link --project-ref bojlmeiecjvbkunaubwp

# 3. Apply database migration (choose one)
supabase db push
# OR manually run SQL from: supabase/migrations/20260515000000_fix_public_access.sql

# 4. Deploy edge functions
supabase functions deploy
```

That's it! Your app should now work.

---

## What Was Wrong?

### ✅ Fixed: Password Validation Error
- **Issue**: Login form threw "Passwords do not match" error
- **Fix**: Updated validation logic in `src/app/login/page.tsx`
- **Status**: Already fixed, no action needed

### ⏳ Pending: Database Permissions
- **Issue**: "permission denied for table users"
- **Fix**: Apply migration (Step 3 above)
- **Why**: RLS policies too restrictive

### ⏳ Pending: API Endpoints
- **Issue**: "Failed to fetch" errors on Browse Bets and Profile pages
- **Fix**: Deploy edge functions (Step 4 above)
- **Why**: Functions not deployed to Supabase

---

## Alternative: Manual Setup (If CLI Doesn't Work)

### For Database Migration:
1. Go to: https://supabase.com/dashboard/project/bojlmeiecjvbkunaubwp/sql
2. Open file: `supabase/migrations/20260515000000_fix_public_access.sql`
3. Copy all SQL code
4. Paste into SQL Editor
5. Click "Run"

### For Edge Functions:
Unfortunately, edge functions require the Supabase CLI. If CLI installation fails:
1. Try alternative installers: Scoop (`scoop install supabase`) or Chocolatey (`choco install supabase`)
2. Or contact Supabase support for manual deployment options

---

## Test After Setup

```bash
# Restart dev server
npm run dev

# Visit these URLs:
# ✅ http://localhost:3000/login - Should work (already fixed)
# ✅ http://localhost:3000/bets - Should work after setup
# ✅ http://localhost:3000/profile - Should work after setup
```

---

## Need Help?

See `SETUP_SUPABASE_BACKEND.md` for detailed instructions and troubleshooting.

