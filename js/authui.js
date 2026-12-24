/* ============================================================
   별빛 무지개다리 — 로그인 · 회원가입 시트 UI (v1.2.0)
   - 로그인 탭: 아이디 · 비밀번호
   - 회원가입 탭: 아이디 · 비밀번호 · 닉네임 · 집사 아바타(4종) 선택
   - 세션은 auth.js(localStorage 'rainbow.auth.v1') 에 보관
   ============================================================ */
import { AVATARS } from './data.js?v=1.2.4';
import { avatarSvg } from './avatarsvg.js?v=1.2.4';
import { authLogin, authRegister, authLogout, authErrorText, saveSession, clearSession, loadSession } from './auth.js?v=1.2.4';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createAuthUi(ctx) {
  const { toast, chime, openSheet, closeSheet, onAuthChange, onOpen } = ctx || {};
  let tab = 'login';
  let regAvatar = 'peach';
  let busy = false;

  const sheet = $('#authSheet');
  if (!sheet) return { open() {}, logout() {}, refreshAccountUi() {} };

  const picker = $('#regAvatarPicker');
  if (picker) {
    picker.innerHTML = AVATARS.map((a) => `
      <button type="button" class="avatar-opt ${a.id === regAvatar ? 'is-on' : ''}" data-reg-avatar="${a.id}" role="radio" aria-checked="${a.id === regAvatar}" aria-label="${esc(a.name)}: ${esc(a.desc)}">
        ${avatarSvg(a)}
        <span class="avatar-name">${esc(a.name.split(' ')[0])}</span>
      </button>`).join('');
    picker.querySelectorAll('[data-reg-avatar]').forEach((b) => b.addEventListener('click', () => {
      regAvatar = b.getAttribute('data-reg-avatar');
      picker.querySelectorAll('[data-reg-avatar]').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on ? 'true' : 'false'); });
      chime && chime('click');
    }));
  }

  function setTab(next) {
    tab = next === 'register' ? 'register' : 'login';
    const isLogin = tab === 'login';
    $('#authTabLogin').classList.toggle('is-on', isLogin);
    $('#authTabRegister').classList.toggle('is-on', !isLogin);
    $('#authTabLogin').setAttribute('aria-selected', isLogin ? 'true' : 'false');
    $('#authTabRegister').setAttribute('aria-selected', !isLogin ? 'true' : 'false');
    $('#authLoginForm').hidden = !isLogin;
    $('#authRegisterForm').hidden = isLogin;
    $('#loginError').textContent = '';
    $('#regError').textContent = '';
    $('#authTitle').textContent = isLogin ? '🔑 로그인' : '🌈 회원가입';
  }

  function open(initialTab) {
    setTab(initialTab || 'login');
    if (onOpen) onOpen();
    if (openSheet) openSheet('authSheet');
    const inp = tab === 'login' ? $('#loginUser') : $('#regUser');
    if (inp && window.matchMedia('(hover: hover)').matches) setTimeout(() => { try { inp.focus(); } catch (e) { /* 무시 */ } }, 80);
  }

  function done(type, user, message) {
    if (chime) chime(type === 'login' ? 'welcome' : 'save');
    if (toast) toast(message);
    if (closeSheet) closeSheet('authSheet');
    if (onAuthChange) onAuthChange({ type, user });
  }

  $('#authTabLogin').addEventListener('click', () => { setTab('login'); chime && chime('click'); });
  $('#authTabRegister').addEventListener('click', () => { setTab('register'); chime && chime('click'); });

  $('#authLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const username = $('#loginUser').value.trim();
    const password = $('#loginPass').value;
    const errEl = $('#loginError');
    errEl.textContent = '';
    if (!username || !password) { errEl.textContent = '아이디와 비밀번호를 모두 적어 주세요.'; return; }
    busy = true; $('#loginSubmit').disabled = true;
    const r = await authLogin({ username, password });
    busy = false; $('#loginSubmit').disabled = false;
    if (!r.ok) { errEl.textContent = authErrorText(r); return; }
    saveSession(r.token, r.user);
    $('#loginPass').value = '';
    done('login', r.user, `환영해요, ${r.user.nickname}님 🌈 로그인했어요`);
  });

  $('#authRegisterForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const username = $('#regUser').value.trim();
    const password = $('#regPass').value;
    const nickname = $('#regNick').value.trim();
    const errEl = $('#regError');
    errEl.textContent = '';
    if (!username) { errEl.textContent = '아이디를 적어 주세요.'; return; }
    if (password.length < 4) { errEl.textContent = '비밀번호는 4자 이상이어야 합니다.'; return; }
    if (!nickname) { errEl.textContent = '닉네임을 1~12자로 적어 주세요.'; return; }
    busy = true; $('#regSubmit').disabled = true;
    const r = await authRegister({ username, password, nickname, avatar: regAvatar });
    busy = false; $('#regSubmit').disabled = false;
    if (!r.ok) { errEl.textContent = authErrorText(r); return; }
    saveSession(r.token, r.user);
    $('#regPass').value = '';
    done('register', r.user, `${r.user.nickname}님, 별빛 무지개다리 회원이 되었어요 🌈`);
  });

  async function logout() {
    const s = loadSession();
    if (s && s.token) { try { await authLogout(s.token); } catch (e) { /* 무시 */ } }
    clearSession();
    if (toast) toast('로그아웃했어요');
    if (onAuthChange) onAuthChange({ type: 'logout', user: null });
  }

  return { open, logout, setTab };
}
