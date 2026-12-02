# PollingTool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. UI tasks (8–11, 13–15) also use the `impeccable` skill for visual design and polish.

**Goal:** Finish the live polling tool on top of the existing auth backend: polls, Redis-backed voting, WebSocket live results, live and reveal modes with Read the Room, a presenter view, deployment, tests and docs. Submission is due Dec 6, 6 pm.

**Architecture:**
- **Data:** MongoDB is the source of truth (users, polls, votes). Redis holds the live layer: counts, the voter set, predictions, presence, locks and pub/sub.
- **Backend:** a Gin backend in layers (handler → service → repository/livestore). Votes go through one atomic Lua script, then are written to MongoDB.
- **Fan-out:** every backend instance runs a hub and one `PSUBSCRIBE poll:*` loop that sends messages to its local WebSocket clients.
- **Frontend:** a React SPA on Vercel. `/api` is proxied (rewrite) to Render, and the WebSocket connects directly to Render.

**Tech Stack:** Go 1.27.4, Gin v1.12.0, mongo-driver v2.10.1, go-redis v9.24.1, golang-jwt v5.4.0, gorilla/websocket, google/uuid · React 19, TypeScript ~7.0, Vite 8, Tailwind v4.3, React Router, qrcode.react, Vitest (dev only).

**Spec:** `docs/superpowers/specs/2026-12-02-pollingtool-design.md`. Read it alongside this plan.

## Global Constraints

- **Pacing:** the "Day" headings only group tasks. Build continuously, task after task, with no waiting for calendar days. The owner learns alongside the build. Pause only at ✍️ CHECKPOINTs, owner commits and owner account steps. The hard deadline is still Dec 6, 6 pm.
- **Code comments:** near zero, in Go, TS, CSS and Lua alike. Every explanation goes into `docs/LEARNING.md` instead.
- **Commits:** the **owner** makes every commit and push. A "Commit" step means: show the owner the suggested `git add` and `git commit` lines and wait.
- **Owner-written pieces:** Claude writes the signature, a safe stub, the steps in LEARNING.md and the acceptance tests. The owner writes the body. Claude never writes those bodies.
  - poll validation `Check()` (Task 1)
  - `ComputeReveal` + `CalledIt` (Task 13)
  - `RunSubscriber` (Task 7)
  - `useLivePoll` (Task 10)
- **Secrets:** never print or commit `backend/.env`.
- **Integration tests:** run only when `INTEGRATION=1`. They load `backend/.env` and use MongoDB database `pollingtool_test` (dropped at the end of each test), with random poll IDs in Redis, cleaned up afterwards.
- **Shell:** Windows PowerShell. In a fresh shell, refresh PATH before using Go:
  ```powershell
  $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
  ```
- **Running the server:** build to `backend\bin\server.exe` (gitignored) and run that.
- **Redis budget:** no per-second polling loops (Upstash free tier).
- **No new dependencies** beyond those in Tech Stack.
- **JSON:** camelCase fields. Errors are always `{"error": "<message>"}`, plus `"fields": {"<field>": "<message>"}` for validation failures.
- **Limits:**
  - question 5–200 characters (runes)
  - 2–6 options, each 1–80 characters, unique case-insensitively
  - countdown `durationMinutes` ∈ {1, 2, 5, 10, 30} or null
- **Rate limits:**

  | Route | Limit |
  |---|---|
  | create | 20/min per IP |
  | view (GET poll and WS connect) | 120/min per IP |
  | vote | 10/min per `voter_id` and 600/min per IP |
  | signup | 5/min (exists) |
  | login | 10/min (exists) |

- **Timings:**
  - WS ping every 25s, pong wait 60s
  - client heartbeat every 20s
  - presence window 45s
  - close lock `SET NX EX 30`
  - Redis keys expire 7 days after close
  - frontend reconnect backoff 1s → 2s → 4s → 8s → 15s cap
- **Copy (exact strings):**
  - "Read the Room"
  - "What will the room pick?"
  - "You read the room ✓"
  - "The room surprised you ✗"
  - "{N}% of the room called it"
  - "{N} votes in"
  - "👀 {N} watching"
  - "New leader!"
  - "results reveal at the end"
- **Option IDs:** `"a"`…`"f"` in creation order.
- **Theme tokens** in `frontend/src/index.css`: `base #0a0a0a`, `surface #141414`, `line white/8%`, `ink #f5f5f5`, `muted #8a8a8a`, `radius-card 1.125rem`.

## Review Focus

1. **Bursts of votes arriving out of order.** Two votes published almost simultaneously can arrive in either order. Bars must never move backwards: the client ignores a `votes` message whose `total` is lower than the current one. Pinned by the reducer test in Task 10.
2. **The connection drops, or Render cold-starts.** The page shows "Reconnecting…", reconnects with backoff, and resyncs from the `snapshot` without losing the voter's own vote. Pinned by the reducer test in Task 10 plus the manual check in Task 12.
3. **The poll closes while someone is voting.** The vote returns 403 `"poll is closed"`. The UI shows the closed results, not a generic error. Pinned by the smoke check in Task 5 plus the VoteForm step in Task 10.
4. **A presenter tab left open for hours.** Stale viewers (crashed tabs) drop out of "watching" within 45s. Pinned by the stale-entry test in Task 3.
5. **The poll is deleted while viewers have it open.** Viewers see "This poll was deleted", not a spinner. Pinned by the `deleted` publish in Task 4, the smoke check in Task 4 and the reducer test in Task 10.

---

## Day 1: Dec 2, backend core

### Task 0: Owner commits Phase 2

- [ ] **Step 1:** The owner runs the following and confirms `backend/.env` is not listed:
  ```powershell
  git add -A
  git status
  git commit -m "Phase 2: auth (signup, login, JWT cookie, rate limits, RequireAuth)"
  git push
  ```

### Task 1: Poll and vote request validation (owner writes `Check`)

**Files:**
- Modify: `backend/internal/validation/validation.go` (add `Checker`, `FieldsError`; `Bind` calls `Check`)
- Modify: `backend/internal/handlers/respond.go` (`respondBindError` handles `*FieldsError`)
- Create: `backend/internal/validation/poll.go`
- Test: `backend/internal/validation/poll_test.go`

**Interfaces:**
- Consumes: `validation.Bind(c, req Request) error`, `Request{ Normalize() }` (existing).
- Produces:
  - `type Checker interface { Check() map[string]string }`
  - `type FieldsError struct{ Fields map[string]string }` with `Error() string` returning `"validation failed"`
  - `type CreatePollRequest struct { Question string \`json:"question" binding:"required"\`; Options []string \`json:"options" binding:"required"\`; Mode string \`json:"mode"\`; ReadTheRoom bool \`json:"readTheRoom"\`; DurationMinutes *int \`json:"durationMinutes"\` }` with `Normalize()` and `Check() map[string]string`
  - `type VoteRequest struct { OptionID string \`json:"optionId" binding:"required,max=8"\`; PredictedOptionID string \`json:"predictedOptionId" binding:"max=8"\` }` with `Normalize()`
  - `const MinQuestion=5, MaxQuestion=200, MinOptions=2, MaxOptions=6, MaxOptionLen=80`
  - `var AllowedDurations = []int{1, 2, 5, 10, 30}`

- [ ] **Step 1: Write the failing tests** (Claude writes them)

