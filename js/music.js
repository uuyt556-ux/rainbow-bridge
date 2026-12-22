/* ============================================================
   별빛 무지개다리 — 은은한 배경음악 (v1.1.3)
   Web Audio API 실시간 합성: 오르골 멜로디 + 따뜻한 패드 + 낮은 베이스
   · 저작권 없는 100% 합성음
   · v1.1.3: 로드 직후 자동 재생 시도 → 브라우저 정책으로 막히면 첫 사용자
     제스처(pointerdown · touchstart · click · keydown)에서 즉시 resume + 2초 페이드인
   · 사용자가 🔊 버튼으로 끈 경우에만 음소거 유지 (자동 재개 안 함)
   ============================================================ */

const MASTER = 0.5;
const BPM = 54;
const BEAT = 60 / BPM;
const STEP = BEAT / 2;           // 8분음표 간격
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

/* 8마디 진행 — Fmaj7 · Am7 · B♭maj7 · Cadd9 · Fmaj7 · Dm7 · Gm7 · C9sus */
const BARS = [
  { pad: [53, 57, 60, 64], bass: 41, mel: [77, 84, 81, 84, 88, 84, 81, 79] },
  { pad: [57, 60, 64, 67], bass: 45, mel: [76, 84, 79, 84, 88, 84, 79, 76] },
  { pad: [58, 62, 65, 69], bass: 46, mel: [74, 82, 77, 82, 86, 82, 77, 74] },
  { pad: [60, 64, 67, 74], bass: 48, mel: [76, 84, 79, 84, 86, 84, 79, 76] },
  { pad: [53, 57, 60, 64], bass: 41, mel: [77, 84, 81, 84, 88, 89, 88, 84] },
  { pad: [53, 57, 60, 62], bass: 38, mel: [74, 77, 81, 84, 86, 84, 81, 77] },
  { pad: [55, 58, 62, 65], bass: 43, mel: [74, 82, 79, 82, 86, 82, 79, 77] },
  { pad: [48, 55, 60, 62], bass: 36, mel: [76, 79, 84, 86, 84, 79, 76, 72] }
];

function makeReverbIR(ctx, seconds = 2.6, decay = 2.8) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < ctx.sampleRate * 0.012 ? 0.3 : 1);
    }
  }
  return buf;
}

