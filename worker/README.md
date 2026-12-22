# rainbow-bridge-chat — 별빛 무지개다리 실시간 서버

Cloudflare Workers + Durable Object(SQLite 저장소) · 무료 플랜 0원.
**용궁사(`online-temple-chat`)와 완전히 별개의 전용 Worker**이며, 이 폴더만으로 배포·운영합니다.

- 배포 주소: `https://rainbow-bridge-chat.uuyt556.workers.dev`
- health: `GET /health` → `{ ok: true, service: 'rainbow-bridge-chat', version: '1.0.0' }`
- WebSocket: `wss://rainbow-bridge-chat.uuyt556.workers.dev/ws?zone=outdoor|hall1..hall5`
- 구역 상태 스냅샷: `GET /state?zone=…&since=…`

## 구조

Durable Object 클래스 `Room` 하나를 두 용도로 나눠 씁니다.

| 인스턴스 이름 | 역할 |
|---|---|
| `auth` | 회원 · 세션 · 친구 · 1:1/단체방 · 접속 상태(presence) SQLite |
| `zone:<구역>` | 구역별 실시간 WebSocket 방(접속자 위치·자세·광장 채팅) |

- 테이블: `users`, `sessions`, `friends`, `groups`, `group_members`, `group_messages`, `presence`
- 비밀번호: PBKDF2-SHA256 · 100,000회 · 사용자별 랜덤 salt(16바이트 hex) → 256bit hex 저장
- 세션: 랜덤 32바이트(hex 64자) `Authorization: Bearer <token>` · 30일 만료
- CORS: `https://woncheollab.com`, `http://localhost:*`, `http://127.0.0.1:*` 만 허용(그 외 403). Origin 없는 요청(curl·네이티브)은 `*`
- 제한: 닉네임 2~12자 · 아이디 2~32자 · 광장 채팅 80자(950ms 쿨다운) · 1:1/단체톡 200자(350ms 쿨다운) · 단체방 최대 12명 · 방 메시지 최근 500개 보관 · 검색 60회/분 · 친구 요청 30회/분 · 로그인 시도 제한

## REST API (`/api/*` → `auth` DO)

인증이 필요한 API는 `Authorization: Bearer <세션 토큰>` 헤더를 씁니다.

### 계정
| 메서드 | 경로 | 본문 / 설명 |
|---|---|---|
| POST | `/api/auth/register` | `{username, password, nickname, avatar}` → `{ok, token, user}` · 중복 `taken`(409) · 검증 실패 `bad_username`/`bad_password`/`bad_nickname`(400) |
| POST | `/api/auth/login` | `{username, password}` → `{ok, token, user}` · 실패 `no_user`(404) / `wrong_password`(401) |
| GET | `/api/auth/me` | 세션 확인 → `{ok, user}` · 만료/없음 401 `unauthorized` |
| POST | `/api/auth/logout` | 현재 세션 삭제 |
| POST | `/api/auth/avatar` | `{avatar}` — 로그인 중 캐릭터 변경 |
| POST | `/api/auth/delete` | 회원 탈퇴(계정·세션·친구·방 참여 정보 삭제, 남은 사람 없는 방은 삭제) → `{ok, deleted:true}` |

### 친구 (로그인 필수)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/friends` | `{friends, incoming, outgoing}` — 각 사용자에 `online · zone · zoneLabel · spot · since` 포함 |
| GET | `/api/friends/search?q=` | 닉네임/아이디 부분 검색 → `{results:[{…user, relation:'none'|'outgoing'|'incoming'|'friends'}]}` |
| GET | `/api/friends/nearby?zone=` | 지금 접속 중인 다른 회원(같은 구역 우선 정렬) |
| POST | `/api/friends/request` | `{userId}` → `status: 'outgoing'` (상대가 이미 나에게 요청했으면 자동 수락 `friends`) |
| POST | `/api/friends/accept` | `{userId}` → `status: 'friends'` |
| POST | `/api/friends/remove` | `{userId}` — 친구 삭제(거절도 수락 대기 행 삭제로 처리) |

