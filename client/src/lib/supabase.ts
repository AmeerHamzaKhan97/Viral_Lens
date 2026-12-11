import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Safety guard: service-role key must never appear in the browser bundle
if (typeof window !== 'undefined' && process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('SECURITY: SUPABASE_SERVICE_ROLE_KEY must not be exposed to the browser');
}

export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
