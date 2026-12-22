/* ============================================================
   별빛 무지개다리 — 메인 컨트롤러 (v1.0.0)
   입장 · 3D 정원 조작 · 추모칸 등록 · 공양 · 소원등 · 위로 한마디
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';
import {
  APP_NAME, APP_MAKER, APP_VERSION, AVATARS, NICK_PRESETS, SPECIES, SPECIES_ORDER, ZONES, TIME_MODES,
  OFFERS, OFFER_MAP, OFFER_LINES, SAMPLE_PETS, GUARDIAN_NOTES, NPC_GREETINGS, NPC_REPLIES,
  NPC_KEYWORD_REPLIES, WISH_COLORS, PREMIUM_PLANS, SYMBOLS, SYMBOL_MAP, normalizeOfferKind
} from './data.js';
import {
  loadState, saveState, savePhoto, loadPhoto, deletePhoto, compressPhoto, upcomingEvents, fmtKo, fmtKoLong, ageText, todayStr
} from './store.js';
import { createWorld } from './world.js';
import { createGuardian } from './avatar.js';
import { createProp } from './props.js';
import { hexCss } from './art.js';
import { createAmbientMusic } from './music.js';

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

/* ══════════════ 플레이어 · 카메라 ══════════════ */
const player = { x: 0, z: 14.8, yaw: Math.PI, camYaw: 0, camPitch: 0.36, camDist: 6.6 };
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
const npcReplies = [];           // 이번 세션 루미 답장
let npcLine = '';
let npcLineTimer = 0;

function facingYaw(zone) {
  switch (zone.facing) {
    case 'north': return Math.PI;
    case 'northwest': return -2.3;
    case 'west': return -Math.PI / 2;
    case 'east': return Math.PI / 2;
    default: return Math.PI;
  }
}
function snapCamera() {
  const y = world.heightAt(player.x, player.z);
  const tx = player.x, ty = y + 1.2, tz = player.z;
  const cp = Math.cos(player.camPitch), sp = Math.sin(player.camPitch);
  camera.position.set(tx + Math.sin(player.camYaw) * cp * player.camDist, ty + sp * player.camDist, tz + Math.cos(player.camYaw) * cp * player.camDist);
  camera.lookAt(tx, ty, tz);
  camSmooth.set(tx, ty, tz);
}
const camSmooth = new THREE.Vector3(0, 1.2, 14.8);
function teleportTo(x, z, yaw, camYaw, camPitch, camDist, snap = true) {
  player.x = x; player.z = z;
  if (yaw != null) player.yaw = yaw;
  if (camYaw != null) player.camYaw = camYaw;
  if (camPitch != null) player.camPitch = camPitch;
  if (camDist != null) player.camDist = camDist;
  if (guardian) {
    guardian.group.position.set(x, world.heightAt(x, z), z);
    guardian.group.rotation.y = player.yaw;
  }
  if (snap) snapCamera();
}

/* ══════════════ 사운드 ══════════════ */
let audioCtx = null;
/* 은은한 배경음악 — 첫 사용자 터치/클릭에서 페이드인, 🔊 토글과 연동 */
const music = createAmbientMusic();
music.setEnabled(state.sound);
let musicUnlocked = false;
function unlockMusic() {
  if (musicUnlocked) return;
  musicUnlocked = true;
  music.unlock();
}
window.addEventListener('pointerdown', unlockMusic, { passive: true });
window.addEventListener('touchstart', unlockMusic, { passive: true });
window.addEventListener('keydown', unlockMusic);
document.addEventListener('visibilitychange', () => music.onVisibility(!document.hidden));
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
      g.gain.linearRampToValueAtTime(0.07, t0 + i * 0.11 + 0.03);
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
  npcLabel = { el: makeLabel('nlabel--npc', '🌟 별빛 지기 루미'), pos: () => world.npcAnchor, maxDist: 26 };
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
    const lx = (_pv.x * 0.5 + 0.5) * w, ly = (-_pv.y * 0.5 + 0.5) * h;
    // 라벨 겹침 완화 — 이미 놓인 라벨과 너무 가까우면 잠시 숨김
    if (!it.always) {
      let clash = false;
      for (const q of placed) { if (Math.abs(q.x - lx) < 64 && Math.abs(q.y - ly) < 27) { clash = true; break; } }
      if (clash) { it.el.classList.add('nlabel--hidden'); continue; }
    }
    placed.push({ x: lx, y: ly });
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
        npcBubble.style.left = ((_pv.x * 0.5 + 0.5) * w).toFixed(1) + 'px';
        npcBubble.style.top = ((-_pv.y * 0.5 + 0.5) * h).toFixed(1) + 'px';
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
}
function closeSheet(id) {
  const sheet = $('#' + (id || currentSheet));
  if (sheet) sheet.hidden = true;
  if (!id || id === currentSheet) currentSheet = null;
  if (!currentSheet) { /* 다른 시트가 없으면 */ }
  for (const s of $$('.sheet')) if (!s.hidden) currentSheet = s.id;
}
function anySheetOpen() { return !!currentSheet; }
document.addEventListener('click', (e) => {
  const closer = e.target.closest('[data-close]');
  if (closer) { closeSheet(closer.getAttribute('data-close')); }
});

