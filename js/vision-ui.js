// BULL VISION screen: count squats / bicep curls with the camera. Everything runs on the device; nothing is uploaded.
import { VISION_EXERCISES, VISION_ORDER } from '../src/vision/exercises';
import { calibrate, loadCalibration, saveCalibration, clearCalibration } from '../src/vision/calibrate';
import { startRunner, CameraError } from '../src/vision/runner';
import { saveSession, listSessions, deleteSession, summarize, exportAll, importAll } from '../src/memory/db';
import { focusables, pick, isBack } from './nav.js';
import { beepGo } from './audio.js';

const PHASE = { listo: 'LISTO', bajando: 'BAJANDO', abajo: 'ABAJO', subiendo: 'SUBIENDO', 'sin-vista': 'NO TE VEO' };
const ORDER = VISION_ORDER;
const COLORS = { bone: '#FFFFFF', joint: '#FFD400', warn: '#ff6b6b' };

export function makeVision({ getProfile, esc, toast }) {
  let root = null, runner = null, view = 'menu', ex = null, live = null, manual = false, last = null, ending = false, keyH = null;

  const css = (n, f) => (root ? getComputedStyle(root).getPropertyValue(n).trim() || f : f);
  const base = () => import.meta.env.BASE_URL;
  const fmtMs = (ms) => (ms == null ? '—' : `${(ms / 1000).toFixed(1)} s`);
  const close = () => { shutdown(); root?.remove(); root = null; if (keyH) removeEventListener('keydown', keyH, true); keyH = null; };
  function shutdown() { try { runner?.stop(); } catch { /* ignore */ } runner = null; } // camera off immediately

  function open() {
    if (root) return;
    root = document.createElement('div'); root.id = 'vis-root'; root.dataset.theme = getProfile().theme;
    document.body.appendChild(root);
    root.addEventListener('click', (e) => { const el = e.target.closest('[data-vis]'); if (el) act(el.dataset.vis, el.dataset); });
    keyH = (e) => {
      const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
      if (isBack(e)) { e.preventDefault(); e.stopPropagation(); act('back'); return; }
      if (view === 'live' && (e.key === '+' || e.key === '=')) { act('adj', { d: '1' }); e.stopPropagation(); return; }
      if (view === 'live' && (e.key === '-' || e.key === '_')) { act('adj', { d: '-1' }); e.stopPropagation(); return; }
      if (dir) {
        e.preventDefault(); e.stopPropagation();
        const list = focusables(root), cur = document.activeElement;
        const nxt = list.includes(cur) ? pick(cur, list, dir) : list[0]; (nxt || list[0])?.focus();
      } else if (e.key === 'Enter') e.stopPropagation(); // native button click
    };
    addEventListener('keydown', keyH, true);
    go('menu');
  }

  async function go(v) {
    view = v; root.innerHTML = '';
    if (v === 'menu') {
      root.innerHTML = `<div class="vis-box"><h1 class="t">CONTAR CON CÁMARA</h1>
        <p class="vis-note">La cámara solo cuenta tus repeticiones. El video se procesa aquí, en este dispositivo: no se graba ni se sube. Puede equivocarse: tú corriges con + y −.</p>
        <div class="vis-row">${ORDER.map((id, i) => `<button class="bigbtn t sm ${i ? '' : 'primary'}" data-f data-vis="prep" data-ex="${id}" ${i ? '' : 'data-autofocus'}>${VISION_EXERCISES[id].label.toUpperCase()}</button>`).join('')}</div>
        <div class="vis-row"><button class="smallbtn" data-f data-vis="history">Mis resultados</button><button class="smallbtn" data-f data-vis="back">Volver</button></div></div>`;
      root.querySelector('[data-autofocus]').focus();
    } else if (v === 'prep') {
      const c = loadCalibration(ex, getProfile().id), cal = c !== ex;
      root.innerHTML = `<div class="vis-box"><h1 class="t">${esc(ex.label.toUpperCase())}</h1>
        <p class="vis-note">Pon el celular o la cámara: ${esc(ex.tip)}<br>${cal ? 'Usando tu calibración.' : 'Usando valores generales; calibrar mejora el conteo.'}</p>
        <div class="vis-row"><button class="bigbtn t primary sm" data-f data-vis="start" data-ex="${ex.id}" data-autofocus>EMPEZAR</button><button class="smallbtn" data-f data-vis="manual" data-ex="${ex.id}">Sin cámara</button>${cal ? `<button class="smallbtn" data-f data-vis="uncal">Borrar calibración</button>` : ''}<button class="smallbtn" data-f data-vis="menu">Atrás</button></div></div>`;
      root.querySelector('[data-autofocus]').focus();
    } else if (v === 'history') await history();
    else if (v === 'summary') summary();
  }

  async function start(id, isManual) {
    ex = loadCalibration(VISION_EXERCISES[id], getProfile().id); manual = isManual; live = { reps: 0, partials: 0, phase: 'listo', conf: 0, hint: null, fps: 0, lat: 0, eng: '' }; ending = false; view = 'live';
    root.innerHTML = `<video playsinline muted></video><canvas class="vis-cv"></canvas>
      <div class="vis-hud"><div class="vis-ex t">${esc(ex.label.toUpperCase())}</div><div class="vis-n t" id="v-n">0</div><div class="vis-ph t" id="v-ph">${manual ? 'MANUAL' : 'PREPARANDO…'}</div><div class="vis-hint" id="v-hint"></div><div class="vis-stat" id="v-stat"></div></div>
      <div class="vis-bar"><button class="bigbtn t sm" data-f data-vis="adj" data-d="-1" aria-label="Quitar una">− 1</button><button class="bigbtn t sm primary" data-f data-vis="adj" data-d="1" aria-label="Sumar una" data-autofocus>+ 1</button><button class="bigbtn t sm" data-f data-vis="end">TERMINAR</button>${manual ? '' : '<button class="smallbtn" data-f data-vis="cal">Calibrar</button>'}</div><div class="vis-cal t" id="v-cal"></div>`;
    root.querySelector('[data-autofocus]').focus();
    if (manual) { root.querySelector('video').hidden = true; return; }
    try {
      runner = await startRunner({
        cfg: ex, base: base(), video: root.querySelector('video'), canvas: root.querySelector('canvas'), colors: { bone: css('--num', COLORS.bone), joint: COLORS.joint, warn: COLORS.warn },
        onState: (s) => { const before = live.reps; live = { angle: s.frame.angle, reps: s.frame.reps, partials: s.frame.partials, phase: s.frame.phase, conf: s.frame.confidence, hint: s.hint, fps: s.fps, lat: s.latencyMs, eng: s.engine }; paint(); if (live.reps > before) beepGo(); },
      });
    } catch (e) {
      const kind = e instanceof CameraError ? e.kind : 'model';
      toast(kind === 'denied' ? 'La cámara está bloqueada. Permítela en el navegador o cuenta sin cámara.' : kind === 'none' ? 'No hay cámara disponible. Cuenta sin cámara.' : 'No se pudo cargar el reconocimiento. Cuenta sin cámara.');
      manual = true; root.querySelector('video').hidden = true; const ph = root.querySelector('#v-ph'); if (ph) ph.textContent = 'SIN CÁMARA · MANUAL';
    }
  }

  function paint() {
    if (!root || view !== 'live') return;
    const $ = (id) => root.querySelector(id);
    $('#v-n').textContent = live.reps; $('#v-ph').textContent = PHASE[live.phase] ?? '';
    $('#v-hint').textContent = live.hint ?? '';
    $('#v-stat').textContent = `confianza ${(live.conf * 100).toFixed(0)} % · ${live.fps.toFixed(0)} fps · ${live.lat.toFixed(0)} ms · ${live.eng}${live.partials ? ` · parciales ${live.partials}` : ''}`;
  }

  /** Two 3-second captures of the person's own poses → personal thresholds (kept only on this device). */
  async function calibrateFlow() {
    if (!runner || calibrating) return; calibrating = true;
    const box = root.querySelector('#v-cal'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const grab = async (msg) => { const out = []; for (let n = 3; n > 0; n--) { box.textContent = `${msg} · ${n}`; await wait(1000); } const t0 = performance.now(); while (performance.now() - t0 < 2500 && root && runner) { if (live.angle != null && live.conf > 0.5) out.push(live.angle); box.textContent = `${msg} · MANTÉN`; await wait(80); } return out; };
    const rest = await grab('Quédate en la posición inicial');
    const effort = root && runner ? await grab('Ahora llega al punto más profundo o contraído') : [];
    const c = root && runner ? calibrate(ex, rest, effort) : null;
    if (root) { if (c) { saveCalibration(c, getProfile().id); ex = c; runner.counter.setConfig(c); box.textContent = 'Calibrado'; toast('Calibración guardada en este dispositivo'); } else { box.textContent = 'No se pudo calibrar: no se vio bien el movimiento'; } setTimeout(() => { if (box) box.textContent = ''; }, 2500); }
    calibrating = false;
  }
  let calibrating = false;

  function adj(d) {
    const n = Number(d);
    if (runner) { runner.counter.adjust(n); live.reps = runner.counter.total; } else live.reps = Math.max(0, live.reps + n);
    paint();
  }

  async function end() {
    if (ending) return; ending = true;
    const c = runner?.counter; const { durationMs } = runner ? runner.stop() : { durationMs: 0 }; const perf = runner?.perf; runner = null; // camera off before anything else
    const auto = c ? c.autoReps : 0;
    const finalReps = c ? c.total : live.reps;
    const rec = {
      profile: getProfile().id, date: new Date().toISOString(), exercise: ex.id, reps: finalReps, autoReps: auto, manualAdjust: c ? c.manual : finalReps,
      partials: c ? c.partials : 0, durations: c ? c.reps.map((r) => r.durationMs) : [], avgRepMs: c && c.reps.length ? Math.round(c.reps.reduce((a, r) => a + r.durationMs, 0) / c.reps.length) : null,
      avgConfidence: c ? Number(c.avgConfidence.toFixed(3)) : 0, durationMs, source: c ? 'camera' : 'manual', fps: perf ? Number(perf.fps.toFixed(1)) : null, latencyMs: perf ? Number(perf.avgLatency.toFixed(1)) : null,
    };
    try { last = await saveSession(rec); } catch { last = { ...rec, id: '' }; toast('No se pudo guardar el resultado en este dispositivo.'); }
    go('summary');
  }

  function summary() {
    const r = last;
    root.innerHTML = `<div class="vis-box"><h1 class="t">${esc(VISION_EXERCISES[r.exercise].label.toUpperCase())}</h1>
      <div class="vis-big t">${r.reps}</div><p class="vis-note">repeticiones${r.source === 'camera' ? ` · contadas por cámara: ${r.autoReps} · corrección manual: ${r.manualAdjust >= 0 ? '+' : ''}${r.manualAdjust}` : ' · conteo manual'}</p>
      <p class="vis-note">${r.partials ? `Repeticiones a medias (no cuentan): ${r.partials} · ` : ''}Tiempo por repetición: ${fmtMs(r.avgRepMs)} · Confianza: ${r.source === 'camera' ? Math.round(r.avgConfidence * 100) + ' %' : '—'}</p>
      <div class="vis-row"><button class="bigbtn t primary" data-f data-vis="again" data-ex="${r.exercise}" data-autofocus>OTRA SERIE</button><button class="bigbtn t" data-f data-vis="history">MIS RESULTADOS</button><button class="smallbtn" data-f data-vis="menu">Menú</button><button class="smallbtn" data-f data-vis="close">Cerrar</button></div></div>`;
    root.querySelector('[data-autofocus]').focus();
  }

  async function history() {
    const rows = await listSessions(getProfile().id);
    const sums = ORDER.map((id) => [id, summarize(rows.filter((r) => r.exercise === id))]);
    root.innerHTML = `<div class="vis-box"><h1 class="t">MIS RESULTADOS · ${esc(getProfile().name)}</h1>
      <div class="vis-sum">${sums.map(([id, s]) => `<div><b class="t">${esc(VISION_EXERCISES[id].label.toUpperCase())}</b><span>${s.sessions} series · mejor ${s.best || '—'} · total ${s.totalReps}</span></div>`).join('')}</div>
      <div class="vis-list">${rows.length ? rows.slice(0, 8).map((r) => `<div class="vis-r"><span>${esc(new Date(r.date).toLocaleDateString('es-CL', { day: '2-digit', month: 'short' }))}</span><span>${esc(VISION_EXERCISES[r.exercise].label)}</span><b class="t">${r.reps}</b><span>${r.source === 'camera' ? 'cámara' : 'manual'}</span><button class="smallbtn" data-f data-vis="del" data-id="${esc(r.id)}" aria-label="Borrar resultado">✕</button></div>`).join('') : '<p class="vis-note">Aún no hay resultados. Cuenta tu primera serie.</p>'}</div>
      <div class="vis-row"><button class="bigbtn t primary sm" data-f data-vis="menu" data-autofocus>CONTAR</button><button class="smallbtn" data-f data-vis="export">Exportar copia</button><button class="smallbtn" data-f data-vis="import">Importar copia</button><button class="smallbtn" data-f data-vis="close">Cerrar</button></div></div>`;
    root.querySelector('[data-autofocus]').focus();
  }

  async function act(a, d = {}) {
    if (!root) return;
    if (a === 'back') { if (view === 'live') { await end(); return; } if (view === 'menu') close(); else go('menu'); }
    else if (a === 'prep') { ex = VISION_EXERCISES[d.ex]; go('prep'); }
    else if (a === 'uncal') { clearCalibration(ex, getProfile().id); toast('Calibración borrada'); go('prep'); }
    else if (a === 'cal') calibrateFlow();
    else if (a === 'start') start(d.ex, false);
    else if (a === 'manual') start(d.ex, true);
    else if (a === 'again') start(d.ex, false);
    else if (a === 'adj') adj(d.d);
    else if (a === 'end') end();
    else if (a === 'menu') go('menu');
    else if (a === 'history') go('history');
    else if (a === 'del') { await deleteSession(d.id); history(); }
    else if (a === 'export') {
      const url = URL.createObjectURL(new Blob([await exportAll(getProfile().id)], { type: 'application/json' }));
      const l = document.createElement('a'); l.href = url; l.download = `brhama-bull-${getProfile().id}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } else if (a === 'import') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json';
      inp.onchange = async () => { const f = inp.files?.[0]; if (!f) return; try { const r = await importAll(await f.text()); toast(`Importados ${r.added}, repetidos ${r.skipped}`); history(); } catch (e) { toast(e.message); } };
      inp.click();
    } else if (a === 'close') close();
  }

  return { open, close, isOpen: () => !!root, shutdown };
}
