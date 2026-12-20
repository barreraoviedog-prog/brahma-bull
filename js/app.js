import { CATALOG, PROFILES, TIPS, PAIR, LANES } from './data.js';
import * as P from './pair.js';
import {
  buildSteps, createSession, tick, skip, listo, prev, addRest, togglePause, stats, progress,
  currentStep, remainingMs, fmt,
} from './session.js';
import { focusables, move, KEYS, isBack } from './nav.js';
import { unlock, beepTick, beepGo, keepAwake } from './audio.js';
import { startMusic, mountMusicPlayer, cache, engine } from '../src/music/player';
import { syncMusic, TokenExpiredError } from '../src/music/sync';
import { requestAccessToken, createDriveClient } from '../src/music/drive';
import { readMusicConfig } from '../src/music/config';
import { createLocalRepo } from '../src/store/repo';
import { todayPlan } from '../src/store/service';
import { gentleMobility } from '../src/engine/generate';
import { makeVision } from './vision-ui.js';
import { CAM_SECS, CAM_KEY, normalizeCamSecs } from '../src/camera/timer';
import QRCode from 'qrcode';
import { initFullscreen } from './fullscreen.js';
import { canStart } from '../src/engine/startguard';
import { pickTrainAnyway, weekSessions } from '../src/engine/restday';
import { createAccount } from '../src/cloud/account';
import { measurePhoto } from '../src/analysis/client';
import { makeProgress } from './progress.js';
import { needsWeeklyMeasure } from '../src/analysis/weekly';
import { browserHeavy, missingHeavy, prepareHeavy } from '../src/pwa/heavy';
import { readCloudConfig } from '../src/cloud/config';
import { todayISO } from '../src/engine/calendar';
import { coupleDay } from '../src/engine/couple';
import { newDraft, toggleKg, toggleEmphasis, applyPreset, toProfile, KG_OPTIONS, EMPHASIS_OPTIONS, stepHeight } from '../src/onboarding/model';
import { mountAnimators, stopAnimators, setAnimatorsPaused } from '../src/anim/animator';
import { framesFor } from '../src/anim/manifest.mjs';
import { clipFor } from '../src/data/media-select';
import { MIN_FRAMES } from '../src/data/media-rules.ts';
import { buildChecklist } from '../src/onboarding/firststeps';

const stage = document.getElementById('stage');
const SPEED = location.hash.includes('rapido') ? 10 : 1; // #rapido: demo clock x10 (for testing only)
const musicRoot = document.createElement('div');
musicRoot.id = 'music-root';
const S = { screen: 'select', profile: null, sess: null, items: null, result: null, lastSec: null };

/* ---------- helpers ---------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const repo = createLocalRepo();
/* Cuenta y respaldo (fase 4): optional; without Supabase settings the app stays local-only. */
let accSignedIn = false;
const account = createAccount({ repo, cfg: readCloudConfig(), onChange: (st) => {
  const el = stage.querySelector('#acc-status'); if (el) el.textContent = st.text;
  if (st.signedIn !== accSignedIn) { accSignedIn = st.signedIn; if (S.screen === 'settings') { render(); refreshLib(); } else if (S.screen === 'firstSteps') void fsCheck(); }
} });
const FECHA = location.hash.match(/fecha=(\d{4}-\d{2}-\d{2})/)?.[1]; // #fecha=2026-12-24: pretend it is that day (testing)
const today = () => FECHA ?? todayISO();
const planOf = () => S.over ?? S.today.day; // the DayPlan of the profile for today's date (engine, SPEC §10)
const warned = new Set();

const ICON = {
  play: '<svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M11 5v14l-9-7zM21 5v14l-9-7z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M13 5v14l9-7zM3 5v14l9-7z"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M12 3l10 9h-3v9h-5v-6h-4v6H5v-9H2z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M9 16.2l-3.5-3.5L4 14.2l5 5 11-11-1.5-1.5z"/></svg>',
};

function silhouette(color = 'var(--hdr)') {
  return `<svg viewBox="0 0 200 260" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="100" cy="38" r="22" fill="${color}" stroke="none"/><path d="M100 70v82M100 90l-46 34M100 90l46 34M100 152l-34 82M100 152l34 82"/></svg>`;
}

let FRAMES = {}; // manifest of delivered exercise images (public/assets/ex/manifest.json, built by `npm run frames`)
/** Media priority: your own avatar frames → local Gym visual GIF (optional, never published) → free-exercise-db pictures → silhouette. */
const ownFrames = (ex, who = S.profile?.id) => { const f = framesFor(FRAMES, ex.id, who); return f && f.length >= MIN_FRAMES ? f : null; };
function exImages(ex, who = S.profile?.id) {
  const f = ownFrames(ex, who);
  if (f) return f; // own avatar frames count only with ≥ 6 (fewer are ignored; N-frame playback is future work)
  // free-exercise-db stills (2 frames) are NOT used to display exercises (rule: ≥ 6 frames); only own avatar frames with ≥ 6 count, see framesFor.
  if (!warned.has(`${ex.id}/${who}`)) { warned.add(`${ex.id}/${who}`); console.warn(`[BRHAMA BULL] sin animación para "${ex.id}"; usando silueta genérica`); }
  return null;
}
/** Lists use a tiny lazy <img> (no video decoding on a TV); the big card plays the video. Female clip first for JAHZIEL (SPEC §16.15). */
const thumb = (ex, who) => {
  const f = ownFrames(ex, who);
  if (f) return `<img loading="lazy" decoding="async" src="${f[0]}" alt="">`;
  const pk = clipFor(ex.id, who ?? S.profile?.id);
  if (pk?.clip.thumb) return `<img loading="lazy" decoding="async" src="${pk.clip.thumb}" alt="">`;
  return silhouette();
};

/** <ExerciseAnimator>: own frames (≥ 6) → flipbook; else the licensed clip as <video muted playsinline loop autoplay>, with an animated-WebP fallback if it has not started in 3 s. */
function animator(ex, { still = false } = {}, who) {
  const f = ownFrames(ex, who);
  if (f) return `<div class="anim seq" data-tempo="${ex.tempo_s}"${still ? ' data-still="1"' : ''}>${f.map((src, i) => `<img src="${src}" alt="" style="opacity:${i === 0 ? 1 : 0}">`).join('')}</div>`;
  const pk = clipFor(ex.id, who ?? S.profile?.id);
  if (pk?.clip.video) {
    const c = pk.clip;
    return `<div class="anim vid" data-webp="${c.webp ?? ''}" data-alt="${esc(ex.nombre)}"><video src="${c.video}" poster="${c.thumb ?? ''}" loop muted playsinline ${still ? '' : 'autoplay'} preload="auto" aria-label="${esc(ex.nombre)}"></video></div>`;
  }
  if (pk?.clip.webp) return `<div class="anim gif"><img src="${pk.clip.webp}" alt="${esc(ex.nombre)}"></div>`;
  return `<div class="sil" data-tempo="${ex.tempo_s}"><div data-body>${silhouette()}</div><div class="miss">[FALTA: animación de ${esc(ex.nombre)}]</div></div>`;
}

/** TV browsers sometimes refuse or stall <video>: if it is not really playing after 3 s (or errors), swap in the animated WebP. */
function armVideoFallback() {
  stage.querySelectorAll('.anim.vid').forEach((box) => {
    const v = box.querySelector('video'); const webp = box.dataset.webp;
    if (!v || !webp) return;
    const swap = () => { if (!box.isConnected || box.dataset.fb) return; box.dataset.fb = '1'; box.classList.replace('vid', 'gif'); box.innerHTML = `<img src="${webp}" alt="${box.dataset.alt ?? ''}">`; };
    v.addEventListener('error', swap, { once: true });
    v.play?.()?.catch?.(() => {});
    if (v.autoplay) setTimeout(() => { if (box.isConnected && !box.dataset.fb && (v.paused || v.readyState < 3 || v.currentTime === 0) && !v.dataset.paused) swap(); }, 3000);
  });
}

/** Preload only the next exercise's video (hidden elements, one per person), never the whole routine. */
const pre = new Map();
function preloadNext(list) {
  const want = new Map(list.map(({ id, who }) => [clipFor(id, who)?.clip.video, 1]).filter(([u]) => u));
  for (const [u, v] of pre) if (!want.has(u)) { v.remove(); pre.delete(u); }
  for (const u of want.keys()) if (!pre.has(u)) {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.hidden = true; v.src = u; v.load?.();
    document.body.appendChild(v); pre.set(u, v);
  }
}