### 1:1 · 단체방 (로그인 필수 · **비참여자 403 `not_member`**)
| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/groups` | 내가 참여한 방 목록(`kind:'dm'|'group'`, `memberCount`, `unread`, `lastMessage`) |
| POST | `/api/groups` | `{kind:'dm'|'group', name, memberIds:[]}` — 1:1은 기존 방 재사용 · 초대는 **친구(accepted)만** 가능(`not_friend` 403) · 최대 12명 |
| GET | `/api/groups/:id` | 방 정보 + 참여자 목록 |
| GET | `/api/groups/:id/messages?after=` | 최근 메시지(최대 500) |
| POST | `/api/groups/:id/messages` | `{text}` → 메시지 저장·브로드캐스트(200자) |
| POST | `/api/groups/:id/read` | `{lastId}` — 안 읽음 기준 갱신 |
| POST | `/api/groups/:id/invite` | `{userId}` — 친구만 초대 |
| POST | `/api/groups/:id/leave` | 방 나가기 (참여자 0명이면 방 삭제) |

## WebSocket (`/ws?zone=<구역>`)

- 클라이언트 → 서버
  - `{t:'hello', token?, nick, avatar, x, z, rot, sit, sm, sh, spot}` — 접속/재접속. 토큰이 있으면 회원 인증(`uid`, `authed:true`), 없으면 게스트(`uid:0, authed:false`)
  - `{t:'pos', x, z, rot, sit, sm, sh, spot}` — 위치·자세(55ms 스로틀, 1.8초 하트비트)
  - `{t:'chat', text}` — 광장 채팅(회원만 · 80자 · 950ms 쿨다운 · 비속어 마스킹 · 게스트는 `err: login_required`)
  - `{t:'leave'}` / `{t:'ping'}`
- 서버 → 클라이언트
  - `welcome { you, zone, zoneLabel, users, chat: [] }` — **`chat` 은 항상 빈 배열: 접속 이후의 실시간 대화만 표시(과거 이력 미노출·저장 안 함)**
  - `join {u}`, `leave {id}`, `pos {id, x, z, rot, sit, sm, sh}`, `chat {m:{id, cid, author, uid, nick, avatar, text, ts, zone}}`(회원 소켓에만), `sys {text}`(입·퇴장 안내), `err {code}`
- `zone` DO 는 hello/pos 때 `auth` DO 의 `/internal/presence` 로 접속 상태(구역·spot·sid, TTL 45초)를 갱신합니다.
- 브라우저가 아닌 Client(Origin 이 허용 목록 밖)의 WebSocket 은 거부합니다.

## 배포

```bash
# 최초 1회 (DO 클래스 마이그레이션 포함)
FIRST_DEPLOY=1 bash worker/deploy.sh
# 이후 코드 수정 시
bash worker/deploy.sh
```

- 토큰은 vault 의 named secret `CF_TEMPLE_DEPLOY_TOKEN` 을 셸 환경변수로 받아 사용합니다(스크립트에 저장하지 않음).
- 계정 ID `4b7ad863db76a61d5dcb1ed2dfb602d0` · workers.dev 서브도메인 `uuyt556`.
- workers.dev 서브도메인 비활성 상태면 1회 `POST /accounts/{id}/workers/scripts/rainbow-bridge-chat/subdomain {"enabled":true,"previews_enabled":true}` 로 켜면 됩니다.
- 참고: Cloudflare 앞단이 기본 파이썬 UA(curl/urllib 기본값)를 1010으로 막는 경우가 있어, API 테스트는 브라우저 User-Agent 를 붙입니다.

## 클라이언트 연결 지점

- `js/auth.js` — `CHAT_API = 'https://rainbow-bridge-chat.uuyt556.workers.dev'` · 세션 localStorage `rainbow.auth.v1` · `authRegister/Login/Me/Logout/Delete/SetAvatar`
- `js/net.js` — WebSocket 연결·재접속·다른 보호자 렌더·프로필 카드 판정(`pickAt`, `nearestPeer`)
- `js/social.js` — 친구·1:1·단체방 UI/폴링(방 열림 시 1.1초 · 친구 탭 2.6초 · 기본 9초)
- `js/authui.js` — 로그인/회원가입 시트