```go
func validReq() CreatePollRequest {
	return CreatePollRequest{Question: "Best language?", Options: []string{"Go", "TypeScript"}, Mode: "live"}
}

func TestNormalize(t *testing.T) {
	r := CreatePollRequest{Question: "  Best   language? ", Options: []string{" Go ", "Type  Script"}, Mode: "REVEAL"}
	r.Normalize()
	// assert r.Question == "Best language?", r.Options == ["Go","Type Script"], r.Mode == "reveal"
	r2 := CreatePollRequest{}
	r2.Normalize()
	// assert r2.Mode == "live"
}

func TestCheck(t *testing.T) {
	cases := []struct {
		name    string
		mutate  func(*CreatePollRequest)
		wantKey string
	}{
		{"valid", func(r *CreatePollRequest) {}, ""},
		{"emoji question counts runes", func(r *CreatePollRequest) { r.Question = "🍕🍕🍕🍕🍕" }, ""},
		{"question too short", func(r *CreatePollRequest) { r.Question = "Hi" }, "question"},
		{"question too long", func(r *CreatePollRequest) { r.Question = strings.Repeat("a", 201) }, "question"},
		{"one option", func(r *CreatePollRequest) { r.Options = []string{"Go"} }, "options"},
		{"seven options", func(r *CreatePollRequest) { r.Options = []string{"a", "b", "c", "d", "e", "f", "g"} }, "options"},
		{"empty option", func(r *CreatePollRequest) { r.Options = []string{"Go", ""} }, "options"},
		{"option too long", func(r *CreatePollRequest) { r.Options = []string{"Go", strings.Repeat("x", 81)} }, "options"},
		{"duplicate ignoring case", func(r *CreatePollRequest) { r.Options = []string{"Go", "go"} }, "options"},
		{"bad mode", func(r *CreatePollRequest) { r.Mode = "quiz" }, "mode"},
		{"read the room on live", func(r *CreatePollRequest) { r.ReadTheRoom = true }, "readTheRoom"},
		{"read the room on reveal ok", func(r *CreatePollRequest) { r.Mode = "reveal"; r.ReadTheRoom = true }, ""},
		{"duration not allowed", func(r *CreatePollRequest) { d := 3; r.DurationMinutes = &d }, "durationMinutes"},
		{"duration allowed", func(r *CreatePollRequest) { d := 5; r.DurationMinutes = &d }, ""},
	}
	// for each: r := validReq(); c.mutate(&r); got := r.Check()
	// wantKey == "" → len(got) == 0; else got[wantKey] != "" and len(got) == 1
}
```

- [ ] **Step 2: Add the stub and the `Bind` plumbing** (Claude)

  The stub is `Check()` returning `map[string]string{"question": "validation rules not written yet"}`. That way it fails closed.

  `Bind` changes: after `ValidateStruct` succeeds, if `req` implements `Checker` and `Check()` returns a non-empty map, return `&FieldsError{Fields: m}`.

  `respondBindError` changes: if `errors.As(err, &fe)` → 400 `{"error":"validation failed","fields":fe.Fields}`.

  `VoteRequest.Normalize` trims both fields.

- [ ] **Step 3: Run the tests and verify they fail**

  Run: `go test ./internal/validation/ -run 'TestCheck|TestNormalize' -v` (from `backend`)

  Expected: `TestCheck/valid` FAILS (the stub returns a question error). `TestNormalize` FAILS until `Normalize` exists.

- [ ] **Step 4: Claude implements `Normalize`**

  - Collapse whitespace with `strings.Join(strings.Fields(s), " ")` on the question and on each option.
  - `Mode` is lowercased and trimmed, with `""` becoming `"live"`.

- [ ] **Step 5: CHECKPOINT, the owner writes `Check()`**

  Write the "✍️ Your task: poll validation" section in LEARNING.md:
  - count characters with `utf8.RuneCountInString`
  - detect duplicates with a `map[string]bool` of `strings.ToLower`
  - use `slices.Contains(AllowedDurations, *d)`
  - one message per field; option problems go under the `"options"` key (e.g. `"option 2 must be 1–80 characters"`)

  The owner writes it. Claude reviews it.

- [ ] **Step 6: Run the tests and verify they pass**

  Run: `go test ./internal/validation/ -v`

  Expected: all PASS.

- [ ] **Step 7: Commit** (owner): `git add backend/internal/validation backend/internal/handlers/respond.go; git commit -m "Poll and vote request validation"`

### Task 2: Poll and vote models + MongoDB repositories

**Files:**
- Create: `backend/internal/models/poll.go`
- Create: `backend/internal/repository/polls.go`
- Create: `backend/internal/repository/votes.go`
- Create: `backend/internal/testutil/testutil.go`
- Test: `backend/internal/repository/polls_test.go`
- Test: `backend/internal/repository/votes_test.go`

**Interfaces:**
- Consumes: `repository.ErrNotFound` (existing).
- Produces:
  - `models.PollMode` (`ModeLive="live"`, `ModeReveal="reveal"`), `models.PollStatus` (`StatusOpen="open"`, `StatusClosed="closed"`)
  - `models.Option{ID, Text}` with json `id`, `text`
  - `models.Poll{ID, OwnerID bson.ObjectID; Question string; Options []Option; Mode PollMode; ReadTheRoom bool; Status PollStatus; ClosesAt, ClosedAt *time.Time; CreatedAt time.Time}` with json keys `id, ownerId, question, options, mode, readTheRoom, status, closesAt, closedAt, createdAt`
  - methods `(*Poll) HasOption(id string) bool`, `(*Poll) IsOpenAt(t time.Time) bool` (status open and no deadline or `t` before it), `(*Poll) CountsVisible() bool` (live, or closed)
  - `models.Vote{ID, PollID bson.ObjectID; VoterID, OptionID string; PredictedOptionID string (bson/json omitempty); CreatedAt time.Time}`
  - `repository.ErrAlreadyVoted`
  - `NewPollRepository(db *mongo.Database) *PollRepository` with:
    - `EnsureIndexes(ctx) error` (`{ownerId:1, createdAt:-1}`)
    - `Create(ctx, *models.Poll) error`
    - `FindByID(ctx, id) (*models.Poll, error)`
    - `ListByOwner(ctx, ownerID) ([]models.Poll, error)` (newest first, limit 100)
    - `MarkClosed(ctx, id, at time.Time) (bool, error)` (true only if this call changed open→closed)
    - `Delete(ctx, id, ownerID) (bool, error)`
    - `ListOpenWithDeadline(ctx) ([]models.Poll, error)`
  - `NewVoteRepository(db) *VoteRepository` with:
    - `EnsureIndexes(ctx) error` (unique `{pollId:1, voterId:1}`)
    - `Insert(ctx, *models.Vote) error` (`ErrAlreadyVoted` on duplicate key)
    - `FindByVoter(ctx, pollID, voterID) (*models.Vote, error)`
    - `Tally(ctx, pollID) (counts, predictions map[string]int64, voterIDs []string, err error)`
    - `TotalsByPoll(ctx, ids []bson.ObjectID) (map[bson.ObjectID]int64, error)`
    - `DeleteByPoll(ctx, pollID) error`
  - `testutil.Mongo(t) *mongo.Database` and `testutil.Redis(t) *redis.Client`. Both call `t.Skip` unless `INTEGRATION=1`, and both load `../../.env`. Mongo uses DB `pollingtool_test` and drops it in `t.Cleanup`.

- [ ] **Step 1: Write the failing tests**
  - `TestPollCreateFind`: round trip, and a random ID → `ErrNotFound`.
  - `TestMarkClosed`: the first call returns `true`, the second `false`; `ClosedAt` is set.
  - `TestListByOwner`: only the owner's polls, newest first.
  - `TestListOpenWithDeadline`: only open polls with `closesAt` set.
  - `TestDelete`: a wrong owner gets `false`.
  - `TestVoteInsertDuplicate`: the second insert for the same voter → `ErrAlreadyVoted`.
  - `TestTally`: votes `a(pred b), a(pred b), b(no pred)` → counts `{a:2, b:1}`, predictions `{b:2}`, 3 voter IDs.
  - `TestTotalsByPoll`.
  - `TestPollMethods` (a unit test, no DB): `IsOpenAt` before and after the deadline; `CountsVisible` for live open, reveal open (false) and reveal closed.
- [ ] **Step 2: Run and verify they fail**: `$env:INTEGRATION='1'; go test ./internal/repository/ ./internal/models/ -v` → compile errors / FAIL.
- [ ] **Step 3: Implement the models, `testutil` and both repositories** with the existing `UserRepository` style. `Tally` uses one aggregation: `$match pollId` → `$group by optionId` for counts, and a second `$group` by `predictedOptionId` (excluding empty) for predictions. Voter IDs come from a `Find` with a projection. Wire `EnsureIndexes` for both into `server.New`.
- [ ] **Step 4: Run and verify they pass**: same command → all PASS. Also `go test ./...` without `INTEGRATION` → integration tests SKIP, everything else passes.
- [ ] **Step 5: Commit** (owner): `git commit -m "Poll and vote models and repositories"`

### Task 3: Redis live store (counts, Lua vote script, presence, lock, pub/sub)

