/* ============================================================
   별빛 무지개다리 — 추모칸 꾸미기 소품 (v1.1.2)
   꽃(해바라기·하얀 국화/안개꽃·파스텔 튤립) · 간식(뼈다귀·생선/츄르·컵케이크) ·
   미니 사진액자(원목·하트·별) — 추모칸 선반 슬롯 위에 놓는다.
   모든 소품은 밑면 y=0, 가로 0.24 · 세로 0.33 이내로 설계한다.
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';
import { drawDecorPhoto } from './art.js?v=1.2.5';

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...opts });
const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

function flowerHead(parent, x, y, z, r, petalM, centerM, low) {
  const head = new THREE.Group(); head.position.set(x, y, z); parent.add(head);
  const n = low ? 8 : 11;
  for (let p = 0; p < n; p++) {
    const a = (p / n) * Math.PI * 2;
    const petal = add(head, new THREE.SphereGeometry(r, low ? 4 : 6, low ? 3 : 5), petalM, Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95);
    petal.scale.set(1, 0.3, 0.46); petal.rotation.y = -a;
  }
  add(head, new THREE.SphereGeometry(r * 0.55, low ? 5 : 8, low ? 4 : 6), centerM, 0, 0.014, 0).scale.y = 0.55;
  head.rotation.x = -0.45;
  return head;
}

export function createDecorItem(cat, id, { pet = null, photoImg = null, low = true, frameStyle = null } = {}) {
  const g = new THREE.Group();
  g.name = 'decor-' + cat + '-' + id;
  const seg = low ? 8 : 12;
  const stemM = mat(0x6fae72, { roughness: 0.8 });
  const leafM = mat(0x7cc081, { roughness: 0.8 });

  if (cat === 'flower') {
    if (id === 'sunflower') {
      // 해바라기 꽃다발 (크림 화분 + 노란 해바라기 3송이)
      const potM = mat(0xfff0dc, { roughness: 0.7 });
      const pot = add(g, new THREE.CylinderGeometry(0.05, 0.038, 0.085, seg), potM, 0, 0.043, 0);
      add(g, new THREE.TorusGeometry(0.05, 0.008, 5, seg), mat(0xffd9b8, { roughness: 0.6 }), 0, 0.086, 0).rotation.x = Math.PI / 2;
      add(g, new THREE.CylinderGeometry(0.043, 0.043, 0.012, seg), mat(0x6d5340, { roughness: 1 }), 0, 0.085, 0);
      const petalM = mat(0xffd23f, { roughness: 0.55, emissive: 0xc98a10, emissiveIntensity: 0.28 });
      const centerM = mat(0x8a5a2a, { roughness: 0.8 });
      const heads = [[0, 0.235, 0.01, 0.052], [-0.055, 0.20, 0.03, 0.044], [0.055, 0.205, 0.025, 0.044]];
      heads.forEach(([hx, hy, hz, r], i) => {
        add(g, new THREE.CylinderGeometry(0.006, 0.008, hy - 0.08, 5), stemM, hx * 0.7, 0.085 + (hy - 0.085) / 2, hz * 0.6).rotation.z = -hx * 1.2;
        const h = flowerHead(g, hx, hy, hz + 0.02, r, petalM, centerM, low);
        h.rotation.y = i * 0.5;
      });
      for (const s of [-1, 1]) { const lf = add(g, new THREE.CircleGeometry(0.036, 7), leafM, s * 0.062, 0.135, 0.02); lf.rotation.set(-0.6, s * 0.5, s * 0.7); }
    } else if (id === 'white') {
      // 하얀 국화·안개꽃 (화이트 세라믹 꽃병)
      const vaseM = mat(0xfff8f0, { roughness: 0.35, emissive: 0xfff2e0, emissiveIntensity: 0.08 });
      add(g, new THREE.CylinderGeometry(0.048, 0.036, 0.105, seg), vaseM, 0, 0.0525, 0);
      add(g, new THREE.TorusGeometry(0.048, 0.008, 5, seg), vaseM, 0, 0.106, 0).rotation.x = Math.PI / 2;
      add(g, new THREE.CylinderGeometry(0.034, 0.05, 0.02, seg), mat(0xbfd9e8, { roughness: 0.3 }), 0, 0.112, 0);
      const whiteM = mat(0xfffdf6, { roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.12 });
      const centerY = mat(0xffe08a, { roughness: 0.6 });
      const puffs = [[0, 0.235, 0, 0.06], [-0.07, 0.2, 0.03, 0.05], [0.07, 0.205, 0.025, 0.05], [-0.02, 0.28, -0.02, 0.048], [0.055, 0.265, 0.02, 0.044]];
      puffs.forEach(([x, y, z, r], i) => {
        add(g, new THREE.CylinderGeometry(0.005, 0.007, y - 0.09, 4), stemM, x * 0.6, 0.09 + (y - 0.09) / 2, z * 0.6).rotation.z = -x * 1.4;
        const bloom = add(g, new THREE.IcosahedronGeometry(r, 0), whiteM, x, y, z); bloom.scale.y = 0.85;
        add(g, new THREE.SphereGeometry(r * 0.34, 5, 4), centerY, x, y + r * 0.5, z + 0.005);
      });
      // 안개꽃 잔점
      for (const [x, y, z] of [[-0.095, 0.25, 0.02], [0.1, 0.235, -0.01], [0.02, 0.305, 0.03], [-0.06, 0.275, -0.03]]) add(g, new THREE.SphereGeometry(0.012, 5, 4), whiteM, x, y, z);
      for (const s of [-1, 1]) { const lf = add(g, new THREE.CircleGeometry(0.032, 7), leafM, s * 0.06, 0.125, 0.01); lf.rotation.set(-0.6, s * 0.5, s * 0.7); }
    } else {
      // 파스텔 튤립 꽃병 (연분홍·라일락·크림 튤립 3송이)
      const jarM = new THREE.MeshStandardMaterial({ color: 0xd6ecf7, roughness: 0.15, transparent: true, opacity: 0.62 });
      add(g, new THREE.CylinderGeometry(0.045, 0.04, 0.1, seg), jarM, 0, 0.05, 0);
      add(g, new THREE.TorusGeometry(0.045, 0.007, 5, seg), jarM, 0, 0.1, 0).rotation.x = Math.PI / 2;
      add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.03, seg), mat(0xbfe0ef, { roughness: 0.2, transparent: true, opacity: 0.6 }), 0, 0.025, 0);
      const cols = [0xffa3c4, 0xc9a8f0, 0xffe08a];
      const pos = [[-0.03, 0.235, 0.01], [0.035, 0.215, 0.02], [0.0, 0.27, -0.01]];
      pos.forEach(([x, y, z], i) => {
        const m = mat(cols[i], { roughness: 0.55, emissive: cols[i], emissiveIntensity: 0.16 });
        add(g, new THREE.CylinderGeometry(0.006, 0.008, y - 0.09, 4), stemM, x * 0.6, 0.09 + (y - 0.09) / 2, z * 0.5).rotation.z = -x * 1.4;
        const head = add(g, new THREE.SphereGeometry(0.036, low ? 6 : 9, low ? 5 : 8), m, x, y, z); head.scale.set(0.85, 1.25, 0.85);
        add(g, new THREE.SphereGeometry(0.02, 5, 4), m, x - 0.02, y + 0.018, z + 0.012).scale.set(0.7, 1.2, 0.6);
        add(g, new THREE.SphereGeometry(0.02, 5, 4), m, x + 0.02, y + 0.018, z + 0.012).scale.set(0.7, 1.2, 0.6);
      });
      const lf = add(g, new THREE.CircleGeometry(0.042, 7), leafM, -0.045, 0.15, 0.015); lf.rotation.set(-0.5, 0.4, 0.8);
      const lf2 = add(g, new THREE.CircleGeometry(0.038, 7), leafM, 0.05, 0.16, 0.01); lf2.rotation.set(-0.5, -0.4, -0.8);
    }
  } else if (cat === 'snack') {
    if (id === 'bone') {
      // 뼈다귀 간식 그릇 (분홍 그릇에 뼈다귀 쿠키)
      const bowlM = mat(0xffb3c4, { roughness: 0.4 });
      add(g, new THREE.CylinderGeometry(0.088, 0.06, 0.052, seg, 1, true), bowlM, 0, 0.03, 0).material = bowlM.clone();
      g.children[g.children.length - 1].material.side = THREE.DoubleSide;
      add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.012, seg), bowlM, 0, 0.006, 0);
      add(g, new THREE.TorusGeometry(0.088, 0.01, 5, seg), mat(0xfff0f4, { roughness: 0.5 }), 0, 0.056, 0).rotation.x = Math.PI / 2;
      add(g, new THREE.SphereGeometry(0.07, seg, low ? 5 : 7), mat(0xf3dcb4, { roughness: 0.9 }), 0, 0.05, 0).scale.y = 0.4;
      const boneM = mat(0xfff4e2, { roughness: 0.7 }), boneM2 = mat(0xe8c08a, { roughness: 0.75 });
      const bones = [[0.02, 0.085, 0.01, 0.5], [-0.03, 0.08, -0.02, -0.35], [0.0, 0.098, -0.005, 1.1]];
      bones.forEach(([x, y, z, ry], i) => {
        const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.set(0.15, ry, 0.1); g.add(b);
        const bm = i === 1 ? boneM2 : boneM;
        add(b, new THREE.BoxGeometry(0.07, 0.02, 0.026), bm, 0, 0, 0);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(b, new THREE.SphereGeometry(0.013, 5, 4), bm, sx * 0.035, sy * 0.012, 0);
      });
    } else if (id === 'fish') {
      // 생선·츄르 한 상
      add(g, new THREE.CylinderGeometry(0.092, 0.078, 0.014, seg), mat(0xfff6e8, { roughness: 0.35 }), 0, 0.007, 0);
      add(g, new THREE.TorusGeometry(0.09, 0.008, 5, seg), mat(0xffd6a8, { roughness: 0.5 }), 0, 0.016, 0).rotation.x = Math.PI / 2;
      const fish = new THREE.Group(); fish.position.set(-0.02, 0.035, 0); fish.rotation.y = 0.4; g.add(fish);
      const fishM = mat(0xa9cbe8, { roughness: 0.45, emissive: 0x6f9cc8, emissiveIntensity: 0.12 });
      add(fish, new THREE.SphereGeometry(0.045, seg, low ? 5 : 7), fishM, 0, 0, 0).scale.set(1.5, 0.55, 0.62);
      const tail = add(fish, new THREE.ConeGeometry(0.028, 0.045, 8), fishM, -0.078, 0, 0); tail.rotation.z = -Math.PI / 2; tail.scale.set(1, 1, 0.4);
      add(fish, new THREE.SphereGeometry(0.007, 5, 4), mat(0x2f3a44), 0.042, 0.009, 0.018);
      add(fish, new THREE.SphereGeometry(0.012, 5, 4), mat(0xffe08a), 0.017, 0.019, 0.004).scale.y = 0.4;
      const churuM = mat(0xfff7ec, { roughness: 0.5 });
      for (const [cx, cz, rz] of [[0.05, 0.02, 0.3], [0.06, -0.025, -0.4]]) {
        const st = add(g, new THREE.CylinderGeometry(0.01, 0.012, 0.1, 7), churuM, cx, 0.026, cz); st.rotation.set(Math.PI / 2 - 0.1, 0, rz);
        add(g, new THREE.CylinderGeometry(0.013, 0.013, 0.02, 7), mat(0xff9fb8, { roughness: 0.5 }), cx + Math.sin(rz) * 0.05, 0.028, cz + Math.cos(rz) * 0.05).rotation.copy(st.rotation);
      }
    } else {
      // 컵케이크 (분홍 프로스팅 + 체리)
      add(g, new THREE.CylinderGeometry(0.075, 0.06, 0.012, seg), mat(0xfff6e8, { roughness: 0.35 }), 0, 0.006, 0);
      add(g, new THREE.CylinderGeometry(0.052, 0.038, 0.065, seg), mat(0xe8b98a, { roughness: 0.8 }), 0, 0.044, 0);
      add(g, new THREE.TorusGeometry(0.05, 0.008, 5, seg), mat(0xf6d2a6, { roughness: 0.8 }), 0, 0.076, 0).rotation.x = Math.PI / 2;
      add(g, new THREE.SphereGeometry(0.056, seg, low ? 5 : 7), mat(0xffb3c8, { roughness: 0.55 }), 0, 0.1, 0).scale.set(1, 0.78, 1);
      add(g, new THREE.TorusGeometry(0.036, 0.014, 5, seg), mat(0xffc4d4, { roughness: 0.55 }), 0, 0.125, 0).rotation.x = Math.PI / 2;
      add(g, new THREE.SphereGeometry(0.02, 7, 5), mat(0xe84f5f, { roughness: 0.35, emissive: 0x6a1620, emissiveIntensity: 0.15 }), 0, 0.152, 0);
      for (const [x, y, z, c] of [[0.028, 0.13, 0.02, 0xffe08a], [-0.03, 0.126, 0.012, 0x9fd8ff], [0.006, 0.14, -0.036, 0xb8e6a8]]) add(g, new THREE.SphereGeometry(0.007, 4, 4), mat(c, { roughness: 0.5 }), x, y, z);
    }
  } else if (cat === 'frame') {
    const style = frameStyle || id || 'wood';
    const frameCol = { wood: 0xc98f58, heart: 0xff9fb8, star: 0xffcf5c }[style] || 0xc98f58;
    const frameM = new THREE.MeshStandardMaterial({ color: frameCol, roughness: 0.55, emissive: frameCol, emissiveIntensity: 0.22 });
    const back = add(g, new THREE.BoxGeometry(0.2, 0.24, 0.02), frameM, 0, 0.12, 0);
    // 기대어 세우는 뒷지지대
    const leg = add(g, new THREE.BoxGeometry(0.025, 0.16, 0.012), frameM, 0, 0.08, -0.03); leg.rotation.x = -0.35;
    const cv = document.createElement('canvas');
    drawDecorPhoto(cv, pet, photoImg, style);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const pMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32 });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.205), pMat); photo.position.set(0, 0.12, 0.0105); g.add(photo);
    if (style === 'heart') {
      const hm = mat(0xff8fb0, { roughness: 0.5, emissive: 0xff7fa4, emissiveIntensity: 0.25 });
      add(g, new THREE.SphereGeometry(0.026, 7, 5), hm, -0.02, 0.252, 0);
      add(g, new THREE.SphereGeometry(0.026, 7, 5), hm, 0.02, 0.252, 0);
      const tip = add(g, new THREE.ConeGeometry(0.032, 0.045, 8), hm, 0, 0.228, 0); tip.rotation.x = Math.PI;
    } else if (style === 'star') {
      const sm = mat(0xffd166, { roughness: 0.4, emissive: 0xffb300, emissiveIntensity: 0.35 });
      const star = add(g, new THREE.OctahedronGeometry(0.035, 0), sm, 0, 0.262, 0); star.rotation.y = Math.PI / 4; star.scale.set(1, 1, 0.5);
      add(g, new THREE.SphereGeometry(0.012, 5, 4), mat(0xfff3c4, { roughness: 0.4 }), -0.085, 0.228, 0.012);
      add(g, new THREE.SphereGeometry(0.012, 5, 4), mat(0xfff3c4, { roughness: 0.4 }), 0.085, 0.228, 0.012);
    } else {
      add(g, new THREE.TorusGeometry(0.017, 0.006, 5, 10), mat(0xffd47a, { roughness: 0.35, metalness: 0.4 }), 0, 0.25, 0);
    }
    g.userData.setPhoto = (img) => { drawDecorPhoto(cv, pet, img, style); tex.needsUpdate = true; };
    g.userData.canvas = cv; g.userData.tex = tex;
  }
  return g;
}
