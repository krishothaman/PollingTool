# PollingTool — Design

Date: 2026-12-02 · Status: draft for approval

## 1. Intent

A live polling tool built for the GUVI/HCL developer internship task. A signed-in creator makes a poll and shares a link or QR code. The audience votes from their phones, and every open screen updates live with no refresh.

It has two audiences:
- **Reviewers.** They open the live link, try it on real devices, and read the code. They judge whether it works under real use, whether MongoDB and Redis do meaningful work, code quality and security, UI polish, and whether the extras make sense.
- **Interviewers.** The builder (the repo owner) must explain every part in depth over several rounds. They are new to roughly half the stack.

**What makes it different:** "Read the Room". Mainstream tools (Mentimeter, Slido, AhaSlides) all do "vote and watch the bars move". This tool adds a second question to every vote: *"Which option do you think the room will pick?"* When the poll closes there is a reveal: each voter learns whether they read the room correctly, and everyone sees what share of the room called it. A poll becomes a tiny social game while staying a poll.

## 2. Goals, non-goals, anti-goals

**Goals**
- The full flow works end to end on the deployed link: sign up → create poll → share → vote → live results → close → reveal.
- Redis drives the live layer: vote counts, duplicate-vote blocking, prediction counts, pub/sub fan-out, presence, rate limits.
- MongoDB is the durable source of truth: users, polls, every vote with its prediction. It's used to rebuild Redis if counts go missing.
- The Go backend is solid, not a passthrough: layered code, server-side validation, server-enforced reveal rules, graceful shutdown, tests.
- A polished dark UI with one signature moment (the reveal) and a presenter screen that looks good on a projector.
- Everything can be explained by the builder, with notes in `docs/LEARNING.md`.

**Non-goals**
- Quizzes with scores or leaderboards, Q&A, word clouds, rating or multi-choice polls, AI generation, templates.
- Analytics dashboards, CSV export, editing a poll after creation.
- Multi-section marketing site with scroll animations.
- Docker or self-hosted databases.

**Anti-goals (failure even if it "works")**
- Feature soup the builder can't explain.
- Code covered in comments (reads as AI-generated to interviewers).
- Burning through Upstash's free monthly command quota (no per-second Redis polling).
- Live results that only work for a happy-path demo with one tab open.
- Predictions leaking before the close, which would ruin the game.

## 3. Constraints

- **Stack (required, fixed):** React + TypeScript (Vite) + Tailwind v4 · Go + Gin · MongoDB (Atlas M0) · Redis (Upstash free).
- **Extra libraries (all free):** React Router, qrcode.react, gorilla/websocket, golang-jwt, x/crypto/bcrypt, godotenv.
- **Hosting (free):** Vercel (frontend), Render native Go runtime (backend), cron-job.org keep-alive ping on `/api/health`.
- **Rules from the brief:**
  - frontend and backend in separate folders
  - backend validation
  - truly real-time updates
  - login before creating or managing polls
  - deployed publicly
  - README with run steps and key decisions
  - public repo
  - mandatory 3–5 minute video
- **Builder's working rules:**
  - near-zero code comments, with explanations in `docs/LEARNING.md`
  - the builder writes selected key pieces themselves (hybrid learning)
  - the builder makes all commits and pushes
  - secrets in `backend/.env` are never printed or committed
- **Machine:** Windows 11, no Docker, Smart App Control off, Go 1.27, Node 26.

## 4. Already built (keep as-is)

- **Phase 0–1 (committed):**
  - monorepo layout and Vite + React + TS + Tailwind scaffold with dark theme tokens (`frontend/src/index.css`)
  - Go module, config loader with fail-fast env checks, MongoDB + Redis connections with ping
  - `/api/health`, graceful shutdown, server timeouts
- **Phase 2 (built and tested, not yet committed):**
  - `users` collection with a unique email index
  - bcrypt (cost 12) and JWT (HS256, 7-day) helpers, with unit tests
  - JWT in an httpOnly `SameSite=Lax` cookie named `session` (`Secure` in production)
  - validation package: strict JSON with unknown fields rejected, field-level error messages
  - signup, login, logout and me endpoints
  - Redis fixed-window rate limiter (`INCR` + `EXPIRE`, fails open)
  - 1 MB body limit
  - `RequireAuth` middleware written by the builder