/** Playback keys on the big card: L slow motion (0.5×), P pause on a frame, ▲▼ step a frame while paused. Returns true if handled. */
const curVideo = () => stage.querySelector('.wcard video, .pcardw video');
function videoKey(e) {
  const v = curVideo(); if (!v) return false;
  const k = e.key.toLowerCase();
  if (k === 'l') { v.playbackRate = v.playbackRate === 1 ? 0.5 : 1; toast(v.playbackRate === 1 ? 'Velocidad normal' : 'Cámara lenta 0,5×'); return true; }
  if (k === 'p') { if (v.paused) v.play(); else v.pause(); toast(v.paused ? 'Pausa en el cuadro · ▲▼ avanzan' : 'Reproduciendo'); return true; }
  if (v.paused && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { v.currentTime = Math.max(0, Math.min(v.duration || 8, v.currentTime + (e.key === 'ArrowUp' ? 1 : -1) / 30)); return true; }
  return false;
}

function itemSummary(it) {
  return it.workSec != null ? `${it.sets} × ${it.workSec}s` : `${it.sets} × ${it.reps}`;
}

function planModel() {
  const { steps, items } = buildSteps(planOf(), CATALOG);
  const per = items.map((it, i) => {
    const ms = steps.reduce((a, s) => {
      if (s.kind === 'work' && s.itemIndex === i) return a + s.targetMs;
      return a;
    }, 0) + (it.restSec ?? 60) * 1000 * it.sets;
    return ms;
  });
  // + 10 s of set-up between exercises (same estimate as src/engine/duration.ts)
  const total = steps.reduce((a, s) => a + (s.kind === 'work' ? s.targetMs : s.durationMs), 0) + Math.max(0, items.length - 1) * 10000;
  return { steps, items, per, total };
}

/* ---------- medición sin internet (Ajustes) ---------- */
S.off = { busy: false, text: '' };
const setOff = (t) => { S.off.text = t; const el = stage.querySelector('#off-status'); if (el) el.textContent = t; };
async function refreshOff() {
  try { const { manifest, deps } = await browserHeavy(); const miss = await missingHeavy(manifest, deps);
    setOff(miss.length ? 'Aún no está en este dispositivo.' : 'Lista: puedes medir sin internet ✓'); }
  catch { setOff('Disponible en la app instalada (versión publicada).'); }
}
async function prepOffline() {
  if (S.off.busy) return; S.off.busy = true;
  try {
    const { manifest, deps } = await browserHeavy();
    const r = await prepareHeavy(manifest, deps, (p) => setOff(`Descargando… ${(p.doneBytes / 1048576).toFixed(0)} de ${(p.totalBytes / 1048576).toFixed(0)} MB`));
    setOff(r.ok ? 'Lista: puedes medir sin internet ✓' : 'No se pudo descargar. Revisa tu conexión y reintenta.');
  } catch { setOff('Disponible en la app instalada (versión publicada).'); }
  finally { S.off.busy = false; }
}

/* ---------- music sync (Ajustes) ---------- */
S.sync = { busy: false, text: '', lib: [], used: 0 };
S.g = { token: null, exp: 0 };                      // Google token lives in memory only (never stored)
const gValid = () => !!S.g.token && Date.now() < S.g.exp - 60000;
const gLinked = () => localStorage.getItem('bb.google.linked') === '1'; // only a "connected before" flag, no secret
const loadDiag = () => { try { return JSON.parse(localStorage.getItem('bb.music.diag') ?? '{}'); } catch { return {}; } };
const saveDiag = (patch) => localStorage.setItem('bb.music.diag', JSON.stringify({ ...loadDiag(), ...patch }));
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const syncText = () => S.sync.text;
const libText = () => {
  const l = S.sync.lib;
  const by = (p) => l.filter((e) => e.profile === p).length;
  return `En este dispositivo: MEMO ${by('memo')} · JAHZIEL ${by('jahziel')} canciones · ${mb(S.sync.used)} usados`;
};
const diagHtml = () => {
  const d = loadDiag(); const l = S.sync.lib;
  const songs = (p) => l.filter((e) => e.profile === p && !/^tema-entrada/i.test(e.name)).length;
  const row = (k, v) => `<div><b>${k}</b> ${esc(v)}</div>`;
  const folder = (p, lbl) => d.found ? `${lbl}: ${d.found[p]} audios encontrados · ${d.ignored[p]} archivos ignorados (imágenes u otros)` : `${lbl}: aún sin revisar`;
  return row('Sesión de Google:', gValid() ? 'conectada ✓' : gLinked() ? 'sin sesión activa (se reconecta al sincronizar)' : 'no conectada')
    + row('Drive', `${folder('memo', 'MP3/MEMO')}`) + row('', folder('jahziel', 'MP3/JAHZIEL'))
    + row('En caché:', `MEMO ${songs('memo')} + tema · JAHZIEL ${songs('jahziel')} + tema`)
    + (l.length && songs('memo') === 0 ? row('Aviso:', 'Agrega más canciones a MP3/MEMO (hoy solo suena el tema de entrada).') : '')
    + (songs('jahziel') === 0 && l.some((e) => e.profile === 'jahziel') ? row('Aviso:', 'Agrega más canciones a MP3/JAHZIEL.') : '')
    + (songs('memo') + songs('jahziel') === 0 ? row('Aviso PAREJA:', 'No hay canciones (sin contar los temas de entrada): en modo PAREJA no sonará nada. Agrega MP3 a MP3/MEMO o MP3/JAHZIEL y sincroniza.') : '')
    + row('Último error:', d.error || 'ninguno');
};
async function refreshLib() {
  try { S.sync.lib = await cache.list(); S.sync.used = await cache.usedBytes(); } catch { /* no storage */ }
  const el = stage.querySelector('#sync-lib'); if (el) el.textContent = libText();
  const dg = stage.querySelector('#sync-diag'); if (dg) dg.innerHTML = diagHtml();
}
function setSyncText(t) { S.sync.text = t; const el = stage.querySelector('#sync-status'); if (el) el.textContent = t; }
async function getToken(config, silent) {
  if (gValid()) return S.g.token;
  const t = await requestAccessToken(config.clientId, { silent });
  S.g.token = t.token; S.g.exp = t.expiresAt; localStorage.setItem('bb.google.linked', '1');
  return t.token;
}
/** Music mode currently wanted: 'memo' | 'jahziel' | 'pair' | null. When the intro theme lands, start it if nothing is playing yet. */
S.musicMode = null;
function onThemeReady(p) {
  const m = S.musicMode;
  if (m && (m === p || m === 'pair') && !engine.snapshot().track) void startMusic(m);
}
async function runSync(silent = false) {
  if (S.sync.busy) return;
  const { config, missing } = readMusicConfig();
  if (!config) { setSyncText(`Falta configurar ${missing.join(', ')}`); return; }
  S.sync.busy = true; setSyncText('Conectando con Google…');
  try {
    const token = await getToken(config, silent);
    const res = await syncMusic(createDriveClient(token), cache, config.folders, (p) => {
      setSyncText(p.total ? `${p.done} de ${p.total} canciones · ${mb(p.usedBytes)}` : 'Revisando carpetas…');
    }, { onThemeReady });
    const bad = res.failed.length ? ` · ${res.failed.length} con error` : '';
    saveDiag({ found: res.found, ignored: res.ignored, at: new Date().toISOString(), error: res.failed[0] ? `${res.failed.length} archivo(s) no se pudieron guardar: ${res.failed[0].error}` : '' });
    await refreshLib();
    setSyncText(`Listo: ${res.downloaded} descargadas, ${res.removed} eliminadas${bad}`);
    if (!engine.snapshot().track && S.musicMode) void startMusic(S.musicMode);
  } catch (e) {
    const msg = e instanceof TokenExpiredError ? 'La sesión de Google expiró. Vuelve a tocar SINCRONIZAR MÚSICA.' : `No se pudo sincronizar: ${e.message}`;
    saveDiag({ error: e.message || String(e) });
    await refreshLib();
    setSyncText(msg);
  } finally { S.sync.busy = false; }
}
/** Called inside the profile click (user gesture): reconnect silently and sync, or ask the user to connect Google. */
function musicSession(mode) {
  S.musicMode = mode;
  const { config } = readMusicConfig(); if (!config) return;
  const hasMusic = () => cache.list().then((l) => l.some((e) => mode === 'pair' || e.profile === mode)).catch(() => false);
  // Google's token request opens a popup, and any popup kicks the page out of fullscreen. So picking a profile only syncs
  // when the in-memory token is still valid; otherwise the music plays from the cache and Ajustes › SINCRONIZAR reconnects (SPEC §16.15).
  if (gValid()) { void runSync(true); return; }
  if (gLinked()) { void hasMusic().then((ok) => { if (!ok) showConnectNotice(); }); return; }
  void hasMusic().then((ok) => { if (!ok) showConnectNotice(); });
}
function showConnectNotice() {
  if (stage.querySelector('#g-ov')) return;
  const ov = document.createElement('div');
  ov.id = 'g-ov'; ov.className = 'cast-ov';
  ov.innerHTML = `<div class="cast-card" role="dialog" aria-label="Conecta Google para tu música">
    <h2>CONECTA GOOGLE PARA TU MÚSICA</h2>
    <p>Tu música está en tu Google Drive (carpetas MP3). Conéctalo una vez y se descarga a este dispositivo para sonar siempre, también sin internet.</p>
    <p class="cast-note">Solo lectura. Las carpetas siguen privadas.</p>
    <div class="cast-btns">
      <button class="bigbtn" data-f data-autofocus data-act="gConnect">CONECTAR GOOGLE</button>
      <button class="smallbtn" data-f data-act="gLater">AHORA NO</button>
    </div></div>`;
  stage.appendChild(ov);
  ov.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
}
const closeGNotice = () => stage.querySelector('#g-ov')?.remove();

/* ---------- progress (fase 5) ---------- */
const prog = makeProgress({ S, repo, render: () => render(), esc, toast: (m) => toast(m), today, PROFILES, silhouette, stage,
  afterSave: () => { void account.syncNow(); },
  analyzeAi: (pid, mid, req) => account.analyze(pid, mid, req), cloudOn: () => account.state.signedIn,
  pick: (id) => { S.last = id; S.profile = PROFILES[id]; S.today = todayPlan(repo, id, today()); return S.today; } });

/* ---------- screens ---------- */
const screens = {
  ...prog.screens,
  select() {
    return `<div class="screen select">
      <img class="logo abs" src="assets/brand/logo.png" alt="BRHAMA BULL">
      <button class="pcard memo" data-f data-act="pick" data-id="memo" ${autoIf(S.last === 'memo' || !S.last)} aria-label="MEMO"><img src="${PROFILES.memo.card}" alt="MEMO"></button>
      <button class="pcard pareja" data-f data-act="pickPair" ${autoIf(S.last === 'pair')} aria-label="PAREJA"><div class="in">
        <div class="strips"><img src="${PROFILES.memo.card}" alt=""><img src="${PROFILES.jahziel.card}" alt=""></div>
        <div class="lbl t">PAREJA<small>MEMO &amp; JAHZIEL</small></div></div></button>
      <button class="pcard jahziel" data-f data-act="pick" data-id="jahziel" ${autoIf(S.last === 'jahziel')} aria-label="JAHZIEL"><img src="${PROFILES.jahziel.card}" alt="JAHZIEL"></button>
      <button class="smallbtn set-btn" data-f data-act="settings">♪ AJUSTES · MÚSICA</button>
    </div>`;
  },

  onb() {
    const o = S.onb; const d = o.draft; const who = PROFILES[o.id];
    const chip = (act, attrs, label, on) => `<button class="chip ${on ? 'on' : ''}" data-f data-act="${act}" ${attrs}>${label}</button>`;
    const titles = ['¿CUÁL ES TU OBJETIVO?', 'TU EQUIPO', 'TU NIVEL', 'ESTATURA (OPCIONAL)', 'LIMITACIONES O LESIONES'];
    const bodies = [
      `<div class="onb-row">
         <button class="bigbtn t sm ${d.goal.includes('pecho') ? 'sel' : ''}" data-f data-act="onbPreset" data-k="pecho-espalda-brazos" data-autofocus>PERDER GRASA + PECHO, ESPALDA Y BRAZOS</button>
         <button class="bigbtn t sm ${d.goal.includes('abdomen') ? 'sel' : ''}" data-f data-act="onbPreset" data-k="abdomen-gluteos">PERDER GRASA + ABDOMEN Y GLÚTEOS</button></div>
       <p class="onb-p">O elige tú dónde quieres más trabajo:</p>
       <div class="chips">${EMPHASIS_OPTIONS.map((e) => chip('onbEmph', `data-k="${e.g}"`, e.label, !!d.emphasis[e.g])).join('')}</div>`,
      `<p class="onb-p">Mancuernas que tienes (kg, un par de cada una):</p>
       <div class="chips">${KG_OPTIONS.map((kg) => chip('onbKg', `data-k="${kg}"`, `${kg} kg`, d.kgs.includes(kg))).join('')}</div>
       <p class="onb-p">${d.kgs.length ? '' : 'Sin mancuernas: solo habrá ejercicios con el peso del cuerpo. '}Otros equipos:</p>
       <div class="chips">${chip('onbTog', 'data-k="mat"', 'Colchoneta', d.mat)}${chip('onbTog', 'data-k="bench"', 'Banco', d.bench)}${chip('onbTog', 'data-k="chair"', 'Silla firme', d.chair)}${chip('onbTog', 'data-k="barbell"', 'Barra (20 kg)', d.barbell)}</div>
       <p class="onb-small">Espacio: 3 × 1,5 m. Discos de la barra: [FALTA: se agregan después].</p>`,
      `<div class="onb-row">
         <button class="bigbtn t sm ${d.level === 'principiante' ? 'sel' : ''}" data-f data-act="onbLevel" data-k="principiante" data-autofocus>PRINCIPIANTE</button>
         <button class="bigbtn t sm ${d.level === 'intermedio' ? 'sel' : ''}" data-f data-act="onbLevel" data-k="intermedio">INTERMEDIO</button></div>`,
      `<div class="stepper"><button class="chip" data-f data-act="onbH" data-k="-1" data-autofocus>−</button>
         <div class="val t" id="hval">${d.heightCm ? `${d.heightCm} cm` : '—'}</div><button class="chip" data-f data-act="onbH" data-k="1">+</button></div>
       <p class="onb-small">Sirve para el índice cintura/estatura. Puedes omitirlo.</p>`,
      `<input id="lim" class="limit" data-f type="text" maxlength="200" placeholder="Ej: dolor de rodilla izquierda (opcional)" value="${esc(d.limitations)}">
       <p class="onb-small">Si tienes alguna condición médica, consulta a un profesional antes de empezar.</p>`,
    ];
    const last = o.step === 4;
    return `<div class="screen onb">
      <div class="plan-head"><img src="${who.bull}" alt=""><div class="sep"></div><h1 class="t">${who.name} · PASO ${o.step + 1} DE 5</h1></div>
      <h2 class="t onb-h">${titles[o.step]}</h2>
      <div class="onb-body">${bodies[o.step]}</div>
      <div class="onb-foot">
        <button class="smallbtn" data-f data-act="onbBack">${o.step === 0 ? 'Cancelar' : 'Atrás'}</button>
        ${o.step === 3 ? '<button class="smallbtn" data-f data-act="onbSkipH">Omitir</button>' : ''}
        <button class="bigbtn primary t sm onb-next" data-f data-act="${last ? 'onbSave' : 'onbNext'}">${last ? 'GUARDAR Y EMPEZAR' : 'SIGUIENTE'}</button>
      </div></div>`;
  },

  settings() {
    const { missing } = readMusicConfig();
    const y = S.sync; const A = account.state;
    return `<div class="screen settings">
      <img class="logo abs" src="assets/brand/logo.png" alt="BRHAMA BULL" style="left:60px;top:40px;height:110px">
      <h1 class="t set-h">AJUSTES</h1>
      <div class="set-card">
        <p class="set-p">Tus MP3 se descargan de Google Drive a este dispositivo (solo lectura) y se reproducen sin internet.
          Al elegir tu perfil suena <b>tema-entrada</b> y luego tu playlist en orden aleatorio, sin repetir hasta agotarla. En PAREJA suena una canción al azar de ambas carpetas (nunca los temas de entrada). Teclas: <b>M</b> silenciar · <b>N</b> siguiente.</p>
        ${missing.length ? `<p class="set-warn">Falta configurar: ${missing.join(', ')} (archivo .env.local)</p>` : ''}
        <button class="bigbtn primary t" data-f data-act="sync" data-autofocus ${y.busy ? 'disabled' : ''}>SINCRONIZAR MÚSICA</button>
        <p id="sync-status" class="set-status">${esc(syncText())}</p>
        <div id="sync-lib" class="set-lib">${esc(libText())}</div>
        <div id="sync-diag" class="set-diag">${diagHtml()}</div>
        <p class="set-p">Temporizador de la foto: ${CAM_SECS.map((n) => `<button class="smallbtn cam-secs${normalizeCamSecs(localStorage.getItem(CAM_KEY)) === n ? ' on' : ''}" data-f data-act="camSecs" data-k="${n}">${n} s</button>`).join(' ')}</p>
        <p class="set-credits">Versión de la app: <b>${typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'}</b></p>
        <button class="smallbtn" data-f data-act="openTv">Abrir en el TV (dirección y QR)</button>
        <button class="smallbtn" data-f data-act="install">Instalar app (pantalla de inicio)</button>
        <button class="smallbtn" data-f data-act="firstSteps">Primeros pasos (estado de la configuración)</button>
        <p class="set-credits"><b>Créditos</b> · Animaciones de ejercicios: namnq/workout-free-videos (CC0) y wger.de, autor Goulart, licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.en" target="_blank" rel="noopener">CC-BY-SA 4.0</a>. Imágenes fijas y datos: free-exercise-db (dominio público). Música: tus carpetas de Drive.</p>
        <button class="smallbtn" data-f data-act="settingsBack">Volver</button>
      </div>
      <div class="acc-card">
        <h2 class="t acc-h">CUENTA Y RESPALDO</h2>
        ${!A.configured ? `<p class="set-warn">[FALTA: VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY] Sin esto, tus datos quedan solo en este dispositivo.</p>`
          : A.signedIn ? `<p class="set-p">Tus perfiles, programas y registros se respaldan solos al terminar cada sesión.</p>
            <button class="bigbtn primary t sm" data-f data-act="accSync" ${A.busy ? 'disabled' : ''}>RESPALDAR AHORA</button>
            <button class="smallbtn" data-f data-act="accOut">Cerrar sesión</button>`
          : `<p class="set-p">Entra con tu correo para respaldar y usar el mismo plan en el celular y la TV. Te enviamos un enlace; no hay contraseña.</p>
            <input id="acc-email" class="limit acc-in" data-f type="email" inputmode="email" autocomplete="email" placeholder="tu@correo.cl">
            <button class="bigbtn primary t sm" data-f data-act="accLink" ${A.busy ? 'disabled' : ''}>ENVIAR ENLACE</button>`}
        <p id="acc-status" class="set-status acc-status">${esc(A.text)}</p>
        <h2 class="t acc-h off-h">MEDICIÓN SIN INTERNET</h2>
        <p class="set-p off-p">Baja el modelo de medición (~23 MB) para medir sin conexión.</p>
        <button class="smallbtn" data-f data-act="prepOff">Preparar</button>
        <p id="off-status" class="set-status acc-status">${esc(S.off.text)}</p>
      </div></div>`;
  },

  openTv() {
    const url = location.origin + location.pathname.replace(/index\.html$/, '');
    const qr = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules; const n = qr.size; let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.data[y * n + x]) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return `<div class="screen settings">
      <img class="logo abs" src="assets/brand/logo.png" alt="BRHAMA BULL" style="left:60px;top:40px;height:110px">
      <h1 class="t set-h">ABRIR EN EL TV</h1>
      <div class="set-card otv">
        <p class="set-p">Abre el <b>navegador de la TV</b> (Chrome, Puffin, TV Bro…) y escribe esta dirección. La app corre directo en la TV, con el control remoto: no necesitas duplicar la pantalla del celular.</p>
        <p class="otv-url t">${esc(url.replace(/^https?:\/\//, ''))}</p>
        <svg class="otv-qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="Código QR de la app"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>
        <p class="set-p">O escanea el código con el celular y ábrelo allí. En la TV toca ⋮ › <b>Añadir a favoritos</b> para volver a entrar en un clic.</p>
        <button class="smallbtn" data-f data-act="settings" data-autofocus>Volver a Ajustes</button>
      </div></div>`;
  },

  install() {
    return `<div class="screen settings">
      <img class="logo abs" src="assets/brand/logo.png" alt="BRHAMA BULL" style="left:60px;top:40px;height:110px">
      <h1 class="t set-h">INSTALAR APP</h1>
      <div class="set-card inst">
        <p class="set-p"><b>Android (Chrome):</b> abre la app › ⋮ › <b>Instalar app</b> (o <b>Añadir a pantalla de inicio</b>) › Instalar.</p>
        <p class="set-p"><b>iPhone / iPad (Safari):</b> botón Compartir › <b>Añadir a pantalla de inicio</b> › Añadir.</p>
        <p class="set-p"><b>TV (Chrome / Android TV):</b> ⋮ › <b>Instalar</b> si aparece; si no, guárdala en favoritos.</p>
        <p class="set-p">Instalada, abre siempre a pantalla completa y en horizontal, y funciona sin internet.</p>
        <button class="smallbtn" data-f data-act="settings" data-autofocus>Volver a Ajustes</button>
      </div></div>`;
  },

  firstSteps() {
    const steps = buildChecklist(fsFacts());
    const done = steps.filter((x) => x.status === 'ok').length;
    const icon = { ok: '✓', bad: '✕', pending: '…' };
    return `<div class="screen settings">
      <img class="logo abs" src="assets/brand/logo.png" alt="BRHAMA BULL" style="left:60px;top:40px;height:110px">
      <h1 class="t set-h">PRIMEROS PASOS · ${done}/${steps.length}</h1>
      <ol class="fs-list">${steps.map((x) => `<li class="fs ${x.status}"><i>${icon[x.status]}</i><div><b>${esc(x.title)}</b>${x.hint && x.status === 'bad' ? `<span>${esc(x.hint)}</span>` : ''}</div></li>`).join('')}</ol>
      <div class="fs-act"><button class="bigbtn primary t sm" data-f data-act="fsRecheck" data-autofocus ${S.fs.busy ? 'disabled' : ''}>${S.fs.busy ? 'REVISANDO…' : 'VOLVER A REVISAR'}</button>
        <button class="smallbtn" data-f data-act="fsBack">Volver a Ajustes</button></div>
      <p class="set-credits fs-note">La clave de Anthropic vive solo en Supabase (secreto de la función). Aquí nunca se pide ni se muestra.</p>
    </div>`;
  },

  home() {
    const p = S.profile;
    const remind = needsWeeklyMeasure(repo.getMeasurements(p.id), today()) && localStorage.getItem(`bb.remind.${p.id}`) !== today();
    return `<div class="screen">
      <img class="bg" src="${p.banner}" alt="">
      ${remind ? `<div class="notice"><button class="nt-go" data-f data-act="remindMeasure">Toca medirte esta semana</button><button class="nt-x" data-f data-act="dismissRemind" aria-label="Descartar aviso">✕</button></div>` : ''}
      <div class="home-right">
        <button class="bigbtn t" data-f data-act="progress">PROGRESO</button>
        <button class="bigbtn t sm" data-f data-act="vision">CONTAR CON CÁMARA</button>
        <button class="bigbtn primary t" data-f data-act="plan" data-autofocus>EJERCICIOS</button>
        <p class="today">Hoy: <b>${esc(S.today.day.focus)}</b> · Semana ${S.today.week + 1}${S.today.deload ? ' (descarga)' : ''}</p>
        <button class="smallbtn" data-f data-act="editProfile">Editar perfil y equipo</button>
        <button class="smallbtn" data-f data-act="switch">Cambiar de perfil</button>
      </div>
    </div>`;
  },

  restPlan() {
    const p = S.profile;
    return `<div class="screen frame">
      <div class="plan-head"><img src="${p.bull}" alt=""><div class="sep"></div>
        <h1 class="t">PLAN DE HOY</h1><div class="sep"></div><h2 class="t">${esc(S.today.day.focus)}</h2></div>
      <div class="rest-box"><h2 class="t rest-h">Hoy toca descanso 💤</h2>
        <button class="bigbtn primary t" data-f data-act="restMobility" data-autofocus>MOVILIDAD SUAVE · 15 min</button>
        <button class="bigbtn t" data-f data-act="restTrain">ENTRENAR IGUAL</button>
        <button class="bigbtn t" data-f data-act="chooseRoutine">ELEGIR RUTINA</button></div>
    </div>`;
  },

  chooseRoutine() {
    const p = S.profile;
    const list = weekSessions(S.today.program, today()).map((r) => `<button class="bigbtn t routine" data-f data-act="pickRoutine" data-k="${r.dayKey}">
        ${DAY_ES[r.dayKey]} · ${esc(r.day.focus)}</button>`).join('');
    return `<div class="screen frame">
      <div class="plan-head"><img src="${p.bull}" alt=""><div class="sep"></div><h1 class="t">ELEGIR RUTINA</h1></div>
      <div class="rest-box">${list}<button class="smallbtn" data-f data-act="plan">Volver</button></div></div>`;
  },

  pairChoose() {
    const t = S.pt.m.program ? S.pt.m : S.pt.j;
    const list = weekSessions(t.program, today()).map((r) => `<button class="bigbtn t routine" data-f data-act="pairPick" data-k="${r.dayKey}">
        ${DAY_ES[r.dayKey]} · ${esc(r.day.focus)}</button>`).join('');
    return `<div class="screen frame">
      <div class="plan-head pp-head"><img src="assets/brand/logo.png" alt="" style="height:96px"><div class="sep"></div><h1 class="t">ELEGIR RUTINA · EN PAREJA</h1></div>
      <div class="rest-box">${list}<button class="smallbtn" data-f data-act="pairPlan">Volver</button></div></div>`;
  },

  pairRest() {
    return `<div class="screen frame">
      <div class="plan-head pp-head"><img src="assets/brand/logo.png" alt="" style="height:96px"><div class="sep"></div>
        <h1 class="t">PLAN DE HOY · EN PAREJA</h1></div>
      <div class="rest-box"><h2 class="t rest-h">Hoy toca descanso 💤</h2><p class="set-p">${esc(restMsg())}</p>
        <button class="bigbtn primary t" data-f data-act="pairMobility" data-autofocus>MOVILIDAD SUAVE · 15 min</button>
        <button class="bigbtn t" data-f data-act="pairTrain">ENTRENAR IGUAL</button>
        <button class="bigbtn t" data-f data-act="pairChoose">ELEGIR RUTINA</button></div>
    </div>`;
  },

  plan() {
    if (!canStart(planOf())) return screens.restPlan(); // never show an empty plan (SPEC §16.14)
    const p = S.profile;
    const m = planModel();
    let idx = 0;
    const rows = planOf().blocks.map((b) => `
      <div class="blk t">${b.label}</div>
      ${b.items.map((it) => {
        const i = idx++;
        const ex = CATALOG[it.exerciseId];
        return `<div class="row"><div class="th">${thumb(ex)}</div><div class="nm">${esc(ex.corto ?? ex.nombre)}</div>
          <div class="sr">${itemSummary(it)}</div><div class="tm">${fmt(m.per[i])}</div></div>`;
      }).join('')}`).join('');
    return `<div class="screen frame">
      <div class="plan-head"><img src="${p.bull}" alt=""><div class="sep"></div>
        <h1 class="t">PLAN DE HOY</h1><div class="sep"></div>
        <h2 class="t">${esc(planOf().focus)} · ${Math.round(m.total / 60000)} min</h2></div>
      <div class="plan-list">${rows}</div>
      <div class="plan-panel"><img src="${p.panel}" alt="">${(planOf().notes ?? []).length ? `<div class="plan-note">${planOf().notes.slice(0, 3).map((n) => `<p>${esc(n)}</p>`).join('')}</div>` : ''}</div>
      <button class="start t" data-f data-act="start" data-autofocus>${ICON.play}EMPEZAR</button>
    </div>`;
  },

  session() {
    const st = S.sess;
    const step = currentStep(st);
    const it = S.items[step.itemIndex];
    const ex = CATALOG[it.exerciseId];
    const p = S.profile;
    const nextIt = S.items[step.itemIndex + 1];
    const nextEx = nextIt && CATALOG[nextIt.exerciseId];
    const topbar = `<div class="topbar"><img class="logo" src="${p.bull}" alt=""><div class="sep"></div>
      <div class="focus t">${esc(planOf().focus)}</div>
      <div class="prog"><div class="bar"><i id="pbar" style="width:${progress(st) * 100}%"></i></div>
        <div class="lbl t">Ejercicio ${step.itemIndex + 1} de ${S.items.length}</div></div>
      <div class="mini-slot"></div><button class="back-btn t" data-f data-act="exit" aria-label="Volver a los ejercicios">◀ VOLVER A LOS EJERCICIOS</button></div>`;
    const buttons = () => ''; // no on-screen ANTERIOR/PAUSA/SALTAR (SPEC §16.16); keys still work: OK pausa, ◀ ▶, ▲
    const overlay = `<div class="overlay" id="ov" hidden><h2 class="t">PAUSA</h2>
      <button class="btn main t" data-f data-act="resume">${ICON.play}CONTINUAR</button>
      <button class="btn t" data-f data-act="exit">TERMINAR SESIÓN</button></div>`;

    if (step.kind === 'work') {
      const timed = it.workSec != null;
      const dots = Array.from({ length: it.sets }, (_, s) => `<span class="d ${s <= step.setIndex ? 'on' : ''}"></span>`).join('');
      return `<div class="screen frame">${topbar}
        <div class="wcard">${animator(ex)}</div>
        <div class="exname t">${esc(ex.nombre)}</div>
        <div class="setline t">SERIE ${step.setIndex + 1} DE ${it.sets} <span style="display:flex;gap:12px;margin-left:10px">${dots}</span></div>
        <div class="reps t">${timed ? `${it.workSec} SEGUNDOS` : `${it.reps} REPETICIONES`}</div>
        ${it.load ? `<div class="load">${esc(it.load)}</div>` : ''}
        ${timed ? '' : `<button class="listo t" data-act="listo">▲ LISTO</button>`}
        ${ring('work')}
        <div class="next">${nextEx
          ? `<div class="th">${thumb(nextEx)}</div><div class="tx t"><div class="a">SIGUIENTE</div><div class="b">${esc(nextEx.nombre)}</div></div>`
          : `<div class="tx t"><div class="a">ÚLTIMO EJERCICIO</div><div class="b">¡Ya casi!</div></div>`}</div>
        ${buttons('PAUSA')}${overlay}</div>`;
    }
    // rest + intro share the "PREPÁRATE" layout
    const isIntro = step.kind === 'intro';
    const timed = it.workSec != null;
    return `<div class="screen frame">${topbar}
      <div class="wcard"><div class="pill t">${isIntro ? 'ARRANCAMOS EN' : 'PREPÁRATE'}</div>${animator(ex, { still: true })}
        <div class="rest-lab t">SERIE ${step.setIndex + 1} DE ${it.sets} · ${timed ? `${it.workSec} SEGUNDOS` : `${it.reps} REPETICIONES`}</div></div>
      <div class="exname t" style="font-size:${ex.nombre.length > 22 ? 60 : 84}px">${esc(ex.nombre)}</div>
      ${ring('rest', isIntro ? 'EMPEZAMOS' : 'DESCANSO')}
      <button class="plus t ${isIntro ? 'hide' : ''}" data-act="plus">+15 S</button>
      <div class="tip t"><i></i><span>${isIntro ? esc(`Hoy: ${planOf().focus}`) : esc(TIPS[(step.itemIndex + step.setIndex) % TIPS.length])}</span></div>
      ${buttons('PAUSA')}${overlay}</div>`;
  },

  /* ======== PAREJA ======== */
  pairHome() {
    return `<div class="screen">
      <div class="ph-title t"><span class="who-m">MEMO</span> &amp; <span class="who-j">JAHZIEL</span></div>
      <div class="ph-img ph-a"><img src="${PROFILES.memo.card}" alt="MEMO"></div>
      <div class="ph-img ph-b"><img src="${PROFILES.jahziel.card}" alt="JAHZIEL"></div>
      <div class="home-right" style="top:230px">
        <button class="bigbtn t sm" data-f data-act="pairProgress">PROGRESO</button>
        <button class="bigbtn primary t sm" data-f data-act="pairPlan" data-autofocus>EJERCICIOS</button>
        <p class="today">Hoy · <b class="who-m">MEMO: ${esc(S.pt.m.day.focus)}</b><br><b class="who-j">JAHZIEL: ${esc(S.pt.j.day.focus)}</b>${S.pt.couple.ok ? '' : `<br><small>${esc(restMsg())}</small>`}</p>
        <button class="smallbtn" data-f data-act="switch">Cambiar de perfil</button>
      </div></div>`;
  },

  pairPlan() {
    const m = pairModel();
    const cell = (it, who, pair) => {
      const ex = CATALOG[it.exerciseId];
      const extra = pair.sets > it.sets ? ` +1` : '';
      const tag = it.filler ? 'Core de relleno' : it.swappedFrom ? 'Variante pareja' : pair.sets > it.sets ? 'Serie de bombeo' : '';
      const sr = it.workSec != null ? `${it.sets} × ${it.workSec}s` : `${it.sets} × ${it.reps}${extra}`;
      return `<div class="cell" data-theme="${who}"><div class="th">${thumb(ex, who)}</div>
        <div class="nm">${esc(ex.corto ?? ex.nombre)}${tag ? `<small>${tag}</small>` : ''}</div><div class="sr">${sr}</div></div>`;
    };
    let html = ''; let lastBlock = null;
    m.pairs.forEach((p, i) => {
      if (p.block !== lastBlock) {
        lastBlock = p.block;
        html += `<div class="pp-blk"><div class="blk t" data-theme="memo">${p.label}</div><div></div><div class="blk t" data-theme="jahziel">${p.label}</div></div>`;
      }
      html += `<div class="pp-row">${cell(p.a, 'memo', p)}<div class="tm">${fmt(m.per[i])}</div>${cell(p.b, 'jahziel', p)}</div>`;
    });
    return `<div class="screen">
      <div class="plan-head pp-head"><img src="assets/brand/logo.png" alt="" style="height:96px"><div class="sep"></div>
        <h1 class="t">PLAN DE HOY · EN PAREJA</h1><div class="sep"></div><h2 class="t">${Math.round(m.total / 60000)} min</h2></div>
      ${S.pt.couple.notes.length ? `<div class="pp-notes">${esc(S.pt.couple.notes.slice(0, 2).join(' · '))}${S.pt.couple.notes.length > 2 ? ` · +${S.pt.couple.notes.length - 2} más` : ''}</div>` : ''}
      <div class="pp-list">${html}</div>
      <button class="pstart t" data-f data-act="startPair" data-autofocus>${ICON.play}EMPEZAR JUNTOS</button>
    </div>`;
  },

  pairSession() {
    const st = S.pair;
    const step = P.cur(st);
    const lanes = step.lanes ?? st.steps.find((x) => x.kind === 'work').lanes;
    const pi = step.pair;
    const pair = S.pairs[pi];
    const nextPair = S.pairs[pi + 1];
    const isWork = step.kind === 'work';
    const isIntro = step.kind === 'intro';
    const repBased = isWork && step.durationMs == null;
    const topbar = `<div class="topbar p"><div class="logos"><img src="${PROFILES.memo.bull}" alt=""><img src="${PROFILES.jahziel.bull}" alt=""></div><div class="sep"></div>
      <div class="focus t">BLOQUE ${pi + 1} DE ${S.pairs.length}</div>
      <div class="prog"><div class="bar"><i id="pbar" style="width:${P.progress(st) * 100}%"></i></div><div class="lbl t">${esc(pair.label)}</div></div>
      <div class="mini-slot"></div><button class="back-btn t" data-f data-act="exit" aria-label="Volver a los ejercicios">◀ VOLVER A LOS EJERCICIOS</button></div>`;
    const half = (l) => {
      const L = lanes[l]; const who = LANES[l]; const ex = CATALOG[L.exerciseId];
      const other = PROFILES[LANES[1 - l]].name;
      const sets = pair.sets;
      const dots = Array.from({ length: sets }, (_, k) => `<span class="d ${k <= step.set ? 'on' : ''}"></span>`).join('');
      const tag = L.pump ? 'BOMBEO −30 %' : L.filler ? 'CORE' : L.swappedFrom ? 'VARIANTE' : '';
      const txt = L.workSec != null ? `${L.workSec} SEGUNDOS` : `${L.reps} REPETICIONES`;
      const load = L.load ? `<span class="ld">${esc(L.load)}</span>` : '<span></span>';
      const info = `<div class="pinfo t">SERIE ${step.set + 1} DE ${sets} ${dots}${tag ? `<span class="tag">${tag}</span>` : ''}</div>`;
      if (!isWork) {
        return `<div class="half h${l}" data-theme="${who}">
          <div class="pcardw"><div class="pill t">${isIntro ? 'ARRANCAMOS EN' : 'PREPÁRATE'}</div>${animator(ex, { still: true }, who)}</div>
          <div class="pname t">${esc(ex.nombre)}</div>${info}
          <div class="prow t"><span class="r">${txt}</span>${load}</div></div>`;
      }
      const nIt = nextPair && (l === 0 ? nextPair.a : nextPair.b);
      const nEx = nIt && CATALOG[nIt.exerciseId];
      const ready = P.laneReady(st, l);
      const action = !repBased ? '' : ready
        ? `<div class="pwait t">¡BIEN! ESPERANDO A ${other}</div>`
        : `<button class="plisto t" data-act="plisto" data-lane="${l}">▲ LISTO <span style="font-size:30px;opacity:.7">[${l + 1}]</span></button>`;
      return `<div class="half h${l}" data-theme="${who}">
        <div class="pcardw">${animator(ex, {}, who)}</div>
        <div class="pname t">${esc(ex.nombre)}</div>${info}
        <div class="prow t"><span class="r">${txt}</span>${load}</div>
        <div class="pbottom">${action}<div class="pnext">${nEx
          ? `<div class="th">${thumb(nEx, who)}</div><div class="tx t"><div class="a">SIGUIENTE</div><div class="b">${esc(nEx.corto ?? nEx.nombre)}</div></div>`
          : `<div class="tx t"><div class="a">ÚLTIMO BLOQUE</div><div class="b">¡Ya casi!</div></div>`}</div></div></div>`;
    };
    const center = isWork
      ? `${ring('work pcenter-ring')}<div class="ptog t">${repBased ? 'Cada uno pulsa LISTO al terminar' : 'Trabajan juntos'}</div>`
      : `${ring('rest pcenter-ring', isIntro ? 'EMPEZAMOS' : 'DESCANSO')}
         <button class="pplus t ${isIntro ? 'hide' : ''}" data-act="plus">+15 S</button>
         <div class="ptip t">${isIntro ? 'Hoy entrenan juntos' : esc(TIPS[(pi + step.set) % TIPS.length])}</div>`;
    return `<div class="screen frame pair-split">${topbar}${half(0)}${half(1)}${center}
      <div class="overlay" id="ov" hidden><h2 class="t">PAUSA</h2>
        <button class="btn main t" data-f data-act="resume">${ICON.play}CONTINUAR</button>
        <button class="btn t" data-f data-act="exit">TERMINAR SESIÓN</button></div></div>`;
  },

  pairDone() {
    const r = S.result;
    const half = (l) => {
      const who = LANES[l]; const pr = PROFILES[who]; const x = r[l];
      return `<div class="pd-half h${l}" data-theme="${who}"><img src="${pr.celebra}" alt=""><div class="nm t">${pr.name}</div>
        <div class="pd-stats">
          <div class="stat t"><div class="k">TIEMPO</div><div class="v">${fmt(x.durationMs)}</div></div>
          <div class="stat t"><div class="k">EJERCICIOS</div><div class="v">${x.exercisesDone}/${S.pairs.length}</div></div>
          <div class="stat t"><div class="k">SERIES</div><div class="v">${x.setsDone}</div></div></div></div>`;
    };
    return `<div class="screen"><div class="pd-title t">¡LO <span>HICIE</span><b>RON</b>!</div>${half(0)}${half(1)}
      <button class="pd-btn t" data-f data-act="pairFinish" data-autofocus>${ICON.home}VOLVER AL INICIO</button></div>`;
  },

  done() {
    const p = S.profile;
    const r = S.result;
    return `<div class="screen done">
      <img class="art" src="${p.celebra}" alt="">
      <div class="ok t">${ICON.check}SESIÓN COMPLETADA</div>
      <h1 class="t">${esc(p.congrats[0])}<span>${esc(p.congrats[1])}</span></h1>
      <div class="stats">
        <div class="stat t"><div class="k">TIEMPO</div><div class="v">${fmt(r.durationMs)}</div></div>
        <div class="stat t"><div class="k">EJERCICIOS</div><div class="v">${r.exercisesDone}/${S.items.length}</div></div>
        <div class="stat t"><div class="k">SERIES</div><div class="v">${r.setsDone}</div></div>
      </div>
      <button class="home-btn t" data-f data-act="finish" data-autofocus>${ICON.home}VOLVER AL INICIO</button>
    </div>`;
  },
};

