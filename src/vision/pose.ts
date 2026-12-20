import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { LM } from './geometry';

export interface PoseEngine { detect(video: HTMLVideoElement, tsMs: number): LM[] | null; delegate: 'GPU' | 'CPU'; model: 'lite' | 'full'; close(): void }

/**
 * Real-time Pose Landmarker (VIDEO mode, 1 person, no masks), running on the device: no frame is ever sent anywhere.
 * Tries lite+GPU, then lite+CPU, then full+CPU. Assets come from the app itself (works offline).
 */
export async function createPoseEngine(base: string): Promise<PoseEngine> {
  const fileset = await FilesetResolver.forVisionTasks(`${base}mediapipe`);
  const attempts: Array<['lite' | 'full', 'GPU' | 'CPU']> = [['lite', 'GPU'], ['lite', 'CPU'], ['full', 'CPU']];
  let lastErr: unknown;
  for (const [model, delegate] of attempts) {
    try {
      const lm = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}models/pose_landmarker_${model}.task`, delegate },
        runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: false,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      return {
        model, delegate,
        detect(video, tsMs) {
          const r = lm.detectForVideo(video, tsMs);
          const p = r.landmarks[0]; return p ? p.map((q) => ({ x: q.x, y: q.y, visibility: q.visibility })) : null;
        },
        close() { try { lm.close(); } catch { /* already closed */ } },
      };
    } catch (e) { lastErr = e; }
  }
  throw new Error(`No se pudo iniciar el reconocimiento de pose: ${(lastErr as Error)?.message ?? lastErr}`);
}
