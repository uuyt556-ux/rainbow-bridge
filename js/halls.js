/* ============================================================
   별빛 무지개다리 — 별빛 추모관 2~5관 (v1.2.4)
   2관 온실 보타닉관 · 3관 스타라이트 화이트관 · 4관 구름 갤러리관 · 5관 별빛 도서관관
   v1.2.4 — 추모칸 소품·용품 선반 좌표 전수 수정(창틀 선반 + 앞 선반턱 실측 배치, 사진 액자·명패를 프레임 안쪽으로)
   v1.2.3 — 꽃·간식·꾸미기 용품 20종 선반 배치(좌우·가운데 3슬롯) · 발광 소품 글로우
   각 관은 1관보다 크고, 인테리어·색감·가구·조명·소품 테마가 뚜렷하게 다르다.
   5관 별빛 도서관관은 1~5관 중 가장 크고 웅장한 대표(시그니처) 추모관.
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';
import {
  drawPlaque, drawPetPortrait, drawSignBoard, drawHallSign, drawGalleryArt, drawUrnPlate,
  drawNichePhoto, drawNameTag
} from './art.js?v=1.2.5';
import { makeGlowSprite, createProp, fitToSlot } from './props.js?v=1.2.5';
import { createDecorItem } from './decor.js?v=1.2.5';

const TAU = Math.PI * 2;

/* ───────────────────────── 공용 유틸 ───────────────────────── */
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(cv, aniso = 4, repeat = null) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function rngFrom(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

function plankFloorTex({ base, alt, seam, repeat = [3, 4], plankW = 64, grain = 'rgba(120,90,60,0.12)' }) {
  const c = makeCanvas(512, 512), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  const rnd = rngFrom(7); const cols = 512 / plankW;
  for (let p = 0; p < cols; p++) {
    x.fillStyle = p % 2 ? alt : base; x.fillRect(p * plankW, 0, plankW, 512);
    x.strokeStyle = seam; x.lineWidth = 2; x.beginPath(); x.moveTo(p * plankW + 0.5, 0); x.lineTo(p * plankW + 0.5, 512); x.stroke();
    for (let k = 0; k < 5; k++) {
      x.strokeStyle = grain; x.lineWidth = 1.2; const gx = p * plankW + 6 + rnd() * (plankW - 12);
      x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + (rnd() - 0.5) * 12, 170, gx + (rnd() - 0.5) * 12, 340, gx, 512); x.stroke();
    }
    const sy = Math.floor(rnd() * 512); x.strokeStyle = seam; x.lineWidth = 2; x.beginPath(); x.moveTo(p * plankW, sy); x.lineTo(p * plankW + plankW, sy); x.stroke();
  }
  return canvasTex(c, 8, repeat);
}

function terrazzoTex({ base = '#f4f1ec', speckles = ['#d9d2e8', '#f3cdd8', '#cfe4d6', '#cfdcee', '#e9dcc4'], vein = 'rgba(160,155,175,0.35)', repeat = [3, 4] } = {}) {
  const c = makeCanvas(512, 512), x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  const rnd = rngFrom(21);
  // 은은한 대리석 구름결 — 직선 폴리라인은 바닥 균열/Z-fighting처럼 보여서 부드러운 타원형 그라디언트로 대체
  for (let i = 0; i < 7; i++) {
    x.save(); x.translate(rnd() * 512, rnd() * 512); x.rotate(rnd() * Math.PI);
    const rx = 150 + rnd() * 90, ry = 46 + rnd() * 46;
    const rg = x.createRadialGradient(0, 0, 0, 0, 0, rx);
    rg.addColorStop(0, vein.replace(/[0-9.]+\s*\)$/, '0.085)'));
    rg.addColorStop(0.55, vein.replace(/[0-9.]+\s*\)$/, '0.035)'));
    rg.addColorStop(1, vein.replace(/[0-9.]+\s*\)$/, '0)'));
    x.fillStyle = rg; x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, TAU); x.fill(); x.restore();
  }
  for (let i = 0; i < 520; i++) {
    x.fillStyle = speckles[Math.floor(rnd() * speckles.length)];
    const px = rnd() * 512, py = rnd() * 512, r = 1.5 + rnd() * 4.5;
    x.beginPath(); x.ellipse(px, py, r, r * (0.5 + rnd() * 0.6), rnd() * 3, 0, TAU); x.fill();
  }
  return canvasTex(c, 8, repeat);
}

function giwaTex() {
  const c = makeCanvas(256, 256), x = c.getContext('2d');
  x.fillStyle = '#34343f'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const g = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0);
    g.addColorStop(0, '#262631'); g.addColorStop(0.42, '#565667'); g.addColorStop(0.62, '#44444f'); g.addColorStop(1, '#23232d');
    x.fillStyle = g; x.fillRect(i * 32, 0, 32, 256);
  }
  for (let y = 0; y < 256; y += 64) {
    x.fillStyle = 'rgba(15,15,22,0.55)'; x.fillRect(0, y, 256, 5);
    x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(0, y + 5, 256, 2);
  }
  const t = canvasTex(c, 8, [3, 3]); return t;
}

/* (v1.2.2) 3관 화이트 리모델링 — 펄 화이트·실버 기와 톤 지붕 타일 */
function pearlTileTex() {
  const c = makeCanvas(256, 256), x = c.getContext('2d');
  x.fillStyle = '#e3e8ef'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const g = x.createLinearGradient(i * 32, 0, i * 32 + 32, 0);
    g.addColorStop(0, '#aeb9c9'); g.addColorStop(0.36, '#f7f9fc'); g.addColorStop(0.62, '#d5dce6'); g.addColorStop(1, '#a4b0c2');
    x.fillStyle = g; x.fillRect(i * 32, 0, 32, 256);
  }
  for (let y = 0; y < 256; y += 64) {
    x.fillStyle = 'rgba(104,118,138,0.6)'; x.fillRect(0, y, 256, 4);
    x.fillStyle = 'rgba(255,255,255,0.95)'; x.fillRect(0, y + 4, 256, 2);
  }
  return canvasTex(c, 8, [3, 3]);
}

function latticeTex(color = '#3d2718', bg = null, lw = 1) {
  const c = makeCanvas(128, 128), x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); }
  x.strokeStyle = color; x.lineWidth = 9 * lw; x.lineCap = 'square';
  x.strokeRect(4.5 * lw, 4.5 * lw, 128 - 9 * lw, 128 - 9 * lw);
  x.lineWidth = 6 * lw;
  for (const p of [42, 86]) { x.beginPath(); x.moveTo(p, 0); x.lineTo(p, 128); x.stroke(); x.beginPath(); x.moveTo(0, p); x.lineTo(128, p); x.stroke(); }
  return canvasTex(c, 4);
}

function starryTex({ top = '#0b1238', mid = '#1c2a63', bot = '#33438a', moon = true, stars = 220, seed = 5 } = {}) {
  const c = makeCanvas(512, 512), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, bot);
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const rnd = rngFrom(seed);
  for (let i = 0; i < stars; i++) {
    const r = 0.6 + rnd() * 1.8; x.fillStyle = rnd() < 0.25 ? 'rgba(255,236,190,0.95)' : 'rgba(255,255,255,0.9)';
    x.beginPath(); x.arc(rnd() * 512, rnd() * 512, r, 0, TAU); x.fill();
  }
  if (moon) {
    x.fillStyle = 'rgba(255,246,214,0.96)'; x.beginPath(); x.arc(350, 150, 46, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,240,190,0.18)'; x.beginPath(); x.arc(350, 150, 78, 0, TAU); x.fill();
  }
  // 은은한 구름
  x.fillStyle = 'rgba(160,180,255,0.10)';
  for (let i = 0; i < 5; i++) { const px = rnd() * 512, py = 360 + rnd() * 120; x.beginPath(); x.ellipse(px, py, 120 + rnd() * 60, 26, 0, 0, TAU); x.fill(); }
  return canvasTex(c, 4);
}

/* ── 3관 스타라이트 화이트관 큰 달 창(월창) — 낮·노을·밤 시간대별 유리창 아트 ── */
function moonWindowTex(mode = 'night') {
  const c = makeCanvas(512, 512), x = c.getContext('2d');
  const cx = 256, cy = 256, R = 256;
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
  if (mode === 'day') {
    // 낮: 은은한 하늘빛 한지 — 창호지 결 + 부드러운 햇살 구름
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#9ec4e6'); g.addColorStop(0.5, '#c4dce8'); g.addColorStop(1, '#e8dcc0');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    const rnd = rngFrom(101);
    // 한지 섬유결
    for (let i = 0; i < 120; i++) {
      const px = rnd() * 512, py = rnd() * 512, a = rnd() * Math.PI, len = 10 + rnd() * 18;
      x.strokeStyle = 'rgba(255,252,240,0.42)'; x.lineWidth = 1.1;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke();
    }
    // 햇살 글로우
    const sg = x.createRadialGradient(336, 168, 0, 336, 168, 150);
    sg.addColorStop(0, 'rgba(255,247,214,0.88)'); sg.addColorStop(0.35, 'rgba(255,240,196,0.34)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = sg; x.fillRect(0, 0, 512, 512);
    // 뭉게구름
    for (const [px, py, rx, ry] of [[132, 336, 104, 28], [205, 320, 70, 22], [388, 386, 106, 26], [332, 400, 64, 18], [250, 180, 70, 16]]) {
      x.fillStyle = 'rgba(255,255,255,0.72)'; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, TAU); x.fill();
    }
  } else if (mode === 'sunset') {
    // 노을: 살구빛·장밋빛 그라디언트 + 낮게 지는 해무리
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#6e4a8f'); g.addColorStop(0.42, '#d96a7a'); g.addColorStop(0.72, '#f6a46a'); g.addColorStop(1, '#ffd794');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    const rnd = rngFrom(77);
    for (let i = 0; i < 60; i++) {
      const rr = 0.5 + rnd() * 1.4;
      x.fillStyle = 'rgba(255,240,214,0.7)'; x.beginPath(); x.arc(rnd() * 512, rnd() * 230, rr, 0, TAU); x.fill();
    }
    const sg = x.createRadialGradient(256, 392, 0, 256, 392, 150);
    sg.addColorStop(0, 'rgba(255,246,214,0.95)'); sg.addColorStop(0.35, 'rgba(255,214,150,0.45)'); sg.addColorStop(1, 'rgba(255,200,140,0)');
    x.fillStyle = sg; x.fillRect(0, 0, 512, 512);
    x.fillStyle = 'rgba(255,236,190,0.95)'; x.beginPath(); x.arc(256, 392, 42, 0, TAU); x.fill();
    // 노을 구름 띠
    for (const [px, py, rx, ry] of [[130, 250, 110, 20], [380, 210, 120, 18], [300, 300, 90, 16], [120, 360, 80, 14], [420, 330, 86, 16]]) {
      x.fillStyle = 'rgba(255,206,170,0.36)'; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, TAU); x.fill();
    }
  } else {
    // 밤: 잔잔한 남색 밤하늘 + 은하수 + 둥근 보름달 + 부드러운 구름
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#070c2a'); g.addColorStop(0.5, '#121c4e'); g.addColorStop(1, '#243578');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    // 은하수 띠 (왼쪽 위 → 오른쪽 아래 대각선)
    x.save(); x.translate(256, 256); x.rotate(-0.62);
    const mg = x.createLinearGradient(0, -110, 0, 110);
    mg.addColorStop(0, 'rgba(140,160,255,0)'); mg.addColorStop(0.5, 'rgba(176,190,255,0.24)'); mg.addColorStop(1, 'rgba(140,160,255,0)');
    x.fillStyle = mg; x.fillRect(-340, -110, 680, 220);
    const rnd = rngFrom(11);
    for (let i = 0; i < 260; i++) {
      const px = (rnd() - 0.5) * 640, py = (rnd() - 0.5) * 170;
      x.fillStyle = rnd() < 0.5 ? 'rgba(226,234,255,0.8)' : 'rgba(255,244,214,0.8)';
      x.beginPath(); x.arc(px, py, 0.5 + rnd() * 1.2, 0, TAU); x.fill();
    }
    x.restore();
    // 별 — 고르게 흩어진 반짝이는 별
    for (let i = 0; i < 150; i++) {
      const a = rnd() * TAU, rr = Math.sqrt(rnd()) * 246;
      const px = 256 + Math.cos(a) * rr, py = 256 + Math.sin(a) * rr;
      const s = 0.7 + rnd() * 1.7;
      const warm = rnd() < 0.25;
      x.fillStyle = warm ? 'rgba(255,236,190,0.95)' : 'rgba(255,255,255,0.92)';
      x.beginPath(); x.arc(px, py, s, 0, TAU); x.fill();
      if (s > 1.9) {
        x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 0.8;
        x.beginPath(); x.moveTo(px - s * 2.4, py); x.lineTo(px + s * 2.4, py); x.moveTo(px, py - s * 2.4); x.lineTo(px, py + s * 2.4); x.stroke();
      }
    }
    // 둥근 보름달 + 달무리
    const mg2 = x.createRadialGradient(322, 172, 20, 322, 172, 118);
    mg2.addColorStop(0, 'rgba(255,244,206,0.42)'); mg2.addColorStop(0.55, 'rgba(255,240,200,0.14)'); mg2.addColorStop(1, 'rgba(255,240,200,0)');
    x.fillStyle = mg2; x.beginPath(); x.arc(322, 172, 118, 0, TAU); x.fill();
    x.fillStyle = 'rgba(255,246,214,0.98)'; x.beginPath(); x.arc(322, 172, 46, 0, TAU); x.fill();
    x.fillStyle = 'rgba(238,220,170,0.42)';
    for (const [dx, dy, r] of [[-14, -10, 9], [10, 6, 12], [-6, 18, 7], [20, -16, 5], [-24, 8, 5]]) { x.beginPath(); x.arc(322 + dx, 172 + dy, r, 0, TAU); x.fill(); }
    // 부드러운 밤구름
    for (const [px, py, rx, ry] of [[130, 388, 120, 26], [200, 404, 70, 18], [392, 356, 110, 22], [330, 420, 70, 16]]) {
      x.fillStyle = 'rgba(150,168,230,0.20)'; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, TAU); x.fill();
    }
  }
  // 창 가장자리 은은한 비네트
  const vg = x.createRadialGradient(256, 256, 170, 256, 256, 256);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  x.fillStyle = vg; x.fillRect(0, 0, 512, 512);
  x.restore();
  return canvasTex(c, 4);
}

function roseWindowTex() {
  const c = makeCanvas(512, 512), x = c.getContext('2d');
  const cx = 256, cy = 256;
  x.fillStyle = '#141a3a'; x.fillRect(0, 0, 512, 512);
  const jewel = ['#5b8dee', '#9b6bea', '#e66fa8', '#f2b24a', '#54c6b8', '#7f8ff0', '#e96a6a', '#f5d06a'];
  // 바깥 링
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * TAU, a1 = ((i + 0.86) / 16) * TAU;
    x.beginPath(); x.moveTo(cx + Math.cos(a0) * 238, cy + Math.sin(a0) * 238);
    x.arc(cx, cy, 238, a0, a1); x.arc(cx, cy, 178, a1, a0, true); x.closePath();
    x.fillStyle = jewel[i % jewel.length]; x.fill();
  }
  // 꽃잎 12장
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    x.save(); x.translate(cx, cy); x.rotate(a);
    x.beginPath(); x.moveTo(0, -172); x.bezierCurveTo(58, -140, 58, -66, 0, -24); x.bezierCurveTo(-58, -66, -58, -140, 0, -172);
    x.fillStyle = jewel[(i + 2) % jewel.length]; x.fill();
    x.strokeStyle = 'rgba(20,20,40,0.75)'; x.lineWidth = 5; x.stroke();
    x.restore();
  }
  // 중심 별
  x.fillStyle = '#ffe6a0'; x.beginPath();
  for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 26 : 64; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; if (i === 0) x.moveTo(px, py); else x.lineTo(px, py); }
  x.closePath(); x.fill();
  // 리드선
  x.strokeStyle = 'rgba(18,18,36,0.85)'; x.lineWidth = 6;
  for (const r of [64, 172, 240]) { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke(); }
  x.strokeStyle = 'rgba(255,255,255,0.12)'; x.lineWidth = 3;
  x.beginPath(); x.arc(cx, cy, 252, 0, TAU); x.stroke();
  return canvasTex(c, 8);
}

/* ── 프레임 지오메트리 (원점 = 칸 아래 가운데) ── */
function archFrameGeo(w, h, t, depth) {
  const r = w / 2;
  const outer = new THREE.Shape();
  outer.moveTo(-w / 2, 0); outer.lineTo(w / 2, 0); outer.lineTo(w / 2, h - r);
  outer.absarc(0, h - r, r, 0, Math.PI, false); outer.lineTo(-w / 2, 0);
  const r2 = r - t;
  const inner = new THREE.Path();
  inner.moveTo(-r2, t); inner.lineTo(r2, t); inner.lineTo(r2, h - r);
  inner.absarc(0, h - r, r2, 0, Math.PI, false); inner.lineTo(-r2, t);
  outer.holes.push(inner);
  return new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 14 });
}
function archPanelGeo(w, h, t, depth = 0) {
  const r = w / 2, r2 = r - t, top = h - r;
  const s = new THREE.Shape();
  s.moveTo(-r2, t); s.lineTo(r2, t); s.lineTo(r2, top); s.absarc(0, top, r2, 0, Math.PI, false); s.lineTo(-r2, t);
  return new THREE.ShapeGeometry(s, 12);
}
function rectFrameGeo(w, h, t, depth) {
  const outer = new THREE.Shape();
  outer.moveTo(-w / 2, 0); outer.lineTo(w / 2, 0); outer.lineTo(w / 2, h); outer.lineTo(-w / 2, h); outer.closePath();
  const inner = new THREE.Path();
  inner.moveTo(-w / 2 + t, t); inner.lineTo(w / 2 - t, t); inner.lineTo(w / 2 - t, h - t); inner.lineTo(-w / 2 + t, h - t); inner.closePath();
  outer.holes.push(inner);
  return new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false });
}
function rectPanelGeo(w, h, t) {
  const g = new THREE.PlaneGeometry(w - 2 * t, h - t); g.translate(0, (h - t) / 2 + t, 0); return g;
}


