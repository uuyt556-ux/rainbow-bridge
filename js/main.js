/* ============================================================
   별빛 무지개다리 — 메인 컨트롤러 (v1.2.5)
   입장 · 3D 정원 조작 · 추모칸 등록 · 공양 · 소원등 · 위로 한마디
   v1.2.5: 배경음악 기본 볼륨 0.40 → 0.20(20%) · 우상단 🔊 버튼에 볼륨 조절 팝오버
           (음소거/켜기 토글 · 0~100% 슬라이더 · 퍼센트 표시 · localStorage 유지)
   v1.2.4: 추모칸 소품·용품 선반 좌표 전수 수정(2~5관·정원) · 안내판 재배치(3관 입구 겹침 해소) ·
           배경음악을 오리지널 연주곡 MP3(assets/bgm-starlight.mp3)로 교체
   v1.2.3: 꽃 · 간식 · 꾸미기 용품 20종(1,000~3,000원) 카테고리 탭 · 3D 선반 배치 · 추모칸 꾸미기 연동
   v1.2.2: 3관 스타라이트 화이트관 화이트 리모델링 · 앞쪽 현판 교체
   v1.2.1: 별빛 지기 루미 3D 모션 · 기억의 나무 주변 유영/플레이어 따라다니기
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';
import {
  APP_NAME, APP_MAKER, APP_VERSION, AVATARS, NICK_PRESETS, SPECIES, SPECIES_ORDER, ZONES, TIME_MODES,
  OFFERS, OFFER_CATS, OFFER_CAT_MAP, OFFER_MAP, OFFER_LINES, SAMPLE_PETS, GUARDIAN_NOTES, NPC_GREETINGS, NPC_REPLIES,
  NPC_KEYWORD_REPLIES, WISH_COLORS, PREMIUM_PLANS, SYMBOLS, SYMBOL_MAP, normalizeOfferKind
} from './data.js?v=1.2.5';
import {
  loadState, saveState, savePhoto, loadPhoto, deletePhoto, compressPhoto, loadImage, upcomingEvents, fmtKo, fmtKoLong, ageText, todayStr
} from './store.js?v=1.2.5';
import { createWorld } from './world.js?v=1.2.5';
import { createGuardian } from './avatar.js?v=1.2.5';
import { createProp } from './props.js?v=1.2.5';
import { hexCss, drawNichePhoto, drawMiniCard, MINI_CARDS } from './art.js?v=1.2.5';
import { createAmbientMusic } from './music.js?v=1.2.5';
import { avatarSvg } from './avatarsvg.js?v=1.2.5';
import { CHAT_API, loadSession, saveSession, saveSessionUser, clearSession, authMe, authSetAvatar, authLogout } from './auth.js?v=1.2.5';
import { createNet, ZONE_LABELS } from './net.js?v=1.2.5';
import { createSocial } from './social.js?v=1.2.5';
import { createAuthUi } from './authui.js?v=1.2.5';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const vibrate = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } };
const pad2 = (n) => String(n).padStart(2, '0');

const state = loadState();
if (!TIME_MODES.some((m) => m.id === state.timeMode)) state.timeMode = 'day';

/* ══════════════ 렌더러 · 월드 · 아바타 ══════════════ */
const canvas = $('#scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  const err = $('#splashError');
  err.hidden = false;
  err.textContent = '이 브라우저에서는 3D 화면을 열 수 없어요. Wooble 등 다른 브라우저에서 다시 열어 주세요.';
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const world = createWorld({ renderer });
const camera = world.camera;
world.setTime(state.timeMode, true);

let guardian = null;
let guardianStyle = null;
function buildGuardian(styleId) {
  const st = AVATARS.find((a) => a.id === styleId) || AVATARS[0];
  if (guardian) world.scene.remove(guardian.group);
  guardianStyle = st;
  guardian = createGuardian(st);
  guardian.group.position.set(player.x, world.heightAt(player.x, player.z), player.z);
  guardian.group.rotation.y = player.yaw;
  world.scene.add(guardian.group);
  if (playerLabel) playerLabel.el.textContent = '🐾 ' + (state.profile ? state.profile.nick : '집사');
}

/* ══════════════ 플레이어 · 카메라 · 줌 ══════════════ */
const player = { x: 0, z: 14.8, yaw: Math.PI, camYaw: 0, camPitch: 0.36, camDist: 6.6, outdoorBase: 6.6 };
/* v1.1.2 줌(확대/축소) — 버튼 · 마우스 휠 · 두 손가락 핀치 · 키보드 +/- · 0(초기화) */
const ZOOM = {
  step: 1.16,                 // 버튼 한 번에 카메라 거리 ×1.16 (확대는 ÷1.16)
  wheel: 0.00115,             // 마우스 휠 감도 (deltaY 100 ≈ 거리 12% 변화)
  outMin: 3.2, outMax: 11.0,  // 실외 카메라 거리 제한 (m)
  inMin: 2.8,                 // 실내 최소 거리 (m) — 아바타 안으로 들어가지 않도록
  outDefault: 6.6             // 실외 기본 거리 (m)
};
const zoomState = { prefTouched: false, pref: null, ctxKey: null, base: ZOOM.outDefault };
let started = false;
let currentSheet = null;
let currentTarget = null;
let currentPrompt = { text: '', icon: '' };
let autoWalk = null;
let sitState = null;   // { x, z, yaw, seatH, sitMode, sitForward, standX, standZ, label }
let sitTrans = null;   // 앉기/일어서기 전환 미끄러짐 보간 { out, t, dur, x0, z0, y0, yaw0, x1, z1, y1, yaw1 }
let camOverride = null; // 검증·디버그용 카메라 고정 { pos:[x,y,z], look:[x,y,z] } — null이면 일반 카메라
let paused = false;
const keys = new Set();
const joyVec = { x: 0, y: 0, active: false, id: null };
const photoData = new Map();     // petId -> dataURL
const mainPhotoImgs = new Map(); // petId -> HTMLImageElement (메인 사진 — 꾸미기 사진액자 등에 사용)
const decorExtraImgs = new Map(); // slot -> HTMLImageElement (꾸미기 사진액자용 추가 추억 사진)
const decorExtraUrls = new Map(); // slot -> dataURL
const npcReplies = [];           // 이번 세션 루미 답장
let npcLine = '';
let npcLineTimer = 0;

/* ══════════════ v1.2.0 실시간 채팅 · 친구 · 1:1 · 단체톡 상태 ══════════════ */
let net = null;                  // WebSocket 실시간 접속 · 다른 보호자 아바타 · 광장 채팅
let social = null;               // 친구 · 1:1 · 단체방
let authUi = null;               // 로그인 · 회원가입 시트
let chatTab = 'lobby';           // lobby | friends | rooms
let socialBadge = { requests: 0, rooms: 0 };
let authReturn = null;           // 로그인 시트를 닫은 뒤 돌아갈 채팅 탭
const peerCard = { open: false, peer: null, auto: false };
let lastLobbySig = '';

function facingYaw(zone) {
  switch (zone.facing) {
    case 'north': return Math.PI;
    case 'northwest': return -2.3;
    case 'west': return -Math.PI / 2;
    case 'east': return Math.PI / 2;
    default: return Math.PI;
  }
}
/* 실내(관별) · 실외 카메라 거리 한도 — 실내는 벽 클램프(camClamp)와 함께 운영 */
function distLimits(hall) {
  if (hall) return { min: ZOOM.inMin, max: hall.camDistMax || 6.4 };
  return { min: ZOOM.outMin, max: ZOOM.outMax };
}
/* 현재 구역의 기본(100%) 거리 — 실내는 관별 baseDist, 실외는 마지막으로 들어간 정원 구역의 기본 거리 */
function ctxBaseDist(hall) {
  if (hall) return hall.baseDist || hall.camDistMax || 6.4;
  return player.outdoorBase || ZOOM.outDefault;
}
function effectiveDist(hall) {
  const lim = distLimits(hall);
  return clamp(player.camDist, lim.min, lim.max);
}
function zoomPercentFor(hall) {
  const base = ctxBaseDist(hall);
  const d = effectiveDist(hall);
  return Math.max(1, Math.round(base / d * 100));
}
/* HUD 줌 UI(＋ / % / −) 갱신 — 실내·실외 어디서든 항상 표시 */
function syncZoomUi(hall) {
  const h = hall !== undefined ? hall : (started ? world.hallAt(player.x, player.z) : null);
  const pct = zoomPercentFor(h);
  const lv = $('#zoomLevel');
  if (lv) { lv.textContent = pct + '%'; lv.setAttribute('aria-label', `기본 시점으로 되돌리기 (현재 ${pct}%)`); }
  const lim = distLimits(h);
  const d = effectiveDist(h);
  const zin = $('#zoomIn'), zout = $('#zoomOut');
  if (zin) zin.classList.toggle('is-limit', d <= lim.min + 0.02);
  if (zout) zout.classList.toggle('is-limit', d >= lim.max - 0.02);
  const ctl = $('#zoomCtl');
  if (ctl) { ctl.dataset.ctx = h ? h.id : 'outdoor'; ctl.dataset.pct = String(pct); }
}
/* 구역(실내/실외)이 바뀌면 기본 거리 적용 · 사용자가 맞춘 줌은 최대한 유지 */
function syncContextDist() {
  const hall = started ? world.hallAt(player.x, player.z) : null;
  const lim = distLimits(hall);
  const base = ctxBaseDist(hall);
  const key = hall ? hall.id : 'outdoor';
  zoomState.base = base;
  let target;
  if (zoomState.ctxKey !== key) {
    zoomState.ctxKey = key;
    target = (zoomState.prefTouched && zoomState.pref != null) ? zoomState.pref : base;
  } else {
    target = (zoomState.prefTouched && zoomState.pref != null) ? zoomState.pref : player.camDist;
  }
  const next = clamp(target, lim.min, lim.max);
  if (Math.abs(next - player.camDist) > 0.001) { player.camDist = next; syncZoomUi(hall); }
  return hall;
}
/* 절대 거리(m)로 줌 설정 — 작을수록 확대 */
function setZoomDist(dist, { silent = false, haptic = true } = {}) {
  const hall = started ? world.hallAt(player.x, player.z) : null;
  const lim = distLimits(hall);
  const before = effectiveDist(hall);
  const next = clamp(dist, lim.min, lim.max);
  if (Math.abs(next - before) < 0.005) {
    if (!silent && next <= lim.min + 0.02) toast('🔍 이미 가장 가까이 확대했어요', 1500);
    else if (!silent && next >= lim.max - 0.02) toast('🔍 이미 가장 멀리 축소했어요', 1500);
    syncZoomUi(hall);
    return false;
  }
  player.camDist = next;
  zoomState.pref = next; zoomState.prefTouched = true;
  if (haptic) vibrate(5);
  syncZoomUi(hall);
  return true;
}
/* dir > 0: 확대(가까이) · dir < 0: 축소(멀리) */
function zoomStep(dir) {
  const ok = setZoomDist(player.camDist * (dir > 0 ? 1 / ZOOM.step : ZOOM.step));
  if (ok) chime('click');
}
function resetZoom() {
  const hall = started ? world.hallAt(player.x, player.z) : null;
  zoomState.prefTouched = false; zoomState.pref = null;
  const lim = distLimits(hall);
  player.camDist = clamp(ctxBaseDist(hall), lim.min, lim.max);
  syncZoomUi(hall);
  chime('click'); vibrate(6);
  toast('🔍 기본 시점 거리로 되돌렸어요', 1600);
}
function snapCamera() {
  const hall = world.hallAt(player.x, player.z);
  const lim = distLimits(hall);
  player.camDist = clamp(player.camDist, lim.min, lim.max);
  const dist = player.camDist;
  const pitch = hall ? Math.min(player.camPitch, hall.camPitchMax || 0.34) : player.camPitch;
  const y = world.heightAt(player.x, player.z);
  const tx = player.x, ty = y + 1.2, tz = player.z;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  let px = tx + Math.sin(player.camYaw) * cp * dist;
  let py = ty + sp * dist;
  let pz = tz + Math.cos(player.camYaw) * cp * dist;
  if (hall && hall.camClamp) {
    const cc = hall.camClamp;
    px = clamp(px, cc.x0, cc.x1);
    pz = clamp(pz, cc.z0, cc.z1);
    py = Math.min(py, cc.yMax);
  }
  camera.position.set(px, py, pz);
  camera.lookAt(tx, ty, tz);
  camSmooth.set(tx, ty, tz);
}
const camSmooth = new THREE.Vector3(0, 1.2, 14.8);
function teleportTo(x, z, yaw, camYaw, camPitch, camDist, snap = true, opts = {}) {
  player.x = x; player.z = z;
  if (yaw != null) player.yaw = yaw;
  if (camYaw != null) player.camYaw = camYaw;
  if (camPitch != null) player.camPitch = camPitch;
  const hall = world.hallAt(x, z);
  zoomState.ctxKey = hall ? hall.id : 'outdoor';
  if (opts.resetZoom) { zoomState.prefTouched = false; zoomState.pref = null; }
  if (camDist != null) {
    if (!hall) player.outdoorBase = camDist;
    player.camDist = (zoomState.prefTouched && zoomState.pref != null) ? zoomState.pref : camDist;
  }
  zoomState.base = ctxBaseDist(hall);
  const lim = distLimits(hall);
  player.camDist = clamp(player.camDist, lim.min, lim.max);
  if (guardian) {
    guardian.group.position.set(x, world.heightAt(x, z), z);
    guardian.group.rotation.y = player.yaw;
  }
  if (snap) snapCamera();
  syncZoomUi(hall);
}

/* ══════════════ 사운드 ══════════════ */
let audioCtx = null;
/* 은은한 배경음악 (v1.2.5) — 오리지널 연주곡 MP3(assets/bgm-starlight.mp3)를
   HTMLAudioElement(loop)로 재생. 기본 ON · 기본 볼륨 20%(0.20).
   브라우저 자동재생 정책으로 막혀 있으면 화면 어디든 첫 제스처에서 즉시 깨어나
   현재 설정 볼륨까지 부드럽게 페이드인한다. 사용자가 저장해 둔 볼륨·음소거를
   새로고침·재방문에도 그대로 유지한다(localStorage — rainbowBridge.v1). */
const music = createAmbientMusic({ volume: state.volume, muted: state.sound === false });
let soundPopOpen = false;
function soundIcon(st) {
  if (!st.enabled || st.target <= 0) return '🔇';
  return st.percent <= 50 ? '🔉' : '🔊';
}
function syncSoundUi() {
  const sb = $('#soundBtn'); if (!sb) return;
  const st = music.getState();
  const on = st.enabled && st.target > 0;
  const pct = st.percent;
  const playing = on && st.state === 'running';
  sb.textContent = soundIcon(st);
  sb.setAttribute('aria-pressed', on ? 'true' : 'false');
  sb.setAttribute('aria-expanded', soundPopOpen ? 'true' : 'false');
  sb.setAttribute('aria-label', on ? `배경음악 볼륨 조절 (${pct}%)` : `배경음악 음소거됨 (${pct}%) · 볼륨 조절`);
  sb.title = on ? `배경음악 ${pct}% · 눌러서 볼륨 조절` : '배경음악 음소거됨 · 눌러서 볼륨 조절';
  sb.classList.toggle('is-on', on);
  sb.classList.toggle('is-playing', playing);
  sb.classList.toggle('is-muted', !on);
  sb.dataset.playing = playing ? '1' : '0';
  sb.dataset.percent = String(pct);
  // 볼륨 조절 팝오버
  const sl = $('#soundSlider');
  if (sl) {
    sl.value = String(pct);
    sl.setAttribute('aria-valuenow', String(pct));
    sl.setAttribute('aria-valuetext', pct + '%');
    sl.style.setProperty('--fill', pct + '%');
  }
  const pctEl = $('#soundPct'); if (pctEl) pctEl.textContent = pct + '%';
  const mb = $('#soundMuteBtn');
  if (mb) {
    mb.setAttribute('aria-pressed', on ? 'false' : 'true');
    mb.setAttribute('aria-label', on ? '배경음악 음소거' : '배경음악 켜기');
    mb.classList.toggle('is-muted', !on);
    const mi = $('#soundMuteIco'); if (mi) mi.textContent = on ? '🔇' : '🔊';
    const ml = $('#soundMuteLabel'); if (ml) ml.textContent = on ? '음소거' : '켜기';
  }
  const pop = $('#soundPop');
  if (pop) pop.classList.toggle('is-open', soundPopOpen);
}
function persistSound() {
  const st = music.getState();
  state.volume = st.target;
  state.sound = st.enabled && st.target > 0;
  saveState(state);
  syncSoundUi();
}
function setSoundPop(open) {
  soundPopOpen = !!open;
  const pop = $('#soundPop'); if (pop) pop.hidden = !soundPopOpen;
  syncSoundUi();
}
function unlockMusic(fadeSec = 2.0) {
  const st = music.getState();
  if (!st.enabled || st.target <= 0) { syncSoundUi(); return; }
  music.unlock(fadeSec);   // 첫 사용자 제스처에서만 재생 시작 (userActivated)
  syncSoundUi();
}
/* 첫 사용자 제스처(어느 것이든 한 번)에서 잠긴 오디오를 즉시 깨운다 */
const MUSIC_GESTURES = ['pointerdown', 'touchstart', 'click', 'keydown'];
function onFirstMusicGesture() {
  MUSIC_GESTURES.forEach((ev) => window.removeEventListener(ev, onFirstMusicGesture));
  unlockMusic(2.0);
}
MUSIC_GESTURES.forEach((ev) => window.addEventListener(ev, onFirstMusicGesture, { passive: true }));
document.addEventListener('visibilitychange', () => { music.onVisibility(!document.hidden); syncSoundUi(); });
setInterval(syncSoundUi, 900);
function chime(kind = 'click') {
  if (!state.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const sets = {
      offer: [523.25, 659.25, 783.99, 1046.5], welcome: [392, 523.25, 659.25], reply: [659.25, 783.99],
      click: [587.33], wish: [783.99, 987.77, 1174.66], save: [523.25, 783.99]
    };
    const notes = sets[kind] || sets.click;
    const t0 = audioCtx.currentTime + 0.01;
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.11);
      g.gain.linearRampToValueAtTime(0.05, t0 + i * 0.11 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.11 + 0.85);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t0 + i * 0.11); o.stop(t0 + i * 0.11 + 0.95);
    });
  } catch (e) { /* 소리 없이 계속 */ }
}

/* ══════════════ 토스트 ══════════════ */
function toast(text, ms = 2800) {
  const wrap = $('#toastWrap');
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = text;
  wrap.appendChild(el);
  while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
  setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 380); }, ms);
}

/* ══════════════ 라벨 (이름표 · NPC 말풍선) ══════════════ */
const labelLayer = $('#labels');
const labelItems = [];
function makeLabel(cls, text) {
  const el = document.createElement('div');
  el.className = 'nlabel ' + cls; el.textContent = text;
  labelLayer.appendChild(el);
  return el;
}
let playerLabel = null;
let npcLabel = null;
let npcBubble = null;

