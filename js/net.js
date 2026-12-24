/* ============================================================
   별빛 무지개다리 — 실시간 접속 · 다른 보호자 아바타 · 광장 채팅 (v1.2.0)
   서버: Cloudflare Worker + Durable Object(SQLite) rainbow-bridge-chat
   - 현재 구역(야외 정원 · 별빛 추모관 1~5관)별 WebSocket 방에 접속
   - 같은 공간의 다른 보호자(회원 · 게스트)를 3D 집사 아바타 + 닉네임 라벨로 부드럽게 표시
   - 가까이 가거나 아바타/이름표를 탭하면 미니 프로필 카드 → [친구 추가] · [1:1 톡]
   - 광장 채팅: 접속한 시점 이후의 실시간 대화만 표시(과거 이력 없음)
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js';
import { createGuardian } from './avatar.js?v=1.2.4';
import { AVATARS } from './data.js?v=1.2.4';
import { CHAT_API, loadSession } from './auth.js?v=1.2.4';

export const ZONE_LABELS = {
  outdoor: '야외 정원',
  hall1: '1관 별빛 추모관',
  hall2: '2관 온실 보타닉관',
  hall3: '3관 스타라이트 화이트관',
  hall4: '4관 구름 갤러리관',
  hall5: '5관 별빛 도서관관'
};

const SEND_MS = 110;          // 위치 전송 최소 간격
const HB_MS = 1800;           // 이동이 없을 때도 보내는 생존 신호
const NEAR_OPEN = 1.65;       // 이 거리 안으로 다가오면 미니 프로필 카드 자동 표시
const NEAR_REARM = 3.4;       // 다시 멀어지면 자동 표시 재무장
const LOG_MAX = 120;
const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};
const easeOutBack = (t) => { const c = 1.35; const x = Math.min(1, Math.max(0, t)) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

export function createNet(ctx) {
  const { world, scene, camera, player, getProfile, getSit, getSpot, getZoneKey, toast, chime, vibrate, openPeerCard, onNetChange, onChatError, onAuthInvalid, canAutoOpen } = ctx;
  const labelLayer = document.getElementById('labels');
  const canvasEl = ctx.canvas || document.getElementById('scene');

  let ws = null, wsOpen = false, wantZone = null, zoneLabel = '';
  let status = 'idle';            // idle | connecting | online | offline
  let retry = 0, retryTimer = 0, closedByUs = false;
  let me = { id: null, uid: 0, authed: false, nick: '', avatar: 'peach' };
  const peers = new Map();        // socket id -> peer
  const chatLog = [];             // {type:'sys'|'msg', ...}
  let lobbyUnread = 0;
  let autoShownId = null;
  let lastSentAt = 0, lastHbAt = 0;
  let lastSent = { x: NaN, z: NaN, rot: NaN, sit: false, sm: '', sh: 0, spot: '' };
  const _v = new THREE.Vector3();
  const _ray = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();

  function notify() { try { onNetChange && onNetChange(); } catch (e) { /* 무시 */ } }
  function setStatus(s) { if (status !== s) { status = s; notify(); } }

  /* ───────── 다른 보호자 아바타 ───────── */
  function avatarStyle(id) { return AVATARS.find((a) => a.id === id) || AVATARS[0]; }

  function disposeObject(obj) {
    try {
      obj.traverse((o) => {
        if (o.geometry && o.geometry.dispose) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) { if (m && m.dispose) m.dispose(); }
        }
      });
    } catch (e) { /* 무시 */ }
  }

  function makePeerLabel(peer) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'nlabel nlabel--other';
    el.textContent = '🐾 ' + peer.nick;
    el.setAttribute('aria-label', peer.nick + '님 프로필 보기');
    el.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      chime && chime('click');
      if (openPeerCard) openPeerCard(peer, { auto: false });
    });
    if (labelLayer) labelLayer.appendChild(el);
    return el;
  }

  function addPeer(u) {
    if (!u || !u.id || u.id === me.id) return null;
    const ex = peers.get(u.id);
    if (ex) { updatePeer(u); return ex; }
    const style = avatarStyle(u.avatar);
    const guardian = createGuardian(style);
    const gy = u.sit ? 0 : world.heightAt(u.x, u.z);
    guardian.group.position.set(u.x, gy, u.z);
    guardian.group.rotation.y = u.rot || 0;
    guardian.group.scale.setScalar(0.01);
    if (u.sit) guardian.setSit(true, { mode: u.sm === 'floor' ? 'floor' : 'chair', seatH: u.sh || 0.5, forward: 0.06 });
    scene.add(guardian.group);
    const peer = {
      id: u.id, uid: u.uid || 0, nick: u.nick || '보호자', avatar: u.avatar || 'peach', authed: !!u.authed,
      x: u.x, z: u.z, rot: u.rot || 0, tx: u.x, tz: u.z, trot: u.rot || 0,
      sit: !!u.sit, sm: u.sm || 'chair', sh: u.sh || 0.5, spot: u.spot || '',
      speed: 0, pop: 0, guardian, label: null, lastSeen: performance.now()
    };
    peer.label = makePeerLabel(peer);
    peers.set(u.id, peer);
    return peer;
  }

  function updatePeer(u) {
    if (!u || !u.id || u.id === me.id) return;
    let p = peers.get(u.id);
    if (!p) { p = addPeer(u); if (p) notify(); return; }
    p.tx = u.x; p.tz = u.z; p.trot = u.rot != null ? u.rot : p.trot;
    p.sit = !!u.sit; p.sm = u.sm || 'chair'; p.sh = u.sh || 0.5;
    p.spot = u.spot || '';
    p.lastSeen = performance.now();
    const uid = u.uid || 0, nick = u.nick || p.nick, avatar = u.avatar || p.avatar;
    if (p.uid !== uid || p.nick !== nick || p.avatar !== avatar) {
      p.uid = uid; p.nick = nick; p.avatar = avatar; p.authed = !!u.authed;
      if (p.label) p.label.textContent = '🐾 ' + nick;
      notify();
    }
    // 순간이동(구역 변경 · 멀리 이동)이면 보간 없이 바로 붙인다
    if (Math.hypot(p.x - p.tx, p.z - p.tz) > 9) { p.x = p.tx; p.z = p.tz; p.rot = p.trot; }
  }

  function removePeer(id) {
    const p = peers.get(id);
    if (!p) return;
    scene.remove(p.guardian.group);
    disposeObject(p.guardian.group);
    if (p.label && p.label.parentNode) p.label.parentNode.removeChild(p.label);
    peers.delete(id);
    if (autoShownId === id) autoShownId = null;
    notify();
  }

  function clearPeers() {
    for (const id of Array.from(peers.keys())) removePeer(id);
  }

  function updatePeerLabel(p) {
    if (!p.label) return;
    const gy = p.sit ? 0 : world.heightAt(p.x, p.z);
    _v.set(p.x, gy + (p.sit ? 1.42 : 2.04), p.z).project(camera);
    const dist = Math.hypot(p.x - player.x, p.z - player.z);
    const behind = _v.z > 1 || _v.z < -1;
    const off = Math.abs(_v.x) > 1.08 || Math.abs(_v.y) > 1.14;
    if (behind || off || dist > 28) { p.label.classList.add('nlabel--hidden'); return; }
    const w = canvasEl ? canvasEl.clientWidth : window.innerWidth;
    const h = canvasEl ? canvasEl.clientHeight : window.innerHeight;
    p.label.classList.remove('nlabel--hidden');
    p.label.style.left = ((_v.x * 0.5 + 0.5) * w).toFixed(1) + 'px';
    p.label.style.top = ((-_v.y * 0.5 + 0.5) * h).toFixed(1) + 'px';
    p.label.style.opacity = dist > 22 ? '0.6' : '1';
  }

  /* ───────── 연결 ───────── */
  function wsUrl(zone) {
    return CHAT_API.replace(/^http/, 'ws') + '/ws?zone=' + encodeURIComponent(zone);
  }

  function sendHello() {
    if (!ws || ws.readyState !== 1) return;
    const prof = getProfile ? getProfile() : { nick: '별빛집사', avatar: 'peach', token: '' };
    const sit = getSit ? getSit() : null;
    ws.send(JSON.stringify({
      t: 'hello', token: prof.token || '', nick: prof.nick || '별빛집사', avatar: prof.avatar || 'peach',
      x: player.x, z: player.z, rot: player.yaw,
      sit: !!sit, sm: sit ? (sit.sm || 'chair') : 'chair', sh: sit ? (sit.sh || 0.5) : 0.5,
      spot: getSpot ? getSpot() : ''
    }));
    lastSentAt = performance.now(); lastHbAt = lastSentAt;
  }

  function openSocket() {
    const z = wantZone;
    if (!z) return;
    closedByUs = false;
    setStatus('connecting');
    let sock;
    try { sock = new WebSocket(wsUrl(z)); } catch (e) { scheduleReconnect(); return; }
    ws = sock;
    sock.onopen = () => {
      if (sock !== ws) return;
      wsOpen = true; retry = 0;
      sendHello();
      setStatus('online');
    };
    sock.onmessage = (ev) => {
      if (sock !== ws) return;
      let m = null;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m && typeof m === 'object') handle(m);
    };
    sock.onclose = () => {
      if (sock !== ws) return;
      wsOpen = false;
      setStatus('offline');
      if (!closedByUs) scheduleReconnect();
    };
    sock.onerror = () => { /* onclose 가 이어서 처리 */ };
  }

  function scheduleReconnect() {
    if (retryTimer || closedByUs) return;
    retry = Math.min(retry + 1, 6);
    const wait = Math.min(8000, 700 * Math.pow(1.6, retry - 1));
    retryTimer = setTimeout(() => { retryTimer = 0; if (!closedByUs && wantZone) openSocket(); }, wait);
  }

  function closeSocket() {
    closedByUs = true;
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = 0; }
    const old = ws; ws = null; wsOpen = false;
    if (old) { try { old.onclose = null; old.onmessage = null; old.onopen = null; old.close(1000, 'switch'); } catch (e) { /* 무시 */ } }
  }

  function pushLog(entry) {
    chatLog.push(entry);
    if (chatLog.length > LOG_MAX) chatLog.splice(0, chatLog.length - LOG_MAX);
  }

  function connect(zone) {
    if (!zone) return;
    const changed = zone !== wantZone;
    closeSocket();
    clearPeers();
    wantZone = zone;
    zoneLabel = ZONE_LABELS[zone] || zone;
    if (changed) {
      chatLog.length = 0;
      lobbyUnread = 0;
      autoShownId = null;
      lastSent = { x: NaN, z: NaN, rot: NaN, sit: false, sm: '', sh: 0, spot: '' };
      pushLog({ type: 'sys', text: `📍 ${zoneLabel} 광장에 들어왔어요 · 지금 이 공간에 있는 보호자들과 실시간으로 대화해요` });
    }
    openSocket();
    notify();
  }

  function reconnectNow() { if (!wantZone) return; connect(wantZone); }

  /* ───────── 서버 메시지 ───────── */
  function handle(m) {
    if (m.t === 'welcome') {
      me = { id: m.you && m.you.id, uid: (m.you && m.you.uid) || 0, authed: !!(m.you && m.you.authed), nick: (m.you && m.you.nick) || '', avatar: (m.you && m.you.avatar) || 'peach' };
      if (m.zoneLabel) zoneLabel = m.zoneLabel;
      clearPeers();
      for (const u of (m.users || [])) addPeer(u);
      if (!me.authed && loadSession() && onAuthInvalid) onAuthInvalid();
      notify();
      return;
    }
    if (m.t === 'join') { if (m.u && m.u.id !== me.id) { const p = addPeer(m.u); if (p) { notify(); if (!p.authed) pushLog({ type: 'sys', text: `👋 ${p.nick}님이 둘러보러 들어왔어요` }); } } return; }
    if (m.t === 'pos') { if (m.u && m.u.id !== me.id) updatePeer(m.u); return; }
    if (m.t === 'leave') { removePeer(m.id); return; }
    if (m.t === 'chat' && m.m) {
      const mm = m.m;
      const mine = !!me.id && mm.author === me.id;
      pushLog({ type: 'msg', id: mm.id, author: mm.author, uid: mm.uid || 0, nick: mm.nick || '보호자', avatar: mm.avatar || 'peach', text: mm.text || '', ts: mm.ts || Date.now(), mine });
      if (!mine && !(ctx.isViewingLobby && ctx.isViewingLobby())) lobbyUnread++;
      notify();
      return;
    }
    if (m.t === 'err') {
      if (onChatError) onChatError(m.code || 'error', m.cid || null);
      return;
    }
  }

  /* ───────── 광장 채팅 ───────── */
  function sendChat(raw) {
    if (!me.authed) return { ok: false, error: 'login_required' };
    if (!ws || ws.readyState !== 1) return { ok: false, error: 'offline' };
    const text = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!text) return { ok: false, error: 'empty' };
    ws.send(JSON.stringify({ t: 'chat', text, cid: 'c' + Date.now().toString(36) }));
    return { ok: true };
  }

  function currentPos() {
    const sit = getSit ? getSit() : null;
    return { x: player.x, z: player.z, rot: player.yaw, sit: !!sit, sm: sit ? (sit.sm || 'chair') : 'chair', sh: sit ? (sit.sh || 0.5) : 0.5, spot: getSpot ? getSpot() : '' };
  }
  /* 지금 위치·자세를 즉시 보낸다 (탭으로 돌아왔을 때 · 테스트용) */
  function sendPos() {
    if (!ws || ws.readyState !== 1) return;
    const cur = currentPos();
    ws.send(JSON.stringify(Object.assign({ t: 'pos' }, cur)));
    lastSent = cur; lastSentAt = performance.now(); lastHbAt = lastSentAt;
  }

  /* ───────── 매 프레임 ───────── */
  function update(dt, time) {
    // 구역이 바뀌면 그 공간의 방으로 이동
    const zk = getZoneKey ? getZoneKey() : 'outdoor';
    if (zk !== wantZone) connect(zk);

    // 위치 · 자세 전송
    if (wsOpen) {
      const now = performance.now();
      const cur = currentPos();
      const moved = Math.abs(cur.x - lastSent.x) > 0.015 || Math.abs(cur.z - lastSent.z) > 0.015 || Math.abs(cur.rot - lastSent.rot) > 0.03 || cur.sit !== lastSent.sit || cur.sm !== lastSent.sm || Math.abs(cur.sh - lastSent.sh) > 0.01 || cur.spot !== lastSent.spot;
      if ((moved && now - lastSentAt >= SEND_MS) || now - lastHbAt >= HB_MS) sendPos();
    }

    // 다른 보호자 보간 · 걷기 애니메이션 · 이름표
    camera.updateMatrixWorld();
    const k = 1 - Math.exp(-dt * 10);
    let nearest = null, nearestD = 99;
    for (const p of peers.values()) {
      const px = p.x, pz = p.z;
      p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k;
      p.rot = lerpAngle(p.rot, p.trot, Math.min(1, dt * 12));
      const spd = Math.min(4.6, Math.hypot(p.x - px, p.z - pz) / Math.max(dt, 0.001));
      p.speed += (spd - p.speed) * Math.min(1, dt * 8);
      p.pop = Math.min(1, p.pop + dt * 3.2);
      p.guardian.group.scale.setScalar(Math.max(0.01, easeOutBack(p.pop)));
      p.guardian.setSit(!!p.sit, { mode: p.sm === 'floor' ? 'floor' : 'chair', seatH: p.sh || 0.5, forward: 0.06 });
      const gy = p.sit ? 0 : world.heightAt(p.x, p.z);
      p.guardian.group.position.set(p.x, gy, p.z);
      p.guardian.group.rotation.y = p.rot;
      p.guardian.update(dt, time, p.speed > 0.18 && !p.sit ? p.speed : 0);
      updatePeerLabel(p);
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < nearestD) { nearestD = d; nearest = p; }
    }

    // 가까이 다가오면 미니 프로필 카드 (한 번만 · 멀어지면 재무장)
    if (nearest && nearestD < NEAR_OPEN && nearest.id !== autoShownId) {
      if (!canAutoOpen || canAutoOpen()) {
        autoShownId = nearest.id;
        if (openPeerCard) openPeerCard(nearest, { auto: true });
      }
    }
    if (nearest && nearestD > NEAR_REARM && autoShownId && autoShownId === nearest.id) autoShownId = null;
    if (autoShownId && !peers.has(autoShownId)) autoShownId = null;
  }

  /* ───────── 화면 탭 판정 — 다른 보호자 아바타 ───────── */
  function pickAt(nx, ny) {
    if (!peers.size) return null;
    _ndc.set(nx, ny);
    _ray.setFromCamera(_ndc, camera);
    let best = null, bestD = 1e9;
    for (const p of peers.values()) {
      if (p.pop < 0.4) continue;
      const hits = _ray.intersectObject(p.guardian.group, true);
      if (hits.length && hits[0].distance < bestD) { bestD = hits[0].distance; best = p; }
    }
    return best;
  }

  function nearestPeer(maxD) {
    let best = null, bd = maxD == null ? 99 : maxD;
    for (const p of peers.values()) {
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function clearLobbyUnread() { if (lobbyUnread) { lobbyUnread = 0; notify(); } }

  function peerList() { return Array.from(peers.values()).map((p) => ({ id: p.id, uid: p.uid, nick: p.nick, avatar: p.avatar, authed: p.authed, x: +p.x.toFixed(2), z: +p.z.toFixed(2), sit: p.sit, spot: p.spot })); }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) sendPos(); });

  return {
    connect, reconnect: reconnectNow, update, pickAt, sendChat, nearestPeer, peerList, ping: sendPos,
    clearLobbyUnread,
    chatLog: () => chatLog,
    lobbyUnread: () => lobbyUnread,
    status: () => status,
    connected: () => wsOpen,
    zone: () => wantZone,
    zoneLabel: () => zoneLabel,
    me: () => Object.assign({}, me),
    peerCount: () => peers.size,
    debug: () => ({ status, zone: wantZone, zoneLabel, me: Object.assign({}, me), peers: peerList(), unread: lobbyUnread, chat: chatLog.slice(-40) })
  };
}