/* ── 정적 메시 병합 (같은 재질끼리 하나의 드로우 콜로) — 모바일 성능 최적화 ── */
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const removeList = [];
  const visit = (obj) => {
    for (const child of obj.children) {
      if (child.userData && child.userData.noMerge) continue;
      if (child.isInstancedMesh || child.isSprite || child.isPoints || child.isLight) continue;
      if (child.isMesh && child.children.length === 0) {
        const mat = child.material;
        if (!mat || Array.isArray(mat)) continue;
        const m = new THREE.Matrix4().multiplyMatrices(inv, child.matrixWorld);
        const src = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
        src.applyMatrix4(m);
        if (!buckets.has(mat)) buckets.set(mat, []);
        buckets.get(mat).push(src);
        removeList.push(child);
      } else if (child.children.length) visit(child);
    }
  };
  visit(root);
  for (const child of removeList) { if (child.parent) child.parent.remove(child); }
  for (const [mat, geos] of buckets) {
    let total = 0;
    for (const g2 of geos) total += g2.attributes.position.count;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let o = 0;
    for (const g2 of geos) {
      const n = g2.attributes.position.count;
      pos.set(g2.attributes.position.array.subarray(0, n * 3), o * 3);
      if (g2.attributes.normal) nor.set(g2.attributes.normal.array.subarray(0, n * 3), o * 3);
      if (g2.attributes.uv) uv.set(g2.attributes.uv.array.subarray(0, n * 2), o * 2);
      o += n;
      g2.dispose();
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    const mesh = new THREE.Mesh(merged, mat);
    root.add(mesh);
  }
}

/* ───────────────────────── 메인 진입점 ───────────────────────── */
export function buildNewHalls(api) {
  const { HALL_META } = api;
  const byId = Object.fromEntries(HALL_META.map((h) => [h.id, h]));
  buildHall2(byId.hall2, api);
  buildHall3(byId.hall3, api);
  buildHall4(byId.hall4, api);
  buildHall5(byId.hall5, api);
}

/* ───────────────────────── 공용: 추모칸 시스템 ───────────────────────── */
function buildNichesForHall(h, g, api, o) {
  const { halfW } = h;
  const { rowY, colZs, pitch, nicheW, nicheH, linked } = o;
  const cols = colZs.length, rows = rowY.length;
  const zFirst = colZs[0], zLast = colZs[cols - 1], zMid = (zFirst + zLast) / 2;
  const span = Math.abs(zLast - zFirst) + pitch + 0.3;
  const topY = rowY[rows - 1] + nicheH + 0.1;
  const botY = rowY[0] - 0.14;
  const shelfD = o.shelfDepth || 0.46;
  const shelfX = halfW - shelfD / 2 - 0.02;
  const addBox = (w, hh, d, m, x, y, z) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); mesh.position.set(x, y, z); g.add(mesh); return mesh; };
  for (const side of [-1, 1]) {
    // 벽면 배판
    addBox(0.08, topY, span, o.wallMat, side * (halfW - 0.04), topY / 2, zMid);
    // 선반
    for (const y of rowY) addBox(shelfD, 0.07, span, o.shelfMat, side * shelfX, y - 0.045, zMid);
    addBox(shelfD, 0.09, span, o.shelfMat, side * shelfX, topY + 0.02, zMid);
    addBox(shelfD, 0.32, span, o.shelfMat, side * shelfX, botY + 0.04, zMid);
    // 칸막이
    for (let i = 0; i <= cols; i++) addBox(shelfD, topY - botY + 0.1, 0.07, o.dividerMat, side * shelfX, (topY + botY) / 2 + 0.06, zFirst + pitch / 2 - i * pitch);
    // 유리
    if (o.glassMat) {
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(span - 0.15, topY - botY - 0.06), o.glassMat);
      gl.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      gl.position.set(side * (halfW - (o.glassInset || 0.44)), (topY + botY) / 2 + 0.06, zMid);
      gl.renderOrder = 2; g.add(gl);
    }
    // 상단 코브 조명 띠
    if (o.coveMat) addBox(0.06, 0.05, span - 0.4, o.coveMat, side * (halfW - 0.3), topY + 0.12, zMid);
  }
  const linkedKeys = new Set(linked.map((l) => `${l.side}:${l.col}:${l.row}`));
  for (const l of linked) {
    const handle = makeThemedLinkedNiche(h, g, api, o, { side: l.side, z: colZs[l.col], y: rowY[l.row], id: l.id, kind: l.kind, slot: l.slot });
    api.niches.push(handle); api.nicheById[handle.id] = handle;
    const pairs = api.pairedById.get(handle.id) || []; pairs.push(handle); api.pairedById.set(handle.id, pairs);
  }
  // 일반 추모칸 (인스턴스)
  const gens = [];
  for (const side of [-1, 1]) for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    if (linkedKeys.has(`${side}:${c}:${r}`)) continue;
    gens.push({ side, c, r, z: colZs[c], y: rowY[r], v: (c + r + (side === 1 ? 2 : 0)) % 4 });
  }
  const dm = new THREE.Object3D();
  const put = (inset, y, z, side) => {
    dm.position.set(side * inset, y, z); dm.rotation.set(0, side === -1 ? Math.PI / 2 : -Math.PI / 2, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); return dm.matrix;
  };
  // 프레임
  if (o.frameGeo) {
    const inst = new THREE.InstancedMesh(o.frameGeo, o.frameMat, gens.length);
    gens.forEach((s, i) => inst.setMatrixAt(i, put(halfW - (o.frameInset || 0.2), s.y, s.z, s.side)));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  }
  // 백판 (단색 또는 교차 색)
  const backMats = o.backMats || [o.backMat];
  if (o.backGeo) backMats.forEach((bm, vi) => {
    const list = gens.filter((s) => (s.v % backMats.length) === vi); if (!list.length) return;
    const inst = new THREE.InstancedMesh(o.backGeo, bm, list.length);
    list.forEach((s, i) => inst.setMatrixAt(i, put(halfW - (o.backInset || 0.1), s.y, s.z, s.side)));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  });
  // 격자 무늬
  if (o.latticeGeo && o.latticeMat) {
    const inst = new THREE.InstancedMesh(o.latticeGeo, o.latticeMat, gens.length);
    gens.forEach((s, i) => inst.setMatrixAt(i, put(halfW - (o.latticeInset || 0.32), s.y, s.z, s.side)));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  }
  // 미니 카드 4종
  for (let v = 0; v < 4; v++) {
    const list = gens.filter((s) => s.v === v); if (!list.length) continue;
    const mat = new THREE.MeshStandardMaterial({ map: api.miniCardTex[v], roughness: 0.85, emissive: 0xffffff, emissiveMap: api.miniCardTex[v], emissiveIntensity: 0.26 });
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(o.cardW, o.cardH), mat, list.length);
    list.forEach((s, i) => inst.setMatrixAt(i, put(halfW - o.cardInset, s.y + o.cardY, s.z, s.side)));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
    // v1.1.3 탭 확대용 — 일반 미니 카드 인스턴스 메타(변형·관·각 카드 중심 월드좌표)
    inst.userData.rbHallId = h.id;
    inst.userData.rbGenericCard = { variant: v, hallId: h.id, positions: list.map((s) => [h.cx + s.side * (halfW - o.cardInset), s.y + o.cardY, h.zS + s.z]) };
    if (api.genericCards) api.genericCards.push(inst);
  }
  // 유골함 + 명판
  {
    const urnBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.17, 0.15), o.urnMat, gens.length);
    const urnLid = new THREE.InstancedMesh(new THREE.BoxGeometry(0.225, 0.035, 0.17), o.urnLidMat, gens.length);
    gens.forEach((s, i) => {
      urnBody.setMatrixAt(i, put(halfW - o.urnInset, s.y + 0.085, s.z + o.urnZOff, s.side));
      urnLid.setMatrixAt(i, put(halfW - o.urnInset, s.y + 0.1875, s.z + o.urnZOff, s.side));
    });
    urnBody.instanceMatrix.needsUpdate = true; urnLid.instanceMatrix.needsUpdate = true;
    urnBody.frustumCulled = false; urnLid.frustumCulled = false; g.add(urnBody, urnLid);
  }
  for (let v = 0; v < 4; v++) {
    const list = gens.filter((s) => s.v === v); if (!list.length) continue;
    const mat = new THREE.MeshStandardMaterial({ map: api.genericPlateTex[v], roughness: 0.35, metalness: 0.4, emissive: 0xffffff, emissiveMap: api.genericPlateTex[v], emissiveIntensity: 0.28 });
    const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.075), mat, list.length);
    list.forEach((s, i) => inst.setMatrixAt(i, put(halfW - (o.urnInset + 0.078), s.y + 0.085, s.z + o.urnZOff, s.side)));
    inst.instanceMatrix.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  }
  // ── v1.1.1 검증용 기하 감사: 미니 카드·링크 추모칸(사진액자·위패·유골함)이 개구부 안에 잘리지 않고 들어가는지 수치 기록 ──
  {
    const ft = o.frameThick != null ? o.frameThick : 0.085;
    const isArch = o.nicheShape === 'arch';
    const innerBottom = ft;
    const evalRect = (xc, w, hh, cy) => {
      const x0 = xc - w / 2, x1 = xc + w / 2, y0 = cy - hh / 2, y1 = cy + hh / 2;
      if (isArch) {
        const r2 = o.nicheW / 2 - ft, spring = o.nicheH - o.nicheW / 2;
        let archM = 99;
        for (const x of [x0, x1]) { const dy = Math.max(0, y1 - spring); archM = Math.min(archM, r2 - Math.hypot(x, dy)); }
        return { bottom: +(y0 - innerBottom).toFixed(4), arch: +archM.toFixed(4) };
      }
      const innerW = o.nicheW - 2 * ft, top = ft + (o.nicheH - 2 * ft);
      return { bottom: +(y0 - ft).toFixed(4), top: +(top - y1).toFixed(4), side: +(innerW / 2 - Math.max(Math.abs(x0), Math.abs(x1))).toFixed(4) };
    };
    const ls = o.linkedScale || 1.25;
    const L = themedLinkedLayout(o);
    g.userData.nicheAudit = {
      hall: h.id, shape: isArch ? 'arch' : 'rect', frameThick: ft, nicheW: o.nicheW, nicheH: o.nicheH,
      card: { w: o.cardW, h: o.cardH, cy: o.cardY, ...evalRect(0, o.cardW, o.cardH, o.cardY) },
      linked: {
        photo: { w: L.w, h: L.h, cy: L.cy, ...evalRect(0, +(L.w + 0.05).toFixed(3), +(L.h + 0.05).toFixed(3), L.cy) },
        photoInner: { w: L.w, h: L.h, ...evalRect(0, L.w, L.h, L.cy) },
        tag: { w: L.tag.w, h: L.tag.h, cy: L.tag.cy, ...evalRect(0, L.tag.w, L.tag.h, L.tag.cy) },
        decor: { scale: L.sc, slotX: L.slotX, photoHalf: L.photoHalf, sill: L.sill, ledge: L.ledge, photoZ: L.photoZ }
      }
    };
  }
  return gens.length + linked.length;
}

/* ── v1.1.2 등록 추모칸 레이아웃: 개구부 안에 큰 메인 사진 액자가 들어가도록 자동 맞춤 ── */
function fitLinkedPhoto(o) {
  const ft = o.frameThick != null ? o.frameThick : 0.085;
  const isArch = o.nicheShape === 'arch';
  const innerHalf = o.nicheW / 2 - ft;
  const bottom = ft;
  const margin = 0.045;
  const aspect = 540 / 630;   // drawNichePhoto 카드 비율 (가로/세로)
  const r2 = innerHalf, spring = o.nicheH - o.nicheW / 2;
  let h = Math.max(0.2, o.nicheH - 2 * ft - 2 * margin);
  let best = null;
  for (let i = 0; i < 220 && h > 0.2; i++, h -= 0.003) {
    const w = h * aspect;
    const y0 = bottom + margin, y1 = y0 + h;
    if (w / 2 > innerHalf - margin + 1e-9) continue;
    if (isArch) { const dy = Math.max(0, y1 - spring); if (Math.hypot(w / 2, dy) > r2 - margin + 1e-9) continue; }
    else if (y1 > o.nicheH - ft - margin + 1e-9) continue;
    best = { w: +w.toFixed(3), h: +h.toFixed(3), y0: +y0.toFixed(3), y1: +y1.toFixed(3), cy: +((y0 + y1) / 2).toFixed(3), innerHalf, ft };
    break;
  }
  return best || { w: 0.4, h: 0.47, y0: bottom + margin, y1: bottom + margin + 0.47, cy: bottom + margin + 0.235, innerHalf, ft };
}
function themedLinkedLayout(o) {
  const lay = fitLinkedPhoto(o);
  const ft = lay.ft, bottom = ft;
  // 가로 이름 명패 (사진 앞 아래쪽) — 개구부 안
  const tagW = Math.min(0.34, Math.max(0.2, lay.w * 0.82)), tagH = tagW * (150 / 440);
  const tag = { w: +tagW.toFixed(3), h: +tagH.toFixed(3), cy: +(bottom + 0.012 + tagH / 2).toFixed(3), z: 0.175 };
  // 꾸미기 슬롯: 꽃(왼쪽) · 사진액자(오른쪽) · 간식(가운데 앞, 낮게)
  const slotW = 0.24;
  const sc = Math.max(0.55, Math.min(1.12, (lay.innerHalf - lay.w / 2 - 0.02) / 0.30));
  const slotX = +(lay.innerHalf - 0.02 - (slotW * sc) / 2).toFixed(3);
  /* ── v1.2.4 선반 구조 실측 ──
     프레임(창틀)은 안쪽(z)으로 frameDepth만큼 돌아오고, 안쪽 하단 띠(높이 ft=frameThick)의 윗면이 사진 옆 '창틀 선반'이 된다.
     그 앞(프레임 앞면 z=frameDepth ~ 실제 선반 앞끝/유리 안쪽 zFront)이 소품을 세우는 '앞 선반턱'. */
  const fd = o.frameDepth != null ? o.frameDepth : 0.13;                              // 프레임 앞면 z = 창틀 선반 깊이
  const shelfFront = (o.shelfDepth || 0.46) - (o.frameInset != null ? o.frameInset : 0.2);   // 선반 앞끝(로컬 z)
  const glassZ = o.glassMat ? ((o.glassInset != null ? o.glassInset : 0.44) - (o.frameInset != null ? o.frameInset : 0.2)) : null;
  const zFront = +Math.min(shelfFront - 0.006, glassZ != null ? glassZ - 0.012 : 9).toFixed(3);
  const sill = { y: lay.ft, z0: 0.006, z1: +(fd - 0.006).toFixed(3) };                 // 창틀 안쪽 선반 (사진 액자 양옆)
  const ledge = { y: -0.01, z0: +(fd + 0.006).toFixed(3), z1: zFront };               // 프레임 앞 선반턱 (한 줄 진열)
  const photoHalf = +((lay.w + 0.05) / 2).toFixed(3);
  return { ...lay, tag, sc: +sc.toFixed(2), slotX, decorBaseY: -0.01, decorSideZ: 0.12, decorCenterZ: 0.16,
    zFront, glassZ, shelfFront: +shelfFront.toFixed(3), sill, ledge, photoHalf,
    photoZ: 0.05, tagZ: 0.086, haloZ: -0.05 };
}

