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

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const NOTE = '<svg viewBox="0 0 24 24"><path d="M9 18V6l10-2v12M9 18a3 3 0 11-3-3 3 3 0 013 3zm10-2a3 3 0 11-3-3 3 3 0 013 3z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';
const I = {
  play: '<svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M11 5v14l-9-7zM21 5v14l-9-7z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M13 5v14l9-7zM3 5v14l9-7z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

/** Builds the mini player (top bar pill, profile colours) inside `root`. Re-parenting `root` keeps its state. */
export function mountMusicPlayer(root: HTMLElement) {
  root.innerHTML = `<div class="mp">
    <span class="mp-ico">${NOTE}</span>
    <div class="mp-txt"><b class="mp-title">Sin música</b><span class="mp-sub">Sincroniza en Ajustes</span>
      <div class="mp-bar" data-m="seek"><i></i></div></div>
    <button class="mp-b" data-m="prev" aria-label="Anterior">${I.prev}</button>
    <button class="mp-b main" data-m="toggle" aria-label="Reproducir o pausar">${I.play}</button>
    <button class="mp-b" data-m="next" aria-label="Siguiente">${I.next}</button>
    <button class="mp-b sh" data-m="shuffle" aria-label="Aleatorio">${I.shuffle}</button>
    <input class="mp-vol" data-m="vol" type="range" min="0" max="1" step="0.05" aria-label="Volumen">
  </div>`;
  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const vol = $('.mp-vol') as HTMLInputElement;
  vol.value = String(engine.snapshot().volume);
  const paint = (s: PlayerSnapshot) => {
    const has = !!s.track;
    $('.mp-title').textContent = has ? s.track!.title : 'Sin música';
    $('.mp-sub').textContent = has ? `${s.track!.profile === 'memo' ? 'MEMO' : 'JAHZIEL'} · ${fmt(s.positionSec)} / ${fmt(s.durationSec)}` : 'Sincroniza en Ajustes';
    ($('.mp-bar i') as HTMLElement).style.width = s.durationSec ? `${(s.positionSec / s.durationSec) * 100}%` : '0%';
    $('[data-m=toggle]').innerHTML = s.playing ? I.pause : I.play;
    $('[data-m=shuffle]').classList.toggle('on', s.shuffle);
    root.classList.toggle('empty', !has);
    updateMediaSession(s);
  };
  engine.onChange(paint);
  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('[data-m]') as HTMLElement | null;
    if (!el) return;
    e.stopPropagation();
    const s = engine.snapshot();
    if (el.dataset.m === 'toggle') (s.playing ? engine.pause() : engine.play());
    else if (el.dataset.m === 'next') engine.next();
    else if (el.dataset.m === 'prev') engine.prev();
    else if (el.dataset.m === 'shuffle') engine.toggleShuffle();
    else if (el.dataset.m === 'seek' && s.durationSec) {
      const r = el.getBoundingClientRect();
      engine.seek(((e as MouseEvent).clientX - r.left) / r.width * s.durationSec);
    }
  });
  vol.addEventListener('input', () => engine.setVolume(Number(vol.value)));
  addEventListener('pagehide', () => engine.save());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') engine.save(); });
  setupMediaSessionHandlers();
  paint(engine.snapshot());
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
