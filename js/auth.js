/* ============================================================
   별빛 무지개다리 — 회원가입 · 로그인 (v1.2.0)
   서버: Cloudflare Worker + Durable Object(SQLite) rainbow-bridge-chat
   - POST /api/auth/register · /api/auth/login · /api/auth/logout · /api/auth/delete
   - GET  /api/auth/me        (Authorization: Bearer <token>)
   - POST /api/auth/avatar    집사 캐릭터(아바타) 저장
   세션 토큰은 localStorage('rainbow.auth.v1') 에 보관한다.
   ※ 기존 로컬 프로필 · 추모칸(localStorage 'rainbowBridge.v1' · IndexedDB)은 건드리지 않는다.
   ============================================================ */

export const CHAT_API = 'https://rainbow-bridge-chat.uuyt556.workers.dev';
const SKEY = 'rainbow.auth.v1';

/** 저장된 세션 { token, user } — 없거나 깨졌으면 null */
export function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SKEY) || 'null');
    if (s && typeof s.token === 'string' && s.token && s.user && s.user.username) return s;
  } catch (e) { /* 무시 */ }
  return null;
}
export function saveSession(token, user) {
  try { localStorage.setItem(SKEY, JSON.stringify({ token, user })); } catch (e) { /* 무시 */ }
}
export function saveSessionUser(user) {
  try {
    const s = loadSession();
    if (s && user) localStorage.setItem(SKEY, JSON.stringify({ token: s.token, user }));
  } catch (e) { /* 무시 */ }
}
export function clearSession() {
  try { localStorage.removeItem(SKEY); } catch (e) { /* 무시 */ }
}

async function call(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  let res = null;
  try {
    res = await fetch(CHAT_API + path, {
      method,
      headers,
      body: body != null ? JSON.stringify(body) : undefined,
      cache: 'no-store'
    });
  } catch (e) {
    return { ok: false, status: 0, error: 'network', message: '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.' };
  }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  const ok = res.ok && data && data.ok !== false;
  return Object.assign({ ok, status: res.status }, data || {});
}

export const authRegister = (p) => call('POST', '/api/auth/register', p);
export const authLogin = (p) => call('POST', '/api/auth/login', p);
export const authMe = (token) => call('GET', '/api/auth/me', null, token);
export const authLogout = (token) => call('POST', '/api/auth/logout', {}, token);
export const authDelete = (token) => call('POST', '/api/auth/delete', {}, token);
export const authSetAvatar = (token, avatar) => call('POST', '/api/auth/avatar', { avatar }, token);

/** 서버 오류 코드 → 화면에 보여 줄 한국어 문구 */
export function authErrorText(r) {
  if (!r) return '알 수 없는 오류가 났습니다. 다시 시도해 주세요.';
  if (r.message) return r.message;
  switch (r.error) {
    case 'bad_username': return '아이디는 한글·영문·숫자로 2~32자여야 합니다.';
    case 'bad_password': return '비밀번호는 4자 이상이어야 합니다.';
    case 'bad_nickname': return '닉네임을 1~12자로 적어 주세요.';
    case 'taken': return '이미 가입된 아이디입니다. 다른 아이디를 쓰거나 로그인해 주세요.';
    case 'no_user': return '가입되지 않은 아이디입니다. 회원가입 탭에서 새로 가입해 주세요.';
    case 'wrong_password': return '비밀번호가 맞지 않습니다. 다시 확인해 주세요.';
    case 'unauthorized': return '로그인이 만료되었습니다. 다시 로그인해 주세요.';
    case 'bad_json': return '요청을 이해하지 못했습니다. 다시 시도해 주세요.';
    case 'rate': return '요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.';
    default: return '문제가 생겼습니다. 잠시 후 다시 시도해 주세요.';
  }
}