/* ══════════════ 추모칸(내 아이) 동기화 ══════════════ */
function myPet(slot) { return state.myPets.find((p) => Number(p.slot) === Number(slot)) || null; }
function petIdForSlot(slot) { return 'mine-' + slot; }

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
      const pairs = world.pairedById.get(id) || [world.plotsById[id]];
      for (const d of pairs) { if (d && d.pet) d.setPhotoDataUrl(url); }
      // 열려 있는 목록이 있으면 갱신
      if (currentSheet === 'petSheet' && petView.mode === 'list') renderPetSheet();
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
    const shortName = { hall2: '2관 온실 보타닉관', hall3: '3관 한옥 달빛관', hall4: '4관 구름 갤러리관', hall5: '5관 별빛 도서관관' }[hall.id];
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
  if (pet && url) return `<span class="slot-thumb"><img src="${url}" alt=""></span>`;
  if (pet) return `<span class="slot-thumb">${SPECIES[pet.species]?.emoji || '🐾'}</span>`;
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
        items.push(`
          <div class="slot-item">
            ${slotThumbHtml(slot)}
            <div class="slot-info">
              <div class="slot-name">${esc(pet.name)}</div>
              <div class="slot-meta">${bits.join(' · ')}<br>${esc(quote)}${(pet.phrase || pet.letter || '').length > 34 ? '…' : ''}</div>
            </div>
            <button type="button" class="slot-btn" data-edit-slot="${slot}">수정</button>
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
    const pet = { id, slot, name: name.slice(0, 12), species: f.species, birthday, crossed, letter, symbol: f.symbol || 'paw', phrase };
    const others = state.myPets.filter((p) => Number(p.slot) !== Number(slot));
    state.myPets = [...others, pet].sort((a, b) => a.slot - b.slot);
    saveState(state);
    // 사진 상태 즉시 반영 (저장은 뒤이어 비동기로)
    let needSavePhoto = false, needDeletePhoto = false;
    if (f.photoChanged) {
      if (f.photoRemoved || !f.photoUrl) { photoData.delete(id); needDeletePhoto = true; }
      else { photoData.set(id, f.photoUrl); needSavePhoto = true; }
    }
    syncPlots();
    if (needSavePhoto) await savePhoto(id, f.photoUrl);
    if (needDeletePhoto) await deletePhoto(id);
    const plot = world.plotsById['mine-' + slot];
    petView = { mode: 'list', slot: null, form: null };
    renderPetSheet(); 
    closeSheet('petSheet');
    chime('save'); vibrate(14);
    toast(`🌈 ${pet.name}의 추모칸이 완성되었어요! 정원에서 만나 보세요.`, 3200);
    world.burst('star', new THREE.Vector3(plot.pedestalTop.x, 1.2, plot.pedestalTop.z));
  });
  setTimeout(() => { const n = $('#pfName'); if (n && !existing) n.focus({ preventScroll: true }); }, 120);
}
async function openPetForm(slot) {
  const existing = myPet(slot);
  const id = petIdForSlot(slot);
  if (existing && !photoData.has(id)) {
    const url = await loadPhoto(id);
    if (url) photoData.set(id, url);
  }
  petView = { mode: 'form', slot, form: null };
  renderPetSheet();
  openSheet('petSheet');
}

/* ══════════════ 공양 (마음 전하기) ══════════════ */
let offerPlot = null;
function openOfferSheet(plot) {
  offerPlot = plot;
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
  const letter = (pet.letter || '').trim();
  $('#offerBody').innerHTML = `
    <div class="offer-pet">
      <span class="offer-pet-ico" aria-hidden="true">${sp.emoji}</span>
      <div><div class="offer-pet-name">${esc(pet.name)}</div><div class="offer-pet-meta">${bits.join(' · ')}</div></div>
    </div>
    ${letter ? `<div class="offer-letter"><b>💌 ${esc(pet.name)}에게 남긴 추모 편지</b>${esc(letter)}</div>` : ''}
    <p class="form-label" style="margin-bottom:8px">어떤 마음으로 다가갈까요?</p>
    <div class="offer-grid">
      ${OFFERS.map((o) => `
        <button type="button" class="offer-opt" data-offer="${o.id}">
          <span class="offer-ico" aria-hidden="true">${o.icon}</span>
          <span class="offer-name">${esc(o.name)}</span>
          <span class="offer-desc">${esc(o.desc)}</span>
          <span class="offer-price">${o.price.toLocaleString('ko-KR')}원<small>소액 공양 · 체험</small></span>
        </button>`).join('')}
    </div>
    ${plot.kind === 'mine' ? `<div class="offer-actions"><button type="button" class="mini-btn" id="offerEditBtn">✏️ 사진 · 추모 편지 수정하기</button></div>` : ''}
    <p class="sheet-note">프로토타입 체험 — 실제 결제는 이루어지지 않아요. 선택하시면 아이 곁으로 걸어가 마음을 올려요.</p>`;
  $('#offerBody').querySelectorAll('[data-offer]').forEach((b) => b.addEventListener('click', () => {
    const kind = b.getAttribute('data-offer');
    closeSheet('offerSheet');
    startOffering(plot, kind);
  }));
  const eb = $('#offerEditBtn');
  if (eb) eb.addEventListener('click', () => { closeSheet('offerSheet'); openPetForm(plot.slot); });
}
function startOffering(plot, kind) {
  if (autoWalk || guardian.isBusy() || !plot) return;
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
    if (p.kind === 'mine' && !p.pet) openPetForm(p.slot);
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
  if (!anySheetOpen() && !guardian.isBusy()) {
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

// 시점 회전 (캔버스 드래그)
let drag = { id: null, x: 0, y: 0 };
canvas.addEventListener('pointerdown', (e) => {
  if (!started || anySheetOpen()) return;
  drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  player.camYaw -= dx * 0.0048;
  player.camPitch = clamp(player.camPitch + dy * 0.0032, 0.1, 0.95);
});
const endDrag = (e) => { if (drag.id === e.pointerId) drag.id = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('wheel', (e) => {
  if (!started) return;
  e.preventDefault();
  player.camDist = clamp(player.camDist + e.deltaY * 0.004, 3.8, 9.8);
}, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
    if (e.code === 'Escape') e.target.blur();
    return;
  }
  keys.add(e.code);
  if (e.code === 'Escape') {
    if (currentSheet) closeSheet(currentSheet);
    else if (sitState) standUp(false);
    return;
  }
  if (!started) {
    if (e.code === 'Enter' && !$('#entryGate').hidden) { e.preventDefault(); $('#entryBtn').click(); }
    return;
  }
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
  // 소리
  const sb = $('#soundBtn');
  const syncSound = () => { sb.textContent = state.sound ? '🔊' : '🔇'; sb.setAttribute('aria-pressed', state.sound ? 'true' : 'false'); };
  syncSound();
  sb.addEventListener('click', () => { state.sound = !state.sound; saveState(state); syncSound(); music.setEnabled(state.sound); if (state.sound) { unlockMusic(); chime('click'); } toast(state.sound ? '🎵 은은한 배경음악을 켰어요' : '🔇 소리를 꺼 두었어요', 1700); });
  // 프롬프트
  $('#prompt').addEventListener('click', triggerPrompt);
  $('#btnSit').addEventListener('click', toggleSit);
  syncSitBtn();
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
function avatarSvg(st) {
  const hairCol = hexCss(st.hair), skin = hexCss(st.skin), card = hexCss(st.cardigan), cardD = hexCss(st.cardiganDark);
  const style = st.hairStyle;
  let hair = '';
  if (style === 'bob') hair = `<path d="M11 25c0-11 8-17 13-17s13 6 13 17c0 4-1 6-3 9V26c-3-4-16-4-20 0v8c-2-3-3-5-3-9z" fill="${hairCol}"/><path d="M14 25c2-8 7-11 10-11s8 3 10 11c-4-4-16-4-20 0z" fill="${hairCol}"/>`;
  else if (style === 'bun') hair = `<circle cx="24" cy="6.5" r="5" fill="${hairCol}"/><path d="M11 26c0-11 8-17 13-17s13 6 13 17c0 3-1 5-2 7 0-6-2-9-4-10-4 3-13 3-17 0-2 1-4 4-4 10-1-2-2-4-2-7z" fill="${hairCol}"/>`;
  else if (style === 'beret') hair = `<path d="M11 26c0-10 8-16 13-16s13 6 13 16c-5-5-17-5-21 0z" fill="${hairCol}"/><ellipse cx="25" cy="9" rx="14" ry="5.5" fill="${hexCss(0xe9a0a8)}" transform="rotate(-10 25 9)"/><circle cx="27" cy="4.5" r="1.6" fill="${hexCss(0xe9a0a8)}"/>`;
  else hair = `<path d="M11 26c0-11 8-17 13-17s13 6 13 17c-1-5-4-7-6-8-3 3-11 4-15 1-2 2-4 4-5 7z" fill="${hairCol}"/>`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M8 46c1-8 6-11 12-12h8c6 1 11 4 12 12z" fill="${card}"/>
    <path d="M19 34h10l-2 12h-6z" fill="${hexCss(st.shirt)}"/>
    <path d="M8 46c1-8 6-11 12-12" fill="none" stroke="${cardD}" stroke-width="1.6"/>
    <circle cx="24" cy="23" r="11.5" fill="${skin}"/>
    ${hair}
    <circle cx="19.6" cy="24" r="1.5" fill="#33241f"/><circle cx="28.4" cy="24" r="1.5" fill="#33241f"/>
    <circle cx="19.1" cy="23.4" r=".5" fill="#fff"/><circle cx="27.9" cy="23.4" r=".5" fill="#fff"/>
    <ellipse cx="16.2" cy="27.2" rx="2.1" ry="1.2" fill="#ff9b9b" opacity=".6"/><ellipse cx="31.8" cy="27.2" rx="2.1" ry="1.2" fill="#ff9b9b" opacity=".6"/>
    <path d="M21.6 28.2c1.2 1.6 3.6 1.6 4.8 0" fill="none" stroke="#9a4a44" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M32 10l1.2 2.6 2.8.4-2.1 2 .6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-2 2.8-.4z" fill="#ffd76a"/>
  </svg>`;
}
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
}
function enterGarden() {
  if (sitState) standUp(true, true);
  const nickEl = $('#nickInput');
  let nick = nickEl.value.trim().slice(0, 12);
  if (!nick) { nick = pick(NICK_PRESETS); nickEl.value = nick; }
  const prevAvatar = state.profile && state.profile.avatar;
  state.profile = { nick, avatar: entryAvatar };
  saveState(state);
  if (!guardian || prevAvatar !== entryAvatar) buildGuardian(entryAvatar);
  $('#entryGate').style.transition = 'opacity .4s ease';
  $('#entryGate').style.opacity = '0';
  setTimeout(() => { $('#entryGate').hidden = true; }, 400);
  $('#hud').hidden = false;
  started = true;
  unlockMusic();
  teleportTo(0, 14.8, Math.PI, 0, 0.36, 6.6, true);
  setZoneChip('🌸 입구 정원', true);
  chime('welcome');
  vibrate(16);
  toast(`환영해요, ${nick}님 🌈 별빛 정원이 활짝 열렸어요`, 3200);
  setTimeout(() => { if (started) toast('왼쪽 조이스틱으로 걸어가고, 화면을 드래그하면 둘러볼 수 있어요 🐾', 3600); }, 1800);
  setTimeout(() => { if (started && !npcLine) setNpcLine(NPC_GREETINGS[0], 7000); }, 1400);
  if (state.profile) playerLabel && (playerLabel.el.textContent = '🐾 ' + nick);
}

