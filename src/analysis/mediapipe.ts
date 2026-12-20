import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Detector } from './analyze';

/**
 * MediaPipe Pose Landmarker (full), IMAGE mode, with the person mask. Assets are served by the app itself (works offline).
 * GPU delegate first: with tasks-vision 1.5.0 the CPU delegate aborts the whole wasm module ("image_frame.cc Check failed:
 * 1 == ChannelSize()") as soon as segmentation masks are requested. CPU stays only as a fallback if the GPU cannot start.
 */
export async function createMediaPipeDetector(base: string): Promise<Detector> {
  const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe`);
  const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: `${base}models/pose_landmarker_full.task`, delegate },
    runningMode: 'IMAGE', numPoses: 2, outputSegmentationMasks: true,
  });
  let model: PoseLandmarker; let usedGpu = true;
  try { model = await make('GPU'); } catch { usedGpu = false; model = await make('CPU'); }
  return {
    async detect(img) {
      let r;
      try { r = model.detect(img); } catch (e) { if (!usedGpu) throw e; usedGpu = false; model = await make('CPU'); r = model.detect(img); }
      const persons = r.landmarks.length;
      if (!persons) return { persons: 0, landmarks: [], mask: { w: 0, h: 0, data: new Uint8Array(0) } };
      const m = r.segmentationMasks?.[0];
      const w = img.width, h = img.height; const data = new Uint8Array(w * h);
      if (m) { const f = m.getAsFloat32Array(); for (let i = 0; i < data.length && i < f.length; i++) data[i] = f[i] > 0.5 ? 1 : 0; m.close(); }
      return { persons, landmarks: r.landmarks[0].map((p) => ({ x: p.x, y: p.y, visibility: p.visibility })), mask: { w, h, data } };
    },
  };
}
