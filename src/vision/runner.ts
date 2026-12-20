import { RepCounter, framing, type Frame } from './counter';
import type { RepConfig } from './exercises';
import { createPoseEngine, type PoseEngine } from './pose';
import { Perf } from './perf';
import { drawSkeleton } from './draw';
import type { LM } from './geometry';

export interface LiveState { frame: Frame; hint: string | null; fps: number; latencyMs: number; engine: string }
export interface Runner {
  counter: RepCounter; perf: Perf; startedAt: number;
  /** stops camera + model + loop at once; safe to call twice */
  stop(): { durationMs: number };
}

export class CameraError extends Error { constructor(readonly kind: 'denied' | 'none' | 'model', msg: string) { super(msg); } }

/** Opens the camera (front by default: you watch yourself), loads the on-device model and runs the loop. Nothing is uploaded or recorded. */
export async function startRunner(o: {
  cfg: RepConfig; base: string; video: HTMLVideoElement; canvas: HTMLCanvasElement; facing?: 'user' | 'environment';
  colors: { bone: string; joint: string; warn: string }; onState: (s: LiveState) => void;
}): Promise<Runner> {
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraError('none', 'Este navegador no permite usar la cámara.');
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: o.facing ?? 'user' }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }); }
  catch (e) { throw new CameraError((e as DOMException).name === 'NotAllowedError' ? 'denied' : 'none', 'No se pudo abrir la cámara.'); }
  let engine: PoseEngine;
  try { engine = await createPoseEngine(o.base); } catch (e) { stream.getTracks().forEach((t) => t.stop()); throw new CameraError('model', (e as Error).message); }

  const { video, canvas } = o; video.srcObject = stream; video.muted = true; video.playsInline = true; await video.play().catch(() => {});
  const ctx = canvas.getContext('2d')!; const counter = new RepCounter(o.cfg); const perf = new Perf();
  const mirror = (o.facing ?? 'user') === 'user';
  let alive = true, last = -1e9, lastVideoT = -1, lastTs = 0, hintLms: LM[] | null = null, raf = 0;
  const startedAt = performance.now();

  const step = () => {
    if (!alive) return; raf = requestAnimationFrame(step);
    const now = performance.now();
    if (video.readyState < 2 || video.currentTime === lastVideoT || !perf.due(now, last)) return;
    lastVideoT = video.currentTime; last = now;
    if (canvas.width !== video.videoWidth && video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
    const aspect = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 4 / 3;
    let lms: LM[] | null = null; const t0 = performance.now();
    try { lastTs = Math.max(lastTs + 1, Math.round(now)); lms = engine.detect(video, lastTs); } catch { lms = null; }
    perf.record(performance.now(), performance.now() - t0);
    const frame = counter.push(now, lms, aspect); hintLms = lms;
    drawSkeleton(ctx, lms, canvas.width, canvas.height, o.cfg.minVis, mirror, o.colors);
    const f = framing(hintLms, o.cfg);
    o.onState({ frame, hint: f.ok ? null : `No se ve: ${f.missing.join(', ')}`, fps: perf.fps, latencyMs: perf.avgLatency, engine: `${engine.model}/${engine.delegate}` });
  };
  raf = requestAnimationFrame(step);

  let stopped: { durationMs: number } | null = null;
  return {
    counter, perf, startedAt,
    stop() {
      if (stopped) return stopped;
      alive = false; cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; engine.close();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return (stopped = { durationMs: Math.round(performance.now() - startedAt) });
    },
  };
}