**Files:**
- Create: `backend/internal/livestore/store.go`
- Create: `backend/internal/livestore/scripts.go`
- Test: `backend/internal/livestore/store_test.go`

**Interfaces:**
- Consumes: `testutil.Redis(t)`.
- Produces:
  - `type Tally struct { Counts map[string]int64 \`json:"counts"\`; Predictions map[string]int64 \`json:"-"\`; Total int64 \`json:"total"\` }`
  - `New(rdb *redis.Client) *Store`, plus `const ChannelPrefix = "poll:"`, `Channel(pollID string) string`, `PollIDFromChannel(ch string) (string, bool)`
  - `(*Store)` methods:
    - `Init(ctx, pollID string, optionIDs []string, withPredictions bool) error` (every field set to 0)
    - `RecordVote(ctx, pollID, voterID, optionID, predictedOptionID string) (added bool, t Tally, err error)`
    - `UndoVote(ctx, pollID, voterID, optionID, predictedOptionID string) error`
    - `GetTally(ctx, pollID string) (Tally, bool, error)` (false when the counts key is missing)
    - `Rebuild(ctx, pollID string, optionIDs []string, counts, predictions map[string]int64, voterIDs []string) error`
    - `Publish(ctx, pollID string, msg any) error` (JSON to `Channel(pollID)`)
    - `ExpireAll(ctx, pollID string, ttl time.Duration) error`
    - `DeleteAll(ctx, pollID string) error`
    - `AcquireCloseLock(ctx, pollID string) (bool, error)`
    - `Heartbeat(ctx, pollID, connID string) (int64, error)`
    - `Leave(ctx, pollID, connID string) (int64, error)`
  - Keys: `poll:{id}:counts`, `:predictions`, `:voters`, `:viewers`, `:closing`

- [ ] **Step 1: Write the failing tests** (integration)
  - `TestInitAndTally`: after `Init` with `[a b c]`, `GetTally` → exists, counts all 0, total 0. A missing poll → exists false.
  - `TestRecordVoteDedupe`: the first call → `added=true, Total=1, Counts[a]=1`. The same voter again → `added=false`, counts unchanged.
  - `TestPredictionHiddenFromJSON`: a vote with prediction `a` → `Predictions[a]=1`, and `json.Marshal(tally)` contains no `"predictions"`.
  - `TestUndoVote`: state restored, and the voter can vote again.
  - `TestConcurrentVotes`: 100 goroutines with distinct voters → `Total == 100` and the counts sum to 100.
  - `TestRebuild`: `GetTally` matches the rebuilt data, and a rebuilt voter → `added=false`.
  - `TestCloseLock`: `true` then `false`.
  - `TestPresence`: two conns → 2, `Leave` one → 1. A stale entry (`ZADD` with score now-60) is excluded after the next `Heartbeat`.
  - `TestChannelNames` (unit): `PollIDFromChannel("poll:abc") == ("abc", true)`, `PollIDFromChannel("other") == ("", false)`.
- [ ] **Step 2: Run and verify they fail**: `$env:INTEGRATION='1'; go test ./internal/livestore/ -v` → FAIL (undefined).
- [ ] **Step 3: Implement.**

  The vote script (keys = voters, counts, predictions; args = voterID, optionID, predictedOptionID):

  ```lua
  if redis.call('SADD', KEYS[1], ARGV[1]) == 0 then return {0} end
  redis.call('HINCRBY', KEYS[2], ARGV[2], 1)
  if ARGV[3] ~= '' then redis.call('HINCRBY', KEYS[3], ARGV[3], 1) end
  return {1, redis.call('SCARD', KEYS[1]), redis.call('HGETALL', KEYS[2])}
  ```

  - The undo script mirrors it: `SREM`, and only if that removed the voter, `HINCRBY -1`.
  - Load both with `redis.NewScript`.
  - `Heartbeat` runs `ZADD now`, then `ZREMRANGEBYSCORE -inf (now-45)`, then `ZCARD`, in one `TxPipelined`.
  - The lock is `SetNX` with 30s.
- [ ] **Step 4: Run and verify they pass**: same command → PASS.
- [ ] **Step 5:** Add a LEARNING.md section (Redis data types used, why Lua makes the vote atomic, `SCARD` as a monotonic total, the presence ZSET) with 5 explain-back questions.
- [ ] **Step 6: Commit** (owner): `git commit -m "Redis live store with atomic Lua vote script"`

### Task 4: Poll service and handlers (create, view, mine, close, delete) + voter cookie

**Files:**
- Create: `backend/internal/service/polls.go`
- Create: `backend/internal/service/reveal.go` (stub only, see Task 13)
- Create: `backend/internal/handlers/polls.go`
- Create: `backend/internal/middleware/voter.go`
- Modify: `backend/internal/middleware/ratelimit.go` (add `RateLimitBy`; `RateLimit` delegates to it)
- Modify: `backend/internal/server/router.go` (polls routes)
- Create: `backend/scripts/smoke.ps1`
- Test: `backend/internal/service/polls_test.go`

**Interfaces:**
- Consumes: Task 1 `CreatePollRequest`; Task 2 repositories and models; Task 3 `livestore.Store`; `middleware.RequireAuth`, `middleware.UserID`.
- Produces:
  - **Reveal (stub until Task 13):** `type Reveal struct { Winners []string \`json:"winners"\`; Predictions map[string]int64 \`json:"predictions,omitempty"\`; TotalPredictions int64 \`json:"totalPredictions"\`; CorrectPredictions int64 \`json:"correctPredictions"\`; RoomAccuracy *float64 \`json:"roomAccuracy"\` }`, `ComputeReveal(counts, predictions map[string]int64) Reveal`, `(Reveal) CalledIt(predictedOptionID string) bool`. The stub returns `Reveal{Winners: []string{}}` and `false`.
  - **Views:**
    - `type MyVote struct { OptionID string \`json:"optionId"\`; PredictedOptionID string \`json:"predictedOptionId,omitempty"\`; CalledIt *bool \`json:"calledIt,omitempty"\` }`
    - `type PollView struct { Poll *models.Poll \`json:"poll"\`; Counts map[string]int64 \`json:"counts,omitempty"\`; Total int64 \`json:"total"\`; Reveal *Reveal \`json:"reveal,omitempty"\`; MyVote *MyVote \`json:"myVote,omitempty"\` }`
    - `type PollSummary struct { *models.Poll; Total int64 \`json:"total"\` }`
  - **Errors:** `ErrPollNotFound`, `ErrPollClosed`, `ErrAlreadyVoted`, `ErrInvalidOption`, `ErrInvalidPrediction`, `ErrPredictionNotAllowed`
  - **Scheduler hook:** `type Scheduler interface { Schedule(pollID string, at time.Time); Cancel(pollID string) }`
  - **PollService:**
    - `NewPollService(polls *repository.PollRepository, votes *repository.VoteRepository, live *livestore.Store) *PollService`
    - `SetScheduler(Scheduler)` (nil-safe no-op)
    - `Create(ctx, ownerID bson.ObjectID, req validation.CreatePollRequest) (*models.Poll, error)`
    - `View(ctx, pollID bson.ObjectID, voterID string) (*PollView, error)`
    - `ListMine(ctx, ownerID) ([]PollSummary, error)`
    - `Close(ctx, pollID, ownerID bson.ObjectID) (*PollView, error)`
    - `CloseByDeadline(ctx, pollID bson.ObjectID) error`
    - `Delete(ctx, pollID, ownerID) error`
    - unexported `ensureTally(ctx, *models.Poll) (livestore.Tally, error)`, used by Task 5
  - **Middleware:**
    - `const VoterCookie = "voter_id"`
    - `Voter(secure bool) gin.HandlerFunc` (issues a UUIDv4 cookie, 1 year, httpOnly, SameSite=Lax, Secure when `secure`; replaces a non-UUID value)
    - `VoterIDFrom(c) string`
    - `RateLimitBy(rdb, name string, limit int64, window time.Duration, key func(*gin.Context) string) gin.HandlerFunc`
  - **Handlers:** `type PollHandler struct { Polls *service.PollService; Votes *service.VoteService }` with `Create, Mine, Get, Close, Delete` (and `Vote` in Task 5)
  - **Routes:**
    ```
    POST /api/polls            requireAuth, RateLimit("create",20/min)
    GET  /api/polls/mine       requireAuth
    GET  /api/polls/:id        RateLimit("view",120/min), Voter
    POST /api/polls/:id/close  requireAuth
    DELETE /api/polls/:id      requireAuth
    ```
  - **Published messages:**
    - `{"type":"closed","poll":…,"counts":…,"total":N,"reveal":…}`
    - `{"type":"deleted"}`

