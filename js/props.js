/* ============================================================
   별빛 무지개다리 — 3D 공양 · 용품 소품 (v1.2.4)
   꽃: 데이지·튤립·국화·해바라기·무지개 꽃다발
   간식: 뼈다귀 쿠키·사료 그릇·연어 츄르·참치캔·고구마/치즈·생일 케이크·수제 간식 세트
   꾸미기: 미니 촛불·리본·뼈다귀 장난감·애착 공·방석/담요·별빛 등불·곰인형·스노우볼
   바닥(y=0)이 바닥면에 닿도록 만든다. 아바타가 들고 가거나 제단·추모칸에 놓인다.
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';

export function makeGlowSprite(glowTex, colorHex = 0xffffff, scale = 1, opacity = 0.8) {
  const mat = new THREE.SpriteMaterial({
    map: glowTex, color: colorHex, transparent: true, opacity,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  sp.renderOrder = 15;
  return sp;
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...opts });
const add = (parent, geo, m, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); parent.add(mesh); return mesh;
};

const ALIAS = { flower: 'daisy', snack: 'foodbowl', toy: 'bone' };

/* v1.2.4 — 선반 안착 계산용: 스프라이트(발광 글로우)를 제외한 메시만의 경계 상자.
   item을 (위치 0·스케일 1)로 둔 뒤 회전만 반영한 상태에서 호출하면, 부모(추모칸 그룹) 기준 치수를 돌려준다. */
export function meshBoundsInParent(obj) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  obj.traverse((q) => {
    if (!q.isMesh || !q.geometry) return;
    if (!q.geometry.boundingBox) q.geometry.computeBoundingBox();
    tmp.copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld);
    box.union(tmp);
  });
  if (box.isEmpty()) box.set(new THREE.Vector3(-0.08, 0, -0.08), new THREE.Vector3(0.08, 0.16, 0.08));
  return box;
}

/* v1.2.4 — 실측 치수로 선반 슬롯에 맞추기 위한 피팅 정보(회전 반영) */
export function fitToSlot(item, rotY, base) {
  item.rotation.set(0, rotY || 0, 0); item.position.set(0, 0, 0); item.scale.setScalar(1);
  const bb = meshBoundsInParent(item);
  return {
    item, bb, base: base != null ? base : 1,
    bw: bb.max.x - bb.min.x, bd: bb.max.z - bb.min.z,
    bcx: (bb.min.x + bb.max.x) / 2, bcz: (bb.min.z + bb.max.z) / 2
  };
}

function daisyHead(parent, x, y, z, r, petalM, centerM, low) {
  const head = new THREE.Group(); head.position.set(x, y, z); parent.add(head);
  const n = low ? 7 : 10;
  for (let p = 0; p < n; p++) {
    const a = (p / n) * Math.PI * 2;
    const petal = add(head, new THREE.SphereGeometry(r, low ? 4 : 6, low ? 3 : 5), petalM, Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95);
    petal.scale.set(1, 0.32, 0.46); petal.rotation.y = -a;
  }
  add(head, new THREE.SphereGeometry(r * 0.52, low ? 5 : 8, low ? 4 : 6), centerM, 0, 0.012, 0).scale.y = 0.5;
  return head;
}

