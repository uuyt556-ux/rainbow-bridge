/* ============================================================
   별빛 무지개다리 — 정적 데이터 (v1.2.4)
   ============================================================ */

export const APP_NAME = '별빛 무지개다리';
export const APP_SUB = '반려동물 3D 온라인 추모관';
export const APP_MAKER = '원철프로그램연구소';
export const APP_VERSION = '1.2.4';

export const SPECIES = {
  dog: { label: '강아지', emoji: '🐶' },
  cat: { label: '고양이', emoji: '🐱' },
  small: { label: '소동물', emoji: '🐰' }
};
export const SPECIES_ORDER = ['dog', 'cat', 'small'];

/* 집사 아바타 4종 (스플래시에서 선택) */
export const AVATARS = [
  { id: 'peach', name: '복숭아 집사', desc: '복숭아빛 가디건 · 갈색 단발', cardigan: 0xffb3a0, cardiganDark: 0xf08e7c, shirt: 0xfff4e6, hair: 0x6c4631, hairStyle: 'bob', skin: 0xffd8b6 },
  { id: 'mint', name: '민트 집사', desc: '민트빛 후드 · 짧은 머리', cardigan: 0x9fd9c2, cardiganDark: 0x7cc0a6, shirt: 0xfff8ee, hair: 0x403733, hairStyle: 'short', skin: 0xffd8b6 },
  { id: 'lavender', name: '라벤더 집사', desc: '라벤더빛 가디건 · 보송 번머리', cardigan: 0xc6b4ef, cardiganDark: 0xa795d8, shirt: 0xfff4e6, hair: 0x2e2a36, hairStyle: 'bun', skin: 0xffdcc0 },
  { id: 'sky', name: '하늘 집사', desc: '하늘빛 재킷 · 베이지 베레모', cardigan: 0xa6d3ee, cardiganDark: 0x84b7d8, shirt: 0xfff8ee, hair: 0x7b5238, hairStyle: 'beret', skin: 0xffd2a8 }
];

export const NICK_PRESETS = ['별빛집사', '무지개산책', '포근한담요', '하늘정원', '구름발자국', '달빛지기', '꼬리별지킴이'];

export const TIME_MODES = [
  { id: 'day', icon: '☀', label: '낮' },
  { id: 'sunset', icon: '🌇', label: '노을' },
  { id: 'night', icon: '🌙', label: '밤' }
];

/* 별빛 추모관 5개관 안내 (가이드 보드 · 도움말 공용) */
export const HALL_GUIDE = [
  { id: 'hall1', badge: '1관', name: '별빛 추모관', desc: '원목 격자 추모칸 · 따뜻한 조명', color: '#d9a066' },
  { id: 'hall2', badge: '2관', name: '온실 보타닉관', desc: '하늘빛 유리 온실 · 초록 정원', color: '#7fbf95' },
  { id: 'hall3', badge: '3관', name: '스타라이트 화이트관', desc: '순백 기둥 · 샴페인 골드 화이트 대청', color: '#a08a5c' },
  { id: 'hall4', badge: '4관', name: '구름 갤러리관', desc: '모던 화이트 · 아치 아트 갤러리', color: '#b6a8e8' },
  { id: 'hall5', badge: '5관', name: '별빛 도서관관', desc: '앤틱 서가 · 별빛 스테인드글라스', color: '#7f8fd0' }
];

