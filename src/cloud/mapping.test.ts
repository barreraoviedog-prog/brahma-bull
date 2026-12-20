import { describe, it, expect } from 'vitest';
import { measurementToRow, rowToMeasurement, profileToRows, rowsToProfile, programToRow, rowToProgram, logToRow, rowToLog } from './mapping';
import { defaultProfile, generateProgram } from '../engine/generate';
import type { ProfileData, SessionLog } from '../engine/types';

const eq = { dumbbells: [{ kg: 4, pairs: 2, adjustable: false }], barbell: { barKg: 7, plates: [{ kg: 2.5, count: 4 }] }, mat: true, bench: true, chair: false, space: [3, 1.5] as [number, number] };
const profile: ProfileData = { ...defaultProfile('jahziel'), goal: 'tonificar', heightCm: 165, limitations: 'rodilla', equipment: eq, onboardedAt: '2026-12-20', updatedAt: '2026-12-20T12:00:00.000Z' };

describe('mapping filas ↔ modelo', () => {
  it('perfil + equipo: ida y vuelta sin pérdida', () => {
    const { profile: p, equipment: e } = profileToRows(profile);
    expect(p).toMatchObject({ slug: 'jahziel', name: 'JAHZIEL', theme: 'jahziel', height_cm: 165, limitations_text: 'rodilla', updated_at: '2026-12-20T12:00:00.000Z' });
    expect(e).toMatchObject({ sturdy_chair: false, bench: true, space_m: [3, 1.5] });
    expect(rowsToProfile(p as any, e as any)).toEqual(profile);
  });
  it('correctivos de postura: ida y vuelta; vacíos no aparecen al volver', () => {
    const withC = { ...profile, correctives: ['gato-vaca', 'rotacion-toracica'] };
    const { profile: p, equipment: e } = profileToRows(withC);
    expect(p.correctives).toEqual(['gato-vaca', 'rotacion-toracica']); expect(rowsToProfile(p as any, e as any)).toEqual(withC);
    const r = profileToRows({ ...profile, correctives: [] }); expect(rowsToProfile(r.profile as any, r.equipment as any).correctives).toBeUndefined();
  });
  it('sin altura ni limitaciones ⇒ null en la fila y ausentes al volver (nunca se inventan)', () => {
    const bare = { ...profile, heightCm: undefined, limitations: undefined };
    const { profile: p, equipment: e } = profileToRows(bare);
    expect(p.height_cm).toBeNull(); expect(p.limitations_text).toBeNull();
    const back = rowsToProfile(p as any, e as any);
    expect(back.heightCm).toBeUndefined(); expect(back.limitations).toBeUndefined();
  });
  it('programa: ida y vuelta', () => {
    const pr = { ...generateProgram(profile, '2026-12-21'), updatedAt: '2026-12-21T00:00:00.000Z' };
    expect(rowToProgram('jahziel', programToRow(pr))).toEqual(pr);
  });
  it('registro: client_id ↔ id y coupleId ↔ couple_session_id', () => {
    const l: SessionLog = { id: 'abc', coupleId: 'c1', date: '2026-12-21', profile: 'memo', day: 'lun', week: 1, completed: false, mode: 'pareja', sets: [{ exerciseId: 'sentadilla', planned: 3, done: 2, reps: 12, loadKg: 8 }] };
    const row = logToRow(l);
    expect(row).toMatchObject({ client_id: 'abc', couple_session_id: 'c1', day_key: 'lun', sets_done: l.sets });
    expect(rowToLog('memo', row as any)).toEqual(l);
    const solo = rowToLog('memo', logToRow({ ...l, coupleId: undefined, mode: 'solo' }) as any);
    expect(solo.coupleId).toBeUndefined();
  });
  it('medición: ida y vuelta; sin huincha ni estatura quedan ausentes (no se inventan)', () => {
    const m = { id: 'k', profile: 'memo' as const, date: '2026-12-21', front: { waist: 0.29 }, side: null, back: null, reliable: false, indices: { cinturaRelativa: 0.29, perfilGluteo: null }, updatedAt: '2026-12-21T00:00:00.000Z' };
    const row = measurementToRow(m); expect(row).toMatchObject({ client_id: 'k', waist_cm: null, height_cm: null });
    expect(rowToMeasurement('memo', row)).toEqual(m);
    const w = rowToMeasurement('memo', measurementToRow({ ...m, waistCm: 81.5, heightCm: 172 })); expect(w).toMatchObject({ waistCm: 81.5, heightCm: 172 });
  });
});