- [ ] **Step 1: Write the failing tests**

  Service integration tests:
  - `TestCreateInitsRedis`: a created poll has options `a`,`b`,`c`, status open; `GetTally` exists with zeros; `closesAt` is set when `DurationMinutes=5`.
  - `TestViewRules`: a live poll includes counts; an open reveal poll has nil `Counts` and nil `Reveal`; a closed reveal poll has counts plus `Reveal.Predictions`.
  - `TestViewRebuildsMissingTally`: insert 3 votes directly via `VoteRepository`, `DeleteAll` the Redis keys, then `View` → `Total == 3`.
  - `TestCloseOwnerOnly`: a wrong owner → `ErrPollNotFound`; the owner → closed. Closing twice → still closed, no error.

  `scripts/smoke.ps1`:
  - takes `-Base` (default `http://localhost:8080`)
  - one cookie jar per actor via `curl.exe`
  - prints `PASS`/`FAIL` per check and exits 1 on any FAIL
  - checks:
    - no login create → 401
    - 1 option → 400 with `fields.options`
    - valid live poll → 201 with options `a,b,c`
    - GET → 200 with `counts.a == 0`, `total == 0`, and a `voter_id` cookie set
    - GET `/polls/abc` → 404; GET a random ObjectID → 404
    - `/polls/mine` lists it with `total 0`
    - another user's close → 404
    - owner close → 200 `status closed`; close again → 200
    - delete → 204, then GET → 404
- [ ] **Step 2: Run and verify they fail**: `$env:INTEGRATION='1'; go test ./internal/service/ -v` → FAIL; the smoke script against a running server → FAILs/404s.
- [ ] **Step 3: Implement the service, middleware, handlers and routes.**
  - **Create:**
    - assign option IDs `a`…
    - `closesAt = now + DurationMinutes`
    - `Mode` from the request, `ReadTheRoom` only when reveal
    - after the insert, `live.Init`, then `sched.Schedule` when a deadline is set
  - **`finishClose(ctx, poll)`:**
    - `MarkClosed`
    - `ensureTally`
    - `ComputeReveal`
    - `Publish` closed
    - `ExpireAll(7*24h)`
    - `sched.Cancel`
  - **`Close`:** checks the owner, then `finishClose`.
  - **`CloseByDeadline`:** `AcquireCloseLock` first; if false, return nil.
  - **`View`:**
    - counts only when `CountsVisible()`
    - reveal only when closed
    - `MyVote` from `FindByVoter` when `voterID != ""`; `CalledIt` set only when closed and a prediction exists
  - **`Delete`:** the repo deletes the poll and its votes, then `live.DeleteAll`, `Publish {"type":"deleted"}`, `sched.Cancel`.
  - **Handlers:**
    - error mapping: not found → 404 `"poll not found"`, invalid ObjectID → 404
    - responses: Create 201 `{"poll":…}`, Mine 200 `{"polls":[…]}`, Get and Close 200 view, Delete 204
- [ ] **Step 4: Run and verify they pass.** Run the integration tests, then build and start the server and run `powershell -File backend/scripts/smoke.ps1` → all PASS, exit 0.
- [ ] **Step 5:** Add a LEARNING.md section (the service/handler split, server-enforced visibility rules, the voter cookie vs login, count recovery from MongoDB) with explain-back questions.
- [ ] **Step 6: Commit** (owner): `git commit -m "Polls: create, view, list, close, delete"`

### Task 5: Voting (Lua → MongoDB, compensation, publish)

**Files:**
- Create: `backend/internal/service/votes.go`
- Modify: `backend/internal/handlers/polls.go` (`Vote`)
- Modify: `backend/internal/server/router.go`
- Modify: `backend/scripts/smoke.ps1`
- Test: `backend/internal/service/votes_test.go`

**Interfaces:**
- Consumes: the Task 4 `PollService.ensureTally`, views and errors; Task 3 `RecordVote`/`UndoVote`/`Publish`; Task 2 `VoteRepository.Insert`.
- Produces:
  - `NewVoteService(polls *repository.PollRepository, votes *repository.VoteRepository, live *livestore.Store, view *PollService) *VoteService`
  - `Cast(ctx, pollID bson.ObjectID, voterID string, req validation.VoteRequest) (*PollView, error)`
  - route: `POST /api/polls/:id/vote` with `Voter`, `RateLimitBy("vote-voter",10/min,VoterIDFrom)`, `RateLimit("vote-ip",600/min)`
  - published message: `{"type":"votes","total":N,"counts":{…}}`, with `counts` omitted when `!poll.CountsVisible()`

- [ ] **Step 1: Write the failing tests**

  Service integration tests:
  - `TestCastLive`: → `Total 1`, `Counts[a]=1`, `MyVote.OptionID == "a"`; a MongoDB vote exists.
  - `TestCastTwice`: → `ErrAlreadyVoted`.
  - `TestCastInvalidOption`: `"z"` → `ErrInvalidOption`.
  - `TestCastPredictionOnLive`: → `ErrPredictionNotAllowed`.
  - `TestCastInvalidPrediction`: `"z"` on Read the Room → `ErrInvalidPrediction`.
  - `TestCastReveal`: nil `Counts`, `Total 1`, predictions stored.
  - `TestCastClosed` and `TestCastPastDeadline` (`closesAt` in the past, still status open): → `ErrPollClosed`.
  - `TestCastMongoDuplicateCompensates`: insert a MongoDB vote for voter X directly, then `Cast` as X → `ErrAlreadyVoted`, and the Redis total is unchanged.

  Smoke additions:
  - vote → 201 `total 1`; again → 409
  - another voter with `optionId z` → 400 `fields.optionId`
  - live poll + `predictedOptionId` → 400 `fields.predictedOptionId`
  - reveal Read the Room poll: GET has no `counts` key; vote with prediction → 201 with no `counts`; a 2nd voter → `total 2`; `mine` shows total 2; close → 200 with `counts`, `reveal.winners` and `reveal.predictions`
  - vote after close → 403 `"poll is closed"`
  - 11 rapid votes from one voter → the 11th is 429
- [ ] **Step 2: Run and verify they fail**: `go test` → FAIL (undefined `NewVoteService`); smoke → 404 on `/vote`.
- [ ] **Step 3: Implement `Cast`**, in this order:
  1. load the poll (`ErrPollNotFound`)
  2. `IsOpenAt(now)` else `ErrPollClosed`
  3. `HasOption(optionID)` else `ErrInvalidOption`
  4. prediction rules
  5. `ensureTally`
  6. `RecordVote` (`!added` → `ErrAlreadyVoted`)
  7. `votes.Insert`: on `ErrAlreadyVoted`, `UndoVote` then `ErrAlreadyVoted`; on another error, `UndoVote` then return the error
  8. `Publish` votes (counts sanitized by mode)
  9. return `View(ctx, pollID, voterID)`

  Handler mapping:
  - `ErrPollNotFound` → 404
  - `ErrPollClosed` → 403 `"poll is closed"`
  - `ErrAlreadyVoted` → 409 `"you have already voted"`
  - `ErrInvalidOption` → 400 `fields.optionId "is not an option in this poll"`
  - `ErrInvalidPrediction` → 400 `fields.predictedOptionId "is not an option in this poll"`
  - `ErrPredictionNotAllowed` → 400 `fields.predictedOptionId "is not allowed for this poll"`
  - success → 201 view
- [ ] **Step 4: Run and verify they pass**: integration tests PASS; smoke → all PASS.
- [ ] **Step 5:** Add a LEARNING.md section (the vote path step by step, why Redis comes first and MongoDB second, compensation, the two duplicate guards, why the publish is sanitized) with explain-back questions.
- [ ] **Step 6: Commit** (owner): `git commit -m "Voting through atomic Redis script with MongoDB persistence"`

---

## Day 2: Dec 3, realtime + frontend foundation

### Task 6: WebSocket hub, client pumps and WS handler (snapshot + presence)

