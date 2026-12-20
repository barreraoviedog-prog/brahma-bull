/** <ExerciseAnimator/>: drives frame layers (or a silhouette) with Motion; pose maths lives in cycle.ts. */
import { animate } from 'motion';
import { pose, seqIndex, REDUCED_FRAME } from './cycle';

type Controls = { pause(): void; play(): void; stop(): void };
let running: Controls[] = [];
let paused = false;

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function apply(root: HTMLElement, layers: HTMLElement[], phase: number) {
  const p = pose(phase);
  layers.forEach((el, i) => { el.style.opacity = String(p.opacity[i] ?? 0); });
  root.style.transform = `translateY(${p.y}px) scale(${p.scale})`;
}

export function stopAnimators() { running.forEach((c) => c.stop()); running = []; }
export function setAnimatorsPaused(on: boolean) { paused = on; running.forEach((c) => (on ? c.pause() : c.play())); }

/** Finds every `.anim[data-tempo]` (frames) and `.sil[data-tempo]` (generic silhouette) under `scope` and starts it. */
export function mountAnimators(scope: ParentNode) {
  stopAnimators();
  scope.querySelectorAll<HTMLElement>('[data-tempo]').forEach((el) => {
    const tempo = Number(el.dataset.tempo) || 3;
    const still = el.dataset.still === '1';
    const target = (el.querySelector('[data-body]') as HTMLElement | null) ?? el;
    const layers = [...el.querySelectorAll<HTMLElement>('img')];
    if (el.classList.contains('seq')) { // N real frames: flipbook
      const show = (v: number) => { const k = seqIndex(v, layers.length); layers.forEach((l, i) => { l.style.opacity = i === k ? '1' : '0'; }); };
      if (reduced() || still) { show(0.5); return; }
      const c = animate(0, 1, { duration: tempo, ease: 'linear', repeat: Infinity, onUpdate: show }) as unknown as Controls;
      if (paused) c.pause();
      running.push(c);
      return;
    }
    if (reduced()) {
      if (layers.length) layers.forEach((l, i) => { l.style.opacity = i === REDUCED_FRAME ? '1' : '0'; });
      el.classList.add('reduced');
      return;
    }
    if (still) { apply(target, layers, 0); return; }
    const c = animate(0, 1, { duration: tempo, ease: 'linear', repeat: Infinity, onUpdate: (v: number) => apply(target, layers, v) }) as unknown as Controls;
    if (paused) c.pause();
    running.push(c);
  });
}
