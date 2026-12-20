/// <reference lib="webworker" />
import { analyzePhoto, type Detector } from './analyze';
import { createMediaPipeDetector } from './mediapipe';
import type { View } from './quality';

// Classic worker: MediaPipe loads its wasm loader with importScripts.
let det: Promise<Detector> | null = null;
self.onmessage = async (e: MessageEvent<{ id: number; base: string; bitmap: ImageBitmap; view: View; op?: 'detect' }>) => {
  const { id, base, bitmap, view, op } = e.data;
  try {
    det ??= createMediaPipeDetector(base);
    if (op === 'detect') { // raw landmarks + person mask, for drawing the Resultado photo (no verdict, no metrics)
      const d = await (await det).detect(bitmap); bitmap.close();
      (self as unknown as Worker).postMessage({ id, raw: { landmarks: d.landmarks, mask: d.mask } }, [d.mask.data.buffer]);
      return;
    }
    const result = await analyzePhoto(await det, bitmap, view);
    bitmap.close();
    (self as unknown as Worker).postMessage({ id, result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: err instanceof Error ? err.message : 'error' });
  }
};