S.fs = { fn: 'unknown', hasKey: false, busy: false };
function fsFacts() {
  return { googleConfigured: readMusicConfig().missing.length === 0, googleLinked: gLinked() || gValid(), songs: S.sync.lib?.length ?? 0,
    supabaseConfigured: account.state.configured, signedIn: account.state.signedIn, fn: S.fs.fn, hasKey: S.fs.hasKey };
}
async function fsCheck() {
  S.fs.busy = true; render();
  try { await refreshLib(); } catch { /* ignore */ }
  const r = await account.checkBackend(); S.fs.fn = r.fn; S.fs.hasKey = r.hasKey; S.fs.busy = false;
  if (S.screen === 'firstSteps') render();
}

function ring(kind, label = 'TRABAJO') {
  return `<div class="ring ${kind}"><svg viewBox="0 0 100 100"><circle class="tr" cx="50" cy="50" r="44"/><circle class="ar" id="arc" cx="50" cy="50" r="44" stroke-dashoffset="0"/></svg>
    <div class="mid t"><div class="big" id="clock">00:00</div><div class="lab">${label}</div></div></div>`;
}
const autoIf = (c) => (c ? 'data-autofocus' : '');

/* ---------- PAREJA model & control ---------- */
function pairModel() {
  const pairs = P.buildPairs(S.pt.couple.plans.memo, S.pt.couple.plans.jahziel, CATALOG);
  const steps = P.buildPairSteps(pairs, CATALOG);
  const per = pairs.map((p, i) => steps.filter((x) => x.kind === 'work' && x.pair === i).reduce((a, x) => a + x.targetMs, 0)
    + Math.max(p.a.restSec ?? 60, p.b.restSec ?? 60) * 1000 * p.sets);
  const total = steps.reduce((a, x) => a + (x.kind === 'work' ? x.targetMs : x.durationMs), 0);
  return { pairs, steps, per, total };
}

