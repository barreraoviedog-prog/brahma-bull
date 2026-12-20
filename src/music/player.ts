/** MusicPlayer: one engine for the whole app, mounted at the root (outside screen rendering) so music never cuts between screens. */
import { createEngine, type PlayerSnapshot } from './engine';
import { createAudioCache } from './cache';
import { makeHowlSound } from './howlSound';
import type { Mode } from './queue';

export const cache = createAudioCache();
export const engine = createEngine({
  cache, makeSound: makeHowlSound, storage: localStorage,
  setInterval: (fn, ms) => window.setInterval(fn, ms), clearInterval: (h) => window.clearInterval(h as number),
});

let duckTimer: number | undefined;
/** Lower the music to 30 % while a beep plays, then restore. */
export function duckFor(ms: number) {
  engine.duck(true);
  clearTimeout(duckTimer);
  duckTimer = window.setTimeout(() => engine.duck(false), ms);
}

/** Starts the profile's music (call from a click: that gesture unlocks autoplay). No cache ⇒ silent, beeps only. */
export async function startMusic(mode: Mode) {
  try { await engine.start(mode); } catch (e) { console.warn('[music] no se pudo iniciar', e); }
}

const I = {
  home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8M5.5 9.5V20h5v-6h3v6h5V9.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  cast: '<svg viewBox="0 0 24 24"><path d="M3 8V6a2 2 0 012-2h14a2 2 0 012 2v12a2 2 0 01-2 2h-6M3 12a8 8 0 018 8M3 16a4 4 0 014 4M3 20h.01" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

/** Builds the mini player (top bar pill, profile colours) inside `root`. Re-parenting `root` keeps its state. */
export interface PlayerHooks { onHome?: () => void; onCast?: () => void }

let toastTimer: number | undefined;
/** 3 s notice (title of the song that just started, mute, …). Lives outside the scaled stage so it never gets re-rendered away. */
export function songToast(text: string, ms = 3000) {
  let el = document.getElementById('song-toast');
  if (!el) { el = document.createElement('div'); el.id = 'song-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove('show'), ms);
}

/** No player bar: music is automatic and shuffled. Only the home and cast buttons remain, plus keys M (mute) and N (next). */
export function mountMusicPlayer(root: HTMLElement, hooks: PlayerHooks = {}) {
  root.innerHTML = `<div class="mp tools">
    <button class="mp-b tool home" data-m="home" aria-label="Menú de inicio" title="Menú de inicio">${I.home}</button>
    <button class="mp-b tool" data-m="cast" aria-label="Proyectar en la TV" title="Proyectar en la TV">${I.cast}</button>
  </div>`;
  let lastId: string | undefined;
  engine.onChange((s) => {
    if (s.track && s.track.id !== lastId) {
      lastId = s.track.id;
      songToast(`♪ ${s.track.title}${s.track.isTheme ? '' : ` · ${s.track.profile === 'memo' ? 'MEMO' : 'JAHZIEL'}`}`);
    }
    updateMediaSession(s);
  });
  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('[data-m]') as HTMLElement | null;
    if (!el) return;
    e.stopPropagation();
    if (el.dataset.m === 'home') hooks.onHome?.();
    else if (el.dataset.m === 'cast') hooks.onCast?.();
  });
  // Phones block autoplay when playback starts after an await: retry on the first tap.
  const retry = () => engine.resumeIfBlocked();
  document.addEventListener('pointerdown', retry, true);
  document.addEventListener('keydown', (e) => {
    retry();
    const t = e.target as HTMLElement | null;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'm' || e.key === 'M') { engine.toggleMute(); songToast(engine.snapshot().muted ? '🔇 Música silenciada' : '🔊 Música activada', 1500); }
    else if (e.key === 'n' || e.key === 'N') engine.next();
  }, true);
  addEventListener('pagehide', () => engine.save());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') engine.save(); });
  setupMediaSessionHandlers();
}

function setupMediaSessionHandlers() {
  const ms = navigator.mediaSession;
  if (!ms) return;
  const set = (a: MediaSessionAction, fn: MediaSessionActionHandler) => { try { ms.setActionHandler(a, fn); } catch { /* unsupported */ } };
  set('play', () => engine.play());
  set('pause', () => engine.pause());
  set('nexttrack', () => engine.next());
  set('previoustrack', () => engine.prev());
  set('seekto', (d) => { if (d.seekTime != null) engine.seek(d.seekTime); });
}

let lastMetaId: string | undefined;
function updateMediaSession(s: PlayerSnapshot) {
  const ms = navigator.mediaSession;
  if (!ms || typeof MediaMetadata === 'undefined') return;
  ms.playbackState = s.track ? (s.playing ? 'playing' : 'paused') : 'none';
  if (s.track && s.track.id !== lastMetaId) {
    lastMetaId = s.track.id;
    ms.metadata = new MediaMetadata({
      title: s.track.title, artist: s.track.profile === 'memo' ? 'MEMO' : 'JAHZIEL', album: 'BRHAMA BULL',
      artwork: [{ src: 'assets/brand/logo.png', sizes: '512x512', type: 'image/png' }],
    });
  }
}
