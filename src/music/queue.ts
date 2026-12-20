import { isAudioFile, type Profile } from './syncPlan';

export type Mode = Profile | 'pair';
export interface QFile { id: string; name: string; profile: Profile }
export interface Track { id: string; name: string; profile: Profile; isTheme: boolean; title: string }

const THEME = /^tema-entrada/i;

function titleOf(name: string, isTheme: boolean): string {
  if (isTheme) return 'Tema de entrada';
  return name.replace(/\.(mp3|m4a)$/i, '');
}

function toTrack(f: QFile, isTheme: boolean): Track {
  return { id: f.id, name: f.name, profile: f.profile, isTheme, title: titleOf(f.name, isTheme) };
}

function shuffleArr<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function splitTracks(files: QFile[]) {
  const themes: Record<Profile, Track | null> = { memo: null, jahziel: null };
  const playlist: Record<Profile, Track[]> = { memo: [], jahziel: [] };
  for (const p of ['memo', 'jahziel'] as Profile[]) {
    const own = files.filter((f) => f.profile === p && isAudioFile({ name: f.name, mimeType: '' }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const theme = own.find((f) => THEME.test(f.name));
    themes[p] = theme ? toTrack(theme, true) : null;
    playlist[p] = own.filter((f) => f !== theme).map((f) => toTrack(f, false));
  }
  return { themes, playlist };
}

export function buildQueue(mode: Mode, files: QFile[], rng: () => number = Math.random, doShuffle = true): Track[] {
  const { themes, playlist } = splitTracks(files);
  const shuffle = doShuffle ? shuffleArr : <T,>(a: T[], _r: () => number) => a.slice();
  if (mode === 'pair') {
    // Pair mode never plays entry themes: drop every tema-entrada* file, not just the first per folder.
    const songs = [...playlist.memo, ...playlist.jahziel].filter((t) => !THEME.test(t.name));
    return shuffle(songs, rng);
  }
  const head = themes[mode] ? [themes[mode] as Track] : [];
  return [...head, ...shuffle(playlist[mode], rng)];
}