/* ── 테마형 링크 추모칸 (무료 3 + 프리미엄 1 — 실외 추모칸·1관과 미러링) ── */
function makeThemedLinkedNiche(h, g, api, o, def) {
  const { halfW } = h;
  const s = o.linkedScale || 1.25;
  const frameAbs = halfW - (o.frameInset || 0.2);
  const ng = new THREE.Group();
  ng.userData.noMerge = true;
  ng.position.set(def.side * frameAbs, def.y, def.z);
  ng.rotation.y = def.side === -1 ? Math.PI / 2 : -Math.PI / 2;
  g.add(ng);
  const m = o.linkedMats;
  const addBox = (parent, w, hh, d, mat, x, y, z) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  if (o.frameGeo) { const fr0 = new THREE.Mesh(o.frameGeo, o.frameMat); ng.add(fr0); }
  if (o.backGeo) { const bp = new THREE.Mesh(o.backGeo, o.linkedBackMat || o.backMat || (o.backMats && o.backMats[0])); bp.position.set(0, 0, 0.012); ng.add(bp); }
  const petG = new THREE.Group(); ng.add(petG); petG.visible = false;
  const lay = themedLinkedLayout(o);

  // ── v1.1.2 큰 메인 사진 카드 (상단 이름 띠 + 꽉 찬 사진) — 개구부 안에 맞춤 ──
  // v1.2.4: 액자·명패를 프레임 안쪽(lay.photoZ)에 살짝 들여놓아, 앞 선반턱에 놓는 꽃·간식·용품이 액자·명패와 부딪히거나 명패를 가리지 않게 한다.
  const fr = new THREE.Group(); fr.position.set(0, lay.cy, lay.photoZ); fr.rotation.x = -0.04; petG.add(fr);
  const frameMatN = new THREE.MeshStandardMaterial({ color: 0xffe6b8, roughness: 0.45, emissive: 0xffc46a, emissiveIntensity: 0.42, metalness: 0.15 });
  fr.add(new THREE.Mesh(new THREE.BoxGeometry(lay.w + 0.05, lay.h + 0.05, 0.03), frameMatN));
  const photoCv = makeCanvas(540, 630);
  const photoTex = canvasTex(photoCv, 4);
  const photoMat = new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: photoTex, emissiveIntensity: 0.18 });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(lay.w, lay.h), photoMat); photo.position.set(0, 0, 0.0165); fr.add(photo);
  // 가로 이름 명패 (사진 앞 아래쪽에 세우는 원목 패)
  const tagCv = makeCanvas(440, 150);
  const tagTex = canvasTex(tagCv, 4);
  const tagMat = new THREE.MeshStandardMaterial({ map: tagTex, transparent: true, alphaTest: 0.05, roughness: 0.7, emissive: 0xffffff, emissiveMap: tagTex, emissiveIntensity: 0.24 });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(lay.tag.w, lay.tag.h), tagMat);
  tag.position.set(0, lay.tag.cy, lay.tagZ); tag.rotation.x = -0.1; petG.add(tag);
  const tagBack = new THREE.Mesh(new THREE.BoxGeometry(lay.tag.w * 0.98, lay.tag.h * 0.94, 0.012), m.frame); tagBack.position.set(0, lay.tag.cy, lay.tagZ - 0.008); tagBack.rotation.x = -0.1; petG.add(tagBack);
  // 빈 자리 / 잠금 표지
  const signCv = makeCanvas(448, 210);
  const signTex = canvasTex(signCv, 4);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.9, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.24 });
  const signW = o.nicheW * 0.64, signH = signW * 0.469;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
  sign.position.set(0, o.nicheH * 0.46, (o.frameDepth || 0.12) + 0.02); ng.add(sign);
  // 등록 추모칸 전용 따뜻한 스포트라이트 글로우 (빈 칸일 때는 은은하게)
  const halo = makeGlowSprite(api.glowTex, 0xffd88a, Math.max(lay.w, lay.h) * 2.9, 0);
  halo.position.set(0, lay.cy, lay.haloZ); ng.add(halo);
  const haloRec = api.regIndoorGlow(halo, 0.14);
  // 꾸미기 소품 그룹 (꽃 · 사진액자 · 간식)
  const decorG = new THREE.Group(); ng.add(decorG);
  let decorFrameItem = null;

  const worldX = (lx) => h.cx + def.side * lx;
  const wz = h.zS + def.z;
  /* ── v1.2.4 선반 배치 보정 ──
     v1.2.3까지는 1관(선반 깊이 0.49)용 좌표에 linkedScale을 곱한 z값(0.47~0.68)을 그대로 썼기 때문에,
     신규 2~5관(앞 선반턱 z≈0.13~0.32)에서는 소품이 선반 앞 허공에 떠 있었다.
     이제는 스프라이트를 뺀 메시 실측 치수(fitToSlot)로 잘라
       · 꾸미기 꽃·사진액자 → 창틀 안쪽 선반(사진 액자 양옆, y=frameThick)
       · 용품 3개 + 꾸미기 간식 → 프레임 앞 선반턱에 가로 한 줄로 나란히
     정확히 안착시킨다. */
  let ledgeSnack = null;
  const offFits = [];
  function seatSill(f, sign) {
    const sl = lay.sill, bandW = Math.max(0.05, lay.innerHalf - lay.photoHalf - 0.01);
    const a = Math.min(f.base, (sl.z1 - sl.z0) / Math.max(f.bd, 1e-3), bandW / Math.max(f.bw, 1e-3));
    const x = sign * (lay.photoHalf + 0.004 + bandW / 2) - f.bcx * a;
    const z = (sl.z0 + sl.z1) / 2 - f.bcz * a;
    f.item.scale.setScalar(a);
    f.item.position.set(x, sl.y + 0.002 - f.bb.min.y * a, z);
    return a;
  }
  function layoutLedge() {
    const ordered = [];
    if (offFits[0]) ordered.push(offFits[0]);
    if (ledgeSnack) ordered.push(ledgeSnack);
    if (offFits[1]) ordered.push(offFits[1]);
    if (offFits[2]) ordered.push(offFits[2]);
    const N = ordered.length; if (!N) return;
    const lg = lay.ledge, D = Math.max(0.02, lg.z1 - lg.z0), zc = (lg.z0 + lg.z1) / 2;
    const slotW = (lay.innerHalf * 2 - 0.02) / N;
    ordered.forEach((f, i) => {
      const cx = -lay.innerHalf + 0.01 + slotW * (i + 0.5);
      const a = Math.min(f.base, D / Math.max(f.bd, 1e-3), (slotW - 0.02) / Math.max(f.bw, 1e-3));
      f.item.scale.setScalar(a);
      f.item.position.set(cx - f.bcx * a, lg.y - f.bb.min.y * a, zc - f.bcz * a);
    });
  }
  const clearDecor = (h0) => {
    while (decorG.children.length) {
      const c = decorG.children.pop();
      c.traverse((q) => {
        if (q.isMesh) {
          if (q.geometry && q.geometry.dispose) q.geometry.dispose();
          if (q.material) { if (q.material.map && q.material.map.isCanvasTexture) q.material.map.dispose(); if (q.material.dispose) q.material.dispose(); }
        }
      });
    }
    decorFrameItem = null; ledgeSnack = null;
    if (h0) { h0._decorExtraImg = null; h0._decorCount = 0; h0._decorFrame = null; }
    layoutLedge();
  };
  const handle = {
    isNiche: true, hallId: h.id, id: def.id, kind: def.kind, slot: def.slot, side: def.side, zc: wz, shelfY: def.y, group: ng, pet: null,
    frontSpot: { x: worldX(halfW - 1.55), z: wz },
    standYaw: def.side === -1 ? -Math.PI / 2 : Math.PI / 2,
    pedestalTop: new THREE.Vector3(worldX(frameAbs - 0.36 * s), def.y + 0.55, wz),
    burstPos: new THREE.Vector3(worldX(frameAbs - 0.42 * s), def.y + 0.5, wz),
    anchor: new THREE.Vector3(worldX(frameAbs - 0.3 * s), def.y + 1.05, wz),
    offerings: [], photo, petG, sign, signCv, signTex, photoCv, photoTex, tagCv, tagTex, halo, haloRec, layout: lay, _photoImg: null, _decorExtraImg: null,
    setActive() {},
    showEmpty() {
      this.pet = null; petG.visible = false; sign.visible = true;
      haloRec.base = 0.14;
      clearDecor(this);
      drawSignBoard(signCv, def.kind === 'premium'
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
      if (decorFrameItem) decorFrameItem.userData.setPhoto(this._decorExtraImg || img);
    },
    setPhotoPlaceholder() {
      this._photoImg = null;
      if (this.pet) drawNichePhoto(photoCv, this.pet, null); photoTex.needsUpdate = true;
      if (decorFrameItem) decorFrameItem.userData.setPhoto(this._decorExtraImg || null);
    },
    setPhotoDataUrl(url) { return new Promise((resolve) => { const img = new Image(); img.onload = () => { this.setPhotoFromImage(img); resolve(true); }; img.onerror = () => { this.setPhotoPlaceholder(); resolve(false); }; img.src = url; }); },
    /* 꾸미기: spec = { flower, snack, frame } — 추모칸 선반 슬롯에 소품을 놓는다 (저장은 main.js state.decor) */
    setDecor(spec, opts = {}) {
      clearDecor(this);
      if (!this.pet || !spec) return;
      this._decorExtraImg = opts.extraImg || null;
      const frameImg = opts.extraImg || opts.mainImg || this._photoImg || null;
      const make = (cat, id, rotY) => {
        if (!id) return null;
        let item;
        try { item = createDecorItem(cat, id, { pet: this.pet, photoImg: cat === 'frame' ? frameImg : null, low: true, frameStyle: id }); } catch (e) { return null; }
        const f = fitToSlot(item, rotY, lay.sc); decorG.add(item);
        if (cat === 'frame') { decorFrameItem = item; item.userData.rbPick = { type: 'memory', plot: this }; }
        return f;
      };
      const fl = make('flower', spec.flower, 0.22); if (fl) seatSill(fl, -1);
      const fr = make('frame', spec.frame, -0.22); if (fr) seatSill(fr, 1);
      ledgeSnack = make('snack', spec.snack, 0);
      this._decorCount = decorG.children.length;
      this._decorFrame = decorFrameItem;
      layoutLedge();
    },
    clearDecor() { clearDecor(this); this._decorCount = 0; },
    refreshDecorPhoto(mainImg, extraImg) { if (decorFrameItem && decorFrameItem.userData.setPhoto) { this._decorExtraImg = extraImg || null; decorFrameItem.userData.setPhoto(extraImg || mainImg || this._photoImg || null); } },
    addOffering(kind) {
      const k = ({ flower: 'daisy', snack: 'foodbowl', toy: 'bone' }[kind]) || kind;
      const prop = createProp(kind, { glowTex: api.glowTex, low: true });
      const base = (k === 'lantern' ? 0.34 : 0.33) * s;
      const f = fitToSlot(prop, (Math.random() - 0.5) * 0.24, base);
      ng.add(prop);
      (prop.userData.glowSprites || []).forEach(({ sprite, base: b }) => api.regIndoorGlow(sprite, b * 0.85));
      if (k === 'lantern') { const sp2 = makeGlowSprite(api.glowTex, 0xffd27a, 6.2, 0); sp2.position.set(0, 0.34, 0.02); prop.add(sp2); api.regIndoorGlow(sp2, 0.55); }
      this.offerings.push(prop); offFits.push(f);
      while (this.offerings.length > 3) { const old = this.offerings.shift(); ng.remove(old); offFits.shift(); }
      layoutLedge();
      return prop;
    },
    removeAllOfferings() { this.offerings.forEach((o) => ng.remove(o)); this.offerings = []; offFits.length = 0; layoutLedge(); }
  };
  if (def.pet) handle.applyPet(def.pet); else handle.showEmpty();
  photo.userData.rbPick = { type: 'main', plot: handle };
  sign.userData.rbPick = { type: 'sign', plot: handle };
  return handle;
}

/* ───────────────────────── 공용 빌더 도구 ───────────────────────── */
function hallTools(h, g, api) {
  const aniso = api.aniso || 4;
  const box = (parent, w, hh, d, mat, x, y, z) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const cyl = (parent, rt, rb, hh, mat, x, y, z, seg = 14) => { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, seg), mat); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const sph = (parent, r, mat, x, y, z, ws = 12, hs = 10) => { const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const sign = (drawFn, w, hh, x, y, z, ry = 0, em = 0.32) => {
    const cv = makeCanvas(8, 8); drawFn(cv);
    const tex = canvasTex(cv, 8);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: em });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), mat); mesh.position.set(x, y, z); mesh.rotation.y = ry; g.add(mesh); return mesh;
  };
  const coll = (lx, lz, r) => api.addCollider(h.cx + lx, h.zS + lz, r);
  const glow = (lx, y, lz, color, scale, base) => { const sp = makeGlowSprite(api.glowTex, color, scale, 0); sp.position.set(lx, y, lz); g.add(sp); api.regIndoorGlow(sp, base); return sp; };
  // seatH = 좌판(앉는 면)의 월드 높이, sitMode = 'chair'(의자·벤치·소파) | 'floor'(방석·평상·바닥)
  const seat = (id, label, lx, lz, yaw, sx, sz, seatH = 0.5, sitMode = 'chair', sitForward = 0.06) => {
    api.seats.push({ id, label, x: h.cx + lx, z: h.zS + lz, yaw, seatH, sitMode, sitForward, standX: h.cx + sx, standZ: h.zS + sz });
  };
  return { aniso, box, cyl, sph, sign, coll, glow, seat };
}

function wallColliders(h, api, doorHalf = 1.3, frontZ = 0) {
  // 앞면(문 양옆) · 좌우 벽 · 뒤 벽
  for (let x = doorHalf + 0.25; x <= h.halfW + 0.1; x += 0.8) {
    api.addCollider(h.cx - x, h.zS + frontZ, 0.62); api.addCollider(h.cx + x, h.zS + frontZ, 0.62);
  }
  for (let z = -0.7; z >= -(h.zS - h.zN) - 0.1; z -= 0.8) {
    api.addCollider(h.cx - (h.halfW + 0.25), h.zS + z, 0.85); api.addCollider(h.cx + (h.halfW + 0.25), h.zS + z, 0.85);
  }
  for (let x = -h.halfW + 0.4; x <= h.halfW - 0.39; x += 0.8) api.addCollider(h.cx + x, h.zS - (h.zS - h.zN) - 0.15, 0.6);
}

const LINKED_PATTERN = [
  { side: -1, col: 1, row: 1, id: 'mine-0', kind: 'mine', slot: 0 },
  { side: -1, col: 2, row: 1, id: 'mine-1', kind: 'mine', slot: 1 },
  { side: -1, col: 3, row: 1, id: 'mine-2', kind: 'mine', slot: 2 },
  { side: -1, col: 4, row: 1, id: 'premium-0', kind: 'premium', slot: -1 }
];

/* ═══════════════════════════════════════════════════════════════
   2관 · 온실 보타닉관 (하늘빛 유리 온실 · 초록 정원)
   ═══════════════════════════════════════════════════════════════ */
