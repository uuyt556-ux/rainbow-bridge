/* ============================================================
   별빛 무지개다리 — 로컬 저장소 (localStorage + IndexedDB 사진)
   v1.0.0: 서버 가입 없이 이 기기에 바로 저장되는 체험형
   ============================================================ */

export const KEY = 'rainbowBridge.v1';
const PHOTO_KEY_PREFIX = 'rainbowBridge.photo.';
const DB_NAME = 'rainbowBridgeDB';
const DB_STORE = 'photos';

const DEFAULTS = {
  version: 1,
  profile: null,            // { nick, avatar }
  timeMode: 'day',
  sound: true,
  volume: 0.20,              // 배경음악 볼륨 0~1 (v1.2.5 기본 20%)
  myPets: [],               // [{ slot: 0..2, name, species, crossed, birthday, letter, placeId }]
  decor: {},                // { slot: { flower, snack, frame } } — 추모칸 꾸미기 (v1.1.2)
  wishes: [],               // [{ text, color, nick, ts }]
  notes: [],                // [{ nick, text, ts }]
  offerings: {},            // { plotId: [{ kind, ts }] }
  interest: false,
  createdAt: Date.now()
};

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, offerings: {} };
    const data = JSON.parse(raw);
    const vol = data && typeof data.volume === 'number' && isFinite(data.volume)
      ? Math.max(0, Math.min(1, Math.round(data.volume * 100) / 100)) : DEFAULTS.volume;
    return {
      ...DEFAULTS, ...data,
      volume: vol,
      sound: (data && data.sound === false) ? false : true,
      offerings: (data && data.offerings) || {},
      decor: (data && data.decor && typeof data.decor === 'object') ? data.decor : {},
      myPets: Array.isArray(data && data.myPets) ? data.myPets : [],
      wishes: Array.isArray(data && data.wishes) ? data.wishes : [],
      notes: Array.isArray(data && data.notes) ? data.notes : []
    };
  } catch (e) {
    return { ...DEFAULTS, offerings: {} };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

/* ── IndexedDB 사진 저장 ── */
let dbPromise = null;
function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      if (!('indexedDB' in window)) return reject(new Error('no-idb'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('idb-error'));
      req.onblocked = () => reject(new Error('idb-blocked'));
    } catch (e) { reject(e); }
  });
  return dbPromise;
}

export async function savePhoto(id, dataUrl) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('abort'));
    });
    try { localStorage.removeItem(PHOTO_KEY_PREFIX + id); } catch (e) { /* ignore */ }
    return true;
  } catch (e) {
    // IndexedDB를 못 쓰는 환경: localStorage 보조 (작은 사진만)
    try { localStorage.setItem(PHOTO_KEY_PREFIX + id, dataUrl); return true; } catch (e2) { return false; }
  }
}

export async function loadPhoto(id) {
  try {
    const db = await openDB();
    const val = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (val) return val;
  } catch (e) { /* fall back */ }
  try { return localStorage.getItem(PHOTO_KEY_PREFIX + id) || null; } catch (e) { return null; }
}

export async function deletePhoto(id) {
  try {
    const db = await openDB();
    await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(id);
      tx.oncomplete = resolve; tx.onerror = resolve; tx.onabort = resolve;
    });
  } catch (e) { /* ignore */ }
  try { localStorage.removeItem(PHOTO_KEY_PREFIX + id); } catch (e) { /* ignore */ }
}

/* ── 사진 파일 → 프레임 비율(0.857)로 크롭·압축한 JPEG dataURL ── */
export const FRAME_RATIO = 1.08 / 1.26; // 가로/세로
export function compressPhoto(file, maxW = 720, maxH = 840) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || 'image/')) return reject(new Error('이미지 파일이 아니에요'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const ratio = FRAME_RATIO;
        const sw = img.naturalWidth || img.width;
        const sh = img.naturalHeight || img.height;
        let cw = sw, ch = sw / ratio;
        if (ch > sh) { ch = sh; cw = sh * ratio; }
        const sx = (sw - cw) / 2, sy = Math.max(0, (sh - ch) * 0.42); // 얼굴이 잘리지 않게 살짝 위쪽 기준
        let w = maxW, h = Math.round(maxW / ratio);
        if (h > maxH) { h = maxH; w = Math.round(maxH * ratio); }
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff6ea'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, sx, sy, cw, ch, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL('image/jpeg', 0.86));
      } catch (e) { URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('사진을 불러오지 못했어요')); };
    img.src = url;
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 읽지 못했어요'));
    img.src = src;
  });
}

/* ── 날짜 도우미 ── */
const pad2 = (n) => String(n).padStart(2, '0');
export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
export function fmtKo(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return '';
  return `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}`;
}
export function fmtKoLong(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!m) return '';
  return `${Number(m[1])}년 ${Number(m[2])}월 ${Number(m[3])}일`;
}
export function ageText(pet) {
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(pet.birthday || ''));
  const c = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(pet.crossed || ''));
  if (!b) return '';
  if (c) {
    let years = Number(c[1]) - Number(b[1]);
    const md = (Number(c[2]) * 100 + Number(c[3])) - (Number(b[2]) * 100 + Number(b[3]));
    if (md < 0) years -= 1;
    if (years >= 0) return `함께한 시간 ${years}년`;
  }
  return '';
}

/** 다음 생일·기일까지 남은 일수 (매년 반복) */
export function upcomingEvents(myPets, now = new Date()) {
  const out = [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (const pet of myPets) {
    if (!pet || !pet.name) continue;
    for (const kind of ['birthday', 'crossed']) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(pet[kind] || ''));
      if (!m) continue;
      const mm = Number(m[2]), dd = Number(m[3]);
      let next = new Date(today.getFullYear(), mm - 1, dd);
      if (next < today) next = new Date(today.getFullYear() + 1, mm - 1, dd);
      const days = Math.round((next - today) / 86400000);
      out.push({ petId: pet.id, slot: pet.slot, petName: pet.name, kind, label: kind === 'birthday' ? '생일' : '기일', days, mm, dd, year: Number(m[1]) });
    }
  }
  out.sort((a, b) => a.days - b.days || (a.kind === 'crossed' ? -1 : 1));
  return out;
}

export function uid() {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
