# PollingTool

A live polling tool. A signed-in host creates a poll and shares the link or QR code. The audience votes from their phones without an account, and every open screen updates in real time with no refresh.

**Live:** https://pollerapp.vercel.app

## Features

- **Two poll modes.**
  - **Live:** everyone sees the counts move as votes arrive.
  - **Reveal:** the server hides per-option counts until the poll closes. While it is open, only the vote total is shown.
- **Read the Room.** In a reveal poll, each voter also guesses which option the room will pick. When the poll closes, each voter learns whether they read the room, and everyone sees what share of the room called it.
- **Presenter view** (`/p/:id/present`). A large-screen layout with a QR code, so a room can join from a projector.
- **Countdown auto-close.** A poll can close itself after 1, 2, 5, 10 or 30 minutes. Without a countdown, the host closes it.
- **Live presence.** The poll page shows one star per person who has it open, and a star glows when a vote lands.
- **No account to vote.** A voter gets an anonymous `voter_id` cookie. One vote per poll per browser.
- **Host tools.** A dashboard of your polls, plus close, delete, copy link and QR share.

## Architecture

```
 Browser (React, Vite, Tailwind)
   │  REST /api/*  (same origin, via the Vercel rewrite, so cookies stay first-party)
   │  WebSocket /ws/polls/:id  (direct to the API; carries no identity)
   ▼
 Go API (Gin)  ── Render
   │                     │
   ▼                     ▼
 Redis (Upstash)       MongoDB (Atlas)
 live counts, voter    users, polls, votes:
 sets, pub/sub,        the permanent record
 presence, rate limits
```

**The path of one vote:**

1. `POST /api/polls/:id/vote` checks that the poll is open and that the option (and guess, if any) is valid.
2. A Redis Lua script adds the voter to the poll's voter set and increments the option count in one atomic step. If the voter is already in the set, the server answers `409`.
3. The vote is written to MongoDB. If that write fails, the Redis increment is undone so the two stores never drift. A unique index on `(pollId, voterId)` is a second duplicate guard.
4. The new counts are published on Redis pub/sub. Every API instance pushes them to its WebSocket clients for that poll. Reveal polls publish only the total.
5. At close (by the host or by the countdown timer), the server computes the winners and the room's accuracy, then broadcasts the final result.

## Tech stack

| Layer | Tech | Role |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 | Pages, live results, presenter view |
| Backend | Go, Gin, gorilla/websocket | REST API, WebSockets, validation, auth (JWT in an httpOnly cookie) |
| Database | MongoDB Atlas | Users, polls and votes: the durable source of truth |
| Realtime | Upstash Redis | Live counts, duplicate checks, pub/sub fan-out, presence, rate limits, close lock |
| Hosting | Vercel (frontend), Render (API) | Free tiers, plus a keep-alive ping for Render's cold starts |

## Running locally

Prerequisites: Go 1.27.4+, Node.js 20.19+ or 22.12+, a free MongoDB Atlas cluster and a free Upstash Redis database.

```bash
# 1. Backend: copy the env template, then fill in your Atlas and Upstash URLs and a JWT_SECRET of 32+ characters
cp .env.example backend/.env
cd backend && go run ./cmd/server          # http://localhost:8080/api/health

# 2. Frontend (new terminal). Vite proxies /api to :8080.
cd frontend && npm install && npm run dev  # http://localhost:5173
```

## Tests

| Command | What it checks |
|---|---|
| `cd backend && go test ./...` | Unit tests: validation, reveal maths, JWT, realtime hub, scheduler |
| `cd backend && INTEGRATION=1 go test ./...` | Also runs the tests that need the real MongoDB and Redis from `backend/.env`: repositories, services, handlers, live store, rate limits |
| `cd frontend && npm test` | Live-state reducer and leader detection (Vitest) |
| `powershell -File backend/scripts/smoke.ps1` | 28 end-to-end checks against a running server (signup, vote, reveal, 429, delete) |
| `cd backend && go run ./cmd/loadtest -poll <id> -voters 300 -concurrency 50 -watch` | 300 separate voters from one machine. Expects 300 × `201`, `total: 300`, and the same total over the WebSocket |

## Key decisions and trade-offs

- **Redis first, MongoDB second.** Redis answers "is this voter new?" and "what are the counts?" in one atomic step, so live updates stay fast. MongoDB keeps the permanent record. If Redis loses a poll's keys, they are rebuilt from MongoDB.
- **Lua for atomicity.** The duplicate check and the increment run in one Lua script, so two taps at the same moment can't both count.
- **First-party cookies through a rewrite.** Vercel proxies `/api/*` to Render, so the browser sees one site, and the auth and voter cookies are first-party (`SameSite=Lax`, `Secure`, `httpOnly`).
- **WebSocket without identity.** The socket goes straight to Render, because Vercel rewrites don't carry WebSockets. It only receives public poll updates, so it needs no cookie. The server checks the `Origin` header instead.
- **Reveal is enforced by the server.** Hidden counts and guesses never appear in any response or broadcast before close, so they can't be read from the browser's network tab.
- **Per-voter and per-account rate limits.** Votes are limited to 10 per minute per voter cookie, with a loose 600 per minute per IP. Logins are limited to 10 per minute per IP and 10 per minute per account, so password guessing stays slow even with forged IPs. A whole classroom behind one Wi-Fi network can vote without being blocked.
- **Unguessable poll links.** A poll ID is 12 random bytes, not MongoDB's default ID, which counts up and would let anyone holding one link find the polls created next to it.
- **Caps on creating polls.** Each account can have at most 50 open polls. Creating is limited to 20 per minute per IP and 20 per minute per account.
- **Browser security headers.** `vercel.json` sends a Content-Security-Policy that only allows the site's own scripts, styles and fonts plus the API's WebSocket. It also sends `X-Frame-Options: DENY` against clickjacking, `nosniff`, a referrer policy and a permissions policy.
- **Timers, not polling.** Each countdown is a server timer. A Redis lock (`SET NX`) makes sure only one server instance closes a poll.

**Known limits.** One vote per browser, not per person: a private window or a cleared cookie gets a new vote. IP limits use the real visitor IP: Vercel attaches a secret header to every `/api` request it forwards, and only for those requests does the server read `X-Forwarded-For`, taking the entry Vercel added just before its own hop. Normal visitors are counted under their own IP (checked live). Someone who forges `X-Forwarded-For` on purpose can still sometimes get a bucket of their own, because Vercel does not always replace that header, so logins are also limited to 10 per minute per account. (`X-Real-IP` is not used: by the time it reaches Render it holds Vercel's address.) Anything sent straight to Render is counted by Cloudflare's `CF-Connecting-IP`, which callers can't fake. A whole classroom behind one Wi-Fi still shares an IP, so the per-voter limit is the main defense against repeat votes.

## Project structure

```
backend/
  cmd/server        API entry point
  cmd/loadtest      load test tool
  internal/         config, handlers, services, repositories, realtime hub, live store, scheduler
frontend/
  src/pages         landing, auth, dashboard, new poll, poll, presenter, 404
  src/components    poll scene, vote form, results, share panel, UI kit
  src/live          WebSocket hook and live-state reducer
render.yaml         Render blueprint for the API
frontend/vercel.json  /api rewrite and SPA fallback
```
