/* ============================================================
   별빛 무지개다리 — 은은한 배경음악 (v1.2.5)
   직접 생성한 저작권 프리 오리지널 연주곡 assets/bgm-starlight.mp3
   (따뜻하고 부드러운 펠트 피아노 + 옅은 앰비언트 패드, 2분 15초, 112kbps)를
   HTMLAudioElement(loop)로 재생한다.

   v1.2.5 — 볼륨 조절 추가
   · 기본 볼륨 0.40 → 0.20 (20%, 살짝만 낮춘 은은한 수준)
   · 사용자가 고른 볼륨(0~100% · 1% 단위)과 음소거 상태를 그대로 존중
   · 페이드 인 목표도 현재 설정 볼륨(targetVolume)을 따른다
   · 0%로 내리면 자동 음소거(일시정지), 0% 초과로 올리면 음소거 해제 후 재생
   · 🔊 버튼(팝오버)의 음소거/켜기 토글도 같은 상태를 공유

   · 저작권 없는 100% 오리지널 생성 연주곡 (가사 없는 instrumental)
   · 첫 사용자 제스처(pointerdown · touchstart · click · keydown)에서 재생 시작 + 부드러운 페이드 인
   · 모바일 브라우저 자동재생 정책에 막히면 조용히 기다렸다가 첫 제스처에서 재생
   · MP3 로드 실패 시 콘솔 에러 없이 조용히 넘어감
   ============================================================ */

const BGM_SRC = new URL('../assets/bgm-starlight.mp3?v=1.2.5', import.meta.url).href;
export const DEFAULT_VOLUME = 0.20;   // 은은한 기본 볼륨 (20%)
const FADE_IN_SEC = 2.4;             // 첫 재생 시 부드럽게 올라오는 시간
const FADE_OUT_SEC = 0.9;            // 끌 때 천천히 내려가는 시간
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const roundPct = (v) => Math.round(clamp01(v) * 100) / 100;