**Files:**
- Create: `backend/internal/realtime/hub.go`
- Create: `backend/internal/realtime/client.go`
- Create: `backend/internal/handlers/ws.go`
- Create: `backend/internal/server/app.go`
- Modify: `backend/internal/server/router.go`
- Modify: `backend/cmd/server/main.go`
- Create: `backend/cmd/wswatch/main.go`
- Test: `backend/internal/realtime/hub_test.go`

**Interfaces:**
- Consumes: `PollService.View`, `livestore.Heartbeat/Leave/Publish`.
- Produces:
  - **Hub:** `NewHub() *Hub`, `(*Hub) Run(ctx context.Context)` (one goroutine owns `rooms map[string]map[*Client]bool`), `(*Hub) Broadcast(pollID string, msg []byte)`, `(*Hub) Join(c *Client)`, `(*Hub) LeaveRoom(c *Client)`
  - **Client:** `NewClient(hub *Hub, conn *websocket.Conn, pollID string, onMessage func(*Client, []byte), onClose func(*Client)) *Client` with fields `PollID`, `ConnID` (UUID); `(*Client) Start()` runs the pumps; `(*Client) Send(msg []byte) bool` is non-blocking, buffer 16, and the client is dropped when the buffer is full
  - **Pumps:** ping every 25s, read deadline 60s refreshed on pong, read limit 512 bytes
  - **WS handler:** `NewWSHandler(hub *realtime.Hub, polls *service.PollService, live *livestore.Store, allowedOrigin string) *WSHandler`, `(*WSHandler) Serve(c *gin.Context)` on `GET /ws/polls/:id` with `RateLimit("view",120/min)`. It returns 404 before the upgrade for a bad or unknown id, and `CheckOrigin` requires `Origin == allowedOrigin`.
  - **Messages:** a snapshot sent to the new client, `{"type":"snapshot", …PollView without myVote, "viewers":N}`; presence published only when the count changed, `{"type":"presence","viewers":N}`. Incoming `{"type":"ping"}` → `Heartbeat`.
  - **App:** `type App struct { Router *gin.Engine; Hub *realtime.Hub; … }`; `server.New(ctx, d) (*App, error)` (signature change); `(*App) RunBackground(ctx)` starts `hub.Run` and `realtime.RunSubscriber` (logging an error if it returns one). `main` uses `app.Router` and calls `app.RunBackground(ctx)`.
  - **`cmd/wswatch`:** `go run ./cmd/wswatch -url ws://localhost:8080/ws/polls/<id> -origin http://localhost:5173` prints every message.

- [ ] **Step 1: Write the failing tests** (unit, using `httptest.NewServer` + `websocket.DefaultDialer`, no Redis)
  - `TestBroadcastReachesRoomOnly`: 2 clients in room A, 1 in B; `Broadcast("A", msg)` → both A clients receive `msg` within 1s, and B receives nothing within 200ms.
  - `TestDisconnectUnregisters`: close one A client, then `Broadcast` → no panic, and the remaining client still receives.
  - `TestSlowClientDropped`: a client that never reads + 50 broadcasts → the hub stays responsive (a second client receives all 50 within 2s).
- [ ] **Step 2: Run and verify they fail**: `go test ./internal/realtime/ -v` → FAIL (undefined).
- [ ] **Step 3: Implement the hub, client, handler, `App` and `wswatch`.**
  - Add the dependency: `go get github.com/gorilla/websocket@latest github.com/google/uuid@latest` (uuid may already be there from Task 4).
  - Also create `backend/internal/realtime/subscriber.go` with the Task 7 signature and the stub body `return errors.New("RunSubscriber not written yet")`, so `RunBackground` compiles.
- [ ] **Step 4: Run and verify they pass**: `go test ./internal/realtime/ -v` → PASS; `go build ./...` OK.
- [ ] **Step 5:** Add a LEARNING.md section (WebSocket vs HTTP, the hub pattern, read/write pumps, why ping/pong, why a slow client is dropped, the origin check) with explain-back questions.
- [ ] **Step 6: Commit** (owner): `git commit -m "WebSocket hub with snapshot and presence"`

### Task 7: Redis pub/sub → hub fan-out (owner writes `RunSubscriber`)

**Files:**
- Create: `backend/internal/realtime/subscriber.go`
- Test: `backend/internal/realtime/subscriber_test.go`

**Interfaces:**
- Consumes: `livestore.ChannelPrefix`, `livestore.PollIDFromChannel`, `Hub.Broadcast`.
- Produces: `RunSubscriber(ctx context.Context, rdb *redis.Client, hub *Hub) error`. It returns nil when `ctx` is cancelled, and an error if the subscription channel closes.

- [ ] **Step 1: Write the failing test** (integration)
  - `TestSubscriberFanOut`:
    - start `hub.Run`, join a test client to room `<random id>`
    - `go RunSubscriber(ctx, rdb, hub)`, sleep 300ms
    - `livestore.Publish(ctx, id, map[string]any{"type":"votes","total":1})` → the client receives a JSON with `total 1` within 2s
    - cancel `ctx` → `RunSubscriber` returns nil within 1s
- [ ] **Step 2: Run and verify it fails** against the stub from Task 6: `$env:INTEGRATION='1'; go test ./internal/realtime/ -run TestSubscriber -v` → FAIL.
- [ ] **Step 3: CHECKPOINT, the owner writes `RunSubscriber`**

  LEARNING.md "✍️ Your task: the fan-out loop":
  - `pubsub := rdb.PSubscribe(ctx, livestore.ChannelPrefix+"*")`, `defer pubsub.Close()`, `ch := pubsub.Channel()`
  - a `for` + `select` over `ctx.Done()` (return nil) and `msg, ok := <-ch` (`!ok` → return an error)
  - `PollIDFromChannel(msg.Channel)`, then `hub.Broadcast(id, []byte(msg.Payload))`

  The owner writes it. Claude reviews it.
- [ ] **Step 4: Run and verify it passes**: same command → PASS.
- [ ] **Step 5: End-to-end check.** Start the server; run `go run ./cmd/wswatch -url ws://localhost:8080/ws/polls/<live poll id> -origin http://localhost:5173`; cast 2 votes with curl. Expected: wswatch prints a `snapshot` then two `votes` messages with totals 1 and 2. For a reveal poll, the `votes` messages have no `counts`.
- [ ] **Step 6: Commit** (owner): `git commit -m "Redis pub/sub fan-out to WebSocket clients"`

### Task 8: Frontend foundation (router, API client, types, auth, UI kit, auth pages)

Use the `impeccable` skill for the UI kit and the auth pages, within the theme tokens.

**Files:**
- Modify: `frontend/package.json` (add `react-router`, `qrcode.react`; dev `vitest`; script `"test": "vitest run"`)
- Modify: `frontend/src/main.tsx`, `frontend/src/App.tsx` (routes), `frontend/src/config.ts` (add `WS_BASE_URL = import.meta.env.VITE_WS_URL ?? "ws://localhost:8080"`)
- Create: `frontend/src/types/api.ts`, `frontend/src/api/client.ts`, `frontend/src/api/auth.ts`, `frontend/src/api/polls.ts`
- Create: `frontend/src/auth/AuthContext.tsx`
- Create: `frontend/src/components/ui/{Button,Card,Input,Pill}.tsx`, `frontend/src/components/AppShell.tsx`, `frontend/src/components/RequireLogin.tsx`
- Create: `frontend/src/pages/{LoginPage,SignupPage,NotFoundPage}.tsx`
- Test: `frontend/src/api/client.test.ts`

