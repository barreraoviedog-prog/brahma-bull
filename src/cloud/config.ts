export interface CloudConfig { url: string; anonKey: string }

/** Supabase settings come from the environment. Missing ⇒ null ⇒ the app runs local-only, as before. */
export function readCloudConfig(env: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>): CloudConfig | null {
  const url = (env.VITE_SUPABASE_URL ?? '').trim(); const anonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !anonKey) return null;
  try { if (new URL(url).protocol !== 'https:') return null; } catch { return null; }
  return { url, anonKey };
}