function startPair() {
  const m = pairModel();
  if (!m.steps.some((x) => x.kind === 'work')) { toast('El plan en pareja no tiene ejercicios.'); S.screen = 'pairRest'; render(); return; }
  S.pairs = m.pairs;
  S.pair = P.createPair(m.steps);
  S.screen = 'pairSession';
  S.lastSec = null;
  window.__sessionActive = true;
  keepAwake(true);
  render();
}

function endPair(finished) {
  logPair(finished);
  window.__sessionActive = false;
  keepAwake(false);
  if (finished) { S.result = P.stats(S.pair, S.pairs); S.screen = 'pairDone'; beepGo(); } else S.screen = 'pairPlan';
  S.pair = null;
  render();
  void account.syncNow();
}

function applyPair(fn) {
  const before = S.pair;
  S.pair = fn(before);
  if (S.pair.finished) return endPair(true);
  if (S.pair.index !== before.index) { S.lastSec = null; beepGo(); }
  render();
}

function paintClockPair() {
  const st = S.pair;
  const step = P.cur(st);
  const clock = stage.querySelector('#clock');
  const arc = stage.querySelector('#arc');
  if (!clock) return;
  const C = 276.46;
  const rem = P.remainingMs(st);
  if (rem == null) {
    clock.textContent = fmt(st.elapsedMs);
    arc.style.strokeDashoffset = C * (1 - Math.min(1, st.elapsedMs / step.targetMs));
  } else {
    clock.textContent = fmt(Math.ceil(rem / 1000) * 1000);
    const total = P.limit(st);
    arc.style.strokeDashoffset = C * (1 - (total ? rem / total : 0));
  }
  const bar = stage.querySelector('#pbar');
  if (bar) bar.style.width = `${P.progress(st) * 100}%`;
}