**Interfaces:**
- Consumes: the backend JSON shapes from Tasks 2, 4 and 5.
- Produces:
  - **Types** (`types/api.ts`): `PollMode`, `PollStatus`, `User`, `PollOption`, `Poll`, `Reveal`, `MyVote`, `PollView` (`counts?`, `reveal?`, `myVote?`), `PollSummary = Poll & { total: number }`, `CreatePollInput`, and `LiveMessage` as a union of:
    - `snapshot` (PollView + `viewers`)
    - `votes` (`counts?`, `total`)
    - `presence` (`viewers`)
    - `closed` (PollView)
    - `deleted`
  - **API client** (`api/client.ts`): `class ApiError extends Error { status: number; fields?: Record<string,string> }` and `apiRequest<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T>` (prefix `/api`, `credentials: 'include'`, JSON; a 204 resolves `undefined`; non-2xx throws `ApiError`)
  - **Auth API:** `getMe(): Promise<User>`, `login(email, password): Promise<User>`, `signup(name, email, password): Promise<User>`, `logout(): Promise<void>`
  - **Polls API:** `createPoll(input): Promise<Poll>`, `listMyPolls(): Promise<PollSummary[]>`, `getPoll(id): Promise<PollView>`, `castVote(id, optionId, predictedOptionId?): Promise<PollView>`, `closePoll(id): Promise<PollView>`, `deletePoll(id): Promise<void>`
  - **Auth context:** `AuthProvider` and `useAuth(): { user: User | null; loading: boolean; login; signup; logout }`, loaded via `getMe` on mount (401 → null)
  - **`RequireLogin`** redirects to `/login?next=<path>`
  - **Routes:** `/`, `/login`, `/signup`, `/dashboard`*, `/new`*, `/p/:id`, `/p/:id/present`*, `*` (*wrapped in `RequireLogin`). The pages for Tasks 9–11 and 15 start as placeholders.

- [ ] **Step 1: Write the failing test**

  `client.test.ts` (stub `fetch`):
  - a 400 `{"error":"validation failed","fields":{"question":"is required"}}` → throws `ApiError` with `status 400`, `message "validation failed"`, `fields.question "is required"`
  - a 204 → resolves `undefined`
  - a 201 JSON → returns the parsed body
- [ ] **Step 2: Run and verify it fails**: `npm install; npm test` (in `frontend`) → FAIL.
- [ ] **Step 3: Implement everything listed above.**
  - Login/Signup show the server's field errors under each input and the general error above the form.
  - After login, navigate to `next` or `/dashboard`.
  - The AppShell nav: `APP_NAME` · Dashboard · New poll · Logout (when logged in), or Login · Get started.
- [ ] **Step 4: Verify.**
  - `npm test` → PASS; `npm run build` → no type errors.
  - Manual (owner, with `npm run dev` + backend running): sign up → lands on the dashboard placeholder; reload → still logged in; logout → `/dashboard` redirects to login; a wrong password shows "invalid email or password".
- [ ] **Step 5: Commit** (owner): `git commit -m "Frontend foundation: routing, API client, auth pages"`

### Task 9: Dashboard and create-poll page

Use the `impeccable` skill.

**Files:**
- Create: `frontend/src/pages/DashboardPage.tsx`
- Create: `frontend/src/pages/NewPollPage.tsx`
- Create: `frontend/src/components/poll/StatusPill.tsx`

**Interfaces:**
- Consumes: `listMyPolls`, `createPoll`, `ApiError.fields`, UI kit.
- Produces: `StatusPill({ status, mode })`, which shows "● Live" (open), "Closed", and a "Reveal" tag.

- [ ] **Step 1: Implement the dashboard.**
  - One row per poll: question, `StatusPill`, `"{total} votes"`, created date; the row links to `/p/:id`.
  - Empty state: "No polls yet" + a "Create your first poll" button.
  - Loading and error states.
- [ ] **Step 2: Implement `NewPollPage`.**
  - a question textarea
  - option inputs (start with 2; add up to 6; remove down to 2)
  - a Mode toggle Live/Reveal with one line explaining each
  - a "Read the Room" switch (visible only for Reveal, default on, helper text "Voters also guess what the room will pick")
  - a countdown select (Off, 1, 2, 5, 10, 30 min)
  - light client checks mirror the Global Constraints limits; server `fields` errors show under the matching input
  - on success, navigate to `/p/:id`
- [ ] **Step 3: Verify.** `npm run build` passes. Manual:
  - a 1-option submit is blocked client-side
  - a duplicate "Go"/"go" shows the server error under the options
  - a created poll appears on the dashboard with "0 votes"
  - a reveal poll shows the Reveal tag
- [ ] **Step 4: Commit** (owner): `git commit -m "Dashboard and create poll page"`

---

## Day 3: Dec 4, live poll page, presenter, deploy

### Task 10: Live poll page (reducer + owner-written `useLivePoll`)

Use the `impeccable` skill for the poll page.

**Files:**
- Create: `frontend/src/live/livePollReducer.ts`
- Test: `frontend/src/live/livePollReducer.test.ts`
- Create: `frontend/src/live/useLivePoll.ts` (owner)
- Create: `frontend/src/hooks/useCountdown.ts`
- Create: `frontend/src/components/poll/{ResultBars,VoteForm,LiveMeta,SharePanel,ConnectionBanner}.tsx`
- Create: `frontend/src/pages/PollPage.tsx`

**Interfaces:**
- Consumes: `LiveMessage`, `PollView`, `getPoll`, `castVote`, `closePoll`, `deletePoll`, `WS_BASE_URL`, `useAuth`.
- Produces:
  - **State:** `type Connection = 'connecting' | 'open' | 'reconnecting'`; `interface LiveState { view: PollView | null; viewers: number; connection: Connection; deleted: boolean }`
  - **Reducer:**
    - `type LiveAction = { kind: 'message'; msg: LiveMessage } | { kind: 'view'; view: PollView } | { kind: 'connection'; connection: Connection }`
    - `initialLiveState: LiveState`
    - `liveReducer(state: LiveState, action: LiveAction): LiveState`
  - **Hook:** `useLivePoll(pollId: string): { state: LiveState; applyView: (view: PollView) => void }`
  - **Countdown:** `useCountdown(closesAt: string | null): number | null` (seconds left, ticking every 1s, floored at 0)
  - **Components:**
    - `ResultBars({ poll, counts, total, myOptionId, winners })`
    - `VoteForm({ poll, onVoted(view), onClosed() })`
    - `LiveMeta({ viewers, secondsLeft, status })`
    - `SharePanel({ pollId })` (copy link + `QRCodeSVG`)
    - `ConnectionBanner({ connection })`

- [ ] **Step 1: Write the failing reducer tests** (Claude)
  - **snapshot:** sets the view and viewers, keeps the previous `myVote` when the snapshot has none, and replaces the totals even when lower (a server rebuild).
  - **votes:** updates `total` and `counts`; a message with a lower `total` than the current one is ignored (**Review Focus 1**); a `votes` message without `counts` leaves `counts` undefined (reveal).
  - **presence:** updates `viewers` only.
  - **closed:** sets status closed, counts and reveal, and keeps `myVote`.
  - **deleted:** sets `deleted: true` (**Review Focus 5**).
  - **view action:** merges REST data including `myVote`.
  - **connection action:** sets `connection`.
- [ ] **Step 2: Run and verify they fail**: `npm test` → FAIL.
- [ ] **Step 3: Claude implements `liveReducer`.** Then `npm test` → PASS.
- [ ] **Step 4: Add the stub** `useLivePoll` (returns `initialLiveState` and a no-op `applyView`).
- [ ] **Step 5: CHECKPOINT, the owner writes `useLivePoll`**

  LEARNING.md "✍️ Your task: useLivePoll":
  - `useReducer(liveReducer, initialLiveState)`
  - a `useEffect` keyed on `pollId` that opens `new WebSocket(\`${WS_BASE_URL}/ws/polls/${pollId}\`)`
  - `onopen` → connection `open`, reset the backoff, start a 20s `setInterval` sending `{"type":"ping"}`
  - `onmessage` → `JSON.parse` → dispatch message
  - `onclose` → connection `reconnecting`, then `setTimeout` reconnect with a delay of 1s, 2s, 4s, 8s, then 15s cap
  - cleanup clears the timers and closes the socket without reconnecting (use a `stopped` flag)
  - `applyView` dispatches `{kind:'view'}`

  The owner writes it. Claude reviews it.
- [ ] **Step 6: Claude implements the components and `PollPage`.**
  - **Load:** `PollPage` calls `getPoll` on mount → `applyView`; 404 → NotFound.
  - **Live poll:** `ResultBars` is always visible, with CSS width transitions and the "← you" marker.
  - **Reveal poll while open:** a big `"{total} votes in"` and "results reveal at the end", no bars.
  - **Voting:** a voter without `myVote` and an open poll sees `VoteForm` (one step; the second step "What will the room pick?" with "Skip" comes in Task 13).
  - **Vote errors:** VoteForm on 403 calls `onClosed` → re-fetch with `getPoll` (**Review Focus 3**); on 409 → re-fetch.
  - **Owner extras:** `SharePanel` plus Close and Delete buttons (confirm before delete) plus a "Presenter view" link.
  - **Banners:** `ConnectionBanner` shows "Reconnecting…" (**Review Focus 2**); deleted shows "This poll was deleted".
  - **Closed:** winners highlighted.
  - **Layout:** works at 375px width, long options wrap.