function initLabels() {
  playerLabel = { el: makeLabel('nlabel--me', '🐾 집사'), pos: () => _lv.set(player.x, world.heightAt(player.x, player.z) + 2.02, player.z), maxDist: 40, always: true };
  labelItems.push(playerLabel);
  npcLabel = { el: makeLabel('nlabel--npc', '🌟 별빛 지기 루미'), pos: () => world.npcAnchor, maxDist: 26, clamp: true, noClash: true };
  labelItems.push(npcLabel);
  npcBubble = document.createElement('div');
  npcBubble.className = 'npc-bubble is-hidden';
  labelLayer.appendChild(npcBubble);
  for (const p of world.plots) {
    const item = { el: makeLabel('nlabel--plot', ''), plot: p, pos: () => p.anchor, maxDist: 26 };
    labelItems.push(item);
    p._labelEl = item.el;
  }
  for (const n of world.niches) {
    const item = { el: makeLabel('nlabel--plot', ''), plot: n, pos: () => n.anchor, maxDist: 4.4, indoor: true, hallId: n.hallId || 'hall1' };
    labelItems.push(item);
    n._labelEl = item.el;
  }
  refreshPlotLabels();
}
const _lv = new THREE.Vector3();
const _pv = new THREE.Vector3();
function refreshPlotLabels() {
  for (const p of [...world.plots, ...world.niches]) {
    const el = p._labelEl; if (!el) continue;
    const pet = p.pet;
    el.classList.remove('nlabel--empty', 'nlabel--premium');
    if (p.kind === 'sample' && pet) { el.textContent = `${SPECIES[pet.species]?.emoji || '🐾'} ${pet.name}`; }
    else if (p.kind === 'mine') {
      if (pet) el.textContent = `${SPECIES[pet.species]?.emoji || '🐾'} ${pet.name}`;
      else { el.textContent = '＋ 우리 아이 추모칸'; el.classList.add('nlabel--empty'); }
    } else if (p.kind === 'premium') {
      el.textContent = '💎 프리미엄 추모칸'; el.classList.add('nlabel--premium');
    }
  }
}
function updateLabels() {
  const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  camera.updateMatrixWorld();
  const curHall = started ? world.hallAt(player.x, player.z) : null;
  const insideHall = !!curHall;
  const placed = [];
  for (const it of labelItems) {
    const p = it.pos(_lv);
    const dist = Math.hypot(p.x - player.x, p.z - player.z);
    _pv.copy(p).project(camera);
    const behind = _pv.z > 1 || _pv.z < -1;
    const off = Math.abs(_pv.x) > 1.12 || Math.abs(_pv.y) > 1.15;
    const wrongSide = it.always ? false : (it.indoor ? (!curHall || it.hallId !== curHall.id) : !!curHall);
    let maxDist = it.maxDist || 30;
    // 빈 추모칸 · 프리미엄 라벨은 가까이 갔을 때만 (멀리서 겹쳐 보이지 않게)
    if (!it.always && it.plot && !it.indoor && (it.plot.kind === 'premium' || (it.plot.kind === 'mine' && !it.plot.pet))) maxDist = 11.5;
    if (behind || off || wrongSide || dist > maxDist) { it.el.classList.add('nlabel--hidden'); continue; }
    const lx0 = (_pv.x * 0.5 + 0.5) * w, ly0 = (-_pv.y * 0.5 + 0.5) * h;
    // NPC 이름표는 화면 가장자리에서도 잘리지 않게 안쪽으로 살짝 붙잡아 둔다
    const lw = (it.el.offsetWidth || 96) / 2;
    const lx = it.clamp ? Math.min(Math.max(lx0, lw + 8), w - lw - 8) : lx0;
    const ly = it.clamp ? Math.min(Math.max(ly0, 56), h - 12) : ly0;
    // 라벨 겹침 완화 — 이미 놓인 라벨과 실제 폭·높이가 겹치면 잠시 숨김 (넓은 시야에서도 글자가 겹치지 않게)
    const hw = ((it.el.offsetWidth || 96) / 2) + 5, hh = 16;
    if (!it.always && !it.noClash) {
      let clash = false;
      for (const q of placed) { if (Math.abs(q.x - lx) < q.hw + hw && Math.abs(q.y - ly) < q.hh + hh) { clash = true; break; } }
      if (clash) { it.el.classList.add('nlabel--hidden'); continue; }
    }
    placed.push({ x: lx, y: ly, hw, hh });
    it.el.classList.remove('nlabel--hidden');
    it.el.style.left = lx.toFixed(1) + 'px';
    it.el.style.top = ly.toFixed(1) + 'px';
    it.el.style.opacity = dist > maxDist * 0.72 ? '0.55' : '1';
  }
  // NPC 말풍선
  if (npcBubble) {
    if (!npcLine || insideHall) npcBubble.classList.add('is-hidden');
    else {
      _pv.copy(world.npcAnchor).setY(world.npcAnchor.y + 0.42).project(camera);
      const behind = _pv.z > 1 || _pv.z < -1 || Math.hypot(world.npcAnchor.x - player.x, world.npcAnchor.z - player.z) > 24;
      if (behind) npcBubble.classList.add('is-hidden');
      else {
        npcBubble.classList.remove('is-hidden');
        const bw = (npcBubble.offsetWidth || 200) / 2;
        const bx = Math.min(Math.max((_pv.x * 0.5 + 0.5) * w, bw + 8), w - bw - 8);
        const by = Math.min(Math.max((-_pv.y * 0.5 + 0.5) * h, 120), h - 60);
        npcBubble.style.left = bx.toFixed(1) + 'px';
        npcBubble.style.top = by.toFixed(1) + 'px';
        npcBubble.textContent = npcLine;
      }
    }
  }
}
function setNpcLine(text, ms = 7000) {
  npcLine = text; npcLineTimer = ms / 1000;
  if (npcBubble) npcBubble.textContent = text;
}

/* ══════════════ 시트 열기/닫기 ══════════════ */
function openSheet(id) {
  for (const s of $$('.sheet')) s.hidden = true;
  const sheet = $('#' + id);
  if (!sheet) return;
  sheet.hidden = false; currentSheet = id;
  resetJoystick();
  if (id !== 'chatSheet' && peerCard.open) hidePeerCard();
  updateDockBadges();
}
function closeSheet(id) {
  const sheet = $('#' + (id || currentSheet));
  if (sheet) sheet.hidden = true;
  if (!id || id === currentSheet) currentSheet = null;
  if (!currentSheet) { /* 다른 시트가 없으면 */ }
  for (const s of $$('.sheet')) if (!s.hidden) currentSheet = s.id;
  if (!currentSheet && social) social.onSheetClose();
  updateDockBadges();
}
function anySheetOpen() { return !!currentSheet; }
document.addEventListener('click', (e) => {
  const closer = e.target.closest('[data-close]');
  if (closer) { closeSheet(closer.getAttribute('data-close')); }
});

/* ══════════════ 사진 확대 보기 (라이트박스 · v1.1.3) ══════════════ */
const LB_PLACE_NAMES = { hall1: '1관 별빛 추모관', hall2: '2관 온실 보타닉관', hall3: '3관 스타라이트 화이트관', hall4: '4관 구름 갤러리관', hall5: '5관 별빛 도서관관', outdoor: '야외 정원' };
const defaultArtCache = new Map();
const miniCardCache = new Map();
function defaultNicheArtUrl(pet) {
  if (!pet) return '';
  const key = [pet.name, pet.species, pet.symbol, pet.fur, pet.furDark, pet.accent, pet.phrase].join('|');
  if (defaultArtCache.has(key)) return defaultArtCache.get(key);
  const cv = document.createElement('canvas');
  let url = '';
  try { drawNichePhoto(cv, pet, null); url = cv.toDataURL('image/jpeg', 0.92); } catch (e) { url = ''; }
  if (url) defaultArtCache.set(key, url);
  return url;
}
function miniCardUrl(variant) {
  const n = MINI_CARDS.length;
  const v = (((variant | 0) % n) + n) % n;
  if (miniCardCache.has(v)) return miniCardCache.get(v);
  const cv = document.createElement('canvas');
  let url = '';
  try { drawMiniCard(cv, v); url = cv.toDataURL('image/jpeg', 0.92); } catch (e) { url = ''; }
  if (url) miniCardCache.set(v, url);
  return url;
}
function petCaptionLine(pet, placeLabel) {
  const bits = [];
  if (pet && pet.phrase) bits.push(pet.phrase);
  if (pet && pet.crossed) bits.push('🌈 ' + fmtKo(pet.crossed));
  if (placeLabel) bits.push(placeLabel);
  return bits.join(' · ');
}
/* 추모칸 핸들(실외 플롯 · 1~5관 추모칸)에서 사진 아이템 구성 — 메인 사진 + (있으면) 추억 사진 */
function buildPhotoItemsForPlot(plot) {
  const pet = plot && plot.pet;
  if (!pet) return [];
  const mine = plot.kind === 'mine';
  const slotNum = mine ? Number(plot.slot) : null;
  const placeLabel = plot.isNiche ? (LB_PLACE_NAMES[plot.hallId || 'hall1'] || '실내 추모관') : '야외 정원';
  const realMain = photoData.get(plot.id) || (plot._photoImg && plot._photoImg.src) || null;
  const mainSrc = realMain || defaultNicheArtUrl(pet);
  if (!mainSrc) return [];
  const items = [{
    kind: 'main', chip: realMain ? '메인 사진' : '기본 그림', title: pet.name,
    sub: petCaptionLine(pet, placeLabel), src: mainSrc, isDefault: !realMain,
    canRegister: mine && !realMain, slot: mine ? slotNum : null
  }];
  const extraUrl = (mine && slotNum != null) ? (decorExtraUrls.get(slotNum) || null) : null;
  if (extraUrl) {
    items.push({
      kind: 'memory', chip: '추억 사진', title: pet.name,
      sub: petCaptionLine(pet, placeLabel + ' · 사진액자'), src: extraUrl, isDefault: false,
      canRegister: false, slot: slotNum
    });
  }
  return items;
}
function buildCardItems(hallId, variant) {
  const n = MINI_CARDS.length;
  const v = (((variant | 0) % n) + n) % n;
  const card = MINI_CARDS[v];
  return [{
    kind: 'card', chip: '미니 카드', title: card.text,
    sub: `${LB_PLACE_NAMES[hallId || 'hall1'] || '별빛 추모관'} · 일반 추모칸`, src: miniCardUrl(v),
    isDefault: false, canRegister: false, slot: null
  }];
}

const lb = { open: false, items: [], idx: 0, scale: 1, tx: 0, ty: 0, pointers: new Map(), pinch: null, drag: null, lastTap: 0, lastTapX: 0, lastTapY: 0 };

function lbApply(animate = false) {
  const img = $('#lbImg'); if (!img) return;
  img.style.transition = animate ? 'transform .22s cubic-bezier(.2,.8,.3,1)' : 'none';
  img.style.transform = `translate(${lb.tx.toFixed(2)}px, ${lb.ty.toFixed(2)}px) scale(${lb.scale.toFixed(3)})`;
  const stage = $('#lbStage'); if (stage) stage.classList.toggle('is-zoomed', lb.scale > 1.01);
}
function lbResetZoom(animate = true) { lb.scale = 1; lb.tx = 0; lb.ty = 0; lbApply(animate); }
function lbClampPan() {
  const img = $('#lbImg'), vp = $('#lbViewport'); if (!img || !vp) return;
  const vw = vp.clientWidth || 1, vh = vp.clientHeight || 1;
  const bw = img.offsetWidth || 1, bh = img.offsetHeight || 1;
  const mx = Math.max(0, (bw * lb.scale - vw) / 2);
  const my = Math.max(0, (bh * lb.scale - vh) / 2);
  lb.tx = clamp(lb.tx, -mx, mx);
  lb.ty = clamp(lb.ty, -my, my);
}
function lbZoomAt(newScale, clientX, clientY, animate = false) {
  const vp = $('#lbViewport'); if (!vp) return;
  const r = vp.getBoundingClientRect();
  const px = clientX - r.left - r.width / 2, py = clientY - r.top - r.height / 2;
  const s = lb.scale, ns = clamp(newScale, 1, 5);
  const k = ns / s;
  lb.tx = px - (px - lb.tx) * k;
  lb.ty = py - (py - lb.ty) * k;
  lb.scale = ns;
  if (ns <= 1.01) { lb.scale = 1; lb.tx = 0; lb.ty = 0; } else lbClampPan();
  lbApply(animate);
}
function lbToggleZoom(clientX, clientY) {
  if (lb.scale > 1.01) lbResetZoom(true);
  else lbZoomAt(2.5, clientX, clientY, true);
  vibrate(6);
}
function renderLightbox() {
  const it = lb.items[lb.idx]; if (!it) return;
  const img = $('#lbImg');
  img.src = it.src; img.alt = `${it.title} ${it.chip}`;
  $('#lbName').textContent = it.title;
  const kind = $('#lbKind'); kind.textContent = it.chip; kind.dataset.kind = it.kind;
  const cap = $('#lbCaption'); cap.textContent = it.sub || ''; cap.hidden = !it.sub;
  const multi = lb.items.length > 1;
  $('#lbPrev').hidden = !multi; $('#lbNext').hidden = !multi;
  const dots = $('#lbDots');
  dots.innerHTML = multi ? lb.items.map((x, i) => `<span class="lb-dot ${i === lb.idx ? 'is-on' : ''}"></span>`).join('') : '';
  dots.hidden = !multi;
  const reg = $('#lbRegister'); reg.hidden = !it.canRegister;
  const note = $('#lbNote'); note.hidden = !it.isDefault;
  if (it.isDefault) note.textContent = it.canRegister ? '아직 등록한 사진이 없어 기본 그림으로 보여요. 사진을 올리면 이 자리에 담겨요.' : (it.kind === 'main' ? '아직 사진이 등록되지 않아 기본 그림으로 보여요.' : '');
  lbResetZoom(false);
}
function openLightbox(items, startKind = 'main') {
  if (!items || !items.length) return;
  lb.items = items;
  const found = items.findIndex((it) => it.kind === startKind);
  lb.idx = found >= 0 ? found : 0;
  lb.open = true; lb.pointers.clear(); lb.pinch = null; lb.drag = null; lb.lastTap = 0;
  const el = $('#lightbox'); el.hidden = false; el.setAttribute('aria-hidden', 'false');
  renderLightbox();
  try { $('#lbClose').focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  vibrate(6);
}
function closeLightbox() {
  if (!lb.open) return;
  lb.open = false; lb.items = []; lb.idx = 0; lb.pointers.clear(); lb.pinch = null; lb.drag = null;
  const el = $('#lightbox'); el.hidden = true; el.setAttribute('aria-hidden', 'true');
  const img = $('#lbImg'); img.removeAttribute('src');
  lbResetZoom(false);
}
function lbGo(delta) {
  if (lb.items.length < 2) return;
  lb.idx = (lb.idx + delta + lb.items.length) % lb.items.length;
  renderLightbox();
  chime('click'); vibrate(5);
}
function openLightboxForPlot(plot, startKind = 'main') {
  const items = buildPhotoItemsForPlot(plot);
  if (!items.length) return;
  const kind = items.some((it) => it.kind === startKind) ? startKind : 'main';
  openLightbox(items, kind);
}
function openLightboxForSlot(slot, startKind = 'main') {
  const s = Number(slot);
  const plot = world.plotsById[petIdForSlot(s)] || null;
  if (!plot || !plot.pet) { toast('먼저 우리 아이 추모칸을 등록해 주세요 🐾', 2000); return; }
  openLightboxForPlot(plot, startKind);
}

function initLightbox() {
  const vp = $('#lbViewport'); if (!vp) return;
  vp.addEventListener('pointerdown', (e) => {
    if (!lb.open) return;
    e.preventDefault();
    try { vp.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    lb.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false });
    if (lb.pointers.size === 2) {
      // 두 손가락 핀치 시작 — 두 포인터 모두 '이동함'으로 표시해 핀치 끝을 탭으로 오인하지 않게
      lb.pointers.forEach((p) => { p.moved = true; });
      const pts = Array.from(lb.pointers.values());
      lb.pinch = { span: Math.max(12, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)), scale: lb.scale, tx: lb.tx, ty: lb.ty, mid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } };
      lb.drag = null;
    } else if (lb.pointers.size === 1) {
      lb.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: lb.tx, ty: lb.ty };
    }
  });
  vp.addEventListener('pointermove', (e) => {
    if (!lb.open || !lb.pointers.has(e.pointerId)) return;
    const p = lb.pointers.get(e.pointerId);
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
    p.x = e.clientX; p.y = e.clientY;
    if (lb.pinch && lb.pointers.size >= 2) {
      const pts = Array.from(lb.pointers.values());
      const span = Math.max(8, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const ns = clamp(lb.pinch.scale * (span / lb.pinch.span), 1, 5);
      const r = vp.getBoundingClientRect();
      const p0x = lb.pinch.mid.x - r.left - r.width / 2, p0y = lb.pinch.mid.y - r.top - r.height / 2;
      const p1x = mid.x - r.left - r.width / 2, p1y = mid.y - r.top - r.height / 2;
      const k = ns / lb.pinch.scale;
      lb.scale = ns;
      lb.tx = p1x - (p0x - lb.pinch.tx) * k;
      lb.ty = p1y - (p0y - lb.pinch.ty) * k;
      if (ns <= 1.01) { lb.scale = 1; lb.tx = 0; lb.ty = 0; } else lbClampPan();
      lbApply(false);
      return;
    }
    if (!lb.drag || lb.drag.id !== e.pointerId) return;
    const dx = e.clientX - lb.drag.x, dy = e.clientY - lb.drag.y;
    if (lb.scale > 1.01) {
      lb.tx = lb.drag.tx + dx; lb.ty = lb.drag.ty + dy;
      lbClampPan(); lbApply(false);
    } else if (lb.items.length > 1 && Math.abs(dx) > 6) {
      const img = $('#lbImg');
      img.style.transition = 'none';
      img.style.transform = `translate(${(dx * 0.32).toFixed(1)}px, ${(dy * 0.06).toFixed(1)}px) scale(1)`;
    }
  });
  vp.addEventListener('pointerup', (e) => {
    if (!lb.open || !lb.pointers.has(e.pointerId)) return;
    const p = lb.pointers.get(e.pointerId);
    lb.pointers.delete(e.pointerId);
    const wasPinch = !!lb.pinch;
    if (lb.pointers.size < 2) lb.pinch = null;
    if (lb.pointers.size === 1) {
      const rest = Array.from(lb.pointers.entries())[0];
      lb.drag = { id: rest[0], x: rest[1].x, y: rest[1].y, tx: lb.tx, ty: lb.ty };
      return;
    }
    if (wasPinch) { lb.drag = null; return; }
    const dx = e.clientX - p.sx, dy = e.clientY - p.sy;
    const dt = performance.now() - p.t;
    const isTap = !p.moved && dt < 420 && Math.hypot(dx, dy) < 9;
    if (isTap) {
      const now = performance.now();
      const near = Math.hypot(e.clientX - lb.lastTapX, e.clientY - lb.lastTapY) < 36;
      if (now - lb.lastTap < 320 && near) { lb.lastTap = 0; lbToggleZoom(e.clientX, e.clientY); return; }
      lb.lastTap = now; lb.lastTapX = e.clientX; lb.lastTapY = e.clientY;
      if (lb.scale <= 1.01) {
        const ir = $('#lbImg').getBoundingClientRect();
        if (e.clientX < ir.left || e.clientX > ir.right || e.clientY < ir.top || e.clientY > ir.bottom) { closeLightbox(); return; }
      }
      return;
    }
    if (lb.scale <= 1.01) {
      if (lb.items.length > 1 && Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.2) lbGo(dx < 0 ? 1 : -1);
      else lbResetZoom(true);
    }
    lb.drag = null;
  });
  vp.addEventListener('pointercancel', (e) => {
    lb.pointers.delete(e.pointerId); lb.pinch = null; lb.drag = null; lbResetZoom(true);
  });
  vp.addEventListener('wheel', (e) => {
    if (!lb.open) return;
    e.preventDefault();
    const f = Math.exp(-clamp(e.deltaY, -400, 400) * 0.0016);
    const ns = lb.scale * f;
    if (ns <= 1.01) { lbResetZoom(true); return; }
    lbZoomAt(ns, e.clientX, e.clientY, false);
  }, { passive: false });
  $('#lbPrev').addEventListener('click', () => lbGo(-1));
  $('#lbNext').addEventListener('click', () => lbGo(1));
  $('#lbClose').addEventListener('click', closeLightbox);
  $('#lightbox').addEventListener('click', (e) => { if (e.target.closest('[data-lb-close]')) closeLightbox(); });
  $('#lbRegister').addEventListener('click', () => {
    const it = lb.items[lb.idx];
    if (!it || !it.canRegister || it.slot == null) return;
    closeLightbox();
    if (currentSheet) closeSheet(currentSheet);
    openPetForm(Number(it.slot));
    chime('click');
  });
}
/* 시트(내 추모칸 · 꾸미기)의 사진 썸네일 [data-lb-slot] 탭 → 확대 보기 */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-lb-slot]');
  if (!btn || lb.open) return;
  e.preventDefault();
  openLightboxForSlot(Number(btn.getAttribute('data-lb-slot')), btn.getAttribute('data-lb-kind') || 'main');
});

