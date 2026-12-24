/* ============================================================
   별빛 무지개다리 — 캔버스 아트 (v1.1.3)
   추모 액자(무지개 + 데이지) · 원목 위패/명패 · 안내판 · 게시판
   외부 이미지 없이 절차적으로 그려 오프라인에서도 바로 보인다.
   ============================================================ */

const FONT = '"Noto Sans CJK KR","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

export function hexCss(n, a = 1) {
  const c = typeof n === 'number' ? n : parseInt(String(n).replace('#', ''), 16);
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}
export function mixHex(a, b, t) {
  const pa = typeof a === 'number' ? a : parseInt(String(a).replace('#', ''), 16);
  const pb = typeof b === 'number' ? b : parseInt(String(b).replace('#', ''), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return (r << 16) | (g << 8) | bl;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 99) {
  const chars = Array.from(String(text || ''));
  const lines = [];
  let line = '';
  for (const ch of chars) {
    if (ch === '\n') { lines.push(line); line = ''; if (lines.length >= maxLines) break; continue; }
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line); line = ch;
      if (lines.length >= maxLines) break;
    } else line = test;
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
  return lines.length;
}

function seeded(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}

export function drawStar(ctx, cx, cy, r, color) {
  ctx.save(); ctx.fillStyle = color; ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

export function drawPaw(ctx, cx, cy, s, color) {
  ctx.save(); ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.18, s * 0.52, s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  for (const [ox, oy, r] of [[-0.62, -0.28, 0.22], [-0.22, -0.56, 0.24], [0.22, -0.56, 0.24], [0.62, -0.28, 0.22]]) {
    ctx.beginPath(); ctx.ellipse(cx + ox * s, cy + oy * s, s * r, s * r * 1.15, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawHeartShape(ctx, cx, cy, s, color) {
  ctx.save(); ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.45, cy - s * 0.15, cx - s * 0.7, cy - s * 1.2, cx, cy - s * 0.4);
  ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.2, cx + s * 1.45, cy - s * 0.15, cx, cy + s * 0.85);
  ctx.closePath(); ctx.fill(); ctx.restore();
}

/* ── 선택형 위패 심볼 (발바닥·하트 / 연꽃·만자 / 십자가) ── */
export function drawSymbol(ctx, id, cx, cy, s, color) {
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (id === 'lotus') {
    // 연꽃 위에 만자(卍)
    const my = cy - s * 0.22;
    const t = s * 0.13, h = s * 0.36;
    ctx.fillRect(cx - t / 2, my - h, t, h * 2);
    ctx.fillRect(cx - h, my - t / 2, h * 2, t);
    ctx.fillRect(cx, my - h, h, t);
    ctx.fillRect(cx + h - t, my, t, h);
    ctx.fillRect(cx - h, my + h - t, h, t);
    ctx.fillRect(cx - h, my - h, t, h);
    // 연꽃 받침
    const ly = cy + s * 0.42;
    for (const a of [-1.05, -0.52, 0, 0.52, 1.05]) {
      ctx.save(); ctx.translate(cx, ly); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, -s * 0.02, s * 0.13, s * 0.26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.ellipse(cx, ly + s * 0.12, s * 0.42, s * 0.12, 0, Math.PI, Math.PI * 2); ctx.fill();
  } else if (id === 'cross') {
    const w = s * 0.2, h = s * 0.86, barY = cy - s * 0.16, barW = s * 0.62, barH = s * 0.17;
    roundRect(ctx, cx - w / 2, cy - h / 2, w, h, w * 0.3); ctx.fill();
    roundRect(ctx, cx - barW / 2, barY - barH / 2, barW, barH, barH * 0.3); ctx.fill();
  } else {
    // 발바닥 + 작은 하트
    drawPaw(ctx, cx, cy - s * 0.06, s * 0.46, color);
    drawHeartShape(ctx, cx + s * 0.42, cy + s * 0.46, s * 0.15, color);
  }
  ctx.restore();
}

/* ── 반려동물 일러스트 (사진이 없을 때 액자 안에 들어감) ── */
function earsHappyEyes(ctx, x, y, gap, color = '#3b2a26', r = 13) {
  ctx.save(); ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineWidth = 5;
  for (const s of [-1, 1]) {
    const ex = x + s * gap;
    ctx.beginPath(); ctx.ellipse(ex, y, r * 0.85, r * 1.1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ex - r * 0.25, y - r * 0.35, r * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
  }
  ctx.restore();
}
function cheeks(ctx, x, y, gap, w = 26) {
  ctx.save(); ctx.fillStyle = 'rgba(255,150,150,0.42)';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * gap, y, w, w * 0.62, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function collar(ctx, accentCss) {
  ctx.fillStyle = accentCss;
  roundRect(ctx, -74, 84, 148, 26, 13); ctx.fill();
  ctx.fillStyle = '#ffe7a3';
  ctx.beginPath(); ctx.arc(0, 122, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = accentCss; ctx.font = `bold 24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('♥', 0, 123);
}
function drawDog(ctx, fur, furDark, light, accent) {
  ctx.save(); ctx.strokeStyle = fur; ctx.lineWidth = 34; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(120, 210); ctx.quadraticCurveTo(200, 160, 190, 70); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, 150, 132, 122, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0, 168, 66, 84, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = furDark;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 62, 252, 42, 26, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = light;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 62, 249, 24, 14, 0, 0, Math.PI * 2); ctx.fill(); }
  collar(ctx, accent);
  ctx.fillStyle = furDark;
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 112, -118); ctx.rotate(s * 0.32);
    ctx.beginPath(); ctx.ellipse(0, 22, 40, 84, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, -86, 124, 108, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0, -128, 20, 40, 0, 0, Math.PI * 2); ctx.fill();
  cheeks(ctx, 0, -52, 98);
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0, -34, 64, 46, 0, 0, Math.PI * 2); ctx.fill();
  earsHappyEyes(ctx, 0, -96, 52, '#3b2a26', 13);
  ctx.fillStyle = '#4a332c'; ctx.beginPath(); ctx.ellipse(0, -52, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(-6, -56, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a332c'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -26);
  ctx.moveTo(0, -26); ctx.quadraticCurveTo(-16, -8, -34, -18);
  ctx.moveTo(0, -26); ctx.quadraticCurveTo(16, -8, 34, -18); ctx.stroke();
  ctx.fillStyle = '#ff9aa5'; ctx.beginPath(); ctx.ellipse(0, -8, 18, 20, 0, 0, Math.PI); ctx.fill();
}
function drawCat(ctx, fur, furDark, light, accent) {
  ctx.save(); ctx.strokeStyle = fur; ctx.lineWidth = 30; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(104, 228); ctx.bezierCurveTo(200, 220, 190, 110, 150, 60); ctx.stroke();
  ctx.strokeStyle = furDark; ctx.lineWidth = 12;
  for (const [x, y] of [[174, 196], [182, 150], [168, 100]]) { ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y + 2); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, 150, 118, 124, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0, 170, 58, 84, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = furDark;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 54, 252, 36, 24, 0, 0, Math.PI * 2); ctx.fill(); }
  collar(ctx, accent);
  for (const s of [-1, 1]) {
    ctx.fillStyle = fur; ctx.beginPath();
    ctx.moveTo(s * 104, -148); ctx.quadraticCurveTo(s * 118, -222, s * 62, -196); ctx.quadraticCurveTo(s * 48, -160, s * 58, -140); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc2cc'; ctx.beginPath();
    ctx.moveTo(s * 94, -156); ctx.quadraticCurveTo(s * 102, -198, s * 74, -184); ctx.quadraticCurveTo(s * 66, -162, s * 72, -150); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, -86, 124, 104, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = furDark; ctx.lineWidth = 10; ctx.lineCap = 'round';
  for (const dx of [-26, 0, 26]) { ctx.beginPath(); ctx.moveTo(dx, -186); ctx.lineTo(dx * 0.8, -156); ctx.stroke(); }
  cheeks(ctx, 0, -56, 92, 24);
  earsHappyEyes(ctx, 0, -92, 48, '#3b2a26', 14);
  ctx.fillStyle = '#f08a99'; ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(-11, -68); ctx.lineTo(11, -68); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a332c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -58); ctx.lineTo(0, -44);
  ctx.moveTo(0, -44); ctx.quadraticCurveTo(-14, -30, -30, -38);
  ctx.moveTo(0, -44); ctx.quadraticCurveTo(14, -30, 30, -38); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 4;
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(s * 46, -46); ctx.quadraticCurveTo(s * 96, -52 + i * 14, s * 128, -50 + i * 22); ctx.stroke();
  }
}
function drawSmall(ctx, fur, furDark, light, accent) {
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(118, 190, 32, 0, Math.PI * 2); ctx.fill();
  for (const s of [-1, 1]) {
    ctx.save(); ctx.translate(s * 44, -178); ctx.rotate(s * 0.16);
    ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, -40, 30, 96, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffc6d2'; ctx.beginPath(); ctx.ellipse(0, -36, 14, 70, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, 152, 122, 126, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = light; ctx.beginPath(); ctx.ellipse(0, 170, 62, 86, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = furDark;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 58, 254, 42, 26, 0, 0, Math.PI * 2); ctx.fill(); }
  collar(ctx, accent);
  ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, -78, 118, 102, 0, 0, Math.PI * 2); ctx.fill();
  cheeks(ctx, 0, -48, 90, 24);
  earsHappyEyes(ctx, 0, -88, 46, '#3b2a26', 14);
  ctx.fillStyle = '#f08a99'; ctx.beginPath(); ctx.ellipse(0, -58, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#4a332c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(0, -42);
  ctx.moveTo(0, -42); ctx.quadraticCurveTo(-12, -30, -26, -38);
  ctx.moveTo(0, -42); ctx.quadraticCurveTo(12, -30, 26, -38); ctx.stroke();
  ctx.strokeStyle = 'rgba(140,110,100,0.5)'; ctx.lineWidth = 3.5;
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(s * 40, -44); ctx.quadraticCurveTo(s * 82, -48 + i * 12, s * 108, -46 + i * 18); ctx.stroke(); }
}

const RAINBOW = ['#ff9a9e', '#ffb98a', '#ffe08a', '#b8e6a8', '#a8d8ff', '#b9b4f0', '#e0b0ef'];

function drawDaisy(ctx, cx, cy, r, rot = 0, petals = 11) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save(); ctx.rotate(a);
    ctx.fillStyle = i % 2 ? '#ffffff' : '#fbf7ef';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.24, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0a820'; ctx.beginPath(); ctx.arc(0, r * 0.04, r * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawGrassBottom(ctx, W, H) {
  // 풀숲 + 들꽃 장식 (액자 아래쪽)
  const blobs = [[W * 0.12, H * 0.90, 90, 42], [W * 0.32, H * 0.915, 110, 46], [W * 0.55, H * 0.92, 120, 48], [W * 0.78, H * 0.91, 110, 46], [W * 0.94, H * 0.895, 80, 44]];
  blobs.forEach(([x, y, rx, ry], i) => {
    ctx.fillStyle = ['#4f8253', '#44754c', '#5b915c', '#4a7d50', '#3f6e48'][i % 5];
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  });
  // 잔디 잎
  ctx.strokeStyle = '#3f6e48'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const rnd = seeded('grass' + W);
  for (let i = 0; i < 34; i++) {
    const x = rnd() * W, y = H * (0.86 + rnd() * 0.05);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (rnd() - 0.5) * 14, y - 16, x + (rnd() - 0.5) * 24, y - 26 - rnd() * 12); ctx.stroke();
  }
}
function drawDaisyRow(ctx, W, H) {
  const S = W / 540;
  drawDaisy(ctx, 92 * S, 548 * S, 44 * S, 0.2);
  drawDaisy(ctx, 186 * S, 560 * S, 36 * S, 0.5);
  drawDaisy(ctx, 282 * S, 566 * S, 40 * S, 0.1);
  drawDaisy(ctx, 372 * S, 556 * S, 36 * S, 0.7);
  drawDaisy(ctx, 452 * S, 544 * S, 42 * S, 0.3);
  drawDaisy(ctx, 148 * S, 508 * S, 22 * S, 0.9, 9);
  drawDaisy(ctx, 240 * S, 502 * S, 24 * S, 0.4, 9);
  drawDaisy(ctx, 336 * S, 504 * S, 22 * S, 0.2, 9);
  drawDaisy(ctx, 414 * S, 512 * S, 20 * S, 0.6, 9);
  // 작은 노란 꽃과 파스텔 꽃
  const small = [[120, 590, '#ffd23f'], [215, 604, '#ffb3c6'], [330, 600, '#ffd23f'], [420, 592, '#d8c8ff'], [60, 574, '#fff0a8'], [486, 578, '#ffd23f']];
  small.forEach(([x, y, c]) => {
    const S2 = W / 540;
    ctx.fillStyle = c;
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; ctx.beginPath(); ctx.arc(x * S2 + Math.cos(a) * 9 * S2, y * S2 + Math.sin(a) * 9 * S2, 6.5 * S2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#e88a3a'; ctx.beginPath(); ctx.arc(x * S2, y * S2, 4.5 * S2, 0, Math.PI * 2); ctx.fill();
  });
}

/* ── 추모 액자 아트: 무지개 배경 + 데이지 + 우리 아이 사진/일러스트 + 한마디 ── */
export function drawPetPortrait(canvas, pet, photoImg = null, size = 540) {
  const W = 540, H = 630;
  const PW = Math.max(160, Math.round(size)), PH = Math.round(PW * H / W);
  canvas.width = PW; canvas.height = PH;
  const ctx = canvas.getContext('2d');
  ctx.save(); ctx.scale(PW / W, PH / H);
  const accent = pet && pet.accent != null ? pet.accent : 0xffb3a0;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fff7ec'); g.addColorStop(0.5, '#ffece2'); g.addColorStop(1, '#ffe2ea');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 은은한 별·점
  const rnd = seeded(String((pet && (pet.id || pet.name)) || 'pet'));
  for (let i = 0; i < 10; i++) drawStar(ctx, 30 + rnd() * (W - 60), 24 + rnd() * 120, 4 + rnd() * 4, 'rgba(255,214,130,0.55)');
  for (const [x, y] of [[46, 60], [W - 46, 54], [36, 170], [W - 34, 182]]) drawHeartShape(ctx, x, y, 9, 'rgba(255,170,185,0.55)');

  // 상단 한마디 (이름·짧은 문구)
  const phrase = ((pet && (pet.phrase || '')) || '').trim() || `사랑해, ${(pet && pet.name) || '우리 아이'}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7a5242';
  let fs = 30;
  ctx.font = `800 ${fs}px ${FONT}`;
  while (fs > 21 && ctx.measureText(phrase).width > (W - 96) * 2) { fs -= 2; ctx.font = `800 ${fs}px ${FONT}`; }
  const twoLines = ctx.measureText(phrase).width > (W - 96);
  wrapText(ctx, phrase, W / 2, twoLines ? 60 : 80, W - 96, fs + 8, 2);

  // 액자 속 창 (무지개 배경)
  const wx = 92, wy = 150, ww = 356, wh = 352, wr = 34;
  ctx.save();
  roundRect(ctx, wx, wy, ww, wh, wr); ctx.clip();
  const sg = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sg.addColorStop(0, '#fff3e4'); sg.addColorStop(0.55, '#ffe9e0'); sg.addColorStop(1, '#ffe0ec');
  ctx.fillStyle = sg; ctx.fillRect(wx, wy, ww, wh);
  // 무지개
  const rcx = wx + ww / 2, rcy = wy + wh - 8;
  RAINBOW.forEach((c, i) => {
    ctx.strokeStyle = c; ctx.lineWidth = 19; ctx.beginPath(); ctx.arc(rcx, rcy, 206 - i * 19, Math.PI, Math.PI * 2); ctx.stroke();
  });
  // 구름
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y, r] of [[wx + 40, wy + wh - 84, 26], [wx + 72, wy + wh - 96, 30], [wx + ww - 44, wy + wh - 88, 26], [wx + ww - 78, wy + wh - 100, 32]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  // 메인: 사진 또는 일러스트
  if (photoImg) {
    const sw = photoImg.naturalWidth || photoImg.width, sh = photoImg.naturalHeight || photoImg.height;
    const scale = Math.max(ww / sw, wh / sh);
    const dw = sw * scale, dh = sh * scale;
    const dx = wx + (ww - dw) / 2, dy = wy + (wh - dh) * 0.42;
    ctx.drawImage(photoImg, dx, dy, dw, dh);
    // 사진 아래 그라데이션 (꽃과 자연스럽게)
    const fg = ctx.createLinearGradient(0, wy + wh - 120, 0, wy + wh);
    fg.addColorStop(0, 'rgba(63,110,72,0)'); fg.addColorStop(1, 'rgba(63,110,72,0.55)');
    ctx.fillStyle = fg; ctx.fillRect(wx, wy + wh - 120, ww, 120);
  } else {
    const fur = pet && pet.fur != null ? pet.fur : 0xf6e2c2;
    const furDark = pet && pet.furDark != null ? pet.furDark : mixHex(fur, 0x6b4a3a, 0.25);
    const furCss = hexCss(fur), furDarkCss = hexCss(furDark), lightCss = hexCss(mixHex(fur, 0xffffff, 0.55)), accentCss = hexCss(accent);
    ctx.save();
    ctx.translate(rcx, wy + wh * 0.68); ctx.scale(0.6, 0.6);
    ctx.fillStyle = 'rgba(150,110,130,0.14)'; ctx.beginPath(); ctx.ellipse(0, 262, 190, 30, 0, 0, Math.PI * 2); ctx.fill();
    const species = (pet && pet.species) || 'dog';
    if (species === 'cat') drawCat(ctx, furCss, furDarkCss, lightCss, accentCss);
    else if (species === 'small') drawSmall(ctx, furCss, furDarkCss, lightCss, accentCss);
    else drawDog(ctx, furCss, furDarkCss, lightCss, accentCss);
    ctx.restore();
  }
  ctx.restore();
  // 액자 속 창 테두리
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 7; roundRect(ctx, wx + 3, wy + 3, ww - 6, wh - 6, wr - 3); ctx.stroke();
  ctx.strokeStyle = 'rgba(214,160,130,0.45)'; ctx.lineWidth = 2.5; roundRect(ctx, wx - 2, wy - 2, ww + 4, wh + 4, wr + 2); ctx.stroke();

  // 아래쪽 잔디 + 데이지
  drawGrassBottom(ctx, W, H);
  drawDaisyRow(ctx, W, H);
  // 아래 비네트
  const vg = ctx.createLinearGradient(0, H - 50, 0, H);
  vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, 'rgba(255,190,200,0.22)');
  ctx.fillStyle = vg; ctx.fillRect(0, H - 50, W, 50);
  ctx.restore();
  return canvas;
}

export function drawFramePlaceholder(canvas) {
  return drawPetPortrait(canvas, { name: '우리 아이', species: 'dog', phrase: '우리 아이의 사진을 기다려요' }, null);
}

/* ── v1.1.2 추모칸 메인 사진 카드: 큰 사진 + 상단 이름 띠 (등록된 추모칸 전용) ── */
export function drawNichePhoto(canvas, pet, photoImg = null) {
  const W = 540, H = 630;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fff8ee'); g.addColorStop(1, '#ffe9dc');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 상단 이름 띠 (잘 보이는 명패 역할)
  ctx.save();
  roundRect(ctx, 0, 0, W, 112, 0); ctx.clip();
  const hg = ctx.createLinearGradient(0, 0, W, 112);
  hg.addColorStop(0, '#ffe2c2'); hg.addColorStop(0.5, '#ffd4c2'); hg.addColorStop(1, '#ffdfd0');
  ctx.fillStyle = hg; ctx.fillRect(0, 0, W, 112);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, W, 6);
  ctx.restore();
  const name = (pet && pet.name) || '우리 아이';
  const sym = (pet && pet.symbol) || 'paw';
  const symCol = '#9a5f3c';
  drawSymbol(ctx, sym, 54, 58, 34, symCol);
  drawSymbol(ctx, sym, W - 54, 58, 34, symCol);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6d3f26';
  let fs = name.length > 6 ? 52 : name.length > 4 ? 60 : 68;
  ctx.font = `800 ${fs}px ${FONT}`;
  while (fs > 34 && ctx.measureText(name).width > W - 130) { fs -= 3; ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.fillText(name, W / 2, 58, W - 130);
  // 사진 창 (크고 선명하게 — 카드의 73% 차지)
  const wx = 22, wy = 120, ww = 496, wh = 460, wr = 26;
  ctx.save();
  roundRect(ctx, wx, wy, ww, wh, wr); ctx.clip();
  if (photoImg) {
    const sw = photoImg.naturalWidth || photoImg.width, sh = photoImg.naturalHeight || photoImg.height;
    const scale = Math.max(ww / sw, wh / sh);
    const dw = sw * scale, dh = sh * scale;
    ctx.drawImage(photoImg, wx + (ww - dw) / 2, wy + (wh - dh) * 0.42, dw, dh);
  } else {
    // 사진이 아직 없을 때: 이름 + 발자국/하트가 가득한 대표 썸네일
    const bg = ctx.createLinearGradient(0, wy, 0, wy + wh);
    bg.addColorStop(0, '#fff3e4'); bg.addColorStop(0.6, '#ffe8e2'); bg.addColorStop(1, '#ffe0ec');
    ctx.fillStyle = bg; ctx.fillRect(wx, wy, ww, wh);
    RAINBOW.forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(wx + ww / 2, wy + wh - 10, 236 - i * 22, Math.PI, Math.PI * 2); ctx.stroke();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [x, y, r] of [[wx + 62, wy + wh - 104, 34], [wx + 104, wy + wh - 120, 40], [wx + ww - 66, wy + wh - 108, 34], [wx + ww - 108, wy + wh - 124, 42]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    const fur = pet && pet.fur != null ? pet.fur : 0xf6e2c2;
    const furDark = pet && pet.furDark != null ? pet.furDark : mixHex(fur, 0x6b4a3a, 0.25);
    const furCss = hexCss(fur), furDarkCss = hexCss(furDark), lightCss = hexCss(mixHex(fur, 0xffffff, 0.55)), accentCss = hexCss(pet && pet.accent != null ? pet.accent : 0xffb3a0);
    ctx.save();
    ctx.translate(wx + ww / 2, wy + wh * 0.66); ctx.scale(0.86, 0.86);
    ctx.fillStyle = 'rgba(150,110,130,0.14)'; ctx.beginPath(); ctx.ellipse(0, 262, 190, 30, 0, 0, Math.PI * 2); ctx.fill();
    const species = (pet && pet.species) || 'dog';
    if (species === 'cat') drawCat(ctx, furCss, furDarkCss, lightCss, accentCss);
    else if (species === 'small') drawSmall(ctx, furCss, furDarkCss, lightCss, accentCss);
    else drawDog(ctx, furCss, furDarkCss, lightCss, accentCss);
    ctx.restore();
    drawHeartShape(ctx, wx + 66, wy + 70, 22, 'rgba(255,140,160,0.75)');
    drawHeartShape(ctx, wx + ww - 66, wy + 74, 22, 'rgba(255,140,160,0.75)');
  }
  ctx.restore();
  // 사진 창 테두리
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 8; roundRect(ctx, wx + 4, wy + 4, ww - 8, wh - 8, wr - 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(214,150,110,0.55)'; ctx.lineWidth = 3; roundRect(ctx, wx - 1, wy - 1, ww + 2, wh + 2, wr + 2); ctx.stroke();
  // 하단 띠: 짧은 한마디 또는 잔디·데이지
  const bandY = 590;
  ctx.save(); roundRect(ctx, 0, bandY, W, H - bandY, 0); ctx.clip();
  const bg2 = ctx.createLinearGradient(0, bandY, 0, H); bg2.addColorStop(0, '#ffe4d6'); bg2.addColorStop(1, '#ffd6dc');
  ctx.fillStyle = bg2; ctx.fillRect(0, bandY, W, H - bandY); ctx.restore();
  const phrase = ((pet && pet.phrase) || '').trim();
  ctx.fillStyle = '#8a5240'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 25px ${FONT}`;
  ctx.fillText(phrase || '영원히 내 곁에 남아줄래', W / 2, bandY + (H - bandY) / 2, W - 70);
  drawHeartShape(ctx, 30, bandY + 20, 9, 'rgba(240,140,160,0.8)');
  drawHeartShape(ctx, W - 30, bandY + 20, 9, 'rgba(240,140,160,0.8)');
  return canvas;
}

/* ── v1.1.2 추모칸 가로 이름 명패 (사진 아래 앞쪽에 세우는 작은 원목 패) ── */
export function drawNameTag(canvas, pet) {
  const W = 440, H = 150;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#fdf0da'); g.addColorStop(0.5, '#f5dfbe'); g.addColorStop(1, '#e8caa0');
  roundRect(ctx, 4, 4, W - 8, H - 8, 30); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(150,108,66,0.55)'; ctx.lineWidth = 5; roundRect(ctx, 8, 8, W - 16, H - 16, 26); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; roundRect(ctx, 15, 15, W - 30, H - 30, 20); ctx.stroke();
  const ink = '#6d452c';
  drawSymbol(ctx, (pet && pet.symbol) || 'paw', 58, H / 2, 34, '#8a5c38');
  const name = (pet && pet.name) || '우리 아이';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink;
  let fs = 66;
  ctx.font = `800 ${fs}px ${FONT}`;
  while (fs > 34 && ctx.measureText(name).width > W - 170) { fs -= 3; ctx.font = `800 ${fs}px ${FONT}`; }
  ctx.fillText(name, W / 2 + 24, H / 2 - 6);
  drawHeartShape(ctx, W - 46, H / 2, 13, 'rgba(210,140,110,0.8)');
  return canvas;
}

/* ── v1.1.2 꾸미기용 미니 사진액자 그림 (추억 사진 > 메인 사진 > 기본 추억 그림) ── */
export function drawDecorPhoto(canvas, pet, photoImg = null, style = 'wood') {
  const W = 260, H = 300;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const edge = { wood: '#c98f58', heart: '#ff9fb8', star: '#ffc94d' }[style] || '#c98f58';
  const bg = { wood: '#fff3e2', heart: '#ffe9f0', star: '#fff7d9' }[style] || '#fff3e2';
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const wx = 14, wy = 14, ww = W - 28, wh = H - 28, wr = 18;
  ctx.save(); roundRect(ctx, wx, wy, ww, wh, wr); ctx.clip();
  if (photoImg) {
    const sw = photoImg.naturalWidth || photoImg.width, sh = photoImg.naturalHeight || photoImg.height;
    const scale = Math.max(ww / sw, wh / sh);
    const dw = sw * scale, dh = sh * scale;
    ctx.drawImage(photoImg, wx + (ww - dw) / 2, wy + (wh - dh) * 0.42, dw, dh);
  } else {
    const bg2 = ctx.createLinearGradient(0, wy, 0, wy + wh);
    bg2.addColorStop(0, '#fff6e8'); bg2.addColorStop(1, '#ffe3ec');
    ctx.fillStyle = bg2; ctx.fillRect(wx, wy, ww, wh);
    RAINBOW.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(W / 2, wy + wh - 8, 104 - i * 10, Math.PI, Math.PI * 2); ctx.stroke(); });
    const fur = pet && pet.fur != null ? pet.fur : 0xf6e2c2;
    const furDark = pet && pet.furDark != null ? pet.furDark : mixHex(fur, 0x6b4a3a, 0.25);
    const furCss = hexCss(fur), furDarkCss = hexCss(furDark), lightCss = hexCss(mixHex(fur, 0xffffff, 0.55)), accentCss = hexCss(pet && pet.accent != null ? pet.accent : 0xffb3a0);
    ctx.save(); ctx.translate(W / 2, wy + wh * 0.64); ctx.scale(0.36, 0.36);
    const species = (pet && pet.species) || 'dog';
    if (species === 'cat') drawCat(ctx, furCss, furDarkCss, lightCss, accentCss);
    else if (species === 'small') drawSmall(ctx, furCss, furDarkCss, lightCss, accentCss);
    else drawDog(ctx, furCss, furDarkCss, lightCss, accentCss);
    ctx.restore();
    drawHeartShape(ctx, W / 2, wy + 34, 12, 'rgba(255,140,160,0.8)');
    ctx.fillStyle = '#8a5240'; ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((pet && pet.name) || '우리 아이', W / 2, H - 36, W - 40);
  }
  ctx.restore();
  ctx.strokeStyle = edge; ctx.lineWidth = 10; roundRect(ctx, 9, 9, W - 18, H - 18, 20); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3; roundRect(ctx, 15, 15, W - 30, H - 30, 15); ctx.stroke();
  return canvas;
}

export function drawPhotoIntoCtx(ctx, img, W, H) {
  const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
  const ratio = W / H;
  let cw = sw, ch = sw / ratio;
  if (ch > sh) { ch = sh; cw = sh * ratio; }
  const sx = (sw - cw) / 2, sy = Math.max(0, (sh - ch) * 0.42);
  ctx.fillStyle = '#fff6ea'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, sx, sy, cw, ch, 0, 0, W, H);
}

/* ── 원목 위패 · 명패 (이름 · 함께한 기간 · 한마디 · 선택 심볼) ── */
function ym(dateStr) {
  const m = /^(\d{4})-(\d{2})/.exec(String(dateStr || ''));
  return m ? `${m[1]}.${m[2]}` : '';
}
export function periodText(pet) {
  const b = ym(pet && pet.birthday), c = ym(pet && pet.crossed);
  if (b && c) return `${b} ~ ${c}`;
  if (c) return `~ ${c}`;
  if (b) return `${b} ~`;
  return '';
}
export function drawPlaque(canvas, pet, size = 420) {
  const W = 420, H = 560;
  const PW = Math.max(140, Math.round(size)), PH = Math.round(PW * H / W);
  canvas.width = PW; canvas.height = PH;
  const ctx = canvas.getContext('2d');
  ctx.save(); ctx.scale(PW / W, PH / H);
  ctx.clearRect(0, 0, W, H);
  // 라운드 탑 원목 판
  const plaquePath = (inset = 0) => {
    const x0 = 14 + inset, x1 = W - 14 - inset, yTop = 176 + inset, yBot = H - 14 - inset, cx = W / 2, R = (x1 - x0) / 2;
    ctx.beginPath();
    ctx.moveTo(x0, yBot - 16);
    ctx.lineTo(x0, yTop);
    ctx.arc(cx, yTop, R, Math.PI, 0);
    ctx.lineTo(x1, yBot - 16);
    ctx.quadraticCurveTo(x1, yBot, x1 - 16, yBot);
    ctx.lineTo(x0 + 16, yBot);
    ctx.quadraticCurveTo(x0, yBot, x0, yBot - 16);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#f7e6cb'); g.addColorStop(0.5, '#efd8b6'); g.addColorStop(1, '#e6c9a0');
  ctx.save(); plaquePath(0); ctx.fillStyle = g; ctx.fill();
  ctx.clip();
  // 나뭇결
  ctx.strokeStyle = 'rgba(170,128,86,0.14)'; ctx.lineWidth = 2;
  const rnd = seeded('plaque' + ((pet && pet.name) || ''));
  for (let i = 0; i < 26; i++) {
    const y = 20 + rnd() * (H - 40);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(W * 0.3, y + (rnd() - 0.5) * 16, W * 0.7, y + (rnd() - 0.5) * 16, W, y + (rnd() - 0.5) * 8); ctx.stroke();
  }
  // 가장자리 음영
  const eg = ctx.createLinearGradient(0, 0, W, 0);
  eg.addColorStop(0, 'rgba(140,100,60,0.20)'); eg.addColorStop(0.08, 'rgba(140,100,60,0)'); eg.addColorStop(0.92, 'rgba(140,100,60,0)'); eg.addColorStop(1, 'rgba(140,100,60,0.20)');
  ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  ctx.save(); plaquePath(13); ctx.strokeStyle = 'rgba(150,108,66,0.4)'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();

  const ink = '#6d452c', ink2 = '#8a5c38';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // 심볼
  drawSymbol(ctx, (pet && pet.symbol) || 'paw', W / 2, 118, 84, ink2);
  // 이름
  const name = (pet && pet.name) || '우리 아이';
  ctx.fillStyle = ink; ctx.font = `800 ${name.length > 6 ? 46 : 58}px ${FONT}`;
  ctx.fillText(name, W / 2, 262);
  // 함께한 기간
  const per = periodText(pet);
  ctx.fillStyle = ink2; ctx.font = `700 26px ${FONT}`;
  ctx.fillText(per || '우리 곁에 영원히', W / 2, 314);
  // 구분선
  ctx.strokeStyle = 'rgba(140,100,64,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(96, 342); ctx.lineTo(W - 96, 342); ctx.stroke();
  // 짧은 한마디
  const phrase = ((pet && pet.phrase) || '').trim();
  if (phrase) {
    ctx.fillStyle = ink; ctx.font = `700 27px ${FONT}`;
    wrapText(ctx, phrase, W / 2, 384, W - 96, 36, 3);
  } else {
    drawHeartShape(ctx, W / 2, 396, 16, 'rgba(160,110,80,0.75)');
  }
  // 아래 하트
  drawHeartShape(ctx, W / 2, 500, 13, 'rgba(160,110,80,0.7)');
  ctx.restore();
  return canvas;
}

/* ── 이름 없는 기본 소품용 미니 카드 (일반 추모칸 장식) ── */
export const MINI_CARDS = [
  { bg: ['#fff1e3', '#ffe3ea'], icon: 'paw', text: '사랑해요' },
  { bg: ['#f2ecff', '#ffe8f0'], icon: 'daisy', text: '보고 싶어' },
  { bg: ['#eaf7ee', '#fff3e0'], icon: 'heart', text: '늘 고마워' },
  { bg: ['#fff6dc', '#ffe9e2'], icon: 'star', text: '영원히 기억해' }
];
export function drawMiniCard(canvas, variant = 0) {
  const W = 280, H = 340;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const card = MINI_CARDS[variant % MINI_CARDS.length];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, card.bg[0]); g.addColorStop(1, card.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, W - 20, H - 20);
  // 무지개
  RAINBOW.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(W / 2, 230, 108 - i * 9, Math.PI, Math.PI * 2); ctx.stroke(); });
  // 구름
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y, r] of [[54, 222, 18], [76, 214, 22], [W - 54, 222, 18], [W - 76, 214, 22]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  // 아이콘
  if (card.icon === 'paw') drawPaw(ctx, W / 2, 150, 34, 'rgba(220,150,150,0.85)');
  else if (card.icon === 'heart') drawHeartShape(ctx, W / 2, 150, 38, 'rgba(240,140,160,0.85)');
  else if (card.icon === 'star') drawStar(ctx, W / 2, 150, 42, 'rgba(255,200,90,0.95)');
  else drawDaisy(ctx, W / 2, 150, 44, 0.2, 10);
  ctx.fillStyle = '#7a5242'; ctx.font = `800 34px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(card.text, W / 2, 292);
  return canvas;
}

/* ── 유골함 금색 명판 ── */
export function drawUrnPlate(canvas, name = '') {
  const W = 300, H = 180;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#ffeab0'); g.addColorStop(0.5, '#f2c869'); g.addColorStop(1, '#d29a3e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(120,80,25,0.55)'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.fillStyle = '#6d4522'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 ${name.length > 5 ? 46 : 58}px ${FONT}`;
  ctx.fillText(name || '♥', W / 2, 76);
  drawPaw(ctx, W / 2, 136, 15, 'rgba(109,69,34,0.8)');
  return canvas;
}

/* ── 안내판 (입구 · 정원 표지 · 추모관 현판) ── */
export function drawSignBoard(canvas, { title = '', sub = '', bg = '#fff4e4', fg = '#6b4a3c', accent = '#f0a896' } = {}, size = 640) {
  const W = 640, H = 300;
  const PW = Math.max(160, Math.round(size)), PH = Math.round(PW * H / W);
  canvas.width = PW; canvas.height = PH;
  const ctx = canvas.getContext('2d');
  ctx.save(); ctx.scale(PW / W, PH / H);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = accent; ctx.lineWidth = 10; ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = fg; ctx.font = `800 72px ${FONT}`;
  const fit = (txt, maxW, sz) => { let s = sz; ctx.font = `800 ${s}px ${FONT}`; while (ctx.measureText(txt).width > maxW && s > 30) { s -= 4; ctx.font = `800 ${s}px ${FONT}`; } ctx.fillText(txt, W / 2, sub ? 122 : 150); };
  fit(title, W - 70, 72);
  if (sub) { ctx.font = `600 34px ${FONT}`; ctx.fillStyle = '#a57b66'; ctx.fillText(sub, W / 2, 212); }
  ctx.restore();
  return canvas;
}

export function drawWelcomeSign(canvas) {
  const W = 1200, H = 420;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#fff4e2'); g.addColorStop(0.5, '#ffe8dc'); g.addColorStop(1, '#efe4ff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const cols = ['#ff9a9e', '#ffb98a', '#ffe08a', '#b8e6a8', '#a8d8ff', '#b9b4f0', '#e0b0ef'];
  cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(W / 2, H * 0.52, 190 - i * 12, Math.PI, Math.PI * 2); ctx.stroke(); });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6b4a3c'; ctx.font = `900 104px ${FONT}`;
  ctx.fillText('별빛 무지개다리', W / 2, 250);
  ctx.font = `600 42px ${FONT}`; ctx.fillStyle = '#a57b66';
  ctx.fillText('반려동물 3D 온라인 추모관', W / 2, 356);
  drawStar(ctx, 120, 110, 26, '#ffd76a'); drawStar(ctx, W - 120, 100, 22, '#ffd76a');
  drawPaw(ctx, 170, 300, 22, 'rgba(240,160,180,0.65)'); drawPaw(ctx, W - 170, 300, 22, 'rgba(240,160,180,0.65)');
  return canvas;
}

export function drawHallSign(canvas, opts = {}) {
  const {
    title = '별빛 추모관', sub = 'STARLIGHT MEMORIAL HALL',
    bg1 = '#f8e8cf', bg2 = '#ecd4b0', border = '#c99a6b', ink = '#6d452c', ink2 = '#9a6f4a', icon = 'house',
    iconInk = null, iconInk2 = null, border2 = 'rgba(160,120,80,0.35)', sheen = false
  } = opts;
  const W = 1200, H = 380;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, bg1); g.addColorStop(1, bg2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // (v1.2.2) 화이트 아크릴·대리석 패널 느낌 — 대각선 광택과 아주 옅은 구름결 (옵션)
  if (sheen) {
    ctx.save();
    const sh = ctx.createLinearGradient(0, 0, W, H);
    sh.addColorStop(0.0, 'rgba(255,255,255,0)'); sh.addColorStop(0.22, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.34, 'rgba(255,255,255,0)');
    sh.addColorStop(0.62, 'rgba(255,255,255,0)'); sh.addColorStop(0.74, 'rgba(255,255,255,0.38)'); sh.addColorStop(0.86, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H);
    for (const [vx, vy, vr, va] of [[220, 110, 260, 0.06], [860, 250, 300, 0.05], [520, 330, 220, 0.045]]) {
      const vg = ctx.createRadialGradient(vx, vy, 0, vx, vy, vr);
      vg.addColorStop(0, `rgba(190,170,130,${va})`); vg.addColorStop(1, 'rgba(190,170,130,0)');
      ctx.fillStyle = vg; ctx.beginPath(); ctx.ellipse(vx, vy, vr, vr * 0.32, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.strokeStyle = border; ctx.lineWidth = 14; ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = border2; ctx.lineWidth = 3; ctx.strokeRect(28, 28, W - 56, H - 56);
  // 아이콘 (테마별)
  ctx.save(); ctx.translate(W / 2, 104);
  if (icon === 'leaf') {
    ctx.strokeStyle = ink; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 42); ctx.lineTo(0, -8); ctx.stroke();
    ctx.fillStyle = 'rgba(127,191,149,0.85)';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.bezierCurveTo(-72, -22, -66, -70, -8, -66); ctx.bezierCurveTo(-2, -44, -2, -22, 0, -6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(72, -30, 68, -76, 10, -70); ctx.bezierCurveTo(3, -48, 1, -28, 0, -12); ctx.fill();
  } else if (icon === 'moon' || icon === 'moonstar') {
    const ic = iconInk || ink, ic2 = iconInk2 || ink2;
    ctx.fillStyle = ic; ctx.beginPath();
    ctx.arc(-8, -14, 44, 0.55, Math.PI * 2 - 0.55, false); ctx.arc(14, -20, 36, Math.PI * 2 - 0.95, 0.95, true); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ic2; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-78, 40); ctx.quadraticCurveTo(-42, 22, 0, 24); ctx.quadraticCurveTo(44, 26, 80, 40); ctx.stroke();
    if (icon === 'moonstar') { drawStar(ctx, 56, -40, 18, ic); drawStar(ctx, 92, 2, 9, ic2); drawStar(ctx, -92, -36, 8, ic2); }
  } else if (icon === 'cloud') {
    ctx.fillStyle = 'rgba(182,168,232,0.85)';
    for (const [cx2, cy2, r] of [[-42, 0, 30], [-10, -22, 40], [30, -6, 34], [58, 8, 24], [-66, 12, 22]]) { ctx.beginPath(); ctx.arc(cx2, cy2, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#ffe08a'; drawStar(ctx, 78, -42, 13, '#ffe08a');
  } else if (icon === 'book') {
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.quadraticCurveTo(-44, -62, -86, -48); ctx.lineTo(-86, 36); ctx.quadraticCurveTo(-44, 22, 0, 44); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -42); ctx.quadraticCurveTo(44, -62, 86, -48); ctx.lineTo(86, 36); ctx.quadraticCurveTo(44, 22, 0, 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,224,138,0.95)'; drawStar(ctx, 0, -56, 16, 'rgba(255,224,138,0.95)');
  } else {
    ctx.strokeStyle = ink; ctx.lineWidth = 10; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-78, 34); ctx.lineTo(-78, -26); ctx.lineTo(0, -66); ctx.lineTo(78, -26); ctx.lineTo(78, 34); ctx.closePath(); ctx.stroke();
    drawHeartShape(ctx, 0, 2, 15, '#e88a8a');
  }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = ink; ctx.font = `900 ${title.length > 9 ? 96 : 112}px ${FONT}`;
  ctx.fillText(title, W / 2, 248);
  ctx.font = `600 38px ${FONT}`; ctx.fillStyle = ink2;
  ctx.fillText(sub, W / 2, 332);
  return canvas;
}

/* ── 정원 종합 안내판 (별빛 추모관 1~5관 · 정원 구역) ── */
export function drawGuideBoard(canvas, { title = '별빛 무지개다리 안내', outdoor = [], halls = [] } = {}, size = 1024) {
  const W = 1024, H = 680;
  const PW = Math.max(400, Math.round(size)), PH = Math.round(PW * H / W);
  canvas.width = PW; canvas.height = PH;
  const ctx = canvas.getContext('2d');
  ctx.save(); ctx.scale(PW / W, PH / H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fff8ec'); g.addColorStop(1, '#ffeede');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 여유 있는 이중 테두리
  ctx.strokeStyle = '#e2b48c'; ctx.lineWidth = 12; ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = 'rgba(200,150,110,0.38)'; ctx.lineWidth = 3; ctx.strokeRect(28, 28, W - 56, H - 56);
  // 상단 무지개 아치
  const cols = ['#ff9a9e', '#ffb98a', '#ffe08a', '#b8e6a8', '#a8d8ff', '#b9b4f0', '#e0b0ef'];
  cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(W / 2, 86, 62 - i * 7.5, Math.PI, Math.PI * 2); ctx.stroke(); });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // 제목 — 좌우 64px 이상 여백 확보
  let tfs = 52; ctx.font = `900 ${tfs}px ${FONT}`;
  while (tfs > 38 && ctx.measureText(title).width > W - 200) { tfs -= 2; ctx.font = `900 ${tfs}px ${FONT}`; }
  ctx.fillStyle = '#6b4a3c'; ctx.fillText(title, W / 2, 134);
  ctx.strokeStyle = '#edcfb4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(72, 166); ctx.lineTo(W - 72, 166); ctx.stroke();
  const drawList = (list, x0, colW, heading) => {
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b0795a'; ctx.font = `800 27px ${FONT}`;
    ctx.fillText(heading, x0 + 2, 204);
    list.forEach((it, i) => {
      const ny = 248 + i * 80, dy = ny + 30;
      // 항목 구분 점
      ctx.fillStyle = it.color || '#f0a896';
      ctx.beginPath(); ctx.arc(x0 + 12, ny - 2, 10, 0, Math.PI * 2); ctx.fill();
      // 이름 (한 줄) — 배지 영역을 피해 필요하면 살짝 축소
      const badgeW = it.badge ? 70 : 0;
      const maxNameW = colW - 36 - badgeW - 14;
      let nfs = 27; ctx.font = `800 ${nfs}px ${FONT}`;
      while (nfs > 21 && ctx.measureText(it.name).width > maxNameW) { nfs -= 1; ctx.font = `800 ${nfs}px ${FONT}`; }
      ctx.fillStyle = '#5a4038'; ctx.fillText(it.name, x0 + 36, ny);
      // 설명 (아래 줄) — 넉넉한 줄 간격, 필요하면 축소
      let dfs = 20; ctx.font = `500 ${dfs}px ${FONT}`;
      while (dfs > 15 && ctx.measureText(it.desc || '').width > colW - 36) { dfs -= 1; ctx.font = `500 ${dfs}px ${FONT}`; }
      ctx.fillStyle = '#9a7c6a'; ctx.fillText(it.desc || '', x0 + 36, dy);
      // 관 번호 배지
      if (it.badge) {
        ctx.fillStyle = it.color || '#f0a896';
        roundRect(ctx, x0 + colW - badgeW + 2, ny - 19, badgeW - 6, 34, 11); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `800 20px ${FONT}`; ctx.textAlign = 'center';
        ctx.fillText(it.badge, x0 + colW - badgeW + 2 + (badgeW - 6) / 2, ny - 1); ctx.textAlign = 'left';
      }
      // 은은한 항목 구분선 (마지막 항목 제외)
      if (i < list.length - 1) {
        ctx.strokeStyle = 'rgba(226,180,140,0.28)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x0 + 2, ny + 56); ctx.lineTo(x0 + colW, ny + 56); ctx.stroke();
      }
    });
  };
  drawList(outdoor, 64, 440, '정원 산책');
  drawList(halls, 520, 440, '별빛 추모관 5개관');
  // 열 구분 세로선
  ctx.strokeStyle = 'rgba(226,180,140,0.36)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(512, 186); ctx.lineTo(512, 612); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#a58a7c'; ctx.font = `600 20px ${FONT}`;
  ctx.fillText('구역 이동 버튼으로 어디든 바로 갈 수 있어요', W / 2, 640);
  ctx.restore();
  return canvas;
}

/* ── 갤러리관 벽걸이 작품 (구름 · 무지개 · 별) ── */
export function drawGalleryArt(canvas, variant = 0) {
  const W = 360, H = 440;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const pal = [['#ffe9f0', '#e6e0ff'], ['#e8f6ef', '#fff3e0'], ['#eaf2ff', '#ffe8f4'], ['#fff6dc', '#e9e2ff']][variant % 4];
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const acc = ['#b6a8e8', '#7fbfa0', '#8fb8e8', '#f0b48a'][variant % 4];
  // 부드러운 곡선 아치
  ctx.strokeStyle = acc; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(W / 2, H * 0.72, 110, Math.PI, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.72, 78, Math.PI, Math.PI * 2); ctx.stroke();
  // 구름
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (const [cx, cy, r] of [[W * 0.32, H * 0.7, 26], [W * 0.4, H * 0.64, 34], [W * 0.52, H * 0.68, 30], [W * 0.68, H * 0.71, 24]]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
  // 별
  drawStar(ctx, W * 0.74, H * 0.24, 22, '#ffd76a'); drawStar(ctx, W * 0.24, H * 0.3, 13, 'rgba(255,215,106,0.8)');
  drawHeartShape(ctx, W * 0.52, H * 0.2, 11, 'rgba(255,160,180,0.7)');
  return canvas;
}

export function drawNotesBoard(canvas, notes, title = '보호자들의 위로 한마디', size = 1024) {
  const W = 1024, H = 640;
  const PW = Math.max(400, Math.round(size)), PH = Math.round(PW * H / W);
  canvas.width = PW; canvas.height = PH;
  const ctx = canvas.getContext('2d');
  ctx.save(); ctx.scale(PW / W, PH / H);
  ctx.fillStyle = '#fff6e8'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e8c3a4'; ctx.lineWidth = 14; ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.fillStyle = '#6b4a3c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('💌 ' + title, W / 2, 62);
  ctx.strokeStyle = '#f0d4bc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(90, 96); ctx.lineTo(W - 90, 96); ctx.stroke();
  const list = (notes || []).slice(0, 4);
  list.forEach((n, i) => {
    const y = 128 + i * 124;
    ctx.fillStyle = i % 2 ? 'rgba(255,232,214,0.62)' : 'rgba(240,228,255,0.5)';
    roundRect(ctx, 54, y, W - 108, 104, 22); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#c07a63'; ctx.font = `700 26px ${FONT}`;
    ctx.fillText((n.nick || '보호자') + (n.ago ? ' · ' + n.ago : ''), 82, y + 28);
    ctx.fillStyle = '#5a4038'; ctx.font = `500 27px ${FONT}`;
    wrapText(ctx, n.text || '', 82, y + 68, W - 170, 32, 2);
  });
  if (!list.length) {
    ctx.fillStyle = '#a58a7c'; ctx.font = `600 34px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText('첫 번째 위로 한마디를 남겨 주세요', W / 2, H / 2);
  }
  ctx.restore();
  return canvas;
}
