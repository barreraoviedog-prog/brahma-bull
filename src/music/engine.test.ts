import { describe, it, expect, beforeEach } from 'vitest';
import { createEngine, CROSSFADE_MS, DUCK_FACTOR, type Sound, type EngineDeps } from './engine';
import type { QFile } from './queue';

class FakeSound implements Sound {
  vol = 1; pos = 0; dur = 100; isPlaying = false; fades: [number, number, number][] = []; stopped = false; unloaded = false;
  constructor(public url: string, public onEnd: () => void) {}
  play() { this.isPlaying = true; }
  pause() { this.isPlaying = false; }
  stop() { this.isPlaying = false; this.stopped = true; }
  seek(n?: number) { if (typeof n === 'number') this.pos = n; return this.pos; }
  volume(v?: number) { if (typeof v === 'number') this.vol = v; return this.vol; }
  fade(from: number, to: number, ms: number) { this.fades.push([from, to, ms]); this.vol = to; }
  duration() { return this.dur; }
  playing() { return this.isPlaying; }
  unload() { this.unloaded = true; }
}

const files: QFile[] = [
  { id: 'm0', name: 'tema-entrada.mp3', profile: 'memo' },
  { id: 'm1', name: 'uno.mp3', profile: 'memo' },
  { id: 'j0', name: 'tema-entrada.mp3', profile: 'jahziel' },
  { id: 'j1', name: 'dos.mp3', profile: 'jahziel' },
];
let sounds: FakeSound[]; let timers: (() => void)[]; let mem: Map<string, string>;
function deps(fs: QFile[] = files): EngineDeps {
  return {
    cache: { list: async () => fs.map((f) => ({ ...f, modifiedTime: 't', size: 1 })), getObjectUrl: async (id) => `blob:${id}` },
    makeSound: (url, onEnd) => { const s = new FakeSound(url, onEnd); sounds.push(s); return s; },
    storage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) },
    setInterval: (fn) => { timers.push(fn); return timers.length; },
    clearInterval: () => {},
    rng: () => 0,
  };
}
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const tick = (n = 1) => { for (let i = 0; i < n; i++) timers.forEach((t) => t()); };
beforeEach(() => { sounds = []; timers = []; mem = new Map(); });

describe('engine', () => {
  it('start(memo) reproduce primero el tema', async () => {
    const e = createEngine(deps());
    await e.start('memo');
    expect(sounds[0].url).toBe('blob:m0');
    expect(sounds[0].isPlaying).toBe(true);
    expect(e.snapshot().track?.isTheme).toBe(true);
  });
  it('al terminar una pista avanza con crossfade de 1000 ms', async () => {
    const e = createEngine(deps());
    await e.start('memo');
    sounds[0].pos = 100 - CROSSFADE_MS / 1000 + 0.1; // dentro de la ventana final
    tick(); await flush();
    expect(sounds).toHaveLength(2);
    expect(sounds[0].fades.at(-1)![2]).toBe(CROSSFADE_MS);
    expect(sounds[0].fades.at(-1)![1]).toBe(0);
    expect(sounds[1].fades[0]).toEqual([0, 1, CROSSFADE_MS]);
    expect(e.snapshot().track?.id).toBe('m1');
  });
  it('resumeIfBlocked reintenta si el navegador bloqueó el autoplay', async () => {
    const e = createEngine(deps());
    await e.start('memo');
    sounds[0].isPlaying = false; // el navegador rechazó play() fuera de un gesto
    e.resumeIfBlocked();
    expect(sounds[0].isPlaying).toBe(true);
  });
  it('resumeIfBlocked respeta una pausa hecha por el usuario', async () => {
    const e = createEngine(deps());
    await e.start('memo');
    e.pause();
    e.resumeIfBlocked();
    expect(sounds[0].isPlaying).toBe(false);
  });
  it('duck(true) baja a 30 % y duck(false) restablece', async () => {
    const e = createEngine(deps());
    await e.start('memo');
    e.setVolume(0.8);
    e.duck(true);
    expect(sounds[0].vol).toBeCloseTo(0.8 * DUCK_FACTOR);
    e.duck(false);
    expect(sounds[0].vol).toBeCloseTo(0.8);
  });
  it('cola vacía: start no lanza y no hay pista', async () => {
    const e = createEngine(deps([]));
    await e.start('memo');
    expect(e.snapshot().track).toBeNull();
    expect(sounds).toHaveLength(0);
    e.next(); e.prev(); e.play(); e.pause();
  });
  it('una sola canción: next() repite sin error', async () => {
    const e = createEngine(deps([files[0]]));
    await e.start('memo');
    e.next(); await flush();
    expect(e.snapshot().track?.id).toBe('m0');
  });
  it('guarda la posición al pausar y reanuda en ella', async () => {
    const e = createEngine(deps());
    await e.start('memo');
    e.next(); await flush(); // m1
    sounds[1].pos = 42;
    e.pause();
    const e2 = createEngine(deps());
    await e2.start('memo');
    expect(e2.snapshot().track?.id).toBe('m1');
    expect(sounds.at(-1)!.pos).toBe(42);
  });
  it('pareja: tema MEMO, luego tema JAHZIEL', async () => {
    const e = createEngine(deps());
    await e.start('pair');
    expect(e.snapshot().track?.id).toBe('m0');
    e.next(); await flush();
    expect(e.snapshot().track?.id).toBe('j0');
  });
  it('un archivo sin URL en la caché se salta', async () => {
    const d = deps();
    d.cache.getObjectUrl = async (id) => (id === 'm0' ? null : `blob:${id}`);
    const e = createEngine(d);
    await e.start('memo');
    expect(e.snapshot().track?.id).toBe('m1');
  });
});