- **Backend layering:** `cmd/server` (wiring) → `internal/server` (routes) → `handlers` (HTTP only) → `service` (rules) → `repository` (MongoDB) · `auth`, `validation`, `middleware`, `database`, `models`, `config`.

## 5. Approaches considered (for "what makes it different")

| | Idea | Trade-off |
|---|---|---|
| **A (picked)** | **Read the Room:** every vote carries a prediction of the winner; a reveal at close shows personal and room accuracy. | Small backend addition (one extra field and one Redis hash), a strong signature moment, genuinely uncommon, and great to explain (atomic counters, server-enforced secrecy). |
| B | Story of the vote: momentum badge, lead-change flash, time-lapse replay after close. | Pleasant but less distinctive; the replay animation is the heaviest frontend work. |
| C | A + B together. | Re-creates the scope overshoot the builder already rejected. |

**Picked: A**, plus the frontend-only "new leader!" flash borrowed from B, which costs no backend work. The builder handed this call to Claude. The three earlier extras stay: presenter view with QR, countdown auto-close, and a live "N watching" count.

## 6. Experience

### Creator
1. Sign up or log in (exists).
2. **Dashboard**: a list of my polls (question, status, total votes, created date) and a "New poll" button.
3. **Create poll**:
   - question
   - 2–6 options
   - "Read the Room" toggle (on by default)
   - optional countdown (off · 1 · 2 · 5 · 10 · 30 minutes)
4. After creating, the creator lands on the **share panel**: copy link, QR code, and buttons for *Open presenter view* and *Close poll now*.
5. **Presenter view** `/p/:id/present` (owner only):
   - big live bars, the question, a QR code with the short link
   - "👀 N watching", the countdown timer, and a "Close poll" button
   - after the close, it shows the reveal at projector size

### Voter (no account)
1. Opens `/p/:id` from the link or QR.
2. **Step 1: "Your answer"**. Tap an option.
3. **Step 2 (only if Read the Room is on): "What will the room pick?"** Tap an option; it may differ from your own answer. There's a "Skip" link for people who don't want to play.
4. Submit, which sends one request containing both answers.
5. Now they see **live results**: bars move as votes arrive, plus "New leader!" flashes, "👀 N watching" and the countdown. Their own pick and prediction are marked.
6. **At close, the reveal**:
   - **Personal:** "You read the room ✓" or "The room surprised you ✗" (no line if they skipped).
   - **Room:** "41% of the room called it", plus the winning option(s).
7. Revisiting the link later shows the final results, the reveal, and their own vote (remembered by the voter cookie).

### Before voting
Results are hidden in the UI until the person has voted or the poll is closed, so predictions aren't influenced by the bars. The presenter screen shows results openly, because in a room that's the point.

### Landing page
One hero section in the dark theme:
- a "● Live" pill, a two-tone headline, and a subline explaining Read the Room
- primary CTA "Create a poll" (to signup/login), secondary "How it works"
- a framed preview card over layered SVG hills (our own art)
- below: a 3-step "Create → Share → Read the room" strip and a footer

No other sections.

### Text sketch: voter after voting
```
┌──────────────────────────────────────────┐
│ ● LIVE · 👀 23 watching · ⏱ 01:42        │
│ Best programming language?               │
│                                          │
│ Go          ███████████████  48%  ← you  │
│ TypeScript  █████████        29%         │
│ Python      ██████           19%         │
│ Rust        █                 4%         │
│                                          │
│ 🔮 You predicted: Go                     │
│ 41 votes · results update live           │
└──────────────────────────────────────────┘
```

## 7. Data model

**MongoDB**

- `users` (exists): `{_id, name, email (unique), passwordHash, createdAt}`
- `polls`:
  ```
  {
    _id, ownerId, question,
    options: [{id, text}],     // id = short stable string, e.g. "a".."f"
    readTheRoom: bool,
    status: "open" | "closed",
    closesAt: date | null,
    closedAt: date | null,
    createdAt
  }
  ```
  Index: `{ownerId: 1, createdAt: -1}` for the dashboard.
- `votes`: `{_id, pollId, voterId, optionId, predictedOptionId (optional), createdAt}`
  - unique index `{pollId: 1, voterId: 1}`, the second guard against double votes

