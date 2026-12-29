// ===========================================================================
// EURO HAUL — main game orchestrator
// ===========================================================================
import * as THREE from 'three';
import {
  ROAD, PAINTS, SAVE_KEY, clamp, wrapS, wrapDelta, angleDiff,
  fmtMoney, fmtHours, levelInfo,
} from './config.js';
import { createWorld } from './world.js';
import { createTruck } from './truck.js';
import { GameAudio } from './audio.js';
import { generateJobs, settleJob } from './jobs.js';
import {
  icon, ticketHTML, jobCardHTML, freeJobCardHTML, jobsModalHTML, garageModalHTML,
  settingsModalHTML, helpModalHTML, pauseModalHTML, completeModalHTML,
} from './views.js';
import { drawSpeedo, buildCompassHTML, drawMinimap } from './hud.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2;
const MENU_HOURS = 18.25;
const CAM_NAMES = ['チェイス', 'ワイド', 'サイド', 'コックピット'];
const LANDMARK_Z = { windmill: -38, skyline: 46, church: 42, wheel: -55, duomo: 40 };

const DEFAULT_PROFILE = {
  money: 2500, xp: 0, deliveries: 0, distanceKm: 0, paint: PAINTS[0].hex,
  city: 0, muted: false, volume: 0.7, steerSens: 1, clock: 16.5,
};

function loadProfile() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const data = JSON.parse(raw);
    const p = { ...DEFAULT_PROFILE, ...(data && typeof data === 'object' ? data : {}) };
    p.money = Math.max(0, Number(p.money) || 0);
    p.xp = Math.max(0, Number(p.xp) || 0);
    p.deliveries = Math.max(0, Math.floor(Number(p.deliveries) || 0));
    p.distanceKm = Math.max(0, Number(p.distanceKm) || 0);
    p.city = clamp(Math.floor(Number(p.city) || 0), 0, 4);
    if (!PAINTS.some(x => x.hex.toLowerCase() === String(p.paint).toLowerCase())) p.paint = PAINTS[0].hex;
    p.volume = clamp(Number(p.volume) || 0, 0, 1);
    p.steerSens = clamp(Number(p.steerSens) || 1, 0.6, 1.4);
    p.muted = !!p.muted;
    p.clock = Number.isFinite(Number(p.clock)) ? ((Number(p.clock) % 24) + 24) % 24 : 16.5;
    return p;
  } catch (err) {
    console.warn('Save data could not be loaded:', err);
    return { ...DEFAULT_PROFILE };
  }
}
let profile = loadProfile();
function saveProfile() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (err) { /* storage can be unavailable */ }
}

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const canvas = $('scene');
const loadingEl = $('loading');
const menuEl = $('menu');
const hudEl = $('hud');
const backdropEl = $('modal-backdrop');
const modalEl = $('modal');
const fadeEl = $('fade');
const compassStrip = $('compass-strip');
const compassDest = $('compass-dest');
const speedoCanvas = $('speedo');
const minimapCanvas = $('minimap');
const jobCardEl = $('job-card');
const yardPromptEl = $('yard-prompt');
const warnEl = $('warn-offroad');
const gearHintEl = $('gear-hint');
const toastsEl = $('toasts');
const limitSignEl = $('speed-limit');
const limitNumEl = $('limit-num');
const clockEl = $('clock');
const roadStripEl = $('road-strip');
const roadRefEl = $('road-ref');
const roadNameEl = $('road-name');
const roadCcEl = $('road-cc');
const roadNextEl = $('road-next');
let ypTextEl, ypActionEl, ypCountEl, ypBarEl;

// ---------------------------------------------------------------------------
// Application state
// ---------------------------------------------------------------------------
const state = {
  screen: 'loading',          // loading | menu | game
  modal: null,                // jobs | garage | settings | help | pause | complete | null
  modalBack: null,            // 'pause' when settings/help were opened from pause
  modalClosable: true,
  transitioning: false,
  time: 0,
  hours: profile.clock,
  jobs: [],
  activeJob: null,
  phase: null,                // loading | deliver
  targetCity: null,
  routePoints: [],
  afterComplete: false,
  result: null,
  camMode: 0,
  shake: 0,
  collisionCooldown: 0,
  lastLimit: 0,
  speedTimer: 0,
  miniTimer: 0,
  compassTimer: 0,
  textTimer: 0,
  hudDirty: true,
  warnText: '',
  gearHint: '',
};

const player = {
  x: 0, y: 0, z: 0, yaw: 0, trailerYaw: 0, speed: 0, steer: 0, rpm: 650, gear: 1,
  roadIdx: null, s: 0, lateral: ROAD.LANE_SLOW, spin: 0, odometer: 0,
  indicator: null, blinkOn: false, blinkT: 0, highBeam: false,
  holdTimer: 0, inYard: false, offroad: false, wrongWay: false,
  braking: false, reversing: false, throttle: 0,
};

const input = {
  keys: new Set(),
  touch: { gas: false, brake: false, left: false, right: false, horn: false, pointerIds: new Map() },
};

let renderer, scene, camera, world, truck, audio;
let menuCamBase = new THREE.Vector3();
let menuCamTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let camSnap = true;
let minimapCtxTime = 0;

// ---------------------------------------------------------------------------
// Audio helpers
// ---------------------------------------------------------------------------
function ensureAudio() {
  if (!audio) return;
  audio.init();
  audio.setMuted(profile.muted);
  audio.setVolume(profile.volume);
}
function updateSoundUI() {
  const sm = $('btn-sound-menu');
  if (sm) { sm.innerHTML = icon(profile.muted ? 'soundOff' : 'sound'); sm.classList.toggle('is-off', profile.muted); sm.setAttribute('aria-label', profile.muted ? 'サウンドをオン' : 'サウンドをオフ'); }
  const sw = $('set-sound');
  if (sw) { sw.classList.toggle('on', !profile.muted); sw.setAttribute('aria-checked', String(!profile.muted)); }
}
function toggleSound() {
  profile.muted = !profile.muted;
  if (audio) { ensureAudio(); audio.setMuted(profile.muted); }
  updateSoundUI();
  saveProfile();
  if (state.screen === 'game') showToast(profile.muted ? 'サウンドをオフにしました' : 'サウンドをオンにしました', 'info');
  else if (audio) audio.click();
}