/* 구역 이동 11곳 (정원 6 + 실내 추모관 5관) */
export const ZONES = [
  { id: 'entrance', icon: '🌸', name: '입구 정원', desc: '별빛 무지개다리의 문을 지나 들어오는 첫 정원', x: 0, z: 14.8, facing: 'north', camYaw: 0, camPitch: 0.4, camDist: 7.0 },
  { id: 'bridge', icon: '🌈', name: '무지개다리', desc: '일곱 빛깔 아치가 반짝이는 다리 위', x: 0, z: 0.0, facing: 'north', camYaw: 0, camPitch: 0.28, camDist: 7.6 },
  { id: 'pond', icon: '🌙', name: '별빛 연못', desc: '별빛 등불이 둥실 떠다니는 잔잔한 연못가', x: 5.8, z: 9.0, facing: 'northwest', camYaw: 0.45 },
  { id: 'tree', icon: '🌳', name: '기억의 나무 광장', desc: '소원등과 리본이 걸린 커다란 기억의 나무', x: 0, z: -10.4, facing: 'north', camYaw: 0, camPitch: 0.5, camDist: 9.5 },
  { id: 'mygarden', icon: '🐾', name: '내 아이 추모 정원', desc: '우리 아이의 추모칸이 반겨주는 조용한 정원', x: 15.3, z: 2.0, yaw: -1.98, camYaw: 1.16, camPitch: 0.3, camDist: 6.0 },
  { id: 'sample', icon: '💐', name: '샘플 추모 정원', desc: '다른 보호자들의 따뜻한 기억을 둘러보는 정원', x: -14.9, z: 1.9, yaw: 2.02, camYaw: -1.12, camPitch: 0.3, camDist: 6.0 },
  { id: 'hall1', icon: '🏛', name: '별빛 추모관 1관', desc: '원목 격자 추모칸과 따뜻한 조명이 반기는 실내 추모관', x: -1.4, z: -29.6, yaw: -1.2, camYaw: 1.15, camPitch: 0.2, camDist: 4.9 },
  { id: 'hall2', icon: '🌿', name: '2관 · 온실 보타닉관', desc: '아치형 유리 천장과 초록 정원이 있는 하늘빛 온실 추모관', x: -24, z: -31.8, yaw: Math.PI, camYaw: 0, camPitch: 0.3, camDist: 6.4 },
  { id: 'hall3', icon: '🤍', name: '3관 · 스타라이트 화이트관', desc: '순백 기둥과 창호지 빛, 샴페인 골드 포인트의 화이트 추모관', x: 24, z: -31.8, yaw: Math.PI, camYaw: 0, camPitch: 0.3, camDist: 6.4 },
  { id: 'hall4', icon: '☁️', name: '4관 · 구름 갤러리관', desc: '높은 층고와 곡선 아치, 파스텔 작품 추모칸의 갤러리', x: -13.5, z: -58.0, yaw: Math.PI, camYaw: 0, camPitch: 0.32, camDist: 6.8 },
  { id: 'hall5', icon: '📚', name: '5관 · 별빛 도서관관', desc: '높은 서가와 스테인드글라스 천창이 있는 앤틱 북카페 추모관', x: 13.5, z: -59.3, yaw: Math.PI, camYaw: 0, camPitch: 0.32, camDist: 7.4 }
];

/* 소액 공양 · 용품 카테고리 (v1.2.3) — 꽃 · 간식 · 꾸미기 */
export const OFFER_CATS = [
  { id: 'all', label: '전체', icon: '🛍' },
  { id: 'flower', label: '꽃', icon: '🌸' },
  { id: 'snack', label: '간식', icon: '🍪' },
  { id: 'decor', label: '꾸미기', icon: '🎀' }
];
export const OFFER_CAT_MAP = Object.fromEntries(OFFER_CATS.map((c) => [c.id, c]));