**Redis keys**
| Key | Type | Purpose |
|---|---|---|
| `poll:{id}:counts` | hash optionId → votes | live counts |
| `poll:{id}:predictions` | hash optionId → predictions | prediction counts, **never sent while open** |
| `poll:{id}:voters` | set of voterIds | atomic duplicate-vote check |
| `poll:{id}:viewers` | sorted set connId → last heartbeat (unix s) | "N watching" |
| `poll:{id}:closing` | string, `SET NX` with short TTL | lock so exactly one instance closes a poll |
| channel `poll:{id}` | pub/sub | fan-out of vote, presence and closed events |
| `rl:{name}:{ip}` | counter with TTL | rate limits (exists) |

Counts and voters for closed polls get a TTL (e.g. 7 days after close). They can always be rebuilt from MongoDB.

## 8. Backend behaviour

### API (all under `/api`)
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/polls` | login | create; rate limit 20/min per IP |
| GET | `/polls/mine` | login | dashboard list with totals |
| GET | `/polls/:id` | public | poll + current counts if allowed + `myVote` (from the voter cookie) + reveal data if closed |
| POST | `/polls/:id/vote` | public | `{optionId, predictedOptionId?}`; rate limit 30/min per IP |
| POST | `/polls/:id/close` | owner | idempotent |
| DELETE | `/polls/:id` | owner | removes the poll, its votes and Redis keys |
| GET (WS) | `/ws/polls/:id` | public | live channel; Origin checked against `FRONTEND_ORIGIN` |

### Validation (server-side, strict JSON as in Phase 2)
- **Question:** trimmed, whitespace collapsed, 5–200 characters.
- **Options:** 2–6 items, each trimmed, 1–80 characters, unique when compared case-insensitively.
- **Countdown:** null or one of the allowed minute values.
- **`:id`** must be a valid ObjectID, otherwise 404.
- **Vote:**
  - `optionId` must belong to the poll
  - `predictedOptionId` must be absent or belong to the poll
  - `predictedOptionId` is rejected if the poll has Read the Room off
- **Ownership:** close and delete by a non-owner → 404 (don't reveal that the poll exists).

### Vote path (the interview centrepiece)
1. Validate, load the poll (status must be `open` and not past `closesAt`, otherwise 403 "poll closed").
2. Read the `voter_id` httpOnly cookie, or issue one: random UUID, 1 year, SameSite=Lax, Secure in production.
3. Run **one Lua script** atomically:
   - `SADD poll:{id}:voters voterId`. If 0, return "already voted" → **409**.
   - `HINCRBY counts optionId 1`.
   - If a prediction was sent, `HINCRBY predictions predictedOptionId 1`.
   - `PUBLISH poll:{id}` an event carrying the new counts (counts only, never predictions).
4. Insert the vote into MongoDB.
   - A duplicate-key error is treated as already voted.
   - If the insert fails for another reason, undo the Redis increments with a compensating script and return 500, so Redis and MongoDB don't drift.
5. Respond 201 with the counts and `myVote`.

### Count recovery
If `poll:{id}:counts` is missing when it's needed, rebuild `counts`, `predictions` and `voters` from a MongoDB aggregation (`$match pollId` → `$group by optionId`), then continue.

### Close and reveal
- **Manual close:** the owner calls the close endpoint.
- **Auto close:** each backend instance arms an in-memory `time.AfterFunc` timer for every open poll that has a `closesAt`. Timers are loaded from MongoDB at startup and added on create. When a timer fires, `SET poll:{id}:closing NX EX 30` decides which single instance performs the close.
- **The close itself:**
  1. Set `status=closed` and `closedAt` in MongoDB (only if still open).
  2. Read the counts and predictions.
  3. Compute the reveal and `PUBLISH` a `closed` event.
  4. Cancel the local timer.
- **Reveal computation** (a pure function, unit-tested):
  - winners = every option with the maximum count (ties allowed; zero votes → no winners)
  - room accuracy = predictions for any winner ÷ total predictions (null if nobody predicted)
  - per voter: "called it" if their prediction is among the winners
- **Secrecy:** prediction counts are only ever returned or published when `status=closed`.

### Realtime
- **Hub** (one per backend instance): rooms keyed by pollId. Each client has a read pump and a write pump, with ping/pong every ~25s and a buffered send channel. Slow clients are dropped rather than blocking everyone.
- **Fan-out:** one `PSUBSCRIBE poll:*` loop per instance forwards each Redis message to that room's local clients. A vote received by instance A therefore reaches viewers connected to instance B.
- **Messages (server → client, JSON):**
  - `snapshot {poll status, counts?, total, viewers, closesAt, reveal?}` on connect
  - `votes {counts, total}`
  - `presence {viewers}`
  - `closed {counts, total, reveal}`
- **Presence:** on connect and on each client heartbeat (every 20s), `ZADD viewers connId now`. The count is `ZCOUNT` over the last 45s, with stale entries pruned. A presence event is published when the count changes; it's checked at most every few seconds per poll.

### Client IP and proxies
Rate limits use the real client IP. In production the request arrives via Vercel → Render, so Gin's trusted-proxy settings must take the IP from `X-Forwarded-For` correctly. This is settled in the deploy phase and verified by checking that rate limits trigger per device, not globally.

## 9. Frontend behaviour

- **Routes:**
  - `/` landing
  - `/login`, `/signup`
  - `/dashboard` (auth)
  - `/new` (auth)
  - `/p/:id` voter page and share panel for the owner
  - `/p/:id/present` (owner)
- **Data:**
  - a small `api/` module wrapping `fetch` with `credentials: 'include'`
  - types for every API shape in `types/`
  - an auth context loaded from `/api/auth/me`
- **`useLivePoll(pollId)` hook:**
  - opens the WebSocket and applies `snapshot`, `votes`, `presence` and `closed` messages
  - reconnects with exponential backoff (1s → 2s → 4s … max 15s) and refreshes with the snapshot on reconnect
  - exposes `{status, counts, total, viewers, closesAt, reveal, connection}`
- **UI details:**
  - animated bar widths (CSS transitions)
  - a "New leader!" flash computed in the frontend when the top option changes
  - a reconnecting banner
  - empty and closed states
  - the countdown computed from `closesAt` against the clock
  - `prefers-reduced-motion` respected
- **Theme:** the existing tokens. Near-black base, `#141414` cards with hairline borders, two-tone headlines (white + `#8a8a8a`), white pill primary buttons, `● Live` pill badges. Inter or system font.
- **Config:** `APP_NAME` constant (name still to be decided), `VITE_WS_URL` env var for the WebSocket host in production.

