import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CloudConfig } from './config';
import type { Remote } from './sync';
import { rowToAnalysis, measurementToRow, rowToMeasurement, logToRow, profileToRows, programToRow, rowToLog, rowsToProfile, rowToProgram } from './mapping';
import type { ProfileId } from '../engine/types';

export function createCloudClient(cfg: CloudConfig): SupabaseClient {
  // Session lives in this device's storage; the anon key is public by design, RLS protects the data.
  return createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
}

const fail = (what: string, e: { message: string } | null) => { if (e) throw new Error(`${what}: ${e.message}`); };

/** Magic link: no passwords. The link returns to the app's own address. */
export async function sendMagicLink(c: SupabaseClient, email: string, redirectTo: string): Promise<void> {
  const { error } = await c.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } });
  fail('No se pudo enviar el enlace', error);
}
export const currentSession = async (c: SupabaseClient) => (await c.auth.getSession()).data.session;
export const signOut = async (c: SupabaseClient) => { await c.auth.signOut(); };

/** Adapter from the Remote interface to Supabase tables (see supabase/migrations/0001_init.sql). */
export function createSupabaseRemote(c: SupabaseClient): Remote {
  let household: string | null = null;
  const hid = async () => {
    if (household) return household;
    const { data, error } = await c.rpc('create_household'); fail('Hogar', error);
    return (household = data as string);
  };
  const profileIds = async (): Promise<Map<ProfileId, string>> => {
    const { data, error } = await c.from('profiles').select('id, slug'); fail('Perfiles', error);
    return new Map((data ?? []).map((r: { id: string; slug: ProfileId }) => [r.slug, r.id]));
  };
  const idOf = async (slug: ProfileId) => { const id = (await profileIds()).get(slug); if (!id) throw new Error(`Perfil ${slug} aún no está en la nube`); return id; };

  return {
    async pullProfiles() {
      await hid();
      const [p, e] = await Promise.all([c.from('profiles').select('*'), c.from('equipment').select('*')]);
      fail('Perfiles', p.error); fail('Equipo', e.error);
      const eq = new Map((e.data ?? []).map((r: { profile_id: string }) => [r.profile_id, r]));
      return (p.data ?? []).filter((r: { id: string }) => eq.has(r.id)).map((r: { id: string }) => rowsToProfile(r as never, eq.get(r.id) as never));
    },
    async pullPrograms() {
      const ids = await profileIds(); const slugOf = new Map([...ids].map(([s, i]) => [i, s]));
      const { data, error } = await c.from('programs').select('*'); fail('Programas', error);
      return (data ?? []).map((r: { profile_id: string }) => rowToProgram(slugOf.get(r.profile_id)!, r as never));
    },
    async pullLogs() {
      const ids = await profileIds(); const slugOf = new Map([...ids].map(([s, i]) => [i, s]));
      const { data, error } = await c.from('session_logs').select('*').order('date'); fail('Registros', error);
      return (data ?? []).map((r: { profile_id: string }) => rowToLog(slugOf.get(r.profile_id)!, r as never));
    },
    async pushProfile(p) {
      const household_id = await hid(); const { profile, equipment } = profileToRows(p);
      const up = await c.from('profiles').upsert({ ...profile, household_id }, { onConflict: 'household_id,slug' }).select('id').single();
      fail('Perfil', up.error);
      const eq = await c.from('equipment').upsert({ ...equipment, profile_id: (up.data as { id: string }).id, household_id }, { onConflict: 'profile_id' });
      fail('Equipo', eq.error);
    },
    async pushProgram(p) {
      const household_id = await hid(); const profile_id = await idOf(p.profile);
      const { error } = await c.from('programs').upsert({ ...programToRow(p), profile_id, household_id }, { onConflict: 'profile_id' });
      fail('Programa', error);
    },
    async pushLogs(logs) {
      const household_id = await hid(); const ids = await profileIds();
      const couples = new Map<string, string>();
      for (const l of logs) if (l.coupleId) couples.set(l.coupleId, l.date);
      if (couples.size) {
        const { error } = await c.from('couple_sessions').upsert([...couples].map(([id, date]) => ({ id, date, household_id })), { onConflict: 'id', ignoreDuplicates: true });
        fail('Sesión de pareja', error);
      }
      const rows = logs.map((l) => ({ ...logToRow(l), profile_id: ids.get(l.profile), household_id }));
      if (rows.some((r) => !r.profile_id)) throw new Error('Hay registros de un perfil que aún no está en la nube');
      const { error } = await c.from('session_logs').upsert(rows, { onConflict: 'profile_id,client_id', ignoreDuplicates: true });
      fail('Registros', error);
    },
    async pullMeasurements() {
      const ids = await profileIds(); const slugOf = new Map([...ids].map(([s, i]) => [i, s]));
      const { data, error } = await c.from('measurements').select('*').order('date'); fail('Mediciones', error);
      return (data ?? []).map((r: { profile_id: string }) => rowToMeasurement(slugOf.get(r.profile_id)!, r as never));
    },
    async pushMeasurements(ms) {
      const household_id = await hid(); const ids = await profileIds();
      const rows = ms.map((m) => ({ ...measurementToRow(m), profile_id: ids.get(m.profile), household_id }));
      if (rows.some((r) => !r.profile_id)) throw new Error('Hay mediciones de un perfil que aún no está en la nube');
      const { error } = await c.from('measurements').upsert(rows, { onConflict: 'profile_id,client_id' }); fail('Mediciones', error);
    },
    async pullAnalyses() {
      const ids = await profileIds(); const slugOf = new Map([...ids].map(([s, i]) => [i, s]));
      const { data, error } = await c.from('analyses').select('*'); fail('Informes', error);
      return (data ?? []).map((r: { profile_id: string }) => rowToAnalysis(slugOf.get(r.profile_id)!, r as never));
    },
    async deleteMeasurements(clientIds) {
      const a = await c.from('analyses').delete().in('measurement_client_id', clientIds); fail('Borrar informes', a.error);
      const { error } = await c.from('measurements').delete().in('client_id', clientIds); fail('Borrar mediciones', error);
      // Cloud photos (opt-in, phase 6) would be removed here with the same ids; none are uploaded in phase 5.
    },
  };
}
