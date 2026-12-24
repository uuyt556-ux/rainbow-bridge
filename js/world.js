/* ============================================================
   별빛 무지개다리 — 3D 추모 정원 월드 (v1.2.4)
   무지개다리 · 별빛 연못 · 기억의 나무 광장 · 내/샘플 추모 정원
   별빛 추모관 5개관 (1관 + 2관 온실 · 3관 스타라이트 화이트관 · 4관 갤러리 · 5관 도서관)
   v1.2.4 — 추모칸 선반 좌표 수정(1관·정원 제단 포함) · 종합 안내판 재배치(3관 입구 기둥·가로등 겁침 해소)
   v1.2.3 — 꽃·간식·꾸미기 용품 20종(1,000~3,000원) 선반 배치
   v1.2.1 — 별빛 지기 루미 3D 모션(날갯짓·후광·기울기·호버링·발광 펄스·기쁨 한 바퀴)과
            기억의 나무 주변 유영 · 플레이어 곁 따라다니기(시선 보간 · 나무/충돌체 클램프)
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';
import {
  makeGlowTexture, makeDotTexture, makeStarTexture, makePetalTexture, makeHeartTexture, makeRingTexture,
  ParticlePool, noMip
} from './fx.js?v=1.2.5';
import {
  drawPetPortrait, drawFramePlaceholder, drawPlaque, drawSignBoard, drawNotesBoard, drawWelcomeSign, drawHallSign, drawGuideBoard, drawGalleryArt, drawPhotoIntoCtx,
  drawMiniCard, drawUrnPlate, roundRect, wrapText, hexCss, drawNichePhoto, drawNameTag
} from './art.js?v=1.2.5';
import { createProp, makeGlowSprite, fitToSlot } from './props.js?v=1.2.5';
import { buildNewHalls } from './halls.js?v=1.2.5';
import { createDecorItem } from './decor.js?v=1.2.5';
import { SAMPLE_PETS, WISH_COLORS, HALL_GUIDE } from './data.js?v=1.2.5';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

/* ── 시간대 프리셋 ── */
const PRESETS = {
  day: {
    skyTop: '#8fcbf3', skyMid: '#d7ecfb', skyBot: '#fff2e2', fog: '#eaf1f3', fogNear: 34, fogFar: 92,
    hemiSky: '#e4f1ff', hemiGround: '#ffe4cc', hemiInt: 1.12, dir: '#fff3d6', dirInt: 2.05, dirPos: [26, 42, 20],
    sunOp: 0.95, moonOp: 0, sunPos: [58, 88, -74], stars: 0, fireflies: 0, glow: 0.2, lantern: 0.5,
    rainbow: 0.55, pondE: 0.2, pondStars: 0.12, exposure: 1.02, starFruit: 0.4, indoor: 0.55, flowerGlow: 0.0
  },
  sunset: {
    skyTop: '#6558a6', skyMid: '#f08f7c', skyBot: '#ffe2a6', fog: '#efb99b', fogNear: 28, fogFar: 86,
    hemiSky: '#ffd6b8', hemiGround: '#a4808f', hemiInt: 0.9, dir: '#ffb070', dirInt: 1.9, dirPos: [-34, 12, -20],
    sunOp: 1, moonOp: 0, sunPos: [-50, 15, -106], stars: 0.42, fireflies: 0.45, glow: 0.7, lantern: 0.95,
    rainbow: 0.5, pondE: 0.34, pondStars: 0.62, exposure: 1.0, starFruit: 0.9, indoor: 0.85, flowerGlow: 0.34, flowerHue: 1
  },
  night: {
    skyTop: '#0c1135', skyMid: '#20275f', skyBot: '#4b4688', fog: '#262b5c', fogNear: 26, fogFar: 84,
    hemiSky: '#6f80d6', hemiGround: '#2d2e57', hemiInt: 0.68, dir: '#b9c8ff', dirInt: 1.0, dirPos: [-16, 30, -14],
    sunOp: 0, moonOp: 1, sunPos: [42, 68, -96], stars: 1, fireflies: 1, glow: 1.0, lantern: 1.25,
    rainbow: 0.3, pondE: 0.44, pondStars: 1, exposure: 0.98, starFruit: 1.35, indoor: 1.15, flowerGlow: 1.0, flowerHue: 2
  }
};
const COLOR_KEYS = ['skyTop', 'skyMid', 'skyBot', 'fog', 'hemiSky', 'hemiGround', 'dir'];
const NUM_KEYS = ['fogNear', 'fogFar', 'hemiInt', 'dirInt', 'sunOp', 'moonOp', 'stars', 'fireflies', 'glow', 'lantern', 'rainbow', 'pondE', 'pondStars', 'exposure', 'starFruit', 'indoor', 'flowerGlow', 'flowerHue'];
const VEC_KEYS = ['dirPos', 'sunPos'];

/* ── 다리 아치 높이 ── */
export const BRIDGE = { half: 7.0, height: 2.6, width: 3.0, corridor: 1.26 };
export function archH(z) {
  const zz = clamp(z, -BRIDGE.half, BRIDGE.half);
  return BRIDGE.height * 0.5 * (1 + Math.cos(Math.PI * zz / BRIDGE.half));
}

/* ── 길 (지면 그림 · 꽃 배치 · 충돌에 공용) ── */
const PATH_DISCS = [
  { x: 0, z: 14.6, r: 5.4 },
  { x: 0, z: -15.5, r: 7.2 },
  { x: -16, z: -2.0, r: 2.9 },
  { x: 16, z: -2.0, r: 2.9 },
  { x: 0, z: -46.2, r: 5.4 },
  { x: -24, z: -23.2, r: 3.2 },
  { x: 24, z: -23.2, r: 3.2 },
  { x: -13.5, z: -49.9, r: 3.0 },
  { x: 13.5, z: -49.9, r: 3.0 }
];
const PATH_SEGS = [
  { a: [0, 10.0], b: [0, 6.7], w: 1.9 },
  { a: [0, -6.7], b: [0, -9.1], w: 1.9 },
  { a: [-4.0, 12.6], b: [-11.0, 8.2], w: 1.5 },
  { a: [-11.0, 8.2], b: [-16, 3.2], w: 1.5 },
  { a: [-16, 3.2], b: [-16, -7.8], w: 1.9 },
  { a: [4.0, 12.6], b: [11.0, 8.2], w: 1.5 },
  { a: [11.0, 8.2], b: [16, 3.2], w: 1.5 },
  { a: [16, 3.2], b: [16, -7.8], w: 1.9 },
  { a: [0, -21.0], b: [0, -27.4], w: 1.7 },
  // 1관 옆으로 도는 길 → 북쪽 추모관 광장
  { a: [-7.6, -27.8], b: [-7.6, -42.6], w: 1.7 },
  { a: [-7.6, -42.6], b: [-4.2, -45.0], w: 1.7 },
  { a: [7.6, -27.8], b: [7.6, -42.6], w: 1.7 },
  { a: [7.6, -42.6], b: [4.2, -45.0], w: 1.7 },
  // 추모관 광장 → 4관 · 5관
  { a: [-4.0, -46.4], b: [-9.4, -49.8], w: 1.7 },
  { a: [-9.4, -49.8], b: [-13.5, -49.9], w: 1.7 },
  { a: [4.0, -46.4], b: [9.4, -49.8], w: 1.7 },
  { a: [9.4, -49.8], b: [13.5, -49.9], w: 1.7 },
  // 기억의 나무 광장 · 서쪽 길 → 2관
  { a: [-5.2, -17.6], b: [-15.4, -21.0], w: 1.7 },
  { a: [-15.4, -21.0], b: [-24, -23.2], w: 1.7 },
  { a: [-16, -7.8], b: [-19.6, -15.6], w: 1.6 },
  { a: [-19.6, -15.6], b: [-24, -23.2], w: 1.6 },
  // 기억의 나무 광장 · 동쪽 길 → 3관
  { a: [5.2, -17.6], b: [15.4, -21.0], w: 1.7 },
  { a: [15.4, -21.0], b: [24, -23.2], w: 1.7 },
  { a: [16, -7.8], b: [19.6, -15.6], w: 1.6 },
  { a: [19.6, -15.6], b: [24, -23.2], w: 1.6 }
];
function distSeg(px, pz, s) {
  const ax = s.a[0], az = s.a[1], bx = s.b[0], bz = s.b[1];
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = ((px - ax) * dx + (pz - az) * dz) / L2;
  t = clamp(t, 0, 1);
  const cx = ax + dx * t, cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}
function onPath(x, z, pad = 0) {
  for (const d of PATH_DISCS) if (Math.hypot(x - d.x, z - d.z) <= d.r + pad) return true;
  for (const s of PATH_SEGS) if (distSeg(x, z, s) <= s.w + pad) return true;
  if (Math.abs(x) <= 1.7 + pad && Math.abs(z) <= 7.6 + pad) return true;
  return false;
}

/* ── 추모칸 배치 ── */
const PLOT_DEFS = [
  { id: 'sample-0', kind: 'sample', x: -12.2, z: -4.6, dir: [-1, 0], pet: SAMPLE_PETS[0], defaultOffer: 'flower' },
  { id: 'sample-1', kind: 'sample', x: -12.2, z: 0.6, dir: [-1, 0], pet: SAMPLE_PETS[1], defaultOffer: 'snack' },
  { id: 'sample-2', kind: 'sample', x: -19.4, z: -4.6, dir: [1, 0], pet: SAMPLE_PETS[2] },
  { id: 'sample-3', kind: 'sample', x: -19.4, z: 0.6, dir: [1, 0], pet: SAMPLE_PETS[3], defaultOffer: 'flower' },
  { id: 'mine-0', kind: 'mine', x: 12.2, z: -4.6, dir: [1, 0], slot: 0 },
  { id: 'mine-1', kind: 'mine', x: 12.2, z: 0.6, dir: [1, 0], slot: 1 },
  { id: 'mine-2', kind: 'mine', x: 19.4, z: -4.6, dir: [-1, 0], slot: 2 },
  { id: 'premium-0', kind: 'premium', x: 19.4, z: 0.6, dir: [-1, 0], slot: -1 }
];

const LAMP_POS = [
  [2.9, 11.0], [-2.9, 11.0], [12.6, 9.6], [-12.6, 9.6],
  [13.4, 2.6], [18.6, 2.6], [-13.4, 2.6], [-18.6, 2.6],
  [13.4, -8.6], [18.6, -8.6], [-13.4, -8.6], [-18.6, -8.6],
  [2.9, -9.4], [-2.9, -9.4],
  // 추모관 단지 가로등
  [-8.9, -30.5], [8.9, -30.5], [-8.9, -39.8], [8.9, -39.8],
  [-2.9, -44.2], [2.9, -44.2], [-18.2, -22.3], [18.2, -22.3],
  [-11.0, -48.3], [11.0, -48.3]
];

/* 별빛 추모관 5개관 메타 (1관은 기존 그대로, 2~5관은 신규 대형 추모관 — 5관이 가장 크고 웅장한 시그니처)
   v1.1.2: baseDist(기본 카메라 거리·100%) 추가 · camDistMax(최대 축소 거리)를 넓혀 추모칸을 더 넓게 볼 수 있게 함
   — 실내 카메라는 camClamp(벽 안쪽 여유)로 항상 관 안에 머물러 벽을 뚫지 않음 */
const HALL_META = [
  { id: 'hall1', label: '1관', cx: 0, halfW: 5.0, zS: -27.05, zN: -41.05, H: 3.95, camPitchMax: 0.34, camDistMax: 6.2, baseDist: 4.9 },
  { id: 'hall2', label: '2관', cx: -24, halfW: 7.0, zS: -25.6, zN: -43.6, H: 5.0, camPitchMax: 0.4, camDistMax: 7.2, baseDist: 6.4 },
  { id: 'hall3', label: '3관', cx: 24, halfW: 7.0, zS: -25.6, zN: -43.6, H: 4.2, camPitchMax: 0.4, camDistMax: 7.0, baseDist: 6.4 },
  { id: 'hall4', label: '4관', cx: -13.5, halfW: 8.0, zS: -51.8, zN: -70.8, H: 6.6, camPitchMax: 0.44, camDistMax: 7.6, baseDist: 6.8 },
  { id: 'hall5', label: '5관', cx: 13.5, halfW: 9.5, zS: -51.8, zN: -75.8, H: 8.4, camPitchMax: 0.46, camDistMax: 8.6, baseDist: 7.4 }
];
const hallBox = (h) => ({ x0: h.cx - h.halfW - 0.05, x1: h.cx + h.halfW + 0.05, z0: h.zN - 0.05, z1: h.zS + 0.12 });
HALL_META.forEach((h) => { h.camClamp = { x0: h.cx - h.halfW + 0.55, x1: h.cx + h.halfW - 0.55, z0: h.zN + 0.42, z1: h.zS - 0.42, yMax: h.H - 0.45 }; });