## 10. Deployment

- **Backend → Render web service** (native Go):
  - build with `go build -o server ./cmd/server`
  - env vars from `.env.example`, with `APP_ENV=production`
  - health check `/api/health`
- **Frontend → Vercel:** `vercel.json` rewrites `/api/*` to the Render URL, so the session and voter cookies stay first-party. The WebSocket connects directly to the Render host (`wss://`) with an Origin check.
- **Atlas:** network access `0.0.0.0/0` (done).
- **Keep-alive:** cron-job.org pings `/api/health` every 10 minutes so the Render free tier doesn't sleep.

## 11. Quality and verification

- **Go unit tests:** poll validation, reveal computation (ties, zero votes, nobody predicted), JWT and password (exist).
- **Integration checks** (scripted curl against a local server):
  - 401 without login
  - 400 on bad input
  - 404 on a non-owner close
  - 409 on a double vote
  - 403 on a closed poll
  - 429 on a flood
  - predictions absent while open, present after close
- **Load script (Go):** N concurrent unique voters → final total == N and MongoDB vote count == N. Repeating a voterId is never counted twice.
- **Live check:** 3+ browsers (including a phone) on one poll, everyone updates instantly. Kill one WebSocket and confirm it reconnects. Countdown close fires once.
- **The same flows on the deployed URL.**

## 12. Learning and ownership

The builder writes these pieces themselves, with Claude reviewing and testing:
1. `RequireAuth` (done).
2. The poll validation rules.
3. The reveal computation (pure function, written test-first).
4. The Redis subscriber → hub fan-out loop.
5. The `useLivePoll` hook.

Each phase adds a `docs/LEARNING.md` section with explain-it-back questions. Code keeps near-zero comments.

## 13. Left to the builder (planner's calls)

- Exact component breakdown, file names inside `frontend/src`, and copywriting.
- WebSocket message field names beyond those listed, and the exact TTLs and intervals within the stated ranges.
- Test file layout and helper names.
- Visual details within the theme (spacing, sizes, the SVG hill shapes).
- The name: `APP_NAME` stays `PollingTool` until the owner decides.
