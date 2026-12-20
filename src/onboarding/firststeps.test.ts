import { describe, it, expect } from 'vitest';
import { buildChecklist, type Facts } from './firststeps';

const base: Facts = { googleConfigured: true, googleLinked: true, songs: 12, supabaseConfigured: true, signedIn: true, fn: 'ok', hasKey: true };
const ids = (f: Facts) => buildChecklist(f).map((s) => `${s.id}:${s.status}`);

describe('Primeros pasos', () => {
  it('todo listo: 7 pasos en verde', () => {
    const c = buildChecklist(base);
    expect(c).toHaveLength(7); expect(c.every((s) => s.status === 'ok')).toBe(true);
  });
  it('sin Supabase: rojo en configuración y los pasos que dependen de él quedan pendientes (gris), no rojos', () => {
    const r = ids({ ...base, supabaseConfigured: false, signedIn: false, fn: 'unknown', hasKey: false });
    expect(r).toContain('supabase:bad'); expect(r).toContain('login:pending'); expect(r).toContain('function:pending'); expect(r).toContain('secret:pending');
  });
  it('configurado pero sin sesión: login en rojo, función y clave pendientes', () => {
    const r = ids({ ...base, signedIn: false, fn: 'unknown', hasKey: false });
    expect(r).toContain('login:bad'); expect(r).toContain('function:pending'); expect(r).toContain('secret:pending');
  });
  it('función no desplegada: rojo con el comando; la clave queda pendiente', () => {
    const c = buildChecklist({ ...base, fn: 'missing', hasKey: false });
    const f = c.find((s) => s.id === 'function')!; expect(f.status).toBe('bad'); expect(f.hint).toMatch(/supabase functions deploy analyze-body/);
    expect(c.find((s) => s.id === 'secret')!.status).toBe('pending');
  });
  it('función sin clave: la clave en rojo con el comando de secrets, sin mostrar valor alguno', () => {
    const s = buildChecklist({ ...base, hasKey: false }).find((x) => x.id === 'secret')!;
    expect(s.status).toBe('bad'); expect(s.hint).toMatch(/secrets set ANTHROPIC_API_KEY=/); expect(s.hint).not.toMatch(/sk-ant/);
  });
  it('música: sin canciones en caché → rojo; sin Google configurado → rojo y conexión pendiente', () => {
    expect(ids({ ...base, songs: 0 })).toContain('music:bad');
    const r = ids({ ...base, googleConfigured: false, googleLinked: false, songs: 0 });
    expect(r).toContain('google:bad'); expect(r).toContain('link:pending');
  });
});