- [ ] **Step 7: Verify.** `npm test` and `npm run build` pass. Manual, with backend + frontend running and 3 windows on one live poll (2 normal, 1 incognito):
  - votes in one window move the bars in all of them within 1s, with no refresh
  - "👀 3 watching" shows
  - stopping the backend shows "Reconnecting…"; restarting it recovers and the counts are correct
  - closing from the owner window updates all windows
  - a reveal poll shows only the "votes in" counter until the close
- [ ] **Step 8:** Add a LEARNING.md section on the frontend (components and props, `useState`/`useEffect`/`useReducer`, why a pure reducer is testable, custom hooks, TypeScript types for API data, Tailwind tokens, how reconnect + resync works) with explain-back questions.
- [ ] **Step 9: Commit** (owner): `git commit -m "Live poll page with WebSocket updates"`

### Task 11: Presenter view

Use the `impeccable` skill (projector-scale layout).

**Files:**
- Create: `frontend/src/pages/PresentPage.tsx`

**Interfaces:**
- Consumes: `useLivePoll`, `getPoll`, `closePoll`, `ResultBars`, `LiveMeta`, `useCountdown`, `QRCodeSVG`, `useAuth`.

- [ ] **Step 1: Implement.**
  - Owner check: `user.id === poll.ownerId`, otherwise "Only the poll creator can present this poll" + a link to `/p/:id`.
  - A large question.
  - Live bars, or for a reveal poll a huge "{total} votes in".
  - A QR code (≥ 220px) with the short URL text.
  - "👀 N watching" and the countdown.
  - Buttons: "Close poll" and "Fullscreen" (`document.documentElement.requestFullscreen()`).
  - After the close: the results at large size (the reveal UI from Task 13 slots in here).
- [ ] **Step 2: Verify.** `npm run build` passes. Manual: open the presenter on a laptop, scan the QR with a phone, vote on the phone → the bars move on the presenter within 1s; a non-owner account sees the message.
- [ ] **Step 3: Commit** (owner): `git commit -m "Presenter view with QR"`

### Task 12: Deploy (Render + Vercel + keep-alive)

**Files:**
- Create: `render.yaml`
- Create: `frontend/vercel.json`
- Modify: `backend/internal/server/router.go` (proxy trust)
- Modify: `README.md` (live link placeholder → real link)

**Interfaces:**
- Produces: public URLs `https://<app>.vercel.app` (frontend) and `https://<api>.onrender.com` (backend).

- [ ] **Step 1: Proxy trust.** In `server.New`:
  - production: `r.SetTrustedProxies([]string{"0.0.0.0/0", "::/0"})` and `r.RemoteIPHeaders = []string{"X-Forwarded-For"}`
  - otherwise: `r.SetTrustedProxies(nil)`

  Add to LEARNING.md: why (requests reach us via Vercel → Render), and the trade-off that the IP can be spoofed, so per-voter limits stay the main defense.
- [ ] **Step 2: `render.yaml`.** One web service:
  ```
  runtime: go, rootDir: backend, plan: free
  buildCommand: go build -o server ./cmd/server
  startCommand: ./server
  healthCheckPath: /api/health
  ```
  Env vars:
  - `APP_ENV=production`, `MONGO_DB=pollingtool`
  - `MONGO_URI`, `REDIS_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN`, all `sync: false`
  - `GO_VERSION=1.27.4` (in case Render needs it)
- [ ] **Step 3: `frontend/vercel.json`.**
  - rewrites `{"source":"/api/:path*","destination":"https://<api>.onrender.com/api/:path*"}`
  - SPA fallback `{"source":"/(.*)","destination":"/index.html"}`
