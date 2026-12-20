import type { Profile } from './syncPlan';

export interface MusicConfig { clientId: string; folders: Record<Profile, string> }

/** Reads .env (VITE_*). Returns the missing variable names so the Settings screen can explain what to fill in. */
export function readMusicConfig(env: Record<string, string | undefined> = import.meta.env as any): { config: MusicConfig | null; missing: string[] } {
  const names = ['VITE_GOOGLE_CLIENT_ID', 'VITE_DRIVE_FOLDER_MEMO', 'VITE_DRIVE_FOLDER_JAHZIEL'];
  const missing = names.filter((n) => !env[n]);
  if (missing.length) return { config: null, missing };
  return { config: { clientId: env.VITE_GOOGLE_CLIENT_ID!, folders: { memo: env.VITE_DRIVE_FOLDER_MEMO!, jahziel: env.VITE_DRIVE_FOLDER_JAHZIEL! } }, missing };
}