/* 소액 용품 20종 (1,000 ~ 3,000원 컨셉 · 프로토타입) — 꽃 5 · 간식 7 · 꾸미기 8 */
export const OFFERS = [
  /* 🌸 꽃 */
  { id: 'daisy', cat: 'flower', icon: '🌼', name: '데이지 꽃다발', price: 1000, desc: '하얀 데이지가 환하게 피어나요', particle: 'petal' },
  { id: 'tulip', cat: 'flower', icon: '🌷', name: '튤립 꽃다발', price: 1500, desc: '파스텔 튤립 세 송이가 활짝', particle: 'petal' },
  { id: 'chrysanthemum', cat: 'flower', icon: '💐', name: '하얀 국화 꽃다발', price: 2000, desc: '오래도록 곁을 지키는 하얀 국화', particle: 'petal' },
  { id: 'sunflower', cat: 'flower', icon: '🌻', name: '해바라기 꽃다발', price: 2200, desc: '환하게 웃는 해바라기 세 송이', particle: 'petal' },
  { id: 'rainbow', cat: 'flower', icon: '🌈', name: '무지개 꽃다발', price: 3000, desc: '일곱 빛깔 꽃이 무지개처럼 피어나요', particle: 'petal' },
  /* 🍪 간식 */
  { id: 'bonecookie', cat: 'snack', icon: '🦴', name: '뼈다귀 쿠키', price: 1000, desc: '바삭바삭 뼈다귀 모양 수제 쿠키', particle: 'heart' },
  { id: 'foodbowl', cat: 'snack', icon: '🥣', name: '사료 그릇', price: 1000, desc: '가득 담긴 좋아하던 사료 한 그릇', particle: 'heart' },
  { id: 'salmonstick', cat: 'snack', icon: '🐟', name: '연어 츄르 스틱', price: 1200, desc: '고소한 연어 츄르 한 입', particle: 'heart' },
  { id: 'tunacan', cat: 'snack', icon: '🥫', name: '참치캔', price: 1500, desc: '밥 위에 올려 주는 고소한 참치캔', particle: 'heart' },
  { id: 'sweetpotato', cat: 'snack', icon: '🍠', name: '고구마 · 치즈 간식', price: 1800, desc: '달콤한 고구마와 치즈 깍둑', particle: 'heart' },
  { id: 'birthdaycake', cat: 'snack', icon: '🎂', name: '생일 멍푸치노 케이크', price: 2500, desc: '생일엔 역시 달콤한 멍푸치노 케이크', particle: 'star' },
  { id: 'snackpack', cat: 'snack', icon: '🍖', name: '수제 간식 세트', price: 3000, desc: '육포·츄르·캔 간식을 한 상에', particle: 'heart' },
  /* 🎀 꾸미기 */
  { id: 'minicandle', cat: 'decor', icon: '🕯', name: '미니 촛불', price: 1000, desc: '따뜻한 불빛이 반짝이는 미니 촛불', particle: 'star' },
  { id: 'ribbon', cat: 'decor', icon: '🎀', name: '리본 장식', price: 1200, desc: '추모칸에 사랑스러운 리본 한 쌍', particle: 'star' },
  { id: 'bone', cat: 'decor', icon: '🦴', name: '뼈다귀 장난감', price: 1500, desc: '빨간 뼈다귀를 물고 놀던 기억', particle: 'star' },
  { id: 'balltoy', cat: 'decor', icon: '🎾', name: '애착 공 · 장난감', price: 1800, desc: '함께 굴리며 놀던 좋아하던 공', particle: 'star' },
  { id: 'cushion', cat: 'decor', icon: '🛏', name: '폭신 방석 · 담요', price: 2000, desc: '포근한 담요로 따뜻하게 덮어 주세요', particle: 'star' },
  { id: 'lantern', cat: 'decor', icon: '🏮', name: '별빛 등불', price: 2000, desc: '밤이 되어도 꺼지지 않는 별빛 등불', particle: 'star' },
  { id: 'teddy', cat: 'decor', icon: '🧸', name: '작은 곰인형', price: 2200, desc: '꼭 안아 주고 싶은 작은 곰인형', particle: 'star' },
  { id: 'snowglobe', cat: 'decor', icon: '🔮', name: '별빛 스노우볼 오르골', price: 3000, desc: '별빛이 눈처럼 내리는 스노우볼', particle: 'star' }
];
const OFFER_LEGACY = { flower: 'daisy', snack: 'foodbowl', toy: 'bone' };
export const OFFER_MAP = {
  ...Object.fromEntries(OFFERS.map((o) => [o.id, o])),
  ...Object.fromEntries(Object.entries(OFFER_LEGACY).map(([k, v]) => [k, OFFERS.find((o) => o.id === v)]))
};
export function normalizeOfferKind(kind) { return OFFER_LEGACY[kind] || kind; }

/* 위패·명패 선택 심볼 (기본 발바닥·하트 / 불교 연꽃·만자 / 기독교 십자가) */
export const SYMBOLS = [
  { id: 'paw', icon: '🐾', label: '발바닥 · 하트' },
  { id: 'lotus', icon: '🪷', label: '연꽃 · 만자 (불교)' },
  { id: 'cross', icon: '✝', label: '십자가 (기독교)' }
];
export const SYMBOL_MAP = Object.fromEntries(SYMBOLS.map((s) => [s.id, s]));

