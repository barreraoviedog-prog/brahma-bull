import { applyReport, type Report } from './report';
import type { AnalyzeRequest } from './handler-core';
import { generateProgram } from '../engine/generate';
import { programPosition } from '../engine/calendar';
import type { Analysis, ProfileId, Program } from '../engine/types';
import type { Repo } from '../store/repo';

export type AiResult = { ok: true; report: Report } | { ok: false; code: string; message: string };
export interface FlowDeps {
  repo: Repo; profileId: ProfileId; measurementId: string; today: string;
  /** Base64 JPEGs (already shrunk) from this device, or null when they are not here. */
  getPhotos: () => Promise<AnalyzeRequest['images'] | null>;
  ai: (req: AnalyzeRequest) => Promise<AiResult>;
  onStage?: (i: number) => void;
  /** Replace the active program with a new one (default). false = keep it (user said no). */
  replace?: boolean;
}
export const STAGES = ['Validando fotos', 'Midiendo proporciones', 'Comparando con semanas anteriores', 'Generando informe', 'Armando plan'] as const;
export interface FlowResult { report: Report | null; aiError?: string; plan: { programStart: string } }

/** True when a program with fewer than 3 weeks elapsed is active: ask before replacing it (SPEC §10.2). */
export function needsReplaceConfirm(p: Program | null, today: string): boolean {
  if (!p) return false;
  const pos = programPosition(p.startDate, today);
  return !pos.expired && pos.week < 3;
}

/** Longest side ≤ max, never enlarged, aspect kept. */
export function fitSize(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

/** Whole ANÁLISIS pipeline. The AI is optional: any failure still yields a plan (SPEC §7.4). */
export async function runAnalysisFlow(d: FlowDeps): Promise<FlowResult> {
  const { repo } = d; const stage = (i: number) => d.onStage?.(i);
  stage(0);
  const all = repo.getMeasurements(d.profileId); const cur = all.find((x) => x.id === d.measurementId);
  if (!cur) throw new Error('No se encontró la medición');
  const profile = repo.getProfile(d.profileId); if (!profile) throw new Error('No se encontró el perfil');
  stage(1);
  stage(2);
  const history = all.filter((x) => x.date < cur.date);
  stage(3);
  let report: Report | null = null; let aiError: string | undefined;
  try {
    const images = await d.getPhotos();
    if (!images) aiError = 'Las fotos de esta medición no están en este dispositivo, así que no se puede generar el informe.';
    else {
      const r = await d.ai({ profile, current: cur, history, images });
      if (r.ok) { report = r.report; repo.saveAnalysis({ measurementId: cur.id, profile: d.profileId, report: r.report, createdAt: new Date().toISOString() } satisfies Analysis); }
      else aiError = r.message;
    }
  } catch { aiError = 'Sin conexión: no se pudo generar el informe. Tus medidas sí quedaron guardadas.'; }
  stage(4);
  if (d.replace !== false) {
    const next = report ? applyReport(profile, report) : profile;
    if (report) repo.saveProfile(next);
    repo.saveProgram(generateProgram(next, d.today));
  }
  return { report, aiError, plan: { programStart: repo.getProgram(d.profileId)?.startDate ?? d.today } };
}
