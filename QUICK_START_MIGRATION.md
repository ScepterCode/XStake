# Quick Start: Apply Database Migration

## 🚀 Quick Steps

### 1. Apply Migration (Choose One Method)

#### Method A: Supabase Dashboard (Easiest)
```
1. Open: https://supabase.com/dashboard/project/bojlmeiecjvbkunaubwp/editor
2. Click: SQL Editor → New Query
3. Copy: supabase/migrations/20260525000000_add_username_and_invitations.sql
4. Paste and click "Run"
```

#### Method B: Check Status First
```bash
npm run migration:check
```

### 2. Verify Migration
```bash
npm run migration:verify
```

### 3. Expected Result
```
✅ PASSED: All username columns exist
✅ PASSED: bet_invitations table exists
✅ PASSED: Username uniqueness constraint working
✅ PASSED: Username format constraint working
✅ PASSED: Triggers working correctly

🎉 ALL TESTS PASSED!
```

## 📋 What This Migration Does

- ✅ Adds username fields to users table
- ✅ Creates bet_invitations table
- ✅ Adds new notification types
- ✅ Creates performance indexes
- ✅ Adds RLS policies
- ✅ Adds validation constraints

## 🔍 Troubleshooting

### "Already exists" errors?
→ Migration partially applied. Safe to ignore.

### "Permission denied"?
→ Use service role key in .env.local

### Tests failing?
→ Re-run migration or check Supabase logs

## 📚 Full Documentation

- **Complete Guide**: MIGRATION_GUIDE.md
- **Task Summary**: TASK_1_DATABASE_SCHEMA_COMPLETE.md
- **Migration File**: supabase/migrations/20260525000000_add_username_and_invitations.sql

## ⏭️ Next Steps

After successful migration:
1. ✅ Mark Task 1 as complete
2. ⏭️ Proceed to Task 2: Username Management API
3. 📝 Commit migration file to git

---

**Need Help?** See MIGRATION_GUIDE.md for detailed instructions.
