import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
let db: PGlite;

async function as(user: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? '']);
  try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
}
const expectDenied = async (p: Promise<unknown>) => { await expect(p).rejects.toThrow(/row-level security|permission denied|violates/i); };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create role authenticated; create role anon;
    grant usage on schema public, auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    insert into auth.users values ('${A}'), ('${B}');
  `);
  await db.exec(readFileSync('supabase/migrations/0001_init.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/0003_measurements.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/0004_analyses.sql', 'utf8'));
});

describe('RLS por hogar', () => {
  let hA: string; let hB: string; let pA: string; let pB: string;
  it('create_household crea el hogar una sola vez por usuario (idempotente)', async () => {
    hA = ((await as(A, 'select create_household() as h')).rows[0] as any).h;
    const again = ((await as(A, 'select create_household() as h')).rows[0] as any).h;
    hB = ((await as(B, 'select create_household() as h')).rows[0] as any).h;
    expect(again).toBe(hA); expect(hB).not.toBe(hA);
    expect(((await as(A, 'select count(*)::int as n from household_members')).rows[0] as any).n).toBe(1);
  });
  it('sin sesión no se puede crear hogar ni leer nada', async () => {
    await expectDenied(as(null, 'select create_household()'));
    await expectDenied(as(null, 'select * from profiles'));
  });
  it('cada hogar guarda y lee solo lo suyo', async () => {
    pA = ((await as(A, `insert into profiles (slug, name, theme, level) values ('memo','MEMO','memo','intermedio') returning id`)).rows[0] as any).id;
    pB = ((await as(B, `insert into profiles (slug, name, theme, level) values ('memo','MEMO','memo','principiante') returning id`)).rows[0] as any).id;
    expect((await as(A, 'select id from profiles')).rows).toEqual([{ id: pA }]);
    expect((await as(B, 'select id from profiles')).rows).toEqual([{ id: pB }]);
    expect((await as(A, 'select id from households')).rows).toHaveLength(1);
  });
  it('no se puede escribir en el hogar de otro ni apuntar a un perfil ajeno', async () => {
    await expectDenied(as(A, `insert into profiles (household_id, slug, name, theme, level) values ($1,'jahziel','J','jahziel','principiante')`, [hB]));
    await expectDenied(as(A, `insert into session_logs (profile_id, client_id, date, day_key, week, completed, mode) values ($1,'x','2026-12-21','lun',0,true,'solo')`, [pB]));
    await expectDenied(as(A, `insert into programs (profile_id, start_date, weeks) values ($1,'2026-12-21','[]')`, [pB]));
    await expectDenied(as(A, `insert into equipment (profile_id) values ($1)`, [pB]));
  });
  it('no se puede actualizar ni borrar filas ajenas (0 filas afectadas)', async () => {
    const u = await as(A, `update profiles set goal = 'hack' where id = $1`, [pB]);
    const d = await as(A, `delete from profiles where id = $1`, [pB]);
    expect(u.affectedRows).toBe(0); expect(d.affectedRows).toBe(0);
    expect(((await as(B, 'select goal from profiles')).rows[0] as any).goal).toBe('');
  });
  it('los registros son idempotentes: reenviar el mismo client_id no duplica', async () => {
    const ins = `insert into session_logs (profile_id, client_id, date, day_key, week, completed, mode) values ($1,'c1','2026-12-21','lun',0,true,'solo') on conflict (profile_id, client_id) do nothing`;
    await as(A, ins, [pA]); await as(A, ins, [pA]);
    expect(((await as(A, 'select count(*)::int as n from session_logs')).rows[0] as any).n).toBe(1);
    expect(((await as(B, 'select count(*)::int as n from session_logs')).rows[0] as any).n).toBe(0);
  });
  it('sesión de pareja: dos registros ligados a un mismo couple_session', async () => {
    const cs = '33333333-3333-3333-3333-333333333333';
    await as(A, `insert into couple_sessions (id, date, duration_s) values ($1,'2026-12-21',2400)`, [cs]);
    const pJ = ((await as(A, `insert into profiles (slug, name, theme, level) values ('jahziel','JAHZIEL','jahziel','principiante') returning id`)).rows[0] as any).id;
    for (const p of [pA, pJ]) await as(A, `insert into session_logs (profile_id, client_id, date, day_key, week, completed, mode, couple_session_id) values ($1,'p1','2026-12-21','lun',0,true,'pareja',$2)`, [p, cs]);
    expect(((await as(A, 'select count(*)::int as n from session_logs where couple_session_id = $1', [cs])).rows[0] as any).n).toBe(2);
    expect(((await as(B, 'select count(*)::int as n from couple_sessions')).rows[0] as any).n).toBe(0);
  });
  it('un perfil solo puede ser memo o jahziel y un hogar no repite perfil', async () => {
    await expect(as(A, `insert into profiles (slug, name, theme, level) values ('otro','X','memo','intermedio')`)).rejects.toThrow();
    await expect(as(A, `insert into profiles (slug, name, theme, level) values ('memo','MEMO','memo','intermedio')`)).rejects.toThrow();
  });
  it('household_settings y equipo también quedan aislados', async () => {
    expect(((await as(A, 'select count(*)::int as n from household_settings')).rows[0] as any).n).toBe(1);
    await as(A, `insert into equipment (profile_id, dumbbells) values ($1, '[{"kg":8,"pairs":1,"adjustable":false}]')`, [pA]);
    expect(((await as(B, 'select count(*)::int as n from equipment')).rows[0] as any).n).toBe(0);
  });
  it('mediciones: aisladas por hogar, idempotentes y con límites sanos', async () => {
    const ins = `insert into measurements (profile_id, client_id, date, front, reliable) values ($1,'m1','2026-12-21','{"waist":0.29}',true) on conflict (profile_id, client_id) do nothing`;
    await as(A, ins, [pA]); await as(A, ins, [pA]);
    expect(((await as(A, 'select count(*)::int as n from measurements')).rows[0] as any).n).toBe(1);
    expect(((await as(B, 'select count(*)::int as n from measurements')).rows[0] as any).n).toBe(0);
    await expectDenied(as(A, `insert into measurements (profile_id, client_id, date) values ($1,'x','2026-12-21')`, [pB]));
    await expect(as(A, `insert into measurements (profile_id, client_id, date, waist_cm) values ($1,'y','2026-12-21',500)`, [pA])).rejects.toThrow();
    await expectDenied(as(null, 'select * from measurements'));
    const d = await as(B, `delete from measurements where profile_id = $1`, [pA]); expect(d.affectedRows).toBe(0);
  });
  it('análisis: aislados por hogar, uno por medición y el programa puede apuntar a él', async () => {
    const ins = `insert into analyses (profile_id, measurement_client_id, report, model) values ($1,'m1','{"resumen":"ok"}','claude-sonnet-5-5') on conflict (profile_id, measurement_client_id) do update set report = excluded.report returning id`;
    const id = ((await as(A, ins, [pA])).rows[0] as any).id; await as(A, ins, [pA]);
    expect(((await as(A, 'select count(*)::int as n from analyses')).rows[0] as any).n).toBe(1);
    expect(((await as(B, 'select count(*)::int as n from analyses')).rows[0] as any).n).toBe(0);
    await expectDenied(as(A, `insert into analyses (profile_id, measurement_client_id, report, model) values ($1,'x','{}','m')`, [pB]));
    await expectDenied(as(null, 'select * from analyses'));
    await as(A, `insert into programs (profile_id, start_date, weeks, analysis_id) values ($1,'2026-12-21','[]',$2) on conflict (profile_id) do update set analysis_id = excluded.analysis_id`, [pA, id]);
    expect(((await as(A, 'select analysis_id from programs where profile_id = $1', [pA])).rows[0] as any).analysis_id).toBe(id);
  });
});
