import qrcode from 'qrcode-generator';
import { measurePhoto, detectRaw } from '../src/analysis/client';
import { drawResult } from '../src/analysis/draw';
import { measurePosture, frontPosture, sidePosture, zoneRanking } from '../src/analysis/overlay';
import { EXERCISES } from '../src/engine/exercises';
import { buildMeasurement, evolution, weekLabels } from '../src/analysis/evolution';
import { photos } from '../src/analysis/photos';
import { beepTick } from './audio.js';
import { CAM_KEY, normalizeCamSecs, countdownSteps } from '../src/camera/timer';
import { runAnalysisFlow, needsReplaceConfirm, STAGES } from '../src/analysis/flow';
import { shrinkToBase64 } from '../src/analysis/shrink';
import { DAYS } from '../src/engine/calendar';

const VIEWS = [['front', 'FRONTAL'], ['side', 'LATERAL'], ['back', 'TRASERA']];
const fmtV = (v) => (v == null ? '—' : v.toLocaleString('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const fmtP = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('es-CL', { maximumFractionDigits: 1 })} %`);
const longDate = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });

/** Progreso (SPEC §3.3): Nueva medición, Mi evolución. Photos stay on the device; only relative numbers are saved/synced. */
export function makeProgress({ S, repo, render, esc, toast, today, PROFILES, silhouette, stage, afterSave, pick, analyzeAi, cloudOn }) {
  const urls = new Set();
  const track = (u) => { urls.add(u); return u; };
  const freeShots = () => { for (const v of VIEWS) { const u = S.meas?.shots[v[0]]?.url; if (u) { URL.revokeObjectURL(u); urls.delete(u); } } };
  const prof = () => S.profile;
  const list = () => repo.getMeasurements(prof().id);

  const qrSvg = (text) => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); };
  const spark = (vals) => {
    const v = vals.filter((x) => x != null); if (v.length < 2) return '';
    const lo = Math.min(...v); const hi = Math.max(...v); const r = hi - lo || 1;
    const pts = vals.map((x, i) => (x == null ? null : `${(i / (vals.length - 1)) * 200},${46 - ((x - lo) / r) * 40}`)).filter(Boolean).join(' ');
    return `<svg class="spark" viewBox="0 0 200 52"><polyline points="${pts}" fill="none" stroke="var(--num)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };


  /* ----- Resultado: ranking, posture and muscle panels ----- */
  const HALL = { hombros_desnivelados: 'Hombros desnivelados', pelvis_desnivelada: 'Pelvis desnivelada', cabeza_adelantada: 'Cabeza adelantada', hombros_redondeados: 'Hombros redondeados', hiperlordosis_lumbar: 'Hiperlordosis lumbar (aparente)', rodillas_hacia_adentro: 'Rodillas hacia adentro' };
  const SEVR = { marcada: 3, moderada: 2, leve: 1 };
  const pts = (v) => (v == null ? '' : v === 0 ? '= sin cambio' : `${v > 0 ? '▲ +' : '▼ −'}${Math.abs(Math.round(v))}`);
  function rankHtml(id, rep) {
    const ms = list(); const at = ms.findIndex((x) => x.id === id);
    const withLevels = ms.slice(0, Math.max(at, 0)).map((m) => repo.getAnalysis(m.id)?.report?.zonas).filter((z) => z?.some((x) => x.nivel_relativo != null));
    const prev = withLevels[withLevels.length - 1] ?? null; const base = withLevels[0] ?? null;
    return `<div class="rk">${zoneRanking(rep.zonas, prev, base).map((r) => `<div class="rk-r"><b>${esc(r.zona)}</b><span class="rk-bar"><i class="${r.nivel >= 66 ? 'hi' : r.nivel >= 33 ? 'mid' : ''}" style="width:${r.nivel}%"></i></span><em>${r.nivel}</em>
      <small>${r.vsPrev === 0 && (r.vsBase === 0 || r.vsBase == null) ? '= sin cambios' : `<span class="${r.vsPrev < 0 ? 'good' : r.vsPrev > 0 ? 'bad' : ''}">${r.vsPrev == null ? 'sin semana anterior' : `${pts(r.vsPrev)} vs sem. anterior`}</span>${r.vsBase == null ? '' : ` · <span class="${r.vsBase < 0 ? 'good' : r.vsBase > 0 ? 'bad' : ''}">${pts(r.vsBase)} vs base</span>`}`}</small></div>`).join('')}</div>`;
  }
  function postureRows(rep, local) {
    const by = new Map();
    for (const f of local ?? []) by.set(f.hallazgo, { ...f, src: 'medido en tu foto' });
    for (const f of rep?.postura ?? []) if (!by.has(f.hallazgo)) by.set(f.hallazgo, { ...f, src: 'estimado por IA' });
    return [...by.values()].sort((a, b) => SEVR[b.severidad] - SEVR[a.severidad]);
  }
  function postureHtml(rep, local) {
    const rows = postureRows(rep, local); const cor = (repo.getProfile(prof().id)?.correctives ?? []).map((c) => EXERCISES[c]?.nombre).filter(Boolean);
    const body = rows.length ? rows.map((f) => `<div class="pst"><b>${esc(HALL[f.hallazgo] ?? f.hallazgo)}</b><span class="sv-${f.severidad}">${esc(f.severidad)}${f.grados != null ? ` · ${String(f.grados).replace('.', ',')}°` : ''}</span><small>${esc(f.src)}</small></div>`).join('')
      : (local ? '<p class="res-sub">No se ven desviaciones relevantes en tus fotos.</p>' : '<p class="res-sub">Midiendo postura en tus fotos…</p>');
    return `${body}${rep?.observaciones_postura?.length ? `<p class="res-sub">${esc(rep.observaciones_postura.join(' '))}</p>` : ''}${cor.length ? `<p class="res-sub"><b>Correctivos en tu calentamiento:</b> ${esc(cor.join(' · '))}</p>` : ''}`;
  }
  const muscleHtml = (rep) => `<div class="mus">${rep.musculo.map((m) => `<span class="mu mu-${m.nivel}"><b>${esc(m.grupo)}</b> ${m.nivel === 'bajo' ? 'Bajo' : m.nivel === 'bueno' ? 'Bueno' : 'Medio'}${m.nivel === 'bajo' ? ' <small>+ volumen semanal</small>' : ''}</span>`).join('')}</div>`;

  /* Draw the real photo with the heat layer for the selected view; detects (once per view) in the worker, offline. */
  async function ensureRaw(c, id, v) {
    if (v in c.raws) return;
    const blob = await photos.get(id, v).catch(() => null);
    if (!blob) { c.raws[v] = null; c.err[v] = 'Esta foto no está en este dispositivo.'; return; }
    try { c.bmp[v] = await createImageBitmap(blob); c.raws[v] = await detectRaw(await createImageBitmap(blob), v); }
    catch (e) { c.raws[v] = null; c.err[v] = e?.message ?? 'No se pudo leer la foto.'; }
  }
  async function paintResult() {
    const id = S.resId; const cv = stage.querySelector('#res-cv'); if (!cv) return;
    const view = S.resView ?? 'front';
    const c = S.resCache?.id === id ? S.resCache : (S.resCache = { id, raws: {}, bmp: {}, err: {}, findings: null });
    const rep = S.res?.id === id ? S.res.report : repo.getAnalysis(id)?.report ?? null;
    await ensureRaw(c, id, view);
    if (S.screen !== 'result' || S.resId !== id || (S.resView ?? 'front') !== view) return;
    const note = stage.querySelector('#res-note'); const raw = c.raws[view];
    if (!raw) { if (note) note.textContent = c.err[view] ?? 'No se pudo mostrar la foto.'; return; }
    const own = view === 'side' ? sidePosture(raw) : frontPosture(raw);
    drawResult(cv, c.bmp[view], raw, { view, zones: rep?.zonas, findings: own });
    cv.dataset.ready = view; if (note) note.hidden = true;
    if (!c.findings) { // measure posture on all three photos, then refresh the panel
      for (const v of ['front', 'side', 'back']) await ensureRaw(c, id, v);
      c.findings = measurePosture({ front: c.raws.front, side: c.raws.side, back: c.raws.back });
      const el = stage.querySelector('#res-post'); if (el && S.screen === 'result' && S.resId === id) el.innerHTML = postureHtml(rep, c.findings);
    }
  }

  /** Guide = the profile's avatar (cropped by `npm run avatars`), grayscale, 38 % opacity, outlined in the profile colour. Missing image → generic silhouette in the profile colour (never stick figures of dots). */
  const AV = { front: 'frontal', side: 'lateral', back: 'trasera' };
  const avatarGuide = (id, view) => `<img class="avatar-guide" data-fb="${id}" src="brand/avatar-${id}-${AV[view]}.png" alt="">`;
  document.addEventListener('error', (e) => {
    const im = e.target; if (!(im instanceof HTMLImageElement) || !im.dataset.fb) return;
    const t = document.createElement('span'); t.className = 'avatar-fb'; t.innerHTML = '<svg viewBox="0 0 120 300" fill="var(--hdr)"><circle cx="60" cy="26" r="20"/><path d="M30 56h60q16 0 18 18l6 84h-16l-4-60-6 0 4 86-6 100H72l-12-98-12 98H34l-6-100 4-86-6 0-4 60H6l6-84q2-18 18-18z"/></svg>'; im.replaceWith(t);
  }, true);

  const screens = {
    progress() {
      const ms = list(); const last = ms[ms.length - 1];
      return `<div class="screen pgs">
        <h1 class="t prog-h">PROGRESO · ${esc(prof().name)}</h1>
        <p class="prog-p">${last ? `Última medición: <b>${esc(longDate(last.date))}</b> · ${ms.length} en total` : 'Aún no hay mediciones. Con 3 fotos semanales verás cómo cambian tus proporciones.'}</p>
        <div class="prog-btns">
          <button class="bigbtn primary t sm" data-f data-act="newMeas" data-autofocus>NUEVA MEDICIÓN</button>
          <button class="bigbtn t sm" data-f data-act="evolution" ${ms.length ? '' : 'disabled'}>MI EVOLUCIÓN</button>
          <button class="smallbtn" data-f data-act="progBack">Volver</button>
        </div></div>`;
    },
    measure() {
      const m = S.meas; const ready = VIEWS.every(([k]) => m.shots[k]?.result.verdict.ok);
      const url = `${location.origin}${location.pathname}#medir=${prof().id}`;
      const cards = VIEWS.map(([k, label]) => {
        const s = m.shots[k]; const busy = m.busy === k;
        const state = busy ? '<p class="m-state">Midiendo…</p>'
          : !s ? '<p class="m-state">Toca para tomar la foto</p>'
          : s.result.verdict.ok ? '<p class="m-state ok">✓ Foto lista</p>'
          : `<p class="m-state bad">✗ ${esc(s.result.verdict.reasons.map((r) => r.msg).join(' '))}</p>`;
        return `<button class="m-card" data-f data-act="cam" data-view="${k}" ${busy ? 'disabled' : ''} ${k === 'front' ? 'data-autofocus' : ''}>
          <span class="m-guide">${s ? `<img src="${s.url}" alt=""><i class="m-tick">✓</i>` : avatarGuide(prof().id, k)}</span><b class="t m-name">${label}</b>${state}</button>`;
      }).join('');
      return `<div class="screen meas">
        <h1 class="t prog-h">NUEVA MEDICIÓN · ${esc(prof().name)}</h1>
        <div class="m-top"><label class="m-lab">Fecha <input id="m-date" class="limit m-in" data-f type="date" value="${esc(m.date)}"></label>
          <label class="m-lab">Cintura con huincha (cm), opcional <input id="m-waist" class="limit m-in" data-f type="number" inputmode="decimal" min="40" max="200" step="0.5" value="${esc(m.waist)}" placeholder="—"></label>
          <span class="m-hint">Mejora mucho la precisión.</span></div>
        <div class="m-cards">${cards}</div>
        <p class="m-protocol">Mismo lugar, luz y hora. Celular a la altura del ombligo, a 2,5–3 m, en vertical y apoyado. Ropa ajustada, fondo liso, cuerpo entero. Frontal y trasera con los brazos algo separados; de lado, con los brazos al frente o cruzados.</p>
        <div class="m-qr"><div class="m-qr-img">${qrSvg(url)}</div><span>Abre esta pantalla en el celular para usar su cámara</span></div>
        <div class="m-actions"><p class="m-privacy">${cloudOn() ? 'Al pulsar ANÁLISIS, las 3 fotos (reducidas, sin ubicación) se envían a Anthropic. No se guardan en la nube.' : 'Sin sesión, las fotos no salen de este dispositivo y no habrá informe de IA.'}</p>
          <button class="bigbtn primary t sm" data-f data-act="analyze" ${ready ? '' : 'disabled'}>ANÁLISIS</button>
          <button class="smallbtn" data-f data-act="measBack">Cancelar</button></div></div>`;
    },
    evolution() {
      const ms = list(); const at = Math.min(S.evAt ?? ms.length - 1, ms.length - 1);
      if (!ms.length) return screens.progress();
      const labels = weekLabels(ms); const rows = evolution(ms, at); const cur = ms[at];
      const chips = ms.map((m, i) => `<button class="chip ${i === at ? 'sel' : ''}" ${i === at ? 'data-autofocus' : ''} data-f data-act="selWeek" data-i="${i}">${labels[i]}</button>`).join('');
      const cls = (r, v) => (v == null || v === 0 ? '' : (v > 0) === (r.betterWhen === 'up') ? 'good' : 'bad');
      const trs = rows.map((r) => `<div class="ev-row"><span class="ev-l"><b>${esc(r.label)}</b><i>${esc(r.note)}</i></span>
        <span class="ev-v">${fmtV(r.value)}</span><span class="ev-d ${cls(r, r.vsPrev)}">${fmtP(r.vsPrev)}</span><span class="ev-d ${cls(r, r.vsBase)}">${fmtP(r.vsBase)}</span>
        ${spark(ms.map((m) => m.indices[r.key] ?? null))}</div>`).join('');
      return `<div class="screen evo">
        <h1 class="t prog-h">MI EVOLUCIÓN · ${esc(prof().name)}</h1>
        <div class="ev-chips">${chips}</div>
        <p class="ev-date">${esc(longDate(cur.date))}${cur.reliable ? '' : ' · <span class="bad">dato poco confiable (faltó una foto)</span>'}</p>
        <div class="ev-table"><div class="ev-row ev-head"><span></span><span>Valor</span><span>vs anterior</span><span>vs S1</span><span></span></div>${trs}</div>
        <div class="ev-cmp"><figure><img id="cmp-a" alt="" onerror="this.closest('figure').classList.add('nophoto')"><figcaption>${labels[at]}</figcaption></figure><figure><img id="cmp-b" alt="" onerror="this.closest('figure').classList.add('nophoto')"><figcaption>${labels[ms.length - 1]} · hoy</figcaption></figure></div>
        <div class="ev-actions"><button class="smallbtn" data-f data-act="newMeas">Nueva medición</button>
          ${repo.getAnalysis(cur.id) ? `<button class="smallbtn" data-f data-act="report" data-id="${esc(cur.id)}">Ver informe</button>` : ''}
          <button class="smallbtn ${S.confirmDel ? 'danger' : ''}" data-f data-act="delMeas">${S.confirmDel ? '¿Seguro? Borra la medición y sus fotos' : 'Borrar esta medición'}</button>
          <button class="smallbtn" data-f data-act="progress">Volver</button></div></div>`;
    },
    replaceAsk() {
      return `<div class="screen pgs"><h1 class="t prog-h">¿PLAN NUEVO?</h1>
        <p class="prog-p">Tu programa actual lleva menos de 3 semanas. Si generas uno nuevo desde este análisis, reemplaza al vigente (tus registros no se pierden).</p>
        <div class="prog-btns"><button class="bigbtn primary t sm" data-f data-act="replaceYes" data-autofocus>SÍ, PLAN NUEVO</button><button class="bigbtn t sm" data-f data-act="replaceNo">NO, MANTENER EL MÍO</button></div></div>`;
    },
    analyzing() {
      const cur = S.an?.stage ?? 0;
      const li = STAGES.map((t, i) => `<li class="${i < cur ? 'done' : i === cur ? 'now' : ''}"><i>${i < cur ? '✓' : i === cur ? '…' : ''}</i>${t}</li>`).join('');
      return `<div class="screen pgs"><h1 class="t prog-h">ANALIZANDO…</h1><ul class="an-list">${li}</ul></div>`;
    },
    result() {
      const id = S.resId; const mine = S.res?.id === id ? S.res : { report: repo.getAnalysis(id)?.report ?? null };
      const rep = mine.report; const ms = list(); const at = ms.findIndex((x) => x.id === id);
      const rows = at >= 0 ? evolution(ms, at).filter((r) => r.vsPrev != null || r.vsBase != null).slice(0, 4) : [];
      const pr = repo.getProgram(prof().id);
      const cal = pr ? pr.weeks.map((w) => `<div class="cal-w"><b>S${w.n}${w.deload ? ' · descarga' : ''}</b>${DAYS.map((d) => `<i class="k-${w.days[d].kind}" title="${esc(w.days[d].focus)}"></i>`).join('')}</div>`).join('') : '';
      const view = S.resView ?? 'front';
      const hasAi = !!rep?.zonas?.some((z) => z.nivel_relativo != null);
      return `<div class="screen res">
        <h1 class="t prog-h">RESULTADO · ${esc(prof().name)}</h1>
        <div class="res-photo"><canvas id="res-cv" width="3" height="4"></canvas><p id="res-note" class="res-load">Cargando tu foto…</p>
          <div class="res-views">${VIEWS.map(([k, l]) => `<button class="smallbtn ${view === k ? 'sel' : ''}" data-f data-act="resView" data-v="${k}">${l}</button>`).join('')}</div>
          <p class="res-key">${hasAi ? '<i class="hk-r"></i> prioridad alta <i class="hk-o"></i> media · <i class="hk-y"></i> postura' : '<i class="hk-y"></i> líneas de postura medidas en tu foto'}</p></div>
        <div class="res-panel">
          ${hasAi ? '' : `<p class="res-warn">${esc(mine.aiError ?? 'Aún no hay análisis con IA de esta medición.')} Se muestra solo lo medido en tu foto (silueta y postura)${S.res?.id === id ? '; el plan usa el énfasis por defecto' : ''}.</p>`}
          ${hasAi ? `<section class="res-sec rank"><h2 class="t">ZONAS · NIVEL RELATIVO ESTIMADO</h2>${rankHtml(id, rep)}</section>` : ''}
          <section class="res-sec"><h2 class="t">POSTURA</h2><div id="res-post">${postureHtml(rep, S.resCache?.id === id ? S.resCache.findings : null)}</div></section>
          ${rep?.musculo?.length ? `<section class="res-sec"><h2 class="t">MASA MUSCULAR</h2>${muscleHtml(rep)}</section>` : ''}
          ${rep ? `<section class="res-sec wide"><h2 class="t">RESUMEN</h2><p class="res-txt">${esc(rep.resumen)}</p>${rep.advertencias?.length ? `<p class="res-sub bad">${esc(rep.advertencias.join(' '))}</p>` : ''}</section>` : ''}
          <section class="res-sec wide"><h2 class="t">ÍNDICES</h2><div class="res-var">${rows.map((r) => `<span><b>${esc(r.label)}</b> ${fmtP(r.vsPrev)} vs anterior · ${fmtP(r.vsBase)} vs S1</span>`).join('') || '<span>Primera medición: aún no hay con qué comparar.</span>'}</div></section>
          ${cal ? `<section class="res-sec wide"><div class="cal"><p class="res-sub">Programa de 4 semanas desde el ${esc(longDate(pr.startDate))}</p>${cal}<p class="cal-key"><i class="k-training"></i> entreno <i class="k-active-rest"></i> descanso activo <i class="k-rest"></i> descanso</p></div></section>` : ''}
          <p class="res-disc">Estimación visual con fines de entrenamiento, no es un diagnóstico médico.</p>
        </div>
        <div class="res-act"><button class="bigbtn primary t sm" data-f data-act="seePlan" data-autofocus>VER PLAN DE HOY</button><button class="smallbtn" data-f data-act="evolution">Mi evolución</button></div></div>`;
    },
    pairProgress() {
      const col = (id) => { const ms = repo.getMeasurements(id); const l = ms[ms.length - 1]; return `<div class="pp-col" data-theme="${id}"><h2 class="t">${PROFILES[id].name}</h2><span class="pp-av">${avatarGuide(id, 'front')}</span>
        <p>${l ? `Última: ${esc(longDate(l.date))} · ${ms.length} mediciones` : 'Sin mediciones'}</p>
        <button class="bigbtn t sm" data-f data-act="newMeasOf" data-id="${id}">NUEVA MEDICIÓN</button>
        <button class="smallbtn" data-f data-act="progressOf" data-id="${id}">Abrir progreso de ${PROFILES[id].name}</button></div>`; };
      return `<div class="screen pgs"><h1 class="t prog-h">PROGRESO DE AMBOS</h1><p class="prog-p">Las mediciones son individuales: abre el progreso de cada uno.</p>
        <div class="pp-cols">${col('memo')}${col('jahziel')}</div><div class="prog-btns"><button class="smallbtn" data-f data-act="pairBack" data-autofocus>Volver</button></div></div>`;
    },
  };

  /* ----- camera (phone) with the guide silhouette and a 3/5/10 s timer (default 5) (tripod mode) ----- */
  let camRoot = null; let stream = null; let timer = null;
  const closeCam = () => { clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); stream = null; camRoot?.remove(); camRoot = null; };
  async function handleBlob(blob, view) {
    S.meas.busy = view; render();
    try {
      const bitmap = await createImageBitmap(blob);
      const result = await measurePhoto(bitmap, view);
      const old = S.meas.shots[view]?.url; if (old) URL.revokeObjectURL(old);
      S.meas.shots[view] = { result, blob, url: track(URL.createObjectURL(blob)) };
    } catch (e) { toast(`No se pudo medir la foto: ${e.message}`); }
    S.meas.busy = null; render();
  }
  function pickFile(view) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (view) inp.setAttribute('capture', 'environment');
    inp.onchange = () => { const f = inp.files?.[0]; if (f) handleBlob(f, S.camView); };
    inp.click();
  }
  async function openCam(view) {
    S.camView = view;
    if (!navigator.mediaDevices?.getUserMedia) { pickFile(true); return; }
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
    catch { toast('No se pudo abrir la cámara. Elige una foto de la galería.'); pickFile(false); return; }
    const camSecs = normalizeCamSecs(localStorage.getItem(CAM_KEY));
    camRoot = document.createElement('div'); camRoot.id = 'cam-root'; camRoot.dataset.theme = prof().theme; // full viewport (portrait phone), outside the 16:9 stage
    camRoot.innerHTML = `<video autoplay playsinline muted></video><div class="cam-guide">${avatarGuide(prof().id, view)}</div><div id="cam-count" class="t"></div>
      <div class="cam-bar"><button class="bigbtn primary t sm" data-f data-cam="go">INICIAR · ${camSecs} s</button><button class="smallbtn" data-f data-cam="file">Galería</button><button class="smallbtn" data-f data-cam="close">Cancelar</button></div>`;
    document.body.appendChild(camRoot);
    const video = camRoot.querySelector('video'); video.srcObject = stream;
    camRoot.addEventListener('click', (e) => {
      const a = e.target.closest('[data-cam]')?.dataset.cam; if (!a) return;
      if (a === 'close') closeCam();
      else if (a === 'file') { closeCam(); pickFile(false); }
      else if (a === 'go') {
        const steps = countdownSteps(camSecs); let i = 0; const cnt = camRoot.querySelector('#cam-count');
        camRoot.querySelector('[data-cam="go"]').disabled = true;
        const tick = () => {
          if (i < steps.length) { cnt.textContent = steps[i++]; beepTick(); return; } // big number + short beep every second
          clearInterval(timer); const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
          c.getContext('2d').drawImage(video, 0, 0); closeCam();
          c.toBlob((b) => b && handleBlob(b, S.camView), 'image/jpeg', 0.92);
        };
        tick(); timer = setInterval(tick, 1000);
      }
    });
    camRoot.querySelector('[data-cam="go"]').focus();
  }

  async function startFlow(id, replace) {
    S.an = { stage: 0, id }; S.screen = 'analyzing'; render();
    const getPhotos = async () => {
      try { const out = {}; for (const [k] of VIEWS) { const b = await photos.get(id, k); if (!b) return null; out[k] = await shrinkToBase64(b); } return out; } catch { return null; }
    };
    try {
      const res = await runAnalysisFlow({ repo, profileId: prof().id, measurementId: id, today: today(), replace, getPhotos, ai: (req) => analyzeAi(prof().id, id, req), onStage: (i) => { S.an.stage = i; if (S.screen === 'analyzing') render(); } });
      S.res = { id, ...res };
    } catch (e) { S.res = { id, report: null, aiError: e.message }; }
    S.resView = 'front'; S.screen = 'result'; render(); afterSave?.();
  }

  const actions = {
    progress() { S.confirmDel = false; S.screen = 'progress'; render(); },
    progressOf(d) { pick(d.id); S.screen = 'progress'; render(); },
    newMeasOf(d) { pick(d.id); actions.newMeas(); },
    progBack() { S.screen = 'home'; render(); },
    newMeas() { freeShots(); S.meas = { date: today(), waist: '', shots: {}, busy: null }; S.screen = 'measure'; render(); },
    measBack() { closeCam(); freeShots(); S.meas = null; S.screen = 'progress'; render(); },
    cam(d) { if (S.meas.busy) return; openCam(d.view); },
    async analyze() {
      const m = S.meas; if (!VIEWS.every(([k]) => m.shots[k]?.result.verdict.ok)) return;
      const id = globalThis.crypto?.randomUUID?.() ?? String(Date.now());
      const waist = parseFloat(String(m.waist).replace(',', '.'));
      const heightCm = repo.getProfile(prof().id)?.heightCm;
      const meas = buildMeasurement({ id, profile: prof().id, date: m.date || today(), front: m.shots.front.result, side: m.shots.side.result, back: m.shots.back.result, waistCm: waist >= 40 && waist <= 200 ? waist : undefined, heightCm });
      repo.saveMeasurement(meas);
      try { for (const [k] of VIEWS) await photos.put(id, k, m.shots[k].blob); } catch { toast('No se pudieron guardar las fotos en este dispositivo; las medidas sí.'); }
      freeShots(); S.meas = null; S.resId = id; afterSave?.();
      if (needsReplaceConfirm(repo.getProgram(prof().id), today())) { S.screen = 'replaceAsk'; render(); } else startFlow(id, true);
    },
    replaceYes() { startFlow(S.resId, true); },
    replaceNo() { startFlow(S.resId, false); },
    resView(d) { S.resView = d.v; render(); },
    seePlan() { S.today = pick(prof().id); S.over = null; S.overKey = null; S.screen = S.today.day.kind !== 'training' ? 'restPlan' : 'plan'; render(); },
    report(d) { S.resId = d.id; S.res = null; S.resView = 'front'; S.screen = 'result'; render(); },
    evolution() { S.confirmDel = false; S.evAt = list().length - 1; S.screen = 'evolution'; render(); },
    selWeek(d) { S.evAt = Number(d.i); S.confirmDel = false; render(); },
    async delMeas() {
      const ms = list(); const cur = ms[Math.min(S.evAt ?? ms.length - 1, ms.length - 1)]; if (!cur) return;
      if (!S.confirmDel) { S.confirmDel = true; render(); return; }
      S.confirmDel = false; repo.deleteMeasurement(cur.id); await photos.removeMeasurement(cur.id).catch(() => {});
      S.evAt = undefined; S.screen = list().length ? 'evolution' : 'progress'; render(); afterSave?.();
    },
  };
  const onInput = (e) => {
    if (!S.meas) return;
    if (e.target.id === 'm-date') S.meas.date = e.target.value;
    else if (e.target.id === 'm-waist') S.meas.waist = e.target.value;
  };
  /** After each render: fill the side-by-side photos from this device (never from the network). */
  async function afterRender() {
    if (S.screen === 'result') { void paintResult(); return; }
    if (S.screen !== 'evolution') return;
    const ms = list(); const at = Math.min(S.evAt ?? ms.length - 1, ms.length - 1);
    for (const [elId, m] of [['cmp-a', ms[at]], ['cmp-b', ms[ms.length - 1]]]) {
      const el = stage.querySelector(`#${elId}`); if (!el || !m) continue;
      const b = await photos.get(m.id, 'front').catch(() => null);
      if (b) el.src = track(URL.createObjectURL(b)); else el.closest('figure')?.classList.add('nophoto');
    }
  }
  return { screens, actions, onInput, afterRender };
}