// ---------------------------------------------------------------------------
// Static chrome setup
// ---------------------------------------------------------------------------
function setupStaticUI() {
  $('btn-sound-menu').innerHTML = icon(profile.muted ? 'soundOff' : 'sound');
  $('btn-settings-menu').innerHTML = icon('settings');
  $('btn-help-menu').innerHTML = icon('help');
  $('ic-career').innerHTML = icon('career');
  $('ic-free').innerHTML = icon('free');
  $('ic-garage').innerHTML = icon('garage');
  $('btn-pause-mini').innerHTML = icon('pause');
  for (const el of document.querySelectorAll('.tbtn[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  $('touch-controls').addEventListener('contextmenu', (e) => e.preventDefault());
  compassStrip.innerHTML = buildCompassHTML(3);
}

// ---------------------------------------------------------------------------
// Save/menu rendering
// ---------------------------------------------------------------------------
function currentCity() { return world.cities[profile.city] || world.cities[0]; }

function renderMenu() {
  const info = levelInfo(profile.xp);
  $('menu-money').textContent = fmtMoney(profile.money);
  $('menu-level').textContent = 'Lv.' + info.level;
  $('stat-deliveries').textContent = profile.deliveries + ' 件';
  $('stat-distance').textContent = Math.round(profile.distanceKm).toLocaleString('en-US') + ' km';
  $('stat-title').textContent = info.title;
  $('stat-xp').textContent = info.next ? `${profile.xp} / ${info.next.xp}` : `${profile.xp} / MAX`;
  $('stat-xp-bar').style.width = Math.round(info.progress * 100) + '%';
  const city = currentCity();
  $('featured-origin').textContent = 'FROM ' + city.name.toUpperCase();
  $('featured-jobs').innerHTML = state.jobs.slice(0, 3).map(ticketHTML).join('');
  updateSoundUI();
}

function setScreen(screen) {
  state.screen = screen;
  menuEl.classList.toggle('hidden', screen !== 'menu');
  hudEl.classList.toggle('hidden', screen !== 'game');
  $('vignette').style.opacity = screen === 'game' ? '0.85' : '1';
  if (screen === 'menu') $('touch-controls').style.display = '';
}

// ---------------------------------------------------------------------------
// Modal framework
// ---------------------------------------------------------------------------
function clearInputs() {
  input.keys.clear();
  input.touch.gas = input.touch.brake = input.touch.left = input.touch.right = input.touch.horn = false;
  input.touch.pointerIds.clear();
  for (const el of document.querySelectorAll('.tbtn.active')) el.classList.remove('active');
  if (audio) audio.setHorn(false);
}

function setModal(name, html, opts = {}) {
  state.modal = name;
  state.modalBack = opts.back || null;
  state.modalClosable = opts.closable !== false;
  modalEl.innerHTML = html;
  backdropEl.classList.remove('hidden');
  clearInputs();
  if (opts.bind) opts.bind();
}

function closeModal() {
  if (!state.modal) return;
  if (!state.modalClosable) return;
  const back = state.modalBack;
  state.modal = null; state.modalBack = null; state.modalClosable = true;
  modalEl.innerHTML = '';
  backdropEl.classList.add('hidden');
  clearInputs();
  if (back === 'pause') openPauseModal();
}

function openJobsModal() {
  const city = currentCity();
  setModal('jobs', jobsModalHTML(state.jobs, profile, city, state.afterComplete && state.screen === 'game' && !state.activeJob), { closable: true });
}

function bindGaragePaint() {
  // paint buttons are handled by the delegated document click listener
}

function openGarageModal() {
  setModal('garage', garageModalHTML(profile, currentCity(), PAINTS), { closable: true, bind: bindGaragePaint });
}

function bindSettings() {
  const snd = $('set-sound');
  if (snd) snd.addEventListener('click', toggleSound);
  const vol = $('set-volume'), volOut = $('set-volume-out');
  if (vol) vol.addEventListener('input', () => {
    profile.volume = clamp(Number(vol.value) / 100, 0, 1);
    if (volOut) volOut.textContent = Math.round(profile.volume * 100) + '%';
    if (audio) { ensureAudio(); audio.setVolume(profile.volume); }
    saveProfile();
  });
  const st = $('set-steer'), stOut = $('set-steer-out');
  if (st) st.addEventListener('input', () => {
    profile.steerSens = clamp(Number(st.value) / 100, 0.6, 1.4);
    if (stOut) stOut.textContent = Math.round(profile.steerSens * 100) + '%';
    saveProfile();
  });
  const resetBtn = $('btn-reset-save');
  if (resetBtn) {
    let armed = false, timer = 0;
    resetBtn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        resetBtn.textContent = 'もう一度押して初期化';
        resetBtn.classList.add('solid');
        clearTimeout(timer);
        timer = setTimeout(() => { armed = false; resetBtn.textContent = 'リセット'; resetBtn.classList.remove('solid'); }, 3200);
        return;
      }
      clearTimeout(timer);
      profile = { ...DEFAULT_PROFILE };
      state.hours = profile.clock;
      state.jobs = generateJobs(profile.city, world, profile.deliveries);
      state.afterComplete = false;
      if (audio) { audio.setMuted(false); audio.setVolume(profile.volume); }
      if (truck) truck.setPaint(profile.paint);
      saveProfile();
      closeModal();
      if (state.screen === 'game') goMenu();
      renderMenu();
      audio?.chime();
    });
  }
}

function openSettingsModal(back = null) {
  const backLabel = back === 'pause' ? '戻る' : '完了';
  setModal('settings', settingsModalHTML(profile, backLabel), { back, closable: true, bind: bindSettings });
}
function openHelpModal(back = null) {
  setModal('help', helpModalHTML(), { back, closable: true });
}
function openPauseModal() {
  if (state.screen !== 'game') return;
  setModal('pause', pauseModalHTML(state.activeJob, state.phase, profile), { closable: true });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const act = b.dataset.action;
  if (act === 'start-job') {
    const job = state.jobs.find(j => j.id === b.dataset.jobId);
    if (job) { audio?.click(); startJobFromUI(job); }
    return;
  }
  if (act === 'close-modal') { audio?.click(); closeModal(); return; }
  if (act === 'menu') { audio?.click(); closeModal(); goMenu(); return; }
  if (act === 'open-settings') { audio?.click(); openSettingsModal('pause'); return; }
  if (act === 'open-help') { audio?.click(); openHelpModal('pause'); return; }
  if (act === 'next-job') {
    audio?.click();
    state.afterComplete = true;
    closeModal();
    openJobsModal();
    return;
  }
  if (act === 'paint') {
    const hex = b.dataset.hex;
    if (hex && profile.paint.toLowerCase() !== hex.toLowerCase()) {
      profile.paint = hex;
      truck.setPaint(hex);
      saveProfile();
      audio?.click();
      for (const el of modalEl.querySelectorAll('.paint-swatch')) {
        const on = el.dataset.hex.toLowerCase() === hex.toLowerCase();
        el.classList.toggle('active', on);
        el.setAttribute('aria-pressed', String(on));
      }
    }
    return;
  }
});

backdropEl.addEventListener('mousedown', (e) => {
  if (e.target === backdropEl && state.modal && state.modalClosable) { audio?.click(); closeModal(); }
});

// ---------------------------------------------------------------------------
// Three.js world boot
// ---------------------------------------------------------------------------
function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(1, window.innerHeight), 0.15, 20000);

  world = createWorld(scene, renderer);
  truck = createTruck(profile.paint);
  scene.add(truck.root);
  scene.add(truck.trailer);

  audio = new GameAudio();
  audio.setMuted(profile.muted);
  audio.setVolume(profile.volume);

  state.jobs = generateJobs(profile.city, world, profile.deliveries);
  window.addEventListener('resize', onResize);
  onResize();
}

