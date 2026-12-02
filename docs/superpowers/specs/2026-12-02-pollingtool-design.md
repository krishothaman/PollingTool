# PollingTool — Design

Date: 2026-12-02 · Status: draft for approval

## 1. Intent

A live polling tool built for the GUVI/HCL developer internship task. A signed-in creator makes a poll and shares a link or QR code. The audience votes from their phones, and every open screen updates live with no refresh.

It has two audiences:
- **Reviewers.** They open the live link, try it on real devices, and read the code. They judge whether it works under real use, whether MongoDB and Redis do meaningful work, code quality and security, UI polish, and whether the extras make sense.
- **Interviewers.** The builder (the repo owner) must explain every part in depth over several rounds. They are new to roughly half the stack.

**The core promise:** votes visibly climb in real time on every screen, with no refresh. This is what reviewers will test first.

**Two poll modes** (chosen when the poll is created):
- **Live poll (default):** everyone sees the bars move live, before and after voting.
- **Reveal poll** (quiz-style): results are hidden until the poll closes, and the server enforces it. While it's open, everyone watches a live *"37 votes in"* counter climb. At the close comes a dramatic reveal.

**What makes it different: "Read the Room"**, an optional part of reveal polls. Mainstream tools (Mentimeter, Slido, AhaSlides) all do "vote and watch the bars move". In a reveal poll with Read the Room on, each vote carries a second answer: *"Which option do you think the room will pick?"* At the reveal, each voter learns whether they read the room correctly, and everyone sees what share of the room called it. It only makes sense in reveal polls: in a live poll you can already see who's winning.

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

**Builder's refinement (2026-12-02):** general polls must show live counts. Only a quiz-style option hides results until the end. This became the **live / reveal mode** split, and Read the Room was moved inside reveal mode (Claude's call: predicting is pointless when the bars are visible).

## 6. Experience

### Creator
1. Sign up or log in (exists).
2. **Dashboard**: a list of my polls (question, status, total votes, created date) and a "New poll" button.
3. **Create poll**:
   - question
   - 2–6 options
   - **Mode:** *Live* (default) or *Reveal*
   - if Reveal: a "Read the Room" toggle (on by default)
   - optional countdown (off · 1 · 2 · 5 · 10 · 30 minutes); recommended for reveal polls, but a manual close works too
4. After creating, the creator lands on the **share panel**: copy link, QR code, and buttons for *Open presenter view* and *Close poll now*.
5. **Presenter view** `/p/:id/present` (owner only):
   - big live bars, the question, a QR code with the short link
   - "👀 N watching", the countdown timer, and a "Close poll" button
   - after the close, it shows the reveal at projector size

### Voter in a live poll (no account)
1. Opens `/p/:id` from the link or QR. The **live bars are visible immediately**, before voting.
2. Taps an option and submits.
3. Keeps watching: bars move as votes arrive, plus "New leader!" flashes, "👀 N watching" and the countdown. Their own pick is marked.
4. At close: final results with the winner highlighted.

### Voter in a reveal poll
1. Opens `/p/:id`. Sees the question, the options, and a live **"N votes in"** counter, but no bars.
2. **Step 1: "Your answer"**. Tap an option.
3. **Step 2 (only if Read the Room is on): "What will the room pick?"** Tap an option; it may differ from your own answer. There's a "Skip" link for people who don't want to play.
4. Submit, which sends one request containing both answers. They then watch the counter climb, along with "👀 N watching" and the countdown.
5. **At close, the reveal:**
   - the bars animate in from zero
   - the winning option(s) are highlighted
   - with Read the Room on, a **personal** line ("You read the room ✓" or "The room surprised you ✗", nothing if they skipped) and a **room** line ("41% of the room called it")

### Revisiting
The link shows the current state plus the voter's own vote, remembered by the voter cookie.

### What the server sends while a poll is open
- **Live poll:** counts and total, to everyone.
- **Reveal poll:** **total only**. Per-option counts and prediction counts are never sent to anyone, owner included, until the poll closes. The server enforces this for every request and every WebSocket client. It needs no identity, because the rule depends only on the poll's mode and status.