export function createWorld({ renderer }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xeaf1f3, 34, 92);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);

  const glowTex = makeGlowTexture();
  const dotTex = makeDotTexture();
  const starTex = makeStarTexture();
  const petalTex = makePetalTexture();
  const heartTex = makeHeartTexture();
  const ringTex = makeRingTexture();

  const glows = [];        // { mat, base }  opacity = base * cur.glow
  const pools = [];        // { mat, base }
  const indoorGlows = [];  // 실내 조명 글로우 — opacity = base * cur.indoor
  const lanternMats = [];  // { mat, base }  emissiveIntensity = base * cur.lantern
  const flowerMats = [];   // { mat, base, night }  잔디·화단 들꽃 — 밤에 은은하게 발광
  let flowerHaloMat = null;
  const timeHooks = [];    // (mode) => void — 낮·노을·밤 모드가 바뀔 때 신규 추모관(2~5관) 창문 등에 전달
  let lastHookMode = null;
  const skyRainbowMats = []; // { mat, base }
  const interiorLights = [];
  const colliders = [];    // { x, z, r }
  const anim = [];         // update callbacks (dt, time)
  const genericCards = []; // v1.1.3 탭 확대용 일반(미니 카드) 추모칸 카드 — 1관 개별 메시 + 2~5관 InstancedMesh

  const regGlow = (sp, base) => { glows.push({ mat: sp.material, base }); return sp; };
  const regIndoorGlow = (sp, base) => { const rec = { mat: sp.material, base }; indoorGlows.push(rec); return rec; };
  const regLantern = (mat, base) => { lanternMats.push({ mat, base }); return mat; };
  const addCollider = (x, z, r) => colliders.push({ x, z, r });
  const isInsideHall = (x, z) => HALL_META.some((h) => { const b = hallBox(h); return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; });
  const hallAt = (x, z) => HALL_META.find((h) => { const b = hallBox(h); return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; }) || null;

  /* ══════════════ 하늘 · 별 · 해 · 달 ══════════════ */
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 16; skyCanvas.height = 512;
  const skyCtx = skyCanvas.getContext('2d');
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace; skyTex.generateMipmaps = false; skyTex.minFilter = THREE.LinearFilter;
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(170, 32, 24),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  skyMesh.renderOrder = -10;
  scene.add(skyMesh);

  // 별 (하늘 반구)
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  let srand = 12345;
  const rnd = () => { srand = (srand * 1664525 + 1013904223) >>> 0; return srand / 4294967296; };
  for (let i = 0; i < starCount; i++) {
    const az = rnd() * TAU, el = Math.asin(rnd() * 0.92 + 0.04);
    const r = 160;
    starPos[i * 3] = Math.cos(el) * Math.cos(az) * r;
    starPos[i * 3 + 1] = Math.sin(el) * r;
    starPos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * r;
    const tint = Math.random();
    const c = new THREE.Color(tint < 0.2 ? 0xfff0c8 : tint < 0.34 ? 0xcfe0ff : 0xffffff);
    starCol[i * 3] = c.r; starCol[i * 3 + 1] = c.g; starCol[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starsMat = new THREE.PointsMaterial({
    size: 2.6, sizeAttenuation: false, map: dotTex, vertexColors: true, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  });
  const starPoints = new THREE.Points(starGeo, starsMat);
  starPoints.frustumCulled = false; starPoints.renderOrder = -9;
  scene.add(starPoints);

  // 해 · 달
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffe1a8, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(7.5, 20, 14), sunMat);
  sunMesh.renderOrder = -8; scene.add(sunMesh);
  const sunGlow = makeGlowSprite(glowTex, 0xffc98a, 46, 0); sunGlow.renderOrder = -8; scene.add(sunGlow);

  const moonMat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0, fog: false, depthWrite: false });
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(6.2, 20, 14), moonMat);
  moonMesh.position.set(42, 68, -96); moonMesh.renderOrder = -8; scene.add(moonMesh);
  const moonGlow = makeGlowSprite(glowTex, 0xcfd8ff, 26, 0); moonGlow.position.copy(moonMesh.position); moonGlow.renderOrder = -8; scene.add(moonGlow);
  // 달 표면 음영
  const moonSpot = new THREE.Mesh(new THREE.CircleGeometry(1.9, 16), new THREE.MeshBasicMaterial({ color: 0xd9d2c0, transparent: true, opacity: 0.5, fog: false, depthWrite: false }));
  moonSpot.position.set(40.5, 70, -90.2); moonSpot.lookAt(0, 2, 0); scene.add(moonSpot);

  // 먼 하늘 무지개 (노을·낮에 은은하게)
  const rainbowCols = [0xff8f96, 0xffb276, 0xffde80, 0x9ee2a8, 0x88c8ff, 0x9e98f0, 0xd2a0f0];
  const skyRainbow = new THREE.Group(); skyRainbow.position.set(0, -6, -92); scene.add(skyRainbow);
  rainbowCols.forEach((c, i) => {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, fog: false, depthWrite: false });
    const tor = new THREE.Mesh(new THREE.TorusGeometry(40 - i * 0.95, 0.46, 6, 64, Math.PI), m);
    tor.renderOrder = -7;
    skyRainbow.add(tor);
    skyRainbowMats.push({ mat: m, base: i % 2 ? 0.85 : 1.0 });
  });

  /* ══════════════ 조명 ══════════════ */
  const hemi = new THREE.HemisphereLight(0xe4f1ff, 0xffe4cc, 1.1); scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff3d6, 2); dir.position.set(26, 42, 20); scene.add(dir);
  const amb = new THREE.AmbientLight(0xffe9d8, 0.25); scene.add(amb);

  /* ══════════════ 지면 ══════════════ */
  const GS = 2048, G_SIZE = 144, G_MINX = -72, G_MINZ = -92;
  const gcv = document.createElement('canvas'); gcv.width = GS; gcv.height = GS;
  const gctx = gcv.getContext('2d');
  const toG = (x, z) => [(x - G_MINX) / G_SIZE * GS, (z - G_MINZ) / G_SIZE * GS];
  const SC = GS / G_SIZE;
  (function paintGround() {
    const grd = gctx.createLinearGradient(0, 0, 0, GS);
    grd.addColorStop(0, '#a9d5a1'); grd.addColorStop(0.5, '#b3dca6'); grd.addColorStop(1, '#b9dfa9');
    gctx.fillStyle = grd; gctx.fillRect(0, 0, GS, GS);
    // 잔디 얼룩
    let r = 7;
    const rr = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
    for (let i = 0; i < 420; i++) {
      const x = rr() * GS, y = rr() * GS, rad = 40 + rr() * 150;
      const c = rr() < 0.5 ? 'rgba(196,229,178,0.22)' : 'rgba(143,196,145,0.20)';
      gctx.fillStyle = c; gctx.beginPath(); gctx.ellipse(x, y, rad, rad * 0.7, rr() * 3, 0, TAU); gctx.fill();
    }
    // 꽃 점묘 (잔디 위)
    for (let i = 0; i < 700; i++) {
      const x = rr() * GS, y = rr() * GS;
      const cols = ['rgba(255,255,255,0.5)', 'rgba(255,214,226,0.55)', 'rgba(255,238,170,0.55)', 'rgba(220,208,255,0.5)'];
      gctx.fillStyle = cols[Math.floor(rr() * cols.length)];
      gctx.beginPath(); gctx.arc(x, y, 1.6 + rr() * 2.4, 0, TAU); gctx.fill();
    }
    // 길 그리기 도우미
    const paintPath = (drawFn, widthM) => {
      gctx.lineCap = 'round'; gctx.lineJoin = 'round';
      gctx.strokeStyle = 'rgba(255,244,228,0.45)'; gctx.fillStyle = 'rgba(255,244,228,0.45)';
      gctx.lineWidth = (widthM + 0.55) * SC; drawFn(true);
      gctx.strokeStyle = '#f8e8d3'; gctx.fillStyle = '#f8e8d3';
      gctx.lineWidth = widthM * SC; drawFn(false);
    };
    // 원형 광장
    paintPath((halo) => {
      for (const d of PATH_DISCS) {
        const [cx, cy] = toG(d.x, d.z);
        gctx.beginPath(); gctx.arc(cx, cy, (d.r + (halo ? 0.27 : 0)) * SC, 0, TAU); gctx.fill();
      }
    }, 0.01);
    // 길 (원형 마감)
    paintPath(() => {
      for (const s of PATH_SEGS) {
        const [ax, ay] = toG(s.a[0], s.a[1]); const [bx, by] = toG(s.b[0], s.b[1]);
        gctx.beginPath(); gctx.moveTo(ax, ay); gctx.lineTo(bx, by); gctx.stroke();
        gctx.beginPath(); gctx.arc(ax, ay, s.w * SC / 2, 0, TAU); gctx.fill();
        gctx.beginPath(); gctx.arc(bx, by, s.w * SC / 2, 0, TAU); gctx.fill();
      }
      // 다리 남·북 연결
      const [bx0, by0] = toG(0, 6.9); gctx.beginPath(); gctx.arc(bx0, by0, 1.9 * SC, 0, TAU); gctx.fill();
      const [bx1, by1] = toG(0, -6.9); gctx.beginPath(); gctx.arc(bx1, by1, 1.9 * SC, 0, TAU); gctx.fill();
    }, 1.0);
    // 광장 무늬 (동심원 + 별)
    const ring = (cx, cz, radM, color, lw) => {
      const [x, y] = toG(cx, cz); gctx.strokeStyle = color; gctx.lineWidth = lw;
      gctx.beginPath(); gctx.arc(x, y, radM * SC, 0, TAU); gctx.stroke();
    };
    ring(0, 14.6, 4.4, 'rgba(214,180,150,0.55)', 4); ring(0, 14.6, 2.6, 'rgba(214,180,150,0.5)', 3);
    ring(0, 14.6, 0.8, 'rgba(255,255,255,0.6)', 3);
    ring(0, -15.5, 6.1, 'rgba(214,180,150,0.55)', 4); ring(0, -15.5, 4.2, 'rgba(214,180,150,0.45)', 3); ring(0, -15.5, 2.2, 'rgba(255,255,255,0.5)', 3);
    ring(-16, -2.0, 2.3, 'rgba(214,180,150,0.55)', 4); ring(16, -2.0, 2.3, 'rgba(214,180,150,0.55)', 4);
    // 추모관 광장 · 각 관 앞뜰 무늬
    ring(0, -46.2, 4.7, 'rgba(214,180,150,0.55)', 4); ring(0, -46.2, 2.9, 'rgba(214,180,150,0.45)', 3); ring(0, -46.2, 1.0, 'rgba(255,255,255,0.6)', 3);
    ring(-24, -23.2, 2.5, 'rgba(214,180,150,0.55)', 4); ring(24, -23.2, 2.5, 'rgba(214,180,150,0.55)', 4);
    ring(-13.5, -49.9, 2.4, 'rgba(214,180,150,0.55)', 4); ring(13.5, -49.9, 2.4, 'rgba(214,180,150,0.55)', 4);
    // 추모관 광장 별 무늬
    { const [px0, py0] = toG(0, -46.2);
      gctx.strokeStyle = 'rgba(255,246,230,0.75)'; gctx.lineWidth = 4; gctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rad = (i % 2 === 0 ? 1.7 : 0.75) * SC; const px = px0 + Math.cos(a) * rad, py = py0 + Math.sin(a) * rad; if (i === 0) gctx.moveTo(px, py); else gctx.lineTo(px, py); }
      gctx.closePath(); gctx.stroke(); }
    // 디딤돌 (길 위 작은 타원)
    for (const s of PATH_SEGS) {
      const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      const n = Math.floor(len / 0.85);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const x = lerp(s.a[0], s.b[0], t) + (rr() - 0.5) * s.w * 0.75;
        const z = lerp(s.a[1], s.b[1], t) + (rr() - 0.5) * s.w * 0.75;
        const [px, py] = toG(x, z);
        gctx.fillStyle = 'rgba(232,210,186,0.6)';
        gctx.beginPath(); gctx.ellipse(px, py, (0.22 + rr() * 0.08) * SC, (0.16 + rr() * 0.06) * SC, rr() * 3, 0, TAU); gctx.fill();
      }
    }
    // 입구 광장 중앙 별 무늬
    const [sx, sy] = toG(0, 14.6);
    gctx.strokeStyle = 'rgba(255,246,230,0.75)'; gctx.lineWidth = 5;
    gctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5; const rad = (i % 2 === 0 ? 1.6 : 0.7) * SC;
      const px = sx + Math.cos(a) * rad, py = sy + Math.sin(a) * rad;
      if (i === 0) gctx.moveTo(px, py); else gctx.lineTo(px, py);
    }
    gctx.closePath(); gctx.stroke();
  })();
  const groundTex = new THREE.CanvasTexture(gcv);
  groundTex.colorSpace = THREE.SRGBColorSpace; groundTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(G_SIZE, G_SIZE), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -16); scene.add(ground);
  const farGround = new THREE.Mesh(new THREE.CircleGeometry(190, 40), new THREE.MeshStandardMaterial({ color: 0x8fc38b, roughness: 1 }));
  farGround.rotation.x = -Math.PI / 2; farGround.position.y = -0.06; scene.add(farGround);

  /* ══════════════ 빛 웅덩이 · 글로우 헬퍼 ══════════════ */
  function addPool(x, z, r, color, base, y = 0.045) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({
      map: glowTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 3; scene.add(m);
    pools.push({ mat: m.material, base });
    return m;
  }
  function addGlow(x, y, z, color, scale, base) {
    const sp = makeGlowSprite(glowTex, color, scale, 0);
    sp.position.set(x, y, z); scene.add(sp); regGlow(sp, base); return sp;
  }

  /* ══════════════ 별빛 연못 ══════════════ */
  const pondGroup = new THREE.Group(); scene.add(pondGroup);
  const PRX = 9.2, PRZ = 6.3;
  const pondMat = new THREE.MeshStandardMaterial({
    color: 0x86cbe6, roughness: 0.18, metalness: 0.08, transparent: true, opacity: 0.93,
    emissive: 0x3b86b8, emissiveIntensity: 0.2
  });
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1, 64), pondMat);
  pond.rotation.x = -Math.PI / 2; pond.scale.set(PRX, PRZ, 1); pond.position.y = 0.035; pondGroup.add(pond);
  // 연못 안쪽 물결 띠
  const pondInnerMat = new THREE.MeshBasicMaterial({ color: 0xc9ecfa, transparent: true, opacity: 0.22, depthWrite: false });
  for (const [sx, sz, op] of [[0.78, 0.74, 0.18], [0.52, 0.46, 0.14], [0.26, 0.2, 0.1]]) {
    const ringM = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.0, 64), pondInnerMat.clone());
    ringM.material.opacity = op; ringM.rotation.x = -Math.PI / 2; ringM.scale.set(PRX * sx, PRZ * sz, 1); ringM.position.y = 0.045; pondGroup.add(ringM);
  }
  // 물결 이펙트 (잔잔한 원)
  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const rp = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    rp.rotation.x = -Math.PI / 2; rp.position.set((i - 1) * 3.2, 0.055, 1.4 - i * 1.1); pondGroup.add(rp);
    ripples.push({ mesh: rp, phase: i * 2.1 });
  }
  // 연못 둘레 돌 + 수초
  const stoneGeo = new THREE.IcosahedronGeometry(0.42, 1);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const stoneCount = 54;
  const stoneInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  const dummy = new THREE.Object3D();
  const stoneCols = [0xe9dccb, 0xdcc9b8, 0xf2e6d8, 0xd6c8c2, 0xe4d2c2];
  for (let i = 0; i < stoneCount; i++) {
    const a = (i / stoneCount) * TAU;
    const rr2 = 1.045 + (i % 3) * 0.035;
    const x = Math.cos(a) * PRX * rr2 * 1.02, z = Math.sin(a) * PRZ * rr2 * 1.02;
    dummy.position.set(x, 0.1, z);
    dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    const s = 0.75 + rnd() * 0.6;
    dummy.scale.set(s * 1.25, s * 0.62, s);
    dummy.updateMatrix();
    stoneInst.setMatrixAt(i, dummy.matrix);
    stoneInst.setColorAt(i, new THREE.Color(stoneCols[i % stoneCols.length]));
  }
  stoneInst.instanceMatrix.needsUpdate = true; if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
  pondGroup.add(stoneInst);
  // 연잎 · 연꽃
  const padMat = new THREE.MeshStandardMaterial({ color: 0x86cf9d, roughness: 0.8, emissive: 0x1f5a3a, emissiveIntensity: 0.08, side: THREE.DoubleSide });
  const padPos = [[-5.4, 2.4, 0.8], [-4.3, 3.6, 0.6], [5.1, 2.7, 0.9], [6.2, 1.3, 0.55], [-6.3, -2.4, 0.7], [5.6, -3.2, 0.65], [3.3, 4.4, 0.5], [-2.6, 4.7, 0.5]];
  padPos.forEach(([x, z, s]) => {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.55, 18, 0.25, TAU - 0.5), padMat);
    pad.rotation.x = -Math.PI / 2; pad.rotation.z = rnd() * TAU; pad.position.set(x, 0.06, z); pad.scale.setScalar(s * 1.2); pondGroup.add(pad);
  });
  // 연꽃 몇 송이
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xffc6d8, roughness: 0.6, emissive: 0xff8fb0, emissiveIntensity: 0.18 });
  for (const [x, z] of [[-4.9, 3.0], [5.8, 2.0], [-6.0, -2.0]]) {
    const lot = new THREE.Group(); lot.position.set(x, 0.1, z);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lotusMat);
      p.position.set(Math.cos(a) * 0.12, 0.08, Math.sin(a) * 0.12); p.scale.set(1, 0.55, 0.65); p.rotation.y = -a; p.rotation.z = 0.5;
      lot.add(p);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc24a, emissiveIntensity: 0.5, roughness: 0.5 }));
    core.position.y = 0.11; lot.add(core); pondGroup.add(lot);
  }
  // 연못에 비친 별빛
  const psCount = 34;
  const psPos = new Float32Array(psCount * 3);
  for (let i = 0; i < psCount; i++) {
    const a = rnd() * TAU, rr3 = Math.sqrt(rnd()) * 0.88;
    let x = Math.cos(a) * PRX * rr3, z = Math.sin(a) * PRZ * rr3;
    if (Math.abs(x) < 1.9) x += x < 0 ? -1.9 : 1.9;
    psPos[i * 3] = x; psPos[i * 3 + 1] = 0.07; psPos[i * 3 + 2] = z;
  }
  const psGeo = new THREE.BufferGeometry(); psGeo.setAttribute('position', new THREE.BufferAttribute(psPos, 3));
  const pondStarsMat = new THREE.PointsMaterial({ size: 0.24, map: starTex, color: 0xfff1b8, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pondStars = new THREE.Points(psGeo, pondStarsMat); pondStars.renderOrder = 6; pondGroup.add(pondStars);
  // 연못 위 별빛 등불 (둥실)
  const floatLanterns = [];
  const flPos = [[-5.6, 1.3], [-4.1, -2.6], [5.4, 1.8], [4.6, -2.9], [-2.6, 3.6], [2.8, 3.8], [-6.4, -1.2], [6.6, -1.0]];
  flPos.forEach(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0.09, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.1, 10), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffd6e0 : 0xfff0d8, roughness: 0.8 }));
    base.position.y = 0.05; g.add(base);
    for (let p = 0; p < 6; p++) {
      const a = (p / 6) * TAU;
      const pet = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffc4d6 : 0xffe3b8, roughness: 0.7, emissive: 0xffb0c8, emissiveIntensity: 0.15 }));
      pet.position.set(Math.cos(a) * 0.2, 0.13, Math.sin(a) * 0.2); pet.scale.set(1, 0.6, 0.8); pet.rotation.y = -a; g.add(pet);
    }
    const coreMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffcf70, emissiveIntensity: 0.6, roughness: 0.5 }), 1.25);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), coreMat); core.position.y = 0.2; g.add(core);
    const sp = makeGlowSprite(glowTex, 0xffd27a, 1.7, 0); sp.position.y = 0.24; g.add(sp); regGlow(sp, 0.75);
    pondGroup.add(g);
    floatLanterns.push({ g, baseY: 0.09, phase: rnd() * TAU, core });
    addPool(x, z, 2.1, 0xffd27a, 0.5, 0.07);
  });
  addPool(0, 0, 9.5, 0x7fb8ee, 0.18, 0.05);

  /* ══════════════ 무지개다리 ══════════════ */
  const bridgeGroup = new THREE.Group(); scene.add(bridgeGroup);
  (function buildBridge() {
    const HALF = BRIDGE.half, W = BRIDGE.width;
    const N = 36, stripes = 7, cols = stripes * 2;
    const pos = [], col = [], idx = [];
    const cTmp = new THREE.Color();
    const palette = [0xff9a9e, 0xffb98a, 0xffe08a, 0xb8e6a8, 0xa8d8ff, 0xb9b4f0, 0xe0b0ef];
    for (let i = 0; i <= N; i++) {
      const z = HALF - (i / N) * 2 * HALF;
      const y = archH(z) + 0.085;
      for (let j = 0; j < cols; j++) {
        const s = Math.floor(j / 2);
        const edge = (j % 2 === 0) ? s / stripes : (s + 1) / stripes;
        const x = -W / 2 + edge * W;
        pos.push(x, y, z);
        cTmp.setHex(palette[s]); col.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j, b = a + 1, c = (i + 1) * cols + j, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const deckMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide, emissive: 0x8a70a8, emissiveIntensity: 0.06 });
    const deck = new THREE.Mesh(geo, deckMat); bridgeGroup.add(deck);

    // 옆 빔 (커브 튜브)
    const makeCurvePts = (xC, yOff) => {
      const pts = []; for (let i = 0; i <= 28; i++) { const z = HALF - (i / 28) * 2 * HALF; pts.push(new THREE.Vector3(xC, archH(z) + yOff, z)); }
      return new THREE.CatmullRomCurve3(pts);
    };
    const beamMat = new THREE.MeshStandardMaterial({ color: 0xfff1de, roughness: 0.75 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xffe2a8, roughness: 0.55, emissive: 0x7a5210, emissiveIntensity: 0.15 });
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.TubeGeometry(makeCurvePts(sx * (W / 2 - 0.04), 0.02), 36, 0.12, 8, false), beamMat);
      bridgeGroup.add(beam);
      const top = new THREE.Mesh(new THREE.TubeGeometry(makeCurvePts(sx * (W / 2 - 0.04), 0.86), 40, 0.055, 8, false), railMat);
      bridgeGroup.add(top);
      const mid = new THREE.Mesh(new THREE.TubeGeometry(makeCurvePts(sx * (W / 2 - 0.04), 0.48), 40, 0.032, 6, false), railMat);
      bridgeGroup.add(mid);
    }
    // 기둥 + 별빛 램프
    const postMat = new THREE.MeshStandardMaterial({ color: 0xfff3e2, roughness: 0.7 });
    const lampMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffcc6a, emissiveIntensity: 0.7, roughness: 0.4 }), 1.35);
    [-6.3, -4.2, -2.1, 0, 2.1, 4.2, 6.3].forEach((z, i) => {
      for (const sx of [-1, 1]) {
        const x = sx * (W / 2 - 0.05);
        const y0 = archH(z) + 0.1;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.86, 8), postMat);
        post.position.set(x, y0 + 0.43, z); bridgeGroup.add(post);
        if (i % 2 === 0) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), lampMat);
          orb.position.set(x, y0 + 0.98, z); bridgeGroup.add(orb);
          const sp = makeGlowSprite(glowTex, 0xffd88a, 1.5, 0); sp.position.set(x, y0 + 0.98, z); bridgeGroup.add(sp); regGlow(sp, 0.85);
        }
      }
    });
    // 구름 (다리 양 끝)
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xbfc8ff, emissiveIntensity: 0.05 });
    const addCloud = (cx, cy, cz, s) => {
      const g = new THREE.Group();
      [[0, 0, 0, 0.62], [0.55, 0.1, 0.05, 0.52], [-0.55, 0.05, -0.04, 0.5], [1.0, -0.06, 0, 0.38], [-1.0, -0.04, 0.02, 0.36], [0.2, 0.32, -0.05, 0.4], [-0.25, 0.28, 0.06, 0.38]].forEach(([x, y, z, r]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), cloudMat);
        m.position.set(x, y, z); m.scale.z = 0.8; g.add(m);
      });
      g.position.set(cx, cy, cz); g.scale.setScalar(s); bridgeGroup.add(g); return g;
    };
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const c = addCloud(sx * 3.3, 0.5, sz * 7.9, 0.92);
        c.userData.phase = sx * 1.3 + sz;
      }
    }
  })();

  /* ══════════════ 기억의 나무 & 광장 ══════════════ */
  const TREE = { x: 0, z: -19.5 };
  const treeGroup = new THREE.Group(); treeGroup.position.set(TREE.x, 0, TREE.z); scene.add(treeGroup);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8d6248, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.55, 6.4, 14), trunkMat);
  trunk.position.y = 3.2; treeGroup.add(trunk);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    const root = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), trunkMat);
    root.position.set(Math.cos(a) * 1.3, 0.2, Math.sin(a) * 1.3); root.scale.set(1.0, 0.45, 0.7); root.rotation.y = -a; treeGroup.add(root);
  }
  const branchMat = new THREE.MeshStandardMaterial({ color: 0x835a42, roughness: 0.95 });
  [[-0.9, 0.2, 0], [0.9, -0.1, 1], [0.2, 0.9, 2], [-0.3, -0.8, 3], [0.7, 0.5, 4]].forEach(([dx, dz, i], k) => {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.44, 3.8, 8), branchMat);
    br.position.set(dx * 2.2, 5.6, dz * 2.2);
    br.rotation.set(dz * 0.85, 0, -dx * 0.85);
    treeGroup.add(br);
  });
  const canopyDefs = [
    [0, 9.7, 0, 3.3, 0x9fd6a4], [-4.2, 8.5, 0.6, 2.7, 0x8fcfa8], [4.3, 8.6, -0.4, 2.8, 0x9fd6a4],
    [-2.4, 8.1, -2.6, 2.3, 0xffd0dc], [2.7, 8.0, 2.5, 2.4, 0xc3e6c0], [0.6, 7.7, -3.6, 2.2, 0x8fcfa8],
    [-5.2, 7.3, -2.0, 1.9, 0xb7dfb2], [5.1, 7.4, 2.2, 1.9, 0xffd0dc], [-0.6, 11.6, 0.5, 2.3, 0xb2e0b4],
    [1.8, 7.1, 3.9, 1.8, 0x9fd6a4], [-2.2, 7.0, 3.6, 1.8, 0x8fcfa8]
  ];
  const canopyMats = [];
  canopyDefs.forEach(([x, y, z, r, c]) => {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, emissive: c, emissiveIntensity: 0.04 });
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m);
    s.position.set(x, y, z); s.scale.y = 0.86; treeGroup.add(s); canopyMats.push(m);
  });
  // 별 열매
  const fruitMat = new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.35, emissive: 0xffc24a, emissiveIntensity: 0.6 });
  const fruitCount = 56;
  const fruitInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.15, 0), fruitMat, fruitCount);
  const fcol = new THREE.Color();
  for (let i = 0; i < fruitCount; i++) {
    const cd = canopyDefs[i % canopyDefs.length];
    const a = rnd() * TAU, el = Math.acos(1 - rnd() * 1.1);
    dummy.position.set(cd[0] + Math.sin(el) * Math.cos(a) * cd[3] * 0.98, cd[1] + Math.cos(el) * cd[3] * 0.84, cd[2] + Math.sin(el) * Math.sin(a) * cd[3] * 0.98);
    dummy.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    const sc = 0.7 + rnd() * 0.8; dummy.scale.setScalar(sc); dummy.updateMatrix();
    fruitInst.setMatrixAt(i, dummy.matrix);
    fcol.setHex(i % 4 === 0 ? 0xffd6e6 : 0xffe08a); fruitInst.setColorAt(i, fcol);
    if (i % 6 === 0) {
      const sp = makeGlowSprite(glowTex, 0xffd88a, 1.2, 0);
      sp.position.set(dummy.position.x + TREE.x, dummy.position.y, dummy.position.z + TREE.z);
      scene.add(sp); regGlow(sp, 0.6);
    }
  }
  fruitInst.instanceMatrix.needsUpdate = true; if (fruitInst.instanceColor) fruitInst.instanceColor.needsUpdate = true;
  treeGroup.add(fruitInst);
  // 나무 밑 화단 링
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.34, 10, 36), new THREE.MeshStandardMaterial({ color: 0xf1e2cf, roughness: 0.9 }));
  baseRing.rotation.x = Math.PI / 2; baseRing.position.y = 0.22; treeGroup.add(baseRing);
  const baseSoil = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.24, 28), new THREE.MeshStandardMaterial({ color: 0x7d5f4c, roughness: 1 }));
  baseSoil.position.y = 0.12; treeGroup.add(baseSoil);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const fm = new THREE.MeshStandardMaterial({ color: [0xffb3c6, 0xfff0d0, 0xd8c8ff, 0xffd6a0][i % 4], roughness: 0.7, emissive: [0xffb3c6, 0xfff0d0, 0xd8c8ff, 0xffd6a0][i % 4], emissiveIntensity: 0.05 });
    flowerMats.push({ mat: fm, night: 1.8 });
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), fm);
    fl.position.set(Math.cos(a) * 1.9, 0.42, Math.sin(a) * 1.9); treeGroup.add(fl);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.22, 5), new THREE.MeshStandardMaterial({ color: 0x6aa872, roughness: 0.9 }));
    stem.position.set(Math.cos(a) * 1.9, 0.3, Math.sin(a) * 1.9); treeGroup.add(stem);
  }
  addCollider(TREE.x, TREE.z, 1.6);

  // 걸려 있는 소원등 · 리본
  const LANTERN_ANCHORS = [
    [-4.3, 6.4, 1.5], [4.1, 6.5, 1.6], [-2.5, 6.1, 3.0], [2.8, 6.3, 2.9], [0.2, 6.0, 3.4],
    [-5.3, 6.6, 0.2], [5.2, 6.6, 0.1], [-1.4, 6.7, 3.2], [1.6, 6.6, 3.2], [3.9, 6.2, -0.4], [-3.8, 6.2, -0.5]
  ];
  const wishLanterns = [];
  function buildHangLantern(anchor, colorHex, stringLen = 0.6, scale = 1) {
    const g = new THREE.Group(); g.position.set(anchor[0], anchor[1], anchor[2]);
    const strMat = new THREE.MeshStandardMaterial({ color: 0xd9c2a8, roughness: 0.9 });
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, stringLen, 5), strMat);
    s.position.y = -stringLen / 2; g.add(s);
    const lm = regLantern(new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.45), emissive: colorHex, emissiveIntensity: 0.8, roughness: 0.5 }), 1.3);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17 * scale, 12, 10), lm);
    body.position.y = -stringLen - 0.18 * scale; body.scale.set(1, 1.16, 1); g.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.085 * scale, 0.045 * scale, 10), new THREE.MeshStandardMaterial({ color: 0xffd47a, roughness: 0.4, metalness: 0.4 }));
    cap.position.y = -stringLen + 0.0; g.add(cap);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale, 0.5 * scale, 0.012), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.8 }));
    rib.position.set(0.02, -stringLen - 0.48 * scale, 0.0); rib.rotation.z = 0.08; g.add(rib);
    const sp = makeGlowSprite(glowTex, colorHex, 1.35 * scale, 0); sp.position.y = body.position.y; g.add(sp); regGlow(sp, 0.7);
    g.userData.phase = rnd() * TAU;
    return g;
  }
  [0, 1, 2, 3, 4, 5, 6, 7].forEach((n) => {
    const col = WISH_COLORS[n % WISH_COLORS.length].three;
    const g = buildHangLantern(LANTERN_ANCHORS[n], col, 0.55 + (n % 3) * 0.12, 1);
    treeGroup.add(g); wishLanterns.push(g);
  });
  function addWishLantern(wish) {
    const n = wishLanterns.length;
    const anchor = LANTERN_ANCHORS[n % LANTERN_ANCHORS.length];
    const off = [(n % 3 - 1) * 0.35, 0, ((n % 2) ? 0.25 : -0.2)];
    const c = WISH_COLORS.find((w) => w.key === wish.color) || WISH_COLORS[0];
    const g = buildHangLantern([anchor[0] + off[0], anchor[1] - 0.1, anchor[2] + off[2]], c.three, 0.5 + (n % 3) * 0.1, 1);
    treeGroup.add(g); wishLanterns.push(g);
    g.scale.setScalar(0.01);
    g.userData.pop = 0; // 등장 애니메이션
    return g;
  }

  // 게시판 (기억의 나무 광장의 위로 한마디)
  const boards = [];
  function makeBoard(x, z, title) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98b62, roughness: 0.85 });
    for (const sx of [-1.04, 1.04]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.1, 8), wood);
      post.position.set(sx, 1.05, -0.02); g.add(post); // 글씨판 바깥 양옆 — 앞면 글자를 가리지 않도록
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.16, 1.4, 0.1), new THREE.MeshStandardMaterial({ color: 0xf1d8b8, roughness: 0.8 }));
    frame.position.set(0, 1.58, -0.02); g.add(frame);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.12, 0.26), new THREE.MeshStandardMaterial({ color: 0xc99a6b, roughness: 0.85 }));
    cap.position.set(0, 2.33, 0); g.add(cap);
    const cv = document.createElement('canvas');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.24), mat);
    face.position.set(0, 1.58, 0.036); g.add(face);
    // 양면 안내판 — 뒤에서 바라봐도 글자가 바로 보이게 뒷면 글씨판 추가
    const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.24), mat);
    faceBack.position.set(0, 1.58, -0.076); faceBack.rotation.y = Math.PI; g.add(faceBack);
    // 작은 램프
    const lampMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffcc6a, emissiveIntensity: 0.6, roughness: 0.4 }), 1.2);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), lampMat); lamp.position.set(0, 2.5, 0.08); g.add(lamp);
    const sp = makeGlowSprite(glowTex, 0xffd88a, 1.1, 0); sp.position.copy(lamp.position); g.add(sp); regGlow(sp, 0.7);
    scene.add(g);
    addCollider(x, z, 0.95);
    const b = { g, cv, tex, title, update(notes) { drawNotesBoard(cv, notes, title, 768); tex.needsUpdate = true; } };
    boards.push(b); return b;
  }
  const boardA = makeBoard(-3.7, -11.9, '보호자들의 위로 한마디');
  const boardB = makeBoard(3.7, -11.9, '기억의 나무 아래에서');
  function refreshBoards(notes) {
    boardA.update(notes.slice(0, 4)); boardB.update(notes.slice(4, 8));
  }

  // 정원 종합 안내판 (별빛 추모관 1~5관 · 정원 구역) — 양면
  const GUIDE_OUTDOOR = [
    { name: '무지개다리', desc: '일곱 빛깔 아치 다리', color: '#ff9a9e' },
    { name: '별빛 연못', desc: '별빛 등불이 떠다니는 연못', color: '#8fb8e8' },
    { name: '기억의 나무 광장', desc: '소원등 · 위로 한마디', color: '#9fd6a4' },
    { name: '내 아이 추모 정원', desc: '우리 아이 추모칸', color: '#f0a896' },
    { name: '샘플 추모 정원', desc: '다른 보호자들의 기억', color: '#c6b4ef' }
  ];
  const guideBoards = [];
  function makeGuideBoard(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const wood = new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.85 });
    const woodD = new THREE.MeshStandardMaterial({ color: 0xc99a6b, roughness: 0.85 });
    // (v1.1.1) 게시판을 아바타 키(1.8m)보다 높이 올려(하단 2.18m) 가까이 서도 제목·항목이 가리지 않게 함
    const B_Y = 3.12;
    // 기둥을 글씨판 바깥 양옆(±1.32)으로 옮겨 앞면·뒷면 어느 쪽에서도 글자를 가리지 않게 한다 (기존 ±1.05는 안내판 앞으로 기둥이 튀어나와 양쪽 글자를 가렸다)
    for (const sx of [-1.32, 1.32]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 4.1, 8), wood);
      post.position.set(sx, 2.05, 0); g.add(post);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.88, 0.1), new THREE.MeshStandardMaterial({ color: 0xf6e3c8, roughness: 0.8 }));
    frame.position.set(0, B_Y, -0.02); g.add(frame);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.14, 0.3), woodD); cap.position.set(0, B_Y + 1.0, 0); g.add(cap);
    const cv = document.createElement('canvas');
    drawGuideBoard(cv, {
      title: '별빛 무지개다리 안내',
      outdoor: GUIDE_OUTDOOR,
      halls: HALL_GUIDE.map((h) => ({ badge: h.badge, name: h.name, desc: h.desc, color: h.color }))
    }, 1024);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.2 });
    // 앞면: 오른쪽에서 읽힘. 뒷면: Y 180° 회전한 별도 판 → 뒤에서 봐도 글씨가 좌우 반전되지 않는다.
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 1.69), mat); face.position.set(0, B_Y + 0.02, 0.034); g.add(face);
    const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 1.69), mat); faceBack.position.set(0, B_Y + 0.02, -0.074); faceBack.rotation.y = Math.PI; g.add(faceBack);
    const lampMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffcc6a, emissiveIntensity: 0.6, roughness: 0.4 }), 1.2);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), lampMat); lamp.position.set(0, B_Y + 1.2, 0.06); g.add(lamp);
    const sp = makeGlowSprite(glowTex, 0xffd88a, 1.3, 0); sp.position.copy(lamp.position); g.add(sp); regGlow(sp, 0.7);
    scene.add(g); addCollider(x, z, 1.35); guideBoards.push({ g, x, z, ry }); return g;
  }
  /* v1.2.4 안내판 재배치 — 사용자 제보: 3관 입구 안내판이 흰 기둥을 관통하고 가로등이 왼쪽 글자를 가림.
     · 3관 앞뜰 안내판: 입구 기둥·현판·처마(기단 z≥-23.3) 밖, 두 갈래 길 사이 분기점 잔디로 이동하고
       3관 입구·광장 쪽을 바라보게(ry 2.19) 부려 보호자가 입구에 서서 바로 읽을 수 있게 함 (기둥·가로등과 2.7m 이상 여유).
     · 입구 정원 안내판: 오른쪽 가로등(2.9,11.0)과 길 모서리에서 떨어져 별빛 연못 북동쪽 잔디로 이동·
       입구 광장과 정문 쪽을 바라보게(ry -0.74) 바꿈.
     · 추모관 단지 광장 안내판: 광장 테두리와 살짝 겹치던 것을 0.5m 뒤로 물림 (4관·5관 사이 중앙). */
  makeGuideBoard(6.4, 7.6, -0.74);     // 입구 정원 — 연못 북동쪽 잔디, 입구 광장 쪽을 바라봄
  makeGuideBoard(-2.2, -52.0, 0.36);   // 추모관 단지 광장 (4관·5관 사이)
  makeGuideBoard(17.6, -18.2, 2.19);   // 3관 앞뜰 분기점 — 3관 입구·광장 쪽을 바라봄


  // 벤치
  function makeBench(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const wood = new THREE.MeshStandardMaterial({ color: 0xd2a473, roughness: 0.85 });
    const white = new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.8 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.55), wood); seat.position.set(0, 0.46, 0); g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.08), wood); back.position.set(0, 0.82, -0.28); back.rotation.x = -0.12; g.add(back);
    for (const sx of [-0.72, 0.72]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.5), white); leg.position.set(sx, 0.23, 0); g.add(leg); }
    scene.add(g); addCollider(x, z, 0.95); return g;
  }
  makeBench(-5.7, -13.8, Math.atan2(0 - -5.7, -15.5 - -13.8));
  makeBench(5.7, -13.8, Math.atan2(0 - 5.7, -15.5 - -13.8));

  // 별빛 지기 루미 (NPC) — v1.2.1 3D 모션(날개·후광·기울기·호버링·발광) · 기억의 나무 주변 유영/따라다니기
  const npc = new THREE.Group(); npc.position.set(2.7, 1.2, -15.2); npc.rotation.order = 'YXZ'; scene.add(npc);
  const lumi = {
    x: 2.7, z: -15.2, y: 1.2, yaw: 0.2, roll: 0, pitch: 0, speed: 0,
    orbitA: Math.atan2(-15.2 - TREE.z, 2.7 - TREE.x), orbitDir: 1,
    followW: 0, joyT: -1, joyDur: 1.7, joyKind: '', sparkT: 1.4,
    haloSpin: 0
  };
  const npcParts = { bodyMat: null, body: null, wings: [], halo: null, ringMat: null, glow: null, groundGlow: null };
  {
    const bodyMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc24a, emissiveIntensity: 0.9, roughness: 0.35 }), 1.2);
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.27, 0), bodyMat); body.scale.set(1, 1.25, 1); npc.add(body);
    npcParts.body = body; npcParts.bodyMat = bodyMat;
    // 천사 링(후광) — 살짝 기울어진 링을 그룹으로 감싸 미세 회전(세차)·기울기·상하 호흡
    const halo = new THREE.Group(); halo.position.y = 0.44; npc.add(halo);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe08a, emissiveIntensity: 0.9, roughness: 0.4 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.032, 8, 20), ringMat);
    ring.rotation.x = Math.PI / 2 + 0.2; ring.rotation.z = 0.12; halo.add(ring);
    // 링 위 작은 별 장식 2개 — 회전이 눈에 보이도록
    for (const a of [0, Math.PI]) {
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffe08a, emissiveIntensity: 1.1, roughness: 0.3 }));
      bead.position.set(Math.cos(a) * 0.2, 0.0, Math.sin(a) * 0.2); ring.add(bead);
    }
    npcParts.halo = halo; npcParts.ringMat = ringMat;
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.3 }));
      eye.position.set(s * 0.085, 0.0, 0.235); npc.add(eye);
      // 날개 — 어깨 피벗에서 펄럭이도록 그룹으로 감쌈
      const pivot = new THREE.Group(); pivot.position.set(s * 0.2, 0.05, -0.02); npc.add(pivot);
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfe6ff, emissiveIntensity: 0.4, transparent: true, opacity: 0.85, roughness: 0.6 }));
      wing.position.set(s * 0.14, 0, 0); wing.scale.set(1.25, 0.7, 0.22); wing.rotation.z = s * 0.5; pivot.add(wing);
      npcParts.wings.push({ pivot, wing, side: s, baseY: 0.05 });
      const ch = new THREE.Mesh(new THREE.CircleGeometry(0.042, 10), new THREE.MeshBasicMaterial({ color: 0xffa3a3, transparent: true, opacity: 0.6, depthWrite: false }));
      ch.position.set(s * 0.145, -0.085, 0.205); ch.rotation.y = s * 0.6; npc.add(ch);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12, Math.PI), new THREE.MeshBasicMaterial({ color: 0x8a4a3a }));
    smile.position.set(0, -0.07, 0.245); smile.rotation.z = Math.PI; npc.add(smile);
    // 별빛 후광 — 등록 글로우와 별개로 opacity·scale을 직접 펄스
    const sp = makeGlowSprite(glowTex, 0xffe08a, 2.0, 0.32); npc.add(sp);
    npcParts.glow = sp;
    // 발밑 지면의 은은한 별빛 웅덩이 — 루미를 따라다님
    const gg = makeGlowSprite(glowTex, 0xffd88a, 2.4, 0.22); gg.position.set(lumi.x, 0.05, lumi.z); scene.add(gg);
    npcParts.groundGlow = gg;
  }
  const npcAnchor = new THREE.Vector3(2.7, 2.08, -15.2);

  /* ══════════════ 추모칸 (플롯) ══════════════ */
  const plots = [];
  const plotsById = {};
  const plotFlowerInst = [];
  const niches = [];
  const nicheById = {};
  // 앉을 수 있는 자리 (벤치 · 라운지 의자 · 복도 스툴 · 신규 추모관 2~5관)
  // seatH = 좌판 윗면 높이(월드 y), sitMode = 'chair' | 'floor', sitForward = 엉덩이를 등받이에서 띄우는 전방 오프셋
  const seats = [
    { id: 'bench-l', label: '기억의 나무 벤치', x: -5.7, z: -13.8, yaw: Math.atan2(0 - -5.7, -15.5 - -13.8), seatH: 0.51, sitMode: 'chair', sitForward: 0.06, standX: -4.45, standZ: -14.2 },
    { id: 'bench-r', label: '기억의 나무 벤치', x: 5.7, z: -13.8, yaw: Math.atan2(0 - 5.7, -15.5 - -13.8), seatH: 0.51, sitMode: 'chair', sitForward: 0.06, standX: 4.45, standZ: -14.2 },
    { id: 'chair-l', label: '추모관 휴게실 의자', x: -1.32, z: -37.6, yaw: Math.PI / 2, seatH: 0.495, sitMode: 'chair', sitForward: 0.06, standX: -2.3, standZ: -37.6 },
    { id: 'chair-r', label: '추모관 휴게실 의자', x: 1.32, z: -37.6, yaw: -Math.PI / 2, seatH: 0.495, sitMode: 'chair', sitForward: 0.06, standX: 2.3, standZ: -37.6 },
    { id: 'chair-b', label: '추모관 휴게실 의자', x: 0, z: -39.2, yaw: 0, seatH: 0.495, sitMode: 'chair', sitForward: 0.06, standX: 0, standZ: -40.05 },
    { id: 'stool-l', label: '추모관 스툴', x: -3.75, z: -28.95, yaw: Math.PI / 2, seatH: 0.50, sitMode: 'chair', sitForward: 0.04, standX: -2.85, standZ: -28.95 },
    { id: 'stool-r', label: '추모관 스툴', x: 3.75, z: -28.95, yaw: -Math.PI / 2, seatH: 0.50, sitMode: 'chair', sitForward: 0.04, standX: 2.85, standZ: -28.95 }
  ];
  const pairedById = new Map();   // id → [실외 플롯, 실내 추모칸, ...]
  const photoCanvasFor = () => document.createElement('canvas');

  function createPlot(def) {
    const dirLen = Math.hypot(def.dir[0], def.dir[1]) || 1;
    const dx = def.dir[0] / dirLen, dz = def.dir[1] / dirLen;
    const yaw = Math.atan2(dx, dz);
    const group = new THREE.Group(); group.position.set(def.x, 0, def.z); group.rotation.y = yaw; scene.add(group);

    const stoneM = new THREE.MeshStandardMaterial({ color: 0xf3e4d1, roughness: 0.92 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.64, 0.24, 36), stoneM); rim.position.y = 0.12; group.add(rim);
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.095, 8, 40), new THREE.MeshStandardMaterial({ color: 0xfff3e3, roughness: 0.85 }));
    rimTop.rotation.x = Math.PI / 2; rimTop.position.y = 0.245; group.add(rimTop);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 0.27, 32), new THREE.MeshStandardMaterial({ color: 0x7d5f4c, roughness: 1 }));
    soil.position.y = 0.135; group.add(soil);
    const grass = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24), new THREE.MeshStandardMaterial({ color: 0x9ed49b, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2; grass.position.set(0, 0.275, 0.16); group.add(grass);

    // 화단 꽃 (둘레) — 전역 인스턴스로 모아서 그림 (드로우 콜 절약)
    const flowerCols = [0xffb3c6, 0xfff0d0, 0xffd6a0, 0xd8c8ff, 0xffc4c4, 0xa8d8ff];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.2;
      const rr = 1.16 + (i % 3) * 0.07;
      const fx = Math.cos(a) * rr, fz = Math.sin(a) * rr - 0.05;
      if (fz > 0.55 && Math.abs(fx) < 0.75) continue; // 앞쪽 명패 자리 비움
      const col = flowerCols[(i + Math.abs(Number(def.slot) || 0)) % flowerCols.length];
      plotFlowerInst.push({
        x: def.x + fx * Math.cos(yaw) + fz * Math.sin(yaw),
        z: def.z - fx * Math.sin(yaw) + fz * Math.cos(yaw),
        y: 0.24, s: 0.85 + (i % 3) * 0.13, ry: a * 2, col
      });
    }

    // 제단 (앞쪽) — 소품을 올리는 자리
    const ped = new THREE.Group(); ped.position.set(0, 0, 1.35); group.add(ped);
    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.5, 18), new THREE.MeshStandardMaterial({ color: 0xf6eadb, roughness: 0.9 }));
    pedBase.position.y = 0.25; ped.add(pedBase);
    const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.09, 22), new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.8 }));
    pedTop.position.y = 0.555; ped.add(pedTop);
    const cloth = new THREE.Mesh(new THREE.CircleGeometry(0.41, 22), new THREE.MeshStandardMaterial({ color: 0xffd9d2, roughness: 0.85 }));
    cloth.rotation.x = -Math.PI / 2; cloth.position.y = 0.602; ped.add(cloth);
    const pedPool = addPoolAtLocal(group, 0, 1.35, 1.7, 0xffd28a, 0.42, 0.07);

    // 명패 (원목 위패 — 등록된 아이용)
    const plaqueCv = document.createElement('canvas');
    const plaqueTex = new THREE.CanvasTexture(plaqueCv); plaqueTex.colorSpace = THREE.SRGBColorSpace; plaqueTex.anisotropy = 4;
    const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.9, transparent: true, alphaTest: 0.08, emissive: 0xffffff, emissiveMap: plaqueTex, emissiveIntensity: 0.18 });
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.36), plaqueMat);
    plaque.position.set(0.6, 0.56, 0.72); plaque.rotation.x = -0.16; plaque.rotation.y = -0.22; group.add(plaque);
    const plaqueStand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.39, 0.03), new THREE.MeshStandardMaterial({ color: 0xdcb88e, roughness: 0.85 }));
    plaqueStand.position.set(0.61, 0.55, 0.7); plaqueStand.rotation.x = -0.16; plaqueStand.rotation.y = -0.22; group.add(plaqueStand);
    plaque.visible = false; plaqueStand.visible = false;

    // 액자 프레임 (등록된 아이용)
    const frame = new THREE.Group(); frame.position.set(0, 1.62, -0.42); frame.rotation.x = -0.1; group.add(frame);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.6, 0.1), new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: 0.7 }));
    frame.add(outer);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.46, 0.105), new THREE.MeshStandardMaterial({ color: 0xf2c6a4, roughness: 0.65 }));
    frame.add(inner);
    const photoCv = photoCanvasFor();
    const photoTex = new THREE.CanvasTexture(photoCv); photoTex.colorSpace = THREE.SRGBColorSpace; photoTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const photoMat = new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.88, emissive: 0xffffff, emissiveMap: photoTex, emissiveIntensity: 0.24 });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.26), photoMat); photo.position.z = 0.058; frame.add(photo);
    // 액자 위 별 램프 + 화관
    const starMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc24a, emissiveIntensity: 0.7, roughness: 0.35 }), 1.25);
    const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), starMat); topStar.position.set(0, 0.88, 0.02); frame.add(topStar);
    const starSp = makeGlowSprite(glowTex, 0xffd88a, 1.25, 0); starSp.position.copy(topStar.position); frame.add(starSp); regGlow(starSp, 0.6);
    for (let i = 0; i < 9; i++) {
      const gx = -0.6 + i * 0.15;
      const gar = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 6), new THREE.MeshStandardMaterial({ color: flowerCols[(i + 2) % flowerCols.length], roughness: 0.65 }));
      gar.position.set(gx, 0.765 + Math.sin((i / 8) * Math.PI) * 0.03, 0.085); frame.add(gar);
    }
    // 받침 기둥
    for (const sx of [-0.45, 0.45]) {
      const postM = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0xf1dcc4, roughness: 0.85 }));
      postM.position.set(sx, 0.6, -0.36); group.add(postM);
    }

    // 빈 자리 표지 (＋ 우리 아이 추모칸)
    const signCv = document.createElement('canvas');
    const signTex = new THREE.CanvasTexture(signCv); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.9, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.18 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.61), signMat); sign.position.set(0, 1.05, -0.3); group.add(sign);
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.69, 0.06), new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.85 }));
    signBack.position.set(0, 1.05, -0.335); group.add(signBack);
    for (const sx of [-0.5, 0.5]) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.85 }));
      sp.position.set(sx, 0.62, -0.33); group.add(sp);
    }
    signBack.visible = false; sign.visible = false;

    // 활성 링 (다가가면 빛남)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.72, 1.86, 48), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.renderOrder = 4; group.add(ring);
    // ── v1.1.2 꾸미기 소품 그룹 (꽃 · 사진액자 · 간식) ──
    const decorG = new THREE.Group(); group.add(decorG);

    // 충돌
    addCollider(def.x, def.z, 1.62);
    addCollider(def.x + dx * 1.35, def.z + dz * 1.35, 0.52);

    /* v1.2.4 — 제단(받침대) 위에 용품 여러 개를 조금씩 떨어뜨려 나란히 안착 (예전에는 모두 같은 자리에 겹쳐 쌓였다) */
    const pedFits = [];
    const PED = { x: def.x + dx * 1.35, z: def.z + dz * 1.35, y: 0.603, R: 0.40 };
    function layoutPedestal() {
      const N = pedFits.length; if (!N) return;
      /* 제단 위 원형 배치: 한 바퀴 고리(반지름 rN)에 같은 각도로 떨어뜨려 서로 즐치지 않으면서 제단(반지름 0.40) 안에만 머물게 */
      const R = PED.R, rN = N === 1 ? 0 : N === 2 ? 0.21 : 0.22;
      const chordHalf = N === 1 ? R : rN * Math.sin(Math.PI / N);
      const maxRad = Math.max(0.05, Math.min(R - rN - 0.006, chordHalf - 0.008));
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      pedFits.forEach((f, i) => {
        const ang = N === 2 ? (i === 0 ? Math.PI / 2 : -Math.PI / 2) : (i / N) * Math.PI * 2;
        const lx = rN * Math.sin(ang), lz = rN * Math.cos(ang);   // plot-local: +z = 정면(dir)
        const ri = Math.max(Math.hypot(f.bb.min.x - f.bcx, f.bb.min.z - f.bcz), Math.hypot(f.bb.max.x - f.bcx, f.bb.min.z - f.bcz), Math.hypot(f.bb.min.x - f.bcx, f.bb.max.z - f.bcz), Math.hypot(f.bb.max.x - f.bcx, f.bb.max.z - f.bcz));
        const a = Math.min(f.base, maxRad / Math.max(ri, 1e-3));
        const sx = PED.x + lx * cs + lz * sn, sz = PED.z - lx * sn + lz * cs;
        f.item.scale.setScalar(a);
        f.item.position.set(sx - f.bcx * a, PED.y - f.bb.min.y * a, sz - f.bcz * a);
      });
    }

    const frontSpot = { x: def.x + dx * 2.15, z: def.z + dz * 2.15 };
    const standYaw = Math.atan2(-dx, -dz);
    const pedestalTop = new THREE.Vector3(def.x + dx * 1.35, 0.605, def.z + dz * 1.35);
    const anchor = new THREE.Vector3(def.x, 2.95, def.z);

    const handle = {
      id: def.id, kind: def.kind, slot: def.slot, x: def.x, z: def.z, yaw, dir: [dx, dz],
      frontSpot, standYaw, pedestalTop, anchor, group, pet: null,
      photoCv, photoTex, plaqueCv, plaqueTex, signCv, signTex, photo,
      offerings: [], ringMat, active: false, frame, sign, signBack, photoMat, starSp, pedPool,
      burstPos: new THREE.Vector3(def.x + dx * 1.35, 1.0, def.z + dz * 1.35),
      _photoImg: null, _decorFrame: null, _decorExtraImg: null,
      setActive(v) { this.active = v; },
      showEmpty() {
        this.pet = null;
        frame.visible = false; sign.visible = true; signBack.visible = true; plaque.visible = false; plaqueStand.visible = false;
        drawSignBoard(signCv, def.kind === 'premium'
          ? { title: '💎 프리미엄 추모칸', sub: '프리미엄 추모관에서 열려요', accent: '#e6c26a' }
          : { title: '＋ 우리 아이 추모칸', sub: '다가가서 우리 아이를 등록해 보세요', accent: '#f0a896' }, 448);
        signTex.needsUpdate = true;
        anchor.set(def.x, 1.75, def.z);
      },
      applyPet(pet) {
        this.pet = pet;
        frame.visible = true; sign.visible = false; signBack.visible = false; plaque.visible = true; plaqueStand.visible = true;
        anchor.set(def.x, 3.0, def.z);
        drawPlaque(plaqueCv, pet, 300); plaqueTex.needsUpdate = true;
        drawPetPortrait(photoCv, pet, this._photoImg || null, 432); photoTex.needsUpdate = true;
      },
      setPhotoFromImage(img) {
        this._photoImg = img;
        if (this.pet) drawPetPortrait(photoCv, this.pet, img, 432);
        photoTex.needsUpdate = true;
        if (this._decorFrame && this._decorFrame.userData.setPhoto) this._decorFrame.userData.setPhoto(this._decorExtraImg || img);
      },
      setPhotoPlaceholder() {
        this._photoImg = null;
        if (this.pet) drawPetPortrait(photoCv, this.pet, null, 432);
        photoTex.needsUpdate = true;
        if (this._decorFrame && this._decorFrame.userData.setPhoto) this._decorFrame.userData.setPhoto(this._decorExtraImg || null);
      },
      setPhotoDataUrl(dataUrl) {
        return new Promise((resolve) => {
          const img = new Image();
          img.onload = () => { this.setPhotoFromImage(img); resolve(true); };
          img.onerror = () => { this.setPhotoPlaceholder(); resolve(false); };
          img.src = dataUrl;
        });
      },
      addOffering(kind, { silent = false } = {}) {
        const prop = createProp(kind, { glowTex });
        prop.rotation.y = Math.random() * TAU;
        const f = fitToSlot(prop, prop.rotation.y, kind === 'lantern' ? 1.12 : 1.2);
        scene.add(prop);
        (prop.userData.glowSprites || []).forEach(({ sprite, base }) => regGlow(sprite, base * 0.85));
        if (kind === 'lantern') {
          const sp = makeGlowSprite(glowTex, 0xffd27a, 0.85, 0); sp.position.set(0, 0.3, 0.02); prop.add(sp); regGlow(sp, 0.4);
        }
        this.offerings.push(prop); pedFits.push(f);
        while (this.offerings.length > 3) {
          const old = this.offerings.shift();
          scene.remove(old); pedFits.shift();
        }
        layoutPedestal();
        return prop;
      },
      removeAllOfferings() { this.offerings.forEach((o) => scene.remove(o)); this.offerings = []; pedFits.length = 0; },
      setDecor(spec, opts = {}) {
        while (decorG.children.length) {
          const c = decorG.children.pop();
          c.traverse((q) => { if (q.isMesh) { if (q.geometry && q.geometry.dispose) q.geometry.dispose(); if (q.material) { if (q.material.map && q.material.map.isCanvasTexture) q.material.map.dispose(); if (q.material.dispose) q.material.dispose(); } } });
        }
        this._decorFrame = null;
        if (!this.pet || !spec) { this._decorExtraImg = null; return; }
        this._decorExtraImg = opts.extraImg || null;
        const frameImg = opts.extraImg || opts.mainImg || this._photoImg || null;
        const slots = {
          flower: { x: -0.62, y: 0.28, z: 0.7, ry: 0.3, sc: 0.85 },
          frame: { x: 0.58, y: 0.28, z: 0.88, ry: -0.25, sc: 0.85 },
          snack: { x: 0.0, y: 0.28, z: 0.86, ry: 0, sc: 0.85 }   // v1.2.4: 받침대 옆면(≈1.015)과 맞부딪히지 않게 살짝 앞으로
        };
        for (const [cat, id] of [['flower', spec.flower], ['frame', spec.frame], ['snack', spec.snack]]) {
          if (!id) continue;
          let item; try { item = createDecorItem(cat, id, { pet: this.pet, photoImg: cat === 'frame' ? frameImg : null, low: true, frameStyle: id }); } catch (e) { continue; }
          const sl = slots[cat]; item.position.set(sl.x, sl.y, sl.z); item.rotation.y = sl.ry; item.scale.setScalar(sl.sc); decorG.add(item);
          if (cat === 'frame') { this._decorFrame = item; item.userData.rbPick = { type: 'memory', plot: this }; }
        }
        this._decorCount = decorG.children.length;
      },
      clearDecor() { this.setDecor(null); },
      refreshDecorPhoto(mainImg, extraImg) { if (this._decorFrame && this._decorFrame.userData.setPhoto) { this._decorExtraImg = extraImg || null; this._decorFrame.userData.setPhoto(extraImg || mainImg || this._photoImg || null); } }
    };
    photo.userData.rbPick = { type: 'main', plot: handle };
    sign.userData.rbPick = { type: 'sign', plot: handle };
    signBack.userData.rbPick = { type: 'sign', plot: handle };
    plots.push(handle); plotsById[def.id] = handle;
    return handle;
  }

  // plot 로컬 좌표에 빛 웅덩이 놓기
  function addPoolAtLocal(group, lx, lz, r, color, base, y) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({
      map: glowTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    m.rotation.x = -Math.PI / 2; m.position.set(lx, y - group.position.y, lz); m.renderOrder = 3; group.add(m);
    pools.push({ mat: m.material, base });
    return m;
  }

  PLOT_DEFS.forEach((def) => {
    const p = createPlot(def);
    if (def.pet) p.applyPet(def.pet);
    else p.showEmpty();
    if (def.defaultOffer) p.addOffering(def.defaultOffer);
  });
  // 화단 꽃 인스턴스 일괄 생성 (줄기·꽃송이·꽃술 각 1 드로우 콜)
  {
    const n = plotFlowerInst.length;
    const stemI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 5), new THREE.MeshStandardMaterial({ color: 0x6aa872, roughness: 0.9 }), n);
    const plotFlowerHeadMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, emissive: 0xfff0d8, emissiveIntensity: 0.06 });
    flowerMats.push({ mat: plotFlowerHeadMat, night: 1.5 });
    const headI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.095, 7, 6), plotFlowerHeadMat, n);
    const plotFlowerCoreMat = new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.6, emissive: 0xffd76a, emissiveIntensity: 0.2 });
    flowerMats.push({ mat: plotFlowerCoreMat, base: 0.2, night: 1.6 });
    const coreI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 5, 4), plotFlowerCoreMat, n);
    plotFlowerInst.forEach((f, i) => {
      dummy.position.set(f.x, f.y + 0.13 * f.s, f.z); dummy.rotation.set(0, f.ry, 0); dummy.scale.set(1, f.s, 1); dummy.updateMatrix(); stemI.setMatrixAt(i, dummy.matrix);
      dummy.position.set(f.x, f.y + 0.3 * f.s, f.z); dummy.rotation.set(0.35, f.ry, 0.25); dummy.scale.set(f.s, f.s * 0.75, f.s); dummy.updateMatrix(); headI.setMatrixAt(i, dummy.matrix);
      fcol.setHex(f.col); headI.setColorAt(i, fcol);
      dummy.position.set(f.x, f.y + 0.34 * f.s, f.z); dummy.rotation.set(0, f.ry, 0); dummy.scale.setScalar(f.s); dummy.updateMatrix(); coreI.setMatrixAt(i, dummy.matrix);
    });
    stemI.instanceMatrix.needsUpdate = true; headI.instanceMatrix.needsUpdate = true; coreI.instanceMatrix.needsUpdate = true;
    if (headI.instanceColor) headI.instanceColor.needsUpdate = true;
    stemI.frustumCulled = false; headI.frustumCulled = false; coreI.frustumCulled = false;
    scene.add(stemI, headI, coreI);
  }

  /* ══════════════ 별빛 추모관 (실내 원목 격자 추모칸 · 납골당) ══════════════ */
  const HALL = { x0: -5.0, x1: 5.0, zS: -27.05, zMid: -34.2, zN: -41.05, H: 3.95, shelf: [0.42, 1.50, 2.58], colZ: [], colW: 1.22 };
  for (let i = 0; i < 5; i++) HALL.colZ.push(-27.62 - (i + 0.5) * HALL.colW);
  const hallGroup = new THREE.Group(); scene.add(hallGroup);
  const nicheWoodMat = new THREE.MeshStandardMaterial({ color: 0xdcb47e, roughness: 0.78, emissive: 0x9a7448, emissiveIntensity: 0.1 });
  const nicheBackMat = new THREE.MeshStandardMaterial({ color: 0xfaead2, roughness: 0.9, emissive: 0xffe8cc, emissiveIntensity: 0.15, side: THREE.DoubleSide });
  const frameWoodMat = new THREE.MeshStandardMaterial({ color: 0xd6a46a, roughness: 0.7, emissive: 0x7a5028, emissiveIntensity: 0.1 });
  const urnBodyMat = new THREE.MeshStandardMaterial({ color: 0xb98a5c, roughness: 0.65, emissive: 0x5a3a1c, emissiveIntensity: 0.08 });
  const urnLidMat = new THREE.MeshStandardMaterial({ color: 0x9c7048, roughness: 0.6, emissive: 0x5a3a1c, emissiveIntensity: 0.08 });
  const NAMES_GENERIC = ['사랑', '별', '봄', '꿈'];
  (function buildHall() {
    const wood = (c, e = 0.12) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, emissive: c, emissiveIntensity: e });
    const M = {
      shelf: wood(0xe0bc8c, 0.1), divider: wood(0xe2c092, 0.1), back: wood(0xf2e0c4, 0.13), wall: wood(0xfbf1e2, 0.13),
      wallOut: wood(0xecd8b8, 0.12), cream: wood(0xfff6ea, 0.16), roof: new THREE.MeshStandardMaterial({ color: 0xc99a6b, roughness: 0.9, emissive: 0x6b4a2a, emissiveIntensity: 0.1 }),
      roofDark: new THREE.MeshStandardMaterial({ color: 0xb5885a, roughness: 0.9 }),
      trim: wood(0xd9b68c, 0.14), gold: new THREE.MeshStandardMaterial({ color: 0xffd47a, roughness: 0.35, metalness: 0.45, emissive: 0x7a5210, emissiveIntensity: 0.35 }),
      glass: new THREE.MeshStandardMaterial({ color: 0xf2f9ff, roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
      glassBlue: new THREE.MeshStandardMaterial({ color: 0xc7e6ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
      cove: new THREE.MeshBasicMaterial({ color: 0xffe4ac }), disc: new THREE.MeshBasicMaterial({ color: 0xfff4cf })
    };
    const box = (w, h, d, m, x, y, z, parent = hallGroup) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
    const addIndoorGlow = (x, y, z, color, scale, base) => { const sp = makeGlowSprite(glowTex, color, scale, 0); sp.position.set(x, y, z); hallGroup.add(sp); regIndoorGlow(sp, base); return sp; };

    // ── 바닥 (밝은 원목 마루) ──
    const fc = document.createElement('canvas'); fc.width = 512; fc.height = 512;
    const fx = fc.getContext('2d');
    fx.fillStyle = '#dcb582'; fx.fillRect(0, 0, 512, 512);
    let fr2 = 9; const frnd = () => { fr2 = (fr2 * 1664525 + 1013904223) >>> 0; return fr2 / 4294967296; };
    for (let p = 0; p < 8; p++) {
      const px0 = p * 64;
      const cols2 = ['#e0bb88', '#d8af7a', '#e6c392', '#d2a56e', '#e2be8c', '#dbb480'];
      fx.fillStyle = cols2[p % cols2.length]; fx.fillRect(px0, 0, 64, 512);
      fx.strokeStyle = 'rgba(130,94,56,0.5)'; fx.lineWidth = 2.5; fx.beginPath(); fx.moveTo(px0 + 0.5, 0); fx.lineTo(px0 + 0.5, 512); fx.stroke();
      for (let k = 0; k < 6; k++) {
        fx.strokeStyle = 'rgba(150,108,64,0.2)'; fx.lineWidth = 1.6;
        const gx = px0 + 8 + frnd() * 48; fx.beginPath(); fx.moveTo(gx, 0); fx.bezierCurveTo(gx + (frnd() - 0.5) * 10, 170, gx + (frnd() - 0.5) * 10, 340, gx, 512); fx.stroke();
      }
      const seamY = Math.floor(frnd() * 512); fx.strokeStyle = 'rgba(130,94,56,0.45)'; fx.lineWidth = 2.5; fx.beginPath(); fx.moveTo(px0, seamY); fx.lineTo(px0 + 64, seamY); fx.stroke();
    }
    const floorTex = new THREE.CanvasTexture(fc); floorTex.colorSpace = THREE.SRGBColorSpace; floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 3); floorTex.anisotropy = 8;
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.5, metalness: 0.04, emissive: 0x7a5a3a, emissiveIntensity: 0.08 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10.02, 14.08), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.045, -34.05); hallGroup.add(floor);

    // ── 천장 · 간접조명(코브) · 매입등 ──
    box(10.2, 0.1, 14.2, M.cream, 0, 4.0, -34.05);
    for (const sx of [-1, 1]) {
      box(0.4, 0.22, 6.6, M.cream, sx * 4.78, 3.82, -30.67);
      box(0.4, 0.22, 6.8, M.cream, sx * 4.78, 3.82, -37.6);
      box(0.07, 0.06, 6.5, M.cove, sx * 4.57, 3.72, -30.67);
      box(0.07, 0.06, 6.6, M.cove, sx * 4.57, 3.74, -37.6);
    }
    box(8.9, 0.07, 0.06, M.cove, 0, 3.74, -27.45);
    box(8.9, 0.07, 0.06, M.cove, 0, 3.74, -40.72);
    const downPos = [[-1.5, -28.6], [1.5, -28.6], [-1.5, -30.8], [1.5, -30.8], [-1.5, -33.0], [1.5, -33.0], [-1.6, -35.6], [1.6, -35.6], [-1.6, -37.7], [1.6, -37.7], [-1.6, -39.5], [1.6, -39.5]];
    downPos.forEach(([x, z]) => {
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), M.disc); d.rotation.x = Math.PI / 2; d.position.set(x, 3.94, z); hallGroup.add(d);
      addIndoorGlow(x, 3.86, z, 0xffe2a8, 1.15, 0.26);
    });
    [[0, 3.1, -30.6, 15], [0, 3.0, -37.6, 17]].forEach(([x, y, z, b]) => {
      const pl = new THREE.PointLight(0xffe2b8, 0, 17, 1.6); pl.position.set(x, y, z); pl.userData.base = b; pl.intensity = 14; hallGroup.add(pl); interiorLights.push(pl);
    });

    // ── 외벽 · 지붕(박공) · 현판 ──
    for (const sx of [-1, 1]) box(0.16, 3.95, 14.1, M.wallOut, sx * 5.06, 1.975, -34.05);
    for (const sx of [-1, 1]) {
      box(0.05, 3.95, 6.85, M.wall, sx * 4.965, 1.975, -37.62);
      box(0.07, 0.18, 6.85, M.trim, sx * 4.95, 0.09, -37.62);
    }
    for (const sx of [-1, 1]) { const r = box(6.25, 0.16, 14.8, M.roof, sx * 2.95, 4.84, -34.05); r.rotation.z = -sx * 0.283; }
    box(0.28, 0.14, 14.9, M.roofDark, 0, 5.76, -34.05);
    const gableShape = new THREE.Shape(); gableShape.moveTo(-5.02, 3.95); gableShape.lineTo(5.02, 3.95); gableShape.lineTo(0, 5.66); gableShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.16, bevelEnabled: false });
    const gS = new THREE.Mesh(gGeo, M.wallOut); gS.position.set(0, 0, -27.16); hallGroup.add(gS);
    const gN = new THREE.Mesh(gGeo, M.wallOut); gN.position.set(0, 0, -41.04); hallGroup.add(gN);
    const hallSignCv = document.createElement('canvas'); drawHallSign(hallSignCv);
    const hallSignTex = new THREE.CanvasTexture(hallSignCv); hallSignTex.colorSpace = THREE.SRGBColorSpace; hallSignTex.anisotropy = 4;
    const hallSign = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.855), new THREE.MeshStandardMaterial({ map: hallSignTex, roughness: 0.85, emissive: 0xffffff, emissiveMap: hallSignTex, emissiveIntensity: 0.22 }));
    hallSign.position.set(0, 4.62, -26.97); hallGroup.add(hallSign);

    // ── 남쪽 유리 전면부 + 출입문 ──
    const zS = HALL.zS;
    const glL = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.62), M.glass); glL.position.set(-2.95, 1.45, zS); hallGroup.add(glL);
    const glR = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.62), M.glass); glR.position.set(2.95, 1.45, zS); hallGroup.add(glR);
    const glT = new THREE.Mesh(new THREE.PlaneGeometry(9.9, 1.05), M.glass); glT.position.set(0, 3.32, zS); hallGroup.add(glT);
    for (const x of [-4.95, -3.45, -2.05, -1.12, 1.12, 2.05, 3.45, 4.95]) box(0.13, 3.9, 0.16, M.trim, x, 1.95, zS);
    box(10.05, 0.16, 0.2, M.trim, 0, 2.78, zS);
    box(10.05, 0.14, 0.2, M.trim, 0, 0.1, zS);
    box(10.05, 0.14, 0.22, M.trim, 0, 3.86, zS);
    box(2.24, 0.1, 0.22, M.trim, 0, 2.72, zS);
    box(3.2, 0.12, 1.1, wood(0xd9b68c, 0.1), 0, 0.06, -26.5);
    const matM = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.62), new THREE.MeshStandardMaterial({ color: 0xffd9d2, roughness: 0.95 })); matM.rotation.x = -Math.PI / 2; matM.position.set(0, 0.125, -26.5); hallGroup.add(matM);
    for (const sx of [-1, 1]) {
      box(0.62, 0.5, 0.62, wood(0xf3e4d0, 0.14), sx * 1.9, 0.25, -26.35);
      const fcol2 = [0xffffff, 0xfff3c2, 0xffc6d8];
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9, rr = 0.16 + (k % 2) * 0.1;
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshStandardMaterial({ color: fcol2[k % 3], roughness: 0.65, emissive: fcol2[k % 3], emissiveIntensity: 0.1 }));
        fl.position.set(sx * 1.9 + Math.cos(a) * rr, 0.6 + (k % 3) * 0.07, -26.35 + Math.sin(a) * rr); hallGroup.add(fl);
      }
      addCollider(sx * 1.9, -26.35, 0.45);
      const scMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffc66a, emissiveIntensity: 0.8, roughness: 0.4 }), 1.2);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), scMat); bulb.position.set(sx * 1.5, 2.45, -26.93); hallGroup.add(bulb);
      const sp = makeGlowSprite(glowTex, 0xffd48a, 1.6, 0); sp.position.set(sx * 1.5, 2.45, -26.9); hallGroup.add(sp); regGlow(sp, 0.7);
      addPool(sx * 1.5, -26.5, 2.0, 0xffd48a, 0.45, 0.14);
    }

    // ── 격자형 유리 추모칸 벽 (좌 · 우) ──
    const SW = 6.12, zWallMid = -30.67;
    const SHELF_C = [0.385, 1.465, 2.545, 3.625];
    for (const sx of [-1, 1]) {
      box(0.06, 3.95, 6.55, M.back, sx * 4.965, 1.975, zWallMid);
      box(0.52, 0.36, SW + 0.12, wood(0xdcc09a, 0.12), sx * 4.72, 0.18, zWallMid);
      for (const y of SHELF_C) box(0.52, 0.07, SW + 0.1, M.shelf, sx * 4.72, y, zWallMid);
      for (let j = 0; j <= 5; j++) box(0.52, 3.66, 0.07, M.divider, sx * 4.72, 1.83, -27.62 - j * HALL.colW);
      const glassW = new THREE.Mesh(new THREE.PlaneGeometry(SW, 3.2), M.glass);
      glassW.rotation.y = sx === -1 ? Math.PI / 2 : -Math.PI / 2;
      glassW.position.set(sx * 4.44, 2.04, zWallMid); hallGroup.add(glassW);
      for (let i = 0; i < 5; i++) {
        const h = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), M.gold); h.position.set(sx * 4.39, 0.75, HALL.colZ[i] + 0.42); hallGroup.add(h);
      }
    }
    for (const sx of [-1, 1]) for (let z = -27.5; z >= -40.9; z -= 0.86) addCollider(sx * 5.25, z, 0.8);
    for (const x of [-4.4, -3.55, -2.7, -1.85, -1.34, 1.34, 1.85, 2.7, 3.55, 4.4]) addCollider(x, HALL.zS, 0.5);
    for (let x = -4.2; x <= 4.21; x += 0.84) addCollider(x, -41.1, 0.55);

    // ── 아치 중문 벽 (복도 ↔ 라운지) ──
    const zM = HALL.zMid;
    box(3.48, 3.95, 0.24, M.wall, -3.24, 1.975, zM); box(3.48, 3.95, 0.24, M.wall, 3.24, 1.975, zM);
    box(3.0, 1.0, 0.24, M.wall, 0, 3.45, zM);
    const archTrim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.085, 8, 28, Math.PI), M.trim); archTrim.position.set(0, 2.95, zM + 0.13); hallGroup.add(archTrim);
    for (const sx of [-1, 1]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 2.95, 10), M.trim); col.position.set(sx * 1.5, 1.475, zM + 0.12); hallGroup.add(col); }
    for (const x of [-1.95, -2.85, -3.75, -4.55, 1.95, 2.85, 3.75, 4.55]) addCollider(x, zM, 0.5);

    // ── 북쪽 큰 창 ──
    box(10.05, 0.86, 0.2, M.wallOut, 0, 0.43, HALL.zN);
    box(10.05, 0.62, 0.2, M.wallOut, 0, 3.64, HALL.zN);
    box(1.5, 3.95, 0.2, M.wallOut, -4.25, 1.975, HALL.zN); box(1.5, 3.95, 0.2, M.wallOut, 4.25, 1.975, HALL.zN);
    box(7.2, 0.1, 0.18, M.trim, 0, 0.9, HALL.zN + 0.02); box(7.2, 0.1, 0.18, M.trim, 0, 3.3, HALL.zN + 0.02);
    for (const x of [-2.35, 0, 2.35]) box(0.09, 2.35, 0.14, M.trim, x, 2.1, HALL.zN + 0.02);
    const bigWin = new THREE.Mesh(new THREE.PlaneGeometry(6.85, 2.32), M.glassBlue); bigWin.position.set(0, 2.1, HALL.zN + 0.03); hallGroup.add(bigWin);

    // ── 라운지: 러그 · 라운드 테이블 · 의자 · 샹들리에 · 화분 ──
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.0, 40), new THREE.MeshStandardMaterial({ color: 0xf5e6d4, roughness: 0.95, emissive: 0x8a6a48, emissiveIntensity: 0.1 }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.055, -37.7); hallGroup.add(rug);
    const rugRing = new THREE.Mesh(new THREE.RingGeometry(1.72, 1.9, 40), new THREE.MeshBasicMaterial({ color: 0xe9c9a4 })); rugRing.rotation.x = -Math.PI / 2; rugRing.position.set(0, 0.065, -37.7); hallGroup.add(rugRing);
    const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.07, 28), wood(0xfff6ea, 0.22)); tTop.position.set(0, 0.75, -37.7); hallGroup.add(tTop);
    const tEdge = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 6, 28), M.trim); tEdge.rotation.x = Math.PI / 2; tEdge.position.set(0, 0.75, -37.7); hallGroup.add(tEdge);
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.72, 12), M.trim); tLeg.position.set(0, 0.38, -37.7); hallGroup.add(tLeg);
    const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.05, 20), M.trim); tBase.position.set(0, 0.075, -37.7); hallGroup.add(tBase);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.17, 12), new THREE.MeshStandardMaterial({ color: 0xd6ecf7, roughness: 0.3 })); vase.position.set(0.1, 0.87, -37.65); hallGroup.add(vase);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), new THREE.MeshStandardMaterial({ color: 0x6fae72 })); st.position.set(0.1 + Math.cos(a) * 0.03, 1.03, -37.65 + Math.sin(a) * 0.03); st.rotation.z = Math.cos(a) * 0.25; hallGroup.add(st);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })); fl.position.set(0.1 + Math.cos(a) * 0.07, 1.14, -37.65 + Math.sin(a) * 0.07); fl.scale.y = 0.5; hallGroup.add(fl);
    }
    const makeChair = (x, z, ry, seatC, backC) => {
      const ch = new THREE.Group(); ch.position.set(x, 0, z); ch.rotation.y = ry; hallGroup.add(ch);
      box(0.52, 0.07, 0.5, new THREE.MeshStandardMaterial({ color: seatC, roughness: 0.75, emissive: seatC, emissiveIntensity: 0.08 }), 0, 0.46, 0, ch);
      const bk = box(0.52, 0.52, 0.07, new THREE.MeshStandardMaterial({ color: backC, roughness: 0.75, emissive: backC, emissiveIntensity: 0.08 }), 0, 0.82, -0.24, ch); bk.rotation.x = -0.12;
      for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.44, 8), M.trim); leg.position.set(lx, 0.22, lz); ch.add(leg); }
      addCollider(x, z, 0.42);
    };
    makeChair(-1.32, -37.6, Math.PI / 2, 0xd9534f, 0x34495e);
    makeChair(1.32, -37.6, -Math.PI / 2, 0x4a7fd0, 0x2c3e6b);
    makeChair(0, -39.2, 0, 0xe9b872, 0x8a5a3a); // 테이블을 바라보도록 회전 (기존 π는 등지고 앉음)
    addCollider(0, -37.7, 0.95);
    const chRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), M.gold); chRod.position.set(0, 3.56, -37.7); hallGroup.add(chRod);
    const chRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 28), M.gold); chRing.rotation.x = Math.PI / 2; chRing.position.set(0, 3.16, -37.7); hallGroup.add(chRing);
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * TAU; const bx2 = Math.cos(a) * 0.46, bz2 = -37.7 + Math.sin(a) * 0.46;
      const bulbM = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffcc6e, emissiveIntensity: 0.9, roughness: 0.4 }), 1.1);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), bulbM); b.position.set(bx2, 3.24, bz2); hallGroup.add(b);
      const sp = makeGlowSprite(glowTex, 0xffd88a, 1.0, 0); sp.position.set(bx2, 3.24, bz2); hallGroup.add(sp); regIndoorGlow(sp, 0.5);
    }
    for (const [px2, pz2] of [[-4.15, -40.35], [4.15, -40.35]]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 14), wood(0xf5ede2, 0.16)); pot.position.set(px2, 0.17, pz2); hallGroup.add(pot);
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0x6b4f3a })); soil.position.set(px2, 0.345, pz2); hallGroup.add(soil);
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * TAU + 0.4; const lf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: k % 2 ? 0x6db47a : 0x86c68f, roughness: 0.85 }));
        lf.position.set(px2 + Math.cos(a) * 0.16, 0.62 + (k % 3) * 0.16, pz2 + Math.sin(a) * 0.16); lf.scale.set(1, 0.35, 0.55); lf.rotation.y = -a; lf.rotation.z = 0.6; hallGroup.add(lf);
      }
      addCollider(px2, pz2, 0.45);
    }
    // 복도 스툴 2개 (보호자용)
    for (const [sx, col] of [[-1, 0x6ea8d8], [1, 0x8fd0b0]]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 18), new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, emissive: col, emissiveIntensity: 0.08 })); st.position.set(sx * 3.75, 0.44, -28.95); hallGroup.add(st);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.4, 10), M.trim); leg.position.set(sx * 3.75, 0.2, -28.95); hallGroup.add(leg);
      addCollider(sx * 3.75, -28.95, 0.32);
    }
  })();

  // ── 추모칸 하우스 프레임 (작은 원목 집 모양) ──
  const houseShape = new THREE.Shape();
  houseShape.moveTo(-0.46, 0); houseShape.lineTo(0.46, 0); houseShape.lineTo(0.46, 0.58); houseShape.lineTo(0, 0.92); houseShape.lineTo(-0.46, 0.58); houseShape.closePath();
  const houseHole = new THREE.Path();
  houseHole.moveTo(-0.405, 0.045); houseHole.lineTo(0.405, 0.045); houseHole.lineTo(0.405, 0.565); houseHole.lineTo(0, 0.875); houseHole.lineTo(-0.405, 0.565); houseHole.closePath();
  houseShape.holes.push(houseHole);
  const houseGeo = new THREE.ExtrudeGeometry(houseShape, { depth: 0.28, bevelEnabled: false });
  const backShape = new THREE.Shape();
  backShape.moveTo(-0.41, 0.04); backShape.lineTo(0.41, 0.04); backShape.lineTo(0.41, 0.565); backShape.lineTo(0, 0.88); backShape.lineTo(-0.41, 0.565); backShape.closePath();
  const nicheBackGeo = new THREE.ShapeGeometry(backShape);
  const miniCardTex = [0, 1, 2, 3].map((v) => { const c = document.createElement('canvas'); drawMiniCard(c, v); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
  const genericPlateTex = NAMES_GENERIC.map((nm) => { const c = document.createElement('canvas'); drawUrnPlate(c, nm); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; });

  // 30개 추모칸의 하우스 프레임·백판은 인스턴스로 한 번에 그립니다 (드로우 콜 절약)
  const nicheSlots = [];
  for (const side of [-1, 1]) for (let ci = 0; ci < 5; ci++) for (let row = 0; row < 3; row++) nicheSlots.push({ side, ci, row, zc: HALL.colZ[ci], shelfY: HALL.shelf[row] });
  {
    const frameInst = new THREE.InstancedMesh(houseGeo, nicheWoodMat, nicheSlots.length);
    const backInst = new THREE.InstancedMesh(nicheBackGeo, nicheBackMat, nicheSlots.length);
    const dm = new THREE.Object3D();
    nicheSlots.forEach((s, i) => {
      const ry = s.side === -1 ? Math.PI / 2 : -Math.PI / 2;
      dm.position.set(s.side * 4.95, s.shelfY, s.zc); dm.rotation.set(0, ry, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); frameInst.setMatrixAt(i, dm.matrix);
      dm.position.set(s.side * 4.95 + (s.side === -1 ? 0.04 : -0.04), s.shelfY, s.zc); dm.updateMatrix(); backInst.setMatrixAt(i, dm.matrix);
    });
    frameInst.instanceMatrix.needsUpdate = true; backInst.instanceMatrix.needsUpdate = true;
    frameInst.frustumCulled = false; backInst.frustumCulled = false;
    scene.add(frameInst, backInst);
  }

  function buildNicheBase(side, zc, shelfY) {
    const g = new THREE.Group();
    g.position.set(side * 4.95, shelfY, zc);
    g.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(g);
    return g;
  }

  /* v1.1.2 1관 하우스형 등록 추모칸 레이아웃 (개구부: x ±0.405, 밑 0.045, 옆벽 상단 0.565, 지붕 꼭대기 0.875) */
  const H1_LAYOUT = { w: 0.455, h: 0.53, cy: 0.345, tag: { w: 0.32, h: 0.109, cy: 0.155, z: 0.225 }, innerHalf: 0.405, sc: 0.58, slotX: 0.315, decorSideY: 0.048, decorSideZ: 0.23, decorCenterY: 0.002, decorCenterZ: 0.36 };

  function clearDecorGroup(decorG, owner) {
    while (decorG.children.length) {
      const c = decorG.children.pop();
      c.traverse((q) => {
        if (q.isMesh) {
          if (q.geometry && q.geometry.dispose) q.geometry.dispose();
          if (q.material) { if (q.material.map && q.material.map.isCanvasTexture) q.material.map.dispose(); if (q.material.dispose) q.material.dispose(); }
        }
      });
    }
    if (owner) { owner._decorFrame = null; owner._decorExtraImg = null; owner._decorCount = 0; }
  }
  function makeNicheDecorGroup(parent) {
    const decorG = new THREE.Group(); parent.add(decorG); return decorG;
  }
  /* v1.2.4 — 1관 하우스형 추모칸: 앞 선반턱(하우스 앞면 0.28~0.49)에 용품·간식 소품, 창틀 안쪽(사진 엑자 옆)에 꾸미기 꽃·엑자 */
  const H1_LEDGE = { y: 0, z0: 0.286, z1: 0.484, half: 0.405 };
  const H1_SILL = { y: 0.045, z0: 0.055, z1: 0.274, half: 0.405, photoHalf: 0.2525 };
  function seatH1Sill(sign, f) {
    const bandW = Math.max(0.05, H1_SILL.half - H1_SILL.photoHalf - 0.012), D = H1_SILL.z1 - H1_SILL.z0;
    const a = Math.min(f.base, D / Math.max(f.bd, 1e-3), bandW / Math.max(f.bw, 1e-3));
    const x = sign * (H1_SILL.photoHalf + 0.004 + bandW / 2) - f.bcx * a;
    const z = (H1_SILL.z0 + H1_SILL.z1) / 2 - f.bcz * a;
    f.item.scale.setScalar(a);
    f.item.position.set(x, H1_SILL.y + 0.002 - f.bb.min.y * a, z);
  }

  function makeLinkedNiche(side, zc, shelfY, link) {
    const g = buildNicheBase(side, zc, shelfY);
    const petG = new THREE.Group(); g.add(petG); petG.visible = false;
    const L = H1_LAYOUT;
    // ── v1.1.2 큰 메인 사진 카드 (상단 이름 띠 + 꽉 찬 사진) ──
    const fr = new THREE.Group(); fr.position.set(0, L.cy, 0.17); fr.rotation.x = -0.05; petG.add(fr);
    const frameMatN = new THREE.MeshStandardMaterial({ color: 0xffe6b8, roughness: 0.45, emissive: 0xffc46a, emissiveIntensity: 0.42, metalness: 0.15 });
    fr.add(new THREE.Mesh(new THREE.BoxGeometry(L.w + 0.05, L.h + 0.05, 0.028), frameMatN));
    const photoCv = photoCanvasFor();
    const photoTex = new THREE.CanvasTexture(photoCv); photoTex.colorSpace = THREE.SRGBColorSpace; photoTex.anisotropy = 4;
    const photoMat = new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: photoTex, emissiveIntensity: 0.18 });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(L.w, L.h), photoMat); photo.position.set(0, 0, 0.0155); fr.add(photo);
    // 가로 이름 명패
    const tagCv = document.createElement('canvas');
    const tagTex = new THREE.CanvasTexture(tagCv); tagTex.colorSpace = THREE.SRGBColorSpace; tagTex.anisotropy = 4;
    const tagMat = new THREE.MeshStandardMaterial({ map: tagTex, transparent: true, alphaTest: 0.05, roughness: 0.7, emissive: 0xffffff, emissiveMap: tagTex, emissiveIntensity: 0.24 });
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(L.tag.w, L.tag.h), tagMat);
    tag.position.set(0, L.tag.cy, L.tag.z); tag.rotation.x = -0.1; petG.add(tag);
    const tagBack = new THREE.Mesh(new THREE.BoxGeometry(L.tag.w * 0.98, L.tag.h * 0.94, 0.012), frameWoodMat); tagBack.position.set(0, L.tag.cy, L.tag.z - 0.008); tagBack.rotation.x = -0.1; petG.add(tagBack);
    // 빈 자리 / 잠금 표지
    const signCv = document.createElement('canvas');
    const signTex = new THREE.CanvasTexture(signCv); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.9, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.22 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.29), signMat); sign.position.set(0, 0.47, 0.13); g.add(sign);
    // 등록 추모칸 전용 따뜻한 스포트라이트 글로우 (빈 칸일 때는 은은하게)
    const halo = makeGlowSprite(glowTex, 0xffd88a, Math.max(L.w, L.h) * 2.9, 0); halo.position.set(0, L.cy, 0.06); g.add(halo);
    const haloRec = regIndoorGlow(halo, 0.14);
    // 꾸미기 소품 그룹 (꽃 · 사진액자 · 간식)
    const decorG = makeNicheDecorGroup(g);
    let h1SnackFit = null;          // 꾸미기 간식(앞 선반턱)
    const h1OffFits = [];           // 용품(최근 3개) 피팅
    function layoutH1Ledge() {
      const ordered = [];
      if (h1OffFits[0]) ordered.push(h1OffFits[0]);
      if (h1SnackFit) ordered.push(h1SnackFit);
      if (h1OffFits[1]) ordered.push(h1OffFits[1]);
      if (h1OffFits[2]) ordered.push(h1OffFits[2]);
      const N = ordered.length; if (!N) return;
      const lg = H1_LEDGE, D = lg.z1 - lg.z0, zc = (lg.z0 + lg.z1) / 2;
      const slotW = (lg.half * 2 - 0.01) / N;
      ordered.forEach((f, i) => {
        const cx = -lg.half + 0.005 + slotW * (i + 0.5);
        const a = Math.min(f.base, D / Math.max(f.bd, 1e-3), (slotW - 0.02) / Math.max(f.bw, 1e-3));
        f.item.scale.setScalar(a);
        f.item.position.set(cx - f.bcx * a, lg.y - f.bb.min.y * a, zc - f.bcz * a);
      });
    }

    const handle = {
      isNiche: true, hallId: 'hall1', id: link.id, kind: link.kind, slot: link.slot, side, zc, shelfY, group: g, pet: null,
      frontSpot: { x: side * 3.5, z: zc }, standYaw: side === -1 ? -Math.PI / 2 : Math.PI / 2,
      pedestalTop: new THREE.Vector3(side * 4.62, shelfY + 0.5, zc),
      burstPos: new THREE.Vector3(side * 4.58, shelfY + 0.45, zc),
      anchor: new THREE.Vector3(side * 4.6, shelfY + 1.05, zc),
      photo, offerings: [], petG, sign, signCv, signTex, photoCv, photoTex, tagCv, tagTex, halo, haloRec, layout: L, _photoImg: null, _decorFrame: null, _decorExtraImg: null,
      setActive() {},
      showEmpty() {
        this.pet = null; petG.visible = false; sign.visible = true;
        haloRec.base = 0.14;
        h1SnackFit = null; clearDecorGroup(decorG, this); layoutH1Ledge();
        drawSignBoard(signCv, link.kind === 'premium'
          ? { title: '💎 프리미엄 추모칸', sub: '프리미엄 추모관에서 열려요', accent: '#e6c26a' }
          : { title: '＋ 우리 아이 추모칸', sub: '다가가서 우리 아이를 등록해 보세요', accent: '#f0a896' }, 448);
        signTex.needsUpdate = true;
      },
      applyPet(pet) {
        this.pet = pet; petG.visible = true; sign.visible = false;
        haloRec.base = 0.56;
        drawNameTag(tagCv, pet); tagTex.needsUpdate = true;
        drawNichePhoto(photoCv, pet, this._photoImg || null); photoTex.needsUpdate = true;
      },
      setPhotoFromImage(img) {
        this._photoImg = img;
        if (this.pet) drawNichePhoto(photoCv, this.pet, img); photoTex.needsUpdate = true;
        if (this._decorFrame && this._decorFrame.userData.setPhoto) this._decorFrame.userData.setPhoto(this._decorExtraImg || img);
      },
      setPhotoPlaceholder() {
        this._photoImg = null;
        if (this.pet) drawNichePhoto(photoCv, this.pet, null); photoTex.needsUpdate = true;
        if (this._decorFrame && this._decorFrame.userData.setPhoto) this._decorFrame.userData.setPhoto(this._decorExtraImg || null);
      },
      setPhotoDataUrl(url) { return new Promise((resolve) => { const img = new Image(); img.onload = () => { this.setPhotoFromImage(img); resolve(true); }; img.onerror = () => { this.setPhotoPlaceholder(); resolve(false); }; img.src = url; }); },
      setDecor(spec, opts = {}) {
        clearDecorGroup(decorG, this); h1SnackFit = null;
        if (this.pet && spec) {
          this._decorExtraImg = opts.extraImg || null;
          const frameImg = opts.extraImg || opts.mainImg || this._photoImg || null;
          for (const [cat, id, sign, ry] of [['flower', spec.flower, -1, 0.24], ['frame', spec.frame, 1, -0.24]]) {
            if (!id) continue;
            let item;
            try { item = createDecorItem(cat, id, { pet: this.pet, photoImg: cat === 'frame' ? frameImg : null, low: true, frameStyle: id }); } catch (e) { continue; }
            const f = fitToSlot(item, ry, L.sc); decorG.add(item); seatH1Sill(sign, f);
            if (cat === 'frame') { this._decorFrame = item; item.userData.rbPick = { type: 'memory', plot: this }; }
          }
          if (spec.snack) {
            let item = null;
            try { item = createDecorItem('snack', spec.snack, { pet: this.pet, low: true }); } catch (e) { item = null; }
            if (item) { h1SnackFit = fitToSlot(item, 0, L.sc); decorG.add(item); }
          }
        }
        this._decorCount = decorG.children.length;
        layoutH1Ledge();
      },
      clearDecor() { clearDecorGroup(decorG, this); h1SnackFit = null; layoutH1Ledge(); },
      refreshDecorPhoto(mainImg, extraImg) { if (this._decorFrame && this._decorFrame.userData.setPhoto) { this._decorExtraImg = extraImg || null; this._decorFrame.userData.setPhoto(extraImg || mainImg || this._photoImg || null); } },
      addOffering(kind) {
        const k = ({ flower: 'daisy', snack: 'foodbowl', toy: 'bone' }[kind]) || kind;
        const prop = createProp(kind, { glowTex, low: true });
        const f = fitToSlot(prop, (Math.random() - 0.5) * 0.24, k === 'lantern' ? 0.34 : 0.33);
        g.add(prop);
        (prop.userData.glowSprites || []).forEach(({ sprite, base }) => regIndoorGlow(sprite, base * 0.85));
        if (k === 'lantern') { const sp2 = makeGlowSprite(glowTex, 0xffd27a, 5.6, 0); sp2.position.set(0, 0.34, 0.02); prop.add(sp2); regIndoorGlow(sp2, 0.55); }
        this.offerings.push(prop); h1OffFits.push(f);
        while (this.offerings.length > 3) { const old = this.offerings.shift(); g.remove(old); h1OffFits.shift(); }
        layoutH1Ledge();
        return prop;
      },
      removeAllOfferings() { this.offerings.forEach((o) => g.remove(o)); this.offerings = []; h1OffFits.length = 0; layoutH1Ledge(); }
    };
    photo.userData.rbPick = { type: 'main', plot: handle };
    sign.userData.rbPick = { type: 'sign', plot: handle };
    if (link.pet) handle.applyPet(link.pet); else handle.showEmpty();
    return handle;
  }
  function makeGenericNiche(side, zc, shelfY, idx) {
    const g = buildNicheBase(side, zc, shelfY);
    const v = idx % 4;
    // 미니 카드 액자 — 아치 입구 안쪽(밑면 0.045)에 온전히 들어오도록 세로 위치 보정 (기존에는 카드 절반이 선반 아래로 잠겨 문구가 잘렸다)
    const fr = new THREE.Group(); fr.position.set(-0.16, 0.2125, 0.12); fr.rotation.x = -0.08; g.add(fr);
    fr.add(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.325, 0.026), frameWoodMat));
    const cardMat = new THREE.MeshStandardMaterial({ map: miniCardTex[v], roughness: 0.85, emissive: 0xffffff, emissiveMap: miniCardTex[v], emissiveIntensity: 0.22 });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.225, 0.273), cardMat); card.position.set(0, 0, 0.015); fr.add(card);
    card.userData.rbPick = { type: 'card', variant: v, hallId: 'hall1' };
    genericCards.push(card);
    const urn = new THREE.Group(); urn.position.set(0.24, 0.03, 0.13); g.add(urn);
    const ub = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.125, 0.105), urnBodyMat); ub.position.y = 0.0625; urn.add(ub);
    const ul = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.026, 0.12), urnLidMat); ul.position.y = 0.14; urn.add(ul);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.055), new THREE.MeshStandardMaterial({ map: genericPlateTex[v], roughness: 0.35, metalness: 0.4, emissive: 0xffffff, emissiveMap: genericPlateTex[v], emissiveIntensity: 0.25 }));
    plate.position.set(0, 0.066, 0.056); urn.add(plate);
    // 작은 소품 (변수별 2~3메시로 간단히)
    const og = new THREE.Group(); og.position.set(0.01, 0.004, 0.37); g.add(og);
    if (v === 0) {
      // 작은 촛불
      og.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.065, 10), new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.6 })));
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffd88a })); fl.position.y = 0.06; fl.scale.y = 1.4; og.add(fl);
    } else if (v === 1) {
      // 미니 데이지 꽃병
      og.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0xd6ecf7, roughness: 0.35 })));
      const pm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.08 });
      for (const [dx, dy, dz] of [[-0.02, 0.135, 0], [0.025, 0.15, 0.015], [0, 0.125, -0.03]]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 5), pm); h.position.set(dx, dy, dz); h.scale.y = 0.55; og.add(h); }
      const cc = new THREE.Mesh(new THREE.SphereGeometry(0.016, 5, 4), new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.6 })); cc.position.set(0.02, 0.163, 0.012); og.add(cc);
    } else if (v === 2) {
      // 미니 접힌 담요
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.11), new THREE.MeshStandardMaterial({ color: 0xffc9d8, roughness: 0.95 })); b1.position.y = 0.0225; b1.rotation.y = 0.15; og.add(b1);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.09), new THREE.MeshStandardMaterial({ color: 0xffe6ee, roughness: 0.95 })); b2.position.set(0.01, 0.062, 0); b2.rotation.y = -0.1; og.add(b2);
    } else {
      // 미니 노란 사료 그릇
      og.add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.055, 12), new THREE.MeshStandardMaterial({ color: 0xffcf6a, roughness: 0.4 })));
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 5), new THREE.MeshStandardMaterial({ color: 0x9a6438, roughness: 0.85 })); m.position.y = 0.04; m.scale.y = 0.45; og.add(m);
    }
    const sp = makeGlowSprite(glowTex, 0xffdfae, 0.65, 0); sp.position.set(0, 0.55, 0.3); g.add(sp); regIndoorGlow(sp, 0.28);
  }

  const NICHE_LINK = {
    '-1': { 0: { id: 'mine-0', kind: 'mine', slot: 0 }, 1: { id: 'mine-1', kind: 'mine', slot: 1 }, 2: { id: 'mine-2', kind: 'mine', slot: 2 }, 3: { id: 'premium-0', kind: 'premium', slot: -1 }, 4: { id: 'sample-0', kind: 'sample', pet: SAMPLE_PETS[0] } },
    '1': { 0: { id: 'sample-1', kind: 'sample', pet: SAMPLE_PETS[1] }, 1: { id: 'sample-2', kind: 'sample', pet: SAMPLE_PETS[2] }, 2: { id: 'sample-3', kind: 'sample', pet: SAMPLE_PETS[3] } }
  };
  let genericNicheCount = 0;
  for (const side of [-1, 1]) {
    for (let ci = 0; ci < 5; ci++) {
      const zc = HALL.colZ[ci];
      for (let row = 0; row < 3; row++) {
        const shelfY = HALL.shelf[row];
        const link = (row === 1 && NICHE_LINK[String(side)][ci]) || null;
        if (link) {
          const handle = makeLinkedNiche(side, zc, shelfY, link);
          niches.push(handle); nicheById[handle.id] = handle;
          const pairs = pairedById.get(handle.id) || []; pairs.push(handle); pairedById.set(handle.id, pairs);
        } else {
          makeGenericNiche(side, zc, shelfY, genericNicheCount++);
        }
      }
    }
  }
  for (const p of plots) { const pairs = pairedById.get(p.id) || []; pairs.unshift(p); pairedById.set(p.id, pairs); }
  // ── v1.1.1 검증용 기하 감사 (1관 하우스형 추모칸): 카드·액자·위패·유골함의 개구부 안 여유 ──
  // 개구부: x ±0.405, 밑변 y 0.045, 수직벽 상단 y 0.565(그 위 지붕 경사→꼭대기 0.875)
  {
    const H1 = { halfW: 0.405, bottom: 0.045, sideTop: 0.565 };
    const rect = (xc, w, hh, cy) => {
      const x0 = xc - w / 2, x1 = xc + w / 2, y0 = cy - hh / 2, y1 = cy + hh / 2;
      return { bottom: +(y0 - H1.bottom).toFixed(4), side: +(H1.halfW - Math.max(Math.abs(x0), Math.abs(x1))).toFixed(4), topSide: +(H1.sideTop - y1).toFixed(4) };
    };
    const h1Photo = rect(0, +(H1_LAYOUT.w + 0.05).toFixed(3), +(H1_LAYOUT.h + 0.05).toFixed(3), H1_LAYOUT.cy);
    h1Photo.roof = +(0.875 - 0.7654 * ((H1_LAYOUT.w + 0.05) / 2) - (H1_LAYOUT.cy + (H1_LAYOUT.h + 0.05) / 2)).toFixed(4);
    delete h1Photo.topSide;   // 하우스형은 옆벽 상단(0.565) 위로 지붕 삼각형이 열려 있어 지붕 여유(roof)로 검사
    hallGroup.userData.nicheAudit = {
      hall: 'hall1', shape: 'house',
      card: rect(-0.16, 0.225, 0.273, 0.2125),
      linked: {
        photo: { w: H1_LAYOUT.w, h: H1_LAYOUT.h, cy: H1_LAYOUT.cy, ...h1Photo },
        tag: { w: H1_LAYOUT.tag.w, h: H1_LAYOUT.tag.h, cy: H1_LAYOUT.tag.cy, ...rect(0, H1_LAYOUT.tag.w, H1_LAYOUT.tag.h, H1_LAYOUT.tag.cy) },
        decor: { scale: H1_LAYOUT.sc, slotX: H1_LAYOUT.slotX }
      }
    };
  }
  // ── 별빛 추모관 2~5관 (테마별 대형 추모관) ──
  buildNewHalls({
    scene, renderer, glowTex, regGlow, regIndoorGlow, regLantern, interiorLights, addCollider, addPool,
    niches, nicheById, pairedById, seats, miniCardTex, genericPlateTex, HALL_META, genericCards,
    onTime: (fn) => { timeHooks.push(fn); },
    aniso: Math.min(8, renderer.capabilities.getMaxAnisotropy())
  });
  // 신규 추모관 기하 감사값을 한 곳에 모은다 (검증 스크립트용)
  scene.userData = scene.userData || {};
  scene.userData.nicheAudit = [hallGroup.userData.nicheAudit];
  for (const c of scene.children) if (c.userData && c.userData.nicheAudit && c !== hallGroup) scene.userData.nicheAudit.push(c.userData.nicheAudit);
  for (const def of PLOT_DEFS) {
    if (!def.defaultOffer) continue;
    for (const d of (pairedById.get(def.id) || [])) { if (d.isNiche) d.addOffering(def.defaultOffer); }
  }

  /* ══════════════ 정원 표지 · 입구 ══════════════ */
  function makeSignPost(x, z, ry, title, sub) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const wood = new THREE.MeshStandardMaterial({ color: 0xe8c9a8, roughness: 0.85 });
    for (const sx of [-0.62, 0.62]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.9, 8), wood); post.position.set(sx, 0.95, 0); g.add(post); }
    const cv = document.createElement('canvas'); drawSignBoard(cv, { title, sub });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.15, side: THREE.DoubleSide });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.76), mat); face.position.set(0, 1.62, 0.04); g.add(face);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.86, 0.07), wood); back.position.set(0, 1.62, 0); g.add(back);
    scene.add(g); addCollider(x, z, 0.7); return g;
  }
  makeSignPost(13.9, 3.1, -0.2, '🐾 내 아이 추모 정원', '우리 아이의 자리를 만들어 주세요');
  makeSignPost(-13.9, 3.1, 0.2, '💐 샘플 추모 정원', '다른 보호자들의 따뜻한 기억');

  // 입구 게이트
  {
    const g = new THREE.Group(); g.position.set(0, 0, 20.4); scene.add(g);
    const cream = new THREE.MeshStandardMaterial({ color: 0xfff1de, roughness: 0.8 });
    for (const sx of [-2.75, 2.75]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 3.5, 12), cream); post.position.set(sx, 1.75, 0); g.add(post); addCollider(sx, 20.4, 0.4); }
    const arc = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.15, 8, 30, Math.PI), new THREE.MeshStandardMaterial({ color: 0xffc4d2, roughness: 0.7, emissive: 0xff9fb8, emissiveIntensity: 0.12 }));
    arc.position.set(0, 3.45, 0); g.add(arc);
    const cv = document.createElement('canvas'); drawWelcomeSign(cv);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.2 });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.295), mat); banner.position.set(0, 4.55, 0.02); g.add(banner);
    const bannerBack = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.295), mat); bannerBack.position.set(0, 4.55, -0.01); bannerBack.rotation.y = Math.PI; g.add(bannerBack);
    for (const sx of [-1.85, 1.85]) { const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), cream); cord.position.set(sx, 3.72, 0.02); g.add(cord); }
    for (const sx of [-2.75, 2.75]) {
      const lampMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffcc6a, emissiveIntensity: 0.6, roughness: 0.4 }), 1.25);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), lampMat); orb.position.set(sx, 3.72, 0); g.add(orb);
      const sp = makeGlowSprite(glowTex, 0xffd88a, 1.8, 0); sp.position.set(sx, 3.72, 0); g.add(sp); regGlow(sp, 0.75);
    }
  }

  /* ══════════════ 가로등 ══════════════ */
  {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x7a5c4c, roughness: 0.85 });
    const lampMat = regLantern(new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffc96a, emissiveIntensity: 0.65, roughness: 0.4 }), 1.3);
    LAMP_POS.forEach(([x, z]) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 10), postMat); base.position.y = 0.11; g.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.7, 10), postMat); pole.position.y = 1.45; g.add(pole);
      const arm = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 14, Math.PI), postMat); arm.position.set(0, 2.78, 0); g.add(arm);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), lampMat); orb.position.set(0, 2.6, 0); g.add(orb);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.17, 12), postMat); cap.position.set(0, 2.86, 0); g.add(cap);
      const sp = makeGlowSprite(glowTex, 0xffd48a, 2.2, 0); sp.position.set(0, 2.6, 0); g.add(sp); regGlow(sp, 0.7);
      addPool(x, z, 3.4, 0xffcf8a, 0.55, 0.05);
      addCollider(x, z, 0.26);
    });
  }

  /* ══════════════ 배경 나무 · 수풀 ══════════════ */
  {
    const bTrunk = new THREE.MeshStandardMaterial({ color: 0x8d6248, roughness: 0.95 });
    const positions = [[-33, -15, 1.05, 0x9fd6a4], [32.5, -14, 1.15, 0x8fcfa8], [-24, 8.5, 0.95, 0xffd0dc], [24.5, 8.0, 1.0, 0x9fd6a4], [-28.5, -50.5, 1.05, 0x8fcfa8], [30.5, -28.5, 0.95, 0xb7dfb2], [-26, -2, 0.9, 0x9fd6a4], [26.2, -2.5, 0.95, 0xffd0dc], [-22, 15.5, 0.85, 0x9fd6a4], [22.5, 15.0, 0.9, 0xc3e6c0], [-34.5, -39, 1.2, 0x8fcfa8], [34.5, -39, 1.2, 0xb7dfb2], [-25.5, -47.5, 1.1, 0x9fd6a4], [25.8, -47.5, 1.1, 0x9fd6a4], [-26, -63, 1.15, 0x8fcfa8], [28.5, -68, 1.2, 0xb7dfb2], [4.2, -80, 1.15, 0x9fd6a4], [23.5, -80, 1.1, 0x8fcfa8], [-5, -80, 1.05, 0xb7dfb2]];
    positions.forEach(([x, z, s, c]) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 3.4, 10), bTrunk); tr.position.y = 1.7; g.add(tr);
      const cm = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, emissive: c, emissiveIntensity: 0.04 });
      [[0, 4.6, 0, 2.1], [-1.5, 3.9, 0.4, 1.5], [1.5, 4.0, -0.3, 1.6], [0.2, 5.8, 0.3, 1.3]].forEach(([bx, by, bz, br]) => {
        const b = new THREE.Mesh(new THREE.SphereGeometry(br, 12, 10), cm); b.position.set(bx, by, bz); b.scale.y = 0.85; g.add(b);
      });
      addCollider(x, z, 1.0 * s);
    });
    // 수풀
    const bushPos = [[-8.5, 5.0], [8.5, 5.0], [-8.8, -4.2], [8.8, -4.2], [-21, 5.8], [21, 5.8], [-21, -9.4], [21, -9.4], [-6.5, 18.5], [6.5, 18.5], [-9.5, 14.5], [9.5, 14.5], [-12, -11], [12, -11]];
    const bushCols = [0x8fca96, 0x9fd6a4, 0x7fbf8f, 0xa9d9a2];
    bushPos.forEach(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      [[0, 0.42, 0, 0.62], [0.5, 0.34, 0.1, 0.45], [-0.48, 0.36, -0.06, 0.48]].forEach(([bx, by, bz, br], k) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(br, 12, 9), new THREE.MeshStandardMaterial({ color: bushCols[(i + k) % bushCols.length], roughness: 0.95 }));
        m.position.set(bx, by, bz); m.scale.y = 0.82; g.add(m);
      });
      // 수풀 꽃 몇 점
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + i;
        const bfm = new THREE.MeshStandardMaterial({ color: [0xffb3c6, 0xfff0d0, 0xffd6a0, 0xd8c8ff][(i + k) % 4], roughness: 0.7, emissive: [0xffb3c6, 0xfff0d0, 0xffd6a0, 0xd8c8ff][(i + k) % 4], emissiveIntensity: 0.05 });
        flowerMats.push({ mat: bfm, night: 1.6 });
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), bfm);
        f.position.set(Math.cos(a) * 0.5, 0.62, Math.sin(a) * 0.5); g.add(f);
      }
      addCollider(x, z, 0.72);
    });
  }

  /* ══════════════ 잔디 · 들꽃 (인스턴스) ══════════════ */
  {
    const okSpot = (x, z, pad) => {
      if (x < -46 || x > 46 || z < -84 || z > 28) return false;
      if (onPath(x, z, pad)) return false;
      const e = (x * x) / (10.2 * 10.2) + (z * z) / (7.3 * 7.3);
      if (e < 1) return false;
      for (const c of colliders) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return false;
      if (Math.hypot(x - TREE.x, z - TREE.z) < 3.0) return false;
      for (const h of HALL_META) {
        if (x > h.cx - h.halfW - 2.2 && x < h.cx + h.halfW + 2.2 && z > h.zN - 2.2 && z < h.zS + 2.6) return false;
      }
      return true;
    };
    // 들꽃 — 작고 동그란 봉오리 꽃들. 밤이 되면(timeMode) 은은하게 스스로 빛난다
    const flowerPalette = [0xffb3c6, 0xfff0d0, 0xffd6a0, 0xd8c8ff, 0xffc4c4, 0xa8d8ff, 0xffe08a];
    const fStem = new THREE.CylinderGeometry(0.02, 0.025, 0.26, 4);
    const fHead = new THREE.SphereGeometry(0.085, 6, 5);
    const fCore = new THREE.SphereGeometry(0.035, 5, 4);
    const fCount = 420;
    const stemInst = new THREE.InstancedMesh(fStem, new THREE.MeshStandardMaterial({ color: 0x6aa872, roughness: 0.9 }), fCount);
    const flowerCoreMat = new THREE.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.6, emissive: 0xffd76a, emissiveIntensity: 0.2 });
    flowerMats.push({ mat: flowerCoreMat, base: 0.2, night: 1.8 });
    const fRec = [];
    let n = 0, guard = 0;
    while (n < fCount && guard < 16000) {
      guard++;
      const x = -44 + rnd() * 88, z = -82 + rnd() * 110;
      if (!okSpot(x, z, 0.5)) continue;
      const s = 0.75 + rnd() * 0.9;
      fRec.push({ x, z, s, col: flowerPalette[Math.floor(rnd() * flowerPalette.length)] });
      dummy.position.set(x, 0.13 * s + 0.02, z); dummy.rotation.set(0, 0, (rnd() - 0.5) * 0.3); dummy.scale.set(1, s, 1); dummy.updateMatrix();
      stemInst.setMatrixAt(n, dummy.matrix);
      n++;
    }
    stemInst.count = n; stemInst.instanceMatrix.needsUpdate = true;
    stemInst.frustumCulled = false;
    scene.add(stemInst);
    const haloPos = new Float32Array(n * 3), haloCol = new Float32Array(n * 3);
    const cTmpF = new THREE.Color();
    for (let k = 0; k < flowerPalette.length; k++) {
      const list = fRec.filter((r) => r.col === flowerPalette[k]);
      if (!list.length) continue;
      const hm = new THREE.MeshStandardMaterial({ color: flowerPalette[k], roughness: 0.7, emissive: flowerPalette[k], emissiveIntensity: 0.05 });
      flowerMats.push({ mat: hm, night: 1.55 });
      const heads = new THREE.InstancedMesh(fHead, hm, list.length);
      const cores = new THREE.InstancedMesh(fCore, flowerCoreMat, list.length);
      list.forEach((r, i) => {
        dummy.position.set(r.x, 0.29 * r.s, r.z); dummy.rotation.set(rnd(), rnd() * 3, rnd()); dummy.scale.set(r.s, r.s * 0.75, r.s); dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);
        dummy.position.set(r.x, 0.33 * r.s, r.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(r.s, r.s, r.s); dummy.updateMatrix();
        cores.setMatrixAt(i, dummy.matrix);
      });
      heads.instanceMatrix.needsUpdate = true; cores.instanceMatrix.needsUpdate = true;
      heads.frustumCulled = false; cores.frustumCulled = false;
      scene.add(heads, cores);
    }
    fRec.forEach((r, i) => {
      haloPos[i * 3] = r.x; haloPos[i * 3 + 1] = 0.3 * r.s + 0.02; haloPos[i * 3 + 2] = r.z;
      cTmpF.setHex(r.col).lerp(new THREE.Color(0xffffff), 0.12);
      haloCol[i * 3] = cTmpF.r; haloCol[i * 3 + 1] = cTmpF.g; haloCol[i * 3 + 2] = cTmpF.b;
    });
    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
    haloGeo.setAttribute('color', new THREE.BufferAttribute(haloCol, 3));
    flowerHaloMat = new THREE.PointsMaterial({ size: 0.95, map: glowTex, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
    const flowerHalo = new THREE.Points(haloGeo, flowerHaloMat); flowerHalo.frustumCulled = false; flowerHalo.renderOrder = 7; scene.add(flowerHalo);

    // 풀숲 포기
    const tuftGeo = new THREE.ConeGeometry(0.12, 0.34, 4);
    const tuftInst = new THREE.InstancedMesh(tuftGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 640);
    let tn = 0; guard = 0;
    while (tn < 640 && guard < 16000) {
      guard++;
      const x = -44 + rnd() * 88, z = -82 + rnd() * 110;
      if (!okSpot(x, z, 0.2)) continue;
      const s = 0.7 + rnd() * 0.9;
      dummy.position.set(x, 0.17 * s, z); dummy.rotation.set((rnd() - 0.5) * 0.25, rnd() * 3, (rnd() - 0.5) * 0.25); dummy.scale.set(s, s, s); dummy.updateMatrix();
      tuftInst.setMatrixAt(tn, dummy.matrix);
      fcol.setHex([0x8cc48a, 0x9bd096, 0x7fbb84, 0xa5d79c][Math.floor(rnd() * 4)]); tuftInst.setColorAt(tn, fcol);
      tn++;
    }
    tuftInst.count = tn; tuftInst.instanceMatrix.needsUpdate = true; if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    scene.add(tuftInst);
  }

  /* ══════════════ 하늘 구름 (둥실) · 반딧불 ══════════════ */
  const skyClouds = [];
  {
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xcfd6ff, emissiveIntensity: 0.08 });
    [[-28, 21, -46, 2.8], [24, 24, -52, 3.2], [4, 26, -60, 2.4], [-38, 18, -20, 2.2], [40, 20, -24, 2.6], [10, 22, 20, 2.2], [-22, 23, 26, 2.0]].forEach(([x, y, z, s], i) => {
      const g = new THREE.Group();
      [[0, 0, 0, 0.66], [0.6, 0.12, 0, 0.52], [-0.62, 0.06, 0.05, 0.5], [1.05, -0.05, 0, 0.38], [-1.05, -0.03, -0.02, 0.36], [0.2, 0.34, 0, 0.42]].forEach(([cx, cy, cz, r]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), cm); m.position.set(cx, cy, cz); m.scale.z = 0.7; g.add(m);
      });
      g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
      skyClouds.push({ g, x, y, z, phase: i * 1.7, speed: 0.25 + (i % 3) * 0.12 });
    });
  }
  // 반딧불
  const ffCount = 64;
  const ffBase = new Float32Array(ffCount * 3), ffPos = new Float32Array(ffCount * 3), ffPh = new Float32Array(ffCount);
  {
    let i = 0, guard = 0;
    while (i < ffCount && guard < 4000) {
      guard++;
      let x, z;
      const zone = i % 4;
      if (zone === 0) { const a = rnd() * TAU; x = Math.cos(a) * (10 + rnd() * 4); z = Math.sin(a) * (7 + rnd() * 4); }
      else if (zone === 1) { x = (rnd() - 0.5) * 12; z = -13 - rnd() * 9; }
      else if (zone === 2) { x = -11 - rnd() * 11; z = -8 + rnd() * 12; }
      else { x = 11 + rnd() * 11; z = -8 + rnd() * 12; }
      ffBase[i * 3] = x; ffBase[i * 3 + 1] = 0.7 + rnd() * 1.8; ffBase[i * 3 + 2] = z;
      ffPh[i] = rnd() * TAU; i++;
    }
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ size: 0.34, map: glowTex, color: 0xfff0a8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const fireflies = new THREE.Points(ffGeo, ffMat); fireflies.frustumCulled = false; fireflies.renderOrder = 8; scene.add(fireflies);

  /* ══════════════ 파티클 풀 ══════════════ */
  const fxPetal = new ParticlePool(scene, petalTex, { max: 90, blending: THREE.NormalBlending, gravity: -0.5, drag: 0.7, swirl: 0.9 });
  const fxStar = new ParticlePool(scene, starTex, { max: 110, blending: THREE.AdditiveBlending, gravity: -0.15, drag: 0.6, swirl: 0.5 });
  const fxHeart = new ParticlePool(scene, heartTex, { max: 70, blending: THREE.NormalBlending, gravity: -0.2, drag: 0.7, swirl: 0.7 });
  function setFxScale(s) { fxPetal.setScale(s); fxStar.setScale(s); fxHeart.setScale(s); }
  function burst(kind, pos) {
    const p = pos.clone ? pos.clone() : new THREE.Vector3(pos.x, pos.y, pos.z);
    if (kind === 'petal') {
      fxPetal.burst(p, { count: 22, colors: [0xffb3c6, 0xffd9e2, 0xfff3f6, 0xffc9a8, 0xfff0b0], speed: 0.9, up: 1.5, size: 0.21, life: 3.4, radius: 0.35 });
      fxStar.burst(p, { count: 8, colors: [0xffe08a, 0xffffff], speed: 0.6, up: 1.1, size: 0.19, life: 2.2, radius: 0.25 });
    } else if (kind === 'star') {
      fxStar.burst(p, { count: 24, colors: [0xffe08a, 0xfff3c4, 0xc9b0ff, 0xa8d8ff], speed: 0.85, up: 1.7, size: 0.23, life: 2.9, radius: 0.35 });
    } else {
      fxHeart.burst(p, { count: 16, colors: [0xff9fb8, 0xffc4d4, 0xffe08a], speed: 0.7, up: 1.5, size: 0.23, life: 2.9, radius: 0.3 });
      fxStar.burst(p, { count: 9, colors: [0xffe08a, 0xffffff], speed: 0.6, up: 1.3, size: 0.19, life: 2.2, radius: 0.25 });
    }
  }

  /* ══════════════ 시간대 ══════════════ */
  const cur = {}; let target = null;
  for (const k of COLOR_KEYS) cur[k] = new THREE.Color();
  for (const k of NUM_KEYS) cur[k] = 0;
  for (const k of VEC_KEYS) cur[k] = [0, 0, 0];
  // 프리셋의 색 문자열을 THREE.Color로 미리 변환 (보간용)
  const PRESET_C = {};
  for (const mk of Object.keys(PRESETS)) {
    const o = Object.assign({}, PRESETS[mk]);
    for (const ck of COLOR_KEYS) o[ck] = new THREE.Color(PRESETS[mk][ck]);
    PRESET_C[mk] = o;
  }
  let skyDirty = true, mode = 'day';

  function copyPreset(dst, src) {
    for (const k of COLOR_KEYS) dst[k].copy(src[k]);
    for (const k of NUM_KEYS) dst[k] = src[k];
    for (const k of VEC_KEYS) dst[k] = src[k].slice();
  }
  function paintSky() {
    const g = skyCtx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#' + cur.skyTop.getHexString());
    g.addColorStop(0.52, '#' + cur.skyMid.getHexString());
    g.addColorStop(1, '#' + cur.skyBot.getHexString());
    skyCtx.fillStyle = g; skyCtx.fillRect(0, 0, 16, 512);
    skyTex.needsUpdate = true;
  }
  const _c = new THREE.Color();
  function applyLook() {
    hemi.color.copy(cur.hemiSky); hemi.groundColor.copy(cur.hemiGround); hemi.intensity = cur.hemiInt;
    dir.color.copy(cur.dir); dir.intensity = cur.dirInt; dir.position.set(cur.dirPos[0], cur.dirPos[1], cur.dirPos[2]);
    scene.fog.color.copy(cur.fog); scene.fog.near = cur.fogNear; scene.fog.far = cur.fogFar;
    renderer.toneMappingExposure = cur.exposure;
    starsMat.opacity = cur.stars;
    sunMat.opacity = cur.sunOp; sunMesh.visible = cur.sunOp > 0.02;
    sunMesh.position.set(cur.sunPos[0], cur.sunPos[1], cur.sunPos[2]);
    sunGlow.position.copy(sunMesh.position); sunGlow.material.opacity = cur.sunOp * 0.85;
    moonMat.opacity = cur.moonOp; moonMesh.visible = cur.moonOp > 0.02; moonGlow.material.opacity = cur.moonOp * 0.8;
    moonSpot.material.opacity = cur.moonOp * 0.5;
    ffMat.opacity = cur.fireflies; pondStarsMat.opacity = cur.pondStars;
    pondMat.emissiveIntensity = cur.pondE;
    dir.color.getHex(); amb.intensity = 0.18 + cur.hemiInt * 0.08;
    for (const g of glows) g.mat.opacity = g.base * cur.glow;
    for (const p of pools) p.mat.opacity = p.base * cur.glow;
    for (const g of indoorGlows) g.mat.opacity = Math.min(1, g.base * cur.indoor);
    for (const l of interiorLights) l.intensity = l.userData.base * cur.indoor;
    for (const l of lanternMats) l.mat.emissiveIntensity = l.base * cur.lantern;
    for (const f of flowerMats) f.mat.emissiveIntensity = (f.base != null ? f.base : 0.05) + cur.flowerGlow * f.night;
    if (flowerHaloMat) flowerHaloMat.opacity = cur.flowerGlow * 0.62;
    fruitMat.emissiveIntensity = cur.starFruit;
    for (const r of skyRainbowMats) r.mat.opacity = r.base * cur.rainbow * 0.65;
    if (skyDirty) { paintSky(); skyDirty = false; }
    if (mode !== lastHookMode) { lastHookMode = mode; for (const fn of timeHooks) { try { fn(mode); } catch (e) { /* ignore */ } } }
  }
  function setTime(newMode, instant = false) {
    mode = PRESETS[newMode] ? newMode : 'day';
    target = PRESET_C[mode];
    if (instant) { copyPreset(cur, target); target = null; skyDirty = true; applyLook(); }
    return mode;
  }
  setTime('day', true);

  /* ══════════════ 이동 · 충돌 · 높이 ══════════════ */
  function canStand(x, z) {
    if (x < -36 || x > 36 || z < -80 || z > 22.2) return false;
    const e = (x * x) / (9.6 * 9.6) + (z * z) / (6.7 * 6.7);
    if (e < 1) return Math.abs(x) <= BRIDGE.corridor;
    for (const c of colliders) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r * c.r) return false; }
    return true;
  }
  function heightAt(x, z) {
    if (Math.abs(x) <= 1.62 && Math.abs(z) <= BRIDGE.half) return archH(z) + 0.085;
    return 0;
  }
  function onBridge(x, z) { return Math.abs(x) <= 1.62 && Math.abs(z) <= BRIDGE.half - 0.1; }


  /* ══════════════ 별빛 지기 루미 — 3D 모션 · 기억의 나무 주변 유영/따라다니기 (v1.2.1) ══════════════ */
  const playerPos = { x: 0, z: 14.8 };
  function setPlayerPos(x, z) { playerPos.x = x; playerPos.z = z; }
  const LUMI = {
    treeMin: 3.05,       // 나무 화단(반지름 2.5) + 몸 여유 — 줄기·화단 관통 방지
    colliderPad: 0.58,   // 벤치·게시판·안내판 등 충돌체 여유
    nearFull: 5.2,       // 이 반경 안이면 플레이어 곁을 따라다님
    nearZero: 8.6,       // 이 반경 밖이면 나무 주변 유영으로 복귀
    playerMin: 1.0,      // 플레이어와 너무 겹치지 않도록 최소 거리
    yMin: 0.95, yMax: 2.05
  };
  function lumiPushOut(p) {
    let dx = p.x - TREE.x, dz = p.z - TREE.z, d = Math.hypot(dx, dz);
    if (d < LUMI.treeMin) { const k = LUMI.treeMin / (d || 1); p.x = TREE.x + dx * k; p.z = TREE.z + dz * k; }
    for (const c of colliders) {
      dx = p.x - c.x; dz = p.z - c.z; d = Math.hypot(dx, dz);
      const r = c.r + LUMI.colliderPad;
      if (d < r) { const k = r / (d || 1); p.x = c.x + dx * k; p.z = c.z + dz * k; }
    }
    // 나무 최소 거리 재확인
    dx = p.x - TREE.x; dz = p.z - TREE.z; d = Math.hypot(dx, dz);
    if (d < LUMI.treeMin) { const k = LUMI.treeMin / (d || 1); p.x = TREE.x + dx * k; p.z = TREE.z + dz * k; }
    return p;
  }
  const _lumiTarget = { x: 0, z: 0 };
  const _lumiBurst = new THREE.Vector3();
  function updateLumi(dt, time) {
    // 1) 플레이어가 기억의 나무 근처인지 — 가까우면 1, 멀면 0으로 부드럽게
    const pd = Math.hypot(playerPos.x - TREE.x, playerPos.z - TREE.z);
    const near = 1 - clamp((pd - LUMI.nearFull) / (LUMI.nearZero - LUMI.nearFull), 0, 1);
    lumi.followW += (near - lumi.followW) * (1 - Math.exp(-dt * 2.6));
    const w = lumi.followW;

    // 2) 나무 주변 유영(순찰) — 천천히 도는 궤도 · 반지름도 숨쉬듯 변화
    lumi.orbitA += dt * lumi.orbitDir * (0.34 + 0.10 * Math.sin(time * 0.27));
    const orbitR = 3.55 + 0.42 * Math.sin(time * 0.37) + 0.18 * Math.sin(time * 0.91 + 0.7);
    const ox = TREE.x + Math.cos(lumi.orbitA) * orbitR;
    const oz = TREE.z + Math.sin(lumi.orbitA) * orbitR;

    // 3) 플레이어 곁을 옆·대각선으로 오가는 목표 — 보는 화면(카메라) 기준 좌우 옆(30°~75°)을 번갈아 쓸고 다님
    //    (나무 뒤나 화면 한가운데를 가리지 않고, 플레이어 옆·대각선을 이리저리 따라다니는 느낌)
    const camA = Math.atan2(camera.position.x - playerPos.x, camera.position.z - playerPos.z);
    const side = Math.sin(time * 0.17 + 0.6) >= 0 ? 1 : -1;
    const sweepMag = 1.30 + 0.22 * Math.sin(time * 0.85 + 0.3) + 0.07 * Math.sin(time * 1.7);   // 1.01 ~ 1.59 rad — 플레이어 옆·대각선
    const followR = 1.15 + 0.12 * Math.sin(time * 1.05 + 0.4) + 0.04 * Math.sin(time * 2.3);
    let fx = 0, fz = 0, found = false;
    // 후보가 나무 화단 안이면(플레이어가 나무 가까이 붙어 있을 때) 각도만 옆으로 비켜 나무 밖 자리를 찾는다
    for (let k = 0; k <= 12 && !found; k++) {
      const dirs = k === 0 ? [0] : [1, -1];
      for (const sg of dirs) {
        const a = camA + side * sweepMag + sg * k * 0.13;
        const cx = playerPos.x + Math.cos(a) * followR, cz = playerPos.z + Math.sin(a) * followR;
        if (Math.hypot(cx - TREE.x, cz - TREE.z) >= LUMI.treeMin + 0.12) { fx = cx; fz = cz; found = true; break; }
      }
    }
    if (!found) { fx = ox; fz = oz; }
    _lumiTarget.x = ox + (fx - ox) * w;
    _lumiTarget.z = oz + (fz - oz) * w;
    lumiPushOut(_lumiTarget);

    // 4) 부드러운 3D 이동(뒤따라오는 스프링 느낌) · 속도
    const px = lumi.x, pz = lumi.z;
    const chase = 1 - Math.exp(-dt * (1.9 + w * 1.5));
    lumi.x += (_lumiTarget.x - lumi.x) * chase;
    lumi.z += (_lumiTarget.z - lumi.z) * chase;
    lumiPushOut(lumi);
    // 플레이어와 너무 겹칠 때만 살짝 옆으로 비켜냄(나무 밖자리로)
    {
      let dx = lumi.x - playerPos.x, dz = lumi.z - playerPos.z; const pd2 = Math.hypot(dx, dz);
      if (pd2 < LUMI.playerMin) {
        const r = pd2 > 0.01 ? LUMI.playerMin / pd2 : 1, nx = playerPos.x + (pd2 > 0.01 ? dx : 1) * r, nz = playerPos.z + (pd2 > 0.01 ? dz : 0) * r;
        if (Math.hypot(nx - TREE.x, nz - TREE.z) >= LUMI.treeMin) { lumi.x = nx; lumi.z = nz; }
        else {
          // 나무 쪽은 막혔으로 접선 방향 중 나무에서 더 먼 쪽으로 미끄러짐
          const tx = -(dz / (pd2 || 1)), tz = dx / (pd2 || 1);
          const a1x = playerPos.x + tx * LUMI.playerMin, a1z = playerPos.z + tz * LUMI.playerMin;
          const a2x = playerPos.x - tx * LUMI.playerMin, a2z = playerPos.z - tz * LUMI.playerMin;
          if (Math.hypot(a1x - TREE.x, a1z - TREE.z) >= Math.hypot(a2x - TREE.x, a2z - TREE.z)) { lumi.x = a1x; lumi.z = a1z; } else { lumi.x = a2x; lumi.z = a2z; }
        }
      }
    }
    const vx = (lumi.x - px) / dt, vz = (lumi.z - pz) / dt;
    const instSpeed = Math.hypot(vx, vz);
    lumi.speed += (instSpeed - lumi.speed) * Math.min(1, dt * 5);

    // 5) 높이 — 상하 호버링 바운스 + 기쁨 모션 상승 + 안전 높이 클램프
    let joy = 0, joySpin = 0;
    if (lumi.joyT >= 0) {
      lumi.joyT += dt;
      const t = clamp(lumi.joyT / lumi.joyDur, 0, 1);
      joy = Math.sin(Math.PI * t);                       // 0→1→0 부드러운 상승
      joySpin = (1 - Math.pow(1 - t, 2.2)) * TAU;        // ease-out — 한 바퀴 회전
      if (lumi.joyT >= lumi.joyDur) { lumi.joyT = -1; joy = 0; joySpin = 0; }
    }
    const hover = 1.16 + Math.sin(time * 1.9) * 0.10 + Math.sin(time * 3.1 + 0.6) * 0.035;
    lumi.y += ((hover + joy * 0.42) - lumi.y) * (1 - Math.exp(-dt * 8));
    lumi.y = clamp(lumi.y, LUMI.yMin, LUMI.yMax + 0.45);

    // 6) 시선(yaw) — 이동 방향을 향하되 플레이어가 가까우면 플레이어를 부드럽게 바라봄
    const lookA = Math.atan2(playerPos.x - lumi.x, playerPos.z - lumi.z);
    const travelA = instSpeed > 0.12 ? Math.atan2(vx, vz) : lumi.yaw;
    const faceW = w * (instSpeed > 0.5 ? 0.68 : 0.94);
    const desiredYaw = travelA + (((lookA - travelA + Math.PI * 3) % TAU) - Math.PI) * faceW;
    const prevYaw = lumi.yaw;
    lumi.yaw += (((desiredYaw - lumi.yaw + Math.PI * 3) % TAU) - Math.PI) * (1 - Math.exp(-dt * 4.2));
    const dyaw = lumi.yaw - prevYaw;
    const yawRate = dyaw / Math.max(dt, 0.0001);

    // 7) 별 몸체 3D 기울기(banking · pitch) — 회전 방향으로 기울고 속도만큼 앞으로 숙임
    const targetRoll = clamp(-yawRate * 0.30, -0.42, 0.42) * (0.35 + Math.min(0.65, lumi.speed * 0.45));
    const targetPitch = clamp(0.06 + lumi.speed * 0.11, 0, 0.34) - joy * 0.12;
    const kTilt = 1 - Math.exp(-dt * 5);
    lumi.roll += (targetRoll - lumi.roll) * kTilt;
    lumi.pitch += (targetPitch - lumi.pitch) * kTilt;

    // 8) 3D 그룹에 적용
    npc.position.set(lumi.x, lumi.y, lumi.z);
    npc.rotation.y = lumi.yaw + joySpin;
    npc.rotation.x = lumi.pitch + Math.sin(time * 1.7 + 0.5) * 0.035;
    npc.rotation.z = lumi.roll + Math.sin(time * 1.3) * 0.05;
    npcAnchor.set(lumi.x, lumi.y + 0.88, lumi.z);

    // 9) 별 몸체 — 숨쉬는 스케일 · 살짝 비틀림 · 발광 펄스
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.5);
    npcParts.body.rotation.y = Math.sin(time * 0.95) * 0.28;
    npcParts.body.rotation.x = Math.sin(time * 1.2 + 0.4) * 0.10;
    const bs = 1 + 0.035 * pulse + joy * 0.10;
    npcParts.body.scale.set(bs, 1.25 * (1 + 0.045 * Math.sin(time * 2.1 + 0.6)) * (1 + joy * 0.08), bs);
    npcParts.bodyMat.emissiveIntensity = 1.2 * cur.lantern * (0.82 + 0.22 * pulse + joy * 0.7);

    // 10) 양 날개 펄럭임 — sin 파형 + 이동 속도·기쁨에 따른 박자 변화
    const flapRate = 4.8 + Math.min(5.5, lumi.speed * 3.4) + joy * 5.5;
    const flapAmp = 0.42 + Math.min(0.25, lumi.speed * 0.10) + joy * 0.26;
    for (const wd of npcParts.wings) {
      const s = wd.side;
      const beat = Math.sin(time * flapRate + (s > 0 ? 0 : 0.35));
      wd.pivot.rotation.z = s * (0.32 + beat * flapAmp);
      wd.pivot.rotation.y = -s * (0.08 + beat * 0.12);
      wd.pivot.position.y = wd.baseY + beat * 0.03;
      wd.wing.scale.set(1.25 * (1 + 0.05 * beat), 0.7, 0.22);
    }

    // 11) 천사 링(후광) — 미세 회전(세차) · 기울기 · 상하 호흡 · 발광
    lumi.haloSpin += dt * (0.85 + joy * 5.0);
    npcParts.halo.rotation.y = lumi.haloSpin;
    npcParts.halo.rotation.x = Math.sin(time * 1.15) * 0.10;
    npcParts.halo.rotation.z = Math.cos(time * 0.9) * 0.09;
    npcParts.halo.position.y = 0.44 + Math.sin(time * 2.2) * 0.045 + joy * 0.06;
    npcParts.ringMat.emissiveIntensity = 0.85 + 0.35 * pulse + joy * 1.1;

    // 12) 별빛 후광 · 발밑 별빛 웅덩이 — 은은한 발광 펄스(기쁨 때 더 밝게)
    const gPulse = 0.30 + 0.10 * Math.sin(time * 2.4) + joy * 0.6;
    const glowScale = 2.0 + 0.22 * Math.sin(time * 2.0) + joy * 0.9;
    npcParts.glow.scale.set(glowScale, glowScale, 1);
    npcParts.glow.material.opacity = clamp(gPulse * (0.45 + 0.65 * cur.glow), 0, 1);
    npcParts.groundGlow.position.set(lumi.x, 0.05, lumi.z);
    const gs = 2.3 + 0.2 * Math.sin(time * 1.6 + 0.5) + joy * 0.8;
    npcParts.groundGlow.scale.set(gs, gs, 1);
    npcParts.groundGlow.material.opacity = clamp((0.24 + 0.07 * Math.sin(time * 1.5) + joy * 0.25) * (0.35 + 0.75 * cur.glow), 0, 1);

    // 13) 기억의 나무 주변 반짝이 — 루미 주변에 가끔 작은 별가루(성능 부담 없음)
    lumi.sparkT -= dt;
    if (lumi.sparkT <= 0) {
      lumi.sparkT = 1.6 + Math.random() * 2.2;
      _lumiBurst.set(lumi.x + (Math.random() - 0.5) * 0.6, lumi.y + 0.15, lumi.z + (Math.random() - 0.5) * 0.6);
      fxStar.burst(_lumiBurst, { count: 3, colors: [0xffe08a, 0xfff3c4, 0xffffff], speed: 0.22, up: 0.5, size: 0.15, life: 1.6, radius: 0.35 });
    }
    // 별 열매 은은한 반짝임 (applyLook 이후 덮어쓰기)
    fruitMat.emissiveIntensity = cur.starFruit * (0.86 + 0.14 * Math.sin(time * 1.2));
  }
  function npcCelebrate(kind = 'wish') {
    lumi.joyT = 0; lumi.joyDur = kind === 'wish' ? 1.75 : 1.45; lumi.joyKind = kind;
    _lumiBurst.set(lumi.x, lumi.y + 0.15, lumi.z);
    fxStar.burst(_lumiBurst, { count: 14, colors: [0xffe08a, 0xfff3c4, 0xc9b0ff, 0xffffff], speed: 0.7, up: 1.5, size: 0.21, life: 2.2, radius: 0.3 });
  }
  function lumiState() {
    return {
      x: +lumi.x.toFixed(2), y: +lumi.y.toFixed(2), z: +lumi.z.toFixed(2),
      yaw: +lumi.yaw.toFixed(3), roll: +lumi.roll.toFixed(3), pitch: +lumi.pitch.toFixed(3),
      speed: +lumi.speed.toFixed(2), followW: +lumi.followW.toFixed(2),
      distTree: +Math.hypot(lumi.x - TREE.x, lumi.z - TREE.z).toFixed(2),
      distPlayer: +Math.hypot(lumi.x - playerPos.x, lumi.z - playerPos.z).toFixed(2),
      playerTreeDist: +Math.hypot(playerPos.x - TREE.x, playerPos.z - TREE.z).toFixed(2),
      joy: lumi.joyT >= 0, joyT: +Math.max(0, lumi.joyT).toFixed(2), joyKind: lumi.joyKind,
      wingAngle: +npcParts.wings[0].pivot.rotation.z.toFixed(3),
      haloSpin: +lumi.haloSpin.toFixed(2), haloY: +npcParts.halo.position.y.toFixed(3),
      glowOpacity: +(npcParts.glow.material.opacity || 0).toFixed(3),
      bubbleAnchor: [+npcAnchor.x.toFixed(2), +npcAnchor.y.toFixed(2), +npcAnchor.z.toFixed(2)],
      tree: [TREE.x, TREE.z]
    };
  }

  /* ══════════════ 업데이트 ══════════════ */
  function update(dt, time) {
    if (target) {
      const k = 1 - Math.exp(-dt * 3.2);
      const before = cur.skyTop.getHex() + '' + cur.skyBot.getHex() + '' + cur.skyMid.getHex();
      for (const ck of COLOR_KEYS) cur[ck].lerp(target[ck], k);
      for (const nk of NUM_KEYS) cur[nk] += (target[nk] - cur[nk]) * k;
      for (const vk of VEC_KEYS) for (let i = 0; i < 3; i++) cur[vk][i] += (target[vk][i] - cur[vk][i]) * k;
      skyDirty = true;
      let done = true;
      for (const nk of NUM_KEYS) if (Math.abs(target[nk] - cur[nk]) > 0.002) { done = false; break; }
      if (done) { copyPreset(cur, target); target = null; skyDirty = true; }
    }
    applyLook();
    // 밤 들꽃의 은은한 반짝임
    if (cur.flowerGlow > 0.01) {
      if (flowerHaloMat) flowerHaloMat.opacity = cur.flowerGlow * (0.56 + 0.14 * Math.sin(time * 1.5));
      for (let i = 0; i < flowerMats.length; i++) {
        const f = flowerMats[i];
        f.mat.emissiveIntensity = (f.base != null ? f.base : 0.05) + cur.flowerGlow * f.night * (0.86 + 0.14 * Math.sin(time * 1.7 + i * 1.3));
      }
    }

    // 연못 잔물결
    for (const r of ripples) {
      const t = ((time * 0.32 + r.phase) % 2.2) / 2.2;
      r.mesh.scale.setScalar(0.6 + t * 3.6);
      r.mesh.material.opacity = (1 - t) * 0.28;
    }
    // 둥실 등불
    for (const f of floatLanterns) {
      f.g.position.y = f.baseY + Math.sin(time * 1.25 + f.phase) * 0.035;
      f.g.rotation.y = Math.sin(time * 0.4 + f.phase) * 0.25;
      f.core.position.y = 0.2 + Math.sin(time * 2.2 + f.phase) * 0.012;
    }
    // 매다는 소원등
    for (const l of wishLanterns) {
      const ph = l.userData.phase || 0;
      l.rotation.x = Math.sin(time * 1.1 + ph) * 0.06;
      l.rotation.z = Math.cos(time * 0.9 + ph) * 0.05;
      if (l.userData.pop != null) {
        l.userData.pop = Math.min(1, l.userData.pop + dt * 2.2);
        const p = l.userData.pop;
        l.scale.setScalar(0.01 + (1.12 * p - 0.12 * p * p) * 0.98);
        if (p >= 1) { l.scale.setScalar(1); delete l.userData.pop; }
      }
    }
    // 별빛 지기 루미 — 3D 모션 · 기억의 나무 주변 유영 · 플레이어 따라다니기 (v1.2.1)
    updateLumi(dt, time);
    // 하늘 구름
    for (const c of skyClouds) c.g.position.x = c.x + Math.sin(time * 0.04 * c.speed * 10 + c.phase) * 4.5;
    // 구름 (다리 끝) — 아주 느리게 숨쉬듯
    // 반딧불
    if (cur.fireflies > 0.02) {
      for (let i = 0; i < ffCount; i++) {
        const ph = ffPh[i];
        ffPos[i * 3] = ffBase[i * 3] + Math.sin(time * 0.55 + ph) * 1.3 + Math.sin(time * 0.23 + ph * 2) * 0.6;
        ffPos[i * 3 + 1] = ffBase[i * 3 + 1] + Math.sin(time * 0.8 + ph * 1.7) * 0.45;
        ffPos[i * 3 + 2] = ffBase[i * 3 + 2] + Math.cos(time * 0.47 + ph) * 1.3;
      }
      ffGeo.attributes.position.needsUpdate = true;
    }
    // 플롯 활성 링
    for (const p of plots) {
      const o = p.active ? 0.5 + 0.25 * Math.sin(time * 4.2) : 0;
      p.ringMat.opacity += (o - p.ringMat.opacity) * Math.min(1, dt * 8);
      if (p.kind === 'mine' && !p.pet) p.ringMat.opacity = Math.max(p.ringMat.opacity, 0.16 + 0.1 * Math.sin(time * 2.2));
    }
    // 파티클
    fxPetal.update(dt, time); fxStar.update(dt, time); fxHeart.update(dt, time);
    for (const fn of anim) fn(dt, time);
  }

  /* ══════════════ v1.1.3 화면 탭 판정 — 사진 · 미니 카드 · 빈 추모칸(등록 안내) ══════════════ */
  const _pickRay = new THREE.Raycaster();
  const _pickNdc = new THREE.Vector2();
  function visibleInTree(obj) { let o = obj; while (o) { if (o.visible === false) return false; o = o.parent; } return true; }
  /* 현재 위치(관 또는 야외) 기준으로 탭 가능한 대상만 모은다 — 벽 너머 다른 관·다른 구역은 제외 */
  function collectPickTargets(hallId) {
    const out = [];
    if (hallId) {
      for (const n of niches) {
        const hid = n.hallId || 'hall1';
        if (hid !== hallId) continue;
        if (n.pet) {
          if (n.photo && visibleInTree(n.photo)) out.push(n.photo);
          if (n._decorFrame && visibleInTree(n._decorFrame)) out.push(n._decorFrame);
        } else if (n.sign && visibleInTree(n.sign)) out.push(n.sign);
      }
      for (const gm of genericCards) {
        const gh = gm.userData.rbHallId || (gm.userData.rbGenericCard && gm.userData.rbGenericCard.hallId) || (gm.userData.rbPick && gm.userData.rbPick.hallId) || 'hall1';
        if (gh === hallId) out.push(gm);
      }
    } else {
      for (const p of plots) {
        if (p.pet) {
          if (p.photo && visibleInTree(p.photo)) out.push(p.photo);
          if (p._decorFrame && visibleInTree(p._decorFrame)) out.push(p._decorFrame);
        } else {
          if (p.sign && visibleInTree(p.sign)) out.push(p.sign);
          if (p.signBack && visibleInTree(p.signBack)) out.push(p.signBack);
        }
      }
    }
    return out;
  }
  /* NDC 좌표로 탭 판정 → { type:'main'|'memory'|'sign', plot } 또는 { type:'card', variant, hallId } */
  function pickAt(ndcX, ndcY, hallId) {
    const targets = collectPickTargets(hallId || null);
    if (!targets.length) return null;
    _pickNdc.set(ndcX, ndcY);
    _pickRay.setFromCamera(_pickNdc, camera);
    const hits = _pickRay.intersectObjects(targets, true);
    for (const hit of hits) {
      const inst = hit.object && hit.object.isInstancedMesh ? hit.object : null;
      if (inst && hit.instanceId != null && inst.userData.rbGenericCard) {
        const g = inst.userData.rbGenericCard;
        return { type: 'card', variant: g.variant, hallId: g.hallId, instanceId: hit.instanceId };
      }
      let o = hit.object, info = null;
      while (o && !info) { info = (o.userData && o.userData.rbPick) || null; o = o.parent; }
      if (!info) continue;
      if (info.type === 'card') return { type: 'card', variant: info.variant, hallId: info.hallId || hallId || 'hall1' };
      if (info.type === 'main') return { type: 'main', plot: info.plot, hallId: hallId || null };
      if (info.type === 'memory') return { type: 'memory', plot: info.plot, hallId: hallId || null };
      if (info.type === 'sign') return { type: 'sign', plot: info.plot };
    }
    return null;
  }
  /* 검증용: 현재 관(또는 야외)의 탭 가능한 대상들의 화면 NDC 좌표 */
  function pickDebugPoints(hallId) {
    camera.updateMatrixWorld();
    const targets = collectPickTargets(hallId || null);
    const out = [];
    const v = new THREE.Vector3();
    const box = new THREE.Box3();
    for (const obj of targets) {
      let info = null, o = obj;
      while (o && !info) { info = (o.userData && o.userData.rbPick) || null; o = o.parent; }
      if (info) {
        box.setFromObject(obj);
        if (box.isEmpty()) continue;
        box.getCenter(v); v.project(camera);
        out.push({ type: info.type, id: info.plot ? info.plot.id : null, kind: info.plot ? info.plot.kind : null, hallId: hallId || 'outdoor', variant: info.variant != null ? info.variant : null, nx: +v.x.toFixed(3), ny: +v.y.toFixed(3), z: +v.z.toFixed(3) });
      } else if (obj.isInstancedMesh && obj.userData.rbGenericCard) {
        const g = obj.userData.rbGenericCard;
        for (let i = 0; i < g.positions.length; i++) {
          v.set(g.positions[i][0], g.positions[i][1], g.positions[i][2]).project(camera);
          out.push({ type: 'card', id: null, kind: 'generic', hallId: g.hallId, variant: g.variant, instance: i, nx: +v.x.toFixed(3), ny: +v.y.toFixed(3), z: +v.z.toFixed(3) });
        }
      }
    }
    return out;
  }

  return {
    scene, camera, renderer, glowTex,
    setTime, getTimeMode: () => mode,
    canStand, heightAt, onBridge, update, applyLook,
    plots, plotsById, refreshBoards, addWishLantern, npc, npcAnchor, TREE,
    setPlayerPos, npcCelebrate, lumiState,
    niches, nicheById, pairedById, interactables: [...plots, ...niches], isInsideHall, hallAt, halls: HALL_META, HALL, seats,
    burst, setFxScale, addGlow, addPool, addCollider, colliders,
    onPath, BRIDGE, LAMP_POS, PATH_DISCS, PATH_SEGS,
    pickAt, pickDebugPoints, genericCards, guideBoards
  };
}