export const OFFER_LINES = {
  tulip: [
    '{name} 곁에 파스텔 튤립 세 송이가 활짝 피었어요 🌷',
    '봄 햇살 같은 튤립 향이 {name}에게 번져요 🌷',
    '튤립 꽃잎이 살랑이며 {name}에게 마음을 전해요 💐'
  ],
  sunflower: [
    '{name}가 환하게 핀 해바라기를 보고 꼬리를 흔들어요 🌻',
    '햇살 가득한 해바라기가 {name}의 하루를 밝혀 줘요 🌻',
    '해바라기처럼 환하게 웃는 {name}이 떠올라요 🌻'
  ],
  rainbow: [
    '일곱 빛깔 무지개 꽃다발이 {name} 곁에 피어났어요 🌈',
    '{name}에게 무지개처럼 곱고 다채로운 마음을 전해요 🌈',
    '무지개 꽃잎이 흩날리며 {name}에게 닿았어요 🌈'
  ],
  bonecookie: [
    '{name}가 바삭한 뼈다귀 쿠키 냄새를 맡고 눈을 반짝여요 🦴',
    '냠냠! {name}가 뼈다귀 쿠키를 맛있게 먹어요 🍪',
    '{name}의 간식 접시에 뼈다귀 쿠키를 가득 올렸어요 🦴'
  ],
  salmonstick: [
    '{name}가 고소한 연어 츄르를 냠냠 먹어요 🐟',
    '연어 츄르 한 입에 {name}의 꼬리가 살랑살랑 흔들려요 🐟',
    '{name}가 좋아하던 연어 스틱을 준비했어요 🐟'
  ],
  tunacan: [
    '{name} 앞에 고소한 참치캔을 활짝 열어 주었어요 🥫',
    '참치캔 냄새에 {name}가 슬쩍 고개를 들어요 🥫',
    '{name}가 참치캔을 맛있게 먹고 힘이 났어요 🐱'
  ],
  birthdaycake: [
    '{name}, 생일 축하해요! 🎂 멍푸치노 케이크를 올렸어요',
    '촛불을 끄고 소원을 빌어요 — {name}의 생일을 함께 축하해요 🎂',
    '달콤한 생일 케이크가 {name} 곁에 놓였어요 🎂'
  ],
  minicandle: [
    '따뜻한 미니 촛불이 {name} 곁에서 반짝여요 🕯',
    '{name}의 추모칸에 작은 촛불이 환하게 켜졌어요 🕯',
    '미니 촛불 불빛이 {name}을 포근히 비춰 줘요 ✨'
  ],
  ribbon: [
    '{name}의 추모칸에 사랑스러운 리본이 매달렸어요 🎀',
    '분홍 리본이 {name}에게 보내는 마음을 감싸 줘요 🎀',
    '{name} 곁에 리본 장식이 살랑살랑 흔들려요 🎀'
  ],
  balltoy: [
    '{name}가 좋아하던 공을 앞발로 톡톡 건드려요 🎾',
    '{name}가 신나서 공을 굴리며 놀아요 🐾',
    '애착 공이 {name} 곁에 놓였어요 — 같이 한 번 굴려 볼까요? 🎾'
  ],
  teddy: [
    '작은 곰인형이 {name} 곁을 든든하게 지켜 줘요 🧸',
    '{name}가 곰인형을 꼭 안고 잠들어요 🧸',
    '포근한 곰인형을 {name}에게 선물했어요 🧸'
  ],
  snowglobe: [
    '별빛 스노우볼을 흔들면 {name} 곁에 별이 눈처럼 내려요 🔮',
    '오르골 소리가 잔잔히 흐르며 {name}에게 닿아요 🎶',
    '스노우볼 속 별빛이 {name}의 밤을 환하게 밝혀요 ✨'
  ],
  daisy: [
    '{name}, 데이지 꽃다발 냄새를 맡으며 꼬리를 살랑 흔들어요 🌸',
    '{name} 곁에 하얀 데이지가 환하게 피어났어요 💐',
    '꽃잎이 흩날리며 {name}에게 마음이 닿았어요 🌼'
  ],
  chrysanthemum: [
    '{name} 곁에 국화향이 은은하게 번져요 🌼',
    '오래오래 곁을 지킬게요, {name}. 국화가 피었어요 💐',
    '{name}가 국화 꽃다발 아래에서 포근히 쉬어요 🌙'
  ],
  foodbowl: [
    '{name}가 사료 그릇을 보고 꼬리를 신나게 흔들어요 🥣',
    '냠냠! {name}가 사료를 맛있게 먹고 힘이 났어요 🐾',
    '{name}의 그릇을 가득 채워 주었어요 🥣'
  ],
  snackpack: [
    '{name}가 육포 냄새를 맡고 눈을 반짝여요 🍖',
    '츄르 한 입, 캔 간식 한 숟갈! {name}가 행복해 보여요 🐾',
    '{name}가 좋아하던 간식을 잔뜩 맛보고 있어요 🍖'
  ],
  sweetpotato: [
    '{name}가 달콤한 고구마를 냠냠 먹어요 🍠',
    '고구마 한 조각, 치즈 한 조각! {name}가 꼬리를 흔들어요 🐾',
    '{name}가 달콤한 간식에 볼을 문질러요 🍠'
  ],
  bone: [
    '{name}가 빨간 뼈다귀를 앞발로 톡톡 건드려요 🦴',
    '{name}가 신나서 뼈다귀를 물고 놀아요 🐾',
    '가장 아끼던 뼈다귀, {name}가 꼭 안고 있어요 🦴'
  ],
  cushion: [
    '폭신한 방석과 담요가 {name}의 자리를 따뜻하게 덮어 줬어요 🛏',
    '{name}가 포근한 담요 위에서 자는 척하며 기지개를 켜요 🌙',
    '{name}의 자리가 몽글몽글 포근해졌어요 🛏'
  ],
  lantern: [
    '별빛 등불이 켜지고 {name}의 길이 환해졌어요 🏮',
    '{name}가 별빛 등불 아래에서 포근히 잠들어요 🌙',
    '이 등불은 {name} 곁에서 오래오래 빛날 거예요 ✨'
  ]
};

