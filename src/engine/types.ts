export type ProfileId = 'memo' | 'jahziel';
export type Group = 'pecho' | 'espalda' | 'hombros' | 'biceps' | 'triceps' | 'piernas' | 'gluteos' | 'core' | 'cuerpo';
export type Equip = 'mancuernas' | 'barra' | 'colchoneta';
export type Tipo = 'calentamiento' | 'fuerza' | 'hiit' | 'movilidad';
export type Level = 'principiante' | 'intermedio';

export interface Exercise {
  id: string; nombre: string; corto?: string;
  musculos: Group[]; tipo: Tipo; equipo: Equip[];
  requiereBanco: boolean;        // needs a bench or sturdy chair
  nivel: Level;                  // minimum level
  tempo_s: number;
  espacioPareja: boolean;        // fits 1.5 × 1.5 m per person (SPEC §10.3)
  perfiles: ProfileId[];
  variantes?: { sinBanco?: string; pareja?: string };
}

export interface Equipment {
  dumbbells: { kg: number; pairs: number; adjustable: boolean }[];
  barbell?: { barKg: number; plates: { kg: number; count: number }[] } | null;
  mat: boolean; bench: boolean; chair: boolean;
  space: [number, number];
}

export interface Item { exerciseId: string; sets: number; reps?: number; workSec?: number; restSec: number; load?: string; loadKg?: number; perLane?: [string, string] }
export interface Block { key: 'calentamiento' | 'fuerza' | 'hiit' | 'movilidad'; label: string; items: Item[] }
/** A problem found by the routine validator (src/engine/validate.ts). `error` = the plan must not be delivered as is. */
export interface PlanIssue { code: 'EMPTY_MAIN' | 'OFF_TARGET' | 'MISSING_GROUP' | 'TOO_FEW' | 'TOO_SHORT' | 'LIMITATION'; severity: 'error' | 'warning'; message: string; groups?: Group[] }
export interface DayPlan {
  key: string; focus: string; kind: 'training' | 'active-rest' | 'rest'; blocks: Block[];
  /** User-facing explanations (Spanish): what is missing and what to do about it. */
  notes?: string[];
  /** 'ok' normal; 'reducida' = shorter than the target for lack of compatible exercises; 'insuficiente' = no valid main block. */
  status?: 'ok' | 'reducida' | 'insuficiente';
  issues?: PlanIssue[];
  /** Real estimated duration in minutes (work + rests + transitions). */
  estMin?: number;
}

export interface ProfileData {
  id: ProfileId; goal: string; emphasis: Partial<Record<Group, number>>;
  level: Level; heightCm?: number; limitations?: string; equipment: Equipment; onboardedAt: string;
  /** ISO timestamp of the last local edit; used for last-write-wins when syncing (phase 4). */
  updatedAt?: string;
  /** Corrective drill ids (from the posture analysis) added to the warm-up of training days. */
  correctives?: string[];
  /** Exercise ids the person never wants (any reason). */
  excluded?: string[];
  /** Exercise ids to prefer when several fit. */
  preferred?: string[];
}
export interface Week { n: number; deload: boolean; days: Record<string, DayPlan> }
export interface Program { profile: ProfileId; startDate: string; weeks: Week[]; updatedAt?: string; }
export interface SessionLog {
  /** Stable id made on the device; re-sending the same log never duplicates it. */
  id?: string;
  /** Shared by the two logs of one couple session. */
  coupleId?: string;
  date: string; profile: ProfileId; day: string; week: number; completed: boolean; mode: 'solo' | 'pareja';
  sets: { exerciseId: string; planned: number; done: number; reps?: number; loadKg?: number }[];
}

/** One weekly body measurement (phase 5). Only relative numbers; a missing view stays null (shown as "—"). */
export interface Measurement {
  id: string; profile: ProfileId; date: string;
  front: Record<string, number> | null; side: Record<string, number> | null; back: Record<string, number> | null;
  waistCm?: number; heightCm?: number;
  /** false when a photo was missing or rejected: indices are then "dato poco confiable". */
  reliable: boolean;
  indices: Record<string, number | null>;
  updatedAt?: string;
}

/** AI report of one measurement (phase 6). Only text and numbers; never photos. */
export interface Analysis {
  measurementId: string; profile: ProfileId; createdAt: string;
  report: { resumen: string; zonas: { zona: string; nivel_relativo?: number; vista?: string; prioridad?: string; tipo?: string }[]; postura?: { hallazgo: string; severidad: string; grados?: number }[]; musculo?: { grupo: string; nivel: string }[]; observaciones_postura: string[]; enfasis_sugerido: Record<string, number | undefined>; advertencias: string[] };
}
