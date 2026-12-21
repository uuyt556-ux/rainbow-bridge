/* ============================================================
   별빛 무지개다리 — 빛 텍스처 · 파티클 (꽃잎 · 별빛 · 하트 · 반딧불)
   ※ 좁은 빛 텍스처는 밉맵을 끄고 LinearFilter를 쓴다
     (멀리서 비스듬히 볼 때 밉맵 평균에 알파가 흐려져 사라지는 것 방지)
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';

export function noMip(tex) {
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return noMip(t);
}

export function makeGlowTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.26)');
    g.addColorStop(0.78, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

export function makeDotTexture() {
  return canvasTex(32, 32, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

export function makeStarTexture() {
  return canvasTex(64, 64, (ctx, w, h) => {
    const cx = w / 2, cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 === 0 ? 25 : 11;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  });
}

export function makePetalTexture() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.bezierCurveTo(54, 12, 58, 38, 32, 58);
    ctx.bezierCurveTo(6, 38, 10, 12, 32, 6);
    ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.ellipse(32, 44, 3, 10, 0, 0, Math.PI * 2); ctx.fill();
  });
}

export function makeHeartTexture() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    const x = 32, y = 34, s = 20;
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.7, y - s * 1.25, x, y - s * 0.42);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.25, x + s * 1.5, y - s * 0.2, x, y + s * 0.9);
    ctx.closePath(); ctx.fill();
  });
}

export function makeRingTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.30, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.72, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.86, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

/* ── GPU Points 파티클 풀 (가볍게 수백 개) ── */
export class ParticlePool {
  constructor(scene, texture, { max = 80, blending = THREE.AdditiveBlending, gravity = -0.3, drag = 0.5, swirl = 0.6, scale = 900 } = {}) {
    this.max = max;
    this.gravity = gravity; this.drag = drag; this.swirl = swirl;
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.life = new Float32Array(max);
    this.full = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    this.phase = new Float32Array(max);
    this.cursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: texture }, uScale: { value: scale } },
      vertexShader: `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        varying vec3 vColor; varying float vAlpha; uniform float uScale;
        void main(){ vColor = aColor; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D uMap; varying vec3 vColor; varying float vAlpha;
        void main(){ vec4 t = texture2D(uMap, gl_PointCoord); if (t.a * vAlpha < 0.01) discard;
          gl_FragColor = vec4(vColor * t.rgb, t.a * vAlpha); }`,
      transparent: true, depthWrite: false, blending
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    scene.add(this.points);
  }
  setScale(s) { this.mat.uniforms.uScale.value = s; }
  spawn(x, y, z, vx, vy, vz, colorHex, size, life) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    const c = new THREE.Color(colorHex);
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.baseSize[i] = size; this.size[i] = size;
    this.life[i] = life; this.full[i] = life; this.alpha[i] = 1;
    this.phase[i] = Math.random() * Math.PI * 2;
  }
  burst(origin, { count = 26, colors = [0xffffff], speed = 1.0, spread = 1.0, up = 1.6, size = 0.16, life = 2.6, radius = 0.25 } = {}) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const rr = Math.random() * radius;
      const sp = (0.35 + Math.random() * 0.9) * speed * spread;
      this.spawn(
        origin.x + Math.cos(a) * rr, origin.y + Math.random() * 0.15, origin.z + Math.sin(a) * rr,
        Math.cos(a) * sp, up * (0.55 + Math.random() * 0.75), Math.sin(a) * sp,
        colors[Math.floor(Math.random() * colors.length)],
        size * (0.7 + Math.random() * 0.7), life * (0.7 + Math.random() * 0.5)
      );
    }
  }
  update(dt, time = 0) {
    const { pos, vel, size, alpha, life, full, baseSize, phase, max, drag, gravity, swirl } = this;
    let any = false;
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) { if (alpha[i] !== 0) { alpha[i] = 0; size[i] = 0; any = true; } continue; }
      any = true;
      life[i] -= dt;
      const t = Math.max(0, life[i] / full[i]);
      const i3 = i * 3;
      // 공기저항 + 소용돌이 + 중력
      vel[i3] *= Math.max(0, 1 - drag * dt);
      vel[i3 + 2] *= Math.max(0, 1 - drag * dt);
      vel[i3 + 1] = vel[i3 + 1] * Math.max(0, 1 - drag * 0.45 * dt) + gravity * dt;
      pos[i3] += (vel[i3] + Math.sin(time * 1.7 + phase[i]) * swirl * 0.35) * dt;
      pos[i3 + 1] += vel[i3 + 1] * dt;
      pos[i3 + 2] += (vel[i3 + 2] + Math.cos(time * 1.3 + phase[i]) * swirl * 0.35) * dt;
      // 페이드: 나타남(0.12) → 유지 → 사라짐
      const fadeIn = Math.min(1, (1 - t) * 8 + 0.15);
      alpha[i] = Math.min(1, fadeIn) * (t < 0.35 ? t / 0.35 : 1);
      size[i] = baseSize[i] * (0.7 + 0.3 * Math.min(1, t * 2.2));
      if (life[i] <= 0) { alpha[i] = 0; size[i] = 0; }
    }
    if (any) {
      const g = this.points.geometry;
      g.attributes.position.needsUpdate = true;
      g.attributes.aSize.needsUpdate = true;
      g.attributes.aAlpha.needsUpdate = true;
      g.attributes.aColor.needsUpdate = true;
    }
  }
}