/* 샘플 추모칸 4곳 (서쪽 샘플 추모 정원) */
export const SAMPLE_PETS = [
  {
    id: 'sample-haneul', slot: 'sample', name: '하늘', species: 'dog',
    crossed: '2024-11-02', birthday: '2009-03-14', symbol: 'paw', phrase: '영원히 내 곁에 남아줄래',
    letter: '매일 현관에서 꼬리를 흔들며 반겨주던 우리 하늘. 무지개다리 위에서 마음껏 뛰어놀렴. 네가 남긴 발자국은 내 마음에 영원히 남아 있어.',
    fur: 0xf6e2c2, furDark: 0xe2c193, accent: 0xffb3a0
  },
  {
    id: 'sample-bori', slot: 'sample', name: '보리', species: 'cat',
    crossed: '2025-02-20', birthday: '2013-05-08', symbol: 'lotus', phrase: '따뜻했던 네 자리를 기억해',
    letter: '햇살 좋은 창가가 네 자리였지. 그곳에도 따뜻한 햇살이 가득하길. 가끔은 내 무릎 위에 올라와 골골대던 네 무게가 그리워.',
    fur: 0xffd98f, furDark: 0xf0b65a, accent: 0xc6b4ef
  },
  {
    id: 'sample-monggeul', slot: 'sample', name: '몽글', species: 'small',
    crossed: '2025-06-11', birthday: '2021-04-02', symbol: 'paw', phrase: '작은 발에 큰 사랑을 남겼어',
    letter: '작은 발로 내 마음에 큰 자리를 남기고 갔어. 별빛 정원에서 사과 한 조각 맛있게 먹고 맘껏 뛰어놀렴.',
    fur: 0xfff1e2, furDark: 0xefd4bd, accent: 0xa6d3ee
  },
  {
    id: 'sample-kongi', slot: 'sample', name: '콩이', species: 'dog',
    crossed: '2024-09-15', birthday: '2012-12-01', symbol: 'cross', phrase: '그곳에선 아프지 마, 사랑해',
    letter: '산책길마다 네 발소리가 들려. 별빛이 된 너를 언제나 그리워해. 좋아하던 공도 잊지 않고 챙겨줄게.',
    fur: 0x5b504c, furDark: 0x3d3532, accent: 0xffe08a
  }
];

/* 광장 보드 — 다른 보호자들의 따뜻한 추모 한마디 */
export const GUARDIAN_NOTES = [
  { nick: '초코맘', ago: '2시간 전', text: '초코야, 너 좋아하던 산책 코스에 벚꽃이 폈어. 별에서도 냄새 맡을 수 있지?' },
  { nick: '달빛집사', ago: '5시간 전', text: '보고 싶은 마음은 사랑했던 만큼 커지는 거라고 하더라고요. 오늘도 많이 사랑했어요.' },
  { nick: '레오누나', ago: '어제', text: '무지개다리 끝에서 우리 레오가 제일 먼저 뛰어올 거예요. 그때까지 잘 지내렴.' },
  { nick: '콩이언니', ago: '어제', text: '아직도 간식 봉지 소리에 알림이 울리던 기억이 나요. 오늘은 좋아하던 사과를 올려놨어요.' },
  { nick: '포근한담요', ago: '2일 전', text: '세상에서 제일 포근한 담요가 되어줘서 고마워. 그곳은 아프지 않은 곳이라 믿어.' },
  { nick: '별별이', ago: '3일 전', text: '작은 발자국이 남긴 큰 빈자리를 오늘도 조심히 안아봐요.' },
  { nick: '하늘이아빠', ago: '3일 전', text: '하늘이야, 무지개다리는 어때? 꽃밭이 참 넓다고 들었어. 마음껏 뛰어놀렴.' },
  { nick: '보리언니', ago: '4일 전', text: '창가의 햇살이 유난히 길게 머문 날에는 보리가 와서 앉아 있는 것 같아요.' },
  { nick: '뭉치맘', ago: '5일 전', text: '기억해줄 사람이 있는 한 우리 아이는 영원히 살아 있어요.' },
  { nick: '구름이', ago: '6일 전', text: '오늘 기일이었어요. 3년이 지나도 네 이름을 부르면 마음이 뭉클해져요.' }
];

