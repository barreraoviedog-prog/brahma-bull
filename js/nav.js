// Spatial navigation for remote / keyboard (arrows + Enter + Back).
// Phase F2 uses this small in-house version; the spec's Norigin library comes with the React/Vite build.

const FOCUSABLE = '[data-f]:not([disabled])';
const visible = (el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && !el.closest('[hidden]');
};

export function focusables(scope = document) {
  return [...scope.querySelectorAll(FOCUSABLE)].filter(visible);
}

function center(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
}

/** Pick the nearest focusable in a direction. */
export function pick(from, list, dir) {
  const a = center(from);
  let best = null;
  let bestScore = Infinity;
  for (const el of list) {
    if (el === from) continue;
    const b = center(el);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const main = { left: -dx, right: dx, up: -dy, down: dy }[dir];
    if (main <= 4) continue;
    const cross = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    const score = main + cross * 2.5;
    if (score < bestScore) { best = el; bestScore = score; }
  }
  return best;
}

export function move(dir, scope = document) {
  const list = focusables(scope);
  if (!list.length) return;
  const cur = document.activeElement?.matches?.(FOCUSABLE) ? document.activeElement : null;
  if (!cur) { list[0].focus(); return; }
  const next = pick(cur, list, dir);
  if (next) next.focus();
}

export const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
};
export const isBack = (e) => e.key === 'Escape' || e.key === 'Backspace' || e.key === 'BrowserBack' || e.keyCode === 10009; // 10009 = Tizen back
