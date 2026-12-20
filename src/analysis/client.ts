import type { PhotoResult } from './analyze';
import type { View } from './quality';

let worker: Worker | null = null; let seq = 0;
const pending = new Map<number, { ok: (r: PhotoResult) => void; fail: (e: Error) => void }>();

/** Measures one photo in the worker. The bitmap is transferred (not copied) and closed there. */
export function measurePhoto(bitmap: ImageBitmap, view: View): Promise<PhotoResult> {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url)); // classic (see vite.config worker.format)
    worker.onmessage = (e: MessageEvent<{ id: number; result?: PhotoResult; error?: string }>) => {
      const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id);
      e.data.result ? p.ok(e.data.result) : p.fail(new Error(e.data.error ?? 'No se pudo medir la foto'));
    };
  }
  const id = ++seq; const base = new URL('./', document.baseURI).href;
  return new Promise((ok, fail) => { pending.set(id, { ok, fail }); worker!.postMessage({ id, base, bitmap, view }, [bitmap]); });
}
