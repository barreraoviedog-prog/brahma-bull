import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Detector } from './analyze';

/** MediaPipe Pose Landmarker (full), IMAGE mode, with the person mask. Assets are served by the app itself (works offline). */
export async function createMediaPipeDetector(base: string): Promise<Detector> {
  const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe`);
  const model = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: `${base}models/pose_landmarker_full.task`, delegate: 'CPU' },
    runningMode: 'IMAGE', numPoses: 2, outputSegmentationMasks: true,
  });
  return {
    async detect(img) {
      const r = model.detect(img);
      const persons = r.landmarks.length;
      if (!persons) return { persons: 0, landmarks: [], mask: { w: 0, h: 0, data: new Uint8Array(0) } };
      const m = r.segmentationMasks?.[0];
      const w = img.width, h = img.height; const data = new Uint8Array(w * h);
      if (m) { const f = m.getAsFloat32Array(); for (let i = 0; i < data.length && i < f.length; i++) data[i] = f[i] > 0.5 ? 1 : 0; m.close(); }
      return { persons, landmarks: r.landmarks[0].map((p) => ({ x: p.x, y: p.y, visibility: p.visibility })), mask: { w, h, data } };
    },
  };
}
