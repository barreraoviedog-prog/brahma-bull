import { describe, it, expect, vi } from 'vitest';
import { createAccount } from './account';
import { createLocalRepo } from '../store/repo';
import type { Remote } from './sync';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const emptyRemote = (over: Partial<Remote> = {}): Remote => ({ pullProfiles: async () => [], pullPrograms: async () => [], pullLogs: async () => [], pushProfile: async () => {}, pushProgram: async () => {}, pushLogs: async () => {}, pullMeasurements: async () => [], pullAnalyses: async () => [], pushMeasurements: async () => {}, deleteMeasurements: async () => {}, ...over });
function fakeClient(session: unknown = null) {
  let cb: (e: string, s: unknown) => void = () => {};
  return {
    auth: {
      getSession: async () => ({ data: { session } }),
      onAuthStateChange: (f: typeof cb) => { cb = f; return { data: { subscription: { unsubscribe() {} } } }; },
      signInWithOtp: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(async () => ({ error: null })),
    },
    functions: { invoke: vi.fn(async (..._a: unknown[]): Promise<{ data: any; error: any }> => ({ data: { ok: true, report: { resumen: 'ok', zonas: [], observaciones_postura: [], enfasis_sugerido: {}, advertencias: [] } }, error: null as unknown })) },
    fire: (s: unknown) => cb('SIGNED_IN', s),
  };
}
const cfg = { url: 'https://x.supabase.co', anonKey: 'k' };