/* 3D 화면 탭 판정 — 탭(짧게)과 드래그 회전을 구분해서 사진 · 카드 · 빈 자리 처리 */
let sceneTap = null;
function handleSceneTapAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return;
  const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
  const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
  // v1.2.0 — 다른 보호자 아바타를 먼저 탭 판정 (앞에 서 있으면 프로필 카드)
  if (net) {
    const peer = net.pickAt(nx, ny);
    if (peer) { chime('click'); vibrate(8); openPeerCard(peer, { auto: false }); return; }
  }
  const hall = world.hallAt(player.x, player.z);
  const hit = world.pickAt(nx, ny, hall ? hall.id : null);
  if (!hit) return;
  if (hit.type === 'main') { chime('click'); vibrate(8); openLightboxForPlot(hit.plot, 'main'); }
  else if (hit.type === 'memory') { chime('click'); vibrate(8); openLightboxForPlot(hit.plot, 'memory'); }
  else if (hit.type === 'card') { chime('click'); vibrate(8); openLightbox(buildCardItems(hit.hallId, hit.variant), 'card'); }
  else if (hit.type === 'sign') {
    const plot = hit.plot; if (!plot) return;
    if (plot.kind === 'mine') { chime('click'); openPetForm(plot.slot, plot.isNiche ? (plot.hallId || 'hall1') : 'mygarden'); }
    else if (plot.kind === 'premium') { chime('click'); openPremiumSheet(); }
  }
}
function finishSceneTap(e, ok) {
  const t = sceneTap; sceneTap = null;
  if (!ok || !t || t.id !== e.pointerId || t.moved) return;
  if (performance.now() - t.t > 480) return;
  if (!started || lb.open || anySheetOpen()) return;
  handleSceneTapAt(e.clientX, e.clientY);
}

/* ══════════════ 추모칸(내 아이) 동기화 · 위치(관) · 꾸미기 ══════════════ */
function myPet(slot) { return state.myPets.find((p) => Number(p.slot) === Number(slot)) || null; }
function petIdForSlot(slot) { return 'mine-' + slot; }

/* 추모칸 위치(관) — 추모칸은 모든 관·정원에 미러링되지만, 등록·수정한 곳을 기억해 '바로 찾아가기'의 목적지로 쓴다 */
const PLACES = {
  hall1: { icon: '🏛', name: '1관 별빛 추모관' },
  hall2: { icon: '🌿', name: '2관 온실 보타닉관' },
  hall3: { icon: '🤍', name: '3관 스타라이트 화이트관' },
  hall4: { icon: '☁️', name: '4관 구름 갤러리관' },
  hall5: { icon: '📚', name: '5관 별빛 도서관관' },
  mygarden: { icon: '🐾', name: '내 아이 추모 정원' }
};
function petPlaceId(pet) { return pet && PLACES[pet.placeId] ? pet.placeId : 'hall1'; }
function placeNameOf(placeId) { return (PLACES[placeId] || PLACES.hall1).name; }
function placeIconOf(placeId) { return (PLACES[placeId] || PLACES.hall1).icon; }
function placeIdAtPlayer() {
  const h = world.hallAt(player.x, player.z);
  if (h) return h.id;
  if (player.x > 8.5 && player.z > -9 && player.z < 8) return 'mygarden';
  return null;
}

/* 꾸미기 소품 정의 — 꽃 · 간식 · 사진액자 */
const DECOR_DEFS = {
  flower: { label: '🌼 꽃', hint: '선반 왼쪽에 놓여요', options: [
    { id: 'sunflower', emoji: '🌻', label: '해바라기 꽃다발' },
    { id: 'white', emoji: '🤍', label: '하얀 국화·안개꽃' },
    { id: 'tulip', emoji: '🌷', label: '파스텔 튤립 꽃병' }
  ] },
  snack: { label: '🍪 간식', hint: '앞쪽 가운데에 놓여요', options: [
    { id: 'bone', emoji: '🦴', label: '뼈다귀 간식 그릇' },
    { id: 'fish', emoji: '🐟', label: '생선·츄르 한상' },
    { id: 'cupcake', emoji: '🧁', label: '컵케이크' }
  ] },
  frame: { label: '🖼 사진액자', hint: '오른쪽 · 추억 사진 > 메인 사진 > 기본 그림', options: [
    { id: 'wood', emoji: '🪵', label: '미니 원목 액자' },
    { id: 'heart', emoji: '💗', label: '하트 액자' },
    { id: 'star', emoji: '⭐', label: '별 액자' }
  ] }
};
let decorSlot = null;
let decorCat = 'all';
function decorFor(slot) {
  if (!state.decor || typeof state.decor !== 'object') state.decor = {};
  if (!state.decor[slot]) state.decor[slot] = { flower: null, snack: null, frame: null };
  const d = state.decor[slot];
  if (d.flower === undefined) d.flower = null; if (d.snack === undefined) d.snack = null; if (d.frame === undefined) d.frame = null;
  return d;
}
function applyDecorSlot(slot) {
  const pet = myPet(slot); const id = petIdForSlot(slot);
  const spec = (state.decor && state.decor[slot]) || null;
  const pairs = world.pairedById.get(id) || [world.plotsById[id]];
  for (const d of pairs) {
    if (!d || !d.setDecor) continue;
    if (!pet) { d.setDecor(null); continue; }
    try { d.setDecor(spec, { pet, mainImg: mainPhotoImgs.get(id) || null, extraImg: decorExtraImgs.get(slot) || null }); } catch (e) { /* ignore */ }
  }
}

function syncPlots() {
  for (let slot = 0; slot < 3; slot++) {
    const id = petIdForSlot(slot);
    const pet = myPet(slot);
    const pairs = world.pairedById.get(id) || [world.plotsById[id]];
    for (const d of pairs) {
      if (!d) continue;
      if (pet) {
        pet.id = id;
        d.applyPet(pet);
        const url = photoData.get(id);
        if (url) d.setPhotoDataUrl(url); else d.setPhotoPlaceholder();
      } else { d.pet = null; d.showEmpty(); }
    }
    applyDecorSlot(slot);
  }
  refreshPlotLabels();
  refreshRemind();
}
async function loadSavedPhotos() {
  for (const pet of state.myPets) {
    const id = petIdForSlot(pet.slot); pet.id = id;
    const url = await loadPhoto(id);
    if (url) {
      photoData.set(id, url);
      try { mainPhotoImgs.set(id, await loadImage(url)); } catch (e) { /* ignore */ }
      const pairs = world.pairedById.get(id) || [world.plotsById[id]];
      for (const d of pairs) { if (d && d.pet) d.setPhotoDataUrl(url); }
      applyDecorSlot(pet.slot);
      // 열려 있는 목록이 있으면 갱신
      if (currentSheet === 'petSheet' && petView.mode === 'list') renderPetSheet();
    }
  }
  for (let slot = 0; slot < 3; slot++) {
    const url = await loadPhoto('decor-' + slot);
    if (url) {
      decorExtraUrls.set(slot, url);
      try { decorExtraImgs.set(slot, await loadImage(url)); applyDecorSlot(slot); } catch (e) { /* ignore */ }
    }
  }
}

/* ══════════════ D-day 배너 ══════════════ */
function refreshRemind() {
  const el = $('#remindText'); if (!el) return;
  const ev = upcomingEvents(state.myPets);
  if (!ev.length) {
    el.textContent = state.myPets.length
      ? '🎂 생일·기일을 등록하면 D-day를 알려드려요'
      : '🌈 우리 아이 추모칸을 만들어 보세요 — 첫 추모칸 무료';
    return;
  }
  const e = ev[0];
  const ic = e.kind === 'birthday' ? '🎂' : '🌈';
  if (e.days === 0) { el.textContent = `오늘은 ${e.petName}의 ${e.label}이에요 ${ic}`; return; }
  let txt = `${ic} ${e.petName} ${e.label}까지 D-${e.days}`;
  const e2 = ev.find((x) => x !== e && !(x.petId === e.petId && x.kind === e.kind));
  if (e2) txt += ` · ${e2.kind === 'birthday' ? '🎂' : '🌈'} ${e2.petName} ${e2.label} D-${e2.days}`;
  el.textContent = txt;
}

/* ══════════════ 구역 이동 ══════════════ */
function renderZoneList() {
  const list = $('#zoneList');
  list.innerHTML = ZONES.map((z, i) => `
    <button type="button" class="zone-item" data-zone="${i}">
      <span class="zone-ico" aria-hidden="true">${z.icon}</span>
      <span class="zone-info"><span class="zone-name">${esc(z.name)}</span><span class="zone-desc">${esc(z.desc)}</span></span>
      <span class="zone-go" aria-hidden="true">›</span>
    </button>`).join('');
  list.querySelectorAll('[data-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const z = ZONES[Number(btn.getAttribute('data-zone'))];
      closeSheet('zoneSheet');
      gotoZone(z);
      chime('click');
    });
  });
}
function gotoZone(zone) {
  // 진행 중인 행동 정리
  autoWalk = null;
  if (sitState) standUp(true, true);
  if (guardian) guardian.setCarrying(null);
  const fade = $('#fade');
  fade.classList.add('is-on');
  setTimeout(() => {
    teleportTo(zone.x, zone.z, zone.yaw != null ? zone.yaw : facingYaw(zone), zone.camYaw != null ? zone.camYaw : 0, zone.camPitch != null ? zone.camPitch : 0.36, zone.camDist != null ? zone.camDist : 6.6, true);
    setZoneChip(zone.name, true);
    fade.classList.remove('is-on');
    vibrate(12);
    toast(`${zone.icon} ${zone.name}에 도착했어요`, 2000);
  }, 240);
}
let zoneChipName = '';
function setZoneChip(name, force = false) {
  if (!force && name === zoneChipName) return;
  zoneChipName = name;
  const el = $('#zoneChip'); if (el) el.textContent = name;
}

/* ══════════════ 앉아있기 (벤치 · 스툴 · 추모관 의자 · 추모칸 앞) ══════════════ */
function syncSitBtn() {
  const b = $('#btnSit'); if (!b) return;
  b.classList.toggle('is-on', !!sitState);
  const lb = $('#sitLabel'); if (lb) lb.textContent = sitState ? '일어서기' : '앉아있기';
  b.setAttribute('aria-pressed', sitState ? 'true' : 'false');
}
function findSitSpot() {
  let best = null, bestD = 99;
  for (const st of world.seats) {
    const d = Math.min(Math.hypot(player.x - st.x, player.z - st.z), Math.hypot(player.x - st.standX, player.z - st.standZ) + 0.35);
    if (d < 2.0 && d < bestD) { bestD = d; best = { ...st }; }
  }
  for (const p of world.interactables) {
    const f = p.frontSpot;
    const d = Math.hypot(player.x - f.x, player.z - f.z);
    if (d < 1.7 && d < bestD) {
      bestD = d;
      const yaw = p.standYaw;
      const indoor = !!p.isNiche;
      const standX = f.x + Math.sin(yaw) * 0.9, standZ = f.z + Math.cos(yaw) * 0.9;
      const name = p.pet ? p.pet.name : null;
      const floorY = indoor ? 0.045 : world.heightAt(f.x, f.z);
      best = {
        id: 'front-' + p.id, label: name ? name + ' 곁' : '추모칸 앞',
        x: f.x, z: f.z, yaw, seatH: floorY, sitMode: 'floor', sitForward: 0,
        standX: world.canStand(standX, standZ) ? standX : player.x,
        standZ: world.canStand(standX, standZ) ? standZ : player.z,
        msg: name ? `🪑 ${name} 곁에 앉아 조용히 추모해요` : '🪑 추모칸 앞에 앉아 마음을 담아요'
      };
    }
  }
  return best;
}
const easeSit = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
function sitAt(c) {
  const fx = player.x, fz = player.z, fyaw = player.yaw;
  sitState = { ...c, msg: c.msg || `🪑 ${c.label}에 앉아 잠시 쉬어가요` };
  guardian.setCarrying(null);
  // 좌판 높이·좌석 종류(의자형/좌식형)를 아바타에 전달
  guardian.setSit(true, { mode: c.sitMode || 'chair', seatH: c.seatH != null ? c.seatH : 0.5, forward: c.sitForward != null ? c.sitForward : 0.06 });
  // 자리로 이동·방향 전환을 짧게 미끄러지듯 보간 (서기↔앉기 부드러운 전환)
  sitTrans = { out: false, t: 0, dur: 0.42, x0: fx, z0: fz, y0: 0, yaw0: fyaw, x1: c.x, z1: c.z, y1: 0, yaw1: c.yaw };
  syncSitBtn();
  chime('click'); vibrate(10);
  toast(sitState.msg, 2400);
}
function standUp(silent = false, instant = false) {
  if (!sitState) return;
  const sx = world.canStand(sitState.standX, sitState.standZ) ? sitState.standX : player.x;
  const sz = world.canStand(sitState.standX, sitState.standZ) ? sitState.standZ : player.z;
  const fx = sitTrans ? player.x : sitState.x, fz = sitTrans ? player.z : sitState.z, fyaw = player.yaw;
  const y1 = world.heightAt(sx, sz);
  sitState = null;
  guardian.setSit(false, null);
  player.x = sx; player.z = sz;
  syncSitBtn();
  if (instant) {
    sitTrans = null;
    guardian.group.position.set(sx, y1, sz); guardian.group.rotation.y = player.yaw;
  } else {
    sitTrans = { out: true, t: 0, dur: 0.38, x0: fx, z0: fz, y0: 0, yaw0: fyaw, x1: sx, z1: sz, y1, yaw1: player.yaw };
  }
  if (!silent) { chime('click'); }
}
function toggleSit() {
  if (sitState) { standUp(false); return; }
  if (autoWalk || guardian.isBusy()) return;
  const c = findSitSpot();
  if (!c) { toast('가까운 벤치 · 스툴 · 추모칸 앞에서 앉아 쉴 수 있어요 🪑'); return; }
  sitAt(c);
}
function zoneNameAt(x, z) {
  const hall = world.hallAt(x, z);
  if (hall) {
    if (hall.id === 'hall1') {
      if (z < world.HALL.zMid - 0.1) return '🛋 추모관 휴게실';
      if (z > world.HALL.zS - 0.6 && Math.abs(x) < 1.6) return '🏛 추모관 입구';
      return '🏛 별빛 추모관 1관';
    }
    const shortName = { hall2: '2관 온실 보타닉관', hall3: '3관 스타라이트 화이트관', hall4: '4관 구름 갤러리관', hall5: '5관 별빛 도서관관' }[hall.id];
    return '🏛 ' + (shortName || hall.label);
  }
  if (Math.abs(x) <= 1.7 && Math.abs(z) <= 7.2) return '🌈 무지개다리';
  if (z < -22.5 && Math.abs(x) < 9) return '🏛 별빛 추모관 앞뜰';
  if (z > 6.7 && Math.abs(x) < 8.5) return '🌸 입구 정원';
  if (z < -8.5 && Math.abs(x) < 9.5) return '🌳 기억의 나무 광장';
  if (x > 8.5) return '🐾 내 아이 추모 정원';
  if (x < -8.5) return '💐 샘플 추모 정원';
  if ((x * x) / (11.5 * 11.5) + (z * z) / (8.5 * 8.5) < 1.3) return '🌙 별빛 연못';
  return '🌿 정원 산책길';
}

/* ══════════════ 내 추모칸 시트 ══════════════ */
let petView = { mode: 'list', slot: null, form: null };
let pendingPhotoFile = null;

