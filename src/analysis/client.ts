import type { PhotoResult } from './analyze';
import type { View } from './quality';
import type { Raw } from './overlay';

let worker: Worker | null = null; let seq = 0;
const pending = new Map<number, { ok: (r: any) => void; fail: (e: Error) => void }>();

/** Measures one photo in the worker. The bitmap is transferred (not copied) and closed there. */
function ensureWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url)); // classic (see vite.config worker.format)
    worker.onmessage = (e: MessageEvent<{ id: number; result?: PhotoResult; raw?: Raw; error?: string }>) => {
      const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id);
      const v = e.data.result ?? e.data.raw; v ? p.ok(v) : p.fail(new Error(e.data.error ?? 'No se pudo medir la foto'));
    };
  }
  return worker;
}
export function measurePhoto(bitmap: ImageBitmap, view: View): Promise<PhotoResult> {
  const w = ensureWorker(); const id = ++seq; const base = new URL('./', document.baseURI).href;
  return new Promise((ok, fail) => { pending.set(id, { ok, fail }); w.postMessage({ id, base, bitmap, view }, [bitmap]); });
}
/** Landmarks and person mask of one stored photo (to draw the Resultado overlay). Rejects if no person is found. */
export function detectRaw(bitmap: ImageBitmap, view: View): Promise<Raw> {
  const w = ensureWorker(); const id = ++seq; const base = new URL('./', document.baseURI).href;
  return new Promise((ok, fail) => { pending.set(id, { ok: (r: Raw) => (r.landmarks.length ? ok(r) : fail(new Error('No se detectó a una persona en la foto'))), fail }); w.postMessage({ id, base, bitmap, view, op: 'detect' }, [bitmap]); });
}
