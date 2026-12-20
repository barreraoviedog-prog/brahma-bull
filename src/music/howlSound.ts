import { Howl } from 'howler';
import type { Sound } from './engine';

export function makeHowlSound(url: string, onEnd: () => void): Sound {
  const h = new Howl({ src: [url], format: ['mp3', 'm4a'], html5: true, onend: onEnd });
  return {
    play: () => void h.play(),
    pause: () => void h.pause(),
    stop: () => void h.stop(),
    seek: (n?: number) => (typeof n === 'number' ? (h.seek(n), n) : Number(h.seek()) || 0),
    volume: (v?: number) => (typeof v === 'number' ? (h.volume(v), v) : Number(h.volume())),
    fade: (from, to, ms) => void h.fade(from, to, ms),
    duration: () => h.duration(),
    playing: () => h.playing(),
    unload: () => { h.unload(); if (url.startsWith('blob:')) URL.revokeObjectURL(url); },
  };
}