/* ══════════════ 메인 루프 ══════════════ */
let clockTime = 0, lastT = 0;
const _camTarget = new THREE.Vector3();
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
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
  const hall = started ? world.hallAt(player.x, player.z) : null;
  const inside = !!hall;
  const pitch = inside ? Math.min(player.camPitch, hall.camPitchMax || 0.34) : player.camPitch;
  const dist = inside ? Math.min(player.camDist, hall.camDistMax || 5.2) : player.camDist;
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
    updateCamera(dt);
    zoneCheckT += dt;
    if (zoneCheckT > 0.25) { zoneCheckT = 0; setZoneChip(zoneNameAt(player.x, player.z)); }
    updateInteraction();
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
    zone: zoneChipName, timeMode: state.timeMode, sheet: currentSheet, prompt: currentPrompt.text, promptVisible: !$('#prompt').hidden,
    sitting: !!sitState, sitLabel: sitState ? sitState.label : null, sitSpot: sitState ? [sitState.x, sitState.z] : null,
    sitMode: sitState ? (sitState.sitMode || 'chair') : null, seatH: sitState ? sitState.seatH : null, sitTrans: !!sitTrans,
    target: currentTarget ? (currentTarget.type === 'tree' ? 'tree' : currentTarget.plot.id) : null,
    myPets: state.myPets.map((p) => ({ slot: p.slot, name: p.name, species: p.species, hasPhoto: photoData.has(petIdForSlot(p.slot)) })),
    wishes: state.wishes.length, notes: state.notes.length, npcLine: npcLine,
    guardianAction: guardian ? guardian.getAction() : null, autoWalk: !!autoWalk,
    plots: world.plots.map((p) => ({ id: p.id, kind: p.kind, hasPet: !!p.pet, offerings: p.offerings.length, hasPhoto: !!(p.pet && photoData.has(p.id)) })),
    niches: world.niches.map((n) => ({ id: n.id, kind: n.kind, side: n.side, z: n.zc, hasPet: !!n.pet, offerings: n.offerings.length, hasPhoto: !!(n.pet && photoData.has(n.id)) })),
    insideHall: world.isInsideHall(player.x, player.z), hall: (world.hallAt(player.x, player.z) || {}).id || null,
    remind: $('#remindText') ? $('#remindText').textContent : '',
    photoCount: photoData.size
  }),
  teleport: (x, z, yaw, camYaw, camPitch, camDist) => { teleportTo(x, z, yaw, camYaw, camPitch, camDist, true); },
  camPose: (px, py, pz, tx, ty, tz) => { camOverride = px == null ? null : { pos: [px, py, pz], look: [tx, ty, tz] }; },
  setCam: (yaw, pitch, dist) => { if (yaw != null) player.camYaw = yaw; if (pitch != null) player.camPitch = pitch; if (dist != null) player.camDist = dist; snapCamera(); },
  setTime: (mode, instant = true) => { if (instant) { state.timeMode = mode; world.setTime(mode, true); } else world.setTime(mode, false); },
  setYaw: (yaw) => { player.yaw = yaw; if (guardian) guardian.group.rotation.y = yaw; },
  pause: (v) => { paused = !!v; },
  renderOnce: () => { world.update(0.016, clockTime); updateLabels(); renderer.render(world.scene, camera); },
  ctxLost: () => renderer.getContext().isContextLost(),
  hideAvatar: (h) => { if (guardian) guardian.group.visible = !h; },
  gotoZone: (id) => { const z = ZONES.find((q) => q.id === id); if (z) gotoZone(z); },
  snap: () => { snapCamera(); },
  world,
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures }),
  music: () => music.getState(),
  musicUnlock: () => { unlockMusic(); return music.getState(); },
  hallAt: () => { const h = world.hallAt(player.x, player.z); return h ? h.id : null; }
};

init();