function buildHall2(h, api) {
  const g = new THREE.Group(); g.position.set(h.cx, 0, h.zS); api.scene.add(g);
  const { box, cyl, sph, sign, coll, glow, seat, aniso } = hallTools(h, g, api);
  const W = h.halfW * 2, D = h.zS - h.zN, H = h.H; // 14, 18, 5.0
  const RIDGE = 7.3;

  const white = new THREE.MeshStandardMaterial({ color: 0xc6d0bf, roughness: 0.55, emissive: 0xb9c5b1, emissiveIntensity: 0.06 });
  const whiteMatte = new THREE.MeshStandardMaterial({ color: 0xaab6a3, roughness: 0.8, emissive: 0x9eab96, emissiveIntensity: 0.05 });
  const sage = new THREE.MeshStandardMaterial({ color: 0x6da47b, roughness: 0.7, emissive: 0x447a54, emissiveIntensity: 0.08 });
  const sageDeep = new THREE.MeshStandardMaterial({ color: 0x5f916f, roughness: 0.75, emissive: 0x3a6a48, emissiveIntensity: 0.1 });
  const oak = new THREE.MeshStandardMaterial({ color: 0xb89e74, roughness: 0.75, emissive: 0x8a6e44, emissiveIntensity: 0.06 });
  const oakDeep = new THREE.MeshStandardMaterial({ color: 0xa88a5e, roughness: 0.8, emissive: 0x74582f, emissiveIntensity: 0.08 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xc6e8d6, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const roofGlass = new THREE.MeshStandardMaterial({ color: 0xa9dcc6, roughness: 0.05, metalness: 0.08, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
  const leafM = new THREE.MeshStandardMaterial({ color: 0x74b787, roughness: 0.85, emissive: 0x3f7a52, emissiveIntensity: 0.12 });
  const leafL = new THREE.MeshStandardMaterial({ color: 0x97d19f, roughness: 0.85, emissive: 0x5a9668, emissiveIntensity: 0.14 });
  const leafD = new THREE.MeshStandardMaterial({ color: 0x4f9268, roughness: 0.85, emissive: 0x2c5e40, emissiveIntensity: 0.1 });
  const trunkBirch = new THREE.MeshStandardMaterial({ color: 0xe4e0d2, roughness: 0.85, emissive: 0xc9c4b2, emissiveIntensity: 0.1 });
  const potM = new THREE.MeshStandardMaterial({ color: 0xc2b195, roughness: 0.7, emissive: 0x9d8a6c, emissiveIntensity: 0.06 });
  const soilM = new THREE.MeshStandardMaterial({ color: 0x6d5340, roughness: 1 });

  // ── 바닥: 밝은 크림 테라조 ──
  const floorTex = terrazzoTex({ base: '#918d78', speckles: ['#6f9780', '#ad9770', '#7d9aa8', '#b88a8e', '#8a82a8'], vein: 'rgba(52,64,50,0.4)', repeat: [3.6, 4.6] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D + 0.1), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.02, emissive: 0x55513f, emissiveIntensity: 0.04, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.045, -D / 2); g.add(floor);

  // ── 추모칸 (아치형 화이트 프레임 + 세이지 백판) ──
  const pitch = 2.0, colZs = Array.from({ length: 7 }, (_, i) => -(2.6 + i * pitch));
  const rowY = [0.32, 1.36, 2.40, 3.44];
  const nicheW = 1.38, nicheH = 0.94;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xdde5d6, roughness: 0.5, emissive: 0xd3ddcc, emissiveIntensity: 0.08 });
  const backMats = [
    new THREE.MeshStandardMaterial({ color: 0x86b795, roughness: 0.85, emissive: 0x6aa07c, emissiveIntensity: 0.12, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0xa6cba1, roughness: 0.85, emissive: 0x8bb487, emissiveIntensity: 0.12, side: THREE.DoubleSide })
  ];
  buildNichesForHall(h, g, api, {
    rowY, colZs, pitch, nicheW, nicheH, linked: LINKED_PATTERN, shelfDepth: 0.46,
    nicheShape: 'arch', frameThick: 0.085,
    wallMat: whiteMatte, shelfMat: oak, dividerMat: white,
    frameGeo: archFrameGeo(nicheW, nicheH, 0.085, 0.13), frameMat, frameInset: 0.2, frameDepth: 0.13,
    backGeo: archPanelGeo(nicheW, nicheH, 0.085), backMats, backInset: 0.11, linkedBackMat: backMats[0],
    glassMat: glass, glassInset: 0.445, coveMat: new THREE.MeshBasicMaterial({ color: 0xf4f7e8 }),
    cardW: 0.5, cardH: 0.608, cardY: 0.439, cardInset: 0.24,
    urnInset: 0.37, urnZOff: 0.3, urnMat: new THREE.MeshStandardMaterial({ color: 0xf0e6d2, roughness: 0.6, emissive: 0xcdbfa2, emissiveIntensity: 0.14 }),
    urnLidMat: new THREE.MeshStandardMaterial({ color: 0x9fc6a8, roughness: 0.55, emissive: 0x6f9e7c, emissiveIntensity: 0.16 }),
    linkedScale: 1.26,
    linkedMats: { ledge: oak, frame: oakDeep, urn: new THREE.MeshStandardMaterial({ color: 0xe9d7b8, roughness: 0.6, emissive: 0xc2a67e, emissiveIntensity: 0.14 }), urnLid: oakDeep }
  });

  // ── 외벽 · 유리 전면 · 아치 유리 천장 ──
  const topY = rowY[rowY.length - 1] + nicheH + 0.1; // 4.48
  // 좌우 벽: 상부 유리 + 화이트 기둥/프레임
  for (const side of [-1, 1]) {
    for (let z = -0.9; z >= -D - 0.1; z -= 2.0) box(g, 0.16, 1.1, 1.6, white, side * (h.halfW + 0.03), topY + 0.55, z + 0.1);
    box(g, 0.1, topY, D + 0.2, whiteMatte, side * (h.halfW + 0.11), topY / 2, -D / 2);
    for (let z = 0; z >= -D; z -= 1.5) box(g, 0.2, H, 0.12, white, side * (h.halfW + 0.06), H / 2, z);
    // 지붕 위로 솟은 유리벽 몰딩
    box(g, 0.16, 0.2, D + 0.4, white, side * (h.halfW + 0.1), H - 0.05, -D / 2);
  }
  // 뒤 벽: 하부 배판 + 상부 유리
  box(g, W, topY + 0.1, 0.12, whiteMatte, 0, (topY + 0.1) / 2, -D - 0.08);
  box(g, W + 0.4, 0.2, 0.2, white, 0, H - 0.02, -D - 0.12);
  for (const x of [-6, -3, 0, 3, 6]) box(g, 0.12, 1.0, 0.16, white, x, topY + 0.55, -D - 0.08);

  // 앞면 유리 전면부 + 출입문(doorHalf 1.3)
  const dH = 1.3;
  for (const sx of [-1, 1]) {
    const cx0 = sx * (dH + (h.halfW - dH) / 2), w0 = h.halfW - dH;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w0, 3.4), glass); gl.position.set(cx0, 1.7, 0.02); g.add(gl);
    box(g, w0, 1.5, 0.1, whiteMatte, cx0, 4.25, 0); // 상부 판넬
    box(g, 0.16, H, 0.2, white, sx * dH, H / 2, 0);
    for (const k of [0.33, 0.66]) box(g, 0.09, 3.4, 0.14, white, sx * (dH + w0 * k), 1.7, 0.02);
    box(g, 0.2, H, 0.24, white, sx * h.halfW, H / 2, 0);
    // 입구 아치 (화이트)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(dH + 0.08, 0.09, 8, 26, Math.PI), white);
    arch.position.set(sx * 0, 3.24, 0.04); // 아래에서 한 번만 그림
    if (sx === 1) g.add(arch);
    box(g, w0 + 0.4, 0.12, 0.2, white, cx0, 0.12, 0);
    // 유리문 양옆 문설주
    box(g, 0.12, 3.24, 0.16, white, sx * (dH + 0.06), 1.62, 0);
  }
  box(g, 2 * dH + 0.5, 1.45, 0.14, whiteMatte, 0, 4.3, 0); // 문 위 상부
  box(g, W + 0.3, 0.22, 0.26, white, 0, H - 0.02, 0);
  // 입구 매트 + 화분
  const mat2 = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.9), new THREE.MeshStandardMaterial({ color: 0xbfdcc4, roughness: 0.95 })); mat2.rotation.x = -Math.PI / 2; mat2.position.set(0, 0.06, 0.35); g.add(mat2);
  for (const sx of [-1, 1]) {
    box(g, 0.6, 0.5, 0.6, potM, sx * 1.95, 0.25, 0.42);
    for (let k = 0; k < 6; k++) sph(g, 0.13, k % 2 ? leafL : leafD, sx * 1.95 + Math.cos(k * 1.1) * 0.16, 0.6 + (k % 3) * 0.09, 0.42 + Math.sin(k * 1.1) * 0.16, 8, 6).scale.set(1, 0.72, 1);
    coll(sx * 1.95, 0.42, 0.45);
  }

  // 유리 박공 지붕 (양쪽 슬래브) + 아치 트러스 + 서까래
  const slopeLen = Math.hypot(h.halfW + 0.25, RIDGE - H); // 7.25→? halfW+0.25=7.25, rise 2.3
  const ang = Math.atan2(RIDGE - H, h.halfW + 0.25);
  for (const sx of [-1, 1]) {
    const slab = box(g, slopeLen, 0.07, D + 0.6, roofGlass, sx * (h.halfW + 0.25) / 2, (H + RIDGE) / 2, -D / 2);
    slab.rotation.z = -sx * ang;
    // 지붕 프레임 (처마·용마루)
    const beam = box(g, slopeLen, 0.14, 0.16, white, sx * (h.halfW + 0.25) / 2, (H + RIDGE) / 2 - 0.02, 0.18); beam.rotation.z = -sx * ang;
    const beamB = box(g, slopeLen, 0.14, 0.16, white, sx * (h.halfW + 0.25) / 2, (H + RIDGE) / 2 - 0.02, -D - 0.18); beamB.rotation.z = -sx * ang;
  }
  box(g, 0.22, 0.22, D + 0.7, white, 0, RIDGE + 0.02, -D / 2);
  // 아치형 화이트 트러스 6개 (z 방향)
  {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; const x = -(h.halfW + 0.22) + t * (h.halfW + 0.22) * 2; const y = H + (RIDGE - H) * (1 - Math.pow(x / (h.halfW + 0.25), 2)); pts.push(new THREE.Vector3(x, y - 0.22, 0)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 30, 0.085, 6, false);
    for (let k = 0; k < 6; k++) { const tr = new THREE.Mesh(tubeGeo, white); tr.position.z = -1.2 - k * 3.2; g.add(tr); }
    // 세로 연결 폿린
    for (const sx of [-1, 1]) for (const f of [0.35, 0.68]) {
      const x = sx * (h.halfW + 0.22) * f, y = H + (RIDGE - H) * (1 - Math.pow(x / (h.halfW + 0.25), 2)) - 0.28;
      box(g, 0.08, 0.08, D + 0.4, white, x, y, -D / 2);
    }
  }
  // 외관 간판
  sign((cv) => drawHallSign(cv, { title: '별빛 추모관 2관', sub: 'GREENHOUSE BOTANIC HALL', bg1: '#f3fbf3', bg2: '#d8efdf', border: '#8fbf9c', ink: '#2f5d43', ink2: '#5d8a70', icon: 'leaf' }),
    3.1, 0.98, 0, 5.42, 0.22, 0, 0.34);
  box(g, 3.4, 1.2, 0.12, white, 0, 5.42, 0.1);
  // 현관 랜턴
  for (const sx of [-1, 1]) {
    const lm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffc66a, emissiveIntensity: 0.8, roughness: 0.4 }), 1.2);
    sph(g, 0.11, lm, sx * 1.55, 2.75, 0.2, 10, 8);
    glow(sx * 1.55, 2.75, 0.24, 0xffd48a, 1.4, 0.7);
  }

  // ── 온실 속 정원 소품 ──
  // 자작나무 2그루 (뒤쪽 좌우)
  const addBirch = (lx, lz, hh, rad) => {
    const tr = cyl(g, 0.1, 0.16, hh, trunkBirch, lx, hh / 2, lz, 10);
    for (let k = 0; k < 6; k++) box(g, rad * 2 + 0.03, 0.05, 0.05, leafD, lx, 0.6 + k * (hh - 1.0) / 6, lz).rotation.y = k * 0.7;
    [[0, hh + 0.3, 0, 0.95], [-0.6, hh - 0.1, 0.2, 0.7], [0.65, hh, -0.15, 0.75], [0.1, hh + 0.9, 0.1, 0.62], [-0.3, hh - 0.6, -0.35, 0.6]].forEach(([dx, dy, dz, r], i) => sph(g, r, i % 2 ? leafM : leafL, lx + dx, dy, lz + dz, 10, 8).scale.set(1, 0.82, 1));
    coll(lx, lz, 0.55);
  };
  addBirch(-4.7, -14.6, 4.4, 0.16); addBirch(4.7, -14.6, 4.0, 0.16);

  // 중앙 꽃길 플랜터 4개
  const planterFlowerCols = [0xffb3c6, 0xfff0d0, 0xffd6a0, 0xd8c8ff, 0xffc4c4, 0xa8d8ff, 0xffe08a];
  const addPlanter = (lx, lz, len) => {
    box(g, 1.0, 0.46, len, white, lx, 0.27, lz);
    box(g, 0.9, 0.06, len - 0.12, soilM, lx, 0.51, lz);
    box(g, 1.06, 0.08, len + 0.06, sage, lx, 0.5, lz);
    const nF = Math.round(len * 2.2);
    for (let k = 0; k < nF; k++) {
      const fz = lz - len / 2 + 0.3 + (k / (nF - 1)) * (len - 0.6), fx = lx + ((k % 3) - 1) * 0.26;
      const col = planterFlowerCols[(k + Math.round(Math.abs(lx))) % planterFlowerCols.length];
      cyl(g, 0.02, 0.024, 0.24, leafM, fx, 0.64, fz, 5);
      const fm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, emissive: col, emissiveIntensity: 0.22 });
      sph(g, 0.11, fm, fx, 0.8, fz, 8, 6).scale.set(1, 0.8, 1);
    }
    for (let zz = lz - len / 2 + 0.4; zz <= lz + len / 2 - 0.39; zz += 1.1) coll(lx, zz, 0.55);
  };
  addPlanter(-3.2, -5.6, 2.6); addPlanter(3.2, -5.6, 2.6);
  addPlanter(-3.2, -10.4, 2.4); addPlanter(3.2, -10.4, 2.4);

  // 넝쿨 · 매다는 식물
  {
    const rnd = rngFrom(31);
    for (let k = 0; k < 16; k++) {
      const lx = (rnd() - 0.5) * 12, lz = -2.5 - rnd() * 14, len = 0.9 + rnd() * 1.5;
      const vy = RIDGE - 1.6 - Math.abs(lx) * 0.28 - len / 2;
      cyl(g, 0.015, 0.02, len, sageDeep, lx, vy, lz, 4);
      for (let j = 0; j < 4; j++) sph(g, 0.09 + rnd() * 0.05, j % 2 ? leafL : leafM, lx + (rnd() - 0.5) * 0.22, vy + len / 2 - j * (len / 4), lz + (rnd() - 0.5) * 0.22, 7, 5).scale.set(1, 0.6, 1);
    }
  }
  // 화분 식물 6개
  const addPotPlant = (lx, lz, sc = 1) => {
    cyl(g, 0.3 * sc, 0.22 * sc, 0.46 * sc, potM, lx, 0.23 * sc, lz, 14);
    cyl(g, 0.26 * sc, 0.26 * sc, 0.04, soilM, lx, 0.47 * sc, lz, 12);
    const rnd = rngFrom(Math.round(lx * 100 + lz * 17) + 99);
    for (let k = 0; k < 9; k++) {
      const a = k * 0.7 + rnd(), rr = 0.16 + rnd() * 0.2;
      const lf = sph(g, 0.2 * sc, k % 3 === 0 ? leafD : (k % 2 ? leafM : leafL), lx + Math.cos(a) * rr * sc, (0.62 + rnd() * 0.45) * sc, lz + Math.sin(a) * rr * sc, 8, 6);
      lf.scale.set(1, 0.38, 0.62); lf.rotation.y = -a; lf.rotation.z = 0.6;
    }
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.4; sph(g, 0.08 * sc, new THREE.MeshStandardMaterial({ color: planterFlowerCols[k % 7], roughness: 0.65, emissive: planterFlowerCols[k % 7], emissiveIntensity: 0.2 }), lx + Math.cos(a) * 0.18 * sc, (0.95 + (k % 2) * 0.16) * sc, lz + Math.sin(a) * 0.18 * sc, 7, 5); }
    coll(lx, lz, 0.42 * sc);
  };
  addPotPlant(-5.9, -2.4, 1.15); addPotPlant(5.9, -2.4, 1.15); addPotPlant(-5.9, -16.9, 1.25); addPotPlant(5.9, -16.9, 1.25);
  addPotPlant(-5.7, -9.4, 0.95); addPotPlant(5.7, -9.4, 0.95);

  // 정원 벤치 2개 (앉기)
  const addGardenBench = (lx, lz, ry, id) => {
    const bg = new THREE.Group(); bg.position.set(lx, 0, lz); bg.rotation.y = ry; g.add(bg);
    box(bg, 1.8, 0.1, 0.6, oak, 0, 0.46, 0); box(bg, 1.8, 0.5, 0.08, oak, 0, 0.82, -0.3).rotation.x = -0.12;
    for (const sx of [-0.76, 0.76]) { box(bg, 0.1, 0.46, 0.55, white, sx, 0.23, 0); }
    coll(lx, lz, 0.95);
    seat(id, '온실 보타닉관 벤치', lx, lz, ry, lx, lz + 0.95, 0.51, 'chair', 0.06);
  };
  addGardenBench(-1.0, -13.3, Math.PI, 'h2-bench-l');   // 뒤쪽 벤치 (달/정원 마주보기)
  addGardenBench(1.0, -13.3, Math.PI, 'h2-bench-r');

  // 티테이블 + 의자 2개
  {
    const tx = 0, tz = -15.9;
    cyl(g, 0.62, 0.62, 0.06, white, tx, 0.74, tz, 24);
    cyl(g, 0.06, 0.1, 0.72, white, tx, 0.37, tz, 10);
    cyl(g, 0.3, 0.34, 0.05, white, tx, 0.03, tz, 16);
    // 찻잔
    cyl(g, 0.06, 0.05, 0.08, new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.4 }), tx + 0.2, 0.81, tz + 0.1, 12);
    coll(tx, tz, 0.7);
    for (const sx of [-1, 1]) {
      const cx0 = sx * 1.0;
      const cg = new THREE.Group(); cg.position.set(cx0, 0, tz + 0.1); cg.rotation.y = sx === -1 ? Math.PI / 2 : -Math.PI / 2; g.add(cg);
      box(cg, 0.54, 0.07, 0.52, sage, 0, 0.46, 0); box(cg, 0.54, 0.5, 0.07, sage, 0, 0.8, -0.25).rotation.x = -0.12;
      for (const [lx2, lz2] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) cyl(cg, 0.025, 0.03, 0.44, white, lx2, 0.22, lz2, 6);
      coll(cx0, tz + 0.1, 0.42);
      seat(id4(cx0), '온실 티테이블 의자', cx0, tz + 0.1, cg.rotation.y, cx0, tz + 1.15, 0.495, 'chair', 0.06);
    }
  }
  function id4(x) { return x < 0 ? 'h2-tea-l' : 'h2-tea-r'; }

  // 따뜻한 화이트 조명 (스트링 라이트)
  for (let k = 0; k < 10; k++) {
    const lx = (k % 2 ? 1 : -1) * (2.4 + (k % 3) * 0.5), lz = -1.8 - k * 1.65, ly = 4.6 + Math.sin(k * 1.1) * 0.25;
    const bm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffd27a, emissiveIntensity: 0.85, roughness: 0.4 }), 1.1);
    sph(g, 0.09, bm, lx, ly, lz, 8, 6);
    glow(lx, ly, lz, 0xffdfa0, 0.95, 0.3);
  }
  const pl = new THREE.PointLight(0xfff1da, 10, 24, 1.5); pl.position.set(0, 4.0, -8.5); pl.userData.base = 14; pl.intensity = 14; g.add(pl); api.interiorLights.push(pl);
  const pl2 = new THREE.PointLight(0xe6f6e6, 6, 20, 1.5); pl2.position.set(0, 3.4, -15.2); pl2.userData.base = 8; pl2.intensity = 8; g.add(pl2); api.interiorLights.push(pl2);

  wallColliders(h, api, dH, 0);
  mergeStatic(g);
  return g;
}

/* ═══════════════════════════════════════════════════════════════
   3관 · 스타라이트 화이트관 (v1.2.2 화이트 리모델링 · 순백 기둥 · 샴페인 골드 · 펄 화이트 지붕)
   ═══════════════════════════════════════════════════════════════ */
