/* ============================================================
   별빛 무지개다리 — 집사 아바타 (SD 캐릭터)
   걷기 · 들고 걷기 · 올리기(공양) · 손 뻗어 소원등 달기
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp01((p - a) / (b - a));

export function createGuardian(style) {
  const st = style;
  const root = new THREE.Group(); root.name = 'guardian';
  const rig = new THREE.Group(); root.add(rig);

  // 발밑 그림자 (부드러운 원)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 24),
    new THREE.MeshBasicMaterial({ color: 0x4a2f4a, transparent: true, opacity: 0.22, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.035; shadow.renderOrder = 2;
  root.add(shadow);

  const M = {
    skin: new THREE.MeshStandardMaterial({ color: st.skin, roughness: 0.72, emissive: 0x3a1c0e, emissiveIntensity: 0.12 }),
    cardigan: new THREE.MeshStandardMaterial({ color: st.cardigan, roughness: 0.88 }),
    cardiganDark: new THREE.MeshStandardMaterial({ color: st.cardiganDark, roughness: 0.9 }),
    shirt: new THREE.MeshStandardMaterial({ color: st.shirt, roughness: 0.85 }),
    hair: new THREE.MeshStandardMaterial({ color: st.hair, roughness: 0.82 }),
    hairLight: new THREE.MeshStandardMaterial({ color: new THREE.Color(st.hair).lerp(new THREE.Color(0xffffff), 0.18), roughness: 0.82 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x6b6f8a, roughness: 0.9 }),
    shoe: new THREE.MeshStandardMaterial({ color: 0xfff4e8, roughness: 0.7 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x2e211d, roughness: 0.25 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    cheek: new THREE.MeshBasicMaterial({ color: 0xff9b9b, transparent: true, opacity: 0.5, depthWrite: false }),
    mouth: new THREE.MeshBasicMaterial({ color: 0x9a4a44 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffd76a, roughness: 0.3, metalness: 0.5, emissive: 0x6a4408, emissiveIntensity: 0.35 }),
    beret: new THREE.MeshStandardMaterial({ color: 0xe9a0a8, roughness: 0.85 })
  };

  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };

  /* ── 다리 (힙 → 무릎 → 발 2단 관절: 걷기 스윙 + 자연스러운 곱힌 앉기) ── */
  const makeLeg = (sx) => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.125, 0.5, 0); rig.add(hip);
    // 허벅지 (힙 0 → 무릎 -0.25)
    add(hip, new THREE.CylinderGeometry(0.09, 0.084, 0.25, 14), M.pants, 0, -0.125, 0);
    // 무릎 관절
    const knee = new THREE.Group(); knee.position.set(0, -0.25, 0); hip.add(knee);
    // 종아리 (무릎 0 → 발목 -0.25)
    add(knee, new THREE.CylinderGeometry(0.084, 0.082, 0.25, 14), M.pants, 0, -0.125, 0);
    const shoe = add(knee, new THREE.SphereGeometry(0.1, 14, 10), M.shoe, 0, -0.17, 0.045); shoe.scale.set(1.05, 0.72, 1.45);
    add(knee, new THREE.CylinderGeometry(0.1, 0.105, 0.035, 14), M.cardiganDark, 0, -0.215, 0.03).scale.set(1, 1, 1.3);
    return { hip, knee };
  };
  const legL = makeLeg(-1), legR = makeLeg(1);

  /* ── 몸통 ── */
  const body = new THREE.Group(); body.position.y = 0.78; rig.add(body);
  const torso = add(body, new THREE.CylinderGeometry(0.235, 0.3, 0.52, 20), M.cardigan, 0, 0.0, 0);
  torso.scale.z = 0.88;
  add(body, new THREE.SphereGeometry(0.235, 20, 12), M.cardigan, 0, 0.25, 0).scale.set(1, 0.62, 0.88);
  add(body, new THREE.CylinderGeometry(0.3, 0.315, 0.065, 20), M.cardiganDark, 0, -0.26, 0).scale.z = 0.88;
  // 앞 여밈(셔츠) + 단추
  add(body, new THREE.BoxGeometry(0.135, 0.36, 0.05), M.shirt, 0, 0.03, 0.215).rotation.x = -0.06;
  add(body, new THREE.SphereGeometry(0.024, 10, 8), M.cardiganDark, 0, 0.1, 0.255);
  add(body, new THREE.SphereGeometry(0.024, 10, 8), M.cardiganDark, 0, -0.03, 0.262);
  add(body, new THREE.SphereGeometry(0.024, 10, 8), M.cardiganDark, 0, -0.16, 0.262);
  // 옷깃
  const collar = add(body, new THREE.TorusGeometry(0.115, 0.032, 8, 20), M.shirt, 0, 0.235, 0.02);
  collar.rotation.x = Math.PI / 2; collar.scale.z = 0.9;
  // 가슴 별 배지
  const badge = add(body, new THREE.OctahedronGeometry(0.04, 0), M.gold, 0.13, 0.15, 0.23);
  badge.rotation.y = 0.3;

  /* ── 팔 ── */
  const makeArm = (sx) => {
    const g = new THREE.Group(); g.position.set(sx * 0.295, 0.96, 0); rig.add(g);
    add(g, new THREE.CylinderGeometry(0.075, 0.068, 0.3, 12), M.cardigan, 0, -0.15, 0);
    add(g, new THREE.TorusGeometry(0.07, 0.02, 6, 14), M.cardiganDark, 0, -0.3, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.SphereGeometry(0.083, 14, 10), M.skin, 0, -0.35, 0);
    return g;
  };
  const armL = makeArm(-1), armR = makeArm(1);

  /* ── 머리 ── */
  const head = new THREE.Group(); head.position.y = 1.44; rig.add(head);
  add(head, new THREE.CylinderGeometry(0.09, 0.1, 0.1, 12), M.skin, 0, -0.34, 0);
  add(head, new THREE.SphereGeometry(0.36, 28, 20), M.skin, 0, 0, 0);
  // 머리카락 캡
  const cap = add(head, new THREE.SphereGeometry(0.385, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hair, 0, 0.005, -0.01);
  cap.rotation.x = -0.16;
  // 앞머리
  const bangY = 0.165, bangZ = 0.295;
  for (const [bx, by, bz, bs] of [[-0.17, bangY, bangZ - 0.02, 0.095], [-0.05, bangY + 0.02, bangZ + 0.02, 0.1], [0.08, bangY + 0.02, bangZ + 0.01, 0.098], [0.19, bangY - 0.01, bangZ - 0.03, 0.09]]) {
    const b = add(head, new THREE.SphereGeometry(bs, 12, 10), M.hair, bx, by, bz); b.scale.set(1.05, 0.62, 0.55);
  }
  if (st.hairStyle === 'bob') {
    for (const s of [-1, 1]) {
      const side = add(head, new THREE.SphereGeometry(0.16, 14, 12), M.hair, s * 0.3, -0.1, -0.04); side.scale.set(0.62, 1.18, 0.82);
    }
    const back = add(head, new THREE.SphereGeometry(0.34, 16, 14), M.hair, 0, -0.12, -0.1); back.scale.set(1.0, 1.05, 0.62);
  } else if (st.hairStyle === 'bun') {
    add(head, new THREE.SphereGeometry(0.17, 16, 12), M.hair, 0, 0.29, -0.24);
    const tie = add(head, new THREE.TorusGeometry(0.11, 0.028, 8, 16), M.beret, 0, 0.23, -0.23); tie.rotation.x = 0.6;
    for (const s of [-1, 1]) {
      const side = add(head, new THREE.SphereGeometry(0.12, 12, 10), M.hair, s * 0.29, -0.14, -0.02); side.scale.set(0.55, 1.1, 0.8);
    }
  } else if (st.hairStyle === 'beret') {
    const beret = add(head, new THREE.SphereGeometry(0.34, 20, 14), M.beret, 0.03, 0.27, -0.03); beret.scale.set(1.02, 0.42, 1.02); beret.rotation.z = -0.12;
    add(head, new THREE.CylinderGeometry(0.02, 0.025, 0.07, 8), M.beret, 0.05, 0.43, -0.03);
    for (const s of [-1, 1]) {
      const side = add(head, new THREE.SphereGeometry(0.1, 12, 10), M.hair, s * 0.33, -0.06, 0.02); side.scale.set(0.5, 0.85, 0.9);
    }
    const back = add(head, new THREE.SphereGeometry(0.33, 16, 12), M.hair, 0, -0.06, -0.07); back.scale.set(0.95, 0.9, 0.6);
  } else {
    // short
    const back = add(head, new THREE.SphereGeometry(0.34, 16, 12), M.hair, 0, -0.04, -0.06); back.scale.set(1.0, 0.94, 0.7);
  }
  // 별 머리핀
  const pin = add(head, new THREE.OctahedronGeometry(0.045, 0), M.gold, 0.27, 0.2, 0.14);
  pin.rotation.set(0.2, 0.4, 0.3);

  // 얼굴
  const eyeL = add(head, new THREE.SphereGeometry(0.048, 12, 10), M.eye, -0.13, -0.01, 0.325); eyeL.scale.set(0.9, 1.12, 0.7);
  const eyeR = add(head, new THREE.SphereGeometry(0.048, 12, 10), M.eye, 0.13, -0.01, 0.325); eyeR.scale.set(0.9, 1.12, 0.7);
  add(head, new THREE.SphereGeometry(0.016, 8, 6), M.glint, -0.115, 0.02, 0.352);
  add(head, new THREE.SphereGeometry(0.016, 8, 6), M.glint, 0.145, 0.02, 0.352);
  for (const s of [-1, 1]) {
    const ch = add(head, new THREE.CircleGeometry(0.062, 14), M.cheek, s * 0.215, -0.085, 0.288);
    ch.rotation.y = s * 0.65;
  }
  const mouth = add(head, new THREE.TorusGeometry(0.042, 0.012, 8, 14, Math.PI), M.mouth, 0, -0.075, 0.345);
  mouth.rotation.z = Math.PI;

  /* ── 들고 다니는 소품 자리 ── */
  const holder = new THREE.Group(); holder.position.set(0, 0.72, 0.34); rig.add(holder); holder.visible = false;

  let carrying = false;
  let action = null;       // { name, t, dur, cb, fired }
  let walkPhase = 0, walkAmt = 0;
  let blinkT = 0;
  let sitting = false, sitBlend = 0;
  let sitCfg = { mode: 'chair', seatH: 0.5, forward: 0.06 }; // 의자형(다리를 곱혀 내리기) / 좌식형(방석·평상)

  function setCarrying(prop) {
    while (holder.children.length) holder.remove(holder.children[0]);
    if (prop) { holder.add(prop); holder.visible = true; carrying = true; }
    else { holder.visible = false; carrying = false; }
  }
  function play(name, dur, { cb = null } = {}) {
    action = { name, t: 0, dur, cb, fired: false };
  }
  function isBusy() { return !!action; }
  function getAction() { return action ? action.name : null; }
  function setSit(v, cfg = null) {
    sitting = !!v;
    if (cfg) sitCfg = Object.assign({ mode: 'chair', seatH: 0.5, forward: 0.06 }, cfg);
  }
  function isSitting() { return sitting; }

  function update(dt, time, speed = 0) {
    const moving = speed > 0.05 && !action;
    walkAmt += ((moving ? Math.min(1, speed / 2.8) : 0) - walkAmt) * Math.min(1, dt * 10);
    if (moving) walkPhase += dt * (4.0 + speed * 1.45);
    const sw = Math.sin(walkPhase) * 0.72 * walkAmt;

    let legLx = sw, legRx = -sw, legLz = 0, legRz = 0;
    // 걷는 중 뒤로 가는 다리는 무릎을 자연스럽게 굽힌다
    let kneeLx = Math.max(0, -Math.sin(walkPhase - 0.4)) * 0.55 * walkAmt;
    let kneeRx = Math.max(0, Math.sin(walkPhase - 0.4)) * 0.55 * walkAmt;
    let armLx = -sw * 0.85, armRx = sw * 0.85;
    let armLz = 0.13, armRz = -0.13;
    let bodyX = 0.045 * walkAmt, bodyZ = Math.sin(walkPhase) * 0.03 * walkAmt, bodyY = 0;
    let rigY = Math.abs(Math.sin(walkPhase)) * 0.048 * walkAmt + Math.sin(time * 1.9) * 0.008;
    let rigZ = 0;
    let headX = Math.sin(time * 1.1) * 0.02, headY = Math.sin(time * 0.55) * 0.1 * (1 - walkAmt), headZ = 0;

    if (carrying && !action) {
      armLx = -1.28 + Math.sin(time * 2.1) * 0.035;
      armRx = -1.28 - Math.sin(time * 2.1) * 0.035;
      armLz = -0.06; armRz = 0.06;
    }

    if (action) {
      action.t += dt;
      const p = clamp01(action.t / action.dur);
      if (action.name === 'offer') {
        if (p < 0.22) {
          const k = easeInOut(p / 0.22);
          armLx = lerp(carrying ? -1.28 : -0.1, -1.85, k); armRx = lerp(carrying ? -1.28 : -0.1, -1.85, k);
          armLz = -0.05; armRz = 0.05;
          rigY += 0.04 * Math.sin(k * Math.PI);
        } else if (p < 0.5) {
          const k = easeInOut(seg(p, 0.22, 0.5));
          armLx = lerp(-1.85, -0.95, k); armRx = lerp(-1.85, -0.95, k);
          armLz = -0.08; armRz = 0.08;
          bodyX = 0.42 * k; rigY -= 0.05 * k; headX = 0.16 * k;
          legLx = -0.12 * k; legRx = -0.12 * k;
        } else if (p < 0.82) {
          armLx = -0.95; armRx = -0.95; armLz = -0.08; armRz = 0.08;
          bodyX = 0.42 + Math.sin(time * 3) * 0.015; rigY -= 0.05; headX = 0.16;
          legLx = -0.12; legRx = -0.12;
        } else {
          const k = easeInOut(seg(p, 0.82, 1));
          armLx = lerp(-0.95, 0, k); armRx = lerp(-0.95, 0, k);
          armLz = lerp(-0.08, 0.13, k); armRz = lerp(0.08, -0.13, k);
          bodyX = 0.42 * (1 - k); rigY -= 0.05 * (1 - k); headX = 0.16 * (1 - k);
          legLx = -0.12 * (1 - k); legRx = -0.12 * (1 - k);
        }
        if (!action.fired && p >= 0.46) { action.fired = true; if (action.cb) action.cb(); }
      } else if (action.name === 'reachUp') {
        if (p < 0.28) {
          const k = easeOut(p / 0.28);
          armRx = lerp(0, -2.72, k); armRz = 0.12 * k; armLx = -0.25 * k; armLz = 0.2;
          bodyX = -0.1 * k; headX = -0.28 * k; rigY += 0.09 * Math.sin(Math.min(1, p / 0.28) * Math.PI) * k;
        } else if (p < 0.75) {
          armRx = -2.72 + Math.sin(time * 6) * 0.05; armRz = 0.12; armLx = -0.25; armLz = 0.2;
          bodyX = -0.1; headX = -0.28;
        } else {
          const k = easeInOut(seg(p, 0.75, 1));
          armRx = lerp(-2.72, 0, k); armRz = lerp(0.12, -0.13, k); armLx = lerp(-0.25, 0, k); armLz = lerp(0.2, 0.13, k);
          bodyX = -0.1 * (1 - k); headX = -0.28 * (1 - k);
        }
        if (!action.fired && p >= 0.42) { action.fired = true; if (action.cb) action.cb(); }
      }
      if (action.t >= action.dur) action = null;
    }

    // 앉아있기 포즈 — 엉덩이(힙 관절)를 좌판 윗면에 정확히 얹고, 허벅지·무릎·종아리를 굽힌다
    // chair: 허벅지를 앞으로 편 뒤 무릎을 굽혀 종아리를 아래로 / floor: 방석·평상에 좌식(가부좌 느낌)
    sitBlend += ((sitting && !action ? 1 : 0) - sitBlend) * Math.min(1, dt * 7.5);
    if (sitBlend > 0.001) {
      const b = easeInOut(clamp01(sitBlend));
      const isFloor = sitCfg.mode === 'floor';
      const hipY = sitCfg.seatH + (isFloor ? 0.095 : 0.085); // 좌판 위에 허벅지 두께만큼 얹힌 힙 높이
      const tRigY = hipY - 0.50 + Math.sin(time * 1.6) * 0.004;
      legLx = lerp(legLx, isFloor ? -1.50 : -1.44, b); legRx = lerp(legRx, isFloor ? -1.50 : -1.44, b);
      kneeLx = lerp(kneeLx, isFloor ? 2.90 : 1.38, b); kneeRx = lerp(kneeRx, isFloor ? 2.90 : 1.38, b);
      legLz = lerp(legLz, isFloor ? -0.56 : -0.02, b); legRz = lerp(legRz, isFloor ? 0.56 : 0.02, b);
      armLx = lerp(armLx, isFloor ? -0.52 : -0.36, b); armRx = lerp(armRx, isFloor ? -0.52 : -0.36, b);
      armLz = lerp(armLz, 0.20, b); armRz = lerp(armRz, -0.20, b);
      bodyX = lerp(bodyX, isFloor ? 0.03 : -0.045, b); bodyZ = lerp(bodyZ, 0, b);
      rigY = lerp(rigY, tRigY, b);
      rigZ = lerp(rigZ, isFloor ? 0 : (sitCfg.forward || 0), b); // 등받이와 몸통이 겹치지 않게 앞으로 살짝
      headX = lerp(headX, 0.05 + Math.sin(time * 0.9) * 0.015, b); headY = lerp(headY, 0, b); headZ = Math.sin(time * 0.4) * 0.025 * b;
    }

    // 적용
    legL.hip.rotation.x = legLx; legR.hip.rotation.x = legRx;
    legL.hip.rotation.z = legLz; legR.hip.rotation.z = legRz;
    legL.knee.rotation.x = kneeLx; legR.knee.rotation.x = kneeRx;
    armL.rotation.x = armLx; armR.rotation.x = armRx;
    armL.rotation.z = armLz; armR.rotation.z = armRz;
    body.rotation.x = bodyX; body.rotation.z = bodyZ;
    rig.position.y = rigY; rig.position.z = rigZ;
    head.rotation.x = headX; head.rotation.y = headY; head.rotation.z = headZ;
    // 눈 깜빡임
    blinkT += dt;
    const bl = (blinkT % 4.1) < 0.13 ? 0.12 : 1;
    eyeL.scale.y = 1.12 * bl; eyeR.scale.y = 1.12 * bl;
  }

  return { group: root, rig, shadow, holder, play, isBusy, getAction, setCarrying, setSit, isSitting, update, get carrying() { return carrying; } };
}
