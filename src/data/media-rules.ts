import MEDIA from './exercise-media.json';

/** An exercise is shown only with a real animation of at least this many distinct frames. */
export const MIN_FRAMES = 6;

/** True when the exercise has a licensed animation (video or GIF) with ≥ MIN_FRAMES real frames. The routine engine skips the rest. */
export function hasValidAnimation(id: string): boolean {
  const m = (MEDIA as Record<string, { video?: string; gif?: string | null; frameCount?: number }>)[id];
  return !!m && !!(m.video || m.gif) && (m.frameCount ?? 0) >= MIN_FRAMES;
}