*Claude's call:* because these rules never depend on who is asking, the WebSocket carries no identity. That matters because it connects straight to the Render host, where the Vercel-domain cookies aren't available. Owner-only actions (close, delete, the dashboard) all go through `/api` REST calls, where the session cookie works. The presenter page is owner-only in the UI; its data is the same public stream. The owner also doesn't get to peek at a reveal poll: that keeps the server rule simple, and the reveal is a surprise for the presenter too.

### Landing page
One hero section in the dark theme:
- a "● Live" pill, a two-tone headline, and a subline explaining Read the Room
- primary CTA "Create a poll" (to signup/login), secondary "How it works"
- a framed preview card over layered SVG hills (our own art)
- below: a 3-step "Create → Share → Read the room" strip and a footer

No other sections.

### Text sketches
Live poll, after voting:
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
│ 41 votes · results update live           │
└──────────────────────────────────────────┘
```
Reveal poll, open, then closed:
```
┌──────────────────────────────────────────┐   ┌──────────────────────────────────────────┐
│ ● LIVE · 👀 23 watching · ⏱ 00:12        │   │ ✦ REVEAL                                 │
│ Who wins the next World Cup?             │   │ Who wins the next World Cup?             │
│                                          │   │ Brazil     ███████████  52%  ★ winner    │
│              37 votes in                 │   │ France     ██████       31%              │
│        results reveal at the end         │   │ Argentina  ███          17%              │
│                                          │   │                                          │
│ You: France · 🔮 Predicted: Brazil        │   │ 🔮 You read the room ✓                   │
│                                          │   │ Only 41% of the room called it           │
└──────────────────────────────────────────┘   └──────────────────────────────────────────┘
```

## 7. Data model

**MongoDB**

- `users` (exists): `{_id, name, email (unique), passwordHash, createdAt}`
- `polls`:
  ```
  {
    _id, ownerId, question,
    options: [{id, text}],     // id = short stable string, e.g. "a".."f"
    mode: "live" | "reveal",
    readTheRoom: bool,         // only ever true when mode = "reveal"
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
| GET | `/polls/:id` | public | poll + total + counts (live mode, or any closed poll) + `myVote` (from the voter cookie) + reveal data (including predictions) only if closed |
| POST | `/polls/:id/vote` | public | `{optionId, predictedOptionId?}`; rate limits: 10/min per `voter_id` and 600/min per IP |
| POST | `/polls/:id/close` | owner | idempotent |
| DELETE | `/polls/:id` | owner | removes the poll, its votes and Redis keys |
| GET (WS) | `/ws/polls/:id` | public | live channel; Origin checked against `FRONTEND_ORIGIN` |

### Validation (server-side, strict JSON as in Phase 2)
- **Question:** trimmed, whitespace collapsed, 5–200 characters.
- **Options:** 2–6 items, each trimmed, 1–80 characters, unique when compared case-insensitively.
- **Countdown:** null or one of the allowed minute values.
- **Mode:** `live` or `reveal`. `readTheRoom: true` is only accepted with `reveal`.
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
   - `PUBLISH poll:{id}` an event carrying the new counts and total (never predictions).
  - Before forwarding to clients, the hub strips per-option counts if the poll is in reveal mode, so only the total goes out. Each instance caches each room's mode and status; it learns them when the first client joins the room and when a `closed` event arrives.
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
- **Secrecy:** prediction counts, and per-option counts of reveal polls, are only ever returned or sent when `status=closed`.

### Realtime
- **Hub** (one per backend instance): rooms keyed by pollId. Each client has a read pump and a write pump, with ping/pong every ~25s and a buffered send channel. Slow clients are dropped rather than blocking everyone.
- **Fan-out:** one `PSUBSCRIBE poll:*` loop per instance forwards each Redis message to that room's local clients. A vote received by instance A therefore reaches viewers connected to instance B.
- **Messages (server → client, JSON):**
  - `snapshot {poll status, mode, counts?, total, viewers, closesAt, reveal?}` on connect (`counts` omitted for open reveal polls; `reveal` only when closed)
  - `votes {counts?, total}` (`counts` omitted for open reveal polls)
  - `presence {viewers}`
  - `closed {counts, total, reveal}`
- **Presence:** on connect and on each client heartbeat (every 20s), `ZADD viewers connId now`. The count is `ZCOUNT` over the last 45s, with stale entries pruned. A presence event is published when the count changes; it's checked at most every few seconds per poll.

### Shared networks
*Claude's call:* a real audience often sits behind one office or campus Wi-Fi, so many people share one public IP. Duplicate votes are already blocked by the voter set, so rate limits only need to stop scripted floods:
- The vote limit is keyed mainly by `voter_id` (10/min), with only a loose per-IP ceiling (600/min).
- Viewing (GET and WebSocket connect) is limited per IP at 120 connects per minute, which is generous for a full room.
- The load test simulates 300 voters from one IP and must see **zero** 429s.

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
  - reveal poll: no counts and no predictions while open (REST and WebSocket), both present after close
  - live poll: counts present while open, predictions never accepted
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

*Claude's call*, matching how `RequireAuth` went:
- **What Claude provides:** for each builder-written piece, the function signature and a safe stub that fails closed or returns a clear "not written yet". Plus plain-language steps in LEARNING.md and **acceptance tests that Claude writes first**. No reference code.
- **What the builder does:** writes the code until the tests pass. Claude then reviews it.
- **The plan has a checkpoint at each piece.** Work that doesn't depend on that piece carries on around the stub. Work that does depend on it waits for the builder.
- **Order:** validation comes early. The reveal function is isolated, so it can be written any time before reveal mode. The fan-out loop and `useLivePoll` are the checkpoints the realtime and frontend work wait on.

*Claude's call, multi-instance:* Render's free tier runs one instance, but the design stays multi-instance-safe (the pub/sub fan-out and the `closing` lock). That is the honest answer to "what happens if you scale?". It's verified once locally by running two backend instances on different ports: a vote sent to one reaches viewers on the other, and a countdown poll closes exactly once.

## 13. Schedule

**The deadline:** submission by **Dec 6, 6:00 pm**. The owner has about 4–5 hours a day on Dec 2–5 and up to 10 hours on Dec 6. **The goal:** feature-complete by the end of Dec 5, leaving Dec 6 for device testing, the video and submitting.

The core live flow is deployed **early** (by the end of Dec 4), so the riskiest parts (real-time + deploy) are proven with two days to spare.

| Day | Work |
|---|---|
| Dec 2 | Commit Phase 2 · polls CRUD + validation (builder writes the rules) · voting with the Redis Lua script + MongoDB persistence |
| Dec 3 | Realtime: WebSocket hub + Redis pub/sub fan-out (builder writes the loop) + presence · frontend foundation: router, api, auth pages, dashboard, create poll |
| Dec 4 | Poll page + `useLivePoll` (builder writes it) · presenter view + QR · **deploy to Render + Vercel, live link working** |
| Dec 5 | Reveal mode + Read the Room + reveal computation (builder writes it) · countdown auto-close · "New leader!" flash · landing hero · tests + load script · README |
| Dec 6 | Buffer · multi-device testing on the live link · record the video · submit by 6 pm |

**What gets cut first if behind** (from the first to go):
1. landing hero polish (keep a plain hero)
2. "New leader!" flash
3. "N watching" presence
4. Read the Room (keep reveal mode)
5. countdown (manual close only)

The live poll flow, auth, validation, deploy, README and video are never cut.

## 14. Left to the builder (planner's calls)

- Exact component breakdown, file names inside `frontend/src`, and copywriting.
- WebSocket message field names beyond those listed, and the exact TTLs and intervals within the stated ranges.
- Test file layout and helper names.
- Visual details within the theme (spacing, sizes, the SVG hill shapes).
- The name: `APP_NAME` stays `PollingTool` until the owner decides.