function buildHall3(h, api) {
  const g = new THREE.Group(); g.position.set(h.cx, 0, h.zS); api.scene.add(g);
  const { box, cyl, sph, sign, coll, glow, seat, aniso } = hallTools(h, g, api);
  const W = h.halfW * 2, D = h.zS - h.zN, H = h.H; // 14, 18, 4.2
  const RIDGE = 6.15, EAVE = 1.5;

  // (v1.2.2) 화이트 팔레트 — 순백·아이보리·샴페인 골드·펄 실버 (밝은 대낮에도 입체감이 남도록 알베도·발광을 조정)
  const whiteHi = new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 0.5, metalness: 0.02, emissive: 0xdde3ea, emissiveIntensity: 0.05 });
  const whiteMid = new THREE.MeshStandardMaterial({ color: 0xd9dfe7, roughness: 0.62, metalness: 0.03, emissive: 0xcdd5df, emissiveIntensity: 0.05 });
  const whiteBar = new THREE.MeshStandardMaterial({ color: 0xcdd4dd, roughness: 0.5, emissive: 0xc3cbd6, emissiveIntensity: 0.06 });
  const goldL = new THREE.MeshStandardMaterial({ color: 0xc9a961, roughness: 0.34, metalness: 0.32, emissive: 0x8f7235, emissiveIntensity: 0.22 });
  const goldSoft = new THREE.MeshStandardMaterial({ color: 0xd6c5a3, roughness: 0.42, metalness: 0.2, emissive: 0xa8936a, emissiveIntensity: 0.16 });
  const oakL = new THREE.MeshStandardMaterial({ color: 0xdcc9a8, roughness: 0.7, emissive: 0xb8a582, emissiveIntensity: 0.06 });
  const hanji = new THREE.MeshStandardMaterial({ color: 0xfaf0dc, roughness: 0.9, emissive: 0xffe7bd, emissiveIntensity: 0.2 });
  const hanjiWarm = new THREE.MeshStandardMaterial({ color: 0xfbe8c8, roughness: 0.9, emissive: 0xffd79a, emissiveIntensity: 0.26 });
  const marbleTex = terrazzoTex({ base: '#e8e6e1', speckles: ['#d9ccb4', '#cdd3da', '#e2d6c1', '#c5cdd7', '#decabc'], vein: 'rgba(130,118,100,0.34)', repeat: [5, 2.2] });
  const marbleM = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.4, metalness: 0.03, emissive: 0xbfbcb5, emissiveIntensity: 0.02 });
  const tileTex = pearlTileTex();
  const tileM = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.42, metalness: 0.2, emissive: 0x9eabbd, emissiveIntensity: 0.05 });
  const tileTrim = new THREE.MeshStandardMaterial({ color: 0xc9d1dc, roughness: 0.46, metalness: 0.18, emissive: 0x9aa6b8, emissiveIntensity: 0.06 });
  const eaveTrim = new THREE.MeshStandardMaterial({ color: 0xb0bccb, roughness: 0.45, metalness: 0.18, emissive: 0x8592a6, emissiveIntensity: 0.06 });
  const leafL = new THREE.MeshStandardMaterial({ color: 0x9ed3a4, roughness: 0.85, emissive: 0x5a9668, emissiveIntensity: 0.14 });
  const floorTex = terrazzoTex({ base: '#efede8', speckles: ['#dfd2bc', '#d5dbe2', '#e8dcc8', '#cdd5df', '#e2d3c8'], vein: 'rgba(130,120,105,0.32)', repeat: [4, 5.2] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, D + 0.1), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.34, metalness: 0.03, emissive: 0xbdbbb5, emissiveIntensity: 0.02, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.056, -D / 2); g.add(floor);

  // ── 추모칸 (아이보리 화이트 사각 프레임 + 얇은 샴페인 창호 격자 + 밝은 한지 백판) ──
  const pitch = 2.0, colZs = Array.from({ length: 7 }, (_, i) => -(2.6 + i * pitch));
  const rowY = [0.3, 1.3, 2.3, 3.3];
  const nicheW = 1.38, nicheH = 0.92;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.42, emissive: 0xd9d0be, emissiveIntensity: 0.08 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0xf9f1e0, roughness: 0.9, emissive: 0xffe9c2, emissiveIntensity: 0.2, side: THREE.DoubleSide });
  const latTex = latticeTex('#b7a483', null, 0.62);
  const latMat = new THREE.MeshStandardMaterial({ map: latTex, transparent: true, alphaTest: 0.45, roughness: 0.6, emissive: 0x8e7c5a, emissiveIntensity: 0.14, depthWrite: false, side: THREE.DoubleSide });
  buildNichesForHall(h, g, api, {
    rowY, colZs, pitch, nicheW, nicheH, linked: LINKED_PATTERN, shelfDepth: 0.46,
    nicheShape: 'rect', frameThick: 0.085,
    wallMat: new THREE.MeshStandardMaterial({ color: 0xe7e3da, roughness: 0.9, emissive: 0xd4cfc4, emissiveIntensity: 0.1 }),
    shelfMat: whiteMid, dividerMat: goldSoft,
    frameGeo: rectFrameGeo(nicheW, nicheH, 0.085, 0.13), frameMat, frameInset: 0.2, frameDepth: 0.13,
    backGeo: rectPanelGeo(nicheW, nicheH, 0.085), backMat, backInset: 0.11,
    latticeGeo: new THREE.PlaneGeometry(nicheW - 0.17, nicheH - 0.17).translate(0, nicheH / 2, 0), latticeMat: latMat, latticeInset: 0.21,  // v1.2.4: 사진 카드(photoZ 0.05) 뒤로 물림 — 창호 격자가 사진 앞을 가리지 않게
    coveMat: new THREE.MeshBasicMaterial({ color: 0xffe9c8 }),
    cardW: 0.527, cardH: 0.64, cardY: 0.46, cardInset: 0.24,
    urnInset: 0.38, urnZOff: 0.3,
    urnMat: new THREE.MeshStandardMaterial({ color: 0xf3eee2, roughness: 0.4, emissive: 0xcfc6b2, emissiveIntensity: 0.08 }),
    urnLidMat: goldSoft,
    linkedScale: 1.26,
    linkedMats: { ledge: oakL, frame: goldSoft, urn: new THREE.MeshStandardMaterial({ color: 0xf3eee2, roughness: 0.4, emissive: 0xcfc6b2, emissiveIntensity: 0.08 }), urnLid: goldL }
  });

  // ── 화이트 한옥 구조: 화이트 마블 기단 · 순백 기둥 · 창호 벽 · 대들보 · 펄 화이트 지붕 ──
  // 화이트 마블 기단 + 앞 계단
  box(g, W + 2.8, 0.1, D + 2.6, marbleM, 0, -0.005, -D / 2 + 0.5);
  box(g, 3.6, 0.07, 0.5, marbleM, 0, 0.01, 1.55); box(g, 3.0, 0.05, 0.45, marbleM, 0, -0.02, 1.95);
  // 기둥 (앞·뒤·옆) + 주춧돌 + 샴페인 골드 링 포인트
  const colPos = [];
  for (const x of [-h.halfW + 0.2, -4.4, -1.65, 1.65, 4.4, h.halfW - 0.2]) { colPos.push([x, 0.02]); colPos.push([x, -D + 0.15]); }
  for (const x of [-h.halfW + 0.2, h.halfW - 0.2]) for (const z of [-2.9, -5.8, -8.7, -11.6, -14.5]) colPos.push([x, z]);
  colPos.forEach(([x, z]) => {
    cyl(g, 0.16, 0.17, H, whiteHi, x, H / 2, z, 12);
    cyl(g, 0.24, 0.27, 0.13, marbleM, x, 0.065, z, 12);
    cyl(g, 0.19, 0.19, 0.06, goldL, x, 0.18, z, 12);
    cyl(g, 0.19, 0.19, 0.05, goldL, x, H - 0.36, z, 12);
  });
  // 앞면: 창호지 문·창 (문 양옆), 문 위 창호 띠
  const dH = 1.3;
  for (const sx of [-1, 1]) {
    const x0 = sx * (dH + 0.3), x1 = sx * (h.halfW - 0.2);
    const cx0 = (x0 + x1) / 2, w0 = Math.abs(x1 - x0);
    box(g, w0, H - 0.5, 0.12, hanji, cx0, (H - 0.5) / 2 + 0.18, 0);
    // 창살 격자 — 얇고 단정한 화이트/라이트 그레이
    for (let k = 0; k <= 4; k++) box(g, 0.04, H - 0.6, 0.055, whiteBar, x0 + (w0 * k) / 4, (H - 0.5) / 2 + 0.18, 0.075);
    for (let k = 0; k <= 3; k++) box(g, w0, 0.04, 0.055, whiteBar, cx0, 0.55 + ((H - 1.1) * k) / 3, 0.075);
    box(g, w0 + 0.1, 0.14, 0.18, whiteHi, cx0, 0.18, 0); box(g, w0 + 0.1, 0.16, 0.2, whiteHi, cx0, H - 0.42, 0);
  }
  box(g, 2 * dH + 0.6, 1.0, 0.12, hanji, 0, H - 0.92, 0); // 문 위 창호
  for (let k = -2; k <= 2; k++) box(g, 0.04, 0.9, 0.055, whiteBar, k * 0.6, H - 0.92, 0.075);
  box(g, 2 * dH + 0.7, 0.14, 0.2, whiteHi, 0, H - 1.47, 0); box(g, 2 * dH + 0.7, 0.16, 0.22, whiteHi, 0, H - 0.4, 0);
  // 문설주 · 윗문틀
  box(g, 0.16, H - 0.3, 0.2, whiteHi, -dH - 0.1, (H - 0.3) / 2 + 0.1, 0); box(g, 0.16, H - 0.3, 0.2, whiteHi, dH + 0.1, (H - 0.3) / 2 + 0.1, 0);
  // 문 양옆 열린 문짝 (창호 격자 + 얇은 샴페인 골드 창살)
  for (const sx of [-1, 1]) {
    const dg = new THREE.Group(); dg.position.set(sx * (dH + 0.18), 0, 0.3); dg.rotation.y = sx * 0.5; g.add(dg);
    box(dg, 0.85, H - 1.6, 0.05, hanjiWarm, sx * 0.44, (H - 1.6) / 2 + 0.12, 0);
    box(dg, 0.035, H - 1.7, 0.06, goldSoft, sx * 0.44, (H - 1.6) / 2 + 0.12, 0.03);
    box(dg, 0.8, 0.035, 0.06, goldSoft, sx * 0.44, 1.5, 0.03);
    box(dg, 0.9, 0.08, 0.08, whiteHi, sx * 0.44, 0.12, 0); box(dg, 0.9, 0.08, 0.08, whiteHi, sx * 0.44, H - 1.52, 0);
  }
  // 좌우 창호 벽(니치 배판 위 마감) · 뒷벽 창호 + 달 창
  for (const sx of [-1, 1]) box(g, 0.16, H, D - 0.2, whiteMid, sx * (h.halfW + 0.02), H / 2, -D / 2);
  box(g, W, H, 0.16, hanji, 0, H / 2, -D - 0.02);
  for (let k = 0; k <= 6; k++) box(g, 0.05, H, 0.07, whiteBar, -h.halfW + 0.2 + (W - 0.4) * k / 6, H / 2, -D + 0.09);
  // 큰 달 창 (월창) — 뒷벽 중앙
  // (v1.1.1) 창면이 한지 뒷벽 앞면(-D+0.06)과 정확히 겹쳐 생기던 Z-fighting 방사형 줄무늬를 없애고,
  //          2cm 앞(-D+0.085)으로 띄우면서 시간대(낮·노을·밤)별 유리창 아트를 적용한다.
  {
    const winTex = { day: moonWindowTex('day'), sunset: moonWindowTex('sunset'), night: moonWindowTex('night') };
    const winMat = new THREE.MeshStandardMaterial({ map: winTex.night, roughness: 0.72, emissive: 0xffffff, emissiveMap: winTex.night, emissiveIntensity: 0.95 });
    const moonWin = new THREE.Mesh(new THREE.CircleGeometry(1.38, 48), winMat);
    moonWin.position.set(0, 2.95, -D + 0.085); g.add(moonWin);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.44, 0.1, 10, 44), goldL); ring.position.set(0, 2.95, -D + 0.1); g.add(ring);
    for (let k = 0; k < 3; k++) box(g, 0.04, 2.84, 0.05, goldSoft, -0.7 + k * 0.7, 2.95, -D + 0.125);
    box(g, 2.84, 0.04, 0.05, goldSoft, 0, 2.95, -D + 0.125); box(g, 2.6, 0.04, 0.05, goldSoft, 0, 2.1, -D + 0.125);
    glow(0, 2.95, -D + 0.5, 0xdfe8ff, 4.2, 0.36);
    const applyWinMode = (mode) => {
      const m = winTex[mode] ? mode : 'day';
      winMat.map = winTex[m]; winMat.emissiveMap = winTex[m];
      winMat.emissiveIntensity = m === 'night' ? 0.98 : m === 'sunset' ? 0.62 : 0.26;
      winMat.color.setHex(m === 'night' ? 0xffffff : m === 'sunset' ? 0xfff1e2 : 0xe8f0f8);
      winMat.needsUpdate = true;
    };
    if (api.onTime) api.onTime(applyWinMode); else applyWinMode('day');
  }
  // 들보 · 서까래 · 밝은 천장
  for (const z of [-0.5, -4.5, -8.5, -12.5, -16.8]) { box(g, W + 0.6, 0.24, 0.22, whiteHi, 0, H - 0.12, z); }
  box(g, W + 0.4, 0.16, 0.18, goldSoft, 0, H - 0.34, -D / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: 0xf7f1e4, roughness: 0.92, emissive: 0xe9dcc2, emissiveIntensity: 0.1, side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H - 0.02, -D / 2); g.add(ceil);

  // 펄 화이트·실버 기와 톤 박공지붕 (처마 1.5m 돌출 + 밝은 용마루·처마 + 박공 골드 트림)
  {
    const half = h.halfW + EAVE; // 8.5
    const ang = Math.atan2(RIDGE - H, half);
    const len = Math.hypot(half, RIDGE - H);
    const roofD = D + EAVE * 2 + 0.6;
    for (const sx of [-1, 1]) {
      const slab = box(g, len, 0.2, roofD, tileM, sx * half / 2, (H + RIDGE) / 2, -D / 2);
      slab.rotation.z = -sx * ang;
      // 처마 끝 들림 (추녀) — 밝은 실버 화이트
      const cn = box(g, 1.5, 0.2, 0.26, tileTrim, sx * (half - 0.55), H + 0.12, 1.42); cn.rotation.z = sx * 0.26;
      const cn2 = box(g, 1.5, 0.2, 0.26, tileTrim, sx * (half - 0.55), H + 0.12, -D - 1.42); cn2.rotation.z = sx * 0.26;
      // 앞뒤 처마 끝 단구리 — 실버 그레이로 지붕 윤곽을 한층 또렷하게
      const fe = box(g, len, 0.16, 0.12, eaveTrim, sx * half / 2, (H + RIDGE) / 2, roofD / 2 + 0.03); fe.rotation.z = -sx * ang;
      const fe2 = box(g, len, 0.16, 0.12, eaveTrim, sx * half / 2, (H + RIDGE) / 2, -D - roofD / 2 - 0.03); fe2.rotation.z = -sx * ang;
      // 서까래 (앞 처마 밑) — 밝은 화이트
      for (let k = 0; k < 9; k++) { const rx = sx * (h.halfW + 0.45 + k * 0.5); box(g, 1.5, 0.09, 0.1, whiteMid, rx, H - 0.06 - k * 0.12, 0.95).rotation.z = -sx * ang; }
    }
    box(g, 0.46, 0.34, roofD + 0.1, tileTrim, 0, RIDGE + 0.08, -D / 2);
    box(g, 0.2, 0.06, roofD + 0.16, goldL, 0, RIDGE + 0.28, -D / 2); // 용마루 샴페인 골드 캡
    for (const sx of [-1, 1]) { const end = box(g, 0.5, 0.5, 0.36, tileTrim, sx * 0.32, RIDGE + 0.22, 0); }
    // 박공 벽 (앞뒤 삼각형) + 박공 사선 골드 트림
    const gAng = Math.atan2(RIDGE - 0.05 - H, h.halfW + 0.1), gLen = Math.hypot(h.halfW + 0.1, RIDGE - 0.05 - H);
    for (const z of [0.02, -D - 0.02]) {
      const tri = new THREE.Shape(); tri.moveTo(-h.halfW - 0.1, H); tri.lineTo(h.halfW + 0.1, H); tri.lineTo(0, RIDGE - 0.05); tri.closePath();
      const tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), hanji); tm.position.z = z; g.add(tm);
      const bm = box(g, 0.12, 0.16, 0.2, whiteHi, 0, H + 0.04, z); bm.rotation.z = 0;
      for (const sx of [-1, 1]) { const tr = box(g, gLen, 0.09, 0.12, goldL, sx * (h.halfW + 0.1) / 2, (H + RIDGE - 0.05) / 2, z + (z > 0 ? 0.05 : -0.05)); tr.rotation.z = -sx * gAng; }
    }
  }
  // 현판 (화이트 아크릴 패널 + 샴페인 골드 테두리 + 차콜 네이비 글씨 + 골드 달·별 심볼)
  sign((cv) => drawHallSign(cv, { title: '별빛 추모관 3관', sub: 'STARLIGHT WHITE HALL', bg1: '#ffffff', bg2: '#f4f1ea', border: '#b8935a', border2: 'rgba(180,145,85,0.55)', ink: '#1e293b', ink2: '#4b5b70', icon: 'moonstar', iconInk: '#b8934a', iconInk2: '#cbad72', sheen: true }),
    2.7, 0.86, 0, 4.62, 0.24, 0, 0.55);
  box(g, 3.08, 1.12, 0.08, goldL, 0, 4.62, 0.15);
  box(g, 2.98, 1.02, 0.08, whiteHi, 0, 4.62, 0.175);
  // 현판 위 작은 별빛 장식 2개 (골드)
  for (const sx of [-1, 1]) sph(g, 0.055, goldL, sx * 1.62, 5.26, 0.2, 10, 8);
  // 매다는 초롱 2개 (현관) — 화이트·골드 프레임 + 따뜻한 불빛
  for (const sx of [-1, 1]) {
    cyl(g, 0.012, 0.012, 0.4, goldSoft, sx * 2.5, 3.95, 0.95, 5);
    const lm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9b8, emissive: 0xffb75a, emissiveIntensity: 1.0, roughness: 0.5 }), 1.15);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.34, 12), lm); body.position.set(sx * 2.5, 3.6, 0.95); g.add(body);
    cyl(g, 0.19, 0.19, 0.05, whiteHi, sx * 2.5, 3.79, 0.95, 12); cyl(g, 0.19, 0.19, 0.05, goldL, sx * 2.5, 3.4, 0.95, 12);
    glow(sx * 2.5, 3.6, 0.99, 0xffc477, 1.8, 0.72);
  }

  // ── 화이트 대청 소품: 소반 · 방석 · 화이트 평상 · 병풍 · 대나무 화분 ──
  // 한지 등불 4개 (천장) — 화이트·골드 캡
  for (const [lx, lz, ly] of [[0, -5.2, 3.5], [0, -9.6, 3.5], [0, -13.9, 3.5], [-4.2, -11.4, 3.45], [4.2, -11.4, 3.45]]) {
    cyl(g, 0.012, 0.012, 0.62, goldSoft, lx, ly + 0.45, lz, 5);
    const lm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffc46a, emissiveIntensity: 0.95, roughness: 0.6 }), 1.1);
    const shade = sph(g, 0.2, lm, lx, ly, lz, 12, 10); shade.scale.set(1, 1.25, 1);
    cyl(g, 0.11, 0.12, 0.04, whiteHi, lx, ly + 0.26, lz, 10); cyl(g, 0.11, 0.12, 0.04, goldL, lx, ly - 0.26, lz, 10);
    glow(lx, ly, lz, 0xffcf86, 1.25, 0.45);
  }
  // 소반 (낮은 찻상) + 찻잔 — 화이트 대리석 상판 + 골드 다리
  {
    const tx = 0, tz = -11.6;
    box(g, 1.15, 0.07, 0.68, whiteHi, tx, 0.4, tz);
    for (const [dx, dz] of [[-0.48, -0.26], [0.48, -0.26], [-0.48, 0.26], [0.48, 0.26]]) box(g, 0.07, 0.36, 0.07, goldSoft, tx + dx, 0.19, tz + dz);
    cyl(g, 0.07, 0.09, 0.16, new THREE.MeshStandardMaterial({ color: 0xf1e9da, roughness: 0.4 }), tx - 0.22, 0.52, tz, 12);
    for (const [dx, dz] of [[0.14, -0.1], [0.28, 0.1]]) cyl(g, 0.045, 0.035, 0.06, new THREE.MeshStandardMaterial({ color: 0xfaf3e6, roughness: 0.4 }), tx + dx, 0.47, tz + dz, 10);
    coll(tx, tz, 0.65);
    // 방석 4개 — 아이보리·샴페인·펄 실버
    const cushCols = [0xeadcc4, 0xd9c7a8, 0xe8e3d8, 0xd9dfe6];
    const cpos = [[-1.05, -11.6], [1.05, -11.6], [0, -12.95], [0, -10.45]];
    cpos.forEach(([cx0, cz0], i) => {
      cyl(g, 0.34, 0.36, 0.1, new THREE.MeshStandardMaterial({ color: cushCols[i], roughness: 0.95, emissive: cushCols[i], emissiveIntensity: 0.1 }), cx0, 0.1, cz0, 20);
      cyl(g, 0.07, 0.07, 0.01, new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.9 }), cx0, 0.152, cz0, 12);
    });
    seat('h3-cushion-l', '화이트 방석', -1.05, -11.6, Math.PI / 2, -1.9, -11.6, 0.15, 'floor', 0);
    seat('h3-cushion-r', '화이트 방석', 1.05, -11.6, -Math.PI / 2, 1.9, -11.6, 0.15, 'floor', 0);
    seat('h3-cushion-b', '화이트 방석 (달 창 앞)', 0, -12.95, Math.PI, 0, -12.3, 0.15, 'floor', 0);
  }
  // 달 창 아래 평상 (앉아서 달빛 보기) — 화이트·아이보리
  {
    const bz = -17.1;
    box(g, 3.2, 0.3, 0.8, whiteMid, 0, 0.17, bz);
    box(g, 3.3, 0.07, 0.9, whiteHi, 0, 0.35, bz);
    box(g, 2.8, 0.1, 0.62, new THREE.MeshStandardMaterial({ color: 0xf3e7d3, roughness: 0.95, emissive: 0xd8c8ae, emissiveIntensity: 0.1 }), 0, 0.43, bz);
    coll(0, bz, 1.0);
    seat('h3-moon-bench', '화이트 평상', 0, bz, Math.PI, 0, bz + 1.25, 0.48, 'floor', 0);
  }
  // 대나무 화분 2개 (앞쪽 좌우) — 화이트 세라믹 + 골드 밴드
  for (const sx of [-1, 1]) {
    const px = sx * 5.9, pz = -2.6;
    cyl(g, 0.34, 0.28, 0.44, new THREE.MeshStandardMaterial({ color: 0xf2f1ed, roughness: 0.38, emissive: 0xdcd8cf, emissiveIntensity: 0.08 }), px, 0.22, pz, 14);
    cyl(g, 0.345, 0.345, 0.045, goldSoft, px, 0.4, pz, 14);
    for (let k = 0; k < 5; k++) {
      const bx = px + (k - 2) * 0.1, bh = 1.9 + (k % 3) * 0.4;
      cyl(g, 0.03, 0.035, bh, new THREE.MeshStandardMaterial({ color: 0x6fa36a, roughness: 0.7, emissive: 0x3c6a3e, emissiveIntensity: 0.1 }), bx, 0.44 + bh / 2, pz + (k % 2) * 0.08, 6);
      for (let j = 0; j < 3; j++) sph(g, 0.17, leafL, bx + (j - 1) * 0.14, 0.44 + bh - 0.2 - j * 0.3, pz + (j % 2) * 0.1, 7, 5).scale.set(1.4, 0.42, 0.75);
    }
    coll(px, pz, 0.5);
  }
  // 병풍 (뒤쪽 오른편)
  {
    const sx0 = 4.9, pz = -16.9; const bg = new THREE.Group(); bg.position.set(sx0, 0, pz); bg.rotation.y = -0.5; g.add(bg);
    for (let k = 0; k < 4; k++) {
      const px = (k - 1.5) * 0.62;
      box(bg, 0.56, 1.7, 0.04, hanjiWarm, px, 0.95, 0);
      box(bg, 0.62, 1.78, 0.05, goldL, px, 0.95, -0.03);
      sph(bg, 0.12, new THREE.MeshStandardMaterial({ color: [0xe8a0b0, 0xf0d080, 0xa8c8e8, 0xc0a8e0][k], roughness: 0.7, emissive: [0xe8a0b0, 0xf0d080, 0xa8c8e8, 0xc0a8e0][k], emissiveIntensity: 0.2 }), px, 1.35 - (k % 2) * 0.2, 0.03, 8, 6).scale.set(1.3, 1.1, 0.2);
    }
    coll(sx0, pz, 0.8);
  }
  // 은은한 따뜻한 화이트 조명 · 달 창 앞 펄 조명
  const pl = new THREE.PointLight(0xfff3e2, 8, 22, 1.5); pl.position.set(0, 3.1, -8.0); pl.userData.base = 11; pl.intensity = 11; g.add(pl); api.interiorLights.push(pl);
  const pl2 = new THREE.PointLight(0xe4ecff, 5, 16, 1.5); pl2.position.set(0, 2.9, -15.5); pl2.userData.base = 7; pl2.intensity = 7; g.add(pl2); api.interiorLights.push(pl2);

  wallColliders(h, api, dH, 0);
  // 문 앞 열린 문짝 충돌
  coll(-dH + 0.25, 0.35, 0.3); coll(dH - 0.25, 0.35, 0.3);
  mergeStatic(g);
  return g;
}