/* ---------- rendering ---------- */
function render() {
  fit();
  stage.dataset.theme = S.profile?.theme ?? 'none';
  stage.innerHTML = screens[S.screen]();
  stage.appendChild(musicRoot); // root-mounted: survives every screen change
  mountAnimators(stage);
  armVideoFallback();
  if (S.screen === 'session' && S.sess) { const nx = S.items[currentStep(S.sess).itemIndex + 1]; preloadNext(nx ? [{ id: nx.exerciseId, who: S.profile?.id }] : []); }
  else if (S.screen === 'pairSession' && S.pair) { const nx = S.pairs[P.cur(S.pair).pair + 1]; preloadNext(nx ? [{ id: nx.a.exerciseId, who: 'memo' }, { id: nx.b.exerciseId, who: 'jahziel' }] : []); }
  else preloadNext([]);
  musicRoot.dataset.screen = S.screen;
  const el = stage.querySelector('[data-autofocus]') ?? focusables(stage)[0];
  el?.focus({ preventScroll: true });
  if (S.screen === 'session') paintClock();
  if (S.screen === 'pairSession') paintClockPair();
  void prog.afterRender();
}

function toast(msg) {
  stage.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  stage.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

function paintClock() {
  const st = S.sess;
  const step = currentStep(st);
  const clock = stage.querySelector('#clock');
  const arc = stage.querySelector('#arc');
  if (!clock) return;
  const C = 276.46;
  let text; let p;
  const lim = remainingMs(st);
  if (lim == null) { // rep-based work: count up, ring fills toward the estimate
    text = fmt(st.elapsedMs); p = Math.min(1, st.elapsedMs / step.targetMs);
    arc.style.strokeDashoffset = C * (1 - p);
  } else {
    text = fmt(Math.ceil(lim / 1000) * 1000);
    const total = step.durationMs + st.extraMs;
    p = total ? lim / total : 0; // countdown: arc drains
    arc.style.strokeDashoffset = C * (1 - p);
  }
  clock.textContent = text;
  const bar = stage.querySelector('#pbar');
  if (bar) bar.style.width = `${progress(st) * 100}%`;
}

/* ---------- session control ---------- */
function startSession() {
  if (!canStart(planOf())) { toast('Este plan no tiene ejercicios. Elige movilidad o una rutina.'); S.screen = 'restPlan'; render(); return; }
  const m = planModel();
  S.items = m.items;
  S.sess = createSession(m.steps);
  S.screen = 'session';
  S.lastSec = null;
  window.__sessionActive = true;
  keepAwake(true);
  render();
}

function logSolo(completed) {
  const st = S.sess; if (!st || !st.setsDone.length) return;
  repo.addLog({ date: today(), profile: S.profile.id, day: S.overKey ?? S.today.dayKey, week: S.today.week, completed, mode: 'solo',
    sets: S.items.map((it, i) => ({ exerciseId: it.exerciseId, planned: it.sets, done: st.setsDone.filter((k) => k.startsWith(`${i}:`)).length, reps: it.reps, loadKg: it.loadKg })) });
}
function logPair(completed) {
  const st = S.pair; if (!st) return;
  const coupleId = st.coupleId || (st.coupleId = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())));
  LANES.forEach((who, l) => {
    if (!st.done[l].length) return;
    const t = S.pt[who === 'memo' ? 'm' : 'j'];
    repo.addLog({ coupleId, date: today(), profile: who, day: t.dayKey, week: t.week, completed, mode: 'pareja',
      sets: S.pairs.map((p, i) => ({ it: l ? p.b : p.a, i })).filter((x) => !x.it.filler)
        .map(({ it, i }) => ({ exerciseId: it.exerciseId, planned: it.sets, done: st.done[l].filter((k) => k.startsWith(`${i}:`)).length, reps: it.reps, loadKg: it.loadKg })) });
  });
}
function endSession(finished) {
  logSolo(finished);
  window.__sessionActive = false;
  keepAwake(false);
  if (finished) {
    S.result = stats(S.sess, S.items);
    S.screen = 'done';
    beepGo();
  } else {
    S.screen = 'plan';
  }
  S.sess = null;
  render();
  void account.syncNow();
}

