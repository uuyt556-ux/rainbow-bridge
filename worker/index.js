/* ============================================================
   별빛 무지개다리 — 실시간 서버 (rainbow-bridge-chat)
   Cloudflare Workers + Durable Object(SQLite 저장소) · 무료 플랜 0원
   - 회원가입 · 로그인 · 로그아웃 · 30일 세션 · 회원 탈퇴 · 아바타(집사 캐릭터) 저장
   - 구역(야외 정원 · 1~5관)별 WebSocket 실시간 접속 · 위치 · 자세 · 앉기 동기화
   - 광장 채팅: 접속 시점 이후의 실시간 대화만 표시(과거 이력 미노출)
   - 친구(검색 · 요청 · 수락 · 거절 · 삭제) · 1:1 톡 · 단체톡(비참여자 403)
   - Durable Object 클래스 Room 하나를
       · 'auth'         → 회원 · 세션 · 친구 · 방 · 접속 상태(presence) SQLite
       · 'zone:<구역>'  → 구역별 실시간 WebSocket 방
     으로 나누어 사용한다.
   ============================================================ */

const SERVICE = 'rainbow-bridge-chat';
const VERSION = '1.0.0';

/* ── 구역 ── */
const ZONE_LABELS = {
  outdoor: '야외 정원',
  hall1: '1관 별빛 추모관',
  hall2: '2관 온실 보타닉관',
  hall3: '3관 한옥 달빛관',
  hall4: '4관 구름 갤러리관',
  hall5: '5관 별빛 도서관관'
};
const ZONE_KEYS = Object.keys(ZONE_LABELS);

/* ── 집사 아바타(캐릭터) 4종 — js/data.js AVATARS 와 동일 ── */
const AVATAR_IDS = ['peach', 'mint', 'lavender', 'sky'];
const pickAvatar = (v) => (AVATAR_IDS.indexOf(String(v == null ? '' : v)) >= 0 ? String(v) : 'peach');

/* ── 제한 값 ── */
const MAX_TEXT = 80;              // 광장 채팅 80자
const MAX_DM = 200;               // 1:1 · 단체톡 200자
const MAX_NICK = 12;
const RATE_MS = 950;              // 광장 도배 방지 쿨다운
const HISTORY_MAX = 30;           // 광장 실시간 버퍼(메모리) 최근 30개
const ACTIVE_MS = 30000;          // 30초 안에 신호가 있는 접속자만 표시
const BOUND = 120;                // 월드 좌표 범위(±120m)
const PRESENCE_TTL = 45000;       // 접속 상태(presence) 유효 시간
const DEFAULT_NICK = '별빛집사';

/* ── 회원 · 세션 ── */
const AUTH_SESSION_TTL = 30 * 24 * 3600 * 1000;   // 세션 30일
const PBKDF2_ITER = 100000;                       // PBKDF2-SHA256 반복(Workers WebCrypto 상한 100,000)
const USERNAME_RE = /^[A-Za-z0-9가-힣._@+\-]{2,32}$/;

