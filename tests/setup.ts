import { config } from 'dotenv'
import path from 'path'

// Load environment variables from .env.local for testing
config({ path: path.resolve(__dirname, '../.env.local') })

// Ensure required environment variables are set
if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
  console.warn('Warning: NEXT_PUBLIC_SUPABASE_URL not set in environment')
}

if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  console.warn('Warning: NEXT_PUBLIC_SUPABASE_ANON_KEY not set in environment')
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('Warning: SUPABASE_SERVICE_ROLE_KEY not set in environment')
}
