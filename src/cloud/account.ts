import type { SupabaseClient } from '@supabase/supabase-js';
import type { Repo } from '../store/repo';
import type { CloudConfig } from './config';
import { createCloudClient, createSupabaseRemote, sendMagicLink } from './supabase';
import { syncAll, type Remote } from './sync';

export interface AccountState { configured: boolean; signedIn: boolean; busy: boolean; text: string }
export interface AccountDeps {
  repo: Repo; cfg: CloudConfig | null;
  makeClient?: (cfg: CloudConfig) => SupabaseClient;
  makeRemote?: (c: SupabaseClient) => Remote;
  redirectTo?: string;
  onChange?: (s: AccountState) => void;
}

/** "Cuenta y respaldo": owns the sign-in state and runs syncs. Never throws into the UI; offline just leaves data on the device. */
export function createAccount(d: AccountDeps) {
  const state: AccountState = { configured: !!d.cfg, signedIn: false, busy: false, text: '' };
  let client: SupabaseClient | null = null;
  const set = (p: Partial<AccountState>) => { Object.assign(state, p); d.onChange?.(state); };

  async function syncNow(): Promise<void> {
    if (!client || !state.signedIn || state.busy) return;
    set({ busy: true, text: 'Respaldando…' });
    try {
      await syncAll(d.repo, (d.makeRemote ?? createSupabaseRemote)(client));
      set({ busy: false, text: `Respaldado · ${new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}` });
    } catch {
      set({ busy: false, text: 'Sin conexión: tus datos siguen en este dispositivo y se respaldan después.' });
    }
  }

  async function init(): Promise<void> {
    if (!d.cfg) return;
    client = (d.makeClient ?? createCloudClient)(d.cfg);
    client.auth.onAuthStateChange((_e, session) => {
      const was = state.signedIn; set({ signedIn: !!session });
      if (session && !was) void syncNow();
    });
    const { data } = await client.auth.getSession();
    set({ signedIn: !!data.session });
    await syncNow();
  }

  async function sendLink(email: string): Promise<void> {
    const e = email.trim();
    if (!client) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { set({ text: 'Escribe un correo válido.' }); return; }
    set({ busy: true, text: 'Enviando enlace…' });
    try { await sendMagicLink(client, e, d.redirectTo ?? location.origin + location.pathname); set({ busy: false, text: 'Listo: abre el enlace que te enviamos al correo, desde este dispositivo.' }); }
    catch { set({ busy: false, text: 'No se pudo enviar el enlace. Revisa tu conexión e intenta de nuevo.' }); }
  }

  async function signOut(): Promise<void> {
    if (!client) return;
    await client.auth.signOut();
    set({ signedIn: false, text: 'Sesión cerrada. Tus datos siguen en este dispositivo.' });
  }

  return { state, init, syncNow, sendLink, signOut };
}
