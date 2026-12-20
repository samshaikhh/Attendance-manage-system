/**
 * Typed reader for Supabase environment variables in Vite.
 *
 * Setup:
 * 1. Copy `.env.example` to `.env.local` (ignored by Git).
 * 2. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from
 *    Supabase Dashboard -> Project Settings -> API.
 * 3. Restart the dev server after editing `.env.local`.
 *
 * Security rule: NEVER add `SUPABASE_SERVICE_ROLE_KEY` with a `VITE_` prefix
 * or reference it inside browser code.
 */
export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
}

const PLACEHOLDER_MARKERS = ['YOUR_PROJECT_REF', 'YOUR_SUPABASE_ANON_KEY'];

function isRealValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_MARKERS.some((marker) => trimmed.includes(marker));
}

export function getSupabaseEnv(): SupabaseEnvConfig | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!isRealValue(url) || !isRealValue(anonKey)) {
    return null;
  }

  return {
    url: url.trim(),
    anonKey: anonKey.trim(),
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

/**
 * Returns the validated Supabase env config or throws a clear setup error
 * listing which variable is missing.
 */
export function requireSupabaseEnv(): SupabaseEnvConfig {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const missing: string[] = [];

  if (!isRealValue(url)) missing.push('VITE_SUPABASE_URL');
  if (!isRealValue(anonKey)) missing.push('VITE_SUPABASE_ANON_KEY');

  if (missing.length > 0) {
    throw new Error(
      `Missing Supabase environment variable(s): ${missing.join(', ')}. Copy .env.example to .env.local and add your values.`
    );
  }

  return {
    url: url!.trim(),
    anonKey: anonKey!.trim(),
  };
}