describe('account', () => {
  it('sin configuración: no hace nada y lo dice', async () => {
    const a = createAccount({ repo: createLocalRepo(mem()), cfg: null });
    await a.init(); await a.syncNow();
    expect(a.state.configured).toBe(false); expect(a.state.signedIn).toBe(false);
  });
  it('sin sesión: no sincroniza; con sesión sincroniza al iniciar', async () => {
    const pull = vi.fn(async () => []);
    const make = (c: ReturnType<typeof fakeClient>) => createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote({ pullLogs: pull }) });
    const a = make(fakeClient(null)); await a.init(); await a.syncNow();
    expect(a.state.signedIn).toBe(false); expect(pull).not.toHaveBeenCalled();
    const b = make(fakeClient({ user: {} })); await b.init();
    expect(b.state.signedIn).toBe(true); expect(pull).toHaveBeenCalledTimes(1); expect(b.state.text).toMatch(/Respaldado/);
  });
  it('al volver del enlace mágico (evento de auth) sincroniza solo', async () => {
    const pull = vi.fn(async () => []); const c = fakeClient(null);
    const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote({ pullLogs: pull }) });
    await a.init(); c.fire({ user: {} }); await vi.waitFor(() => expect(pull).toHaveBeenCalled());
    expect(a.state.signedIn).toBe(true);
  });
  it('sin internet: no lanza, avisa y deja los datos locales', async () => {
    const repo = createLocalRepo(mem()); repo.addLog({ date: '2026-12-21', profile: 'memo', day: 'lun', week: 0, completed: true, mode: 'solo', sets: [] });
    const a = createAccount({ repo, cfg, makeClient: () => fakeClient({ user: {} }) as never, makeRemote: () => emptyRemote({ pullLogs: async () => { throw new Error('offline'); } }) });
    await a.init();
    expect(a.state.text).toMatch(/Sin conexión/); expect(a.state.busy).toBe(false); expect(repo.getLogs()).toHaveLength(1);
  });
  it('envía el enlace con la dirección de la app y cierra sesión', async () => {
    const c = fakeClient({ user: {} });
    const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote(), redirectTo: 'https://app.test/' });
    await a.init(); await a.sendLink('  yo@ejemplo.cl ');
    expect(c.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'yo@ejemplo.cl', options: { emailRedirectTo: 'https://app.test/' } });
    expect(a.state.text).toMatch(/enlace/i);
    await a.signOut(); expect(c.auth.signOut).toHaveBeenCalled(); expect(a.state.signedIn).toBe(false);
  });
  it('correo inválido: no llama a la nube', async () => {
    const c = fakeClient(null);
    const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote() });
    await a.init(); await a.sendLink('nope');
    expect(c.auth.signInWithOtp).not.toHaveBeenCalled(); expect(a.state.text).toMatch(/correo/i);
  });
  it('no corre dos sincronizaciones a la vez', async () => {
    let n = 0; let release!: () => void; const gate = new Promise<void>((r) => (release = r));
    const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => fakeClient({ user: {} }) as never, makeRemote: () => emptyRemote({ pullLogs: async () => { n++; await gate; return []; } }) });
    const first = a.init(); await vi.waitFor(() => expect(n).toBe(1));
    await a.syncNow(); expect(n).toBe(1); release(); await first;
  });
  it('analyze: exige sesión; con sesión invoca la función con perfil, medición y petición', async () => {
    const req = { profile: {}, current: {}, history: [], images: { front: 'a', side: 'b', back: 'c' } } as never;
    const out = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => fakeClient(null) as never, makeRemote: () => emptyRemote() }); await out.init();
    expect(await out.analyze('memo', 'm1', req)).toMatchObject({ ok: false, code: 'auth' });
    const c = fakeClient({ user: {} }); const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote() }); await a.init();
    const r = await a.analyze('memo', 'm1', req); expect(r.ok).toBe(true);
    expect(c.functions.invoke).toHaveBeenCalledWith('analyze-body', { body: { profile: 'memo', measurementId: 'm1', request: req } });
  });
  it('analyze: errores de la función llegan como mensaje legible, sin lanzar', async () => {
    const c = fakeClient({ user: {} }); const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote() }); await a.init();
    c.functions.invoke.mockResolvedValueOnce({ data: null, error: { context: new Response(JSON.stringify({ message: 'La foto front es demasiado grande' }), { status: 400 }) } });
    expect(await a.analyze('memo', 'm1', {} as never)).toMatchObject({ ok: false, message: 'La foto front es demasiado grande' });
    c.functions.invoke.mockResolvedValueOnce({ data: { ok: false, code: 'invalid_report', message: 'x' }, error: null });
    expect(await a.analyze('memo', 'm1', {} as never)).toMatchObject({ ok: false, code: 'invalid_report' });
  });
  describe('checkBackend (Primeros pasos)', () => {
    const signed = async (invoke: (...a: unknown[]) => Promise<{ data: any; error: any }>) => {
      const c = fakeClient({ user: {} }); c.functions.invoke = vi.fn(invoke);
      const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote() });
      await a.init(); return { a, c };
    };
    it('sin sesión: unknown, sin llamar a la función', async () => {
      const c = fakeClient(null); const a = createAccount({ repo: createLocalRepo(mem()), cfg, makeClient: () => c as never, makeRemote: () => emptyRemote() });
      await a.init(); expect(await a.checkBackend()).toEqual({ fn: 'unknown', hasKey: false }); expect(c.functions.invoke).not.toHaveBeenCalled();
    });
    it('función desplegada con la clave: ok', async () => {
      const { a, c } = await signed(async () => ({ data: { ok: true, pong: true, hasKey: true }, error: null }));
      expect(await a.checkBackend()).toEqual({ fn: 'ok', hasKey: true });
      expect(JSON.stringify(c.functions.invoke.mock.calls)).not.toMatch(/@|photo|images/);
    });
    it('función desplegada pero sin ANTHROPIC_API_KEY: ok con hasKey=false', async () => {
      const { a } = await signed(async () => ({ data: { ok: true, pong: true, hasKey: false }, error: null }));
      expect(await a.checkBackend()).toEqual({ fn: 'ok', hasKey: false });
    });
    it('404: la función no está desplegada', async () => {
      const { a } = await signed(async () => ({ data: null, error: { context: { status: 404 } } }));
      expect((await a.checkBackend()).fn).toBe('missing');
    });
    it('otro error: error', async () => {
      const { a } = await signed(async () => ({ data: null, error: new Error('network') }));
      expect((await a.checkBackend()).fn).toBe('error');
    });
  });
});
