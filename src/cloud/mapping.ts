import type { Analysis, Measurement, Equipment, ProfileData, ProfileId, Program, SessionLog } from '../engine/types';

/** Row shapes follow supabase/migrations/0001_init.sql. household_id and ids are filled by the database. */
export interface ProfileRow { slug: ProfileId; name: string; theme: ProfileId; goal: string; emphasis: ProfileData['emphasis']; correctives?: string[]; height_cm: number | null; level: ProfileData['level']; limitations_text: string | null; onboarded_at: string; updated_at: string }
export interface EquipmentRow { dumbbells: Equipment['dumbbells']; barbell: Equipment['barbell']; mat: boolean; bench: boolean; sturdy_chair: boolean; space_m: [number, number]; updated_at: string }
export interface ProgramRow { start_date: string; weeks: Program['weeks']; updated_at: string }
export interface LogRow { client_id: string; date: string; day_key: string; week: number; sets_done: SessionLog['sets']; completed: boolean; mode: SessionLog['mode']; couple_session_id: string | null }

export function profileToRows(p: ProfileData): { profile: ProfileRow; equipment: EquipmentRow } {
  const updated_at = p.updatedAt ?? new Date().toISOString();
  return {
    profile: { slug: p.id, name: p.id.toUpperCase(), theme: p.id, goal: p.goal, emphasis: p.emphasis, correctives: p.correctives ?? [], height_cm: p.heightCm ?? null, level: p.level, limitations_text: p.limitations ?? null, onboarded_at: p.onboardedAt, updated_at },
    equipment: { dumbbells: p.equipment.dumbbells, barbell: p.equipment.barbell, mat: p.equipment.mat, bench: p.equipment.bench, sturdy_chair: p.equipment.chair, space_m: p.equipment.space, updated_at },
  };
}
export function rowsToProfile(p: ProfileRow, e: EquipmentRow): ProfileData {
  const out: ProfileData = {
    id: p.slug, goal: p.goal, emphasis: p.emphasis, level: p.level, onboardedAt: p.onboarded_at, updatedAt: p.updated_at,
    equipment: { dumbbells: e.dumbbells, barbell: e.barbell, mat: e.mat, bench: e.bench, chair: e.sturdy_chair, space: e.space_m },
  };
  if (p.correctives?.length) out.correctives = p.correctives;
  if (p.height_cm != null) out.heightCm = p.height_cm;
  if (p.limitations_text != null) out.limitations = p.limitations_text;
  return out;
}
export const programToRow = (p: Program): ProgramRow => ({ start_date: p.startDate, weeks: p.weeks, updated_at: p.updatedAt ?? new Date().toISOString() });
export const rowToProgram = (id: ProfileId, r: ProgramRow): Program => ({ profile: id, startDate: r.start_date, weeks: r.weeks, updatedAt: r.updated_at });
export const logToRow = (l: SessionLog): LogRow => ({ client_id: l.id!, date: l.date, day_key: l.day, week: l.week, sets_done: l.sets, completed: l.completed, mode: l.mode, couple_session_id: l.coupleId ?? null });
export function rowToLog(id: ProfileId, r: LogRow): SessionLog {
  const l: SessionLog = { id: r.client_id, date: r.date, profile: id, day: r.day_key, week: r.week, completed: r.completed, mode: r.mode, sets: r.sets_done };
  if (r.couple_session_id) l.coupleId = r.couple_session_id;
  return l;
}

export interface MeasurementRow { client_id: string; date: string; front: Measurement['front']; side: Measurement['side']; back: Measurement['back']; waist_cm: number | null; height_cm: number | null; reliable: boolean; indices: Measurement['indices']; updated_at: string }
export const measurementToRow = (m: Measurement): MeasurementRow => ({ client_id: m.id, date: m.date, front: m.front, side: m.side, back: m.back, waist_cm: m.waistCm ?? null, height_cm: m.heightCm ?? null, reliable: m.reliable, indices: m.indices, updated_at: m.updatedAt ?? new Date().toISOString() });
export function rowToMeasurement(id: ProfileId, r: MeasurementRow): Measurement {
  const m: Measurement = { id: r.client_id, profile: id, date: r.date, front: r.front, side: r.side, back: r.back, reliable: r.reliable, indices: r.indices, updatedAt: r.updated_at };
  if (r.waist_cm != null) m.waistCm = Number(r.waist_cm);
  if (r.height_cm != null) m.heightCm = r.height_cm;
  return m;
}

export interface AnalysisRow { measurement_client_id: string; report: Analysis['report']; created_at: string }
export const rowToAnalysis = (id: ProfileId, r: AnalysisRow): Analysis => ({ measurementId: r.measurement_client_id, profile: id, report: r.report, createdAt: r.created_at });