export function createAmbientMusic() {
  let ctx = null, master = null, dryIn = null, wetSend = null, reverb = null, delay = null;
  let enabled = true, started = false, timer = null;
  let nextStepTime = 0, stepIndex = 0; // 연속 스텝 카운터
  let noteCount = 0;
  let dead = false;
  let targetGain = 0;      // 현재 지향 게인 (MASTER 또는 0)
  let kickCount = 0;       // resume 시도 횟수 (검증용)
  let startedAt = 0;       // 실제로 소리가 나기 시작한 시각 (성능 시간)

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
      master.connect(comp); comp.connect(ctx.destination);

      dryIn = ctx.createGain(); dryIn.gain.value = 1;
      const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 4200; soft.Q.value = 0.3;
      dryIn.connect(soft); soft.connect(master);

      // 잔향 (생성형 임펄스)
      reverb = ctx.createConvolver(); reverb.buffer = makeReverbIR(ctx);
      const revGain = ctx.createGain(); revGain.gain.value = 0.5;
      wetSend = ctx.createGain(); wetSend.gain.value = 0.55;
      wetSend.connect(reverb); reverb.connect(revGain); revGain.connect(master);

      // 은은한 에코 (오르골 울림)
      delay = ctx.createDelay(1.0); delay.delayTime.value = STEP * 0.75;
      const fb = ctx.createGain(); fb.gain.value = 0.28;
      const dFilter = ctx.createBiquadFilter(); dFilter.type = 'lowpass'; dFilter.frequency.value = 2200;
      const dOut = ctx.createGain(); dOut.gain.value = 0.32;
      delay.connect(dFilter); dFilter.connect(fb); fb.connect(delay); dFilter.connect(dOut); dOut.connect(master);

      // 브라우저 정책으로 잠겨 있다가 제스처로 풀리면 그 즉시 오르골을 깨운다
      ctx.onstatechange = () => {
        if (ctx && ctx.state === 'running' && enabled) wake();
      };
      return true;
    } catch (e) {
      ctx = null; return false;
    }
  }

  function padNote(freq, t0, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.028, t0 + 1.9);
    g.gain.setValueAtTime(0.028, t0 + Math.max(1.9, dur - 1.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 1.2);
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 780; filt.Q.value = 0.4;
    for (const [type, det, v] of [['sine', 0, 0.72], ['triangle', 5, 0.34]]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = det;
      const og = ctx.createGain(); og.gain.value = v; o.connect(og); og.connect(g);
      o.start(t0); o.stop(t0 + dur + 1.4);
    }
    g.connect(filt); filt.connect(dryIn); filt.connect(wetSend);
  }

  function bassNote(freq, t0, dur) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.06, t0 + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.8);
    o.connect(g); g.connect(dryIn);
    o.start(t0); o.stop(t0 + dur + 1.0);
  }

  function boxNote(freq, t0, vel = 1) {
    // 오르골: 사인 + 옥타브 배음, 짧은 어택 · 부드러운 감쇠
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.075 * vel, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2; o2.detune.value = 3;
    const g2 = ctx.createGain(); g2.gain.value = 0.18;
    o1.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(dryIn); g.connect(wetSend); g.connect(delay);
    o1.start(t0); o2.start(t0); o1.stop(t0 + 2.4); o2.stop(t0 + 0.9);
    noteCount++;
  }

  function scheduleStep(stepAbs, t) {
    const barIdx = Math.floor(stepAbs / 8) % BARS.length;
    const s = stepAbs % 8;
    const bar = BARS[barIdx];
    if (s === 0) {
      const barDur = BEAT * 4;
      for (const n of bar.pad) padNote(midi(n), t, barDur);
      bassNote(midi(bar.bass + 12), t, barDur);
    }
    const m = bar.mel[s];
    if (m != null) {
      // 가끔 한 음은 살짝 쉬어가 더 여유롭게
      const rest = (s === 3 || s === 6) && (Math.floor(stepAbs / 8) % 3 === 1);
      if (!rest) boxNote(midi(m), t, s === 0 ? 0.95 : 0.72);
    }
    // 가끔 아주 높은 별빛 장식음
    if (stepAbs % 16 === 11) boxNote(midi(bar.pad[bar.pad.length - 1] + 24), t + STEP * 0.5, 0.32);
  }

  function scheduler() {
    if (!ctx || ctx.state !== 'running' || !enabled) return;
    // 오래 쉬었거나 막 깨어난 경우 밀린 스텝을 몰아서 치지 않도록 기준을 현재로 맞춘다
    if (nextStepTime < ctx.currentTime - 0.1) nextStepTime = ctx.currentTime + 0.08;
    while (nextStepTime < ctx.currentTime + 0.9) {
      scheduleStep(stepIndex, nextStepTime);
      stepIndex++;
      nextStepTime += STEP;
    }
  }

  function startScheduler() {
    if (started || !ctx) return;
    started = true;
    nextStepTime = ctx.currentTime + 0.25;
    scheduler();
    timer = setInterval(scheduler, 240);
  }

  function rampTo(v, sec) {
    if (!master || !ctx) return;
    targetGain = v;
    try {
      const t = ctx.currentTime;
      const cur = Math.max(0.0001, master.gain.value);
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(cur, t);
      master.gain.linearRampToValueAtTime(v, t + Math.max(0.05, sec));
    } catch (e) { /* ignore */ }
  }

  /* 정책이 풀려 ctx가 running이 되면: 스케줄러 가동 + 2초 은은한 페이드인 */
  function wake(fadeSec = 2.0) {
    if (!ctx || !master || dead) return;
    if (ctx.state !== 'running' || !enabled) return;
    startScheduler();
    if (targetGain !== MASTER || master.gain.value < MASTER * 0.9) {
      if (!startedAt) startedAt = performance.now();
      rampTo(MASTER, fadeSec);
    }
  }

  /* 로드 직후 자동 재생 시도 · 첫 사용자 제스처에서도 호출 (여러 번 불러도 안전) */
  function kick(fadeSec = 2.0) {
    if (dead) return getState();
    if (!enabled) return getState();
    kickCount++;
    if (!ctx && !build()) { dead = true; return getState(); }
    const sec = Math.min(2.5, Math.max(1.5, fadeSec));   // 요구 페이드인 범위 1.5~2.5초
    try {
      const p = ctx.state === 'suspended' && ctx.resume ? ctx.resume() : null;
      if (p && p.then) p.then(() => wake(sec)).catch(() => { /* 제스처 전이면 나중에 다시 */ });
    } catch (e) { /* ignore */ }
    if (ctx.state === 'running') wake(sec);
    return getState();
  }

  /* compat: 기존 unlock 이름 유지 */
  function unlock() { return kick(2.0); }

  function setEnabled(v) {
    enabled = !!v;
    if (enabled) kick(1.6);
    else { if (ctx && master) rampTo(0.0001, 0.7); }
  }

  function onVisibility(visible) {
    if (!ctx || !enabled) return;
    try {
      if (visible) { const p = ctx.resume(); if (p && p.then) p.then(() => wake(2.0)).catch(() => {}); if (ctx.state === 'running') wake(2.0); }
      else if (ctx.state === 'running') ctx.suspend();
    } catch (e) { /* ignore */ }
  }

  function getState() {
    return {
      supported: !!(window.AudioContext || window.webkitAudioContext),
      created: !!ctx, state: ctx ? ctx.state : 'none', enabled, started,
      master: master ? +master.gain.value.toFixed(3) : 0, target: targetGain, noteCount, step: stepIndex,
      kickCount, startedAt: startedAt ? Math.round(startedAt) : 0,
      audible: !!(ctx && ctx.state === 'running' && enabled && master && master.gain.value > 0.01)
    };
  }

  return { kick, unlock, setEnabled, onVisibility, getState, isEnabled: () => enabled };
}