/** Apply a pure transition and repaint only if the step changed. */
function apply(fn) {
  const before = S.sess;
  const after = fn(before);
  S.sess = after;
  if (after.finished) return endSession(true);
  if (after.index !== before.index) { S.lastSec = null; beepGo(); render(); } else paintClock();
}

function setPaused(on) {
  const pair = S.screen === 'pairSession';
  if ((pair ? S.pair : S.sess).paused === on) return;
  if (pair) S.pair = P.togglePause(S.pair); else S.sess = togglePause(S.sess);
  setAnimatorsPaused(on);
  const ov = stage.querySelector('#ov');
  if (ov) {
    ov.hidden = !on;
    if (on) ov.querySelector('[data-act="resume"]').focus(); else document.activeElement?.blur();
  }
}

let last = performance.now();
setInterval(() => {
  const now = performance.now();
  const dt = (now - last) * SPEED; // real elapsed time: no drift, correct after a hidden tab
  last = now;
  if (S.screen === 'pairSession' && S.pair && !S.pair.paused) {
    const b = S.pair;
    const a = P.tick(b, dt);
    S.pair = a;
    if (a.finished) return endPair(true);
    if (a.index !== b.index || a.ready !== b.ready) { S.lastSec = null; beepGo(); render(); return; }
    paintClockPair();
    const rem = P.remainingMs(a);
    if (rem != null && SPEED === 1) {
      const sec = Math.ceil(rem / 1000);
      if (sec <= 3 && sec > 0 && sec !== S.lastSec) { S.lastSec = sec; beepTick(); }
    }
    return;
  }
  if (S.screen !== 'session' || !S.sess || S.sess.paused) return;
  const before = S.sess;
  const after = tick(before, dt);
  S.sess = after;
  if (after.finished) return endSession(true);
  if (after.index !== before.index) { S.lastSec = null; beepGo(); render(); return; }
  paintClock();
  const rem = remainingMs(after); // 3-2-1 beeps on countdown phases
  if (rem != null && SPEED === 1) {
    const sec = Math.ceil(rem / 1000);
    if (sec <= 3 && sec > 0 && sec !== S.lastSec) { S.lastSec = sec; beepTick(); }
  }
}, 100);