/* ═══════════════════════════════════════════════════════════════
   4관 · 구름 갤러리관 (모던 화이트 · 파스텔 아치 아트 갤러리)
   ═══════════════════════════════════════════════════════════════ */
function buildHall4(h, api) {
  const g = new THREE.Group(); g.position.set(h.cx, 0, h.zS); api.scene.add(g);
  const { box, cyl, sph, sign, coll, glow, seat, aniso } = hallTools(h, g, api);
  const W = h.halfW * 2, D = h.zS - h.zN, H = h.H; // 16, 19, 6.6

  const white = new THREE.MeshStandardMaterial({ color: 0xd2cfc9, roughness: 0.62, emissive: 0xc7c3bc, emissiveIntensity: 0.06 });
  const whiteMatte = new THREE.MeshStandardMaterial({ color: 0xbcb8b2, roughness: 0.85, emissive: 0xb0aca5, emissiveIntensity: 0.05 });
  const whiteSoft = new THREE.MeshStandardMaterial({ color: 0xc6c2bc, roughness: 0.9, emissive: 0xbbb6af, emissiveIntensity: 0.06 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xdcb96c, roughness: 0.32, metalness: 0.5, emissive: 0x7a5618, emissiveIntensity: 0.24 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe0f2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const cove = new THREE.MeshBasicMaterial({ color: 0xffe9c8 });
  const pastel = {
    blush: new THREE.MeshStandardMaterial({ color: 0xdd9fb3, roughness: 0.85, emissive: 0xdba0b4, emissiveIntensity: 0.18, side: THREE.DoubleSide }),
    lavender: new THREE.MeshStandardMaterial({ color: 0xbaa9e6, roughness: 0.85, emissive: 0xb09fdf, emissiveIntensity: 0.18, side: THREE.DoubleSide }),
    mint: new THREE.MeshStandardMaterial({ color: 0xa2d2bb, roughness: 0.85, emissive: 0x98c6b1, emissiveIntensity: 0.18, side: THREE.DoubleSide }),
    sky: new THREE.MeshStandardMaterial({ color: 0xa6c6e8, roughness: 0.85, emissive: 0x9cbde0, emissiveIntensity: 0.18, side: THREE.DoubleSide })
  };
  const floorTex = terrazzoTex({ base: '#a29c95', speckles: ['#8d7db0', '#b8849a', '#7fa694', '#84a2c4', '#b09d78'], vein: 'rgba(62,56,72,0.42)', repeat: [4, 4.8] });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, D + 0.1), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.34, metalness: 0.04, emissive: 0x5b564f, emissiveIntensity: 0.04, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.045, -D / 2); g.add(floor);
  // 바닥 중앙 파스텔 원형 인레이 — 바닥면과 넉넉하게 띄워(y 0.062) Z-fighting 없이 선명하게
  for (const [r, col] of [[3.3, 0xc9c0e4], [2.6, 0xe6e0d2], [2.0, 0xe0bccb]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.16, r, 64), new THREE.MeshBasicMaterial({ color: col, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.062, -12.2); g.add(ring);
  }

  // ── 추모칸 (두꺼운 화이트 아트 프레임 + 파스텔 백판) ──
  const pitch = 2.1, colZs = Array.from({ length: 7 }, (_, i) => -(2.7 + i * pitch));
  const rowY = [0.36, 1.62, 2.88, 4.14];
  const nicheW = 1.52, nicheH = 1.12;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe4e1db, roughness: 0.42, emissive: 0xdad6cf, emissiveIntensity: 0.1 });
  buildNichesForHall(h, g, api, {
    rowY, colZs, pitch, nicheW, nicheH, linked: LINKED_PATTERN, shelfDepth: 0.46,
    nicheShape: 'rect', frameThick: 0.1,
    wallMat: whiteSoft, shelfMat: white, dividerMat: white,
    frameGeo: rectFrameGeo(nicheW, nicheH, 0.1, 0.15), frameMat, frameInset: 0.2, frameDepth: 0.15,
    backGeo: rectPanelGeo(nicheW, nicheH, 0.1), backMats: [pastel.blush, pastel.lavender, pastel.mint, pastel.sky], backInset: 0.11, linkedBackMat: pastel.lavender,
    glassMat: glass, glassInset: 0.45, coveMat: cove,
    cardW: 0.642, cardH: 0.78, cardY: 0.56, cardInset: 0.25,
    urnInset: 0.385, urnZOff: 0.32,
    urnMat: new THREE.MeshStandardMaterial({ color: 0xf6f2ec, roughness: 0.35, emissive: 0xe6e0d8, emissiveIntensity: 0.2 }),
    urnLidMat: new THREE.MeshStandardMaterial({ color: 0xd9c9ee, roughness: 0.35, emissive: 0xb9a4dc, emissiveIntensity: 0.22 }),
    linkedScale: 1.36,
    linkedMats: { ledge: white, frame: gold, urn: new THREE.MeshStandardMaterial({ color: 0xf3ece2, roughness: 0.4, emissive: 0xd9cfc2, emissiveIntensity: 0.2 }), urnLid: gold }
  });

  // ── 외벽 · 높은 천장 · 아치 리브 · 천창 ──
  const topY = rowY[rowY.length - 1] + nicheH + 0.1; // 5.36
  for (const sx of [-1, 1]) {
    box(g, 0.1, topY, D + 0.2, whiteSoft, sx * (h.halfW + 0.11), topY / 2, -D / 2);
    for (let z = 0; z >= -D; z -= 2.0) box(g, 0.24, H, 0.16, white, sx * (h.halfW + 0.06), H / 2, z);
  }
  box(g, W, topY + 0.1, 0.14, whiteSoft, 0, (topY + 0.1) / 2, -D - 0.08);
  // 파스텔 액센트 벽 띠 (뒷벽 상단)
  box(g, W - 0.4, 0.5, 0.08, pastel.lavender, 0, H - 1.0, -D + 0.02);
  // 천장 + 중앙 천창 + 코브 조명
  box(g, W + 0.4, 0.2, D + 0.4, white, 0, H + 0.1, -D / 2);
  {
    const skyTex = starryTex({ top: '#9cc6f2', mid: '#d7e9fb', bot: '#fdf3ea', moon: false, stars: 0, seed: 3 });
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, D - 4.0), new THREE.MeshStandardMaterial({ map: skyTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.6, side: THREE.DoubleSide }));
    slot.rotation.x = Math.PI / 2; slot.position.set(0, H - 0.01, -D / 2); g.add(slot);
    for (const sx of [-1, 1]) { box(g, 0.16, 0.2, D - 3.8, white, sx * 1.4, H - 0.06, -D / 2); box(g, 0.07, 0.06, D - 4.2, cove, sx * 0.95, H - 0.12, -D / 2); }
    for (let k = 0; k < 5; k++) box(g, 2.8, 0.1, 0.12, white, 0, H - 0.1, -3.5 - k * 3.1);
  }
  for (const sx of [-1, 1]) box(g, 0.07, 0.06, D - 0.8, cove, sx * (h.halfW - 0.75), topY + 0.16, -D / 2);
  // 아치 리브 3개 (화이트 곡선 아치)
  {
    const pts = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18; const x = -(h.halfW - 0.45) + t * (h.halfW - 0.45) * 2; const y = 3.4 + 3.05 * (1 - Math.pow(x / (h.halfW - 0.45), 2)); pts.push(new THREE.Vector3(x, y, 0)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 34, 0.2, 8, false);
    for (const z of [-4.9, -9.7, -14.5]) { const rib = new THREE.Mesh(tubeGeo, white); rib.position.z = z; g.add(rib); const ribG = new THREE.Mesh(tubeGeo, gold); ribG.scale.set(0.985, 0.985, 0.5); ribG.position.z = z + 0.02; g.add(ribG); }
  }
  // 앞면: 높은 화이트 외벽 + 아치 출입문(doorHalf 1.5)
  const dH = 1.5;
  for (const sx of [-1, 1]) {
    const w0 = h.halfW - dH, cx0 = sx * (dH + w0 / 2);
    box(g, w0, H + 0.3, 0.26, white, cx0, (H + 0.3) / 2, 0.02);
    // 파스텔 세로 액센트
    box(g, w0 * 0.55, H + 0.1, 0.06, sx === -1 ? pastel.blush : pastel.lavender, cx0, (H + 0.1) / 2, 0.16);
    box(g, 0.24, H + 0.32, 0.34, white, sx * dH, (H + 0.32) / 2, 0.04);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 3.0), glass); gl.position.set(sx * (dH + 0.85), 1.65, -0.13); g.add(gl);
  }
  box(g, 2 * dH + 0.5, H - 2.9 + 0.3, 0.26, white, 0, 2.9 + (H - 2.9 + 0.3) / 2 - 0.05, 0.02);
  {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(dH + 0.12, 0.16, 10, 30, Math.PI), white); arch.position.set(0, 2.95, 0.06); g.add(arch);
    const archGold = new THREE.Mesh(new THREE.TorusGeometry(dH - 0.04, 0.045, 8, 30, Math.PI), gold); archGold.position.set(0, 2.95, 0.18); g.add(archGold);
    // 반원 창 (유리)
    const half = new THREE.Mesh(new THREE.CircleGeometry(dH - 0.05, 28, 0, Math.PI), glass); half.position.set(0, 2.95, -0.05); g.add(half);
  }
  // 외관 간판 + 옥상 파라펫
  box(g, W + 1.0, 0.5, 0.6, white, 0, H + 0.35, 0.1);
  sign((cv) => drawHallSign(cv, { title: '별빛 추모관 4관', sub: 'CLOUD GALLERY HALL', bg1: '#fdfbff', bg2: '#ece6fa', border: '#b6a8e8', ink: '#4a4560', ink2: '#7d74a0', icon: 'cloud' }),
    3.5, 1.11, 0, H - 0.05, 0.32, 0, 0.36);
  box(g, 3.8, 1.32, 0.12, white, 0, H - 0.05, 0.2);
  // 입구 글로우 라이트
  for (const sx of [-1, 1]) {
    const lm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xfff6e6, emissive: 0xffd28a, emissiveIntensity: 0.85, roughness: 0.4 }), 1.15);
    sph(g, 0.11, lm, sx * 1.95, 3.25, 0.3, 10, 8); glow(sx * 1.95, 3.25, 0.36, 0xffdfae, 1.6, 0.7);
  }

  // ── 갤러리 소품: 구름 설치 · 펜던트 · 소파 라운지 · 작품 ──
  // 천장에 떠 있는 구름 설치물 + 별 모빌
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xdedcd8, roughness: 1, emissive: 0xbfc6ea, emissiveIntensity: 0.12 });
  const addCloud = (lx, ly, lz, sc) => {
    const cg = new THREE.Group(); cg.position.set(lx, ly, lz); g.add(cg);
    [[0, 0, 0, 0.75], [0.7, 0.1, 0.08, 0.58], [-0.72, 0.06, -0.05, 0.55], [1.25, -0.06, 0, 0.42], [-1.25, -0.04, 0.03, 0.4], [0.25, 0.4, -0.06, 0.48], [-0.3, 0.34, 0.08, 0.44]].forEach(([x, y, z, r]) => sph(cg, r, cloudMat, x, y, z, 12, 9).scale.set(1, 0.85, 0.8));
    cg.scale.setScalar(sc); return cg;
  };
  addCloud(0, 5.95, -7.2, 1.05); addCloud(-0.4, 6.1, -13.6, 1.25); addCloud(0.3, 5.9, -17.2, 0.85);
  for (const [lx, ly, lz] of [[0, 5.95, -7.2], [-0.4, 6.1, -13.6], [0.3, 5.9, -17.2]]) {
    const st = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc955, emissiveIntensity: 0.95, roughness: 0.35 }), 1.2);
    for (let k = 0; k < 4; k++) { const a = k * 1.6 + 0.5; const ob = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), st); ob.position.set(lx + Math.cos(a) * 1.5, ly - 0.55 - (k % 2) * 0.3, lz + Math.sin(a) * 1.5); g.add(ob); glow(ob.position.x, ob.position.y, ob.position.z, 0xffd88a, 0.95, 0.32); }
    cyl(g, 0.014, 0.014, H - ly, gold, lx, ly + (H - ly) / 2, lz, 4);
  }
  // 펜던트 글로브 6개
  for (const [lx, lz] of [[-3.6, -3.4], [3.6, -3.4], [-3.6, -8.6], [3.6, -8.6], [-3.6, -16.0], [3.6, -16.0]]) {
    cyl(g, 0.012, 0.012, 1.9, gold, lx, H - 0.95, lz, 4);
    const lm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xfff6e2, emissive: 0xffd28a, emissiveIntensity: 0.9, roughness: 0.4 }), 1.15);
    sph(g, 0.17, lm, lx, 4.6, lz, 12, 10);
    glow(lx, 4.6, lz, 0xffe2b0, 1.25, 0.22);
  }
  // 소파 라운지 (중앙 뒤편)
  {
    const lz = -13.6, rug = new THREE.Mesh(new THREE.CircleGeometry(2.9, 48), new THREE.MeshStandardMaterial({ color: 0xf3ecf5, roughness: 0.96, emissive: 0xd9cfe4, emissiveIntensity: 0.14, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.068, lz); g.add(rug);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.72, 48), new THREE.MeshBasicMaterial({ color: 0xd9c9ee, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.078, lz); g.add(ring);
    // 원형 커피 테이블 (테라조 + 골드)
    cyl(g, 0.62, 0.62, 0.07, white, 0, 0.44, lz, 28); cyl(g, 0.58, 0.58, 0.05, gold, 0, 0.4, lz, 28);
    cyl(g, 0.08, 0.12, 0.38, gold, 0, 0.2, lz, 12); cyl(g, 0.34, 0.38, 0.05, white, 0, 0.025, lz, 20);
    cyl(g, 0.1, 0.12, 0.2, new THREE.MeshStandardMaterial({ color: 0xe6dcf6, roughness: 0.3 }), 0.18, 0.57, lz - 0.1, 12);
    for (let k = 0; k < 3; k++) sph(g, 0.07, pastel.blush, 0.18 + Math.cos(k * 2.1) * 0.06, 0.74, lz - 0.1 + Math.sin(k * 2.1) * 0.06, 8, 6);
    coll(0, lz, 0.75);
    // 소파 2개 (마주 보게 — 로컬 +x가 소파 정면이므로 좌우 소파가 광장 가운데를 향하도록 배치)
    const addSofa = (lx, ry, col, id) => {
      const sg = new THREE.Group(); sg.position.set(lx, 0, lz); sg.rotation.y = ry; g.add(sg);
      const sm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, emissive: col, emissiveIntensity: 0.1 });
      box(sg, 0.9, 0.42, 2.1, sm, 0, 0.3, 0); box(sg, 0.28, 0.55, 2.1, sm, -0.34, 0.66, 0).rotation.z = 0.1;
      box(sg, 0.86, 0.5, 0.24, sm, 0, 0.5, 1.0); box(sg, 0.86, 0.5, 0.24, sm, 0, 0.5, -1.0);
      for (const dz of [-0.6, 0, 0.6]) box(sg, 0.58, 0.12, 0.58, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, emissive: 0xfff4ec, emissiveIntensity: 0.16 }), 0.06, 0.56, dz);
      for (const sx of [-0.34, 0.34]) for (const dz of [-0.9, 0.9]) cyl(sg, 0.03, 0.04, 0.14, gold, sx, 0.07, dz, 8);
      coll(lx, lz, 0.78); coll(lx, lz - 0.62, 0.7); coll(lx, lz + 0.62, 0.7); // 길이 2.1m 소파를 따라 충돌체 배치
      const sitYaw = ry + Math.PI / 2; // 소파 로컬 +x(정면) → 아바타 정면(+z)이 되도록
      seat(id, '갤러리 라운지 소파', lx, lz, sitYaw, lx - Math.sign(lx) * 1.25, lz, 0.62, 'chair', 0.08);
    };
    addSofa(-2.35, 0, 0xf8efe9, 'h4-sofa-l');
    addSofa(2.35, Math.PI, 0xf3e6f1, 'h4-sofa-r');
  }
  // 조각상 좌대 3개
  const addPlinth = (lx, lz, kind) => {
    box(g, 0.62, 0.95, 0.62, white, lx, 0.475, lz); box(g, 0.7, 0.06, 0.7, white, lx, 0.95, lz);
    if (kind === 0) { const sp = new THREE.Mesh(new THREE.TorusKnotGeometry(0.2, 0.07, 48, 8), gold); sp.position.set(lx, 1.3, lz); g.add(sp); }
    else if (kind === 1) { sph(g, 0.25, new THREE.MeshStandardMaterial({ color: 0xf4d6e2, roughness: 0.35, emissive: 0xf0b8cc, emissiveIntensity: 0.25 }), lx, 1.3, lz, 20, 16); }
    else { const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), new THREE.MeshStandardMaterial({ color: 0xffe9a8, roughness: 0.3, metalness: 0.3, emissive: 0xffc955, emissiveIntensity: 0.4 })); st.position.set(lx, 1.32, lz); g.add(st); }
    coll(lx, lz, 0.55);
  };
  addPlinth(-3.9, -4.6, 0); addPlinth(3.9, -4.6, 1); addPlinth(-3.9, -17.2, 2); addPlinth(3.9, -17.2, 0);
  // 뒷벽 대형 작품 3점 (액자)
  for (let k = 0; k < 3; k++) {
    const artCv = makeCanvas(8, 8); drawGalleryArt(artCv, k);
    const artTex = canvasTex(artCv, 8);
    const lx = (k - 1) * 2.6;
    box(g, 1.7, 2.0, 0.08, white, lx, 3.55, -D + 0.12);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.8), new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.8, emissive: 0xffffff, emissiveMap: artTex, emissiveIntensity: 0.3 }));
    art.position.set(lx, 3.55, -D + 0.17); g.add(art);
    box(g, 1.78, 2.08, 0.05, gold, lx, 3.55, -D + 0.09);
  }
  // 벽 워셔 조명 (뒷벽 위)
  for (const lx of [-2.6, 0, 2.6]) { glow(lx, 5.0, -D + 0.5, 0xfff0d8, 3.2, 0.24); box(g, 0.5, 0.06, 0.08, cove, lx, H - 1.35, -D + 0.16); }
  const pl = new THREE.PointLight(0xfff4e6, 10, 28, 1.5); pl.position.set(0, 5.2, -5.5); pl.userData.base = 13; pl.intensity = 13; g.add(pl); api.interiorLights.push(pl);
  const pl2 = new THREE.PointLight(0xf4eeff, 8, 24, 1.5); pl2.position.set(0, 4.6, -14.5); pl2.userData.base = 10; pl2.intensity = 10; g.add(pl2); api.interiorLights.push(pl2);

  wallColliders(h, api, dH, 0);
  mergeStatic(g);
  return g;
}

