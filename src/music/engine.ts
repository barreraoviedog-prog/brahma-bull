import { buildQueue, type Mode, type QFile, type Track } from './queue';
import { next as nextIdx, prev as prevIdx, saveResume } from './playerState';
import type { CacheEntry } from './cache';

export const CROSSFADE_MS = 1000;
export const DUCK_FACTOR = 0.3;
const SAVE_EVERY_MS = 5000;
const TICK_MS = 250;

export interface Sound {
  play(): void; pause(): void; stop(): void;
  seek(n?: number): number;
  volume(v?: number): number;
  fade(from: number, to: number, ms: number): void;
  duration(): number; playing(): boolean; unload(): void;
}
export interface PlayerSnapshot { mode: Mode | null; track: Track | null; playing: boolean; positionSec: number; durationSec: number; volume: number; shuffle: boolean; muted: boolean }
export interface PlayerEngine {
  start(mode: Mode): Promise<void>;
  play(): void; pause(): void; next(): void; prev(): void;
  /** If the browser blocked autoplay (no user gesture yet), start again — call it from the next tap. */
  resumeIfBlocked(): void;
  toggleShuffle(): void; toggleMute(): void; setVolume(v: number): void; seek(sec: number): void;
  duck(on: boolean): void;
  save(): void;
  snapshot(): PlayerSnapshot;
  onChange(cb: (s: PlayerSnapshot) => void): () => void;
}
export interface EngineDeps {
  cache: { list(): Promise<Pick<CacheEntry, 'id' | 'name' | 'profile'>[]>; getObjectUrl(id: string): Promise<string | null> };
  makeSound(url: string, onEnd: () => void): Sound;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(h: unknown): void;
  rng?: () => number;
}

export function createEngine(d: EngineDeps): PlayerEngine {
  let mode: Mode | null = null;
  let files: QFile[] = [];
  let queue: Track[] = [];
  let index = -1;
  let cur: Sound | null = null;
  let volume = 1;
  let ducked = false;
  let shuffle = true;
  let muted = false;
  let wantPlaying = false;
  let fading = false;
  let lastSave = 0;
  let timer: unknown = null;
  const listeners = new Set<(s: PlayerSnapshot) => void>();

  const eff = () => (muted ? 0 : volume * (ducked ? DUCK_FACTOR : 1));
  const snapshot = (): PlayerSnapshot => ({
    mode, track: queue[index] ?? null, playing: !!cur?.playing(), positionSec: cur ? Number(cur.seek()) || 0 : 0,
    durationSec: cur?.duration() ?? 0, volume, shuffle, muted,
  });
  const emit = () => { const s = snapshot(); listeners.forEach((l) => l(s)); };
  const persist = () => {
    const t = queue[index];
    if (mode && t && cur) saveResume(d.storage, mode, { trackId: t.id, positionSec: Number(cur.seek()) || 0 });
  };

  async function playIndex(i: number, startAt = 0, crossfade = false): Promise<void> {
    // Skip entries that are missing from the cache instead of failing the whole queue.
    for (let tries = 0; tries < queue.length; tries++, i = nextIdx(queue, i)) {
      const url = await d.cache.getObjectUrl(queue[i].id);
      if (!url) continue;
      const old = cur;
      index = i;
      const s = d.makeSound(url, () => { if (cur === s && !fading) goNext(); });
      cur = s;
      if (startAt) s.seek(startAt);
      if (crossfade && old) {
        old.fade(old.volume(), 0, CROSSFADE_MS);
        s.volume(0); s.play(); s.fade(0, eff(), CROSSFADE_MS);
        fading = true;
        setTimeout(() => { old.stop(); old.unload(); fading = false; s.volume(eff()); }, CROSSFADE_MS);
      } else {
        old?.stop(); old?.unload();
        s.volume(eff()); s.play();
      }
      wantPlaying = true;
      emit();
      return;
    }
    cur = null; index = -1; emit();
  }
  /** Playlist exhausted: mix it again (never the intro theme, never the song that just played first). */
  function reshuffle() {
    if (!mode) return;
    const body = buildQueue(mode, files, d.rng).filter((t) => !t.isTheme);
    if (!body.length) return; // only themes: they simply repeat
    const last = queue[index];
    if (body.length > 1 && body[0].id === last?.id) body.push(body.shift()!);
    queue = body; index = -1;
  }
  function goNext() {
    let n = nextIdx(queue, index);
    if (n < 0) return;
    if (n === 0 && queue.length > 1) { reshuffle(); n = 0; }
    void playIndex(n, 0, true);
  }

  function tick() {
    if (!cur || !cur.playing() || fading) return;
    const dur = cur.duration();
    const pos = Number(cur.seek()) || 0;
    if (dur > 0 && queue.length > 1 && dur - pos <= CROSSFADE_MS / 1000) goNext();
    const now = Date.now();
    if (now - lastSave >= SAVE_EVERY_MS) { lastSave = now; persist(); }
    emit();
  }

  return {
    async start(m) {
      mode = m;
      shuffle = true;
      files = (await d.cache.list()).map(({ id, name, profile }) => ({ id, name, profile }));
      queue = buildQueue(m, files, d.rng);
      cur?.stop(); cur?.unload(); cur = null; index = -1;
      if (!queue.length) { emit(); return; }
      await playIndex(0, 0); // always the intro theme first, from 0 s (a saved position once left it silent)
      timer ??= d.setInterval(tick, TICK_MS);
    },
    play() { if (cur) { cur.play(); wantPlaying = true; emit(); } },
    pause() { if (cur) { cur.pause(); wantPlaying = false; persist(); emit(); } },
    resumeIfBlocked() { if (cur && wantPlaying && !cur.playing()) { cur.play(); emit(); } },
    next() { if (queue.length) goNext(); },
    prev() { if (queue.length) void playIndex(prevIdx(queue, index, cur ? Number(cur.seek()) || 0 : 0), 0, true); },
    toggleShuffle() {
      if (!mode) return;
      shuffle = !shuffle;
      const curId = queue[index]?.id;
      queue = buildQueue(mode, files, shuffle ? d.rng : () => 0, shuffle);
      const i = queue.findIndex((t) => t.id === curId);
      if (i >= 0) index = i;
      emit();
    },
    toggleMute() { muted = !muted; if (!fading) cur?.volume(eff()); emit(); },
    setVolume(v) { volume = Math.min(1, Math.max(0, v)); cur?.volume(eff()); emit(); },
    seek(sec) { cur?.seek(sec); emit(); },
    duck(on) { ducked = on; if (!fading) cur?.volume(eff()); },
    save: persist,
    snapshot,
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
  };
}