export function createAmbientMusic(options = {}) {
  let audio = null, dead = false, lastError = '';
  let targetVolume = roundPct(typeof options.volume === 'number' ? options.volume : DEFAULT_VOLUME);
  let lastNonZeroVolume = targetVolume > 0 ? targetVolume : DEFAULT_VOLUME;
  let enabled = options.muted === true ? false : targetVolume > 0;
  let wantPlaying = enabled;   // 사용자가 음악을 원하는 상태(ON)
  let userActivated = false;   // 첫 사용자 제스처를 받았는가 (자동재생 정책: 볼륨 0은 '뮤트'로 간주되어 제스처 없이도 재생될 수 있으므로 게이트)
  let hiddenPaused = false;    // 탭이 숨겨져서 일시정지한 경우
  let fadeTimer = null;
  let fadeInSec = FADE_IN_SEC;
  let startedAt = 0;

  function stopFade() { if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; } }

  function ensure() {
    if (audio || dead) return audio;
    try {
      if (typeof window === 'undefined' || typeof window.Audio !== 'function') { dead = true; return null; }
      audio = new window.Audio();
      audio.preload = 'auto';
      audio.loop = true;
      audio.volume = 0;
      try { audio.setAttribute('playsinline', ''); } catch (e) { /* ignore */ }
      audio.addEventListener('error', () => {
        // 로드 실패: 콘솔 에러 없이 조용히 음악만 끈다 (앱 나머지는 정상 동작)
        lastError = (audio && audio.error && audio.error.code) || 'load';
        dead = true; stopFade();
      });
      audio.addEventListener('loadedmetadata', () => { if (enabled && wantPlaying && userActivated && targetVolume > 0 && audio.paused) tryPlay(); });
      audio.src = BGM_SRC;
      return audio;
    } catch (e) { dead = true; audio = null; return null; }
  }

  /* 부드러운 S-커브 볼륨 페이드 (rAF 대신 타이머: 탭 전환에도 안전) */
  function fadeTo(target, sec, done) {
    if (!audio) return;
    stopFade();
    const from = audio.volume, t0 = performance.now();
    const dur = Math.max(0.05, sec) * 1000;
    fadeTimer = setInterval(() => {
      if (!audio) { stopFade(); return; }
      const k = Math.min(1, (performance.now() - t0) / dur);
      const v = from + (target - from) * (0.5 - Math.cos(Math.PI * k) / 2);
      try { audio.volume = Math.max(0, Math.min(1, v)); } catch (e) { /* ignore */ }
      if (k >= 1) { stopFade(); if (done) done(); }
    }, 40);
  }

  /* direct=true: 사용자가 방금 볼륨을 정한 경우 — 페이드 없이 즉시 그 볼륨으로 */
  function tryPlay(direct = false) {
    if (!audio || dead || !enabled || !wantPlaying || !userActivated || targetVolume <= 0) return;
    if (!audio.paused) return;
    try {
      const p = audio.play();
      const onOk = () => {
        // 자동재생 정책으로 막혔으면 다음 제스처에서 다시 시도
        if (!startedAt) startedAt = performance.now();
        if (!enabled || targetVolume <= 0) return;
        stopFade();
        if (direct) { try { audio.volume = targetVolume; } catch (e) { /* ignore */ } }
        else fadeTo(targetVolume, fadeInSec);
      };
      if (p && typeof p.then === 'function') p.then(onOk).catch(() => { /* 조용히 무시 — 첫 사용자 제스처에서 재시도 */ });
      else onOk();
    } catch (e) { /* 조용히 무시 */ }
  }

  /* 로드 직후 자동 재생 시도 · 첫 사용자 제스처 · 🔊 버튼 ON에서 호출 (여러 번 불러도 안전) */
  function kick(fadeSec = FADE_IN_SEC) {
    if (dead) return getState();
    if (!audio) ensure();
    if (!audio || dead) return getState();
    fadeInSec = Math.max(0.8, Math.min(3.2, fadeSec || FADE_IN_SEC));
    if (!enabled || targetVolume <= 0) return getState();
    wantPlaying = true;
    if (audio.paused) tryPlay();
    else if (Math.abs(audio.volume - targetVolume) > targetVolume * 0.02) fadeTo(targetVolume, fadeInSec);
    return getState();
  }

  function unlock(fadeSec) { userActivated = true; return kick(fadeSec || FADE_IN_SEC); }

  function setEnabled(v) {
    const on = !!v;
    if (on) {
      // 0%에서 켜기를 누르면 마지막으로 들었던 볼륨(없으면 20%)으로 복원
      if (targetVolume <= 0) targetVolume = lastNonZeroVolume || DEFAULT_VOLUME;
      enabled = true; wantPlaying = true;
      kick(1.8);
    } else {
      enabled = false; wantPlaying = false;
      if (audio) {
        fadeTo(0, FADE_OUT_SEC, () => {
          if (!enabled && audio) { try { audio.pause(); } catch (e) { /* ignore */ } hiddenPaused = false; }
        });
      }
    }
    return getState();
  }

  /* 슬라이더(0~100%)에서 호출 — 즉시 audio.volume·퍼센트에 반영
     0% → 자동 음소거 / 0% 초과 → 음소거 해제 후 재생 */
  function setVolume(v) {
    const pct = Math.max(0, Math.min(100, Math.round((Number.isFinite(Number(v)) ? Number(v) : 0) * 100)));
    targetVolume = pct / 100;
    if (pct <= 0) {
      enabled = false; wantPlaying = false;
      stopFade();
      if (audio) {
        try { audio.volume = 0; } catch (e) { /* ignore */ }
        try { audio.pause(); } catch (e) { /* ignore */ }
        hiddenPaused = false;
      }
      return getState();
    }
    lastNonZeroVolume = targetVolume;
    const wasEnabled = enabled;
    enabled = true; wantPlaying = true;
    if (!audio) ensure();
    if (audio && !dead) {
      stopFade();
      if (!audio.paused) {
        try { audio.volume = targetVolume; } catch (e) { /* ignore */ }
      } else if (userActivated) {
        // 음소거 상태에서 올렸거나(wasEnabled=false) 처음 재생: 곧바로 설정 볼륨으로 재생
        tryPlay(true);
      }
    }
    return getState();
  }

  function onVisibility(visible) {
    if (!audio || dead) return;
    try {
      if (visible) {
        if (enabled && userActivated && targetVolume > 0 && (hiddenPaused || wantPlaying) && audio.paused) { hiddenPaused = false; tryPlay(); }
      } else if (!audio.paused) {
        stopFade(); hiddenPaused = true; audio.pause();
      }
    } catch (e) { /* ignore */ }
  }

  function getState() {
    const playing = !!(audio && !audio.paused && enabled);
    const dur = audio && isFinite(audio.duration) ? +audio.duration.toFixed(2) : 0;
    const pct = Math.round(targetVolume * 100);
    return {
      mode: 'mp3', supported: typeof window !== 'undefined' && typeof window.Audio === 'function',
      created: !!audio, state: playing ? 'running' : (audio ? 'suspended' : 'none'),
      enabled, started: playing, playing, loop: audio ? !!audio.loop : false, activated: userActivated,
      src: audio ? (audio.currentSrc || audio.src) : BGM_SRC,
      currentTime: audio ? +audio.currentTime.toFixed(2) : 0, duration: dur,
      volume: audio ? +audio.volume.toFixed(3) : 0, target: +targetVolume.toFixed(2),
      setting: +targetVolume.toFixed(2), percent: pct, muted: !enabled,
      readyState: audio ? audio.readyState : 0, paused: audio ? audio.paused : true,
      dead, error: lastError, startedAt: startedAt ? Math.round(startedAt) : 0,
      audible: playing && audio.volume > 0.01
    };
  }

  return {
    kick, unlock, setEnabled, setVolume, onVisibility, getState,
    isEnabled: () => enabled,
    getVolume: () => targetVolume,
    toggleMuted: () => setEnabled(!enabled)
  };
}