/* ═══════════════════════════════════════════════════════════════
   5관 · 별빛 도서관관 — 1~5관 중 가장 크고 웅장한 시그니처
   (대성당급 그랜드 라이브러리: 높은 2층 서가 · 별빛 아치 천창 ·
    거대한 장미 스테인드글라스 · 그랜드 샹들리에 · 대리석·우드 플로어)
   ═══════════════════════════════════════════════════════════════ */
function buildHall5(h, api) {
  const g = new THREE.Group(); g.position.set(h.cx, 0, h.zS); api.scene.add(g);
  const { box, cyl, sph, sign, coll, glow, seat, aniso } = hallTools(h, g, api);
  const W = h.halfW * 2, D = h.zS - h.zN, H = h.H; // 19, 24, 8.4
  const RIDGE = 11.6;

  const walnut = new THREE.MeshStandardMaterial({ color: 0x3f2a1c, roughness: 0.62, emissive: 0x1e120a, emissiveIntensity: 0.2 });
  const walnutM = new THREE.MeshStandardMaterial({ color: 0x5b3d28, roughness: 0.68, emissive: 0x2c1c0f, emissiveIntensity: 0.16 });
  const oakL = new THREE.MeshStandardMaterial({ color: 0xb68f60, roughness: 0.66, emissive: 0x6a4a28, emissiveIntensity: 0.14 });
  const stoneM = new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.9, emissive: 0x9a9488, emissiveIntensity: 0.1 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2cf80, roughness: 0.3, metalness: 0.55, emissive: 0x8f6520, emissiveIntensity: 0.34 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xf0f6ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const cove = new THREE.MeshBasicMaterial({ color: 0xffe4b4 });
  const ledgerGlow = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.35, metalness: 0.6, emissive: 0x5a3f14, emissiveIntensity: 0.25 });

  // ── 바닥: 넓은 다크 우드 + 중앙 대리석 별 메달리온 ──
  const floorTex = plankFloorTex({ base: '#7a5535', alt: '#6d4a2d', seam: 'rgba(28,16,8,0.55)', repeat: [4.6, 5.8], grain: 'rgba(40,24,12,0.22)' });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.1, D + 0.1), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.36, metalness: 0.05, emissive: 0x4a2e18, emissiveIntensity: 0.18, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.045, -D / 2); g.add(floor);
  {
    const mT = terrazzoTex({ base: '#f1e8d8', speckles: ['#d9c9a8', '#c9b6d8', '#b9cfe0', '#e8c8c0', '#efe0c0'], vein: 'rgba(170,150,120,0.35)', repeat: [2.4, 2.4] });
    // 층별 높이를 넉넉히 분리: 바닥(0.045) < 메달리온(0.056) < 금테(0.064) < 별(0.070) < 라운지 러그(0.082) < 러그 금링(0.090)
    const med = new THREE.Mesh(new THREE.CircleGeometry(4.4, 64), new THREE.MeshStandardMaterial({ map: mT, roughness: 0.18, metalness: 0.08, emissive: 0xcbb894, emissiveIntensity: 0.16, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    med.rotation.x = -Math.PI / 2; med.position.set(0, 0.056, -12.6); g.add(med);
    for (const [r0, r1, col] of [[4.4, 4.56, 0xc9a45c], [3.2, 3.28, 0xc9a45c], [1.9, 1.98, 0xc9a45c]]) {
      const rim = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64), new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.6, emissive: 0x7a5a20, emissiveIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); rim.rotation.x = -Math.PI / 2; rim.position.set(0, 0.064, -12.6); g.add(rim);
    }
    // 별 무늬 (금색)
    const starShape = new THREE.Shape();
    for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 0.78 : 1.86; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i === 0) starShape.moveTo(px, py); else starShape.lineTo(px, py); }
    starShape.closePath();
    const st = new THREE.Mesh(new THREE.ShapeGeometry(starShape), new THREE.MeshStandardMaterial({ color: 0xe8c274, roughness: 0.3, metalness: 0.55, emissive: 0x8a6520, emissiveIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    st.rotation.x = -Math.PI / 2; st.position.set(0, 0.070, -12.6); g.add(st);
  }

  // ── 웅장한 5단 서가 추모칸 벽 (8열 × 5행 × 좌우 = 80칸) ──
  const pitch = 2.5, colZs = Array.from({ length: 8 }, (_, i) => -(3.0 + i * pitch)); // -3.0 .. -20.5
  const rowY = [0.34, 1.86, 3.38, 4.90, 6.42];
  const nicheW = 1.92, nicheH = 1.32;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a3120, roughness: 0.55, emissive: 0x241408, emissiveIntensity: 0.22 });
  const backA = new THREE.MeshStandardMaterial({ color: 0xf5e6c8, roughness: 0.88, emissive: 0xf0d4a0, emissiveIntensity: 0.44, side: THREE.DoubleSide });
  const backB = new THREE.MeshStandardMaterial({ color: 0x2a3566, roughness: 0.85, emissive: 0x3e4f9e, emissiveIntensity: 0.34, side: THREE.DoubleSide });
  buildNichesForHall(h, g, api, {
    rowY, colZs, pitch, nicheW, nicheH, linked: LINKED_PATTERN, shelfDepth: 0.56,
    nicheShape: 'arch', frameThick: 0.11,
    wallMat: new THREE.MeshStandardMaterial({ color: 0x4d3423, roughness: 0.8, emissive: 0x2a1a0e, emissiveIntensity: 0.18 }),
    shelfMat: walnutM, dividerMat: walnut,
    frameGeo: archFrameGeo(nicheW, nicheH, 0.11, 0.2), frameMat, frameInset: 0.24, frameDepth: 0.2,
    backGeo: archPanelGeo(nicheW, nicheH, 0.11), backMats: [backA, backB], backInset: 0.12, linkedBackMat: backA,
    glassMat: glass, glassInset: 0.56, coveMat: ledgerGlow,
    cardW: 0.70, cardH: 0.85, cardY: 0.617, cardInset: 0.28,
    urnInset: 0.48, urnZOff: 0.46,
    urnMat: new THREE.MeshStandardMaterial({ color: 0x8a6540, roughness: 0.5, emissive: 0x4a311a, emissiveIntensity: 0.14 }),
    urnLidMat: new THREE.MeshStandardMaterial({ color: 0xd9b36a, roughness: 0.35, metalness: 0.4, emissive: 0x6a4a18, emissiveIntensity: 0.24 }),
    linkedScale: 1.5,
    linkedMats: { ledge: oakL, frame: gold, urn: new THREE.MeshStandardMaterial({ color: 0x7a5836, roughness: 0.5, emissive: 0x422a14, emissiveIntensity: 0.16 }), urnLid: gold }
  });
  // 서가 아래 은은한 LED 선반 조명 띠 (각 행 앞쪽)
  for (const side of [-1, 1]) for (const y of rowY) box(g, 0.05, 0.045, 19.8, ledgerGlow, side * (h.halfW - 0.6), y - 0.1, -11.75);

  // ── 서가 사이 책등 (인스턴스 1 드로우 콜) ──
  {
    const bookCols = [0x7a4a3a, 0x3f5a6a, 0x4a6a4a, 0x6a5a3a, 0x8a5a5a, 0x3a4a7a, 0xc9a45c, 0x6a4a7a, 0x2f5a5a, 0xd9c9a8];
    const list = [];
    const rnd = rngFrom(77);
    for (const side of [-1, 1]) {
      for (let ci = 0; ci <= 7; ci++) {
        const zGap = colZs[0] + pitch / 2 - ci * pitch; // 칸막이 사이 중심
        for (let r = 0; r < 4; r++) {
          const y0 = rowY[r] - 0.02;
          for (let b = 0; b < 4; b++) {
            const bw = 0.055 + rnd() * 0.045, bh = 0.62 + rnd() * 0.3;
            list.push({ side, x: side * (h.halfW - 0.36 - rnd() * 0.05), y: y0 + bh / 2, z: zGap - 0.25 + b * 0.17 + (rnd() - 0.5) * 0.03, bw, bh, col: bookCols[Math.floor(rnd() * bookCols.length)] });
          }
        }
      }
    }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, emissive: 0x2a2018, emissiveIntensity: 0.1 }), list.length);
    const dm = new THREE.Object3D(), col = new THREE.Color();
    list.forEach((b, i) => {
      dm.position.set(b.x, b.y, b.z); dm.rotation.set(0, 0, 0); dm.scale.set(1, b.bh, b.bw); dm.updateMatrix();
      inst.setMatrixAt(i, dm.matrix); inst.setColorAt(i, col.setHex(b.col));
    });
    inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true; inst.frustumCulled = false; g.add(inst);
  }

  // ── 2층 갤러리 발코니 (난간 · 상부 서가를 감싸는 복층 느낌) ──
  for (const side of [-1, 1]) {
    const bx = side * (h.halfW - 0.85);
    box(g, 1.2, 0.16, 21.6, walnutM, bx, 3.26, -12.0);
    box(g, 0.05, 0.05, 21.2, ledgerGlow, side * (h.halfW - 1.44), 3.16, -12.0);
    // 난간 상판 · 중간 레일 · 난간 기둥
    box(g, 0.09, 0.09, 21.6, walnut, side * (h.halfW - 1.4), 4.32, -12.0);
    box(g, 0.05, 0.05, 21.6, brass, side * (h.halfW - 1.4), 3.86, -12.0);
    for (let z = -1.4; z >= -22.6; z -= 1.25) box(g, 0.07, 1.02, 0.07, walnut, side * (h.halfW - 1.4), 3.85, z);
    // 난간 위 작은 별빛 랜턴
    for (let z = -2.6; z >= -21.6; z -= 3.8) {
      const lm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9b8, emissive: 0xffc35a, emissiveIntensity: 0.95, roughness: 0.4 }), 1.15);
      sph(g, 0.13, lm, side * (h.halfW - 1.46), 4.56, z, 10, 8);
      cyl(g, 0.05, 0.07, 0.12, brass, side * (h.halfW - 1.46), 4.4, z, 8);
      glow(side * (h.halfW - 1.46), 4.56, z, 0xffd58a, 1.9, 0.6);
    }
  }

  // ── 벽 · 대성당 천장(별빛 아치 천창) · 장미 스테인드글라스 ──
  const topY = rowY[rowY.length - 1] + nicheH + 0.1; // 7.84
  for (const sx of [-1, 1]) {
    box(g, 0.14, H, D + 0.2, walnutM, sx * (h.halfW + 0.13), H / 2, -D / 2);
    for (let z = 0; z >= -D; z -= 3.0) box(g, 0.4, H, 0.34, walnut, sx * (h.halfW + 0.16), H / 2, z);
  }
  box(g, W, topY + 0.1, 0.16, walnutM, 0, (topY + 0.1) / 2, -D - 0.08);
  // 별빛 천창 (박공 유리 + 별)
  {
    const skyTex = starryTex({ top: '#070c2c', mid: '#141d52', bot: '#2b3a86', moon: true, stars: 340, seed: 23 });
    const half = h.halfW + 0.3, ang = Math.atan2(RIDGE - H, half), len = Math.hypot(half, RIDGE - H);
    const skyMat = new THREE.MeshStandardMaterial({ map: skyTex, roughness: 0.3, metalness: 0.05, emissive: 0xffffff, emissiveMap: skyTex, emissiveIntensity: 0.85, side: THREE.DoubleSide });
    for (const sx of [-1, 1]) { const slab = box(g, len, 0.1, D + 0.8, skyMat, sx * half / 2, (H + RIDGE) / 2, -D / 2); slab.rotation.z = -sx * ang; }
    // 용마루 · 서까래 · 아치 트러스 (대성당 느낌)
    box(g, 0.5, 0.42, D + 0.9, walnut, 0, RIDGE + 0.1, -D / 2);
    for (const sx of [-1, 1]) for (let k = 0; k < 8; k++) {
      const f = (k + 0.5) / 8, x = sx * half * f, y = H + (RIDGE - H) * (1 - f) - 0.22;
      box(g, 0.12, 0.16, D + 0.4, walnutM, x, y, -D / 2);
    }
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20, x = -half + t * half * 2; pts.push(new THREE.Vector3(x, H + (RIDGE - H) * (1 - Math.pow(x / half, 2)) - 0.32, 0)); }
    const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.17, 8, false);
    for (let k = 0; k < 6; k++) { const tr = new THREE.Mesh(tubeGeo, walnut); tr.position.z = -1.6 - k * 4.2; g.add(tr); }
  }
  // 뒷벽: 별빛 장미 스테인드글라스 (지름 4.2m) + 주변 아치 창
  {
    const rwTex = roseWindowTex();
    const rwMat = new THREE.MeshStandardMaterial({ map: rwTex, roughness: 0.35, metalness: 0.1, emissive: 0xffffff, emissiveMap: rwTex, emissiveIntensity: 1.05, side: THREE.DoubleSide });
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.15, 48), rwMat); rose.position.set(0, 5.55, -D + 0.06); g.add(rose);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.16, 12, 48), walnut); ring.position.set(0, 5.55, -D + 0.1); g.add(ring);
    const ringG = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.05, 8, 48), gold); ringG.position.set(0, 5.55, -D + 0.12); g.add(ringG);
    glow(0, 5.55, -D + 0.9, 0xa9b8ff, 8.2, 0.42);
    // 좌우 높은 아치 창 (별빛)
    const winTex = starryTex({ seed: 41, stars: 120, moon: false });
    for (const sx of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(-0.72, 0); sh.lineTo(0.72, 0); sh.lineTo(0.72, 2.2); sh.absarc(0, 2.2, 0.72, 0, Math.PI, false); sh.lineTo(-0.72, 0);
      const wm = new THREE.Mesh(new THREE.ShapeGeometry(sh, 14), new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.8, side: THREE.DoubleSide }));
      wm.position.set(sx * 5.2, 4.6, -D + 0.07); g.add(wm);
      box(g, 0.08, 3.6, 0.1, walnut, sx * 5.2, 6.4, -D + 0.1); box(g, 1.6, 0.1, 0.14, walnut, sx * 5.2, 4.56, -D + 0.1);
      glow(sx * 5.2, 6.3, -D + 0.6, 0x9fb0ff, 3.4, 0.32);
    }
  }

  // ── 앞면: 웅장한 대문 · 양쪽 종탑 · 거대한 간판 · 장미창 ──
  const dH = 1.7;
  for (const sx of [-1, 1]) {
    const w0 = h.halfW - dH, cx0 = sx * (dH + w0 / 2);
    box(g, w0, H + 0.6, 0.32, walnutM, cx0, (H + 0.6) / 2, 0.04);
    // 외벽 파사드 장식 (세로 기둥 · 아치 창)
    for (const f of [0.28, 0.72]) {
      box(g, 0.42, H + 0.5, 0.44, stoneM, sx * (dH + w0 * f), (H + 0.5) / 2, 0.08);
      const winTex = starryTex({ seed: 50 + Math.round(f * 10), stars: 60, moon: false });
      const wSh = new THREE.Shape(); wSh.moveTo(-0.55, 0); wSh.lineTo(0.55, 0); wSh.lineTo(0.55, 2.4); wSh.absarc(0, 2.4, 0.55, 0, Math.PI, false); wSh.lineTo(-0.55, 0);
      const wm = new THREE.Mesh(new THREE.ShapeGeometry(wSh, 12), new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.85 }));
      wm.position.set(sx * (dH + w0 * f), 2.9, 0.23); g.add(wm);
    }
    box(g, 0.36, H + 0.7, 0.5, walnut, sx * dH, (H + 0.7) / 2, 0.05);
    // 양쪽 종탑 (첨탑)
    const twX = sx * (h.halfW + 1.35), twH = 13.2;
    box(g, 2.3, twH, 2.3, stoneM, twX, twH / 2, -0.55);
    box(g, 2.5, 0.4, 2.5, walnutM, twX, twH, -0.55);
    box(g, 2.2, 0.3, 2.2, walnutM, twX, twH * 0.55, -0.55);
    for (const f of [0.45, 0.72]) {
      const winTex = starryTex({ seed: 61 + f * 10 + sx, stars: 50, moon: false });
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.3), new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.8 }));
      wm.position.set(twX, twH * f, 0.61); g.add(wm);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.6, 4), new THREE.MeshStandardMaterial({ color: 0x2c3350, roughness: 0.55, metalness: 0.2, emissive: 0x1a2040, emissiveIntensity: 0.2 })); spire.position.set(twX, twH + 2.0, -0.55); spire.rotation.y = Math.PI / 4; g.add(spire);
    const st = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc955, emissiveIntensity: 1.05, roughness: 0.3 }), 1.25);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), st); orb.position.set(twX, twH + 4.0, -0.55); g.add(orb);
    glow(twX, twH + 4.0, -0.3, 0xffd88a, 4.2, 0.7);
    // 종탑 입구 조명
    const lm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc35a, emissiveIntensity: 0.9, roughness: 0.4 }), 1.15);
    sph(g, 0.16, lm, sx * 2.35, 3.3, 0.32, 10, 8); glow(sx * 2.35, 3.3, 0.4, 0xffd58a, 2.2, 0.6);
  }
  // 대문 위 상부 · 박공 · 외관 장미창 · 거대한 간판
  box(g, 2 * dH + 0.6, H - 3.9 + 0.4, 0.34, walnutM, 0, 3.9 + (H - 3.9 + 0.4) / 2 - 0.02, 0.04);
  {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(dH + 0.16, 0.22, 10, 34, Math.PI), walnut); arch.position.set(0, 3.95, 0.12); g.add(arch);
    const archG = new THREE.Mesh(new THREE.TorusGeometry(dH - 0.08, 0.06, 8, 34, Math.PI), gold); archG.position.set(0, 3.95, 0.3); g.add(archG);
    // 반원 채광창
    const fanTex = starryTex({ seed: 71, stars: 120, moon: false });
    const fan = new THREE.Mesh(new THREE.CircleGeometry(dH - 0.02, 30, 0, Math.PI), new THREE.MeshStandardMaterial({ map: fanTex, roughness: 0.4, emissive: 0xffffff, emissiveMap: fanTex, emissiveIntensity: 0.8, side: THREE.DoubleSide })); fan.position.set(0, 3.95, 0.2); g.add(fan);
    for (let k = 1; k < 5; k++) box(g, 0.08, dH - 0.1, 0.12, walnut, -dH + 0.1 + k * (2 * dH - 0.2) / 5, 4.55, 0.24);
  }
  // 박공 지붕 외관 (앞면 삼각형 + 별빛 장미창 + 간판)
  {
    const gable = new THREE.Shape(); gable.moveTo(-h.halfW - 0.3, H + 0.3); gable.lineTo(h.halfW + 0.3, H + 0.3); gable.lineTo(0, RIDGE + 0.2); gable.closePath();
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), walnutM); gm.position.z = 0.2; g.add(gm);
    const rwTex = roseWindowTex();
    const rw = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40), new THREE.MeshStandardMaterial({ map: rwTex, roughness: 0.35, emissive: 0xffffff, emissiveMap: rwTex, emissiveIntensity: 1.0, side: THREE.DoubleSide })); rw.position.set(0, 9.15, 0.3); g.add(rw);
    const rr = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.12, 10, 40), gold); rr.position.set(0, 9.15, 0.32); g.add(rr);
  }
  sign((cv) => drawHallSign(cv, { title: '별빛 추모관 5관', sub: 'STARLIGHT GRAND LIBRARY HALL', bg1: '#2b3662', bg2: '#18203e', border: '#d9b36a', ink: '#ffe9b8', ink2: '#c9b27a', icon: 'book' }),
    4.4, 1.39, 0, 8.35, 0.42, 0, 0.5);
  box(g, 4.8, 1.66, 0.16, walnut, 0, 8.35, 0.28);

  // ── 그랜드 샹들리에 (중앙) ──
  {
    const cz = -12.6, topY2 = RIDGE - 0.3;
    cyl(g, 0.07, 0.07, topY2 - 7.4, brass, 0, (topY2 + 7.4) / 2, cz, 8);
    const tiers = [[2.35, 6.9, 14], [1.65, 6.15, 10], [0.95, 5.5, 8]];
    tiers.forEach(([r, y, n]) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.075, 8, 44), gold); ring.rotation.x = Math.PI / 2; ring.position.set(0, y, cz); g.add(ring);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + (n % 2) * 0.3;
        const bx = Math.cos(a) * r, bz = cz + Math.sin(a) * r;
        const bm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xfff2cc, emissive: 0xffcf70, emissiveIntensity: 1.0, roughness: 0.35 }), 1.15);
        sph(g, 0.14, bm, bx, y + 0.16, bz, 10, 8);
        if (k % 2 === 0) glow(bx, y + 0.16, bz, 0xffd58a, 1.5, 0.55);
      }
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; cyl(g, 0.02, 0.02, 0.55, brass, Math.cos(a) * r * 0.7, y - 0.24, cz + Math.sin(a) * r * 0.7, 4); }
    });
    glow(0, 6.1, cz, 0xffd690, 9.5, 0.62);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), api.regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc955, emissiveIntensity: 1.1, roughness: 0.3 }), 1.2)); orb.position.set(0, 4.95, cz); g.add(orb);
  }

  // ── 열람 라운지: 두 개의 긴 원목 열람 테이블 + 초록 은행 램프 + 의자 ──
  const addReadingTable = (lx, lz, len, sideId) => {
    box(g, 1.25, 0.09, len, walnutM, lx, 0.78, lz);
    box(g, 1.35, 0.05, len + 0.1, walnut, lx, 0.725, lz);
    for (const dz of [-len / 2 + 0.3, len / 2 - 0.3]) { box(g, 1.05, 0.72, 0.14, walnut, lx, 0.36, lz + dz); }
    coll(lx, lz, len * 0.32); coll(lx, lz - len * 0.3, 0.7); coll(lx, lz + len * 0.3, 0.7);
    // 테이블 위 책 몇 권 + 초록 은행 램프 2개
    for (const dz of [-len / 4, len / 4]) {
      cyl(g, 0.13, 0.15, 0.05, brass, lx + (lx < 0 ? -0.25 : 0.25), 0.85, lz + dz, 14);
      cyl(g, 0.025, 0.025, 0.3, brass, lx + (lx < 0 ? -0.25 : 0.25), 1.0, lz + dz, 6);
      const shade = sph(g, 0.2, new THREE.MeshStandardMaterial({ color: 0x2f7a52, roughness: 0.4, emissive: 0x2f9a5e, emissiveIntensity: 0.8 }), lx + (lx < 0 ? -0.25 : 0.25), 1.17, lz + dz, 12, 8); shade.scale.set(1.5, 0.6, 0.62);
      glow(lx + (lx < 0 ? -0.25 : 0.25), 1.12, lz + dz, 0xffe2a0, 1.7, 0.62);
    }
    for (let k = 0; k < 3; k++) box(g, 0.32, 0.05, 0.24, new THREE.MeshStandardMaterial({ color: [0x7a4a3a, 0x3f5a6a, 0x6a5a3a][k], roughness: 0.8 }), lx + (k - 1) * 0.08, 0.85 + (k === 1 ? 0.05 : 0), lz - len / 2 + 0.55).rotation.y = k * 0.3;
    // 테이블 양옆 의자 (2개씩)
    for (const dz of [-len / 4, len / 4]) {
      const cx0 = lx + (lx < 0 ? 1.05 : -1.05);
      const ch = new THREE.Group(); ch.position.set(cx0, 0, lz + dz); ch.rotation.y = lx < 0 ? -Math.PI / 2 : Math.PI / 2; g.add(ch);
      box(ch, 0.52, 0.07, 0.5, new THREE.MeshStandardMaterial({ color: 0x6a3f36, roughness: 0.75, emissive: 0x3a1f1a, emissiveIntensity: 0.12 }), 0, 0.48, 0);
      box(ch, 0.52, 0.56, 0.07, walnut, 0, 0.86, -0.24).rotation.x = -0.12;
      for (const [px, pz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) cyl(ch, 0.025, 0.03, 0.46, walnut, px, 0.23, pz, 6);
      coll(cx0, lz + dz, 0.42);
      seat(`${sideId}-chair-${dz > 0 ? 'b' : 'a'}`, '도서관 열람 의자', cx0, lz + dz, ch.rotation.y, cx0 + (lx < 0 ? 0.9 : -0.9), lz + dz, 0.515, 'chair', 0.06);
    }
  };
  addReadingTable(-5.4, -9.4, 4.2, 'h5-l');
  addReadingTable(5.4, -9.4, 4.2, 'h5-r');

  // 중앙 별빛 원형 라운지 (큰 라운드 러그 + 원형 테이블 + 벨벳 암체어 3)
  {
    const lz = -17.4;
    const rug = new THREE.Mesh(new THREE.CircleGeometry(3.4, 56), new THREE.MeshStandardMaterial({ color: 0x2f3d6a, roughness: 0.96, emissive: 0x1c2750, emissiveIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.082, lz); g.add(rug);
    for (const [r0, r1, c] of [[3.05, 3.22, 0xc9a45c], [2.2, 2.3, 0xc9a45c]]) { const rg = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56), new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.5, emissive: 0x6a4a1a, emissiveIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); rg.rotation.x = -Math.PI / 2; rg.position.set(0, 0.090, lz); g.add(rg); }
    // 원형 테이블
    cyl(g, 0.95, 0.95, 0.09, oakL, 0, 0.78, lz, 36); cyl(g, 0.98, 0.98, 0.05, gold, 0, 0.72, lz, 36);
    cyl(g, 0.16, 0.3, 0.68, walnut, 0, 0.36, lz, 14);
    // 테이블 위 펼친 책 · 별빛 촛대
    box(g, 0.62, 0.04, 0.44, new THREE.MeshStandardMaterial({ color: 0xf5ecd6, roughness: 0.9 }), 0.1, 0.86, lz + 0.1).rotation.y = 0.3;
    cyl(g, 0.05, 0.09, 0.3, brass, -0.35, 0.97, lz - 0.15, 10);
    const cm = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc955, emissiveIntensity: 1.0, roughness: 0.3 }), 1.1);
    sph(g, 0.07, cm, -0.35, 1.18, lz - 0.15, 8, 6); glow(-0.35, 1.18, lz - 0.15, 0xffd58a, 1.4, 0.6);
    coll(0, lz, 1.15);
    // 벨벳 암체어 3개 (달 창·장미창 쪽을 향해)
    const addArmchair = (rad, a, col, id) => {
      const wx = rad * Math.cos(a), wz = lz + rad * Math.sin(a);
      const ry = Math.atan2(-Math.cos(a), -Math.sin(a)); // 테이블 중심을 바라봄
      const ag = new THREE.Group(); ag.position.set(wx, 0, wz); ag.rotation.y = ry; g.add(ag);
      const vm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, emissive: col, emissiveIntensity: 0.1 });
      box(ag, 0.86, 0.42, 0.82, vm, 0, 0.26, 0); box(ag, 0.86, 0.72, 0.2, vm, 0, 0.72, -0.34).rotation.x = -0.12;
      box(ag, 0.18, 0.5, 0.8, vm, 0.44, 0.5, 0); box(ag, 0.18, 0.5, 0.8, vm, -0.44, 0.5, 0);
      box(ag, 0.62, 0.12, 0.6, new THREE.MeshStandardMaterial({ color: 0xe9d6b4, roughness: 0.95 }), 0, 0.5, 0.04);
      for (const [px, pz] of [[-0.36, -0.32], [0.36, -0.32], [-0.36, 0.32], [0.36, 0.32]]) cyl(ag, 0.03, 0.04, 0.14, brass, px, 0.07, pz, 6);
      coll(wx, wz, 0.62);
      seat(id, '도서관 벨벳 암체어', wx, wz, ry, (rad + 1.0) * Math.cos(a), lz + (rad + 1.0) * Math.sin(a), 0.56, 'chair', 0.05);
    };
    addArmchair(2.5, 0.0, 0x3f5a45, 'h5-arm-r');
    addArmchair(2.5, 2.1, 0x6a3a4a, 'h5-arm-l');
    addArmchair(2.5, -2.1, 0x3a4a6a, 'h5-arm-b');
  }

  // ── 디테일: 이동식 사다리 · 스탠드 조명 · 화분 ──
  {
    const lad = new THREE.Group(); lad.position.set(-h.halfW + 1.15, 0, -15.4); lad.rotation.z = -0.12; g.add(lad);
    for (const dz of [-0.3, 0.3]) cyl(lad, 0.03, 0.03, 6.4, oakL, 0, 3.2, dz, 6);
    for (let k = 0; k < 11; k++) cyl(lad, 0.022, 0.022, 0.62, walnutM, 0, 0.5 + k * 0.54, 0, 6).rotation.x = Math.PI / 2;
  }
  for (const [lx, lz] of [[-7.9, -6.6], [7.9, -6.6], [-7.9, -21.6], [7.9, -21.6]]) {
    cyl(g, 0.16, 0.22, 0.06, brass, lx, 0.03, lz, 12); cyl(g, 0.025, 0.03, 2.1, brass, lx, 1.08, lz, 8);
    const shadeM = api.regLantern(new THREE.MeshStandardMaterial({ color: 0xffe6ba, emissive: 0xffbe66, emissiveIntensity: 0.95, roughness: 0.7 }), 1.15);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.4, 14, 1, true), shadeM); shade.position.set(lx, 2.3, lz); g.add(shade);
    glow(lx, 2.3, lz, 0xffc87c, 2.6, 0.66); coll(lx, lz, 0.32);
  }
  // 대형 화분 (입구 좌우)
  for (const sx of [-1, 1]) {
    const px = sx * 3.4, pz = -1.6;
    cyl(g, 0.42, 0.34, 0.62, stoneM, px, 0.31, pz, 16);
    for (let k = 0; k < 8; k++) { const a = k * 0.8; const lf = sph(g, 0.3, new THREE.MeshStandardMaterial({ color: k % 2 ? 0x4f7f5c : 0x6a9a70, roughness: 0.85, emissive: 0x2a4a34, emissiveIntensity: 0.12 }), px + Math.cos(a) * 0.22, 0.9 + (k % 3) * 0.22, pz + Math.sin(a) * 0.22, 8, 6); lf.scale.set(1, 0.45, 0.6); lf.rotation.y = -a; lf.rotation.z = 0.6; }
    coll(px, pz, 0.55);
  }

  const pl = new THREE.PointLight(0xffd9a6, 22, 34, 1.5); pl.position.set(0, 6.2, -8.0); pl.userData.base = 26; pl.intensity = 26; g.add(pl); api.interiorLights.push(pl);
  const pl2 = new THREE.PointLight(0xffd2a0, 16, 28, 1.5); pl2.position.set(0, 6.0, -17.0); pl2.userData.base = 20; pl2.intensity = 20; g.add(pl2); api.interiorLights.push(pl2);

  wallColliders(h, api, dH, 0);
  // 종탑 충돌
  for (const sx of [-1, 1]) { coll(sx * (h.halfW + 1.35), 0.4, 1.5); coll(sx * (h.halfW + 1.35), -1.2, 1.5); }
  mergeStatic(g);
  return g;
}