/* 별빛 지기 루미의 위로 답장 */
export const NPC_GREETINGS = [
  '어서 오세요, 집사님. 기억의 나무가 오늘도 따뜻하게 빛나고 있어요.',
  '별빛 정원에 오신 걸 환영해요. 천천히 걸어보세요 🌟',
  '우리 아이들은 무지개다리 너머에서 늘 행복하게 뛰어놀고 있답니다.'
];
export const NPC_REPLIES = [
  '소중한 마음을 남겨주셔서 고마워요. 분명 아이에게 닿았을 거예요 🌟',
  '그리움이 깊은 만큼 사랑도 깊었던 거예요. 오늘도 따뜻한 기억에 기대어 보세요.',
  '기억해 주는 사람이 있는 한, 아이는 영원히 곁에 있어요 💛',
  '한 마디 한 마디가 기억의 나무에 별빛으로 남았어요. 함께 애도해도 괜찮아요.',
  '오늘 하루도 아이가 그곳에서 포근히 잠들 수 있도록 함께 빌어요 🌙'
];
export const NPC_KEYWORD_REPLIES = [
  { keys: ['보고싶', '보고 싶', '그리'], reply: '보고 싶은 마음은 사랑했던 만큼 커지는 거예요. 조금 천천히 울어도 괜찮아요.' },
  { keys: ['미안', '후회'], reply: '집사님은 충분히 많이 사랑했어요. 아이는 집사님의 마음을 언제나 다 알고 있답니다.' },
  { keys: ['기일', '생일', '며칠'], reply: '잊지 않고 찾아와 주는 것만으로도 아이는 기뻐할 거예요. 오늘 마음을 특히 다정하게 전해 주세요.' },
  { keys: ['괜찮', '힘들', '울'], reply: '힘들면 잠시 벤치에 앉아 쉬어가세요. 별빛 정원은 집사님을 위한 곳이기도 하답니다.' }
];

export const WISH_COLORS = [
  { key: 'gold', label: '별빛 금', hex: '#ffd76a', three: 0xffd76a },
  { key: 'rose', label: '복숭아', hex: '#ffa3b5', three: 0xffa3b5 },
  { key: 'lilac', label: '라벤더', hex: '#c9b0ff', three: 0xc9b0ff },
  { key: 'mint', label: '민트', hex: '#a5ead0', three: 0xa5ead0 },
  { key: 'sky', label: '하늘', hex: '#9dd3ff', three: 0x9dd3ff }
];

export const PREMIUM_PLANS = [
  { id: 'free', icon: '🌱', name: '기본 추모관', price: '무료', tag: '지금 체험 중', features: ['우리 아이 추모칸 3개 (평생 보관)', '사진 액자 · 추모 편지 · 기일/생일 D-day', '꽃다발 · 간식 · 장난감 · 별빛 등불 공양', '기억의 나무 소원등 · 위로 한마디'] },
  { id: 'premium', icon: '💎', name: '프리미엄 추모관', price: '월 4,900원', tag: '출시 예정', features: ['무제한 앨범 — 우리 아이 사진 100장 아카이브', '프리미엄 전용 추모칸 · 황금 별빛 액자', '기일 · 생일 리마인드 알림', '고화질 평생 소장 앨범 · 가족 공동 초대', '광고 없는 조용한 정원'] }
];

export const HELP_LINES = [
  '왼쪽 조이스틱으로 걸어 다닐 수 있어요.',
  '화면을 드래그하면 정원을 둘러볼 수 있어요.',
  '추모칸에 다가가면 꽃다발·간식·장난감·별빛 등불을 올릴 수 있어요.'
];