const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return toHex(a); };
async function pbkdf2Hex(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array((saltHex.match(/../g) || []).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: PBKDF2_ITER, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

/* ── CORS — woncheollab.com 과 로컬 테스트만 허용 ── */
function originAllowed(origin) {
  if (!origin) return true; // curl · 네이티브 요청 등 브라우저 밖 요청
  if (origin === 'https://woncheollab.com') return true;
  if (origin === 'https://www.woncheollab.com') return true;
  if (/^http:\/\/localhost(:\d+)?$/.test(origin)) return true;
  if (/^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) return true;
  return false;
}
function corsHeaders(origin) {
  const h = new Headers();
  if (origin && originAllowed(origin)) { h.set('Access-Control-Allow-Origin', origin); h.set('Vary', 'Origin'); }
  else if (!origin) h.set('Access-Control-Allow-Origin', '*');
  h.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  h.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  h.set('Access-Control-Max-Age', '86400');
  return h;
}
function json(body, status, origin) {
  const h = corsHeaders(origin);
  h.set('Content-Type', 'application/json; charset=utf-8');
  h.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(body), { status: status || 200, headers: h });
}

/* ── 텍스트 정리 (제어문자 제거 · 욕설 마스킹 · 길이 제한) ── */
const BAD_WORDS = [
  '씨발', '시발', '씨빨', '시팔', 'ㅅㅂ', 'ㅆㅂ', '좆', '병신', 'ㅂㅅ',
  '개새끼', '지랄', '닥쳐', '꺼져', '미친놈', '미친년',
  'fuck', 'shit', 'bitch', 'asshole', 'dick'
];
function cleanText(raw, max) {
  let t = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length > max) t = t.slice(0, max);
  const low = t.toLowerCase();
  for (const w of BAD_WORDS) {
    if (!low.includes(w)) continue;
    const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    t = t.replace(re, '＊'.repeat(Math.min(4, w.length)));
  }
  return t;
}
function cleanNick(raw) {
  const t = String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const cut = t.length > MAX_NICK ? t.slice(0, MAX_NICK) : t;
  return cleanText(cut, MAX_NICK) || DEFAULT_NICK;
}
function cleanSpot(raw) {
  return String(raw == null ? '' : raw)
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}
function normRot(v) {
  let r = Number(v);
  if (!Number.isFinite(r)) return 0;
  r = ((r % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  return Math.round(r * 1000) / 1000;
}
const num = (v, min, max) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
};

/* ============================================================
   Durable Object — Room
   ============================================================ */
export class Room {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.history = [];          // 광장 실시간 버퍼(메모리 · 저장하지 않음)
    this.rateMap = new Map();   // 방 메시지 쿨다운
    this.rl = new Map();        // IP 요청 제한
    this.sql = (state.storage && state.storage.sql) ? state.storage.sql : null;
    this.schemaReady = false;
  }

  /* ───────── SQLite 스키마 (auth 방에서만 사용) ───────── */
  ensureSchema() {
    if (this.schemaReady) return;
    if (!this.sql) return;
    try {
      this.sql.exec('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL, username_key TEXT NOT NULL UNIQUE, nickname TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT \'peach\', salt TEXT NOT NULL, hash TEXT NOT NULL, created_at INTEGER NOT NULL)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS friends (id INTEGER PRIMARY KEY AUTOINCREMENT, requester_id INTEGER NOT NULL, addressee_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT \'pending\', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, UNIQUE(requester_id, addressee_id))');
      this.sql.exec('CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT \'group\', owner_id INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS group_members (group_id TEXT NOT NULL, user_id INTEGER NOT NULL, joined_at INTEGER NOT NULL, last_read INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(group_id, user_id))');
      this.sql.exec('CREATE TABLE IF NOT EXISTS group_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT NOT NULL, user_id INTEGER NOT NULL, nick TEXT NOT NULL, text TEXT NOT NULL, ts INTEGER NOT NULL)');
      this.sql.exec('CREATE INDEX IF NOT EXISTS idx_group_messages_gid ON group_messages(group_id, id)');
      this.sql.exec('CREATE TABLE IF NOT EXISTS presence (user_id INTEGER PRIMARY KEY, zone TEXT NOT NULL, spot TEXT NOT NULL DEFAULT \'\', ts INTEGER NOT NULL, sid TEXT NOT NULL DEFAULT \'\')');
      this.schemaReady = true;
    } catch (e) { /* 이미 있거나 SQLite 미지원 */ }
  }

  sqlRows(sqlText, ...args) {
    if (!this.sql) return [];
    try { return this.sql.exec(sqlText, ...args).toArray(); } catch (e) { return []; }
  }

  /* ───────── IP 요청 제한 ───────── */
  hitLimit(key, max, winMs) {
    const now = Date.now();
    if (this.rl.size > 4000) this.rl.clear();
    let a = this.rl.get(key);
    if (!a || now - a.t > winMs) { a = { t: now, n: 0 }; this.rl.set(key, a); }
    a.n++;
    return a.n > max;
  }

  /* ───────── 공통: 회원 보기 ───────── */
  authUserView(row) {
    if (!row) return null;
    return { id: row.id, username: row.username, nickname: row.nickname, avatar: pickAvatar(row.avatar) };
  }
  userCard(row) {
    const id = row.uid != null ? row.uid : row.id;
    return { id, userId: id, username: row.username || '', nickname: row.nickname, avatar: pickAvatar(row.avatar) };
  }

  async createSession(userId) {
    const token = randomHex(32);
    const now = Date.now();
    try {
      this.sql.exec('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', token, userId, now, now + AUTH_SESSION_TTL);
      this.sql.exec('DELETE FROM sessions WHERE expires_at < ?', now);
    } catch (e) { /* 무시 */ }
    return token;
  }
  bearerToken(request) {
    const h = request.headers.get('Authorization') || '';
    const m = h.match(/^Bearer\s+([A-Fa-f0-9]+)$/);
    return m ? m[1] : null;
  }
  sessionUser(request) {
    const token = this.bearerToken(request);
    if (!token) return null;
    const rows = this.sqlRows('SELECT u.id, u.username, u.nickname, u.avatar, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?', token);
    const row = rows[0];
    if (!row || (row.expires_at || 0) < Date.now()) return null;
    return { user: this.authUserView(row), token };
  }

  /* ───────── 접속 상태(presence) ───────── */
  cleanupPresence(now) {
    try { this.sql.exec('DELETE FROM presence WHERE ts < ?', now - PRESENCE_TTL); } catch (e) { /* 무시 */ }
  }
  presenceMap(now) {
    const out = new Map();
    const rows = this.sqlRows('SELECT user_id, zone, spot, ts FROM presence WHERE ts >= ?', now - PRESENCE_TTL);
    for (const r of rows) out.set(r.user_id, { zone: r.zone, spot: r.spot || '', ts: r.ts });
    return out;
  }
  decoratePresence(card, pm) {
    const p = pm.get(card.userId);
    if (p) {
      card.online = true;
      card.zone = p.zone;
      card.zoneLabel = ZONE_LABELS[p.zone] || '';
      card.spot = p.spot || '';
    } else {
      card.online = false;
      card.zone = null;
      card.zoneLabel = '';
      card.spot = '';
    }
    return card;
  }

  /* ───────── 친구 · 방 도우미 ───────── */
  areFriends(a, b) {
    return !!this.sqlRows("SELECT id FROM friends WHERE status = 'accepted' AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)) LIMIT 1", a, b, b, a)[0];
  }
  friendRows(uid) {
    return this.sqlRows(
      'SELECT f.id AS fid, f.requester_id, f.addressee_id, f.status, f.created_at, f.updated_at, u.id AS uid, u.username, u.nickname, u.avatar ' +
      'FROM friends f JOIN users u ON (u.id = f.requester_id OR u.id = f.addressee_id) ' +
      'WHERE (f.requester_id = ? OR f.addressee_id = ?) AND u.id != ? ORDER BY f.updated_at DESC', uid, uid, uid);
  }
  friendBuckets(uid, pm) {
    const out = { friends: [], incoming: [], outgoing: [], rel: {} };
    for (const r of this.friendRows(uid)) {
      const card = this.decoratePresence(this.userCard(r), pm || new Map());
      if (r.status === 'accepted') { out.friends.push({ ...card, since: r.updated_at, friendshipId: r.fid }); out.rel[card.userId] = 'friends'; continue; }
      if (r.addressee_id === uid) { out.incoming.push({ ...card, requestId: r.fid, at: r.created_at }); out.rel[card.userId] = 'incoming'; }
      else { out.outgoing.push({ ...card, requestId: r.fid, at: r.created_at }); out.rel[card.userId] = 'outgoing'; }
    }
    return out;
  }
  groupSummary(g, meId) {
    const members = this.sqlRows('SELECT m.user_id, m.joined_at, m.last_read, u.username, u.nickname, u.avatar FROM group_members m JOIN users u ON u.id = m.user_id WHERE m.group_id = ? ORDER BY m.joined_at ASC, m.user_id ASC', g.id);
    const mine = members.find((m) => m.user_id === meId);
    if (!mine) return null;
    const last = this.sqlRows('SELECT * FROM group_messages WHERE group_id = ? ORDER BY id DESC LIMIT 1', g.id)[0] || null;
    const un = this.sqlRows('SELECT COUNT(*) AS c FROM group_messages WHERE group_id = ? AND id > ? AND user_id != ?', g.id, mine.last_read || 0, meId)[0];
    return {
      id: g.id, name: g.name, kind: g.kind, ownerId: g.owner_id, createdAt: g.created_at, updatedAt: g.updated_at,
      members: members.map((m) => ({ id: m.user_id, userId: m.user_id, nickname: m.nickname, avatar: pickAvatar(m.avatar) })),
      memberCount: members.length,
      lastMessage: last ? { id: last.id, userId: last.user_id, nick: last.nick, text: last.text, ts: last.ts } : null,
      unread: un ? un.c : 0, lastRead: mine.last_read || 0
    };
  }

  /* ============================================================
     회원 API (/api/auth/*)
     ============================================================ */
  async handleAuth(request, url, origin) {
    if (!this.sql) return json({ ok: false, error: 'auth_unavailable' }, 503, origin);
    const path = url.pathname;
    const method = request.method;
    const ip = request.headers.get('CF-Connecting-IP') || 'x';
    const body = () => request.json().catch(() => null);

    if (path === '/api/auth/register' && method === 'POST') {
      if (this.hitLimit('reg:' + ip, 15, 10 * 60 * 1000)) return json({ ok: false, error: 'rate' }, 429, origin);
      const b = await body();
      if (!b) return json({ ok: false, error: 'bad_json' }, 400, origin);
      const username = String(b.username == null ? '' : b.username).trim();
      const password = String(b.password == null ? '' : b.password);
      const nickRaw = String(b.nickname == null ? '' : b.nickname).trim();
      if (!USERNAME_RE.test(username)) return json({ ok: false, error: 'bad_username' }, 400, origin);
      if (password.length < 4 || password.length > 128) return json({ ok: false, error: 'bad_password' }, 400, origin);
      if (!nickRaw) return json({ ok: false, error: 'bad_nickname' }, 400, origin);
      const nickname = cleanNick(nickRaw);
      const avatar = pickAvatar(b.avatar);
      const key = username.toLowerCase();
      if (this.sqlRows('SELECT id FROM users WHERE username_key = ?', key).length) return json({ ok: false, error: 'taken' }, 409, origin);
      const salt = randomHex(16);
      const hash = await pbkdf2Hex(password, salt);
      try {
        this.sql.exec('INSERT INTO users (username, username_key, nickname, avatar, salt, hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', username, key, nickname, avatar, salt, hash, Date.now());
      } catch (e) {
        return json({ ok: false, error: 'taken' }, 409, origin);
      }
      const row = this.sqlRows('SELECT id, username, nickname, avatar FROM users WHERE username_key = ?', key)[0];
      const token = await this.createSession(row.id);
      return json({ ok: true, token, user: this.authUserView(row) }, 200, origin);
    }

    if (path === '/api/auth/login' && method === 'POST') {
      if (this.hitLimit('login:' + ip, 40, 5 * 60 * 1000)) return json({ ok: false, error: 'rate' }, 429, origin);
      const b = await body();
      if (!b) return json({ ok: false, error: 'bad_json' }, 400, origin);
      const username = String(b.username == null ? '' : b.username).trim();
      const password = String(b.password == null ? '' : b.password);
      if (!username || !password) return json({ ok: false, error: 'bad_credentials' }, 400, origin);
      const row = this.sqlRows('SELECT * FROM users WHERE username_key = ?', username.toLowerCase())[0];
      if (!row) return json({ ok: false, error: 'no_user' }, 404, origin);
      const hash = await pbkdf2Hex(password, row.salt);
      if (hash !== row.hash) return json({ ok: false, error: 'wrong_password' }, 401, origin);
      const token = await this.createSession(row.id);
      return json({ ok: true, token, user: this.authUserView(row) }, 200, origin);
    }

    if (path === '/api/auth/me' && (method === 'GET' || method === 'POST')) {
      const s = this.sessionUser(request);
      if (!s) return json({ ok: false, error: 'unauthorized' }, 401, origin);
      return json({ ok: true, user: s.user }, 200, origin);
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      const token = this.bearerToken(request);
      if (token) { try { this.sql.exec('DELETE FROM sessions WHERE token = ?', token); } catch (e) { /* 무시 */ } }
      return json({ ok: true }, 200, origin);
    }

    if (path === '/api/auth/avatar' && method === 'POST') {
      const s = this.sessionUser(request);
      if (!s) return json({ ok: false, error: 'unauthorized' }, 401, origin);
      const b = await body();
      const raw = (b && (b.avatar != null ? b.avatar : b.avatarId)) != null ? (b.avatar != null ? b.avatar : b.avatarId) : '';
      if (AVATAR_IDS.indexOf(String(raw)) < 0) return json({ ok: false, error: 'bad_avatar' }, 400, origin);
      try { this.sql.exec('UPDATE users SET avatar = ? WHERE id = ?', String(raw), s.user.id); } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
      const row = this.sqlRows('SELECT id, username, nickname, avatar FROM users WHERE id = ?', s.user.id)[0];
      return json({ ok: true, user: this.authUserView(row) }, 200, origin);
    }

    /* 회원 탈퇴 — 로그인 토큰으로 본인 확인 후 세션 · 친구 · 방 · 접속 상태 · 회원 행을 정리 */
    if (path === '/api/auth/delete' && method === 'POST') {
      const s = this.sessionUser(request);
      if (!s) return json({ ok: false, error: 'unauthorized' }, 401, origin);
      const userId = s.user.id;
      try {
        this.sql.exec('DELETE FROM sessions WHERE user_id = ?', userId);
        this.sql.exec('DELETE FROM presence WHERE user_id = ?', userId);
        this.sql.exec('DELETE FROM friends WHERE requester_id = ? OR addressee_id = ?', userId, userId);
        const myGroups = this.sqlRows('SELECT group_id FROM group_members WHERE user_id = ?', userId);
        this.sql.exec('DELETE FROM group_members WHERE user_id = ?', userId);
        for (const mg of myGroups) {
          const remain = this.sqlRows('SELECT user_id FROM group_members WHERE group_id = ? ORDER BY joined_at ASC, user_id ASC', mg.group_id);
          if (!remain.length) {
            this.sql.exec('DELETE FROM group_messages WHERE group_id = ?', mg.group_id);
            this.sql.exec('DELETE FROM groups WHERE id = ?', mg.group_id);
          } else {
            const g = this.sqlRows('SELECT owner_id FROM groups WHERE id = ?', mg.group_id)[0];
            if (g && g.owner_id === userId) this.sql.exec('UPDATE groups SET owner_id = ? WHERE id = ?', remain[0].user_id, mg.group_id);
          }
        }
        this.sql.exec('DELETE FROM users WHERE id = ?', userId);
      } catch (e) {
        return json({ ok: false, error: 'server_error' }, 500, origin);
      }
      return json({ ok: true, deleted: true, user: { id: userId, username: s.user.username } }, 200, origin);
    }

    return json({ ok: false, error: 'not_found' }, 404, origin);
  }

  /* ============================================================
     친구 · 1:1 · 단체방 API (/api/friends/* · /api/groups/*)
     ============================================================ */
  async handleSocial(request, url, origin) {
    if (!this.sql) return json({ ok: false, error: 'auth_unavailable' }, 503, origin);
    const path = url.pathname;
    const method = request.method;
    const s = this.sessionUser(request);
    if (!s) return json({ ok: false, error: 'unauthorized' }, 401, origin);
    const me = s.user;
    const meId = me.id;
    const readBody = () => request.json().catch(() => null);
    const now = Date.now();

    /* ══ 친구 ══ */
    if (path === '/api/friends' && method === 'GET') {
      this.cleanupPresence(now);
      const pm = this.presenceMap(now);
      const b = this.friendBuckets(meId, pm);
      return json({ ok: true, friends: b.friends, incoming: b.incoming, outgoing: b.outgoing }, 200, origin);
    }
    if (path === '/api/friends/search' && method === 'GET') {
      const q = String(url.searchParams.get('q') == null ? '' : url.searchParams.get('q')).trim().slice(0, 24);
      if (!q) return json({ ok: false, error: 'empty_query' }, 400, origin);
      if (this.hitLimit('search:' + meId, 60, 60 * 1000)) return json({ ok: false, error: 'rate' }, 429, origin);
      const esc = q.replace(/[\\%_]/g, (m) => '\\' + m);
      const like = '%' + esc + '%';
      this.cleanupPresence(now);
      const pm = this.presenceMap(now);
      const rows = this.sqlRows("SELECT id, username, nickname, avatar FROM users WHERE id != ? AND (nickname LIKE ? ESCAPE '\\' OR username LIKE ? ESCAPE '\\') ORDER BY id DESC LIMIT 20", meId, like, like);
      const b = this.friendBuckets(meId, pm);
      const results = rows.map((r) => ({ ...this.decoratePresence(this.userCard(r), pm), relation: b.rel[r.id] || 'none' }));
      return json({ ok: true, results }, 200, origin);
    }
    if (path === '/api/friends/nearby' && method === 'GET') {
      this.cleanupPresence(now);
      const pm = this.presenceMap(now);
      const myZone = ZONE_KEYS.indexOf(url.searchParams.get('zone')) >= 0 ? url.searchParams.get('zone') : '';
      const b = this.friendBuckets(meId, pm);
      const ids = Array.from(pm.keys()).filter((id) => id !== meId);
      const users = [];
      for (const id of ids) {
        const r = this.sqlRows('SELECT id, username, nickname, avatar FROM users WHERE id = ?', id)[0];
        if (!r) continue;
        const card = this.decoratePresence(this.userCard(r), pm);
        users.push({ ...card, relation: b.rel[id] || 'none', sameZone: !!myZone && card.zone === myZone });
      }
      users.sort((a, c) => (Number(c.sameZone) - Number(a.sameZone)) || ((a.nickname || '').localeCompare(c.nickname || '', 'ko')));
      return json({ ok: true, users }, 200, origin);
    }
    if (path === '/api/friends/request' && method === 'POST') {
      if (this.hitLimit('freq:' + meId, 30, 60 * 1000)) return json({ ok: false, error: 'rate' }, 429, origin);
      const body = await readBody();
      const targetId = parseInt(body && body.userId, 10);
      if (!Number.isFinite(targetId) || targetId <= 0) return json({ ok: false, error: 'bad_target' }, 400, origin);
      if (targetId === meId) return json({ ok: false, error: 'self' }, 400, origin);
      const target = this.sqlRows('SELECT id, username, nickname, avatar FROM users WHERE id = ?', targetId)[0];
      if (!target) return json({ ok: false, error: 'no_user' }, 404, origin);
      const fwd = this.sqlRows('SELECT * FROM friends WHERE requester_id = ? AND addressee_id = ?', meId, targetId)[0];
      const rev = this.sqlRows('SELECT * FROM friends WHERE requester_id = ? AND addressee_id = ?', targetId, meId)[0];
      if ((fwd && fwd.status === 'accepted') || (rev && rev.status === 'accepted')) return json({ ok: true, status: 'friends', user: this.userCard(target) }, 200, origin);
      if (fwd && fwd.status === 'pending') return json({ ok: true, status: 'outgoing', user: this.userCard(target) }, 200, origin);
      if (rev && rev.status === 'pending') {
        try { this.sql.exec("UPDATE friends SET status = 'accepted', updated_at = ? WHERE id = ?", now, rev.id); } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
        return json({ ok: true, status: 'friends', auto: true, user: this.userCard(target) }, 200, origin);
      }
      try {
        if (fwd) this.sql.exec("UPDATE friends SET status = 'pending', created_at = ?, updated_at = ? WHERE id = ?", now, now, fwd.id);
        else this.sql.exec("INSERT INTO friends (requester_id, addressee_id, status, created_at, updated_at) VALUES (?, ?, 'pending', ?, ?)", meId, targetId, now, now);
      } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
      return json({ ok: true, status: 'outgoing', user: this.userCard(target) }, 200, origin);
    }
    if (path === '/api/friends/accept' && method === 'POST') {
      const body = await readBody();
      const targetId = parseInt(body && body.userId, 10);
      if (!Number.isFinite(targetId) || targetId <= 0) return json({ ok: false, error: 'bad_target' }, 400, origin);
      const rev = this.sqlRows("SELECT * FROM friends WHERE requester_id = ? AND addressee_id = ? AND status = 'pending'", targetId, meId)[0];
      if (!rev) return json({ ok: false, error: 'no_request' }, 404, origin);
      try { this.sql.exec("UPDATE friends SET status = 'accepted', updated_at = ? WHERE id = ?", now, rev.id); } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
      return json({ ok: true, status: 'friends' }, 200, origin);
    }
    if (path === '/api/friends/remove' && method === 'POST') {
      const body = await readBody();
      const targetId = parseInt(body && body.userId, 10);
      if (!Number.isFinite(targetId) || targetId <= 0) return json({ ok: false, error: 'bad_target' }, 400, origin);
      try { this.sql.exec('DELETE FROM friends WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)', meId, targetId, targetId, meId); } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
      return json({ ok: true }, 200, origin);
    }

    /* ══ 1:1 · 단체방 ══ */
    if (path === '/api/groups' && method === 'GET') {
      const rows = this.sqlRows('SELECT g.* FROM groups g JOIN group_members m ON m.group_id = g.id WHERE m.user_id = ?', meId);
      const groups = rows.map((g) => this.groupSummary(g, meId)).filter(Boolean);
      groups.sort((a, b) => ((b.lastMessage ? b.lastMessage.ts : b.updatedAt || 0) - (a.lastMessage ? a.lastMessage.ts : a.updatedAt || 0)));
      return json({ ok: true, groups }, 200, origin);
    }
    if (path === '/api/groups' && method === 'POST') {
      if (this.hitLimit('gnew:' + meId, 30, 60 * 1000)) return json({ ok: false, error: 'rate' }, 429, origin);
      const body = await readBody();
      if (!body) return json({ ok: false, error: 'bad_json' }, 400, origin);
      const rawIds = Array.isArray(body.memberIds) ? body.memberIds : (body.memberId != null ? [body.memberId] : []);
      const ids = [];
      for (const v of rawIds.slice(0, 12)) {
        const n = parseInt(v, 10);
        if (Number.isFinite(n) && n > 0 && n !== meId && ids.indexOf(n) < 0) ids.push(n);
      }
      if (!ids.length) return json({ ok: false, error: 'no_members' }, 400, origin);
      if (ids.length > 11) return json({ ok: false, error: 'too_many' }, 400, origin);
      for (const id of ids) {
        if (!this.sqlRows('SELECT id FROM users WHERE id = ?', id)[0]) return json({ ok: false, error: 'no_user' }, 404, origin);
        if (!this.areFriends(meId, id)) return json({ ok: false, error: 'not_friend' }, 403, origin);
      }
      const kind = ids.length === 1 ? 'dm' : 'group';
      if (kind === 'dm') {
        const ex = this.sqlRows("SELECT g.* FROM groups g JOIN group_members m1 ON m1.group_id = g.id AND m1.user_id = ? JOIN group_members m2 ON m2.group_id = g.id AND m2.user_id = ? WHERE g.kind = 'dm' AND (SELECT COUNT(*) FROM group_members m3 WHERE m3.group_id = g.id) = 2 LIMIT 1", meId, ids[0])[0];
        if (ex) return json({ ok: true, group: this.groupSummary(ex, meId), existing: true }, 200, origin);
      }
      const gid = 'g' + randomHex(6);
      let name = cleanText(body.name, 30);
      if (!name) {
        const names = [];
        for (const id of ids.slice(0, 3)) {
          const u = this.sqlRows('SELECT nickname FROM users WHERE id = ?', id)[0];
          if (u) names.push(u.nickname);
        }
        name = kind === 'dm' ? (names[0] || '1:1 대화') : (names.length ? (names[0] + (ids.length > 1 ? ' 외 ' + (ids.length - 1) + '명' : '')) : '단체방');
      }
      try {
        this.sql.exec('INSERT INTO groups (id, name, kind, owner_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', gid, name, kind, meId, now, now);
        this.sql.exec('INSERT INTO group_members (group_id, user_id, joined_at, last_read) VALUES (?, ?, ?, 0)', gid, meId, now);
        ids.forEach((id, i) => { this.sql.exec('INSERT INTO group_members (group_id, user_id, joined_at, last_read) VALUES (?, ?, ?, 0)', gid, id, now + i + 1); });
      } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
      const g = this.sqlRows('SELECT * FROM groups WHERE id = ?', gid)[0];
      return json({ ok: true, group: this.groupSummary(g, meId) }, 200, origin);
    }
    const gm = path.match(/^\/api\/groups\/([A-Za-z0-9_-]{3,24})(?:\/(messages|read|invite|leave|name))?$/);
    if (gm) {
      const gid = gm[1], action = gm[2] || '';
      const g = this.sqlRows('SELECT * FROM groups WHERE id = ?', gid)[0];
      if (!g) return json({ ok: false, error: 'not_found' }, 404, origin);
      const member = this.sqlRows('SELECT * FROM group_members WHERE group_id = ? AND user_id = ?', gid, meId)[0];
      // 방 참여자만 이력 조회 · 읽기 · 쓰기 가능. 비참여자는 403.
      if (!member) return json({ ok: false, error: 'not_member' }, 403, origin);

      if (!action && method === 'GET') return json({ ok: true, group: this.groupSummary(g, meId) }, 200, origin);

      if (action === 'messages' && method === 'GET') {
        const afterRaw = url.searchParams.get('after');
        let rows;
        if (afterRaw != null && afterRaw !== '') {
          const after = Math.max(0, parseInt(afterRaw, 10) || 0);
          rows = this.sqlRows('SELECT * FROM group_messages WHERE group_id = ? AND id > ? ORDER BY id ASC LIMIT 100', gid, after);
        } else {
          rows = this.sqlRows('SELECT * FROM (SELECT * FROM group_messages WHERE group_id = ? ORDER BY id DESC LIMIT 100) ORDER BY id ASC', gid);
        }
        const messages = rows.map((r) => ({ id: r.id, groupId: r.group_id, userId: r.user_id, nick: r.nick, text: r.text, ts: r.ts, mine: r.user_id === meId }));
        return json({ ok: true, messages, group: this.groupSummary(g, meId) }, 200, origin);
      }

      if (action === 'messages' && method === 'POST') {
        const body = await readBody();
        const text = cleanText(body && body.text, MAX_DM);
        if (!text) return json({ ok: false, error: 'empty' }, 400, origin);
        const rk = meId + ':' + gid;
        if (now - (this.rateMap.get(rk) || 0) < 350) return json({ ok: false, error: 'rate' }, 429, origin);
        this.rateMap.set(rk, now);
        if (this.rateMap.size > 3000) this.rateMap.clear();
        const nick = me.nickname || DEFAULT_NICK;
        let mid = 0;
        try {
          this.sql.exec('INSERT INTO group_messages (group_id, user_id, nick, text, ts) VALUES (?, ?, ?, ?, ?)', gid, meId, nick, text, now);
          mid = (this.sqlRows('SELECT last_insert_rowid() AS id')[0] || {}).id || 0;
          this.sql.exec('UPDATE groups SET updated_at = ? WHERE id = ?', now, gid);
          this.sql.exec('UPDATE group_members SET last_read = ? WHERE group_id = ? AND user_id = ?', mid, gid, meId);
          if (mid > 600) this.sql.exec('DELETE FROM group_messages WHERE group_id = ? AND id <= ?', gid, mid - 500);
        } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
        return json({ ok: true, message: { id: mid, groupId: gid, userId: meId, nick, text, ts: now, mine: true } }, 200, origin);
      }

      if (action === 'read' && method === 'POST') {
        const body = await readBody();
        const lastId = Math.max(0, parseInt(body && body.lastId, 10) || 0);
        try { this.sql.exec('UPDATE group_members SET last_read = MAX(last_read, ?) WHERE group_id = ? AND user_id = ?', lastId, gid, meId); } catch (e) { /* 무시 */ }
        return json({ ok: true }, 200, origin);
      }

      if (action === 'invite' && method === 'POST') {
        const body = await readBody();
        const targetId = parseInt(body && body.userId, 10);
        if (!Number.isFinite(targetId) || targetId <= 0) return json({ ok: false, error: 'bad_target' }, 400, origin);
        if (!this.sqlRows('SELECT id FROM users WHERE id = ?', targetId)[0]) return json({ ok: false, error: 'no_user' }, 404, origin);
        if (!this.areFriends(meId, targetId)) return json({ ok: false, error: 'not_friend' }, 403, origin);
        const cnt = (this.sqlRows('SELECT COUNT(*) AS c FROM group_members WHERE group_id = ?', gid)[0] || {}).c || 0;
        if (cnt >= 12) return json({ ok: false, error: 'full' }, 400, origin);
        try {
          if (g.kind === 'dm') this.sql.exec("UPDATE groups SET kind = 'group' WHERE id = ?", gid);
          this.sql.exec('INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at, last_read) VALUES (?, ?, ?, 0)', gid, targetId, now);
        } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
        const g2 = this.sqlRows('SELECT * FROM groups WHERE id = ?', gid)[0];
        return json({ ok: true, group: this.groupSummary(g2, meId) }, 200, origin);
      }

      if (action === 'name' && method === 'POST') {
        const body = await readBody();
        const name = cleanText(body && body.name, 30);
        if (!name) return json({ ok: false, error: 'empty' }, 400, origin);
        try { this.sql.exec('UPDATE groups SET name = ? WHERE id = ?', name, gid); } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
        return json({ ok: true, group: this.groupSummary(this.sqlRows('SELECT * FROM groups WHERE id = ?', gid)[0], meId) }, 200, origin);
      }

      if (action === 'leave' && method === 'POST') {
        let deleted = false, newOwnerId = null;
        try {
          this.sql.exec('DELETE FROM group_members WHERE group_id = ? AND user_id = ?', gid, meId);
          const remain = this.sqlRows('SELECT user_id FROM group_members WHERE group_id = ? ORDER BY joined_at ASC, user_id ASC', gid);
          if (!remain.length) {
            this.sql.exec('DELETE FROM group_messages WHERE group_id = ?', gid);
            this.sql.exec('DELETE FROM groups WHERE id = ?', gid);
            deleted = true;
          } else if (g.owner_id === meId) {
            newOwnerId = remain[0].user_id;
            this.sql.exec('UPDATE groups SET owner_id = ? WHERE id = ?', newOwnerId, gid);
          }
        } catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
        return json({ ok: true, deleted, newOwnerId }, 200, origin);
      }
      return json({ ok: false, error: 'not_found' }, 404, origin);
    }

    return json({ ok: false, error: 'not_found' }, 404, origin);
  }

  /* ───────── 내부(DO↔DO) — 세션 확인 · 접속 상태 ───────── */
  async handleInternal(request, url) {
    const b = await request.json().catch(() => null);
    if (url.pathname === '/internal/verify') {
      const token = b && typeof b.token === 'string' ? b.token : '';
      if (!/^[a-f0-9]{64}$/i.test(token)) return json({ ok: false, error: 'unauthorized' }, 401, '');
      const rows = this.sqlRows('SELECT u.id, u.username, u.nickname, u.avatar, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?', token);
      const row = rows[0];
      if (!row || (row.expires_at || 0) < Date.now()) return json({ ok: false, error: 'unauthorized' }, 401, '');
      return json({ ok: true, user: this.authUserView(row) }, 200, '');
    }
    if (url.pathname === '/internal/presence') {
      if (!b) return json({ ok: false }, 400, '');
      const uid = parseInt(b.uid, 10) || 0;
      if (uid <= 0) return json({ ok: false }, 400, '');
      const now = Date.now();
      try {
        if (b.op === 'clear') {
          const sid = String(b.sid || '').slice(0, 24);
          if (sid) this.sql.exec('DELETE FROM presence WHERE user_id = ? AND sid = ?', uid, sid);
          else this.sql.exec('DELETE FROM presence WHERE user_id = ?', uid);
        } else {
          const zone = ZONE_KEYS.indexOf(b.zone) >= 0 ? b.zone : 'outdoor';
          const spot = cleanSpot(b.spot);
          const sid = String(b.sid || '').slice(0, 24);
          this.sql.exec('INSERT INTO presence (user_id, zone, spot, ts, sid) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET zone = excluded.zone, spot = excluded.spot, ts = excluded.ts, sid = excluded.sid', uid, zone, spot, now, sid);
        }
      } catch (e) { /* 무시 */ }
      return json({ ok: true }, 200, '');
    }
    return json({ ok: false, error: 'not_found' }, 404, '');
  }

  /* ============================================================
     구역 방 — 실시간 접속 · 위치 동기화 · 광장 채팅
     ============================================================ */
  static blank(info) {
    return {
      id: info.id, uid: 0, nick: DEFAULT_NICK, avatar: 'peach', authed: false,
      zone: info.zone || 'outdoor',
      x: 0, z: 14.8, rot: Math.PI, sit: false, sm: 'chair', sh: 0.5, spot: '',
      joined: Date.now(), last: Date.now(), lastBcast: 0, lastChat: 0, lastPres: 0, presSpot: ''
    };
  }
  sockets() {
    try { return this.state.getWebSockets(); } catch (e) { return []; }
  }
  infoOf(ws) {
    try { return ws.deserializeAttachment(); } catch (e) { return null; }
  }
  save(ws, info) {
    try { ws.serializeAttachment(info); } catch (e) { /* 무시 */ }
  }
  peerView(a) {
    return {
      id: a.id, uid: a.uid || 0, nick: a.nick, avatar: a.avatar || 'peach', authed: !!a.authed,
      x: a.x, z: a.z, rot: a.rot, sit: !!a.sit, sm: a.sm || 'chair', sh: a.sh || 0.5, spot: a.spot || ''
    };
  }
  peerList(now, exceptId) {
    const out = [];
    for (const ws of this.sockets()) {
      const a = this.infoOf(ws);
      if (!a || !a.nick) continue;
      if (exceptId && a.id === exceptId) continue;
      if (now - (a.last || 0) > ACTIVE_MS) continue;
      out.push(this.peerView(a));
    }
    return out;
  }
  broadcast(obj, exceptId, authedOnly) {
    const msg = JSON.stringify(obj);
    for (const ws of this.sockets()) {
      const a = this.infoOf(ws);
      if (!a) continue;
      if (exceptId && a.id === exceptId) continue;
      if (authedOnly && !a.authed) continue;
      try { ws.send(msg); } catch (e) { /* 닫힌 소켓 무시 */ }
    }
  }
  addChat(entry) {
    // 광장 채팅은 저장하지 않고 실시간 버퍼(최근 30개 · 최대 10분)만 메모리에 유지한다.
    this.history.push(entry);
    if (this.history.length > HISTORY_MAX) this.history = this.history.slice(-HISTORY_MAX);
    const cutoff = Date.now() - 10 * 60 * 1000;
    while (this.history.length && this.history[0].ts < cutoff) this.history.shift();
  }
  async authStub() {
    return this.env.ROOMS.get(this.env.ROOMS.idFromName('auth'));
  }
  async verifyToken(token) {
    if (!/^[a-f0-9]{64}$/i.test(String(token || ''))) return null;
    try {
      const stub = await this.authStub();
      const res = await stub.fetch('https://auth.internal/internal/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      const data = await res.json();
      return data && data.ok && data.user ? data.user : null;
    } catch (e) { return null; }
  }
  async pushPresence(info) {
    if (!info.uid) return;
    info.lastPres = Date.now();
    info.presSpot = info.spot || '';
    try {
      const stub = await this.authStub();
      await stub.fetch('https://auth.internal/internal/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'set', uid: info.uid, zone: info.zone, spot: info.spot || '', sid: info.id }) });
    } catch (e) { /* 무시 */ }
  }
  async clearPresence(info) {
    if (!info.uid) return;
    try {
      const stub = await this.authStub();
      await stub.fetch('https://auth.internal/internal/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'clear', uid: info.uid, sid: info.id }) });
    } catch (e) { /* 무시 */ }
  }

  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const path = url.pathname;

    if (path.startsWith('/api/auth/')) { this.ensureSchema(); return this.handleAuth(request, url, origin); }
    if (path === '/api/friends' || path.startsWith('/api/friends/') || path === '/api/groups' || path.startsWith('/api/groups/')) {
      this.ensureSchema();
      try { return await this.handleSocial(request, url, origin); }
      catch (e) { return json({ ok: false, error: 'server_error' }, 500, origin); }
    }
    if (path === '/internal/verify' || path === '/internal/presence') { this.ensureSchema(); return this.handleInternal(request, url); }

    if (path === '/ws') {
      const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
      if (upgrade !== 'websocket') return json({ ok: false, error: 'websocket_required' }, 426, origin);
      if (!originAllowed(origin)) return json({ ok: false, error: 'origin_not_allowed' }, 403, origin);
      const zone = ZONE_KEYS.indexOf(url.searchParams.get('zone')) >= 0 ? url.searchParams.get('zone') : 'outdoor';
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.state.acceptWebSocket(server);
      const info = Room.blank({ id: 'u' + randomHex(4), zone });
      this.save(server, info);
      // 클라이언트가 곧바로 {t:'hello', token, ...} 를 보낸다 — 그때 인증하고 welcome 을 내려준다.
      return new Response(null, { status: 101, webSocket: client });
    }

    if (path === '/state') {
      const now = Date.now();
      const sinceRaw = url.searchParams.get('since');
      let chat = [];
      if (sinceRaw != null && sinceRaw !== '') {
        const since = Number(sinceRaw) || 0;
        chat = this.history.filter((m) => (m.ts || 0) > since);
      }
      const zone = ZONE_KEYS.indexOf(url.searchParams.get('zone')) >= 0 ? url.searchParams.get('zone') : 'outdoor';
      return json({ ok: true, now, activeMs: ACTIVE_MS, zone, zoneLabel: ZONE_LABELS[zone], users: this.peerList(now), chat }, 200, origin);
    }

    return json({ ok: true, service: SERVICE, room: true }, 200, origin);
  }

  async webSocketMessage(ws, raw) {
    const info = this.infoOf(ws);
    if (!info) return;
    if (typeof raw !== 'string' || raw.length > 4000) return;
    let m = null;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    const now = Date.now();

    if (m.t === 'hello') {
      const token = typeof m.token === 'string' ? m.token : '';
      const user = token ? await this.verifyToken(token) : null;
      if (user) {
        info.uid = user.id; info.nick = cleanNick(user.nickname); info.avatar = pickAvatar(user.avatar); info.authed = true;
      } else {
        info.uid = 0; info.authed = false; info.nick = cleanNick(m.nick); info.avatar = pickAvatar(m.avatar);
      }
      info.x = num(m.x, -BOUND, BOUND);
      info.z = num(m.z, -BOUND, BOUND);
      info.rot = normRot(m.rot);
      info.sit = !!m.sit;
      info.sm = m.sm === 'floor' ? 'floor' : 'chair';
      info.sh = num(m.sh, 0, 2);
      info.spot = cleanSpot(m.spot);
      info.last = now; info.lastBcast = 0;
      this.save(ws, info);
      try {
        ws.send(JSON.stringify({
          t: 'welcome',
          you: this.peerView(info),
          users: this.peerList(now, info.id),
          chat: [],
          zone: info.zone,
          zoneLabel: ZONE_LABELS[info.zone] || '',
          activeMs: ACTIVE_MS,
          now
        }));
      } catch (e) { /* 무시 */ }
      this.broadcast({ t: 'join', u: this.peerView(info) }, info.id);
      if (info.uid) { await this.pushPresence(info); this.save(ws, info); }
      return;
    }

    if (m.t === 'pos' || m.t === 'hb') {
      if (m.t === 'pos') {
        info.x = num(m.x, -BOUND, BOUND);
        info.z = num(m.z, -BOUND, BOUND);
        info.rot = normRot(m.rot);
        info.sit = !!m.sit;
        info.sm = m.sm === 'floor' ? 'floor' : 'chair';
        info.sh = num(m.sh, 0, 2);
        const spot = cleanSpot(m.spot);
        if (spot !== info.spot) info.spot = spot;
      }
      info.last = now;
      let dirty = true;
      if (m.t === 'pos' && now - (info.lastBcast || 0) >= 55) {
        info.lastBcast = now;
        this.broadcast({ t: 'pos', u: this.peerView(info) }, info.id);
      }
      if (info.uid && (now - (info.lastPres || 0) >= 4000 || (info.spot || '') !== (info.presSpot || ''))) {
        await this.pushPresence(info);
      }
      if (dirty) this.save(ws, info);
      return;
    }

    if (m.t === 'chat') {
      const cid = m.cid ? String(m.cid).slice(0, 24) : null;
      const err = (code) => { try { ws.send(JSON.stringify({ t: 'err', code, cid })); } catch (e) { /* 무시 */ } };
      if (!info.authed || !info.uid) { err('login_required'); return; }
      const text = cleanText(m.text, MAX_TEXT);
      if (!text) { err('empty'); return; }
      if (now - (info.lastChat || 0) < RATE_MS) { err('rate'); return; }
      info.lastChat = now; info.last = now;
      this.save(ws, info);
      const entry = { id: 'm' + randomHex(4), cid, author: info.id, uid: info.uid, nick: info.nick, avatar: info.avatar, text, ts: now, zone: info.zone };
      this.addChat(entry);
      this.broadcast({ t: 'chat', m: entry }, null, true);
      return;
    }

    if (m.t === 'leave') {
      this.broadcast({ t: 'leave', id: info.id }, info.id);
      await this.clearPresence(info);
      try { ws.close(1000, 'bye'); } catch (e) { /* 무시 */ }
      return;
    }
  }

  async webSocketClose(ws, code, reason) {
    const info = this.infoOf(ws);
    try { ws.close(code === 1006 ? 1000 : code, reason); } catch (e) { /* 무시 */ }
    if (info) {
      this.broadcast({ t: 'leave', id: info.id }, info.id);
      await this.clearPresence(info);
    }
  }

  async webSocketError(ws) {
    const info = this.infoOf(ws);
    if (info) {
      this.broadcast({ t: 'leave', id: info.id }, info.id);
      await this.clearPresence(info);
    }
  }
}

/* ============================================================
   Worker 진입점
   ============================================================ */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const path = url.pathname;

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });

    if (path === '/' || path === '/health') {
      return json({ ok: true, service: SERVICE, version: VERSION, zones: ZONE_KEYS, zoneLabels: ZONE_LABELS, now: Date.now() }, 200, origin);
    }

    if (path.startsWith('/api/')) {
      if (origin && !originAllowed(origin)) return json({ ok: false, error: 'origin_not_allowed' }, 403, origin);
      const authStub = env.ROOMS.get(env.ROOMS.idFromName('auth'));
      return authStub.fetch(request);
    }

    if (path === '/ws' || path === '/state') {
      if (!originAllowed(origin)) return json({ ok: false, error: 'origin_not_allowed' }, 403, origin);
      if (path === '/ws') {
        const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
        if (upgrade !== 'websocket') return json({ ok: false, error: 'websocket_required' }, 426, origin);
      }
      const zone = ZONE_KEYS.indexOf(url.searchParams.get('zone')) >= 0 ? url.searchParams.get('zone') : 'outdoor';
      const stub = env.ROOMS.get(env.ROOMS.idFromName('zone:' + zone));
      return stub.fetch(request);
    }

    return json({ ok: false, error: 'not_found' }, 404, origin);
  }
};
