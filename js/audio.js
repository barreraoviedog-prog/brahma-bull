// Short beeps (Web Audio) and Screen Wake Lock. Both need a user gesture first; we resume on the first click/key.

import { duckFor } from '../src/music/player';

let ctx = null;
export function unlock() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio available */ }
}

export function beep(freq = 880, ms = 120, vol = 0.12) {
  if (!ctx || ctx.state !== 'running') return;
  duckFor(ms + 250); // music to 30 % while the beep plays, then back
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + ms / 1000);
  } catch { /* ignore */ }
}
export const beepTick = () => beep(880, 110);
export const beepGo = () => beep(1320, 320, 0.15);

let lock = null;
export async function keepAwake(on) {
  try {
    if (on) lock = await navigator.wakeLock?.request('screen');
    else { await lock?.release(); lock = null; }
  } catch { /* not supported / denied: the TV may dim, nothing breaks */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && lock === null && window.__sessionActive) keepAwake(true);
});