/* ---------- onboarding (SPEC §6) ---------- */
function startOnb(id) {
  S.profile = PROFILES[id];
  S.onb = { id, step: 0, draft: newDraft(id, repo.getProfile(id)) };
  S.screen = 'onb'; render();
}
const DAY_ES = { lun: 'LUNES', mar: 'MARTES', mie: 'MIÉRCOLES', jue: 'JUEVES', vie: 'VIERNES', sab: 'SÁBADO', dom: 'DOMINGO' };
const lvls = () => ({ memo: repo.getProfile('memo')?.level ?? 'principiante', jahziel: repo.getProfile('jahziel')?.level ?? 'principiante' });
/** Rest day together: swap the resting profile(s) for mobility or a make-up session, then rebuild the couple plan. */
function pairOverride(choose) {
  const next = {};
  for (const [k, id] of [['m', 'memo'], ['j', 'jahziel']]) {
    const t = S.pt[k]; const c = choose(id, t);
    next[k] = c ? { ...t, day: c.day, dayKey: c.key ?? t.dayKey } : t;
  }
  S.pt = { ...S.pt, ...next };
  S.pt.couple = coupleDay(S.pt.m.day, S.pt.j.day, lvls(), true);
  S.screen = 'pairPlan'; render();
}
function restMsg() {
  const r = S.pt.couple.resting ?? [];
  const nm = r.map((w) => PROFILES[w].name).join(' y ');
  return `${nm} ${r.length > 1 ? 'no entrenan' : 'no entrena'} fuerza hoy (descanso o movilidad). Cada uno sigue su día.`;
}
function onbActions() {
  const set = (fn) => { S.onb.draft = fn(S.onb.draft); render(); };
  return {
    onbPreset: (d) => set((x) => applyPreset(x, d.k)),
    onbEmph: (d) => set((x) => toggleEmphasis(x, d.k)),
    onbKg: (d) => set((x) => toggleKg(x, Number(d.k))),
    onbTog: (d) => set((x) => ({ ...x, [d.k]: !x[d.k] })),
    onbLevel: (d) => set((x) => ({ ...x, level: d.k })),
    onbH: (d) => set((x) => ({ ...x, heightCm: stepHeight(x.heightCm, Number(d.k)) })),
    onbSkipH() { S.onb.draft = { ...S.onb.draft, heightCm: undefined }; actions.onbNext(); },
    onbNext() { S.onb.step = Math.min(4, S.onb.step + 1); render(); },
    onbBack() { if (S.onb.step === 0) { S.onb = null; S.profile = null; S.screen = 'select'; render(); } else { S.onb.step -= 1; render(); } },
    onbSave() {
      const id = S.onb.id;
      repo.saveProfile(toProfile(S.onb.draft, today()));
      repo.clearProgram(id); // equipment/level changed ⇒ new 4-week program
      S.onb = null;
      actions.pick({ id });
      toast('Perfil guardado · programa de 4 semanas listo');
    },
  };
}

