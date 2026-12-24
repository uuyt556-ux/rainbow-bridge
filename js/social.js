/* ============================================================
   별빛 무지개다리 — 친구 · 1:1 톡 · 단체톡 (v1.2.0)
   서버: Cloudflare Worker + Durable Object(SQLite) rainbow-bridge-chat
   - 친구: 닉네임/아이디 검색 · 함께 접속 중인 보호자 · 요청/수락/거절/취소/삭제
           + 친구 온라인 여부 · 현재 구역 표시
   - 1:1 톡 · 단체방: 친구를 골라 방 만들기 · 초대 · 나가기 · 메시지 송수신(폴링) · 안 읽음
   - 방 참여자만 메시지 이력을 조회할 수 있다(서버가 403 not_member 로 막음)
   ============================================================ */
import { loadSession, CHAT_API } from './auth.js?v=1.2.5';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function timeLabel(ts) {
  const d = new Date(ts || Date.now());
  const h = d.getHours(), m = d.getMinutes();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`;
}

export function createSocial(ctx) {
  const { friendsEl, roomsEl, toast, chime, onBadge } = ctx;
  if (!friendsEl || !roomsEl) return { tick() {}, refresh() {}, debug: () => null };

  let loggedIn = false;
  let meId = 0;
  let friends = { friends: [], incoming: [], outgoing: [] };
  let nearby = [];
  let groups = [];
  let view = 'list';               // list | new | room
  let activeId = null, activeGroup = null, messages = [], lastMsgId = 0;
  let searchQ = '', searchRes = [], searching = false;
  let selected = new Set();
  let inviteOpen = false;
  let leaveArmed = 0;
  let newName = '';
  let busy = false, polling = false;
  let lastListSig = '', lastFriendsSig = '';
  let lastBadge = '';
  let lastRoomsPoll = 0, lastFriendsPoll = 0, lastMsgPoll = 0;
  const timers = [];

  function session() { return loadSession(); }

  function syncSession() {
    const s = session();
    loggedIn = !!(s && s.token);
    meId = loggedIn ? (Number(s.user.id) || 0) : 0;
    if (!loggedIn) resetLocal();
    return loggedIn;
  }

  function resetLocal() {
    friends = { friends: [], incoming: [], outgoing: [] };
    nearby = []; groups = [];
    view = 'list'; activeId = null; activeGroup = null; messages = []; lastMsgId = 0;
    searchQ = ''; searchRes = []; searching = false; selected = new Set(); inviteOpen = false;
    lastListSig = ''; lastFriendsSig = '';
    roomsEl.classList.remove('is-room');
    paintFriends(true); paintRooms(true);
  }

  async function call(method, path, body) {
    const s = session();
    const token = s && s.token;
    if (!token) return { ok: false, status: 401, error: 'unauthorized' };
    let res = null;
    try {
      res = await fetch(CHAT_API + path, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: body != null ? JSON.stringify(body) : undefined,
        cache: 'no-store'
      });
    } catch (e) { return { ok: false, status: 0, error: 'network' }; }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    return Object.assign({ ok: res.ok && data && data.ok !== false, status: res.status }, data || {});
  }

  function keepFocus(root, fn) {
    const a = document.activeElement;
    const inEl = a && root.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
    const info = inEl ? { id: a.id, val: a.value, s: a.selectionStart, e: a.selectionEnd } : null;
    fn();
    if (info && info.id) {
      const n = root.querySelector('#' + info.id);
      if (n) {
        try {
          n.focus();
          if (n.value !== info.val) n.value = info.val;
          if (n.setSelectionRange && info.s != null) n.setSelectionRange(info.s, info.e);
        } catch (e) { /* 무시 */ }
      }
    }
  }

  function computeBadge() {
    const req = (friends.incoming || []).length;
    const rooms = groups.reduce((s, g) => s + (g.unread || 0), 0);
    const sig = req + ':' + rooms;
    if (sig !== lastBadge) { lastBadge = sig; if (onBadge) onBadge({ requests: req, rooms }); }
    return { requests: req, rooms };
  }

  function dmTitle(g) {
    const other = (g.members || []).find((m) => m.userId !== meId);
    return other ? other.nickname : (g.name || '1:1 대화');
  }
  function onlineText(u) {
    if (!u.online) return '오프라인';
    const where = u.spot || u.zoneLabel || '';
    return where ? `지금 접속 중 · ${where}` : '지금 접속 중';
  }
  function avaHtml(u, cls = '') {
    const ch = esc(String(u.nickname || '?').slice(0, 1));
    return `<span class="social-ava ${cls}${u.online ? ' is-online' : ''}">${ch}</span>`;
  }

  /* ───────── 친구 탭 ───────── */
  function searchRowHtml(u) {
    const rel = u.relation || 'none';
    let act = '';
    if (rel === 'friends') act = `<button type="button" class="social-btn is-gold" data-act="dm" data-uid="${u.userId}">💬 1:1</button>`;
    else if (rel === 'outgoing') act = `<span class="social-meta">요청 보냄</span>`;
    else if (rel === 'incoming') act = `<button type="button" class="social-btn is-gold" data-act="accept" data-uid="${u.userId}">수락</button>`;
    else act = `<button type="button" class="social-btn is-gold" data-act="request" data-uid="${u.userId}">＋ 친구 요청</button>`;
    return `<div class="social-row">${avaHtml(u)}<span class="social-name"><b>${esc(u.nickname)}</b><small>@${esc(u.username || '')}${u.online ? ' · ' + esc(onlineText(u)) : ''}</small></span>${act}</div>`;
  }

  function friendsHtml() {
    const inc = friends.incoming || [], fr = friends.friends || [], out = friends.outgoing || [];
    const relSet = new Set([...fr, ...inc, ...out].map((u) => u.userId));
    const near = (nearby || []).filter((u) => u.userId !== meId && !relSet.has(u.userId));
    let h = '<div class="social-wrap">';
    if (inc.length) {
      h += `<section class="social-sec"><h4 class="social-sec-title">받은 친구 요청 <em class="social-count">${inc.length}</em></h4>`;
      inc.forEach((u) => {
        h += `<div class="social-row">${avaHtml(u)}<span class="social-name"><b>${esc(u.nickname)}</b><small>친구 요청을 보냈어요 · ${esc(onlineText(u))}</small></span><span class="social-acts"><button type="button" class="social-btn is-gold" data-act="accept" data-uid="${u.userId}">수락</button><button type="button" class="social-btn" data-act="remove" data-uid="${u.userId}">거절</button></span></div>`;
      });
      h += '</section>';
    }
    h += `<section class="social-sec"><h4 class="social-sec-title">내 친구 <em class="social-count">${fr.length}</em></h4>`;
    if (!fr.length) h += '<p class="social-empty">아직 친구가 없어요. 아래에서 닉네임·아이디로 찾거나, 함께 접속한 보호자에게 친구를 청해 보세요.</p>';
    fr.forEach((u) => {
      h += `<div class="social-row">${avaHtml(u)}<span class="social-name"><b>${esc(u.nickname)}</b><small class="${u.online ? 'is-on' : ''}">${esc(onlineText(u))}</small></span><span class="social-acts"><button type="button" class="social-btn is-gold" data-act="dm" data-uid="${u.userId}">💬 1:1</button><button type="button" class="social-btn" data-act="remove" data-uid="${u.userId}">삭제</button></span></div>`;
    });
    h += '</section>';
    if (out.length) {
      h += `<section class="social-sec"><h4 class="social-sec-title">보낸 요청 <em class="social-count">${out.length}</em></h4>`;
      out.forEach((u) => {
        h += `<div class="social-row is-dim">${avaHtml(u)}<span class="social-name"><b>${esc(u.nickname)}</b><small>수락을 기다리는 중</small></span><button type="button" class="social-btn" data-act="remove" data-uid="${u.userId}">취소</button></div>`;
      });
      h += '</section>';
    }
    h += `<section class="social-sec"><h4 class="social-sec-title">지금 접속 중인 보호자 <em class="social-count">${near.length}</em></h4>`;
    if (!near.length) h += '<p class="social-empty">지금 함께 접속한 보호자가 없어요. 정원을 거닐다 다른 보호자를 만나면 프로필 카드에서 바로 친구를 추가할 수 있어요.</p>';
    near.forEach((u) => {
      h += `<div class="social-row">${avaHtml(u)}<span class="social-name"><b>${esc(u.nickname)}</b><small class="is-on">🟢 ${esc(u.spot || u.zoneLabel || '접속 중')}${u.sameZone ? ' · 같은 공간' : ''}</small></span><button type="button" class="social-btn is-gold" data-act="request" data-uid="${u.userId}">＋ 친구 추가</button></div>`;
    });
    h += '</section>';
    h += `<section class="social-sec"><h4 class="social-sec-title">친구 찾기</h4>
      <form class="social-search" id="socialSearchForm"><input id="socialSearchInput" class="social-input" type="text" maxlength="24" placeholder="닉네임 또는 아이디 검색" value="${esc(searchQ)}" autocomplete="off"><button type="submit" class="social-btn is-gold">검색</button></form>`;
    if (searchRes.length) h += searchRes.map(searchRowHtml).join('');
    else if (searching) h += '<p class="social-empty">찾는 중…</p>';
    else if (searchQ) h += '<p class="social-empty">검색 결과가 없어요.</p>';
    h += '</section></div>';
    return h;
  }

  function friendsSig() {
    return JSON.stringify({ f: friends, n: nearby.map((u) => [u.userId, u.spot, u.zone]), q: searchQ, r: searching ? 's' : searchRes.map((u) => [u.userId, u.relation]) });
  }
  function paintFriends(force) {
    const sig = friendsSig();
    if (!force && sig === lastFriendsSig) return;
    lastFriendsSig = sig;
    keepFocus(friendsEl, () => { friendsEl.innerHTML = friendsHtml(); });
  }

  /* ───────── 1:1 · 단체방 탭 ───────── */
  function roomsListHtml() {
    let h = `<div class="social-wrap"><div class="rooms-head"><h4 class="social-sec-title">1:1 · 단체방 <em class="social-count">${groups.length}</em></h4><button type="button" class="social-btn is-gold" data-act="new">＋ 새 단체방</button></div>`;
    if (!groups.length) h += '<p class="social-empty">아직 대화방이 없어요. 친구를 골라 1:1 톡이나 단체방을 만들어 보세요.</p>';
    groups.forEach((g) => {
      const nm = g.kind === 'dm' ? dmTitle(g) : g.name;
      const sub = g.lastMessage ? `${g.lastMessage.nick}: ${g.lastMessage.text}` : `${g.memberCount}명 참여 중`;
      h += `<button type="button" class="social-row social-room-row" data-act="open" data-gid="${esc(g.id)}"><span class="social-ava">${g.kind === 'dm' ? '💬' : '👥'}</span><span class="social-name"><b>${esc(nm)}</b><small>${esc(sub)}</small></span>${g.unread ? `<em class="social-badge">${g.unread > 99 ? '99+' : g.unread}</em>` : `<span class="social-meta">${g.memberCount}명</span>`}</button>`;
    });
    h += '</div>';
    return h;
  }
  function newHtml() {
    const fr = friends.friends || [];
    return `<div class="social-newview">
      <div class="social-room-head"><button type="button" class="social-btn social-back" data-act="back" aria-label="목록으로">‹</button><span class="social-room-title"><b>새 단체방 만들기</b><small>친구를 고르세요 — 1명은 1:1 톡, 2명 이상은 단체방</small></span></div>
      <input id="socialNewName" class="social-input social-new-name" type="text" maxlength="30" placeholder="방 이름 (비워 두면 자동으로 정해져요)" value="${esc(newName)}" autocomplete="off">
      <div class="social-pick">${fr.length ? fr.map((f) => `<label class="social-pick-row${selected.has(f.userId) ? ' is-on' : ''}"><input type="checkbox" data-pick="${f.userId}" ${selected.has(f.userId) ? 'checked' : ''}><span class="social-ava">${esc((f.nickname || '?').slice(0, 1))}</span><b>${esc(f.nickname)}</b></label>`).join('') : '<p class="social-empty">먼저 친구를 추가해 주세요.</p>'}</div>
      <button type="button" class="primary-btn primary-btn--sm social-create" data-act="create" ${selected.size ? '' : 'disabled'}>${selected.size === 1 ? '💬 1:1 대화 시작' : `👥 단체방 만들기 (${selected.size}명)`}</button>
    </div>`;
  }
  function roomHeadHtml() {
    const g = activeGroup || { id: activeId, name: '', memberCount: 0, members: [] };
    const nm = g.kind === 'dm' ? dmTitle(g) : g.name;
    const memNames = (g.members || []).map((m) => m.nickname).join(', ');
    const others = (friends.friends || []).filter((f) => !(g.members || []).some((m) => m.userId === f.userId));
    return `<button type="button" class="social-btn social-back" data-act="back" aria-label="목록으로">‹</button>
      <span class="social-room-title"><b>${esc(nm)}</b><small>${g.memberCount || (g.members || []).length}명${memNames ? ' · ' + esc(memNames) : ''}</small></span>
      <button type="button" class="social-btn" data-act="invite-toggle">＋ 초대</button>
      <button type="button" class="social-btn is-danger" data-act="leave">${leaveArmed ? '한 번 더 누르면 나가요' : '나가기'}</button>
      ${inviteOpen ? `<div class="social-invite"><p class="social-sub">초대할 친구를 고르세요</p><div class="social-invite-list">${others.length ? others.map((f) => `<button type="button" class="social-btn" data-act="invite" data-uid="${f.userId}">＋ ${esc(f.nickname)}</button>`).join('') : '<span class="social-empty">초대할 수 있는 친구가 없어요.</span>'}</div></div>` : ''}`;
  }
  function logHtml() {
    if (!messages.length) return '<p class="social-empty">첫 메시지를 보내 대화를 시작해 보세요.</p>';
    return messages.map((m) => `<div class="chat-msg${m.mine ? ' is-me' : ''}"><b class="chat-msg-nick">${esc(m.mine ? '나' : m.nick)}</b><span class="chat-msg-text">${esc(m.text)}</span><time class="chat-msg-time">${timeLabel(m.ts)}</time></div>`).join('');
  }
  function roomHtml() {
    return `<div class="social-room">
      <div id="socialRoomHead" class="social-room-head">${roomHeadHtml()}</div>
      <div id="socialLog" class="chat-log social-log" role="log" aria-live="polite">${logHtml()}</div>
      <form id="socialForm" class="chat-form social-form">
        <input id="socialInput" class="chat-input" type="text" maxlength="200" placeholder="메시지를 입력하세요 (200자)" autocomplete="off" enterkeyhint="send">
        <button type="submit" class="chat-send" aria-label="보내기">↑</button>
      </form>
    </div>`;
  }
  function paintRooms(force) {
    let sig;
    if (view === 'room') sig = 'room:' + activeId;
    else if (view === 'new') sig = 'new:' + JSON.stringify([Array.from(selected), newName, friends.friends.length]);
    else sig = JSON.stringify(groups.map((g) => [g.id, g.name, g.kind, g.memberCount, g.unread, g.lastMessage && g.lastMessage.id]));
    if (!force && sig === lastListSig) return;
    lastListSig = sig;
    if (view === 'room') { roomsEl.classList.add('is-room'); paintRoomHead(); return; }
    roomsEl.classList.remove('is-room');
    keepFocus(roomsEl, () => { roomsEl.innerHTML = view === 'new' ? newHtml() : roomsListHtml(); });
  }
  function paintRoomHead() {
    const head = roomsEl.querySelector('#socialRoomHead');
    if (head) head.innerHTML = roomHeadHtml();
  }
  function paintLog() {
    const box = roomsEl.querySelector('#socialLog');
    if (!box) return;
    box.innerHTML = logHtml();
    box.scrollTop = box.scrollHeight;
  }
  function paintRoom() {
    leaveArmed = 0;
    lastListSig = 'room:' + activeId;
    roomsEl.classList.add('is-room');
    roomsEl.innerHTML = roomHtml();
    const box = roomsEl.querySelector('#socialLog');
    if (box) box.scrollTop = box.scrollHeight;
  }

  /* ───────── 데이터 ───────── */
  async function fetchFriendsData() {
    const [f, n] = await Promise.all([call('GET', '/api/friends'), call('GET', '/api/friends/nearby')]);
    if (f.ok) friends = { friends: f.friends || [], incoming: f.incoming || [], outgoing: f.outgoing || [] };
    if (n.ok) nearby = n.users || [];
    computeBadge();
  }
  async function fetchGroupsData() {
    const g = await call('GET', '/api/groups');
    if (g.ok) groups = g.groups || [];
    computeBadge();
  }

  async function refresh(force) {
    if (!syncSession()) { paintFriends(true); paintRooms(true); return; }
    await Promise.all([fetchFriendsData(), fetchGroupsData()]);
    paintFriends(!!force);
    if (view === 'list' || view === 'new') paintRooms(!!force);
    else if (view === 'room') {
      const gn = groups.find((x) => x.id === activeId);
      if (gn && (!activeGroup || JSON.stringify(gn.members) !== JSON.stringify(activeGroup.members) || gn.name !== activeGroup.name)) {
        activeGroup = Object.assign({}, activeGroup, { members: gn.members, name: gn.name, memberCount: gn.memberCount });
        paintRoomHead();
      }
      if (inviteOpen && force) paintRoomHead();
    }
  }

  async function openRoom(gid) {
    if (!syncSession()) return false;
    view = 'room'; activeId = gid; inviteOpen = false; leaveArmed = 0; messages = []; lastMsgId = 0;
    lastListSig = '';
    paintRoom();
    const res = await call('GET', '/api/groups/' + encodeURIComponent(gid) + '/messages');
    if (view !== 'room' || activeId !== gid) return false;
    if (!res.ok) {
      toast(res.status === 403 ? '이 대화방의 참여자만 볼 수 있어요' : '대화방을 열 수 없어요');
      view = 'list'; activeId = null; activeGroup = null; lastListSig = '';
      refresh(true);
      return false;
    }
    messages = res.messages || [];
    lastMsgId = messages.length ? messages[messages.length - 1].id : 0;
    activeGroup = res.group || groups.find((x) => x.id === gid) || null;
    groups.forEach((g) => { if (g.id === gid) g.unread = 0; });
    computeBadge();
    paintRoom();
    if (lastMsgId) markRead();
    const inp = roomsEl.querySelector('#socialInput');
    if (inp && window.matchMedia('(hover: hover)').matches) setTimeout(() => { try { inp.focus(); } catch (e) { /* 무시 */ } }, 60);
    return true;
  }

  async function pollMessages() {
    if (view !== 'room' || !activeId) return;
    const gid = activeId;
    const res = await call('GET', '/api/groups/' + encodeURIComponent(gid) + '/messages?after=' + lastMsgId);
    if (view !== 'room' || activeId !== gid) return;
    if (!res.ok) {
      if (res.status === 403 || res.status === 404) {
        toast('이 대화방에 참여할 수 없어요');
        view = 'list'; activeId = null; activeGroup = null; messages = []; lastListSig = '';
        refresh(true);
      }
      return;
    }
    if (res.group) {
      const prev = JSON.stringify(activeGroup && { m: activeGroup.members, n: activeGroup.name, c: activeGroup.memberCount });
      activeGroup = res.group;
      const next = JSON.stringify({ m: activeGroup.members, n: activeGroup.name, c: activeGroup.memberCount });
      if (prev !== next) paintRoomHead();
    }
    const fresh = (res.messages || []).filter((m) => m.id > lastMsgId);
    if (fresh.length) {
      fresh.forEach((m) => messages.push(m));
      lastMsgId = fresh[fresh.length - 1].id;
      if (messages.length > 300) messages = messages.slice(-300);
      paintLog();
      markRead();
    }
  }

  function markRead() {
    if (!activeId || !lastMsgId) return;
    call('POST', '/api/groups/' + encodeURIComponent(activeId) + '/read', { lastId: lastMsgId }).catch(() => {});
  }

  async function sendMessage(raw) {
    const text = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text || !activeId || busy) return false;
    busy = true;
    const gid = activeId;
    const res = await call('POST', '/api/groups/' + encodeURIComponent(gid) + '/messages', { text });
    busy = false;
    if (!res.ok) {
      toast(res.error === 'rate' ? '조금 천천히 보내 주세요 🙂' : (res.status === 403 ? '이 대화방에 참여할 수 없어요' : '메시지를 보내지 못했어요'));
      return false;
    }
    const m = res.message || null;
    if (m && view === 'room' && activeId === gid && !messages.some((x) => x.id === m.id)) {
      m.mine = true; messages.push(m); lastMsgId = Math.max(lastMsgId, m.id);
      paintLog(); markRead();
    }
    return true;
  }

  async function doSearch(q) {
    searchQ = String(q == null ? '' : q).trim().slice(0, 24);
    if (!searchQ) { searchRes = []; searching = false; paintFriends(true); return; }
    searching = true; paintFriends(true);
    const res = await call('GET', '/api/friends/search?q=' + encodeURIComponent(searchQ));
    searching = false;
    searchRes = res.ok ? (res.results || []) : [];
    if (!res.ok && res.error === 'rate') toast('검색이 너무 잦아요. 잠시 후 다시 시도해 주세요');
    paintFriends(true);
  }

  function setRel(uid, rel) { searchRes.forEach((u) => { if (u.userId === uid) u.relation = rel; }); }

  /* ───────── 동작 ───────── */
  async function act(a, target) {
    const uid = () => Number(target.dataset.uid) || 0;
    if (a === 'new') { view = 'new'; selected = new Set(); newName = ''; lastListSig = ''; paintRooms(true); return; }
    if (a === 'back') { view = 'list'; activeId = null; activeGroup = null; inviteOpen = false; lastListSig = ''; paintRooms(true); refresh(true); return; }
    if (a === 'open') { openRoom(target.dataset.gid); return; }
    if (a === 'dm') { await dm(uid()); return; }
    if (a === 'request') {
      const r = await call('POST', '/api/friends/request', { userId: uid() });
      if (r.ok) {
        setRel(uid(), r.status === 'friends' ? 'friends' : 'outgoing');
        toast(r.status === 'friends' ? '이제 친구예요! 🌈' : '친구 요청을 보냈어요 💌');
        chime && chime('save');
      } else toast(r.error === 'rate' ? '요청이 너무 잦아요. 잠시 후 다시 시도해 주세요' : '친구 요청을 보내지 못했어요');
      await refresh(true); return r;
    }
    if (a === 'accept') {
      const r = await call('POST', '/api/friends/accept', { userId: uid() });
      if (r.ok) { setRel(uid(), 'friends'); toast('이제 친구예요! 🌈'); chime && chime('save'); } else toast('수락하지 못했어요');
      await refresh(true); return r;
    }
    if (a === 'remove') {
      const r = await call('POST', '/api/friends/remove', { userId: uid() });
      if (r.ok) { setRel(uid(), 'none'); toast('정리했어요'); } else toast('처리하지 못했어요');
      await refresh(true); return r;
    }
    if (a === 'invite-toggle') { inviteOpen = !inviteOpen; paintRoomHead(); return; }
    if (a === 'invite') {
      const r = await call('POST', '/api/groups/' + encodeURIComponent(activeId) + '/invite', { userId: uid() });
      if (r.ok && r.group) { activeGroup = r.group; toast('친구를 초대했어요'); } else toast(r.error === 'full' ? '방 인원이 가득 찼어요 (최대 12명)' : '초대하지 못했어요');
      paintRoomHead(); return;
    }
    if (a === 'leave') {
      const nowTs = Date.now();
      if (!leaveArmed || nowTs - leaveArmed > 3500) {
        leaveArmed = nowTs; paintRoomHead();
        const tm = setTimeout(() => { if (leaveArmed && Date.now() - leaveArmed >= 3400) { leaveArmed = 0; if (view === 'room') paintRoomHead(); } }, 3600);
        timers.push(tm); return;
      }
      leaveArmed = 0;
      const gid = activeId;
      const r = await call('POST', '/api/groups/' + encodeURIComponent(gid) + '/leave');
      if (r.ok) toast('대화방에서 나왔어요');
      view = 'list'; activeId = null; activeGroup = null; messages = []; lastMsgId = 0; inviteOpen = false; lastListSig = '';
      refresh(true); return;
    }
    if (a === 'create') {
      if (!selected.size) return;
      const r = await call('POST', '/api/groups', { name: newName, memberIds: Array.from(selected) });
      if (r.ok && r.group) { newName = ''; selected = new Set(); await openRoom(r.group.id); }
      else toast(r.error === 'not_friend' ? '친구만 초대할 수 있어요' : '대화방을 만들지 못했어요');
      return;
    }
  }

  /* 친구와 1:1 톡 시작 (프로필 카드 · 친구 목록 공용) */
  async function dm(uid) {
    const r = await call('POST', '/api/groups', { memberIds: [uid] });
    if (r.ok && r.group) {
      if (ctx.onOpenRoomsTab) ctx.onOpenRoomsTab();
      await refresh(true);
      await openRoom(r.group.id);
      return r;
    }
    toast(r.error === 'not_friend' ? '친구를 맺으면 1:1 톡을 시작할 수 있어요' : '대화방을 만들지 못했어요');
    return r;
  }

  /* ───────── 이벤트 (위임) ───────── */
  function bind(root) {
    root.addEventListener('click', (e) => {
      const tgt = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!tgt || !root.contains(tgt)) return;
      if (tgt.disabled) return;
      act(tgt.dataset.act, tgt);
    });
    root.addEventListener('input', (e) => {
      const tg = e.target;
      if (!tg) return;
      if (tg.id === 'socialSearchInput') searchQ = tg.value;
      else if (tg.id === 'socialNewName') { newName = tg.value; lastListSig = ''; }
    });
    root.addEventListener('change', (e) => {
      const tg = e.target;
      if (!tg || tg.dataset.pick == null) return;
      const id = Number(tg.dataset.pick) || 0;
      if (tg.checked) selected.add(id); else selected.delete(id);
      lastListSig = '';
      paintRooms(true);
    });
    root.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!form || !form.id) return;
      e.preventDefault();
      if (form.id === 'socialSearchForm') {
        const inp = root.querySelector('#socialSearchInput');
        doSearch(inp ? inp.value : searchQ);
      } else if (form.id === 'socialForm') {
        const inp = root.querySelector('#socialInput');
        if (!inp) return;
        const v = inp.value;
        if (!v.trim()) return;
        inp.value = '';
        const ok = await sendMessage(v);
        if (!ok) inp.value = v;
      }
    });
  }
  bind(friendsEl);
  bind(roomsEl);

  /* ───────── 주기 폴링 (main 이 자주 호출) ───────── */
  async function tick() {
    if (polling) return;
    if (!syncSession()) return;
    const now = Date.now();
    const chatOpen = ctx.isChatOpen ? ctx.isChatOpen() : false;
    const friendsVisible = chatOpen && ctx.activeTab && ctx.activeTab() === 'friends';
    const roomsVisible = chatOpen && ctx.activeTab && ctx.activeTab() === 'rooms';
    polling = true;
    try {
      if (view === 'room' && roomsVisible && now - lastMsgPoll > 1100) { lastMsgPoll = now; await pollMessages(); }
      const roomsEvery = (roomsVisible || view === 'room') ? 2200 : 6000;
      if (now - lastRoomsPoll > roomsEvery) {
        lastRoomsPoll = now;
        await fetchGroupsData();
        if (view === 'list') paintRooms(false);
        else if (view === 'room') {
          const gn = groups.find((x) => x.id === activeId);
          if (gn && activeGroup && (gn.name !== activeGroup.name || gn.memberCount !== activeGroup.memberCount || JSON.stringify(gn.members) !== JSON.stringify(activeGroup.members))) {
            activeGroup = Object.assign({}, activeGroup, { members: gn.members, name: gn.name, memberCount: gn.memberCount, kind: gn.kind });
            paintRoomHead();
          }
        } else if (view === 'new' && !roomsVisible) { lastListSig = ''; }
      }
      const friendsEvery = friendsVisible ? 2600 : 9000;
      if (now - lastFriendsPoll > friendsEvery) {
        lastFriendsPoll = now;
        await fetchFriendsData();
        paintFriends(false);
      }
    } finally { polling = false; }
  }

  /* ───────── 프로필 카드 · 외부 질의용 ───────── */
  function relationOf(uid) {
    const u = (friends.friends || []).find((x) => x.userId === uid);
    if (u) return { rel: 'friends', user: u };
    const inc = (friends.incoming || []).find((x) => x.userId === uid);
    if (inc) return { rel: 'incoming', user: inc };
    const out = (friends.outgoing || []).find((x) => x.userId === uid);
    if (out) return { rel: 'outgoing', user: out };
    const nr = (nearby || []).find((x) => x.userId === uid);
    if (nr) return { rel: 'none', user: nr };
    return { rel: 'none', user: null };
  }
  function userOf(uid) {
    const r = relationOf(uid);
    return r.user || (nearby || []).find((x) => x.userId === uid) || (friends.friends || []).find((x) => x.userId === uid) || null;
  }
  async function requestFriend(uid) { return act('request', { dataset: { uid: String(uid) } }); }
  async function acceptFriend(uid) { return act('accept', { dataset: { uid: String(uid) } }); }
  async function rejectFriend(uid) { return act('remove', { dataset: { uid: String(uid) } }); }

  function onSheetOpen(tab) {
    if (!syncSession()) return;
    if (tab === 'friends') refresh(true);
    else if (tab === 'rooms') { if (view === 'room') pollMessages(); refresh(true); }
  }
  function onSheetClose() { /* keep polling for badges */ }

  return {
    tick, refresh, dm, openRoom, requestFriend, acceptFriend, rejectFriend, relationOf, userOf, onSheetOpen, onSheetClose,
    messages: () => messages,
    debug: () => ({
      loggedIn, meId, friends: { friends: friends.friends, incoming: friends.incoming, outgoing: friends.outgoing },
      nearby, groups, view, activeId, activeGroup, messageCount: messages.length,
      messages: messages.slice(-20), selected: Array.from(selected), searchQ, searchRes,
      badge: { requests: (friends.incoming || []).length, rooms: groups.reduce((s, g) => s + (g.unread || 0), 0) }
    })
  };
}
