/* ============================================================
   별빛 무지개다리 — 집사 아바타 SVG (입장 게이트 · 회원가입 · 프로필 카드 공용)
   ============================================================ */
import { hexCss } from './art.js?v=1.2.5';

export function avatarSvg(st) {
  const hairCol = hexCss(st.hair), skin = hexCss(st.skin), card = hexCss(st.cardigan), cardD = hexCss(st.cardiganDark);
  const style = st.hairStyle;
  let hair = '';
  if (style === 'bob') hair = `<path d="M11 25c0-11 8-17 13-17s13 6 13 17c0 4-1 6-3 9V26c-3-4-16-4-20 0v8c-2-3-3-5-3-9z" fill="${hairCol}"/><path d="M14 25c2-8 7-11 10-11s8 3 10 11c-4-4-16-4-20 0z" fill="${hairCol}"/>`;
  else if (style === 'bun') hair = `<circle cx="24" cy="6.5" r="5" fill="${hairCol}"/><path d="M11 26c0-11 8-17 13-17s13 6 13 17c0 3-1 5-2 7 0-6-2-9-4-10-4 3-13 3-17 0-2 1-4 4-4 10-1-2-2-4-2-7z" fill="${hairCol}"/>`;
  else if (style === 'beret') hair = `<path d="M11 26c0-10 8-16 13-16s13 6 13 16c-5-5-17-5-21 0z" fill="${hairCol}"/><ellipse cx="25" cy="9" rx="14" ry="5.5" fill="${hexCss(0xe9a0a8)}" transform="rotate(-10 25 9)"/><circle cx="27" cy="4.5" r="1.6" fill="${hexCss(0xe9a0a8)}"/>`;
  else hair = `<path d="M11 26c0-11 8-17 13-17s13 6 13 17c-1-5-4-7-6-8-3 3-11 4-15 1-2 2-4 4-5 7z" fill="${hairCol}"/>`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M8 46c1-8 6-11 12-12h8c6 1 11 4 12 12z" fill="${card}"/>
    <path d="M19 34h10l-2 12h-6z" fill="${hexCss(st.shirt)}"/>
    <path d="M8 46c1-8 6-11 12-12" fill="none" stroke="${cardD}" stroke-width="1.6"/>
    <circle cx="24" cy="23" r="11.5" fill="${skin}"/>
    ${hair}
    <circle cx="19.6" cy="24" r="1.5" fill="#33241f"/><circle cx="28.4" cy="24" r="1.5" fill="#33241f"/>
    <circle cx="19.1" cy="23.4" r=".5" fill="#fff"/><circle cx="27.9" cy="23.4" r=".5" fill="#fff"/>
    <ellipse cx="16.2" cy="27.2" rx="2.1" ry="1.2" fill="#ff9b9b" opacity=".6"/><ellipse cx="31.8" cy="27.2" rx="2.1" ry="1.2" fill="#ff9b9b" opacity=".6"/>
    <path d="M21.6 28.2c1.2 1.6 3.6 1.6 4.8 0" fill="none" stroke="#9a4a44" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M32 10l1.2 2.6 2.8.4-2.1 2 .6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-2 2.8-.4z" fill="#ffd76a"/>
  </svg>`;
}