/* ---------- actions ---------- */
const vision = makeVision({ getProfile: () => S.profile, esc, toast });
const actions = {
  vision() { vision.open(); },
  ...prog.actions,
  pick(d) {
    S.last = d.id; S.profile = PROFILES[d.id]; S.over = null; S.overKey = null;
    void startMusic(d.id); musicSession(d.id);
    S.today = todayPlan(repo, d.id, today());
    if (!S.today) { startOnb(d.id); return; } // first time: onboarding (SPEC §6)
    S.screen = 'home'; render();
  },
  remindMeasure() { actions.progress(); actions.newMeas(); },
  dismissRemind() { localStorage.setItem(`bb.remind.${S.profile.id}`, today()); render(); },
  restMobility() { S.over = gentleMobility(repo.getProfile(S.profile.id)); S.overKey = S.today.dayKey; S.screen = 'plan'; render(); },
  restTrain() {
    const r = pickTrainAnyway(repo.getProfile(S.profile.id), S.today.program, repo.getLogs(), today());
    S.over = r.day; S.overKey = r.dayKey; S.screen = 'plan'; render();
  },
  chooseRoutine() { S.screen = 'chooseRoutine'; render(); },
  pickRoutine(d) {
    const r = weekSessions(S.today.program, today()).find((x) => x.dayKey === d.k);
    if (!r) return;
    S.over = r.day; S.overKey = r.dayKey; S.screen = 'plan'; render();
  },
  pairChoose() { S.screen = 'pairChoose'; render(); },
  pairPick(d) {
    pairOverride((id, t) => {
      if (t.day.kind === 'training') return null;
      const r = weekSessions(t.program, today()).find((x) => x.dayKey === d.k);
      return r ? { day: r.day, key: r.dayKey } : null;
    });
  },
  pairMobility() { pairOverride((id) => ({ day: gentleMobility(repo.getProfile(id)), key: null })); },
  pairTrain() {
    pairOverride((id, t) => {
      if (t.day.kind === 'training') return null;
      const r = pickTrainAnyway(repo.getProfile(id), t.program, repo.getLogs(), today());
      return { day: r.day, key: r.dayKey };
    });
  },
  editProfile() { startOnb(S.profile.id); },
  ...onbActions(),
  settings() { S.screen = 'settings'; render(); refreshLib(); refreshOff(); },
  prepOff() { prepOffline(); },
  settingsBack() { S.screen = 'select'; render(); },
  openTv() { S.screen = 'openTv'; render(); },
  install() { S.screen = 'install'; render(); },
  camSecs(d) { localStorage.setItem(CAM_KEY, String(normalizeCamSecs(d.k))); render(); },
  firstSteps() { S.screen = 'firstSteps'; render(); void fsCheck(); },
  fsRecheck() { void fsCheck(); },
  fsBack() { S.screen = 'settings'; render(); refreshLib(); refreshOff(); },
  sync() { runSync(false); },
  gConnect() { closeGNotice(); void runSync(false); },
  gLater() { closeGNotice(); },
  accLink() { account.sendLink(stage.querySelector('#acc-email')?.value ?? ''); },
  accSync() { account.syncNow(); },
  accOut() { account.signOut(); },
  home() { actions.switch(); },
  switch() { S.over = null; S.overKey = null; S.profile = null; S.screen = 'select'; render(); },
  plan() { S.screen = S.today.day.kind !== 'training' && !S.over ? 'restPlan' : 'plan'; render(); },
  start() { startSession(); },
  pause() { setPaused(true); },
  resume() { setPaused(false); },
  exit() { if (S.screen === 'pairSession') endPair(false); else endSession(false); },
  prev() { if (S.screen === 'pairSession') applyPair(P.prev); else apply(prev); },
  skip() { if (S.screen === 'pairSession') applyPair(P.skip); else apply(skip); },
  listo() { apply(listo); },
  plus() { if (S.screen === 'pairSession') applyPair(P.addRest); else apply(addRest); },
  finish() { S.over = null; S.overKey = null; S.today = todayPlan(repo, S.profile.id, today()); S.screen = 'home'; render(); },
  pickPair() {
    const m = todayPlan(repo, 'memo', today()); const j = todayPlan(repo, 'jahziel', today());
    const missing = !m ? 'memo' : !j ? 'jahziel' : null;
    if (missing) { toast(`Primero completa el perfil de ${PROFILES[missing].name}`); setTimeout(() => startOnb(missing), 900); return; }
    S.pt = { m, j, couple: coupleDay(m.day, j.day, lvls()) };
    S.profile = PAIR; S.last = 'pair'; S.screen = 'pairHome'; render(); void startMusic('pair'); musicSession('pair');
  },
  pairProgress() { S.screen = 'pairProgress'; render(); },
  pairBack() { S.screen = 'pairHome'; render(); },
  pairPlan() { S.screen = S.pt.couple.ok ? 'pairPlan' : 'pairRest'; render(); },
  startPair() { startPair(); },
  pairFinish() { S.pt = { ...S.pt, m: todayPlan(repo, 'memo', today()), j: todayPlan(repo, 'jahziel', today()) }; S.pt.couple = coupleDay(S.pt.m.day, S.pt.j.day, lvls()); S.screen = 'pairHome'; render(); },
  plisto(d) { applyPair((s) => P.listo(s, Number(d.lane))); },
};

stage.addEventListener('click', (e) => {
  unlock();
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el.dataset);
});

function back() {
  if (vision.isOpen()) return; // the vision overlay handles its own Back
  if (stage.querySelector('#g-ov')) { closeGNotice(); return; }
  if (S.screen === 'openTv' || S.screen === 'install') actions.settings();
  else if (S.screen === 'firstSteps') actions.fsBack();
  else if (S.screen === 'settings') actions.settingsBack();
  else if (S.screen === 'progress') actions.progBack();
  else if (S.screen === 'measure') actions.measBack();
  else if (S.screen === 'evolution' || S.screen === 'result') actions.progress();
  else if (S.screen === 'pairProgress') actions.pairBack();
  else if (S.screen === 'onb') actions.onbBack();
  else if (S.screen === 'home') actions.switch();
  else if (S.screen === 'plan' || S.screen === 'restPlan') { S.over = null; S.overKey = null; S.screen = 'home'; render(); }
  else if (S.screen === 'done') actions.finish();
  else if (S.screen === 'pairHome') actions.switch();
  else if (S.screen === 'pairPlan' || S.screen === 'pairRest') { S.screen = 'pairHome'; render(); }
  else if (S.screen === 'pairDone') actions.pairFinish();
}

stage.addEventListener('input', (e) => { if (e.target.id === 'lim' && S.onb) S.onb.draft.limitations = e.target.value; prog.onInput(e); });
window.addEventListener('keydown', (e) => {
  unlock();
  if (e.target?.tagName === 'INPUT') { if (e.key === 'Enter') e.target.blur(); return; } // typing: arrows/keys belong to the field
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const pairMode = S.screen === 'pairSession' && S.pair;
  if ((S.screen === 'session' || S.screen === 'pairSession') && videoKey(e)) { e.preventDefault(); return; }
  const running = (S.screen === 'session' && S.sess && !S.sess.paused) || (pairMode && !S.pair.paused);
  if (running) { // ▼ selects VOLVER A LOS EJERCICIOS; OK then confirms it; any other key just releases it
    const bb = stage.querySelector('.back-btn'), onBack = !!bb && document.activeElement === bb;
    if (e.key === 'ArrowDown') { bb?.focus(); e.preventDefault(); return; }
    if (onBack && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); actions.exit(); return; }
    if (onBack && !isBack(e)) bb.blur();
  }
  if (pairMode && running) { // couple shortcuts (SPEC §11.1)
    const k = e.key;
    if (k === 'Enter' || k === ' ' || isBack(e)) setPaused(true);
    else if (k === 'ArrowRight') applyPair(P.skip);
    else if (k === 'ArrowLeft') applyPair(P.prev);
    else if (k === 'ArrowUp') applyPair(P.addRest);
    else if (k === '1') applyPair((s) => P.listo(s, 0));
    else if (k === '2') applyPair((s) => P.listo(s, 1));
    else return;
    e.preventDefault();
    return;
  }
  if (running) { // remote shortcuts (SPEC §11)
    const k = e.key;
    if (k === 'Enter' || k === ' ' || isBack(e)) { setPaused(true); }
    else if (k === 'ArrowRight') apply(skip);
    else if (k === 'ArrowLeft') apply(prev);
    else if (k === 'ArrowUp') apply(currentStep(S.sess).kind === 'rest' ? addRest : listo);
    else return;
    e.preventDefault();
    return;
  }
  if ((S.screen === 'session' && S.sess?.paused || pairMode && S.pair.paused) && isBack(e)) { setPaused(false); e.preventDefault(); return; }
  if (KEYS[e.key]) { move(KEYS[e.key], stage); e.preventDefault(); return; }
  if (isBack(e)) { back(); e.preventDefault(); }
});

/** Always 16:9 landscape: the 1920×1080 stage is scaled to fit whatever screen it runs on (SPEC §16.15). */
function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', fit);
fit();
initFullscreen();
mountMusicPlayer(musicRoot, { onHome: () => actions.home() });
void account.init();
fetch('assets/ex/manifest.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((m) => { FRAMES = m; render(); openFromHash(); });
render();

/* Phone link from the TV's QR: #medir=memo opens that profile's new-measurement screen. */
function openFromHash() {
  const id = location.hash.match(/medir=(memo|jahziel)/)?.[1]; if (!id) return;
  actions.pick({ id }); if (S.screen === 'home') { actions.progress(); actions.newMeas(); }
}

// Handy for tests / debugging
window.__bb = { S, actions, render, P, music: { cache }, measurePhoto };

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const had = !!navigator.serviceWorker.controller; // first install is not an update
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) return;
    const t = setInterval(() => { if (!window.__sessionActive) { clearInterval(t); location.reload(); } }, 1500); // new version: reload once no workout is running
  });
}