export function createProp(kindRaw, { glowTex, low = false } = {}) {
  const kind = ALIAS[kindRaw] || kindRaw;
  const g = new THREE.Group();
  g.name = 'prop-' + kind;
  const glows = [];
  const seg = low ? 8 : 14;
  const stemM = mat(0x6fae72, { roughness: 0.8 });
  const leafM = mat(0x7cc081, { roughness: 0.8, side: THREE.DoubleSide });

  if (kind === 'daisy') {
    // 데이지 꽃다발 — 크림 랩 + 하얀 데이지
    const paper = mat(0xffe9da, { roughness: 0.85 });
    const paper2 = mat(0xffcdc2, { roughness: 0.85 });
    const wrap = add(g, new THREE.CylinderGeometry(0.2, 0.075, 0.3, seg, 1, true), paper, 0, 0.16, 0);
    wrap.material = paper.clone(); wrap.material.side = THREE.DoubleSide;
    add(g, new THREE.TorusGeometry(0.195, 0.022, 6, seg), paper2, 0, 0.31, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.TorusGeometry(0.13, 0.028, 6, seg), paper2, 0, 0.24, 0).rotation.x = Math.PI / 2;
    const petalM = mat(0xffffff, { roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.08 });
    const centerM = mat(0xffd23f, { roughness: 0.55, emissive: 0xc98a10, emissiveIntensity: 0.35 });
    const heads = [[0, 0.47, 0, 0.075], [-0.11, 0.43, 0.06, 0.062], [0.11, 0.43, 0.05, 0.062], [0.04, 0.45, -0.1, 0.06], [-0.05, 0.41, -0.09, 0.058], [0.02, 0.51, 0.08, 0.055], [-0.07, 0.47, 0.11, 0.052]];
    heads.forEach(([hx, hy, hz, r], i) => {
      daisyHead(g, hx, hy, hz, r, petalM, centerM, low).rotation.set((i % 2 ? 0.5 : -0.3), i, (i % 3 - 1) * 0.4);
      const st = add(g, new THREE.CylinderGeometry(0.007, 0.009, hy - 0.15, 4), stemM, hx * 0.7, (hy - 0.15) / 2 + 0.12, hz * 0.7);
      st.rotation.z = -hx * 0.6;
    });
    for (const s of [-1, 1]) { const lf = add(g, new THREE.CircleGeometry(0.085, 8), leafM, s * 0.2, 0.3, 0.02); lf.rotation.set(-0.7, s * 0.5, s * 0.7); }
  } else if (kind === 'chrysanthemum') {
    // 국화 꽃다발 — 하양·연노랑 국화 송이
    const paper = mat(0xf7efe2, { roughness: 0.85 });
    const wrap = add(g, new THREE.CylinderGeometry(0.19, 0.07, 0.3, seg, 1, true), paper, 0, 0.16, 0);
    wrap.material = paper.clone(); wrap.material.side = THREE.DoubleSide;
    add(g, new THREE.TorusGeometry(0.185, 0.022, 6, seg), mat(0xd9c9a8, { roughness: 0.85 }), 0, 0.31, 0).rotation.x = Math.PI / 2;
    const cols = [0xfffdf4, 0xfff3c2, 0xfff7e0, 0xffe8a8];
    const blooms = [[0, 0.44, 0, 0.105], [-0.115, 0.4, 0.05, 0.088], [0.11, 0.4, 0.04, 0.088], [0.03, 0.42, -0.1, 0.082], [-0.06, 0.4, -0.08, 0.075]];
    blooms.forEach(([hx, hy, hz, r], i) => {
      const head = new THREE.Group(); head.position.set(hx, hy, hz); g.add(head);
      const pm = mat(cols[i % cols.length], { roughness: 0.7, emissive: cols[i % cols.length], emissiveIntensity: 0.1 });
      // 겹겹 꽃잎: 구 여러 겹
      add(head, new THREE.IcosahedronGeometry(r, 1), pm, 0, 0, 0).scale.set(1, 0.8, 1);
      const ring = add(head, new THREE.TorusGeometry(r * 0.92, r * 0.42, 5, low ? 6 : 9), pm, 0, 0.0, 0); ring.rotation.x = Math.PI / 2;
      add(head, new THREE.SphereGeometry(r * 0.42, 6, 5), mat(0xffe08a, { roughness: 0.6 }), 0, r * 0.34, 0);
      add(g, new THREE.CylinderGeometry(0.008, 0.01, hy - 0.15, 4), stemM, hx * 0.7, (hy - 0.15) / 2 + 0.12, hz * 0.7).rotation.z = -hx * 0.6;
    });
    for (const s of [-1, 1]) { const lf = add(g, new THREE.CircleGeometry(0.1, 8), leafM, s * 0.21, 0.3, 0.02); lf.rotation.set(-0.7, s * 0.5, s * 0.7); }
  } else if (kind === 'foodbowl') {
    // 사료 그릇 (노란 그릇에 가득 담긴 사료)
    const bowlM = mat(0xffcf6a, { roughness: 0.35 });
    add(g, new THREE.CylinderGeometry(0.21, 0.125, 0.13, seg, 1, true), bowlM, 0, 0.075, 0).material.side = THREE.DoubleSide;
    add(g, new THREE.CylinderGeometry(0.125, 0.125, 0.02, seg), bowlM, 0, 0.012, 0);
    add(g, new THREE.TorusGeometry(0.21, 0.022, 6, seg), mat(0xfff2d8, { roughness: 0.4 }), 0, 0.14, 0).rotation.x = Math.PI / 2;
    const foodM = mat(0x9a6438, { roughness: 0.85 }), foodD = mat(0x7d4e2a, { roughness: 0.85 }), foodL = mat(0xb67d4a, { roughness: 0.85 });
    add(g, new THREE.SphereGeometry(0.165, seg, low ? 5 : 8), foodM, 0, 0.12, 0).scale.y = 0.42;
    const treats = [[0, 0.18, 0], [-0.08, 0.175, 0.04], [0.08, 0.175, 0.035], [0.02, 0.175, -0.08], [-0.06, 0.175, -0.06], [0.07, 0.18, -0.05], [-0.1, 0.165, -0.01], [0.0, 0.2, 0.02], [0.03, 0.19, 0.08], [-0.05, 0.19, 0.085]];
    treats.forEach(([x, y, z], i) => add(g, new THREE.SphereGeometry(0.042 + (i % 3) * 0.006, low ? 5 : 7, low ? 4 : 5), [foodM, foodD, foodL][i % 3], x, y, z));
  } else if (kind === 'snackpack') {
    // 육포 · 츄르 · 캔 간식 한 상
    const trayM = mat(0xd9b68c, { roughness: 0.85 });
    add(g, new THREE.BoxGeometry(0.34, 0.025, 0.24), trayM, 0, 0.013, 0);
    const rimM = mat(0xc49a6c, { roughness: 0.85 });
    for (const s of [-1, 1]) { add(g, new THREE.BoxGeometry(0.34, 0.05, 0.018), rimM, 0, 0.035, s * 0.115); add(g, new THREE.BoxGeometry(0.018, 0.05, 0.24), rimM, s * 0.165, 0.035, 0); }
    // 캔 (빨간 라벨)
    const can = new THREE.Group(); can.position.set(-0.095, 0.025, -0.035); g.add(can);
    add(can, new THREE.CylinderGeometry(0.058, 0.058, 0.085, seg), mat(0xd94f4f, { roughness: 0.35, metalness: 0.2 }), 0, 0.045, 0);
    add(can, new THREE.CylinderGeometry(0.06, 0.06, 0.012, seg), mat(0xfff4e2, { roughness: 0.3, metalness: 0.5 }), 0, 0.094, 0);
    add(can, new THREE.CylinderGeometry(0.06, 0.06, 0.03, seg), mat(0xffe9d2, { roughness: 0.4 }), 0, 0.05, 0);
    // 츄르 (하얀 스틱 2개)
    const churuM = mat(0xfff7ec, { roughness: 0.5 });
    for (const [cx, cz, rz] of [[0.075, 0.05, 0.2], [0.115, -0.02, -0.5]]) {
      const st = add(g, new THREE.CylinderGeometry(0.018, 0.021, 0.19, 8), churuM, cx, 0.048, cz); st.rotation.set(Math.PI / 2 - 0.12, 0, rz);
      add(g, new THREE.CylinderGeometry(0.022, 0.022, 0.035, 8), mat(0xff9fb8, { roughness: 0.5 }), cx + Math.sin(rz) * 0.095, 0.05, cz + Math.cos(rz) * 0.095).rotation.copy(st.rotation);
    }
    // 육포 스트립
    const jerkyM = mat(0xa85f30, { roughness: 0.85 }), jerkyL = mat(0xc27a44, { roughness: 0.85 });
    [[-0.02, 0.05, 0.06, 0.3], [0.03, 0.06, 0.055, -0.25], [-0.05, 0.065, 0.05, 0.9]].forEach(([jx, jy, jz, ry], i) => {
      add(g, new THREE.BoxGeometry(0.15, 0.016, 0.04), i % 2 ? jerkyL : jerkyM, jx, jy, jz).rotation.y = ry;
    });
    // 작은 뼈 쿠키
    add(g, new THREE.SphereGeometry(0.034, 6, 5), mat(0xf3d9a8, { roughness: 0.8 }), -0.02, 0.09, -0.07).scale.set(1.4, 0.5, 1);
  } else if (kind === 'sweetpotato') {
    // 고구마 · 치즈 깍둑 한 접시
    add(g, new THREE.CylinderGeometry(0.17, 0.15, 0.022, seg), mat(0xfff3e2, { roughness: 0.5 }), 0, 0.012, 0);
    const sp1 = add(g, new THREE.SphereGeometry(0.068, seg, low ? 6 : 8), mat(0x9c4d74, { roughness: 0.75 }), -0.06, 0.085, -0.02); sp1.scale.set(1.85, 0.85, 0.9); sp1.rotation.y = 0.5;
    const sp2 = add(g, new THREE.SphereGeometry(0.06, seg, low ? 6 : 8), mat(0xb06288, { roughness: 0.75 }), -0.02, 0.075, 0.07); sp2.scale.set(1.7, 0.85, 0.9); sp2.rotation.y = -0.4;
    const cheeseM = mat(0xffe07a, { roughness: 0.55, emissive: 0x8a6a10, emissiveIntensity: 0.1 });
    [[0.09, 0.05, -0.06, 0.3], [0.115, 0.05, 0.01, -0.2], [0.075, 0.05, 0.05, 0.6], [0.06, 0.1, -0.01, 0.1]].forEach(([cx, cy, cz, ry]) => {
      add(g, new THREE.BoxGeometry(0.05, 0.05, 0.05), cheeseM, cx, cy, cz).rotation.y = ry;
    });
  } else if (kind === 'bone') {
    // 빨간 뼈다귀 장난감 (흰 점무늬)
    const redM = mat(0xe8576a, { roughness: 0.55, emissive: 0x7a1a28, emissiveIntensity: 0.16 });
    const bar = add(g, new THREE.CylinderGeometry(0.052, 0.052, 0.26, seg), redM, 0, 0.095, 0); bar.rotation.z = Math.PI / 2;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const knob = add(g, new THREE.SphereGeometry(0.068, seg, low ? 6 : 9), redM, sx * 0.14, 0.095 + sy * 0.045, 0);
      knob.scale.set(1, 1, 0.9);
    }
    const dotM = mat(0xffffff, { roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.1 });
    [[-0.07, 0.16, 0.045], [0.0, 0.17, 0.05], [0.07, 0.16, 0.045], [-0.035, 0.055, 0.05], [0.04, 0.055, 0.05], [-0.17, 0.14, 0.04], [0.17, 0.14, 0.04], [0, 0.14, -0.05], [0.09, 0.06, -0.045]].forEach(([x, y, z]) => add(g, new THREE.SphereGeometry(0.017, 6, 5), dotM, x, y, z));
  } else if (kind === 'cushion') {
    // 폭신한 방석 + 접어 둔 담요
    const cushionM = mat(0xfffaf2, { roughness: 1, emissive: 0xffe9d2, emissiveIntensity: 0.08 });
    add(g, new THREE.SphereGeometry(0.18, seg, low ? 6 : 10), cushionM, 0, 0.09, 0).scale.set(1.35, 0.5, 1.08);
    add(g, new THREE.TorusGeometry(0.155, 0.028, 6, seg), mat(0xffe8dc, { roughness: 0.95 }), 0, 0.128, 0).rotation.x = Math.PI / 2;
    // 접힌 담요 (분홍)
    const blanketM = mat(0xffb7c9, { roughness: 0.95 });
    const b1 = add(g, new THREE.BoxGeometry(0.2, 0.055, 0.17), blanketM, 0.02, 0.21, 0.02); b1.rotation.y = 0.15;
    const b2 = add(g, new THREE.BoxGeometry(0.17, 0.045, 0.14), mat(0xffc9d8, { roughness: 0.95 }), 0.03, 0.255, 0.02); b2.rotation.y = -0.08;
  } else if (kind === 'lantern') {
    const cream = mat(0xfff0d8, { roughness: 0.55 });
    add(g, new THREE.CylinderGeometry(0.13, 0.16, 0.045, seg), cream, 0, 0.022, 0);
    add(g, new THREE.CylinderGeometry(0.09, 0.13, 0.035, seg), cream, 0, 0.065, 0);
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c0, emissive: 0xffc66a, emissiveIntensity: 1.25, roughness: 0.5, transparent: true, opacity: 0.96
    });
    glowMat.userData.lanternBase = 1.25;
    const body = add(g, new THREE.SphereGeometry(0.16, seg, low ? 8 : 12), glowMat, 0, 0.23, 0); body.scale.set(1, 1.12, 1);
    const gold = mat(0xffd47a, { roughness: 0.35, metalness: 0.45, emissive: 0x7a5210, emissiveIntensity: 0.4 });
    for (const y of [0.17, 0.23, 0.29]) add(g, new THREE.TorusGeometry(0.152 - Math.abs(y - 0.23) * 0.35, 0.006, 5, seg), gold, 0, y, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.CylinderGeometry(0.07, 0.095, 0.04, seg), gold, 0, 0.405, 0);
    const starTop = add(g, new THREE.OctahedronGeometry(0.055, 0), mat(0xffe08a, { emissive: 0xffc24a, emissiveIntensity: 1.1, roughness: 0.4 }), 0, 0.47, 0);
    starTop.rotation.y = Math.PI / 4;
    add(g, new THREE.TorusGeometry(0.075, 0.008, 5, 14, Math.PI), gold, 0, 0.485, 0);
    add(g, new THREE.CylinderGeometry(0.012, 0.022, 0.12, 6), mat(0xff9fb2, { roughness: 0.8 }), 0, -0.045, 0);
    if (glowTex) {
      const sp = makeGlowSprite(glowTex, 0xffd27a, 1.0, 0.85); sp.position.set(0, 0.23, 0); g.add(sp);
      glows.push({ sprite: sp, base: 1.0 });
    }
  } else if (kind === 'tulip') {
    // 파스텔 튤립 꽃다발 — 유리 꽃병에 튤립 세 송이
    const jarM = new THREE.MeshStandardMaterial({ color: 0xd9eef8, roughness: 0.15, transparent: true, opacity: 0.6 });
    add(g, new THREE.CylinderGeometry(0.085, 0.075, 0.17, seg, 1, true), jarM, 0, 0.085, 0).material.side = THREE.DoubleSide;
    add(g, new THREE.CylinderGeometry(0.075, 0.075, 0.02, seg), jarM, 0, 0.01, 0);
    add(g, new THREE.TorusGeometry(0.085, 0.012, 5, seg), mat(0xbfe0ef, { roughness: 0.25 }), 0, 0.17, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.CylinderGeometry(0.078, 0.078, 0.05, seg), mat(0xbfe0ef, { roughness: 0.2, transparent: true, opacity: 0.5 }), 0, 0.045, 0);
    const cols = [0xff9fc0, 0xc4a5f2, 0xffe08a];
    const pos = [[-0.06, 0.36, 0.01], [0.065, 0.33, 0.02], [0.0, 0.42, -0.015]];
    pos.forEach(([x, y, z], i) => {
      const m = mat(cols[i], { roughness: 0.55, emissive: cols[i], emissiveIntensity: 0.14 });
      add(g, new THREE.CylinderGeometry(0.009, 0.012, y - 0.1, 5), stemM, x * 0.55, 0.12 + (y - 0.12) / 2, z * 0.5).rotation.z = -x * 1.1;
      const head = add(g, new THREE.SphereGeometry(0.062, low ? 6 : 9, low ? 5 : 8), m, x, y, z); head.scale.set(0.82, 1.25, 0.82);
      add(g, new THREE.SphereGeometry(0.034, 5, 4), m, x - 0.03, y + 0.03, z + 0.02).scale.set(0.7, 1.2, 0.6);
      add(g, new THREE.SphereGeometry(0.034, 5, 4), m, x + 0.03, y + 0.03, z + 0.02).scale.set(0.7, 1.2, 0.6);
    });
    for (const s of [-1, 1]) { const lf = add(g, new THREE.CircleGeometry(0.075, 8), leafM, s * 0.1, 0.23, 0.02); lf.rotation.set(-0.5, s * 0.4, s * 0.8); }
  } else if (kind === 'sunflower') {
    // 해바라기 꽃다발 — 크림 화분에 해바라기 세 송이
    const potM = mat(0xfff0dc, { roughness: 0.7 });
    add(g, new THREE.CylinderGeometry(0.105, 0.08, 0.15, seg), potM, 0, 0.075, 0);
    add(g, new THREE.TorusGeometry(0.105, 0.016, 5, seg), mat(0xffd9b8, { roughness: 0.6 }), 0, 0.15, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.02, seg), mat(0x6d5340, { roughness: 1 }), 0, 0.145, 0);
    const petalM = mat(0xffd23f, { roughness: 0.55, emissive: 0xc98a10, emissiveIntensity: 0.28 });
    const centerM = mat(0x8a5a2a, { roughness: 0.8 });
    const heads = [[0, 0.42, 0.02, 0.1], [-0.12, 0.35, 0.05, 0.082], [0.12, 0.36, 0.04, 0.082]];
    heads.forEach(([hx, hy, hz, r], i) => {
      add(g, new THREE.CylinderGeometry(0.01, 0.014, hy - 0.14, 5), stemM, hx * 0.65, 0.15 + (hy - 0.15) / 2, hz * 0.5).rotation.z = -hx * 1.1;
      const h = daisyHead(g, hx, hy, hz, r, petalM, centerM, low);
      h.rotation.set(-0.45, i * 0.5, 0);
    });
    for (const s of [-1, 1]) { const lf = add(g, new THREE.CircleGeometry(0.07, 8), leafM, s * 0.13, 0.25, 0.03); lf.rotation.set(-0.6, s * 0.5, s * 0.7); }
  } else if (kind === 'rainbow') {
    // 무지개 꽃다발 — 크림 랩에 일곱 빛깔 꽃 송이
    const paper = mat(0xfff4e6, { roughness: 0.85 });
    const wrap = add(g, new THREE.CylinderGeometry(0.17, 0.075, 0.26, seg, 1, true), paper, 0, 0.14, 0);
    wrap.material = paper.clone(); wrap.material.side = THREE.DoubleSide;
    add(g, new THREE.TorusGeometry(0.168, 0.02, 6, seg), mat(0xffd9c8, { roughness: 0.85 }), 0, 0.27, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.TorusGeometry(0.11, 0.024, 6, seg), mat(0xffe3d4, { roughness: 0.85 }), 0, 0.2, 0).rotation.x = Math.PI / 2;
    const cols = [0xff7f8f, 0xffa55c, 0xffd95c, 0x8fdd8b, 0x7cc8f5, 0x9a9cf2, 0xc79bf2];
    const centerM = mat(0xfff6d8, { roughness: 0.6, emissive: 0xffe9a8, emissiveIntensity: 0.3 });
    cols.forEach((c, i) => {
      const a = -0.9 + i * 0.3;
      const hx = Math.sin(a) * 0.135, hy = 0.34 + Math.cos(a) * 0.115, hz = 0.04 * Math.cos(a * 1.5) + (i % 2 ? 0.03 : -0.02);
      const m = mat(c, { roughness: 0.55, emissive: c, emissiveIntensity: 0.22 });
      daisyHead(g, hx, hy, hz, 0.045, m, centerM, low).rotation.set(-0.4, i * 0.4, 0);
      add(g, new THREE.CylinderGeometry(0.005, 0.007, Math.max(0.06, hy - 0.2), 4), stemM, hx * 0.7, 0.2 + Math.max(0, hy - 0.2) / 2, hz * 0.6);
    });
    for (const s of [-1, 1]) { const lf = add(g, new THREE.CircleGeometry(0.07, 8), leafM, s * 0.15, 0.27, 0.02); lf.rotation.set(-0.7, s * 0.5, s * 0.7); }
    for (const [x, y, z] of [[0, 0.5, 0.02], [-0.08, 0.46, 0.05], [0.08, 0.46, 0.04]]) {
      const st = add(g, new THREE.OctahedronGeometry(0.026, 0), mat(0xfff3c4, { emissive: 0xffe08a, emissiveIntensity: 0.8, roughness: 0.4 }), x, y, z);
      st.rotation.y = Math.PI / 4;
    }
  } else if (kind === 'bonecookie') {
    // 뼈다귀 쿠키 접시 — 크림 접시에 뼈다귀 쿠키 세 개
    add(g, new THREE.CylinderGeometry(0.19, 0.155, 0.024, seg), mat(0xfff8ec, { roughness: 0.4 }), 0, 0.012, 0);
    add(g, new THREE.TorusGeometry(0.185, 0.016, 5, seg), mat(0xffd9b8, { roughness: 0.5 }), 0, 0.026, 0).rotation.x = Math.PI / 2;
    const cookieM = mat(0xf1c98a, { roughness: 0.85, emissive: 0x8a5c20, emissiveIntensity: 0.08 });
    const cookieD = mat(0xdca868, { roughness: 0.85 });
    const chipM = mat(0x8a5a3a, { roughness: 0.9 });
    const makeCookie = (x, y, z, ry, tilt, mm) => {
      const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.set(tilt, ry, 0); g.add(b);
      add(b, new THREE.BoxGeometry(0.16, 0.036, 0.08), mm, 0, 0, 0);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(b, new THREE.SphereGeometry(0.036, low ? 5 : 7, low ? 4 : 5), mm, sx * 0.085, sy * 0.026, 0).scale.set(1, 1, 0.9);
      for (const dx of [-0.04, 0, 0.04]) add(b, new THREE.SphereGeometry(0.011, 5, 4), chipM, dx, 0.02, 0);
    };
    makeCookie(-0.02, 0.075, 0.01, 0.3, 0.12, cookieM);
    makeCookie(0.01, 0.115, -0.02, -0.35, -0.1, cookieD);
    makeCookie(0.02, 0.05, 0.095, 1.2, 0.28, cookieM);
  } else if (kind === 'salmonstick') {
    // 연어 츄르 스틱 한 상 — 나무 접시에 연어 살과 츄르 스틱
    add(g, new THREE.CylinderGeometry(0.18, 0.165, 0.026, seg), mat(0xd9b68c, { roughness: 0.85 }), 0, 0.013, 0);
    add(g, new THREE.TorusGeometry(0.176, 0.014, 5, seg), mat(0xc49a6c, { roughness: 0.85 }), 0, 0.026, 0).rotation.x = Math.PI / 2;
    const salM = mat(0xff9f7a, { roughness: 0.5, emissive: 0x7a3018, emissiveIntensity: 0.12 });
    const sal = add(g, new THREE.SphereGeometry(0.085, seg, low ? 6 : 8), salM, -0.045, 0.07, -0.02); sal.scale.set(1.5, 0.5, 0.85); sal.rotation.y = 0.35;
    for (const s of [-0.055, -0.01, 0.04]) add(g, new THREE.BoxGeometry(0.012, 0.014, 0.115), mat(0xfff4ea, { roughness: 0.6 }), s, 0.105, -0.02).rotation.y = 0.35;
    const churuM = mat(0xfff7ec, { roughness: 0.5 });
    for (const [cx, cz, rz] of [[0.075, 0.045, 0.35], [0.105, -0.03, -0.45], [0.02, 0.085, 1.2]]) {
      const st = add(g, new THREE.CylinderGeometry(0.02, 0.023, 0.2, 8), churuM, cx, 0.055, cz); st.rotation.set(Math.PI / 2 - 0.12, 0, rz);
      add(g, new THREE.CylinderGeometry(0.024, 0.024, 0.04, 8), mat(0xff9a78, { roughness: 0.5 }), cx + Math.sin(rz) * 0.1, 0.057, cz + Math.cos(rz) * 0.1).rotation.copy(st.rotation);
    }
  } else if (kind === 'tunacan') {
    // 참치캔 한 캔 — 은빛 캔에 파란 라벨 + 참치 플레이크 접시
    const canM = new THREE.MeshStandardMaterial({ color: 0xd9dee6, roughness: 0.3, metalness: 0.55 });
    add(g, new THREE.CylinderGeometry(0.085, 0.085, 0.11, seg), canM, -0.05, 0.055, 0);
    add(g, new THREE.CylinderGeometry(0.088, 0.088, 0.06, seg), mat(0x6aa6e8, { roughness: 0.4, emissive: 0x1d3f7a, emissiveIntensity: 0.15 }), -0.05, 0.055, 0);
    add(g, new THREE.CylinderGeometry(0.09, 0.09, 0.012, seg), mat(0xffd47a, { roughness: 0.35, metalness: 0.45 }), -0.05, 0.116, 0);
    const lid = add(g, new THREE.CylinderGeometry(0.086, 0.086, 0.008, seg), mat(0xe8edf3, { roughness: 0.3, metalness: 0.6 }), -0.05, 0.128, -0.075); lid.rotation.x = -0.55;
    add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.016, seg), mat(0xffb894, { roughness: 0.6 }), -0.05, 0.122, 0);
    add(g, new THREE.CylinderGeometry(0.1, 0.085, 0.02, seg), mat(0xfff6ea, { roughness: 0.4 }), 0.1, 0.01, 0.06);
    const flkM = mat(0xf2b896, { roughness: 0.7 }), flkD = mat(0xdd9a78, { roughness: 0.7 });
    [[0.08, 0.04, 0.07], [0.11, 0.04, 0.04], [0.12, 0.04, 0.09], [0.09, 0.045, 0.1], [0.1, 0.06, 0.065], [0.13, 0.035, 0.065], [0.07, 0.035, 0.045]].forEach(([x, y, z], i) => add(g, new THREE.SphereGeometry(0.026, low ? 5 : 6, 4), i % 2 ? flkM : flkD, x, y, z).scale.set(1.2, 0.6, 1));
  } else if (kind === 'birthdaycake') {
    // 생일 멍푸치노 케이크 — 분홍 프로스팅 + 딸기 + 금색 초
    add(g, new THREE.CylinderGeometry(0.19, 0.19, 0.022, seg), mat(0xfff6ea, { roughness: 0.35 }), 0, 0.011, 0);
    add(g, new THREE.CylinderGeometry(0.14, 0.155, 0.11, seg), mat(0xf6d8b0, { roughness: 0.8 }), 0, 0.077, 0);
    add(g, new THREE.TorusGeometry(0.142, 0.024, 6, seg), mat(0xffc2d4, { roughness: 0.5 }), 0, 0.132, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.SphereGeometry(0.14, seg, low ? 6 : 8), mat(0xffd7e2, { roughness: 0.5 }), 0, 0.14, 0).scale.set(1, 0.35, 1);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.028, 5, 4), mat(0xfff6e8, { roughness: 0.5 }), Math.cos(a) * 0.1, 0.18, Math.sin(a) * 0.1).scale.y = 0.85; }
    [[0.04, 0.19, 0.03], [-0.05, 0.19, -0.02], [0.0, 0.2, -0.06]].forEach(([x, y, z]) => add(g, new THREE.SphereGeometry(0.03, 6, 5), mat(0xe84f5f, { roughness: 0.35, emissive: 0x6a1620, emissiveIntensity: 0.15 }), x, y, z));
    add(g, new THREE.CylinderGeometry(0.011, 0.011, 0.13, 6), mat(0xffe08a, { roughness: 0.5 }), 0, 0.29, 0);
    const flameM = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb43c, emissiveIntensity: 1.4, roughness: 0.4 });
    add(g, new THREE.ConeGeometry(0.024, 0.06, 7), flameM, 0, 0.39, 0);
    if (glowTex) { const sp = makeGlowSprite(glowTex, 0xffd27a, 0.8, 0.8); sp.position.set(0, 0.39, 0); g.add(sp); glows.push({ sprite: sp, base: 0.8 }); }
    add(g, new THREE.BoxGeometry(0.05, 0.014, 0.018), mat(0xfff3c4, { roughness: 0.5 }), 0.09, 0.25, 0.03);
    for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.013, 5, 4), mat(0xfff3c4, { roughness: 0.5 }), 0.09 + sx * 0.028, 0.254, 0.03);
  } else if (kind === 'minicandle') {
    // 미니 촛불 — 유리 홀더 속 크림 양초 + 은은한 불빛
    add(g, new THREE.CylinderGeometry(0.09, 0.095, 0.022, seg), mat(0xffd47a, { roughness: 0.35, metalness: 0.4 }), 0, 0.011, 0);
    const holderM = new THREE.MeshStandardMaterial({ color: 0xfff4e2, roughness: 0.25, transparent: true, opacity: 0.5 });
    add(g, new THREE.CylinderGeometry(0.078, 0.08, 0.13, seg, 1, true), holderM, 0, 0.088, 0).material.side = THREE.DoubleSide;
    add(g, new THREE.TorusGeometry(0.079, 0.01, 5, seg), mat(0xffe0a8, { roughness: 0.3 }), 0, 0.154, 0).rotation.x = Math.PI / 2;
    add(g, new THREE.CylinderGeometry(0.066, 0.066, 0.075, seg), mat(0xfff2d8, { roughness: 0.7 }), 0, 0.06, 0);
    add(g, new THREE.CylinderGeometry(0.01, 0.012, 0.06, 6), mat(0x8a6a4a, { roughness: 0.8 }), 0, 0.12, 0);
    const flameM = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb43c, emissiveIntensity: 1.5, roughness: 0.4 });
    add(g, new THREE.ConeGeometry(0.032, 0.085, 8), flameM, 0, 0.185, 0);
    add(g, new THREE.SphereGeometry(0.02, 6, 5), mat(0xfff7d8, { emissive: 0xffe08a, emissiveIntensity: 1.2, roughness: 0.4 }), 0, 0.16, 0);
    if (glowTex) { const sp = makeGlowSprite(glowTex, 0xffcf7a, 1.0, 0.85); sp.position.set(0, 0.19, 0); g.add(sp); glows.push({ sprite: sp, base: 1.0 }); }
  } else if (kind === 'ribbon') {
    // 리본 장식 — 분홍 나비 리본 + 작은 별 장식
    const pink = mat(0xff9fb8, { roughness: 0.5, emissive: 0x8a2a48, emissiveIntensity: 0.18 });
    const pinkL = mat(0xffc4d4, { roughness: 0.5, emissive: 0x8a2a48, emissiveIntensity: 0.12 });
    add(g, new THREE.CylinderGeometry(0.1, 0.11, 0.02, seg), mat(0xfff4e6, { roughness: 0.5 }), 0, 0.01, 0);
    for (const s of [-1, 1]) {
      const loop = add(g, new THREE.SphereGeometry(0.095, seg, low ? 6 : 8), pink, s * 0.115, 0.24, 0); loop.scale.set(1.25, 0.72, 0.45); loop.rotation.z = s * 0.35;
      const inner = add(g, new THREE.SphereGeometry(0.055, 6, 5), pinkL, s * 0.115, 0.24, 0.02); inner.scale.set(1.1, 0.62, 0.4); inner.rotation.z = s * 0.35;
      const tail = add(g, new THREE.ConeGeometry(0.05, 0.17, 6), pink, s * 0.075, 0.115, 0); tail.rotation.z = s * 2.75; tail.scale.set(1, 1, 0.4);
    }
    add(g, new THREE.SphereGeometry(0.048, 7, 6), mat(0xff7fa4, { roughness: 0.45 }), 0, 0.24, 0.02);
    const st = add(g, new THREE.OctahedronGeometry(0.034, 0), mat(0xfff3c4, { emissive: 0xffe08a, emissiveIntensity: 0.8, roughness: 0.4 }), 0.165, 0.34, 0); st.rotation.y = Math.PI / 4;
    add(g, new THREE.SphereGeometry(0.02, 5, 4), mat(0xffffff, { roughness: 0.4 }), -0.165, 0.1, 0.03);
  } else if (kind === 'balltoy') {
    // 애착 공 + 작은 테니스 공
    const ball = new THREE.Group(); ball.position.set(-0.05, 0.14, 0); g.add(ball);
    const cols = [0xff8f9c, 0xffd166, 0x8fd9a8, 0x8ec8f5, 0xc4a5f2, 0xffb37a];
    add(ball, new THREE.SphereGeometry(0.128, seg, low ? 8 : 12), mat(0xfff8ee, { roughness: 0.45 }), 0, 0, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const panel = add(ball, new THREE.SphereGeometry(0.06, 6, low ? 4 : 6), mat(cols[i], { roughness: 0.45, emissive: cols[i], emissiveIntensity: 0.1 }), Math.cos(a) * 0.105, 0, Math.sin(a) * 0.105);
      panel.scale.set(1.1, 0.72, 1.1);
    }
    add(ball, new THREE.TorusGeometry(0.128, 0.011, 5, seg), mat(0xffffff, { roughness: 0.4 }), 0, 0, 0).rotation.x = Math.PI / 2;
    add(ball, new THREE.TorusGeometry(0.128, 0.011, 5, seg), mat(0xffffff, { roughness: 0.4 }), 0, 0, 0);
    const tenM = mat(0xbfe06a, { roughness: 0.7, emissive: 0x4a6a1a, emissiveIntensity: 0.1 });
    add(g, new THREE.SphereGeometry(0.082, seg, low ? 7 : 9), tenM, 0.13, 0.082, 0.06);
    add(g, new THREE.TorusGeometry(0.082, 0.01, 5, 10), mat(0xfff8ee, { roughness: 0.6 }), 0.13, 0.082, 0.06).rotation.y = 0.7;
    add(g, new THREE.TorusGeometry(0.082, 0.01, 5, 10), mat(0xfff8ee, { roughness: 0.6 }), 0.13, 0.082, 0.06).rotation.y = 2.4;
  } else if (kind === 'teddy') {
    // 작은 곰인형 — 포근한 갈색 곰 + 빨간 리본
    const fur = mat(0xc9925e, { roughness: 0.9, emissive: 0x4a2a10, emissiveIntensity: 0.08 });
    const furL = mat(0xf2d9b8, { roughness: 0.9 });
    add(g, new THREE.SphereGeometry(0.12, seg, low ? 8 : 10), fur, 0, 0.14, 0).scale.set(1, 1.08, 0.9);
    add(g, new THREE.SphereGeometry(0.105, seg, low ? 8 : 10), fur, 0, 0.34, 0);
    for (const s of [-1, 1]) {
      add(g, new THREE.SphereGeometry(0.04, 6, 5), fur, s * 0.085, 0.425, 0);
      add(g, new THREE.SphereGeometry(0.024, 5, 4), furL, s * 0.085, 0.423, 0.012);
      const arm = add(g, new THREE.SphereGeometry(0.052, 6, 5), fur, s * 0.135, 0.17, 0.02); arm.scale.set(0.75, 1.25, 0.75); arm.rotation.z = s * 0.55;
      const leg = add(g, new THREE.SphereGeometry(0.056, 6, 5), fur, s * 0.075, 0.045, 0.04); leg.scale.set(0.9, 0.72, 1.25);
      add(g, new THREE.SphereGeometry(0.032, 5, 4), furL, s * 0.075, 0.05, 0.095).scale.set(1, 0.8, 0.5);
    }
    add(g, new THREE.SphereGeometry(0.05, 6, 5), furL, 0, 0.315, 0.085).scale.set(1, 0.8, 0.75);
    add(g, new THREE.SphereGeometry(0.018, 5, 4), mat(0x3a2a24, { roughness: 0.5 }), 0, 0.33, 0.128);
    for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.013, 5, 4), mat(0x2e2422, { roughness: 0.4 }), s * 0.04, 0.365, 0.092);
    const rb = mat(0xe8576a, { roughness: 0.5, emissive: 0x6a1420, emissiveIntensity: 0.15 });
    for (const s of [-1, 1]) add(g, new THREE.SphereGeometry(0.03, 5, 4), rb, s * 0.036, 0.245, 0.085).scale.set(1.2, 0.7, 0.5);
    add(g, new THREE.SphereGeometry(0.017, 5, 4), rb, 0, 0.245, 0.095);
  } else if (kind === 'snowglobe') {
    // 별빛 스노우볼 오르골 — 골드 베이스 + 유리 돔 속 별빛 눈
    add(g, new THREE.CylinderGeometry(0.125, 0.145, 0.065, seg), mat(0xf3e3c2, { roughness: 0.45 }), 0, 0.033, 0);
    add(g, new THREE.TorusGeometry(0.125, 0.014, 5, seg), mat(0xffd47a, { roughness: 0.3, metalness: 0.45 }), 0, 0.066, 0).rotation.x = Math.PI / 2;
    const domeM = new THREE.MeshStandardMaterial({ color: 0xdff0ff, roughness: 0.08, transparent: true, opacity: 0.32, emissive: 0xbfe0ff, emissiveIntensity: 0.12 });
    add(g, new THREE.SphereGeometry(0.118, seg, low ? 8 : 12), domeM, 0, 0.175, 0);
    add(g, new THREE.CylinderGeometry(0.012, 0.016, 0.05, 5), mat(0x8a6a4a, { roughness: 0.8 }), -0.045, 0.09, 0);
    add(g, new THREE.ConeGeometry(0.05, 0.085, 7), mat(0x6fae72, { roughness: 0.7 }), -0.045, 0.15, 0);
    add(g, new THREE.ConeGeometry(0.038, 0.07, 7), mat(0x88c08c, { roughness: 0.7 }), -0.045, 0.195, 0);
    add(g, new THREE.SphereGeometry(0.034, 6, 5), mat(0xffffff, { roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.25 }), 0.045, 0.115, 0.015);
    add(g, new THREE.SphereGeometry(0.026, 6, 5), mat(0xffffff, { roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.25 }), 0.045, 0.16, 0.015);
    add(g, new THREE.ConeGeometry(0.01, 0.03, 5), mat(0xff9f5c, { roughness: 0.5 }), 0.045, 0.196, 0.03).rotation.x = Math.PI / 2;
    for (const [x, y, z] of [[-0.06, 0.23, 0.05], [0.0, 0.26, -0.04], [0.07, 0.21, -0.02], [0.02, 0.13, 0.09], [-0.02, 0.22, 0.08], [0.065, 0.25, 0.045]]) add(g, new THREE.SphereGeometry(0.009, 4, 3), mat(0xfff8e0, { emissive: 0xffe9b0, emissiveIntensity: 0.9, roughness: 0.4 }), x, y, z);
    const st = add(g, new THREE.OctahedronGeometry(0.03, 0), mat(0xffe08a, { emissive: 0xffc24a, emissiveIntensity: 1.1, roughness: 0.4 }), 0, 0.305, 0); st.rotation.y = Math.PI / 4;
    if (glowTex) { const sp = makeGlowSprite(glowTex, 0xbfe0ff, 0.9, 0.7); sp.position.set(0, 0.2, 0); g.add(sp); glows.push({ sprite: sp, base: 0.9 }); }
  }

  g.userData.glowSprites = glows;
  g.userData.kind = kind;
  return g;
}
