import MEDIA from './exercise-media.json';
import { MIN_FRAMES } from './media-rules';

export type Gender = 'female' | 'male';
export interface Clip { video?: string; webp?: string; thumb?: string; frameCount: number; webpFrames?: number }
export interface MediaEntry extends Clip { gender?: Gender; female?: Clip; [k: string]: unknown }
export interface Pick { clip: Clip; variant: Gender; wantedFemaleButMale: boolean }

/** JAHZIEL gets the female demonstrator first; MEMO the male one. */
export const genderOf = (profile?: string): Gender => (profile === 'jahziel' ? 'female' : 'male');

const valid = (c?: Clip | null): c is Clip => !!c && !!(c.video || c.webp) && (c.frameCount ?? 0) >= MIN_FRAMES;

/** Media for an exercise and profile. If the preferred (female) version does not exist, the male one is used and flagged for the report. */
export function clipFor(id: string, profile?: string, table: Record<string, MediaEntry> = MEDIA as unknown as Record<string, MediaEntry>): Pick | null {
  const e = table[id]; if (!e) return null;
  const want = genderOf(profile);
  if (want === 'female' && valid(e.female)) return { clip: e.female, variant: 'female', wantedFemaleButMale: false };
  if (!valid(e)) return null;
  return { clip: e, variant: 'male', wantedFemaleButMale: want === 'female' };
}