function onResize() {
  if (!renderer || !camera) return;
  const w = window.innerWidth, h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

const HITCH = -0.5;
const TRAILER_L = 9.6;
const MIN_LAT = 3.58;
const MAX_LAT = 9.72;
const YARD_LAT = 37.25;

function syncTruckVisual(visualSteer = -player.steer * 0.48) {
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const y = player.y || 0;
  const yF = world.surfaceY(player.x + fx * 3.6, player.z + fz * 3.6, player.roadIdx);
  const yB = world.surfaceY(player.x - fx * 3.6, player.z - fz * 3.6, player.roadIdx);
  const pitch = -Math.atan2(yF - yB, 7.2);
  truck.root.position.set(player.x, y, player.z);
  truck.root.rotation.order = 'YXZ';
  truck.root.rotation.set(pitch, player.yaw, 0);
  // trailer pivots around the coupling; sample slope under its front and rear
  const tx = player.x + fx * HITCH, tz = player.z + fz * HITCH;
  const tfx = Math.sin(player.trailerYaw), tfz = Math.cos(player.trailerYaw);
  const ty = world.surfaceY(tx, tz, player.roadIdx);
  const tyF = world.surfaceY(tx + tfx * 5.0, tz + tfz * 5.0, player.roadIdx);
  const tyB = world.surfaceY(tx - tfx * 8.0, tz - tfz * 8.0, player.roadIdx);
  const tpitch = -Math.atan2(tyF - tyB, 13.0);
  truck.trailer.position.set(tx, ty, tz);
  truck.trailer.rotation.order = 'YXZ';
  truck.trailer.rotation.set(tpitch, player.trailerYaw, 0);
  truck.setSteer(visualSteer);
  truck.setSpin(player.spin);
}

function placeTruck(s, lateral = ROAD.LANE_SLOW) {
  const p = world.lanePos(s, lateral);
  player.x = p.x; player.z = p.z; player.y = p.y + 0.03;
  player.yaw = p.yaw; player.trailerYaw = p.yaw;
  player.speed = 0; player.steer = 0; player.rpm = 650; player.gear = 1;
  player.indicator = null; player.blinkOn = false; player.blinkT = 0; player.highBeam = false;
  player.holdTimer = 0; player.roadIdx = null; player.offroad = false; player.wrongWay = false;
  player.s = wrapS(s, world.length); player.lateral = lateral;
  player.gearText = 'D1'; player.braking = false; player.throttle = 0;
  syncTruckVisual(0);
  const r = world.nearestRoad(p.x, p.z, null);
  player.roadIdx = r.idx; player.s = r.s; player.lateral = r.lateral;
  player.y = (Math.abs(r.lateral) <= 11.4 ? r.py + 0.03 : world.surfaceY(p.x, p.z, r.idx));
  syncTruckVisual(0);
  camSnap = true;
}

function placeMenuScene() {
  setScreen('menu');
  state.modal = null; state.modalBack = null; state.modalClosable = true;
  backdropEl.classList.add('hidden'); modalEl.innerHTML = '';
  fadeEl.classList.remove('show');
  state.routePoints = []; state.targetCity = null;
  state.phase = null; state.afterComplete = false;
  state.hours = profile.clock;
  const city = currentCity();
  const lz = LANDMARK_Z[city.landmark] ?? 0;
  const sT = city.s + lz * 0.5 - 22;
  placeTruck(sT, ROAD.LANE_SLOW);
  const ca = world.lanePos(sT - 12, 2.0);
  const tg = world.lanePos(sT + 14, 12.0);
  menuCamBase.set(ca.x, ca.y + 4.4, ca.z);
  menuCamTarget.set(tg.x, tg.y + 3.4, tg.z);
  truck.setLivery({ cargoEn: 'READY FOR DISPATCH', cargoTag: 'EUROPEAN FREIGHT', destCode: city.code, cargoColor: city.accent });
  truck.setSteer(0);
  world.hideRoute(); world.hideBeacon();
  world.setOuterTrafficVisible(false);
  world.resetTraffic(city.s);
  camSnap = true;
  if (audio) { audio.setEngine(false); audio.setHorn(false); }
}

function updateMenuCamera() {
  const t = state.time;
  camera.position.set(
    menuCamBase.x + Math.sin(t * 0.21) * 0.55,
    menuCamBase.y + Math.sin(t * 0.33) * 0.14,
    menuCamBase.z + Math.cos(t * 0.21) * 0.55
  );
  camera.lookAt(menuCamTarget);
  if (Math.abs(camera.fov - 43) > 0.01) { camera.fov = 43; camera.updateProjectionMatrix(); }
  truck.setLights({ low: false, high: false, brake: false, reverse: false, blinkL: false, blinkR: false, night: 0 });
}

function goMenu() {
  state.activeJob = null; state.result = null; state.phase = null;
  state.transitioning = false; state.routePoints = []; state.targetCity = null;
  state.yardInZone = false;
  camSnap = true;
  clearInputs();
  if (audio) { audio.setEngine(false); audio.setHorn(false); }
  saveProfile();
  state.jobs = generateJobs(profile.city, world, profile.deliveries);
  renderMenu();
  placeMenuScene();
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function withFade(mid, hold = 210) {
  state.transitioning = true;
  fadeEl.classList.add('show');
  await sleep(hold);
  try { mid(); } catch (err) { console.error(err); }
  await sleep(70);
  fadeEl.classList.remove('show');
  await sleep(260);
  state.transitioning = false;
}

// ---------------------------------------------------------------------------
// Game camera
// ---------------------------------------------------------------------------
function updateGameCamera(dt, forceSnap = false) {
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const rx = fz, rz = -fx;
  const px = player.x, pz = player.z, py = player.y || 0;
  let dx, dy, dz, lx, ly, lz, fov, rate;
  switch (state.camMode) {
    case 1: // wide chase
      dx = px - fx * 27.5 + rx * 0.6; dy = 10.9; dz = pz - fz * 27.5 + rz * 0.6;
      lx = px + fx * 4 + rx * 0.2; ly = 2.4; lz = pz + fz * 4 + rz * 0.2; fov = 45; rate = 4.2; break;
    case 2: // cinematic side
      dx = px - fx * 5.0 + rx * 16.5; dy = 4.3; dz = pz - fz * 5.0 + rz * 16.5;
      lx = px + fx * 1.8 - rx * 0.8; ly = 2.75; lz = pz + fz * 1.8 - rz * 0.8; fov = 43; rate = 3.0; break;
    case 3: // cockpit / bumper
      dx = px + fx * 2.95; dy = 3.08; dz = pz + fz * 2.95;
      lx = px + fx * 26; ly = 2.55; lz = pz + fz * 26; fov = 62; rate = 30; break;
    default: // chase behind trailer
      dx = px - fx * 23.6 + rx * 0.15; dy = 9.9; dz = pz - fz * 23.6 + rz * 0.15;
      lx = px + fx * 4.8; ly = 2.95; lz = pz + fz * 4.8; fov = 47; rate = 5.0;
  }
  dy += py; ly += py;
  // keep the chase camera above rising ground behind the truck
  if (state.camMode !== 3 && world) {
    const groundBehind = world.groundY(dx, dz) + 1.15;
    if (dy < groundBehind) dy = groundBehind;
  }
  // subtle off-road / speed vibration
  const speedFrac = clamp(Math.abs(player.speed) / 32, 0, 1);
  let shake = state.shake;
  if (player.offroad && Math.abs(player.speed) > 1.5) shake = Math.max(shake, 0.11 + speedFrac * 0.12);
  if (Math.abs(player.speed) > 28 && state.camMode !== 3) shake = Math.max(shake, 0.025);
  if (shake > 0.002) {
    dx += Math.sin(state.time * 57.3) * shake; dy += Math.sin(state.time * 71.1 + 1.4) * shake * 0.8;
    dz += Math.cos(state.time * 63.7) * shake;
  }
  state.shake *= Math.exp(-6.5 * dt);
  if (shake < 0.004) state.shake = 0;

  const targetPos = { x: dx, y: dy, z: dz };
  if (camSnap || forceSnap || state.camMode === 3) {
    camPos.set(targetPos.x, targetPos.y, targetPos.z);
    camLook.set(lx, ly, lz);
    if (camSnap) { camera.fov = fov; camera.updateProjectionMatrix(); camSnap = false; }
  } else {
    const k = 1 - Math.exp(-rate * dt);
    camPos.x += (targetPos.x - camPos.x) * k; camPos.y += (targetPos.y - camPos.y) * k; camPos.z += (targetPos.z - camPos.z) * k;
    const kl = 1 - Math.exp(-Math.min(rate + 1.8, 12) * dt);
    camLook.x += (lx - camLook.x) * kl; camLook.y += (ly - camLook.y) * kl; camLook.z += (lz - camLook.z) * kl;
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.fov += (fov - camera.fov) * (camSnap ? 1 : 1 - Math.exp(-4 * dt));
  camera.updateProjectionMatrix();
}

function cycleCamera() {
  state.camMode = (state.camMode + 1) % CAM_NAMES.length;
  camSnap = state.camMode === 3;
  if (state.camMode !== 3) camSnap = false;
  showToast('カメラ: ' + CAM_NAMES[state.camMode], 'info');
  audio?.click();
}

// ---------------------------------------------------------------------------
// Job lifecycle
// ---------------------------------------------------------------------------
function setJobTarget(city) {
  state.targetCity = city;
  state.routePoints = world.buildRoutePoints(player.s, city);
  world.setRoute(state.routePoints);
  world.showBeacon(city.depot.x, city.depot.z, city.P.y + 0.06);
  minimapCtxTime = 0;
}

function startJobFromUI(job) {
  if (state.transitioning) return;
  if (state.modal) { state.modal = null; state.modalBack = null; state.modalClosable = true; modalEl.innerHTML = ''; backdropEl.classList.add('hidden'); }
  state.afterComplete = false;
  withFade(() => beginJob(job));
}

function beginJob(job) {
  state.activeJob = job;
  state.phase = 'loading';
  state.result = null;
  state.afterComplete = false;
  state.transitioning = true;
  state.jobs = generateJobs(profile.city, world, profile.deliveries);
  job.deadlineAt = state.hours + job.deadlineHours;
  job.deliverM = Math.max(1, wrapS(world.cities[job.toIndex].s - world.cities[job.fromIndex].s, world.length) - 3);
  job.collisions = 0;
  job.jobKmStart = profile.distanceKm;
  state.targetCity = world.cities[job.fromIndex];
  state.routePoints = [];
  player.holdTimer = 0; state.collisionCooldown = 0; state.shake = 0;
  state.lastLimit = 0; state.hudDirty = true;

  setScreen('game');
  jobCardEl.innerHTML = jobCardHTML(job, 'loading');
  placeTruck(wrapS(job.from.s - 78, world.length), ROAD.LANE_SLOW);
  setJobTarget(job.from);
  truck.setLivery({
    cargoName: job.cargo.name, cargoEn: 'READY FOR DISPATCH', cargoTag: job.cargo.tag,
    weight: job.weight.toFixed(1), destCode: job.to.code, cargoColor: job.cargo.color,
  });
  player.holdTimer = 0;
  state.hours = ((state.hours % 24) + 24) % 24;
  world.setOuterTrafficVisible(true);
  world.resetTraffic(player.s);
  ensureAudio(); audio.setEngine(true); audio.setHorn(false);
  camSnap = true;
  updateClockText();
  updateJobCardDynamic();
  drawMinimapNow();
  showToast(`ジョブ開始 — ${job.from.company} で積み込み`, 'info');
}

async function finishLoading() {
  const job = state.activeJob;
  if (!job || state.phase !== 'loading' || state.transitioning) return;
  audio?.chime();
  yardPromptEl.classList.add('hidden');
  await withFade(() => {
    if (state.activeJob !== job) return;
    state.phase = 'deliver';
    state.transitioning = true;
    placeTruck(wrapS(job.from.s + 3, world.length), ROAD.LANE_SLOW);
    setJobTarget(world.cities[job.toIndex]);
    job.deliverM = Math.max(1, wrapS(world.cities[job.toIndex].s - player.s, world.length));
    truck.setLivery({
      cargoName: job.cargo.name, cargoEn: job.cargo.en, cargoTag: job.cargo.tag,
      weight: job.weight.toFixed(1), destCode: job.to.code, cargoColor: job.cargo.color,
    });
    jobCardEl.innerHTML = jobCardHTML(job, 'deliver');
    state.hudDirty = true;
    world.resetTraffic(player.s + 80);
    player.speed = 0; camSnap = true;
  }, 200);
  if (state.activeJob === job) showToast(`積み込み完了 — ${job.to.jp} へ出発!`, 'success');
}

function finishDelivery() {
  const job = state.activeJob;
  if (!job || state.phase !== 'deliver' || state.transitioning) return;
  state.transitioning = true;
  yardPromptEl.classList.add('hidden');
  player.speed = 0; player.holdTimer = 0;
  const remaining = job.deadlineAt - state.hours;
  const result = settleJob(job, remaining, job.collisions);
  const before = levelInfo(profile.xp);
  profile.money += result.total;
  profile.xp += result.xp;
  profile.deliveries += 1;
  profile.city = job.toIndex;
  profile.clock = ((state.hours % 24) + 24) % 24;
  const after = levelInfo(profile.xp);
  const levelUp = after.level > before.level;
  state.result = { job, result, levelUp, newLevel: after.level, newTitle: after.title };
  state.activeJob = null; state.phase = null; state.targetCity = null; state.routePoints = [];
  state.afterComplete = true;
  state.hours = profile.clock;
  saveProfile();
  state.jobs = generateJobs(profile.city, world, profile.deliveries);
  world.hideRoute(); world.hideBeacon();
  const city = currentCity();
  truck.setLivery({ cargoEn: 'READY FOR DISPATCH', cargoTag: 'EUROPEAN FREIGHT', destCode: city.code, cargoColor: city.accent });
  jobCardEl.innerHTML = freeJobCardHTML(city);
  state.hudDirty = true;
  clearInputs();
  if (audio) { audio.setHorn(false); audio.setEngine(false); audio.chime(); }
  setModal('complete', completeModalHTML(job, result, profile, levelUp, after.level, after.title), { closable: false });
  state.transitioning = false;
}

function startFreeDrive() {
  if (state.transitioning) return;
  if (state.modal) { state.modal = null; state.modalBack = null; state.modalClosable = true; modalEl.innerHTML = ''; backdropEl.classList.add('hidden'); }
  state.afterComplete = false;
  withFade(() => {
    state.activeJob = null; state.phase = null; state.result = null;
    state.targetCity = null; state.routePoints = [];
    state.jobs = generateJobs(profile.city, world, profile.deliveries);
    state.hours = profile.clock;
    world.hideRoute(); world.hideBeacon();
    const city = currentCity();
    setScreen('game');
    placeTruck(wrapS(city.s - 26, world.length), ROAD.LANE_SLOW);
    truck.setLivery({ cargoEn: 'FREE ROAM', cargoTag: 'EURO HAUL', destCode: 'EU', cargoColor: city.accent });
    player.holdTimer = 0;
    jobCardEl.innerHTML = freeJobCardHTML(city);
    state.hudDirty = true; state.lastLimit = 0;
    world.setOuterTrafficVisible(true);
    world.resetTraffic(player.s);
    ensureAudio(); audio.setEngine(true); audio.setHorn(false);
    camSnap = true;
    updateClockText();
    updateJobCardDynamic();
    drawMinimapNow();
    showToast(`${city.jp} を出発 — 自由走行`, 'info');
  });
}

// ---------------------------------------------------------------------------
// Driving simulation
// ---------------------------------------------------------------------------
const GEAR_THRESHOLDS = [0, 13, 25, 38, 52, 67, 83, 100];
function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

function readInput() {
  const k = input.keys, t = input.touch;
  return {
    up: k.has('KeyW') || k.has('ArrowUp') || t.gas,
    down: k.has('KeyS') || k.has('ArrowDown') || t.brake,
    left: k.has('KeyA') || k.has('ArrowLeft') || t.left,
    right: k.has('KeyD') || k.has('ArrowRight') || t.right,
    handbrake: k.has('Space'),
    horn: k.has('KeyH') || t.horn,
  };
}

function updateGameSim(dt) {
  const inp = readInput();
  state.hours += dt / 60;
  state.collisionCooldown = Math.max(0, state.collisionCooldown - dt);

  // turn signals
  if (player.indicator) {
    player.blinkT += dt;
    if (player.blinkT >= 0.42) {
      player.blinkT -= 0.42;
      player.blinkOn = !player.blinkOn;
      if (player.blinkOn) audio?.indicatorTick(player.indicator);
    }
  } else { player.blinkOn = false; player.blinkT = 0; }

  // steering (positive = left)
  const steerTarget = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  const steerRate = steerTarget === 0 ? 5.2 : 3.5;
  player.steer += clamp(steerTarget - player.steer, -steerRate * dt, steerRate * dt);
  const speedAbs = Math.abs(player.speed);
  const speedFrac = clamp(speedAbs / 25, 0, 1);
  const maxSteerAngle = 0.5 * (1 - 0.52 * speedFrac) * profile.steerSens;
  const steerAngle = player.steer * maxSteerAngle;
  let yawRate = -steerAngle * player.speed / ROAD.WHEELBASE;
  yawRate = clamp(yawRate, -0.84, 0.84);
  player.yaw = wrapAngle(player.yaw + yawRate * dt);

  // longitudinal forces
  const v = player.speed;
  const offPrev = player.offroad;
  let acc = 0;
  let braking = false;
  if (inp.up) {
    if (v < -0.25) { acc += 7.4; braking = true; }
    else {
      const fade = Math.max(0, 1 - Math.pow(clamp(v, 0, 50) / 45, 2));
      acc += 3.35 * (0.32 + 0.68 * fade) * (offPrev ? 0.66 : 1);
    }
  }
  if (inp.down) {
    if (v > 0.25) { acc -= 7.5; braking = true; }
    else if (v > -7.2) {
      const rf = Math.max(0.25, 1 - Math.pow(Math.abs(v) / 8.5, 2));
      acc -= 2.1 * rf * (offPrev ? 0.7 : 1);
    }
  } else if (!inp.up) {
    if (Math.abs(v) > 0.04) acc -= Math.sign(v) * 0.42;
  }
  if (Math.abs(v) > 0.02) acc -= Math.sign(v) * (0.00075 * v * v + 0.03 * Math.abs(v) + 0.07);
  if (offPrev) acc -= Math.sign(v) * 1.9;
  if (inp.handbrake) { acc -= Math.sign(v) * 10.5; braking = true; }
  let nv = v + acc * dt;
  // Do not roll backwards/forwards through zero without the matching pedal.
  if (v > 0.0001 && nv < 0 && !(v < 0.25 && inp.down && !inp.up && !inp.handbrake)) nv = 0;
  if (v < -0.0001 && nv > 0 && !(v > -0.25 && inp.up && !inp.down && !inp.handbrake)) nv = 0;
  if (v === 0 && inp.handbrake) nv = 0;
  nv = clamp(nv, -7.6, 32.2);
  player.speed = nv;
  player.braking = braking;

  // automatic gearbox + rpm
  const kmh = Math.abs(nv) * 3.6;
  let gear = 1;
  for (let i = 1; i < GEAR_THRESHOLDS.length; i++) { if (kmh >= GEAR_THRESHOLDS[i]) gear = i + 1; else break; }
  player.gear = gear;
  const lo = GEAR_THRESHOLDS[gear - 1];
  const hi = GEAR_THRESHOLDS[gear] || 122;
  const frac = clamp((kmh - lo) / Math.max(1, hi - lo), 0, 1);
  const targetRpm = 620 + frac * 1480 + (inp.up ? 110 : 0) + (offPrev && kmh > 2 ? 140 : 0);
  player.rpm += (targetRpm - player.rpm) * Math.min(1, dt * 5);
  player.gearText = nv < -0.25 ? 'R' : (inp.handbrake && kmh < 0.6 ? 'P' : 'D' + gear);

  // integrate position
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const rx = fz, rz = -fx;
  let nx = player.x + fx * nv * dt;
  let nz = player.z + fz * nv * dt;

  // road bounds
  let road = world.nearestRoad(nx, nz, player.roadIdx);
  let lat = road.lateral;
  let openingCity = null;
  for (const c of world.cities) {
    if (Math.abs(wrapDelta(road.s - c.s, world.length)) < 11.5) { openingCity = c; break; }
  }
  let restOpen = null;
  if (!openingCity) {
    for (const r of world.restAreas) if (Math.abs(wrapDelta(road.s - r.s, world.length)) < 22) { restOpen = r; break; }
  }
  let hit = false;
  if (lat < MIN_LAT) {
    const push = MIN_LAT - lat; nx += road.rx * push; nz += road.rz * push; hit = true;
  } else if (!openingCity && !restOpen && lat > MAX_LAT) {
    const push = MAX_LAT - lat; nx += road.rx * push; nz += road.rz * push; hit = true;
  } else if (restOpen && lat > 61.0) {
    const push = 61.0 - lat; nx += road.rx * push; nz += road.rz * push; hit = true;
  } else if (openingCity && lat > YARD_LAT) {
    const push = YARD_LAT - lat; nx += road.rx * push; nz += road.rz * push; hit = true;
  }
  road = world.nearestRoad(nx, nz, road.idx);
  const yardInfo = world.isInYard(nx, nz);
  const onYard = !!yardInfo.inYard;
  let restArea = null;
  if (restOpen) for (const r of world.restAreas) if (Math.abs(wrapDelta(road.s - r.s, world.length)) < 22) { restArea = r; break; }
  const onRestPad = !!restArea && !openingCity && road.lateral > 9.4 && road.lateral < 61.5;
  const onPlaza = onYard || (!!openingCity && road.lateral > 10.2 && road.lateral <= YARD_LAT);
  const offroad = road.lateral > 10.45 && !onYard && !onRestPad && !(openingCity && road.lateral <= YARD_LAT);
  const fdot = fx * road.tx + fz * road.tz;
  const wrongWay = !onYard && fdot < -0.35 && Math.abs(nv) > 1.5;

  if (hit) {
    player.speed *= Math.max(0.84, 1 - 1.5 * dt);
    if (Math.abs(nv) > 1.2) {
      const align = angleDiff(road.yaw, player.yaw);
      player.yaw = wrapAngle(player.yaw + clamp(align, -1, 1) * dt * 1.5);
    }
    const hitSpeed = Math.abs(nv);
    if (state.collisionCooldown <= 0 && hitSpeed > 2.8) {
      state.collisionCooldown = 1.35;
      state.shake = Math.max(state.shake, 0.6);
      if (state.activeJob) state.activeJob.collisions += 1;
      audio?.warn();
      showToast('ガードレールに接触 — 速度を落としました', 'warn');
    } else if (state.collisionCooldown <= 0 && hitSpeed > 0.7) {
      state.collisionCooldown = 0.85;
      state.shake = Math.max(state.shake, 0.2);
      audio?.warn();
    }
  }

  player.x = nx; player.z = nz;
  player.roadIdx = road.idx; player.s = road.s; player.lateral = road.lateral;
  player.offroad = offroad; player.inYard = onYard; player.wrongWay = wrongWay;
  player.roadYaw = road.yaw; player.onRest = onRestPad;

  // elevation: follow the road, city apron, rest plaza or natural terrain
  const zc = world.zoneAt(nx, nz);
  let targetY;
  if (onRestPad) targetY = restArea.y + 0.045;
  else if (onPlaza) targetY = (zc.city ? zc.city.P.y : road.py) + 0.045;
  else if (!openingCity && road.dist < 11.3) targetY = road.py + 0.03;
  else targetY = world.groundY(nx, nz) + 0.035;
  player.y += (targetY - player.y) * Math.min(1, dt * 16);

  // gravity along the road grade
  if (!offroad && !onPlaza && !onRestPad && !openingCity) {
    const gradeA = world.lanePos(player.s + 7, 0).y, gradeB = world.lanePos(player.s - 7, 0).y;
    const grade = (gradeA - gradeB) / 14;
    if (Math.abs(player.speed) > 0.6 || inp.up || inp.down) {
      player.speed = clamp(player.speed - grade * 9.81 * 0.5 * dt, -7.6, 32.2);
    }
  }

  // trailer articulation
  const delta = wrapAngle(player.yaw - player.trailerYaw);
  const omega = (player.speed * Math.sin(delta)) / TRAILER_L;
  player.trailerYaw = wrapAngle(player.trailerYaw + omega * dt);
  let nd = wrapAngle(player.yaw - player.trailerYaw);
  if (nd > 1.05) player.trailerYaw = wrapAngle(player.yaw - 1.05);
  else if (nd < -1.05) player.trailerYaw = wrapAngle(player.yaw + 1.05);

  player.spin += player.speed * dt;
  const visualSteer = -player.steer * maxSteerAngle * 0.95;
  syncTruckVisual(visualSteer);

  const travelled = Math.abs(player.speed) * dt;
  player.odometer += travelled;
  profile.distanceKm += travelled * world.kmPerM;

  // traffic + collisions
  world.updateTraffic(dt, { s: player.s, lateral: player.lateral });
  for (const car of world.outerTraffic) {
    if (!car.mesh.visible) continue;
    const dx = car.mesh.position.x - player.x, dz = car.mesh.position.z - player.z;
    const ahead = dx * fx + dz * fz;
    const side = Math.abs(dx * rx + dz * rz);
    if (ahead > 0 && ahead < 6.0 && side < 2.25) {
      if (player.speed > car.curSpeed + 0.2 || ahead < 4.6) {
        if (state.collisionCooldown <= 0) {
          state.collisionCooldown = 1.5;
          state.shake = Math.max(state.shake, 0.65);
          if (state.activeJob) state.activeJob.collisions += 1;
          audio?.warn();
          showToast('車両に接触 — 車間距離を空けてください', 'warn');
        }
        player.speed = Math.min(player.speed, Math.max(0, car.curSpeed * 0.7));
        const push = Math.max(0, 6.0 - ahead) * 0.35;
        player.x -= fx * push; player.z -= fz * push;
        syncTruckVisual(visualSteer);
      }
    }
  }

  updateYardAndJob(dt);

  if (audio) {
    audio.setHorn(inp.horn);
    audio.updateEngine(player.rpm, inp.up ? 1 : 0, Math.abs(player.speed) * 3.6, player.offroad);
  }
}

function updateYardAndJob(dt) {
  const job = state.activeJob;
  if (!job || state.transitioning) {
    state.yardInZone = false;
    player.holdTimer = 0;
    return;
  }
  const city = state.targetCity || world.cities[state.phase === 'loading' ? job.fromIndex : job.toIndex];
  const dist = Math.hypot(player.x - city.depot.x, player.z - city.depot.z);
  const inZone = dist <= ROAD.DELIVERY_RADIUS + 0.5;
  const stopped = Math.abs(player.speed) < 0.45;
  state.yardDist = dist;
  state.yardStopped = stopped;
  state.yardInZone = inZone;
  if (inZone && stopped) {
    player.holdTimer += dt;
    if (player.holdTimer >= 1.1) {
      player.holdTimer = 0;
      if (state.phase === 'loading') finishLoading();
      else if (state.phase === 'deliver') finishDelivery();
    }
  } else {
    player.holdTimer = 0;
  }
}

function toggleIndicator(side) {
  if (state.modal || state.screen !== 'game' || state.transitioning) return;
  player.indicator = player.indicator === side ? null : side;
  player.blinkT = 0; player.blinkOn = !!player.indicator;
  if (player.indicator) audio?.indicatorTick(side);
}
function toggleHighBeam() {
  if (state.modal || state.screen !== 'game' || state.transitioning) return;
  player.highBeam = !player.highBeam;
  showToast(player.highBeam ? 'ハイビーム ON' : 'ハイビーム OFF', 'info');
  audio?.click();
}
function recoverToLane() {
  if (state.modal || state.screen !== 'game' || state.transitioning) return;
  const s = player.s;
  placeTruck(s, ROAD.LANE_SLOW);
  player.speed = 0; player.indicator = null; state.shake = 0;
  state.yardInZone = false; player.holdTimer = 0;
  camSnap = true;
  updateJobCardDynamic(); drawMinimapNow();
  showToast('車線に復帰しました', 'info');
  audio?.click();
}

// ---------------------------------------------------------------------------
// Input: keyboard + touch
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (state.modal) { if (state.modalClosable) closeModal(); e.preventDefault(); }
    else if (state.screen === 'game' && !state.transitioning) { openPauseModal(); e.preventDefault(); }
    return;
  }
  if (state.modal) return;
  if (state.screen === 'menu') {
    if (e.code === 'Enter') { ensureAudio(); audio?.click(); openJobsModal(); }
    return;
  }
  if (state.screen !== 'game') return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  input.keys.add(e.code);
  if (e.code === 'KeyQ') toggleIndicator('left');
  else if (e.code === 'KeyE') toggleIndicator('right');
  else if (e.code === 'KeyC') cycleCamera();
  else if (e.code === 'KeyR') recoverToLane();
  else if (e.code === 'KeyF') toggleHighBeam();
});

