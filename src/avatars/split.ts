/** Splits a character sheet into its figures. `occupied[x]` = number of non-background pixels in column x. */
export interface Band { x0: number; x1: number } // x1 exclusive

/** Runs of occupied columns, merging gaps narrower than `minGap` (arms, weapons), dropping specks narrower than `minWidth`. */
export function findBands(occupied: ArrayLike<number>, minGap: number, minWidth: number): Band[] {
  const runs: Band[] = []; let start = -1;
  for (let x = 0; x <= occupied.length; x++) {
    const on = x < occupied.length && occupied[x] > 0;
    if (on && start < 0) start = x;
    if (!on && start >= 0) { runs.push({ x0: start, x1: x }); start = -1; }
  }
  const merged: Band[] = [];
  for (const r of runs) { const last = merged[merged.length - 1]; if (last && r.x0 - last.x1 < minGap) last.x1 = r.x1; else merged.push({ ...r }); }
  return merged.filter((b) => b.x1 - b.x0 >= minWidth);
}

/** Exactly `n` bands (left→right = frontal, lateral, trasera) or null. If more are found, the n widest are kept in order. */
export function splitSheet(occupied: ArrayLike<number>, n = 3): Band[] | null {
  const w = occupied.length; if (!w) return null;
  const bands = findBands(occupied, Math.max(2, Math.round(w * 0.01)), Math.max(4, Math.round(w * 0.04)));
  if (bands.length < n) return null;
  return [...bands].sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0)).slice(0, n).sort((a, b) => a.x0 - b.x0);
}
