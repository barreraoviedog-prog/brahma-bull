/// <reference lib="webworker" />
import { analyzePhoto, type Detector } from './analyze';
import { createMediaPipeDetector } from './mediapipe';
import type { View } from './quality';

// Classic worker: MediaPipe loads its wasm loader with importScripts.
let det: Promise<Detector> | null = null;
self.onmessage = async (e: MessageEvent<{ id: number; base: string; bitmap: ImageBitmap; view: View }>) => {
  const { id, base, bitmap, view } = e.data;
  try {
    det ??= createMediaPipeDetector(base);
    const result = await analyzePhoto(await det, bitmap, view);
    bitmap.close();
    (self as unknown as Worker).postMessage({ id, result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: err instanceof Error ? err.message : 'error' });
  }
};
