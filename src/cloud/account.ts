import type { SupabaseClient } from '@supabase/supabase-js';
import type { Repo } from '../store/repo';
import type { CloudConfig } from './config';
import { createCloudClient, createSupabaseRemote, sendMagicLink } from './supabase';
import { syncAll, type Remote } from './sync';
import type { AnalyzeRequest } from '../analysis/handler-core';
import type { AiResult } from '../analysis/flow';
import type { ProfileId } from '../engine/types';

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

  /** Calls the `analyze-body` Edge Function. Photos go in the body and are not stored; only the report is saved. */
  async function analyze(profile: ProfileId, measurementId: string, request: AnalyzeRequest): Promise<AiResult> {
    if (!client || !state.signedIn) return { ok: false, code: 'auth', message: 'Para generar el informe, inicia sesión en Ajustes → Cuenta y respaldo.' };
    const { data, error } = await client.functions.invoke('analyze-body', { body: { profile, measurementId, request } });
    if (error) {
      let message = 'No se pudo generar el informe ahora.';
      try { const j = await (error as { context?: Response }).context?.json(); if (j?.message) message = j.message; } catch { /* keep generic */ }
      return { ok: false, code: 'function_error', message };
    }
    return data?.ok ? { ok: true, report: data.report } : { ok: false, code: data?.code ?? 'function_error', message: data?.message ?? 'No se pudo generar el informe ahora.' };
  }

  /** "Primeros pasos": is the Edge Function deployed and does it hold the Anthropic secret? Sends no photos and no personal data. */
  async function checkBackend(): Promise<{ fn: 'unknown' | 'ok' | 'missing' | 'error'; hasKey: boolean }> {
    if (!client || !state.signedIn) return { fn: 'unknown', hasKey: false };
    try {
      const { data, error } = await client.functions.invoke('analyze-body', { body: { ping: true } });
      if (error) return { fn: (error as { context?: { status?: number } }).context?.status === 404 ? 'missing' : 'error', hasKey: false };
      return data?.pong ? { fn: 'ok', hasKey: !!data.hasKey } : { fn: 'error', hasKey: false };
    } catch { return { fn: 'error', hasKey: false }; }
  }

  return { state, init, syncNow, sendLink, signOut, analyze, checkBackend };
}