function openPetSheet(mode = 'list', slot = null) {
  petView = { mode, slot, form: null };
  renderPetSheet();
  openSheet('petSheet');
}
function slotThumbHtml(slot) {
  const pet = myPet(slot); const id = petIdForSlot(slot);
  const url = photoData.get(id);
  if (pet) {
    const inner = url ? `<img src="${url}" alt="">` : `${SPECIES[pet.species]?.emoji || '🐾'}`;
    return `<button type="button" class="slot-thumb slot-thumb--zoom" data-lb-slot="${slot}" data-lb-kind="main" aria-label="${esc(pet.name)} 사진 크게 보기" title="눌러서 크게 보기">${inner}<span class="slot-zoom-ico" aria-hidden="true">🔍</span></button>`;
  }
  return `<span class="slot-thumb">＋</span>`;
}
function renderPetSheet() {
  const title = $('#petSheetTitle'), body = $('#petSheetBody');
  if (petView.mode === 'list') {
    title.textContent = '🐾 내 아이 추모칸';
    const items = [];
    for (let slot = 0; slot < 3; slot++) {
      const pet = myPet(slot);
      if (pet) {
        const sp = SPECIES[pet.species] || SPECIES.dog;
        const bits = [`${(SYMBOL_MAP[pet.symbol || 'paw'] || SYMBOL_MAP.paw).icon} ${sp.label}`];
        if (pet.birthday) bits.push('🎂 ' + fmtKo(pet.birthday));
        if (pet.crossed) bits.push('🌈 ' + fmtKo(pet.crossed));
        const quote = (pet.phrase || pet.letter || '').slice(0, 34);
        const pid = petPlaceId(pet);
        items.push(`
          <div class="slot-item slot-item--pet">
            ${slotThumbHtml(slot)}
            <div class="slot-info">
              <div class="slot-name">${esc(pet.name)}</div>
              <div class="slot-meta">${bits.join(' · ')}<br>${esc(quote)}${(pet.phrase || pet.letter || '').length > 34 ? '…' : ''}</div>
              <div class="slot-place">📍 ${placeIconOf(pid)} ${esc(placeNameOf(pid))} · ${esc(pet.name)}</div>
              <div class="slot-actions">
                <button type="button" class="slot-btn slot-btn--go" data-goto-slot="${slot}">📍 바로 찾아가기</button>
                <button type="button" class="slot-btn slot-btn--decor" data-decor-slot="${slot}">🎀 꾸미기</button>
                <button type="button" class="slot-btn" data-edit-slot="${slot}">✏️ 수정</button>
              </div>
            </div>
          </div>`);
      } else {
        items.push(`
          <div class="slot-item">
            <span class="slot-thumb">＋</span>
            <div class="slot-info">
              <div class="slot-name">비어 있는 추모칸</div>
              <div class="slot-meta">이름·사진·추모 편지를 등록해 우리 아이의 자리를 만들어 주세요</div>
            </div>
            <button type="button" class="slot-btn" data-edit-slot="${slot}">등록</button>
          </div>`);
      }
    }
    items.push(`
      <div class="slot-item slot-item--locked">
        <span class="slot-thumb">💎</span>
        <div class="slot-info">
          <div class="slot-name">프리미엄 전용 추모칸</div>
          <div class="slot-meta">무제한 앨범 · 황금 별빛 액자 · 기일 알림 (출시 예정)</div>
        </div>
        <button type="button" class="slot-btn" id="slotPremiumBtn">안내</button>
      </div>`);
    body.innerHTML = `
      <p class="sheet-lead">우리 아이의 이름과 사진, 추모 편지를 등록하면 정원의 추모칸 액자에 바로 담겨요. 기본 추모칸 3개는 무료로 평생 보관돼요.</p>
      <div class="slot-list">${items.join('')}</div>
      <p class="sheet-note">사진과 기록은 서버가 아닌 이 기기에만 소중히 저장돼요. (체험용 프로토타입)</p>`;
    body.querySelectorAll('[data-edit-slot]').forEach((b) => b.addEventListener('click', () => openPetForm(Number(b.getAttribute('data-edit-slot')))));
    body.querySelectorAll('[data-goto-slot]').forEach((b) => b.addEventListener('click', () => gotoPetPlace(Number(b.getAttribute('data-goto-slot')))));
    body.querySelectorAll('[data-decor-slot]').forEach((b) => b.addEventListener('click', () => openDecorSheet(Number(b.getAttribute('data-decor-slot')))));
    const pb = $('#slotPremiumBtn'); if (pb) pb.addEventListener('click', () => openPremiumSheet());
    return;
  }
  // 폼 모드
  const slot = petView.slot;
  const existing = myPet(slot);
  if (!petView.form) petView.form = {
    species: existing ? existing.species : 'dog',
    photoUrl: existing ? (photoData.get(petIdForSlot(slot)) || null) : null,
    photoChanged: false, photoRemoved: false
  };
  const f = petView.form;
  title.textContent = existing ? `🐾 ${existing.name} 추모칸 수정` : '🐾 우리 아이 추모칸 등록';
  body.innerHTML = `
    <form id="petForm" class="form-grid" novalidate autocomplete="off">
      <div class="form-row">
        <label class="form-label" for="pfName">이름 <span class="field-hint">머리 위 별명처럼 불려요</span></label>
        <input id="pfName" class="text-input" type="text" maxlength="12" placeholder="예) 하늘" value="${esc(existing ? existing.name : '')}" enterkeyhint="next">
      </div>
      <div class="form-row">
        <p class="form-label">종류</p>
        <div class="seg-row" id="pfSpecies" role="radiogroup" aria-label="반려동물 종류">
          ${SPECIES_ORDER.map((k) => `<button type="button" class="seg-opt ${f.species === k ? 'is-on' : ''}" data-species="${k}" role="radio" aria-checked="${f.species === k}">${SPECIES[k].emoji} ${SPECIES[k].label}</button>`).join('')}
        </div>
      </div>
      <div class="form-row date-row">
        <div class="date-field">
          <label class="form-label" for="pfBirthday">🎂 생일</label>
          <input id="pfBirthday" class="text-input" type="date" value="${esc(existing && existing.birthday ? existing.birthday : '')}">
        </div>
        <div class="date-field">
          <label class="form-label" for="pfCrossed">🌈 무지개다리 건넌 날</label>
          <input id="pfCrossed" class="text-input" type="date" value="${esc(existing && existing.crossed ? existing.crossed : '')}">
        </div>
      </div>
      <div class="form-row">
        <p class="form-label">📷 사진 <span class="field-hint">폰 갤러리에서 고르면 3D 액자에 담겨요</span></p>
        <div class="photo-row">
          <div class="photo-prev" id="pfPhotoPrev">${f.photoUrl ? `<img src="${f.photoUrl}" alt="우리 아이 사진">` : '🐾'}</div>
          <div class="photo-btns">
            <button type="button" class="mini-btn" id="pfPhotoBtn">${f.photoUrl ? '사진 바꾸기' : '사진 올리기'}</button>
            <button type="button" class="mini-btn mini-btn--ghost" id="pfPhotoRemove" ${f.photoUrl ? '' : 'hidden'}>사진 지우기</button>
          </div>
          <input type="file" id="pfPhotoInput" class="photo-file" accept="image/*" aria-label="사진 파일 선택">
        </div>
      </div>
      <div class="form-row">
        <p class="form-label">위패 심볼 <span class="field-hint">이름 위에 새겨요 (선택)</span></p>
        <div class="seg-row" id="pfSymbol" role="radiogroup" aria-label="위패 심볼">
          ${SYMBOLS.map((sy) => `<button type="button" class="seg-opt ${((existing && existing.symbol) || 'paw') === sy.id ? 'is-on' : ''}" data-symbol="${sy.id}" role="radio" aria-checked="${((existing && existing.symbol) || 'paw') === sy.id}">${sy.icon} ${esc(sy.label.split(' ')[0])}</button>`).join('')}
        </div>
      </div>
      <div class="form-row">
        <label class="form-label" for="pfPhrase">짧은 한마디 <span class="field-hint">위패에 새길 문구</span></label>
        <input id="pfPhrase" class="text-input" type="text" maxlength="24" placeholder="예) 영원히 내 곁에 남아줄래" value="${esc((existing && existing.phrase) || '')}">
      </div>
      <div class="form-row">
        <label class="form-label" for="pfLetter">💌 추모 편지 <span class="field-hint">하고 싶은 말을 남겨 주세요</span></label>
        <textarea id="pfLetter" class="text-area" rows="4" maxlength="400" placeholder="예) 매일 현관에서 반겨주던 우리 하늘. 별빛 정원에서 마음껏 뛰어놀렴.">${esc(existing ? existing.letter || '' : '')}</textarea>
      </div>
      <p class="form-error" id="pfError" role="alert"></p>
      <div class="form-actions">
        <button type="button" class="mini-btn" id="pfBack">목록으로</button>
        <button type="submit" class="primary-btn"><span aria-hidden="true">💾</span> ${existing ? '수정 저장' : '추모칸 만들기'}</button>
      </div>
      ${existing ? '<button type="button" class="mini-btn mini-btn--ghost" id="pfDelete" style="width:100%;margin-top:8px;height:40px">추모칸 비우기</button>' : ''}
    </form>`;
  // 이벤트
  body.querySelectorAll('#pfSpecies [data-species]').forEach((b) => b.addEventListener('click', () => {
    f.species = b.getAttribute('data-species');
    body.querySelectorAll('#pfSpecies [data-species]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }));
  if (!f.symbol) f.symbol = (existing && existing.symbol) || 'paw';
  body.querySelectorAll('#pfSymbol [data-symbol]').forEach((b) => b.addEventListener('click', () => {
    f.symbol = b.getAttribute('data-symbol');
    body.querySelectorAll('#pfSymbol [data-symbol]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }));
  const fileInput = $('#pfPhotoInput');
  $('#pfPhotoBtn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    try {
      $('#pfError').textContent = '사진을 다듬는 중…';
      const url = await compressPhoto(file);
      f.photoUrl = url; f.photoChanged = true; f.photoRemoved = false;
      $('#pfPhotoPrev').innerHTML = `<img src="${url}" alt="우리 아이 사진">`;
      $('#pfPhotoBtn').textContent = '사진 바꾸기';
      $('#pfPhotoRemove').hidden = false;
      $('#pfError').textContent = '';
    } catch (e) {
      $('#pfError').textContent = '사진을 불러오지 못했어요. 다른 사진으로 다시 시도해 주세요.';
    }
  });
  $('#pfPhotoRemove').addEventListener('click', () => {
    f.photoUrl = null; f.photoChanged = true; f.photoRemoved = true;
    $('#pfPhotoPrev').innerHTML = '🐾';
    $('#pfPhotoBtn').textContent = '사진 올리기';
    $('#pfPhotoRemove').hidden = true;
  });
  $('#pfBack').addEventListener('click', () => { petView = { mode: 'list', slot: null, form: null }; renderPetSheet(); });
  const delBtn = $('#pfDelete');
  if (delBtn) delBtn.addEventListener('click', async () => {
    const pet = myPet(slot); if (!pet) return;
    if (!window.confirm(`'${pet.name}'의 추모칸을 비울까요?\n등록한 사진과 편지가 이 기기에서 지워져요.`)) return;
    state.myPets = state.myPets.filter((p) => Number(p.slot) !== Number(slot));
    saveState(state);
    const id = petIdForSlot(slot);
    photoData.delete(id); await deletePhoto(id);
    syncPlots();
    petView = { mode: 'list', slot: null, form: null }; renderPetSheet();
    toast(`${pet.name}의 추모칸을 조용히 비웠어요. 언제든 다시 만들어 줄게요.`);
  });
  $('#petForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = $('#pfName').value.trim();
    if (!name) { $('#pfError').textContent = '우리 아이의 이름을 적어 주세요.'; $('#pfName').focus(); return; }
    const birthday = $('#pfBirthday').value || '';
    const crossed = $('#pfCrossed').value || '';
    const letter = $('#pfLetter').value.trim().slice(0, 400);
    const phrase = $('#pfPhrase').value.trim().slice(0, 24);
    const id = petIdForSlot(slot);
    // 추모칸 위치(관) 기억 — 니치에서 등록/수정했으면 그 관, 아니면 기존 위치/현재 위치/1관
    const hintPlace = petView.placeHint && PLACES[petView.placeHint] ? petView.placeHint : null;
    const placeId = hintPlace || (existing && PLACES[existing.placeId] ? existing.placeId : null) || placeIdAtPlayer() || 'hall1';
    const pet = { id, slot, name: name.slice(0, 12), species: f.species, birthday, crossed, letter, symbol: f.symbol || 'paw', phrase, placeId, updatedAt: Date.now() };
    const others = state.myPets.filter((p) => Number(p.slot) !== Number(slot));
    state.myPets = [...others, pet].sort((a, b) => a.slot - b.slot);
    saveState(state);
    // 사진 상태 즉시 반영 (저장은 뒤이어 비동기로)
    let needSavePhoto = false, needDeletePhoto = false;
    if (f.photoChanged) {
      if (f.photoRemoved || !f.photoUrl) { photoData.delete(id); mainPhotoImgs.delete(id); needDeletePhoto = true; }
      else {
        photoData.set(id, f.photoUrl); needSavePhoto = true;
        try { mainPhotoImgs.set(id, await loadImage(f.photoUrl)); } catch (e) { /* ignore */ }
      }
    }
    syncPlots();
    applyDecorSlot(slot);
    if (needSavePhoto) await savePhoto(id, f.photoUrl);
    if (needDeletePhoto) await deletePhoto(id);
    const plot = world.plotsById['mine-' + slot];
    const placeNm = placeNameOf(placeId);
    petView = { mode: 'list', slot: null, form: null };
    renderPetSheet(); 
    closeSheet('petSheet');
    chime('save'); vibrate(14);
    toast(existing ? `🌈 ${pet.name}의 추모칸을 저장했어요 · ${placeNm}` : `🌈 ${pet.name} — ${placeNm} 추모칸에 등록됐어요!`, 3600);
    world.burst('star', new THREE.Vector3(plot.pedestalTop.x, 1.2, plot.pedestalTop.z));
  });
  setTimeout(() => { const n = $('#pfName'); if (n && !existing) n.focus({ preventScroll: true }); }, 120);
}
async function openPetForm(slot, placeHint = null) {
  const existing = myPet(slot);
  const id = petIdForSlot(slot);
  if (existing && !photoData.has(id)) {
    const url = await loadPhoto(id);
    if (url) {
      photoData.set(id, url);
      try { mainPhotoImgs.set(id, await loadImage(url)); } catch (e) { /* ignore */ }
    }
  }
  petView = { mode: 'form', slot, form: null, placeHint };
  renderPetSheet();
  openSheet('petSheet');
}

/* ══════════════ 바로 찾아가기 (기억한 관·자리로 순간 이동) ══════════════ */
function findPetPlaceHandle(slot, placeId) {
  const id = petIdForSlot(slot);
  const pid = PLACES[placeId] ? placeId : 'hall1';
  if (pid === 'mygarden') return world.plotsById[id] || null;
  return world.niches.find((n) => n.id === id && n.hallId === pid) || null;
}
function gotoPetPlace(slot) {
  const pet = myPet(slot); if (!pet) return;
  const pid = petPlaceId(pet);
  const target = findPetPlaceHandle(slot, pid) || (world.pairedById.get(petIdForSlot(slot)) || []).find(Boolean);
  if (!target) { toast('추모칸을 찾지 못했어요'); return; }
  if (currentSheet) closeSheet(currentSheet);
  autoWalk = null;
  if (sitState) standUp(true, true);
  if (guardian) guardian.setCarrying(null);
  const fx = target.frontSpot.x, fz = target.frontSpot.z;
  const hall = world.hallAt(fx, fz);
  const standYaw = target.standYaw != null ? target.standYaw : Math.PI;
  // 아바타가 사진을 가리지 않도록 추모칸 옆으로 살짝 비켜 서서 정면을 바라본다
  const tx = Math.cos(standYaw), tz = -Math.sin(standYaw);
  let px = fx + tx * 1.0, pz = fz + tz * 1.0;
  if (!world.canStand(px, pz)) { px = fx - tx * 1.0; pz = fz - tz * 1.0; }
  if (!world.canStand(px, pz)) { px = fx; pz = fz; }
  const camYaw = standYaw + Math.PI;
  const camPitch = hall ? 0.1 : 0.24;
  const camDist = hall ? (hall.id === 'hall1' ? 3.0 : 3.4) : 5.2;
  const fade = $('#fade');
  fade.classList.add('is-on');
  setTimeout(() => {
    teleportTo(px, pz, standYaw, camYaw, camPitch, camDist, true, { resetZoom: true });
    setZoneChip(zoneNameAt(px, pz), true);
    fade.classList.remove('is-on');
    vibrate(12);
    toast(`📍 ${pet.name}의 추모칸으로 왔어요 · ${placeNameOf(pid)}`, 2600);
    chime('click');
  }, 240);
}

/* ══════════════ 추모칸 꾸미기 (꽃 · 간식 · 사진액자 · 용품) ══════════════ */
function renderDecorSheet(resetScroll = false) {
  const slot = decorSlot; const pet = myPet(slot); const body = $('#decorBody');
  if (!body || !pet) return;
  const d = decorFor(slot);
  const pid = petPlaceId(pet);
  const extraUrl = decorExtraUrls.get(slot) || null;
  const mainUrl = photoData.get(petIdForSlot(slot)) || null;
  const tabs = $('#decorTabs');
  if (tabs) {
    tabs.innerHTML = offerTabsHTML(decorCat, 'data-decor-tab');
    tabs.querySelectorAll('[data-decor-tab]').forEach((b) => b.addEventListener('click', () => {
      decorCat = b.getAttribute('data-decor-tab');
      renderDecorSheet(true); chime('click'); vibrate(6);
    }));
  }
  const showFree = (cat) => decorCat === 'all' || (decorCat === 'flower' && cat === 'flower') || (decorCat === 'snack' && cat === 'snack') || (decorCat === 'decor' && cat === 'frame');
  const priced = decorCat === 'all' ? OFFERS : OFFERS.filter((o) => o.cat === decorCat);
  const sec = (cat) => {
    const def = DECOR_DEFS[cat];
    const cur = d[cat] || null;
    return `
      <section class="decor-sec">
        <div class="decor-head"><b>${def.label}</b><span>무료 기본 꾸미기 · ${esc(def.hint)}</span></div>
        <div class="decor-opts">
          ${def.options.map((o) => `<button type="button" class="decor-opt ${cur === o.id ? 'is-on' : ''}" data-decor-cat="${cat}" data-decor-id="${o.id}" aria-pressed="${cur === o.id}"><span class="decor-emoji" aria-hidden="true">${o.emoji}</span><span class="decor-name">${esc(o.label)}</span></button>`).join('')}
          <button type="button" class="decor-opt decor-opt--none ${cur ? '' : 'is-on'}" data-decor-cat="${cat}" data-decor-id="" aria-pressed="${!cur}"><span class="decor-emoji" aria-hidden="true">🚫</span><span class="decor-name">놓지 않기</span></button>
        </div>
        ${cat === 'frame' ? `
        <div class="decor-photo-row">
          <button type="button" class="decor-photo-prev decor-photo-prev--zoom" data-lb-slot="${slot}" data-lb-kind="${extraUrl ? 'memory' : 'main'}" aria-label="액자 사진 크게 보기" title="눌러서 크게 보기">${extraUrl ? `<img src="${extraUrl}" alt="추억 사진">` : (mainUrl ? `<img src="${mainUrl}" alt="메인 사진">` : '🐾')}<span class="decor-zoom-ico" aria-hidden="true">🔍</span></button>
          <div class="decor-photo-info">
            <b>${extraUrl ? '추억 사진 사용 중' : (mainUrl ? '메인 사진 사용 중' : '기본 추억 그림 사용 중')}</b>
            <span>사진액자에는 추억 사진 → 메인 사진 → 기본 그림 순으로 담겨요. 사진를 누르면 크게 볼 수 있어요.</span>
            <div class="decor-photo-btns">
              <button type="button" class="mini-btn" id="decorPhotoBtn">${extraUrl ? '추억 사진 바꾸기' : '추억 사진 넣기'}</button>
              ${extraUrl ? '<button type="button" class="mini-btn mini-btn--ghost" id="decorPhotoDel">지우기</button>' : ''}
            </div>
          </div>
          <input type="file" id="decorPhotoInput" class="photo-file" accept="image/*" aria-label="추억 사진 파일 선택">
        </div>` : ''}
      </section>`;
  };
  const curCount = ['flower', 'snack', 'frame'].filter((k) => d[k]).length;
  const placed = Array.isArray(state.offerings[petIdForSlot(slot)]) ? Math.min(3, state.offerings[petIdForSlot(slot)].length) : 0;
  body.innerHTML = `
    <p class="sheet-lead">🎀 <b>${esc(pet.name)}</b>의 추모칸 선반을 꾸며 보세요. 고른 소품·용품은 1~5관 추모칸과 정원 추모칸에 함께 놓이고, 이 기기에 자동 저장돼요.</p>
    <p class="decor-place">📍 ${placeIconOf(pid)} ${esc(placeNameOf(pid))} · 꾸미기 ${curCount}/3 · 용품 ${placed}/3</p>
    ${showFree('flower') ? sec('flower') : ''}${showFree('snack') ? sec('snack') : ''}${showFree('frame') ? sec('frame') : ''}
    <section class="decor-sec decor-sec--shop">
      <div class="decor-head"><b>🎁 ${offerCatLabel(decorCat)} 용품</b><span>1,000원 ~ 3,000원 · 체험</span></div>
      <div class="offer-grid">${priced.map(offerCardHTML).join('')}</div>
      <p class="sheet-note offer-note">※ 현재 체험 모드(실제 결제 없이 바로 놓아볼 수 있어요) — 고르면 ${esc(pet.name)}의 추모칸 선반에 바로 올라가요. 선반에는 최근 3개까지 놓여요.</p>
    </section>
    <div class="decor-foot">
      <button type="button" class="mini-btn" id="decorGotoBtn">📍 바로 찾아가기</button>
      <button type="button" class="primary-btn primary-btn--sm" data-close="decorSheet">다 됐어요</button>
    </div>
    <p class="sheet-note">바꾼 내용은 바로 저장돼요. 골라 둔 소품을 다시 누르면 그 소품을 치울 수 있어요.</p>`;
  if (resetScroll) body.scrollTop = 0;
  body.querySelectorAll('[data-decor-cat]').forEach((b) => b.addEventListener('click', () => {
    const cat = b.getAttribute('data-decor-cat'), oid = b.getAttribute('data-decor-id') || null;
    const cur = d[cat];
    d[cat] = (cur === oid) ? null : oid;
    saveState(state); applyDecorSlot(slot); renderDecorSheet(); chime('click'); vibrate(6);
  }));
  body.querySelectorAll('[data-offer]').forEach((b) => b.addEventListener('click', () => {
    const kind = b.getAttribute('data-offer');
    closeSheet('decorSheet');
    startOfferingForPet(slot, kind);
  }));
  const fileInput = $('#decorPhotoInput'); const pbtn = $('#decorPhotoBtn');
  if (pbtn && fileInput) pbtn.addEventListener('click', () => fileInput.click());
  if (fileInput) fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0]; if (!file) return;
    try {
      const url = await compressPhoto(file, 560, 650);
      decorExtraUrls.set(slot, url);
      try { decorExtraImgs.set(slot, await loadImage(url)); } catch (e) { /* ignore */ }
      await savePhoto('decor-' + slot, url);
      applyDecorSlot(slot); renderDecorSheet(); chime('save'); vibrate(10);
      toast('🖼 추억 사진을 사진액자에 담았어요', 2200);
    } catch (e) { toast('사진을 불러오지 못했어요. 다른 사진으로 다시 시도해 주세요.'); }
  });
  const del = $('#decorPhotoDel');
  if (del) del.addEventListener('click', async () => {
    decorExtraUrls.delete(slot); decorExtraImgs.delete(slot);
    await deletePhoto('decor-' + slot);
    applyDecorSlot(slot); renderDecorSheet();
    toast('추억 사진을 지웠어요 — 메인 사진 또는 기본 그림이 담겨요', 2200);
  });
  const gb = $('#decorGotoBtn');
  if (gb) gb.addEventListener('click', () => gotoPetPlace(slot));
}
function openDecorSheet(slot) {
  const pet = myPet(slot);
  if (!pet) { toast('먼저 우리 아이 추모칸을 등록해 주세요 🐾'); return; }
  decorSlot = Number(slot);
  decorCat = 'all';
  decorFor(decorSlot);
  renderDecorSheet(true);
  openSheet('decorSheet');
  chime('click');
}

/* ══════════════ 공양 · 꽃 · 간식 · 꾸미기 용품 (v1.2.4) ══════════════ */
let offerPlot = null;
let offerCat = 'all';
function offerCatLabel(id) { const c = OFFER_CAT_MAP[id] || OFFER_CAT_MAP.all; return `${c.icon} ${c.label}`; }
function offerCount(id) { return id === 'all' ? OFFERS.length : OFFERS.filter((o) => o.cat === id).length; }
function offerTabsHTML(active, attr) {
  return OFFER_CATS.map((c) => `<button type="button" class="sheet-tab ${c.id === active ? 'is-on' : ''}" role="tab" aria-selected="${c.id === active ? 'true' : 'false'}" ${attr}="${c.id}">${c.icon} ${esc(c.label)} <span class="tab-count">${offerCount(c.id)}</span></button>`).join('');
}
function offerCardHTML(o) {
  const c = OFFER_CAT_MAP[o.cat] || OFFER_CAT_MAP.decor;
  return `
        <button type="button" class="offer-opt offer-opt--${o.cat}" data-offer="${o.id}" data-cat="${o.cat}">
          <span class="offer-top"><span class="offer-ico" aria-hidden="true">${o.icon}</span><span class="offer-tag offer-tag--${o.cat}">${c.icon} ${esc(c.label)}</span></span>
          <span class="offer-name">${esc(o.name)}</span>
          <span class="offer-desc">${esc(o.desc)}</span>
          <span class="offer-price">${o.price.toLocaleString('ko-KR')}원<small>체험</small></span>
        </button>`;
}
function openOfferSheet(plot) {
  offerPlot = plot;
  offerCat = 'all';
  renderOfferSheet();
  openSheet('offerSheet');
}
function renderOfferSheet() {
  const plot = offerPlot; if (!plot) return;
  const pet = plot.pet || { name: '우리 아이', species: 'dog' };
  const sp = SPECIES[pet.species] || SPECIES.dog;
  const bits = [sp.label];
  if (pet.birthday) bits.push('🎂 ' + fmtKo(pet.birthday));
  if (pet.crossed) bits.push('🌈 ' + fmtKo(pet.crossed));
  const age = ageText(pet); if (age) bits.push(age);
  $('#offerTitle').textContent = `💐 ${pet.name}에게 마음 전하기`;
  const tabs = $('#offerTabs');
  if (tabs) {
    tabs.innerHTML = offerTabsHTML(offerCat, 'data-offer-tab');
    tabs.querySelectorAll('[data-offer-tab]').forEach((b) => b.addEventListener('click', () => {
      offerCat = b.getAttribute('data-offer-tab');
      renderOfferSheet(); chime('click'); vibrate(6);
    }));
  }
  const letter = (pet.letter || '').trim();
  const thumb = plot.pet ? (photoData.get(plot.id) || (plot._photoImg && plot._photoImg.src) || defaultNicheArtUrl(pet)) : '';
  const list = offerCat === 'all' ? OFFERS : OFFERS.filter((o) => o.cat === offerCat);
  const placed = Array.isArray(state.offerings[plot.id]) ? Math.min(3, state.offerings[plot.id].length) : 0;
  const body = $('#offerBody');
  body.innerHTML = `
    <div class="offer-pet">
      ${thumb ? `<button type="button" class="offer-photo" id="offerPhotoBtn" aria-label="${esc(pet.name)} 사진 크게 보기" title="눌러서 크게 보기"><img src="${thumb}" alt=""><span class="offer-photo-zoom" aria-hidden="true">🔍</span></button>` : `<span class="offer-pet-ico" aria-hidden="true">${sp.emoji}</span>`}
      <div><div class="offer-pet-name">${esc(pet.name)}</div><div class="offer-pet-meta">${bits.join(' · ')}</div></div>
    </div>
    ${letter ? `<div class="offer-letter"><b>💌 ${esc(pet.name)}에게 남긴 추모 편지</b>${esc(letter)}</div>` : ''}
    <div class="offer-head-row"><p class="form-label">${offerCat === 'all' ? '어떤 꽃 · 간식 · 꾸미기 용품을 올릴까요?' : `${offerCatLabel(offerCat)} 용품을 골라 보세요`}</p><span class="offer-placed">선반에 ${placed}/3</span></div>
    <div class="offer-grid">
      ${list.map(offerCardHTML).join('')}
    </div>
    ${plot.kind === 'mine' ? `<div class="offer-actions"><button type="button" class="mini-btn" id="offerEditBtn">✏️ 사진 · 추모 편지 수정하기</button>${plot.pet ? '<button type="button" class="mini-btn" id="offerDecorBtn">🎀 추모칸 꾸미기</button>' : ''}</div>` : ''}
    <p class="sheet-note offer-note">※ 현재 체험 모드(실제 결제 없이 바로 놓아볼 수 있어요) — 고르면 아이 곁으로 걸어가 추모칸 선반에 올려요. 선반에는 최근 3개까지 놓여요.</p>`;
  body.scrollTop = 0;
  const opb = $('#offerPhotoBtn');
  if (opb) opb.addEventListener('click', () => { openLightboxForPlot(plot, 'main'); });
  body.querySelectorAll('[data-offer]').forEach((b) => b.addEventListener('click', () => {
    const kind = b.getAttribute('data-offer');
    closeSheet('offerSheet');
    startOffering(plot, kind);
  }));
  const eb = $('#offerEditBtn');
  if (eb) eb.addEventListener('click', () => { closeSheet('offerSheet'); openPetForm(plot.slot, plot.isNiche ? plot.hallId : 'mygarden'); });
  const db = $('#offerDecorBtn');
  if (db) db.addEventListener('click', () => { closeSheet('offerSheet'); openDecorSheet(Number(plot.slot)); });
}
/* 내 추모칸(실외 정원 + 1~5관 미러링) 중 플레이어와 가장 가까운 추모칸 */
function plotForPetNearest(slot) {
  const id = petIdForSlot(slot);
  const pairs = (world.pairedById.get(id) || [world.plotsById[id]]).filter(Boolean);
  if (!pairs.length) return null;
  let best = pairs[0], bd = Infinity;
  for (const p of pairs) {
    const d = p.frontSpot ? Math.hypot(player.x - p.frontSpot.x, player.z - p.frontSpot.z) : 99;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
function startOfferingForPet(slot, kind) {
  const plot = plotForPetNearest(slot);
  if (!plot) { toast('추모칸을 찾지 못했어요. 잠시 후 다시 시도해 주세요 🐾', 2200); return; }
  startOffering(plot, kind);
}
function startOffering(plot, kind) {
  if (autoWalk || guardian.isBusy() || !plot) { toast('잠시 후 다시 선택해 주세요 🐾', 1800); return; }
  const pet = plot.pet || { name: '우리 아이' };
  const dest = plot.frontSpot;
  const arrive = () => {
    player.yaw = plot.standYaw;
    guardian.group.rotation.y = plot.standYaw;
    try { guardian.setCarrying(createProp(kind, { glowTex: world.glowTex, low: !!plot.isNiche })); } catch (e) { /* ignore */ }
    guardian.play('offer', 1.8, {
      cb: () => {
        guardian.setCarrying(null);
        // 같은 아이의 실외 추모칸 · 실내 추모칸에 함께 진열
        const targets = world.pairedById.get(plot.id) || [plot];
        for (const t of targets) { if (t) t.addOffering(kind); }
        const top = plot.burstPos ? plot.burstPos.clone() : new THREE.Vector3(plot.pedestalTop.x, 1.0, plot.pedestalTop.z);
        const off = OFFER_MAP[kind] || OFFER_MAP[normalizeOfferKind(kind)];
        world.burst(off ? off.particle : 'star', top);
        chime('offer'); vibrate([12, 40, 16]);
        const line = pick(OFFER_LINES[normalizeOfferKind(kind)] || OFFER_LINES.daisy).replace('{name}', pet.name);
        toast(line, 3400);
        const prev = Array.isArray(state.offerings[plot.id]) ? state.offerings[plot.id] : [];
        state.offerings[plot.id] = [...prev.slice(-2), { kind, ts: Date.now() }];
        saveState(state);
      }
    });
  };
  const dist = Math.hypot(player.x - dest.x, player.z - dest.z);
  if (dist < 0.4) { arrive(); return; }
  startAutoWalk(dest.x, dest.z, arrive, 4.4);
}

/* ══════════════ 자동 걷기 ══════════════ */
function startAutoWalk(tx, tz, onArrive, speed = 4.2) {
  autoWalk = { tx, tz, onArrive, speed, blocked: 0, lastD: Math.hypot(tx - player.x, tz - player.z) };
}
function updateAutoWalk(dt) {
  if (!autoWalk) return;
  const dx = autoWalk.tx - player.x, dz = autoWalk.tz - player.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.14) {
    const cb = autoWalk.onArrive; autoWalk = null;
    if (cb) cb();
    return;
  }
  const step = Math.min(d, autoWalk.speed * dt);
  const nx = player.x + (dx / d) * step, nz = player.z + (dz / d) * step;
  const moved = tryMove(nx - player.x, nz - player.z);
  if (!moved) {
    autoWalk.blocked += dt;
    if (autoWalk.blocked > 0.75) { // 막히면 조심히 목적지로
      player.x = autoWalk.tx; player.z = autoWalk.tz;
    }
  } else autoWalk.blocked = 0;
  const targetYaw = Math.atan2(dx, dz);
  player.yaw = lerpAngle(player.yaw, targetYaw, Math.min(1, dt * 10));
  guardian.group.rotation.y = player.yaw;
  guardian.group.position.set(player.x, world.heightAt(player.x, player.z), player.z);
  guardian.update(dt, clockTime, autoWalk.speed);
}
function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/* ══════════════ 기억의 나무 (소원등 · 위로 한마디) ══════════════ */
let wishColor = WISH_COLORS[0].key;
function openWishSheet(tab = 'wish') {
  renderWishColors();
  renderComfortList();
  switchWishTab(tab);
  openSheet('wishSheet');
}
function switchWishTab(tab) {
  const isWish = tab === 'wish';
  $('#wishPane').hidden = !isWish;
  $('#comfortPane').hidden = isWish;
  $('#tabWish').classList.toggle('is-on', isWish);
  $('#tabComfort').classList.toggle('is-on', !isWish);
  $('#tabWish').setAttribute('aria-selected', isWish ? 'true' : 'false');
  $('#tabComfort').setAttribute('aria-selected', !isWish ? 'true' : 'false');
}
function renderWishColors() {
  const wrap = $('#wishColors');
  wrap.innerHTML = WISH_COLORS.map((c) => `<button type="button" class="color-opt ${c.key === wishColor ? 'is-on' : ''}" data-wcolor="${c.key}" style="background:${c.hex}" aria-label="${esc(c.label)}" role="radio" aria-checked="${c.key === wishColor}"></button>`).join('');
  wrap.querySelectorAll('[data-wcolor]').forEach((b) => b.addEventListener('click', () => {
    wishColor = b.getAttribute('data-wcolor');
    wrap.querySelectorAll('[data-wcolor]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }));
}
function startWishHang(wish) {
  if (autoWalk || guardian.isBusy()) return;
  const spot = { x: 1.0, z: -17.15 };
  const arrive = () => {
    const yaw = Math.atan2(world.TREE.x - player.x, world.TREE.z - player.z);
    player.yaw = yaw; guardian.group.rotation.y = yaw;
    guardian.play('reachUp', 1.65, {
      cb: () => {
        const g = world.addWishLantern(wish);
        world.scene.updateMatrixWorld(true);
        const wp = new THREE.Vector3(); g.getWorldPosition(wp); wp.y -= 0.55;
        world.burst('star', wp);
        chime('wish'); vibrate([10, 30, 14]);
        toast('🌟 소원등이 기억의 나무에 달렸어요', 2600);
        setNpcLine('소중한 소원이 별빛으로 남았어요. 기억의 나무가 더 환해졌어요 🌟');
        world.npcCelebrate('wish');
      }
    });
  };
  if (Math.hypot(player.x - spot.x, player.z - spot.z) < 0.4) arrive();
  else startAutoWalk(spot.x, spot.z, arrive, 4.4);
}
function timeAgo(ts) {
  const diff = Math.max(0, Date.now() - ts) / 1000;
  if (diff < 60) return '방금 전';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return `${Math.floor(diff / 86400)}일 전`;
}
function combinedNotes() {
  const mine = state.notes.map((n) => ({ nick: n.nick, ago: timeAgo(n.ts), text: n.text }));
  return [...mine, ...GUARDIAN_NOTES];
}
function refreshBoards() { world.refreshBoards(combinedNotes()); }
function renderComfortList() {
  const list = $('#comfortList'); if (!list) return;
  const items = [];
  for (const r of npcReplies) {
    items.push(`<div class="comfort-item comfort-item--reply"><div class="comfort-head">🌟 별빛 지기 루미 <span>방금 전</span></div><div class="comfort-text">${esc(r.text)}</div></div>`);
  }
  for (const n of state.notes) {
    items.push(`<div class="comfort-item comfort-item--mine"><div class="comfort-head">🐾 ${esc(n.nick)} <span>${timeAgo(n.ts)}</span></div><div class="comfort-text">${esc(n.text)}</div></div>`);
  }
  for (const n of GUARDIAN_NOTES) {
    items.push(`<div class="comfort-item"><div class="comfort-head">${esc(n.nick)} <span>${esc(n.ago)}</span></div><div class="comfort-text">${esc(n.text)}</div></div>`);
  }
  list.innerHTML = items.join('');
}
function npcReplyFor(text) {
  for (const k of NPC_KEYWORD_REPLIES) if (k.keys.some((w) => text.includes(w))) return k.reply;
  return pick(NPC_REPLIES);
}
function postComfort() {
  const input = $('#comfortText');
  const text = input.value.trim();
  if (!text) { toast('따뜻한 한마디를 적어 주세요 💌'); input.focus(); return; }
  const nick = (state.profile && state.profile.nick) || '집사';
  state.notes.unshift({ nick, text: text.slice(0, 60), ts: Date.now() });
  if (state.notes.length > 20) state.notes.length = 20;
  saveState(state);
  input.value = '';
  refreshBoards();
  renderComfortList();
  chime('click');
  const reply = npcReplyFor(text);
  setTimeout(() => {
    npcReplies.unshift({ nick: '별빛 지기 루미', text: reply, ts: Date.now() });
    if (npcReplies.length > 4) npcReplies.length = 4;
    renderComfortList();
    const list = $('#comfortList'); if (list) list.scrollTop = 0;
    setNpcLine(reply, 8000);
    chime('reply');
    world.npcCelebrate('comfort');
  }, 750);
}

/* ══════════════ 프리미엄 추모관 ══════════════ */
function openPremiumSheet() { renderPremiumSheet(); openSheet('premiumSheet'); }
function renderPremiumSheet() {
  const body = $('#premiumBody'); if (!body) return;
  body.innerHTML = `
    ${PREMIUM_PLANS.map((p) => `
      <div class="plan ${p.id === 'premium' ? 'plan--premium' : ''}">
        <div class="plan-head">
          <span class="plan-name">${p.icon} ${esc(p.name)}</span>
          <span class="plan-tag">${esc(p.tag)}</span>
          <span class="plan-price">${esc(p.price)}</span>
        </div>
        <ul>${p.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      </div>`).join('')}
    <button type="button" class="primary-btn" id="premiumCta">${state.interest ? '✅ 출시 알림 신청 완료 (이 기기에 저장)' : '💎 프리미엄 추모관 출시 알림 받기'}</button>
    <p class="sheet-note">프로토타입 안내 — 실제 결제는 이루어지지 않아요. 프리미엄 추모관의 가격과 구성은 출시 시점에 달라질 수 있습니다.</p>
    <p class="maker-foot"><span class="maker-line" aria-hidden="true"></span><span><span class="maker-by">제작</span> ${APP_MAKER} · v${APP_VERSION}</span><span class="maker-line" aria-hidden="true"></span></p>`;
  $('#premiumCta').addEventListener('click', () => {
    state.interest = true; saveState(state);
    renderPremiumSheet();
    chime('save');
    toast('출시되면 이 기기에서 가장 먼저 알려드릴게요 💎', 2800);
  });
}

/* ══════════════ 상호작용 프롬프트 ══════════════ */
function updateInteraction() {
  const promptEl = $('#prompt');
  let target = null, bestD = 99;
  if (started && !anySheetOpen() && !autoWalk && !guardian.isBusy() && !sitState) {
    for (const p of world.interactables) {
      const d = Math.hypot(player.x - p.frontSpot.x, player.z - p.frontSpot.z);
      const rad = p.isNiche ? 1.9 : 2.15;
      if (d < rad && d < bestD) { bestD = d; target = { type: 'plot', plot: p }; }
    }
    // 실내에서는 기억의 나무 프롬프트가 뜨지 않게
    if (!world.isInsideHall(player.x, player.z)) {
      const dTree = Math.hypot(player.x - 1.0, player.z - -17.15);
      if (dTree < 3.3 && dTree * 0.75 < bestD) { bestD = dTree * 0.75; target = { type: 'tree' }; }
    }
  }
  currentTarget = target;
  // 강조 링 (실외 추모칸)
  for (const p of world.plots) {
    const on = !!(target && target.type === 'plot' && (target.plot === p || (target.plot.isNiche && target.plot.id === p.id)));
    p.setActive(on);
  }
  if (!target) { promptEl.hidden = true; currentPrompt = { text: '', icon: '' }; return; }
  let icon = '💐', text = '';
  if (target.type === 'tree') { icon = '🌳'; text = '기억의 나무에 소원 · 위로 남기기'; }
  else {
    const p = target.plot;
    if (p.kind === 'mine' && !p.pet) { icon = '🐾'; text = '우리 아이 추모칸 만들기'; }
    else if (p.kind === 'premium') { icon = '💎'; text = '프리미엄 추모칸 안내 보기'; }
    else { icon = '💐'; text = `${p.pet ? p.pet.name : '우리 아이'}에게 마음 전하기`; }
  }
  if (promptEl.hidden || currentPrompt.text !== text) {
    $('#promptIcon').textContent = icon;
    $('#promptText').textContent = text;
    promptEl.hidden = false;
    // 애니메이션 재생
    promptEl.style.animation = 'none'; void promptEl.offsetWidth; promptEl.style.animation = '';
  }
  currentPrompt = { text, icon };
}
function triggerPrompt() {
  if (!currentTarget) return;
  chime('click');
  if (currentTarget.type === 'tree') openWishSheet('wish');
  else {
    const p = currentTarget.plot;
    if (p.kind === 'mine' && !p.pet) openPetForm(p.slot, p.isNiche ? p.hallId : 'mygarden');
    else if (p.kind === 'premium') openPremiumSheet();
    else openOfferSheet(p);
  }
}

/* ══════════════ 이동 입력 ══════════════ */
function tryMove(dx, dz) {
  const nx = player.x + dx, nz = player.z + dz;
  if (world.canStand(nx, nz)) { player.x = nx; player.z = nz; return true; }
  if (Math.abs(dx) > 0 && world.canStand(nx, player.z)) { player.x = nx; return true; }
  if (Math.abs(dz) > 0 && world.canStand(player.x, nz)) { player.z = nz; return true; }
  return false;
}
const SPEED = 3.5;
function updatePlayer(dt) {
  if (!started) return;
  // 앉아있기: 움직임 입력이 들어오면 먼저 일어남
  if (sitState) {
    let wantMove = false;
    if (joyVec.active && Math.hypot(joyVec.x, joyVec.y) > 0.25) wantMove = true;
    if (keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD') || keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight')) wantMove = true;
    if (!wantMove) {
      if (sitTrans && !sitTrans.out) {
        sitTrans.t += dt;
        const k = easeSit(Math.min(1, sitTrans.t / sitTrans.dur));
        const gx = sitTrans.x0 + (sitTrans.x1 - sitTrans.x0) * k, gz = sitTrans.z0 + (sitTrans.z1 - sitTrans.z0) * k;
        guardian.group.position.set(gx, 0, gz);
        guardian.group.rotation.y = lerpAngle(sitTrans.yaw0, sitTrans.yaw1, k);
        player.x = gx; player.z = gz;
        if (sitTrans.t >= sitTrans.dur) { sitTrans = null; player.x = sitState.x; player.z = sitState.z; player.yaw = sitState.yaw; guardian.group.position.set(sitState.x, 0, sitState.z); guardian.group.rotation.y = sitState.yaw; }
      } else {
        guardian.group.position.set(sitState.x, 0, sitState.z);
        guardian.group.rotation.y = sitState.yaw;
      }
      guardian.update(dt, clockTime, 0);
      return;
    }
    standUp(true);
  }
  // 일어서는 중: 앉았던 자리에서 설 자리로 미끄러지듯 이동하며 포즈를 편다
  if (sitTrans && sitTrans.out) {
    sitTrans.t += dt;
    const k = easeSit(Math.min(1, sitTrans.t / sitTrans.dur));
    guardian.group.position.set(sitTrans.x0 + (sitTrans.x1 - sitTrans.x0) * k, (sitTrans.y0 || 0) + ((sitTrans.y1 || 0) - (sitTrans.y0 || 0)) * k, sitTrans.z0 + (sitTrans.z1 - sitTrans.z0) * k);
    guardian.group.rotation.y = lerpAngle(sitTrans.yaw0, sitTrans.yaw1, k);
    guardian.update(dt, clockTime, 0);
    if (sitTrans.t >= sitTrans.dur) {
      sitTrans = null;
      guardian.group.position.set(player.x, world.heightAt(player.x, player.z), player.z);
      guardian.group.rotation.y = player.yaw;
    }
    return;
  }
  if (autoWalk) { updateAutoWalk(dt); return; }
  let ix = 0, iy = 0, moving = false;
  if (!anySheetOpen() && !lb.open && !guardian.isBusy()) {
    if (joyVec.active) { ix += joyVec.x; iy += joyVec.y; }
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    const mag = Math.hypot(ix, iy);
    if (mag > 0.12) {
      if (mag > 1) { ix /= mag; iy /= mag; }
      const fwdX = -Math.sin(player.camYaw), fwdZ = -Math.cos(player.camYaw);
      const rightX = -fwdZ, rightZ = fwdX;
      const mx = rightX * ix + fwdX * (-iy);
      const mz = rightZ * ix + fwdZ * (-iy);
      const mm = Math.hypot(mx, mz) || 1;
      const sp = SPEED * Math.min(1, Math.hypot(ix, iy));
      const moved = tryMove((mx / mm) * sp * dt, (mz / mm) * sp * dt);
      if (moved) {
        moving = true;
        player.yaw = lerpAngle(player.yaw, Math.atan2(mx, mz), Math.min(1, dt * 12));
        guardian.group.rotation.y = player.yaw;
      }
    }
  }
  guardian.group.position.set(player.x, world.heightAt(player.x, player.z), player.z);
  guardian.update(dt, clockTime, moving ? SPEED * Math.min(1, Math.hypot(ix, iy)) : 0);
}

/* ══════════════ 조이스틱 · 시점 회전 ══════════════ */
const joyEl = $('#joy'), knobEl = $('#joyKnob');
function setKnob(dx, dy) { knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`; }
function resetJoystick() {
  joyVec.active = false; joyVec.id = null; joyVec.x = 0; joyVec.y = 0;
  setKnob(0, 0);
}
function joyFromPointer(e) {
  const r = joyEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const max = r.width * 0.36;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const d = Math.hypot(dx, dy);
  if (d > max) { dx = dx / d * max; dy = dy / d * max; }
  setKnob(dx, dy);
  joyVec.x = dx / max; joyVec.y = dy / max; joyVec.active = true;
}
joyEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  joyVec.id = e.pointerId;
  try { joyEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  joyFromPointer(e);
});
joyEl.addEventListener('pointermove', (e) => { if (joyVec.id === e.pointerId) { e.preventDefault(); joyFromPointer(e); } });
const endJoy = (e) => { if (joyVec.id === e.pointerId) { resetJoystick(); } };
joyEl.addEventListener('pointerup', endJoy);
joyEl.addEventListener('pointercancel', endJoy);
joyEl.addEventListener('lostpointercapture', () => { if (joyVec.id != null) resetJoystick(); });

// 시점 회전 (캔버스 한 손가락/마우스 드래그) · 두 손가락 핀치 확대/축소
let drag = { id: null, x: 0, y: 0 };
const touches = new Map();      // pointerId -> { x, y } (터치 포인터만)
let pinch = null;               // { span, dist } 두 손가락 핀치 시작 상태
canvas.addEventListener('pointerdown', (e) => {
  if (!started || anySheetOpen() || lb.open) return;
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (touches.size === 1) {
      drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
      sceneTap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    } else if (touches.size === 2) {
      const pts = Array.from(touches.values());
      pinch = { span: Math.max(12, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)), dist: effectiveDist(world.hallAt(player.x, player.z)) };
      drag.id = null;   // 핀치 중에는 시점 회전을 멈춤
      sceneTap = null;  // 두 손가락 핀치는 탭이 아님
    }
    return;
  }
  drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
  sceneTap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (sceneTap && sceneTap.id === e.pointerId && Math.hypot(e.clientX - sceneTap.x, e.clientY - sceneTap.y) > 9) sceneTap.moved = true;
  if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size >= 2) {
      const pts = Array.from(touches.values());
      const span = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (span > 8) {
        // 손가락을 벌리면(span↑) 가까이 확대 · 오므리면 멀리 축소
        setZoomDist(pinch.dist * (pinch.span / span), { silent: true, haptic: false });
      }
      return;
    }
    if (drag.id !== e.pointerId) return;
  } else if (drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  player.camYaw -= dx * 0.0048;
  player.camPitch = clamp(player.camPitch + dy * 0.0032, 0.1, 0.95);
});
const endDrag = (e, ok = true) => {
  finishSceneTap(e, ok);
  if (e.pointerType === 'touch') {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
    if (drag.id === e.pointerId) drag.id = null;
    return;
  }
  if (drag.id === e.pointerId) drag.id = null;
};
canvas.addEventListener('pointerup', (e) => endDrag(e, true));
canvas.addEventListener('pointercancel', (e) => endDrag(e, false));
canvas.addEventListener('wheel', (e) => {
  if (!started || anySheetOpen() || lb.open) return;
  e.preventDefault();
  setZoomDist(effectiveDist(world.hallAt(player.x, player.z)) * Math.exp(clamp(e.deltaY, -400, 400) * ZOOM.wheel), { silent: true, haptic: false });
}, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (lb.open) {
    if (e.code === 'Escape') { e.preventDefault(); closeLightbox(); return; }
    if (e.code === 'ArrowLeft') { e.preventDefault(); lbGo(-1); return; }
    if (e.code === 'ArrowRight') { e.preventDefault(); lbGo(1); return; }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') { e.preventDefault(); lbZoomAt(lb.scale * 1.25, window.innerWidth / 2, window.innerHeight / 2, true); return; }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'Digit0') { e.preventDefault(); if (e.code === 'Digit0' || lb.scale <= 1.3) lbResetZoom(true); else lbZoomAt(lb.scale / 1.25, window.innerWidth / 2, window.innerHeight / 2, true); return; }
    return;
  }
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
    if (e.code === 'Escape') e.target.blur();
    return;
  }
  keys.add(e.code);
  if (e.code === 'Escape') {
    if (currentSheet) closeSheet(currentSheet);
    else if (peerCard.open) hidePeerCard();
    else if (sitState) standUp(false);
    return;
  }
  if (!started) {
    if (e.code === 'Enter' && !$('#entryGate').hidden) { e.preventDefault(); $('#entryBtn').click(); }
    return;
  }
  if (!currentSheet && (e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'Minus' || e.code === 'NumpadSubtract')) {
    e.preventDefault();
    zoomStep((e.code === 'Equal' || e.code === 'NumpadAdd') ? 1 : -1);
    return;
  }
  if (!currentSheet && e.code === 'Digit0') { e.preventDefault(); resetZoom(); return; }
  if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
    if (currentSheet) return;
    if (currentTarget) { e.preventDefault(); triggerPrompt(); }
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => { keys.clear(); resetJoystick(); });

/* ══════════════ HUD 버튼 ══════════════ */
function bindHud() {
  // 시간대
  $$('.time-btn[data-time]').forEach((b) => b.addEventListener('click', () => {
    const mode = b.getAttribute('data-time');
    if (mode === state.timeMode) return;
    state.timeMode = mode; saveState(state);
    world.setTime(mode, false);
    $$('.time-btn[data-time]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    chime('click');
    const label = TIME_MODES.find((m) => m.id === mode)?.label || '';
    toast(mode === 'night' ? '🌙 별빛이 반짝이는 밤 정원이 되었어요' : mode === 'sunset' ? '🌇 노을빛으로 물든 정원이 되었어요' : '☀ 따사로운 낮 정원이 되었어요', 1900);
  }));
  // 소리 — 우상단 버튼을 누르면 볼륨 조절 팝오버가 열리고 닫힌다 (v1.2.5)
  const sb = $('#soundBtn');
  syncSoundUi();
  sb.addEventListener('click', (e) => {
    if (e) e.stopPropagation();
    chime('click');
    setSoundPop(!soundPopOpen);
  });
  // 팝오버 — 슬라이더(0~100%, 1% 단위): 움직이면 즉시 audio.volume·퍼센트 반영
  const slider = $('#soundSlider');
  if (slider) {
    const onSlide = () => {
      music.setVolume(Number(slider.value) / 100);
      persistSound();
    };
    slider.addEventListener('input', onSlide);
    slider.addEventListener('change', onSlide);
  }
  // 팝오버 — 음소거/켜기 토글
  const muteBtn = $('#soundMuteBtn');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const st = music.getState();
      const wasOn = st.enabled && st.target > 0;
      if (wasOn) {
        music.setEnabled(false);
      } else {
        music.setEnabled(true);
        music.unlock(1.2);
        chime('click');
      }
      persistSound();
      const now = music.getState();
      toast(wasOn ? '🔇 배경음악을 음소거했어요' : `🎵 배경음악을 켰어요 (${now.percent}%)`, 1500);
    });
  }
  // 바깥 영역 탭 또는 Esc → 팝오버 닫기
  document.addEventListener('pointerdown', (e) => {
    if (!soundPopOpen) return;
    const t = e.target;
    const popEl = $('#soundPop'), btn = $('#soundBtn');
    if (popEl && popEl.contains(t)) return;
    if (btn && btn.contains(t)) return;
    setSoundPop(false);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && soundPopOpen) setSoundPop(false);
  });
  // 프롬프트
  $('#prompt').addEventListener('click', triggerPrompt);
  $('#btnSit').addEventListener('click', toggleSit);
  syncSitBtn();
  // 줌(확대/축소) — 실내·실외 항상 표시되는 HUD 버튼
  const zin = $('#zoomIn'), zout = $('#zoomOut'), zlv = $('#zoomLevel');
  if (zin) zin.addEventListener('click', () => zoomStep(1));
  if (zout) zout.addEventListener('click', () => zoomStep(-1));
  if (zlv) zlv.addEventListener('click', () => resetZoom());
  syncZoomUi();
  // 하단 메뉴
  $('#btnZone').addEventListener('click', () => { chime('click'); renderZoneList(); openSheet('zoneSheet'); });
  $('#btnPet').addEventListener('click', () => { chime('click'); openPetSheet('list'); });
  $('#btnPremium').addEventListener('click', () => { chime('click'); openPremiumSheet(); });
  $('#btnHelp').addEventListener('click', () => { chime('click'); openSheet('helpSheet'); });
  // 배너
  $('#remindBanner').addEventListener('click', () => {
    chime('click');
    if (state.myPets.length) openPremiumSheet(); else openPetSheet('list');
  });
  // 기억의 나무 탭
  $('#tabWish').addEventListener('click', () => switchWishTab('wish'));
  $('#tabComfort').addEventListener('click', () => switchWishTab('comfort'));
  // 소원
  const wt = $('#wishText');
  wt.addEventListener('input', () => { $('#wishCount').textContent = String(wt.value.length); });
  $('#wishSubmit').addEventListener('click', () => {
    const text = wt.value.trim();
    if (!text) { toast('소원이나 하고 싶은 말을 적어 주세요 🌟'); wt.focus(); return; }
    const wish = { text: text.slice(0, 60), color: wishColor, nick: state.profile ? state.profile.nick : '집사', ts: Date.now() };
    state.wishes.push(wish);
    if (state.wishes.length > 24) state.wishes = state.wishes.slice(-24);
    saveState(state);
    wt.value = ''; $('#wishCount').textContent = '0';
    closeSheet('wishSheet');
    startWishHang(wish);
  });
  // 위로 한마디
  $('#comfortSubmit').addEventListener('click', postComfort);
  $('#comfortText').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); postComfort(); } });
}

/* ══════════════ 입장 게이트 ══════════════ */
let entryAvatar = AVATARS[0].id;
function initEntry() {
  const picker = $('#avatarPicker');
  picker.innerHTML = AVATARS.map((a) => `
    <button type="button" class="avatar-opt ${a.id === entryAvatar ? 'is-on' : ''}" data-avatar="${a.id}" role="radio" aria-checked="${a.id === entryAvatar}" aria-label="${esc(a.name)}: ${esc(a.desc)}">
      ${avatarSvg(a)}
      <span class="avatar-name">${esc(a.name.split(' ')[0])}</span>
    </button>`).join('');
  picker.querySelectorAll('[data-avatar]').forEach((b) => b.addEventListener('click', () => {
    entryAvatar = b.getAttribute('data-avatar');
    picker.querySelectorAll('[data-avatar]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
    chime('click');
    // 로그인 중이면 고른 집사 아바타를 계정에도 저장
    const ps = loadSession();
    if (ps && ps.user && ps.user.avatar !== entryAvatar) {
      ps.user.avatar = entryAvatar; saveSessionUser(ps.user);
      authSetAvatar(ps.token, entryAvatar).then((r) => { if (r.ok && r.user) saveSessionUser(r.user); }).catch(() => {});
    }
  }));
  const nick = $('#nickInput');
  if (state.profile && state.profile.nick) { nick.value = state.profile.nick; entryAvatar = state.profile.avatar || entryAvatar; }
  $('#nickDice').addEventListener('click', () => {
    let p = pick(NICK_PRESETS);
    for (let i = 0; i < 4 && p === nick.value; i++) p = pick(NICK_PRESETS);
    nick.value = p; chime('click');
  });
  $('#entryBtn').addEventListener('click', enterGarden);
  nick.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); enterGarden(); } });
  applyAccountToEntry();
}
function enterGarden() {
  if (sitState) standUp(true, true);
  const nickEl = $('#nickInput');
  const sess = loadSession();
  let nick;
  if (sess) {
    // 로그인 회원: 계정 닉네임 · 집사 아바타로 입장 (로컬 추모칸 데이터는 그대로 유지)
    nick = sess.user.nickname;
    nickEl.value = nick;
    entryAvatar = sess.user.avatar || entryAvatar;
  } else {
    nick = nickEl.value.trim().slice(0, 12);
    if (!nick) { nick = pick(NICK_PRESETS); nickEl.value = nick; }
  }
  const prevAvatar = state.profile && state.profile.avatar;
  state.profile = { nick, avatar: entryAvatar };
  saveState(state);
  if (!guardian || prevAvatar !== entryAvatar) buildGuardian(entryAvatar);
  $('#entryGate').style.transition = 'opacity .4s ease';
  $('#entryGate').style.opacity = '0';
  setTimeout(() => { $('#entryGate').hidden = true; }, 400);
  $('#hud').hidden = false;
  started = true;
  unlockMusic(2.0);
  teleportTo(0, 14.8, Math.PI, 0, 0.36, 6.6, true);
  setZoneChip('🌸 입구 정원', true);
  chime('welcome');
  vibrate(16);
  toast(`환영해요, ${nick}님 🌈 별빛 정원이 활짝 열렸어요`, 3200);
  setTimeout(() => {
    if (!started) return;
    if (loadSession()) toast('왼쪽 💬 채팅 · 👥 친구·톡 버튼으로 다른 보호자와 이야기해 보세요 🌈', 3600);
    else toast('왼쪽 조이스틱으로 걸어가고, 화면을 드래그하면 둘러볼 수 있어요 🐾', 3600);
  }, 1800);
  setTimeout(() => { if (started && !npcLine) setNpcLine(NPC_GREETINGS[0], 7000); }, 1400);
  if (state.profile) playerLabel && (playerLabel.el.textContent = '🐾 ' + nick);
  if (net) net.connect(zoneKeyAt(player.x, player.z));
  if (social) social.tick();
  updateDockBadges();
  renderLobby();
}

/* ══════════════ v1.2.0 실시간 서버 연동 (채팅 · 친구 · 1:1 · 단체톡) ══════════════ */
function zoneKeyAt(x, z) { const h = world.hallAt(x, z); return h ? h.id : 'outdoor'; }
function chatTimeLabel(ts) {
  const d = new Date(ts || Date.now());
  const h = d.getHours(), m = d.getMinutes();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`;
}
function applyAccountToEntry() {
  const s = loadSession();
  if (!s) return;
  const nick = $('#nickInput'); if (nick) nick.value = s.user.nickname;
  entryAvatar = AVATARS.some((a) => a.id === s.user.avatar) ? s.user.avatar : entryAvatar;
  const picker = $('#avatarPicker');
  if (picker) picker.querySelectorAll('[data-avatar]').forEach((x) => { const on = x.getAttribute('data-avatar') === entryAvatar; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
}
function applyAccountProfile(user) {
  if (!user) return;
  const prevAvatar = state.profile && state.profile.avatar;
  state.profile = { nick: user.nickname, avatar: user.avatar || entryAvatar };
  entryAvatar = state.profile.avatar;
  saveState(state);
  if (!guardian || prevAvatar !== entryAvatar) buildGuardian(entryAvatar);
  if (playerLabel) playerLabel.el.textContent = '🐾 ' + state.profile.nick;
  const picker = $('#avatarPicker');
  if (picker) picker.querySelectorAll('[data-avatar]').forEach((x) => { const on = x.getAttribute('data-avatar') === entryAvatar; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
  const nickEl = $('#nickInput'); if (nickEl) nickEl.value = state.profile.nick;
}
function syncAccountUi() {
  const s = loadSession();
  const out = $('#entryLoggedOut'), on = $('#entryLoggedIn'), txt = $('#entryAccountTxt');
  if (out && on) { out.hidden = !!s; on.hidden = !s; if (s && txt) txt.textContent = `${s.user.nickname} 님 로그인됨 · @${s.user.username}`; }
  const chip = $('#chatMeChip'); if (chip) chip.textContent = s ? `🌈 ${s.user.nickname}` : '게스트 둘러보기';
  renderChatGate();
}
function renderChatGate() {
  const s = loadSession();
  const lobbyGate = $('#lobbyGate'), lobbyForm = $('#lobbyForm');
  if (lobbyGate) lobbyGate.hidden = !!s;
  if (lobbyForm) lobbyForm.hidden = !s;
  const gf = $('#chatGateFriends'), gr = $('#chatGateRooms');
  if (gf) gf.hidden = !!s;
  if (gr) gr.hidden = !!s;
  const sf = $('#socialFriends'), sr = $('#socialRooms');
  if (sf) sf.style.display = s ? '' : 'none';
  if (sr) sr.style.display = s ? '' : 'none';
}
function renderLobby() {
  if (!net) return;
  const log = $('#lobbyLog'); if (!log) return;
  const d = net.debug();
  const title = $('#lobbyTitle'), sub = $('#lobbySub');
  if (title) title.textContent = `📢 ${d.zoneLabel || '야외 정원'} 광장`;
  if (sub) {
    const me = d.me || {};
    const total = (d.peers ? d.peers.length : 0) + (me.authed ? 1 : 0);
    const st = d.status === 'online' ? `지금 이 공간에 보호자 ${total}명` : (d.status === 'offline' ? '실시간 연결을 다시 맺는 중…' : '실시간 연결 중…');
    sub.textContent = `${st} · 접속한 뒤의 대화만 보여요`;
  }
  const logArr = d.chat || [];
  const last = logArr.length ? (logArr[logArr.length - 1].id || logArr[logArr.length - 1].text || '') : '';
  const sig = JSON.stringify([d.zone, d.status, logArr.length, last, d.peers ? d.peers.length : 0]);
  if (sig !== lastLobbySig) {
    lastLobbySig = sig;
    log.innerHTML = logArr.length ? logArr.map((m) => {
      if (m.type === 'sys') return `<div class="chat-sys">${esc(m.text)}</div>`;
      return `<div class="chat-msg${m.mine ? ' is-me' : ''}"><b class="chat-msg-nick">${esc(m.mine ? '나' : m.nick)}</b><time class="chat-msg-time">${chatTimeLabel(m.ts)}</time><span class="chat-msg-text">${esc(m.text)}</span></div>`;
    }).join('') : '<p class="chat-empty">아직 대화가 없어요. 먼저 따뜻한 한마디를 건네 보세요 🌈</p>';
    if (currentSheet === 'chatSheet' && chatTab === 'lobby') log.scrollTop = log.scrollHeight;
  }
  updateDockBadges();
}
function updateDockBadges() {
  const cu = net ? net.lobbyUnread() : 0;
  const cb = $('#chatDockBadge'); if (cb) { cb.hidden = !cu; cb.textContent = cu > 99 ? '99+' : String(cu); }
  const total = socialBadge.requests + socialBadge.rooms;
  const fb = $('#friendsDockBadge'); if (fb) { fb.hidden = !total; fb.textContent = total > 99 ? '99+' : String(total); }
  const tf = $('#chatTabFriendsBadge'); if (tf) { tf.hidden = !socialBadge.requests; tf.textContent = String(socialBadge.requests); }
  const tr = $('#chatTabRoomsBadge'); if (tr) { tr.hidden = !socialBadge.rooms; tr.textContent = socialBadge.rooms > 99 ? '99+' : String(socialBadge.rooms); }
  const bc = $('#btnChat'), bf = $('#btnFriends');
  const chatOpen = currentSheet === 'chatSheet';
  if (bc) bc.classList.toggle('is-on', chatOpen && chatTab === 'lobby');
  if (bf) bf.classList.toggle('is-on', chatOpen && chatTab !== 'lobby');
  if (chatOpen && chatTab === 'lobby' && net && net.lobbyUnread() > 0) net.clearLobbyUnread();
}
function openChatSheet(tab) {
  if (tab) chatTab = tab;
  if (!started) return;
  hidePeerCard();
  openSheet('chatSheet');
  switchChatTab(chatTab);
  chime('click');
}
function switchChatTab(tab) {
  chatTab = tab === 'friends' ? 'friends' : (tab === 'rooms' ? 'rooms' : 'lobby');
  const map = { lobby: 'chatTabLobby', friends: 'chatTabFriends', rooms: 'chatTabRooms' };
  for (const k of Object.keys(map)) {
    const b = $('#' + map[k]); if (!b) continue;
    const on = k === chatTab;
    b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
  }
  $('#chatPaneLobby').hidden = chatTab !== 'lobby';
  $('#chatPaneFriends').hidden = chatTab !== 'friends';
  $('#chatPaneRooms').hidden = chatTab !== 'rooms';
  syncAccountUi();
  renderLobby();
  if (chatTab === 'lobby' && net) net.clearLobbyUnread();
  if (social) social.onSheetOpen(chatTab);
  updateDockBadges();
  if (chatTab === 'lobby' && window.matchMedia('(hover: hover)').matches) {
    const inp = $('#lobbyInput');
    if (inp && loadSession()) setTimeout(() => { try { inp.focus(); } catch (e) { /* 무시 */ } }, 60);
  }
}

/* ── 다른 보호자 미니 프로필 카드 ── */
function openPeerCard(peer, opts = {}) {
  if (!peer || !started) return;
  if (anySheetOpen()) return;
  peerCard.open = true; peerCard.auto = !!opts.auto;
  peerCard.peer = { id: peer.id, uid: peer.uid || 0, nick: peer.nick || '보호자', avatar: peer.avatar || 'peach', authed: !!peer.authed, spot: peer.spot || '' };
  renderPeerCard();
  const el = $('#peerCard'); if (el) el.hidden = false;
  if (social) social.refresh(false).then(() => { if (peerCard.open) renderPeerCard(); });
}
function hidePeerCard() {
  if (!peerCard.open && !peerCard.peer) return;
  peerCard.open = false; peerCard.peer = null;
  const el = $('#peerCard'); if (el) el.hidden = true;
}
function renderPeerCard() {
  const p = peerCard.peer; if (!p) return;
  const st = AVATARS.find((a) => a.id === p.avatar) || AVATARS[0];
  const ava = $('#peerCardAva'); if (ava) ava.innerHTML = avatarSvg(st);
  const nickEl = $('#peerCardNick'); if (nickEl) nickEl.textContent = p.nick;
  const zoneTxt = p.spot || ZONE_LABELS[zoneKeyAt(player.x, player.z)] || '';
  const subEl = $('#peerCardSub');
  if (subEl) subEl.textContent = `${p.authed ? '🌿 지금 함께 있는 보호자' : '👋 둘러보는 게스트'} · 📍 ${zoneTxt || '같은 공간'}`;
  const acts = $('#peerCardActions'); if (!acts) return;
  const s = loadSession();
  if (!p.authed || !p.uid) { acts.innerHTML = '<span class="peer-card-tag">로그인하면 친구가 될 수 있어요</span>'; return; }
  if (s && s.user.id === p.uid) { acts.innerHTML = '<span class="peer-card-tag">이게 바로 나예요</span>'; return; }
  if (!s) { acts.innerHTML = '<button type="button" class="social-btn is-gold" data-pcard="login">🔑 로그인하고 친구 추가</button>'; return; }
  const rel = social ? social.relationOf(p.uid).rel : 'none';
  if (rel === 'friends') acts.innerHTML = '<button type="button" class="social-btn is-gold" data-pcard="dm">💬 1:1 톡</button><span class="peer-card-tag">✓ 친구</span>';
  else if (rel === 'incoming') acts.innerHTML = '<button type="button" class="social-btn is-gold" data-pcard="accept">수락</button><button type="button" class="social-btn" data-pcard="reject">거절</button>';
  else if (rel === 'outgoing') acts.innerHTML = '<span class="peer-card-tag">요청 보냄</span><button type="button" class="social-btn is-gold" data-pcard="dm">💬 1:1 톡</button>';
  else acts.innerHTML = '<button type="button" class="social-btn is-gold" data-pcard="add">＋ 친구 추가</button><button type="button" class="social-btn" data-pcard="dm">💬 1:1 톡</button>';
}
function checkPeerCardRange() {
  if (!peerCard.open || !net || !peerCard.peer) return;
  const p = net.peerList().find((x) => x.id === peerCard.peer.id);
  if (!p) { hidePeerCard(); return; }
  if (Math.hypot(p.x - player.x, p.z - player.z) > 5.2) { hidePeerCard(); return; }
  if (p.nick !== peerCard.peer.nick || p.avatar !== peerCard.peer.avatar) {
    peerCard.peer.nick = p.nick; peerCard.peer.avatar = p.avatar; peerCard.peer.spot = p.spot;
    renderPeerCard();
  }
}
function bindPeerCard() {
  const closeBtn = $('#peerCardClose');
  if (closeBtn) closeBtn.addEventListener('click', () => { chime('click'); hidePeerCard(); });
  const acts = $('#peerCardActions');
  if (acts) acts.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-pcard]'); if (!btn || !peerCard.peer) return;
    const act = btn.getAttribute('data-pcard'); const p = peerCard.peer;
    if (act === 'login') { if (authUi) authUi.open('login'); return; }
    if (!social) return;
    chime('click');
    if (act === 'add') { await social.requestFriend(p.uid); renderPeerCard(); }
    else if (act === 'accept') { await social.acceptFriend(p.uid); renderPeerCard(); }
    else if (act === 'reject') { await social.rejectFriend(p.uid); renderPeerCard(); }
    else if (act === 'dm') { hidePeerCard(); await social.dm(p.uid); }
  });
}
function bindChatHud() {
  const btnChat = $('#btnChat'), btnFriends = $('#btnFriends');
  if (btnChat) btnChat.addEventListener('click', () => openChatSheet('lobby'));
  if (btnFriends) btnFriends.addEventListener('click', () => openChatSheet('friends'));
  const tl = $('#chatTabLobby'), tf = $('#chatTabFriends'), tr = $('#chatTabRooms');
  if (tl) tl.addEventListener('click', () => { chime('click'); switchChatTab('lobby'); });
  if (tf) tf.addEventListener('click', () => { chime('click'); switchChatTab('friends'); });
  if (tr) tr.addEventListener('click', () => { chime('click'); switchChatTab('rooms'); });
  const form = $('#lobbyForm');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#lobbyInput'); if (!inp || !net) return;
    const v = inp.value; if (!v.trim()) return;
    const r = net.sendChat(v);
    if (!r.ok) {
      if (r.error === 'login_required') { toast('로그인 후 채팅할 수 있어요'); renderChatGate(); if (authUi) authUi.open('login'); }
      else if (r.error === 'offline') toast('실시간 연결을 다시 맺는 중이에요… 잠시 후 다시 보내 주세요');
      return;
    }
    inp.value = '';
  });
  const openLogin = () => { if (authUi) authUi.open('login'); };
  const lb = $('#lobbyLoginBtn'); if (lb) lb.addEventListener('click', openLogin);
  $$('.chat-login-cta').forEach((b) => b.addEventListener('click', openLogin));
  const eLogin = $('#entryLoginBtn'); if (eLogin) eLogin.addEventListener('click', () => { chime('click'); if (authUi) authUi.open('login'); });
  const eLogout = $('#entryLogoutBtn'); if (eLogout) eLogout.addEventListener('click', () => { chime('click'); if (authUi) authUi.logout(); });
}
function handleAuthChange({ type, user }) {
  syncAccountUi();
  if (type === 'login' || type === 'register') {
    if (user) { applyAccountProfile(user); if (!started) applyAccountToEntry(); }
    if (social) social.refresh(true);
    if (net && started) net.reconnect();
    if (started && social) setTimeout(() => { if (social) social.tick(); }, 400);
  } else if (type === 'logout') {
    if (social) social.tick();
    if (net && started) net.reconnect();
  }
  updateDockBadges();
  renderLobby();
  if (authReturn && started) { const t = authReturn.tab; authReturn = null; openChatSheet(t); }
}
function initChat() {
  net = createNet({
    world, scene: world.scene, camera, player, canvas,
    getProfile: () => {
      const s = loadSession();
      return {
        token: s ? s.token : '',
        nick: s ? s.user.nickname : ((state.profile && state.profile.nick) || '별빛집사'),
        avatar: s ? s.user.avatar : ((state.profile && state.profile.avatar) || entryAvatar)
      };
    },
    getSit: () => (sitState ? { sm: sitState.sitMode === 'floor' ? 'floor' : 'chair', sh: sitState.seatH || 0.5 } : null),
    getSpot: () => zoneNameAt(player.x, player.z),
    getZoneKey: () => zoneKeyAt(player.x, player.z),
    toast, chime, vibrate,
    openPeerCard: (peer, opts) => openPeerCard(peer, opts),
    canAutoOpen: () => started && !anySheetOpen() && !lb.open && !peerCard.open && !autoWalk,
    isViewingLobby: () => currentSheet === 'chatSheet' && chatTab === 'lobby',
    onNetChange: () => { renderLobby(); updateDockBadges(); },
    onChatError: (code) => {
      if (code === 'rate') toast('조금 천천히 보내 주세요 🙂');
      else if (code === 'login_required') { toast('로그인 후 채팅할 수 있어요'); renderChatGate(); }
      else if (code === 'empty') toast('메시지를 적어 주세요');
      else toast('메시지를 보내지 못했어요');
    },
    onAuthInvalid: () => { clearSession(); syncAccountUi(); toast('로그인이 만료되었어요. 다시 로그인해 주세요'); if (social) social.tick(); updateDockBadges(); }
  });
  social = createSocial({
    friendsEl: $('#socialFriends'), roomsEl: $('#socialRooms'), toast, chime,
    onBadge: (b) => { socialBadge = { requests: b.requests || 0, rooms: b.rooms || 0 }; updateDockBadges(); },
    onOpenRoomsTab: () => { if (currentSheet !== 'chatSheet') openChatSheet('rooms'); else switchChatTab('rooms'); },
    isChatOpen: () => currentSheet === 'chatSheet',
    activeTab: () => chatTab
  });
  authUi = createAuthUi({
    toast, chime, openSheet, closeSheet,
    onOpen: () => { authReturn = (started && currentSheet === 'chatSheet') ? { tab: chatTab } : null; },
    onAuthChange: handleAuthChange
  });
  bindChatHud();
  bindPeerCard();
  syncAccountUi();
  // 저장된 30일 세션 확인 — 만료·무효면 조용히 정리
  const s = loadSession();
  if (s && s.token) {
    authMe(s.token).then((r) => {
      if (r.status === 401 || r.error === 'unauthorized') {
        clearSession(); syncAccountUi(); if (started && net) net.reconnect();
      } else if (r.ok && r.user) {
        saveSessionUser(r.user);
        applyAccountToEntry(); syncAccountUi();
        if (started) { applyAccountProfile(r.user); if (net) net.reconnect(); }
      }
    }).catch(() => {});
  }
  // 친구 · 대화방 주기 폴링 (안 읽음 배지 · 열린 대화방 새 메시지)
  setInterval(() => { if (started && social && !document.hidden) social.tick(); }, 1200);
  window.addEventListener('online', () => { if (started && net && !net.connected()) net.reconnect(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && started && net && !net.connected()) net.reconnect(); });
}

/* ══════════════ 메인 루프 ══════════════ */
let clockTime = 0, lastT = 0;
const _camTarget = new THREE.Vector3();
/* 세로(portrait) 화면에서는 가로 시야가 좁아져 양옆 추모칸이 잘리므로 세로 FOV를 키워 보정 */
const FOV_BASE = 52, FOV_PORTRAIT = 68, FOV_REF_ASPECT = 1.15, FOV_MIN_ASPECT = 0.45;
function fovForAspect(aspect) {
  if (aspect >= FOV_REF_ASPECT) return FOV_BASE;
  const t = clamp((FOV_REF_ASPECT - aspect) / (FOV_REF_ASPECT - FOV_MIN_ASPECT), 0, 1);
  return Math.round((FOV_BASE + (FOV_PORTRAIT - FOV_BASE) * t) * 10) / 10;
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = fovForAspect(camera.aspect);
  camera.updateProjectionMatrix();
  const fxScale = canvas.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  world.setFxScale(fxScale);
}
window.addEventListener('resize', resize);

function updateCamera(dt) {
  if (camOverride) {
    camera.position.set(camOverride.pos[0], camOverride.pos[1], camOverride.pos[2]);
    camera.lookAt(camOverride.look[0], camOverride.look[1], camOverride.look[2]);
    camSmooth.set(camOverride.look[0], camOverride.look[1], camOverride.look[2]);
    return;
  }
  const y = world.heightAt(player.x, player.z);
  const tx = player.x, ty = y + (sitState ? 0.92 : 1.2), tz = player.z;
  const hall = syncContextDist();   // 관/실외 전환 시 기본 거리·줌 유지 처리
  const inside = !!hall;
  const pitch = inside ? Math.min(player.camPitch, hall.camPitchMax || 0.34) : player.camPitch;
  const dist = effectiveDist(hall);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  let desX = tx + Math.sin(player.camYaw) * cp * dist;
  let desY = ty + sp * dist;
  let desZ = tz + Math.cos(player.camYaw) * cp * dist;
  if (inside && hall.camClamp) {
    const cc = hall.camClamp;
    desX = clamp(desX, cc.x0, cc.x1);
    desZ = clamp(desZ, cc.z0, cc.z1);
    desY = Math.min(desY, cc.yMax);
  }
  const k = 1 - Math.exp(-dt * 9);
  camera.position.x += (desX - camera.position.x) * k;
  camera.position.y += (desY - camera.position.y) * k;
  camera.position.z += (desZ - camera.position.z) * k;
  camSmooth.x += (tx - camSmooth.x) * (1 - Math.exp(-dt * 12));
  camSmooth.y += (ty - camSmooth.y) * (1 - Math.exp(-dt * 12));
  camSmooth.z += (tz - camSmooth.z) * (1 - Math.exp(-dt * 12));
  camera.lookAt(camSmooth.x, camSmooth.y, camSmooth.z);
}

let zoneCheckT = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (paused) { lastT = now; return; }
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000 || 0.016));
  lastT = now; clockTime += dt;

  if (started) {
    updatePlayer(dt);
    world.setPlayerPos(player.x, player.z);
    updateCamera(dt);
    zoneCheckT += dt;
    if (zoneCheckT > 0.25) { zoneCheckT = 0; setZoneChip(zoneNameAt(player.x, player.z)); }
    updateInteraction();
    if (net) net.update(dt, clockTime);
    if (peerCard.open) checkPeerCardRange();
    if (npcLineTimer > 0) { npcLineTimer -= dt; if (npcLineTimer <= 0) { npcLine = ''; } }
  } else if (guardian) {
    // 입장 전에도 정원이 살아 있도록 천천히 둘러보는 카메라
    guardian.update(dt, clockTime, 0);
    const t = clockTime * 0.08;
    camera.position.set(Math.sin(t) * 12.5, 5.6, 15.5 + Math.cos(t) * 2.5);
    camera.lookAt(0, 2.2, 2);
  }
  world.update(dt, clockTime);
  updateLabels();
  renderer.render(world.scene, camera);
}

/* ══════════════ WebGL 컨텍스트 손실 대응 ══════════════ */
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  try { toast('그래픽을 다시 연결하는 중이에요…', 3000); } catch (err) { /* ignore */ }
});
canvas.addEventListener('webglcontextrestored', () => {
  try {
    const last = Number(sessionStorage.getItem('rb.ctxreloadAt') || 0);
    if (Date.now() - last > 30000) {
      sessionStorage.setItem('rb.ctxreloadAt', String(Date.now()));
      location.reload();
    }
  } catch (err) { /* ignore */ }
});

/* ══════════════ 초기화 ══════════════ */
function initGameState() {
  // 저장된 공양 복원 (실외 추모칸 + 실내 추모칸에 함께, 최대 3개)
  for (const [plotId, list] of Object.entries(state.offerings || {})) {
    const plot = world.plotsById[plotId];
    if (!plot || !Array.isArray(list)) continue;
    if (plot.kind === 'sample') continue;
    const targets = world.pairedById.get(plotId) || [plot];
    for (const o of list.slice(-3)) {
      const kind = normalizeOfferKind(o.kind);
      if (!OFFER_MAP[kind] || !OFFER_MAP[o.kind]) continue;
      for (const t of targets) { if (t) t.addOffering(kind); }
    }
  }
  // 저장된 소원등 복원 (최근 12개까지)
  const wl = state.wishes.slice(-12);
  for (const w of wl) {
    if (!w || !w.text) continue;
    try { const g = world.addWishLantern(w); g.scale.setScalar(1); delete g.userData.pop; } catch (e) { /* ignore */ }
  }
  refreshBoards();
}

function init() {
  resize();
  teleportTo(0, 14.8, Math.PI, 0, 0.36, 6.6, true);
  buildGuardian(state.profile ? state.profile.avatar : AVATARS[0].id);
  initLabels();
  syncPlots();
  initGameState();
  loadSavedPhotos();
  bindHud();
  initEntry();
  initLightbox();
  initChat();
  // 시간 버튼 초기 상태
  $$('.time-btn[data-time]').forEach((x) => { const on = x.getAttribute('data-time') === state.timeMode; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });

  // 스플래시 → 입장 게이트
  const t0 = performance.now();
  const reveal = () => {
    const wait = Math.max(0, 1250 - (performance.now() - t0));
    setTimeout(() => {
      $('#splash').classList.add('is-hide');
      $('#entryGate').hidden = false;
      setTimeout(() => { const sp = $('#splash'); if (sp) sp.style.display = 'none'; }, 700);
    }, wait);
  };
  requestAnimationFrame((t) => { lastT = t; requestAnimationFrame(tick); reveal(); });
  window.__rb.ready = true;
}

/* ══════════════ 테스트 · 디버그 훅 ══════════════ */
window.__rb = {
  ready: false,
  state: () => ({
    ready: window.__rb.ready, started, x: +player.x.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(2),
    camYaw: +player.camYaw.toFixed(2), camPitch: +player.camPitch.toFixed(2), camDist: +player.camDist.toFixed(2),
    zoomPct: zoomPercentFor(started ? world.hallAt(player.x, player.z) : null), zoomPref: zoomState.prefTouched, fov: +camera.fov.toFixed(1),
    zone: zoneChipName, timeMode: state.timeMode, sheet: currentSheet, prompt: currentPrompt.text, promptVisible: !$('#prompt').hidden,
    sitting: !!sitState, sitLabel: sitState ? sitState.label : null, sitSpot: sitState ? [sitState.x, sitState.z] : null,
    sitMode: sitState ? (sitState.sitMode || 'chair') : null, seatH: sitState ? sitState.seatH : null, sitTrans: !!sitTrans,
    target: currentTarget ? (currentTarget.type === 'tree' ? 'tree' : currentTarget.plot.id) : null,
    myPets: state.myPets.map((p) => ({ slot: p.slot, name: p.name, species: p.species, hasPhoto: photoData.has(petIdForSlot(p.slot)), hasMainImg: mainPhotoImgs.has(petIdForSlot(p.slot)), placeId: petPlaceId(p), decor: (state.decor || {})[p.slot] || null })),
    decorExtra: [0, 1, 2].map((s) => decorExtraImgs.has(s)),
    wishes: state.wishes.length, notes: state.notes.length, npcLine: npcLine,
    guardianAction: guardian ? guardian.getAction() : null, autoWalk: !!autoWalk,
    plots: world.plots.map((p) => ({ id: p.id, kind: p.kind, hasPet: !!p.pet, offerings: p.offerings.length, hasPhoto: !!(p.pet && photoData.has(p.id)) })),
    niches: world.niches.map((n) => ({ id: n.id, kind: n.kind, side: n.side, z: n.zc, hasPet: !!n.pet, offerings: n.offerings.length, hasPhoto: !!(n.pet && photoData.has(n.id)) })),
    insideHall: world.isInsideHall(player.x, player.z), hall: (world.hallAt(player.x, player.z) || {}).id || null,
    remind: $('#remindText') ? $('#remindText').textContent : '',
    photoCount: photoData.size
  }),
  teleport: (x, z, yaw, camYaw, camPitch, camDist) => { teleportTo(x, z, yaw, camYaw, camPitch, camDist, true, { resetZoom: true }); },
  camPose: (px, py, pz, tx, ty, tz) => { camOverride = px == null ? null : { pos: [px, py, pz], look: [tx, ty, tz] }; },
  setCam: (yaw, pitch, dist) => { if (yaw != null) player.camYaw = yaw; if (pitch != null) player.camPitch = pitch; if (dist != null) { player.camDist = dist; zoomState.prefTouched = false; zoomState.pref = null; } snapCamera(); },
  zoom: () => ({ camDist: +player.camDist.toFixed(2), pct: zoomPercentFor(started ? world.hallAt(player.x, player.z) : null), pref: zoomState.prefTouched ? +zoomState.pref.toFixed(2) : null, base: +zoomState.base.toFixed(2), fov: +camera.fov.toFixed(1), ctx: zoomState.ctxKey }),
  zoomIn: (n = 1) => { for (let i = 0; i < n; i++) zoomStep(1); return window.__rb.zoom(); },
  zoomOut: (n = 1) => { for (let i = 0; i < n; i++) zoomStep(-1); return window.__rb.zoom(); },
  zoomReset: () => { resetZoom(); return window.__rb.zoom(); },
  fov: () => +camera.fov.toFixed(1),
  camera: () => ({ x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2), fov: +camera.fov.toFixed(1) }),
  setTime: (mode, instant = true) => { if (instant) { state.timeMode = mode; world.setTime(mode, true); } else world.setTime(mode, false); },
  setYaw: (yaw) => { player.yaw = yaw; if (guardian) guardian.group.rotation.y = yaw; },
  pause: (v) => { paused = !!v; },
  renderOnce: () => { world.update(0.016, clockTime); updateLabels(); renderer.render(world.scene, camera); },
  ctxLost: () => renderer.getContext().isContextLost(),
  hideAvatar: (h) => { if (guardian) guardian.group.visible = !h; },
  gotoPetPlace: (slot) => { gotoPetPlace(slot); },
  openDecorSheet: (slot) => { openDecorSheet(slot); return { open: currentSheet === 'decorSheet', tab: decorCat }; },
  openPetOffer: (slot) => { const plot = plotForPetNearest(Number(slot)); if (plot) openOfferSheet(plot); return { open: currentSheet === 'offerSheet', tab: offerCat, plot: plot ? plot.id : null }; },
  offerTab: (c) => { offerCat = c || 'all'; if (currentSheet === 'offerSheet') renderOfferSheet(); return offerCat; },
  decorTab: (c) => { decorCat = c || 'all'; if (currentSheet === 'decorSheet') renderDecorSheet(true); return decorCat; },
  petInfo: (slot) => {
    const id = petIdForSlot(slot); const pairs = world.pairedById.get(id) || [];
    return pairs.map((d) => ({
      id: d.id, hall: d.isNiche ? (d.hallId || 'hall1') : 'outdoor', hasPet: !!d.pet, hasPhotoImg: !!d._photoImg,
      decorCount: d._decorCount || 0, hasDecorFrame: !!d._decorFrame, haloBase: d.haloRec ? d.haloRec.base : null,
      photoCv: d.photoCv ? [d.photoCv.width, d.photoCv.height] : null
    }));
  },
  gotoZone: (id) => { const z = ZONES.find((q) => q.id === id); if (z) gotoZone(z); },
  snap: () => { snapCamera(); },
  world,
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures }),
  music: () => music.getState(),
  musicUnlock: () => { unlockMusic(2.0); return music.getState(); },
  musicSetVolume: (v) => { music.setVolume(v); persistSound(); return music.getState(); },
  soundPop: () => ({ open: soundPopOpen, hidden: !!(document.querySelector('#soundPop') && document.querySelector('#soundPop').hidden) }),
  lightbox: () => ({
    open: lb.open, idx: lb.idx, count: lb.items.length, kinds: lb.items.map((i) => i.kind), chips: lb.items.map((i) => i.chip),
    chip: lb.items[lb.idx] ? lb.items[lb.idx].chip : null, title: lb.items[lb.idx] ? lb.items[lb.idx].title : null,
    sub: lb.items[lb.idx] ? lb.items[lb.idx].sub : null, isDefault: !!(lb.items[lb.idx] && lb.items[lb.idx].isDefault),
    canRegister: !!(lb.items[lb.idx] && lb.items[lb.idx].canRegister), scale: lb.scale, tx: +lb.tx.toFixed(1), ty: +lb.ty.toFixed(1),
    visible: !!(document.querySelector('#lightbox') && !document.querySelector('#lightbox').hidden),
    imgLoaded: (() => { const im = document.querySelector('#lbImg'); return !!(im && im.complete && im.naturalWidth > 0); })(),
    imgSize: (() => { const im = document.querySelector('#lbImg'); return im ? [im.naturalWidth, im.naturalHeight] : null; })()
  }),
  pickAt: (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1, ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    const hall = world.hallAt(player.x, player.z);
    const hit = world.pickAt(nx, ny, hall ? hall.id : null);
    if (!hit) return null;
    return { type: hit.type, id: hit.plot ? hit.plot.id : null, kind: hit.plot ? hit.plot.kind : null, hallId: hit.hallId || (hit.plot ? (hit.plot.isNiche ? (hit.plot.hallId || 'hall1') : 'outdoor') : null), variant: hit.variant != null ? hit.variant : null, instanceId: hit.instanceId != null ? hit.instanceId : null };
  },
  pickPoints: () => {
    const hall = world.hallAt(player.x, player.z);
    const rect = canvas.getBoundingClientRect();
    const pts = world.pickDebugPoints(hall ? hall.id : null);
    const cx = (p) => Math.round(rect.left + ((p.nx + 1) / 2) * rect.width);
    const cy = (p) => Math.round(rect.top + ((1 - p.ny) / 2) * rect.height);
    return {
      hall: hall ? hall.id : null, rect: [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height)],
      points: pts.map((p) => {
        const X = cx(p), Y = cy(p);
        return { ...p, x: X, y: Y, onScreen: p.z < 1 && Math.abs(p.nx) <= 0.94 && Math.abs(p.ny) <= 0.94 && X >= rect.left + 2 && X <= rect.right - 2 && Y >= rect.top + 2 && Y <= rect.bottom - 2 };
      })
    };
  },
  closeLightbox: () => { closeLightbox(); return window.__rb.lightbox(); },
  hallAt: () => { const h = world.hallAt(player.x, player.z); return h ? h.id : null; },
  /* v1.2.1 별빛 지기 루미 3D 모션 · 추적 검증 훅 */
  simTime: () => clockTime,
  lumi: () => world.lumiState(),
  celebrate: (kind) => { world.npcCelebrate(kind || 'wish'); return world.lumiState(); },
  /* v1.2.0 실시간 서버 연동 디버그 · 검증 훅 */
  net: () => (net ? net.debug() : null),
  social: () => (social ? social.debug() : null),
  auth: () => ({ loggedIn: !!loadSession(), user: loadSession() ? loadSession().user : null, sheet: currentSheet, chatTab }),
  peerCard: () => ({
    open: peerCard.open, peer: peerCard.peer,
    visible: !!(document.querySelector('#peerCard') && !document.querySelector('#peerCard').hidden),
    text: document.querySelector('#peerCard') ? document.querySelector('#peerCard').textContent.replace(/\s+/g, ' ').trim() : '',
    actions: Array.from(document.querySelectorAll('#peerCardActions [data-pcard]')).map((b) => b.getAttribute('data-pcard'))
  }),
  openChat: (tab) => { openChatSheet(tab || 'lobby'); return { sheet: currentSheet, chatTab }; },
  switchChatTab: (tab) => { switchChatTab(tab); return chatTab; },
  openPeerCard: (key) => { const list = net ? net.peerList() : []; const p = list.find((x) => x.id === key || x.nick === key || x.uid === key); if (p) openPeerCard(p, { auto: false }); return !!(p && peerCard.open); },
  hidePeerCard: () => { hidePeerCard(); return true; },
  peerScreen: (key) => {
    const list = net ? net.peerList() : [];
    const p = list.find((x) => x.id === key || x.nick === key || x.uid === key);
    if (!p) return null;
    camera.updateMatrixWorld();
    const v = new THREE.Vector3(p.x, p.sit ? 0.75 : 1.05, p.z).project(camera);
    const rect = canvas.getBoundingClientRect();
    return { x: Math.round(rect.left + (v.x * 0.5 + 0.5) * rect.width), y: Math.round(rect.top + (-v.y * 0.5 + 0.5) * rect.height), z: v.z, nx: v.x, ny: v.y, onScreen: v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 };
  },
  sendLobbyChat: (text) => (net ? net.sendChat(text) : { ok: false, error: 'offline' }),
  netPing: () => { if (net) net.ping(); return true; }
};

init();
