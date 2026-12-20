import { frontMetrics, sideMetrics, type FrontMetrics, type Landmark, type Mask, type SideMetrics } from './metrics';
import { validatePhoto, type Verdict, type View } from './quality';

/** What the pose model gives us for one photo. Implemented by MediaPipe in the worker; faked in tests. */
export interface Detector { detect(img: ImageBitmap): Promise<{ persons: number; landmarks: Landmark[]; mask: Mask }> }
export interface PhotoResult { view: View; verdict: Verdict; front: FrontMetrics | null; side: SideMetrics | null }

/** Validate, then measure. A rejected photo yields no metrics at all. */
export async function analyzePhoto(det: Detector, img: ImageBitmap, view: View): Promise<PhotoResult> {
  const d = await det.detect(img);
  const verdict = validatePhoto({ ...d, view });
  if (!verdict.ok) return { view, verdict, front: null, side: null };
  return view === 'side'
    ? { view, verdict, front: null, side: sideMetrics(d.mask, d.landmarks) }
    : { view, verdict, front: frontMetrics(d.mask, d.landmarks), side: null };
}