- [ ] **Step 4: The owner sets up the accounts** (Claude can't make accounts or enter secrets).
  1. **Render:** New → Blueprint from the GitHub repo. Paste the 4 secret env vars. Deploy. Copy the API host.
  2. **Vercel:** import the repo with root directory `frontend`. Env `VITE_WS_URL=wss://<api>.onrender.com`. Deploy. Copy the URL.
  3. **Update Render:** set `FRONTEND_ORIGIN=https://<app>.vercel.app` and redeploy.
  4. **Point the rewrite at Render:** put the real API host into `vercel.json`, and commit + push (owner).
  5. **Keep-alive:** at cron-job.org, GET `https://<api>.onrender.com/api/health` every 10 minutes.
- [ ] **Step 5: Verify.**
  - `curl.exe -s https://<app>.vercel.app/api/health` → `{"mongo":"ok","redis":"ok","status":"ok"}`
  - `powershell -File backend/scripts/smoke.ps1 -Base https://<app>.vercel.app` → all PASS
  - Manual on the live link: a laptop + a phone on mobile data. Sign up, create a poll, vote from the phone → the laptop updates live. 11 rapid votes from the phone trigger 429 only for the phone, not the laptop.
- [ ] **Step 6:** Add a LEARNING.md section on deployment (what a rewrite is and why it keeps cookies first-party, why the WebSocket goes direct, env vars per environment, cold starts + keep-alive) with explain-back questions.
- [ ] **Step 7: Commit** (owner): `git commit -m "Deploy config for Render and Vercel"`

---

## Day 4: Dec 5, reveal, countdown, polish, tests, docs

### Task 13: Reveal computation (owner) + reveal UI + Read the Room step

Use the `impeccable` skill for the reveal moment.

**Files:**
- Modify: `backend/internal/service/reveal.go` (owner writes the bodies)
- Test: `backend/internal/service/reveal_test.go`
- Modify: `frontend/src/components/poll/VoteForm.tsx` (prediction step)
- Create: `frontend/src/components/poll/RevealPanel.tsx`
- Modify: `frontend/src/pages/PollPage.tsx`, `frontend/src/pages/PresentPage.tsx`

**Interfaces:**
- Consumes: the `Reveal` type and stub from Task 4.
- Produces: `RevealPanel({ view })`.

- [ ] **Step 1: Write the failing tests** (Claude, unit)
  - `TestRevealSingleWinner`: counts `{a:5,b:3}`, preds `{a:4,b:4}` → winners `[a]`, total 8, correct 4, accuracy 0.5.
  - `TestRevealTie`: counts `{a:3,b:3,c:1}`, preds `{a:1,b:2,c:3}` → winners `[a b]` (sorted), correct 3, accuracy 0.5.
  - `TestRevealNoVotes`: counts `{a:0,b:0}` → `len(winners)==0` (non-nil), accuracy nil.
  - `TestRevealNoPredictions`: counts `{a:2}`, preds empty → total 0, accuracy nil, `Predictions` empty.
  - `TestCalledIt`: winners `[a b]` → `CalledIt("b")` true, `"c"` false, `""` false.
- [ ] **Step 2: Run and verify they fail**: `go test ./internal/service/ -run 'TestReveal|TestCalledIt' -v` → FAIL (stub).
- [ ] **Step 3: CHECKPOINT, the owner writes `ComputeReveal` and `CalledIt`**

  LEARNING.md "✍️ Your task: the reveal":
  1. find the max count (if 0 → no winners)
  2. collect every option with that count, `sort.Strings`
  3. sum the predictions for the total, and the winners' predictions for the correct count
  4. accuracy pointer only when total > 0
  5. copy the predictions map

  The owner writes it. Claude reviews it.
- [ ] **Step 4: Run and verify they pass**: same command → PASS. Then `$env:INTEGRATION='1'; go test ./... ` → all PASS.
- [ ] **Step 5: Claude implements the UI.**
  - **VoteForm step 2** for Read the Room polls: "What will the room pick?" with option buttons + "Skip"; submit sends both.
  - **RevealPanel:**
    - bars animate in from 0 on mount; the winner(s) get ★
    - with Read the Room: a personal line ("You read the room ✓" / "The room surprised you ✗", from `myVote.calledIt`, hidden if no prediction) and "{round(accuracy*100)}% of the room called it" (hidden if accuracy null)
    - respects `prefers-reduced-motion`
  - **PollPage and PresentPage** show `RevealPanel` for closed reveal polls.
- [ ] **Step 6: Verify.** `npm test` and `npm run build` pass. Manual: a reveal Read the Room poll with 3 voters (different predictions) → close → each window shows the correct personal line and the same room percentage.
- [ ] **Step 7: Commit** (owner): `git commit -m "Read the Room reveal"`

### Task 14: Countdown auto-close (scheduler) + countdown UI

**Files:**
- Create: `backend/internal/scheduler/closer.go`
- Test: `backend/internal/scheduler/closer_test.go`
- Modify: `backend/internal/server/app.go` (create the `Closer`, `polls.SetScheduler`, load open polls in `RunBackground`)
- Modify: `frontend/src/components/poll/LiveMeta.tsx` (countdown display)

**Interfaces:**
- Consumes: `PollService.CloseByDeadline`, `PollRepository.ListOpenWithDeadline`, the `Scheduler` interface.
- Produces:
  - `NewCloser(closeFn func(ctx context.Context, pollID string) error) *Closer`
  - methods `Schedule(pollID string, at time.Time)` (replaces any existing timer; a past `at` fires immediately), `Cancel(pollID string)`, `Pending() int`

- [ ] **Step 1: Write the failing tests** (unit, fake `closeFn` recording calls)
  - `TestFiresOnce`: at now+50ms → called exactly once with the ID within 500ms; `Pending()` becomes 0.
  - `TestCancel`: cancelled before firing → never called.
  - `TestReschedule`: scheduled twice → called once at the later time.
  - `TestPastFiresNow`: at now-1s → called within 100ms.
- [ ] **Step 2: Run and verify they fail**: `go test ./internal/scheduler/ -v` → FAIL.
- [ ] **Step 3: Implement.**
  - A `sync.Mutex` guards `map[string]*time.Timer`.
  - `time.AfterFunc` calls `closeFn` with a 10s-timeout context, logs errors and removes the entry.
  - `RunBackground` loads `ListOpenWithDeadline` and schedules each (converting IDs with `.Hex()`).
- [ ] **Step 4: Verify.**
  - `go test ./internal/scheduler/ -v` → PASS.
  - Manual: create a 1-minute poll → the countdown ticks on the poll page and presenter; at 0 all windows switch to closed within about 2s.
  - **Two-instance check:** run a second backend with `$env:PORT='8081'`. Create a 1-minute poll, connect `wswatch` to both ports, vote via port 8081 → the watcher on 8080 receives `votes`. At the deadline both watchers receive exactly **one** `closed` message.
- [ ] **Step 5:** Add a LEARNING.md section (timers vs polling, the distributed lock, why the poll stays multi-instance-safe on a one-instance host) with explain-back questions.
- [ ] **Step 6: Commit** (owner): `git commit -m "Countdown auto-close with distributed lock"`

### Task 15: "New leader!" flash + landing hero

Use the `impeccable` skill.

**Files:**
- Create: `frontend/src/hooks/useLeaderFlash.ts`
- Test: `frontend/src/hooks/leader.test.ts`
- Create: `frontend/src/components/landing/Hills.tsx`
- Modify: `frontend/src/pages/LandingPage.tsx`

**Interfaces:**
- Produces:
  - `leaderOf(counts: Record<string, number> | undefined): string | null` (null when tied for the top or all zero)
  - `useLeaderFlash(counts): boolean` (true for 1.5s after the leader changes from one non-null value to another)

- [ ] **Step 1: Write the failing test**
  - `leaderOf({a:3,b:1}) === 'a'`
  - `leaderOf({a:2,b:2}) === null`
  - `leaderOf({a:0}) === null`
  - `leaderOf(undefined) === null`
- [ ] **Step 2: Run and verify it fails**: `npm test` → FAIL.
- [ ] **Step 3: Implement** `leaderOf` and the hook. Show the "New leader!" pill beside the leading bar on live polls (PollPage + PresentPage).
- [ ] **Step 4: Implement the landing hero.**
  - a "● Live" pill
  - a two-tone headline (white line + muted line)
  - a subline about Read the Room
  - CTAs "Create a poll" (→ `/signup`, or `/new` when logged in) and "How it works" (scrolls to the strip)
  - a framed preview card with animated sample bars over the layered SVG `Hills`
  - a 3-step strip "Create → Share → Read the room", and a footer
- [ ] **Step 5: Verify.** `npm test` and `npm run build` pass. Manual: the flash appears when the lead changes between two windows; the landing looks right at 375px and 1440px.
- [ ] **Step 6: Commit** (owner): `git commit -m "Leader flash and landing page"`

### Task 16: Load test, README, LEARNING wrap-up, video outline

**Files:**
- Create: `backend/cmd/loadtest/main.go`
- Modify: `README.md`, `docs/LEARNING.md`
- Create: `docs/video-outline.md`

**Interfaces:**
- Produces: `go run ./cmd/loadtest -base <url> -poll <id> -voters 300 -concurrency 50 [-watch]`
  - Each voter uses its own cookie jar (a new `voter_id`), all from the same machine and IP.
  - It prints status-code counts, then fetches the poll and prints `total`.
  - `-watch` also opens a WebSocket and reports the last `total` it received.
  - It exits 1 if any status other than 201 appeared or `total != voters`.

- [ ] **Step 1: Implement `loadtest`.**
- [ ] **Step 2: Verify.**
  - Locally: a fresh live poll with 300 voters → `201: 300`, `total: 300`, WS last total 300, zero 429s (**shared-network rule**).
  - Re-run with one repeated voter cookie → that voter's extra attempts return 409, never counted.
  - Against the deployed URL: 100 voters → the same result.
- [ ] **Step 3: README.**
  - what it is + the live link
  - features (live vs reveal, Read the Room, presenter + QR, countdown, watching)
  - an architecture diagram (ASCII) and the vote path
  - the tech stack and what each part does
  - local setup (env vars, `go run`, `npm run dev`), plus tests (`go test ./...`, `INTEGRATION=1`, `npm test`, `smoke.ps1`, `loadtest`)
  - key decisions and trade-offs:
    - Redis first, MongoDB second
    - Lua atomicity
    - cookie same-origin via the rewrite
    - WebSocket without identity
    - server-enforced reveal
    - per-voter rate limits
    - timers instead of polling
    - known limits: one vote per device/browser, and a spoofable IP
- [ ] **Step 4: LEARNING.md wrap-up**: a one-page "explain the whole system in 2 minutes" script, plus the top 15 likely interview questions with short answers.
- [ ] **Step 5: `docs/video-outline.md`** (3–5 min):
  1. 20s: intro + live link
  2. 90s: demo (laptop presenter + phone voting, a reveal)
  3. 60s: the hardest challenge and how it was solved (candidate: keeping Redis and MongoDB consistent on a vote, or the WS cookie/origin issue; the owner picks the one they actually struggled with)
  4. 45s: an honest account of which AI tools were used, how they helped and where they got in the way
  5. 15s: close
- [ ] **Step 6: Commit** (owner): `git commit -m "Load test, README, learning notes, video outline"`

---

## Day 5: Dec 6, verify and submit

### Task 17: Final verification and submission

- [ ] **Step 1:** `go test ./...` (with and without `INTEGRATION=1`) → PASS; `npm test` and `npm run build` → PASS.
- [ ] **Step 2:** `smoke.ps1 -Base https://<app>.vercel.app` → all PASS; `loadtest` with 100 voters against the live URL → PASS.
- [ ] **Step 3:** Manual on the live link with 3 devices (laptop, phone on mobile data, a second browser):
  - the live poll updates instantly
  - the reveal poll hides counts until the close, then reveals correctly
  - the countdown closes on time
  - the presenter QR works
  - deleting while viewers are open shows "This poll was deleted"
- [ ] **Step 4:** The repo is **public** on GitHub, and the README live link works from an incognito window.
- [ ] **Step 5:** The owner records the 3–5 min video (mandatory) from `docs/video-outline.md` and uploads it unlisted to YouTube or public to Google Drive.
- [ ] **Step 6:** The owner emails `devhiring@hclguvi.com` before Dec 6, 6:00 pm with the GitHub repo link, the live link and the video link.