window.addEventListener('keyup', (e) => {
  input.keys.delete(e.code);
});

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInputs(); });

function setupTouchControls() {
  const root = $('touch-controls');
  const releaseAct = (act) => {
    if (act === 'left') input.touch.left = false;
    else if (act === 'right') input.touch.right = false;
    else if (act === 'gas') input.touch.gas = false;
    else if (act === 'brake') input.touch.brake = false;
    else if (act === 'horn') input.touch.horn = false;
  };
  const pressAct = (act) => {
    if (act === 'left') input.touch.left = true;
    else if (act === 'right') input.touch.right = true;
    else if (act === 'gas') input.touch.gas = true;
    else if (act === 'brake') input.touch.brake = true;
    else if (act === 'horn') input.touch.horn = true;
    else if (act === 'indL') toggleIndicator('left');
    else if (act === 'indR') toggleIndicator('right');
    else if (act === 'camera') cycleCamera();
    else if (act === 'recover') recoverToLane();
    else if (act === 'high') toggleHighBeam();
  };
  for (const btn of root.querySelectorAll('.tbtn')) {
    const act = btn.dataset.act;
    let pid = null;
    const down = (e) => {
      e.preventDefault();
      ensureAudio();
      if (pid !== null) return;
      pid = e.pointerId;
      try { btn.setPointerCapture(pid); } catch (err) { /* ignore */ }
      btn.classList.add('active');
      pressAct(act);
    };
    const up = (e) => {
      if (pid === null || (e && e.pointerId !== undefined && e.pointerId !== pid)) return;
      pid = null;
      btn.classList.remove('active');
      releaseAct(act);
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}

// ---------------------------------------------------------------------------
// HUD helpers
// ---------------------------------------------------------------------------
function fmtShortDuration(hours) {
  const total = Math.max(0, Math.ceil(hours * 60));
  const h = Math.floor(total / 60), m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function fmtKm(km) {
  km = Math.max(0, km);
  if (km >= 10) return Math.round(km) + ' km';
  if (km >= 1) return km.toFixed(1) + ' km';
  return Math.max(10, Math.round((km * 1000) / 10) * 10) + ' m';
}
function realKmForMeters(m) {
  return world.realKmBetween(player.s, player.s + m);
}

function showToast(text, type = 'info') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  const dot = document.createElement('span');
  dot.className = 'toast-dot';
  const msg = document.createElement('span');
  msg.textContent = text;
  el.appendChild(dot); el.appendChild(msg);
  while (toastsEl.children.length >= 3) toastsEl.removeChild(toastsEl.firstChild);
  toastsEl.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2900);
  setTimeout(() => { if (el.parentNode === toastsEl) toastsEl.removeChild(el); }, 3250);
}

function setupHudChrome() {
  const ypIcon = yardPromptEl.querySelector('.yp-icon');
  if (ypIcon) ypIcon.innerHTML = icon('cargo');
  ypTextEl = yardPromptEl.querySelector('.yp-text b');
  const span = yardPromptEl.querySelector('.yp-text span');
  if (span) span.innerHTML = '<span id="yp-action">停車して積み込み</span> — <em id="yp-count">1.1</em> 秒';
  ypActionEl = $('yp-action');
  ypCountEl = $('yp-count');
  ypBarEl = $('yp-bar-fill');
}

function updateClockText() {
  if (clockEl) clockEl.textContent = fmtHours(state.hours);
}

function updateJobCardDynamic() {
  const job = state.activeJob;
  if (!job || !state.phase) return;
  const timeEl = jobCardEl.querySelector('[data-jc="time"]');
  if (timeEl) {
    const remainH = job.deadlineAt - state.hours;
    const late = remainH < 0;
    timeEl.textContent = (late ? '遅延 ' : '残り ') + fmtShortDuration(Math.abs(remainH));
    timeEl.classList.toggle('late', late);
  }
  const progEl = jobCardEl.querySelector('[data-jc="progress"]');
  const infoEl = jobCardEl.querySelector('[data-jc="info"]');
  if (state.phase === 'loading') {
    const remainM = Math.max(0, wrapS(world.cities[job.fromIndex].s - player.s, world.length));
    if (progEl) progEl.style.width = Math.round(clamp(1 - remainM / 78, 0, 1) * 100) + '%';
    if (infoEl) infoEl.textContent = remainM < 16
      ? `${job.from.company} の配送エリアへ進入`
      : `${job.from.company} まで ${fmtKm(realKmForMeters(remainM))}`;
  } else {
    const remainM = Math.max(0, wrapS(world.cities[job.toIndex].s - player.s, world.length));
    const total = Math.max(1, job.deliverM || 1);
    if (progEl) progEl.style.width = Math.round(clamp(1 - remainM / total, 0, 1) * 100) + '%';
    if (infoEl) infoEl.textContent = remainM < 16
      ? `${job.to.company} の配送エリアへ進入`
      : `${job.to.company} まで ${fmtKm(realKmForMeters(remainM))}`;
  }
}

function drawMinimapNow() {
  if (!world) return;
  drawMinimap(minimapCanvas, {
    world, player,
    targetCity: state.targetCity,
    routePoints: state.routePoints,
    time: state.time,
  });
  state.miniTimer = 0;
}

function updateCompass() {
  const heading = ((Math.atan2(Math.sin(player.yaw), -Math.cos(player.yaw)) * 180 / Math.PI) + 360) % 360;
  const pxPerDeg = 3;
  const w = compassStrip.parentElement ? compassStrip.parentElement.clientWidth || 360 : 360;
  const x = w / 2 - (1080 + heading * pxPerDeg);
  compassStrip.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
  if (state.targetCity) {
    const dx = state.targetCity.depot.x - player.x;
    const dz = state.targetCity.depot.z - player.z;
    const bearing = ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;
    let rel = bearing - heading;
    if (rel > 180) rel -= 360; else if (rel < -180) rel += 360;
    const lim = w / 2 - 24;
    const off = clamp(rel * pxPerDeg, -lim, lim);
    compassDest.style.display = 'block';
    compassDest.style.left = (w / 2 + off).toFixed(1) + 'px';
    compassDest.textContent = state.targetCity.code;
  } else {
    compassDest.style.display = 'none';
  }
}

function updateYardPrompt() {
  const job = state.activeJob;
  const show = !!job && !!state.phase && !state.transitioning && !state.modal && !!state.yardInZone;
  yardPromptEl.classList.toggle('hidden', !show);
  if (!show) return;
  const loading = state.phase === 'loading';
  if (ypTextEl) ypTextEl.textContent = loading ? '積み込みエリア内' : '配送エリア内';
  if (ypActionEl) ypActionEl.textContent = loading ? '停車して積み込み' : '停車して荷降ろし';
  const stopped = Math.abs(player.speed) < 0.45;
  if (ypCountEl) ypCountEl.textContent = stopped ? Math.max(0, 1.1 - player.holdTimer).toFixed(1) : '1.1';
  if (ypBarEl) ypBarEl.style.width = Math.round(clamp(player.holdTimer / 1.1, 0, 1) * 100) + '%';
}

function updateWarn() {
  let txt = '';
  if (player.wrongWay) txt = '逆走しています — 車線の向きを確認してください';
  else if (player.offroad) txt = '路外を走行中 — 車線に戻ってください';
  if (txt !== state.warnText) {
    state.warnText = txt;
    if (warnEl) {
      warnEl.textContent = txt;
      warnEl.classList.toggle('hidden', !txt);
    }
  }
}

function updateGearHint() {
  const kmh = Math.abs(player.speed) * 3.6;
  let hint = '';
  if (input.keys.has('Space') && kmh < 3) hint = 'ハンドブレーキ作動中';
  else if (player.speed < -0.25) hint = 'バックギア — 後方確認';
  if (hint !== state.gearHint) {
    state.gearHint = hint;
    if (gearHintEl) {
      gearHintEl.textContent = hint;
      gearHintEl.classList.toggle('hidden', !hint);
    }
  }
}

function applyTruckLights(night) {
  truck.setLights({
    low: night > 0.3 && !player.highBeam,
    high: player.highBeam,
    brake: player.braking && Math.abs(player.speed) > 0.15,
    reverse: player.speed < -0.2,
    blinkL: player.indicator === 'left' && player.blinkOn,
    blinkR: player.indicator === 'right' && player.blinkOn,
    night,
  });
}

function updateHUD(dt) {
  const force = state.hudDirty;
  state.speedTimer += dt;
  state.miniTimer += dt;
  state.compassTimer += dt;
  state.textTimer += dt;

  const speedKmh = Math.abs(player.speed) * 3.6;
  const limitInfo = world.speedLimitAt(player.s);
  const limit = limitInfo.limit;
  if (limit !== state.lastLimit || force) {
    state.lastLimit = limit;
    if (limitNumEl) limitNumEl.textContent = String(limit);
  }
  if (limitSignEl) limitSignEl.classList.toggle('over', speedKmh > limit + 3);
  if (roadStripEl) {
    const key = limitInfo.idx + '|' + limitInfo.cc;
    if (key !== state.roadLabel) {
      state.roadLabel = key;
      const ref = limitInfo.ref || '';
      const nm = limitInfo.name || '';
      if (roadRefEl) roadRefEl.textContent = ref || (limitInfo.motorway ? 'HWY' : 'ROAD');
      if (roadNameEl) roadNameEl.textContent = nm ? nm : (ref ? limitInfo.countryName : 'Landstraße');
      if (roadCcEl) roadCcEl.textContent = limitInfo.cc || '';
      roadStripEl.style.setProperty('--cc', world.signBg(limitInfo.cc));
    }
    if (roadNextEl) {
      const next = world.nextCityDistances(player.s, 1)[0];
      const label = next ? `${next.city.code} ${Math.max(1, Math.round(next.km))} km` : '';
      if (roadNextEl.textContent !== label) roadNextEl.textContent = label;
    }
  }

  if (force || state.speedTimer >= 0.033) {
    state.speedTimer = 0;
    drawSpeedo(speedoCanvas, {
      speedKmh, maxSpeed: 120, rpm: player.rpm,
      gear: player.gearText || 'D1',
      indicator: player.indicator, blinkOn: player.blinkOn,
    });
  }
  if (force || state.miniTimer >= 0.066) drawMinimapNow();

  if (force || state.compassTimer >= 0.016) {
    state.compassTimer = 0;
    updateCompass();
  }
  updateYardPrompt();
  updateWarn();
  updateGearHint();

  if (force || state.textTimer >= 0.1) {
    state.textTimer = 0;
    updateJobCardDynamic();
    updateClockText();
  }
  state.hudDirty = false;
}

// ---------------------------------------------------------------------------
// Menu wiring & boot
// ---------------------------------------------------------------------------
function bindMenuButtons() {
  $('btn-sound-menu').addEventListener('click', () => { ensureAudio(); toggleSound(); });
  $('btn-settings-menu').addEventListener('click', () => { ensureAudio(); audio?.click(); openSettingsModal(null); });
  $('btn-help-menu').addEventListener('click', () => { ensureAudio(); audio?.click(); openHelpModal(null); });
  $('btn-career').addEventListener('click', () => { ensureAudio(); audio?.click(); openJobsModal(); });
  $('btn-all-jobs').addEventListener('click', () => { ensureAudio(); audio?.click(); openJobsModal(); });
  $('btn-free').addEventListener('click', () => { ensureAudio(); audio?.click(); startFreeDrive(); });
  $('btn-garage').addEventListener('click', () => { ensureAudio(); audio?.click(); openGarageModal(); });
  $('btn-pause-mini').addEventListener('click', () => {
    ensureAudio();
    if (state.transitioning) return;
    audio?.click();
    openPauseModal();
  });
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let lastFrame = 0;

function frame(now) {
  requestAnimationFrame(frame);
  if (!renderer || !world || !truck) return;
  const dt = clamp((now - lastFrame) / 1000, 0.001, 0.05);
  lastFrame = now;
  state.time += dt;

  if (state.screen === 'menu') {
    updateMenuCamera();
    world.updateTraffic(dt, null);
    const focus = { x: truck.root.position.x, y: truck.root.position.y, z: truck.root.position.z };
    const env = world.updateEnvironment(state.hours, camera, focus, dt, state.time);
    truck.setLights({
      low: env.night > 0.35, high: false, brake: false, reverse: false,
      blinkL: false, blinkR: false, night: env.night,
    });
    world.updateAnimated(dt, state.time);
    world.animateRoute(dt);
    world.updateBeacon(state.time);
  } else if (state.screen === 'game') {
    const paused = !!state.modal || state.transitioning;
    if (paused) {
      if (audio) { audio.setEngine(false); audio.setHorn(false); }
    } else {
      if (audio && !audio.engineOn) audio.setEngine(true);
      updateGameSim(dt);
    }
    updateGameCamera(dt);
    const focus = { x: player.x, y: player.y, z: player.z };
    const env = world.updateEnvironment(state.hours, camera, focus, dt, state.time);
    applyTruckLights(env.night);
    world.updateAnimated(dt, state.time);
    world.animateRoute(dt);
    world.updateBeacon(state.time);
    if (!paused) updateHUD(dt);
  }
  renderer.render(scene, camera);
}

function boot() {
  setupStaticUI();
  setupHudChrome();
  bindMenuButtons();
  setupTouchControls();
  try {
    initThree();
  } catch (err) {
    console.error('EURO HAUL failed to start:', err);
    const lt = loadingEl.querySelector('.loading-text');
    if (lt) lt.textContent = 'WebGL を初期化できませんでした — ブラウザの設定をご確認ください';
    return;
  }
  renderMenu();
  placeMenuScene();
  updateClockText();
  state.time = 0;

  // lightweight debug/testing handle
  window.__eurohaul = {
    state, player, input, get profile() { return profile; },
    get world() { return world; }, get truck() { return truck; }, get camera() { return camera; },
    get renderer() { return renderer; },
    startFreeDrive, goMenu, openJobsModal, openPauseModal,
    startJob: (job) => startJobFromUI(job),
    // deterministic stepping for automated tests / slow software renderers
    stepSim: (seconds = 1, dt = 1 / 30) => {
      const steps = Math.min(7200, Math.max(1, Math.ceil(seconds / dt)));
      for (let i = 0; i < steps; i++) {
        state.time += dt;
        if (state.screen === 'game' && !state.modal && !state.transitioning) updateGameSim(dt);
        if (state.screen === 'game') updateHUD(dt);
      }
    },
  };

  lastFrame = performance.now();
  requestAnimationFrame((t) => {
    lastFrame = t;
    loadingEl.classList.add('done');
    requestAnimationFrame(frame);
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
