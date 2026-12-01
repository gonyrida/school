import { createClient } from '@supabase/supabase-js';

/**
 * Supabase client for the Norol Iman High School site.
 *
 * Provide your project URL and anon key in `.env.local`:
 *   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
 *   VITE_SUPABASE_ANON_KEY=YOUR-ANON-KEY
 *
 * If env vars are missing, a local placeholder client lets the app boot in
 * static demo mode. Callers must check `isSupabaseConfigured` before use.
 */
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const supabase = createClient(
  supabaseUrl || 'http://127.0.0.1:54321',
  supabaseAnonKey || 'offline-demo-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
