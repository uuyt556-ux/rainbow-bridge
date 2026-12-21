/* ============================================================
   별빛 무지개다리 — 3D 공양 소품 (v1.0.0)
   데이지·국화 꽃다발 · 사료 그릇 · 육포/츄르/캔 간식 · 고구마/치즈 ·
   뼈다귀 장난감 · 폭신 방석/담요 · 별빛 등불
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
  }

  g.userData.glowSprites = glows;
  g.userData.kind = kind;
  return g;
}
