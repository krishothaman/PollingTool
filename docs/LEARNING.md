# Learning notes

Concepts behind each part of the project, written so they can be explained in an interview.
Each phase adds a section and ends with **explain-it-back** questions. Answer them in your own words before moving on.

---

## Phase 0 — Project setup

### Monorepo layout
One Git repository holds two separate apps:
- `frontend/` is a React app. It runs in the **browser**.
- `backend/` is a Go service. It runs on a **server**.

They only talk over HTTP and WebSockets. Neither imports the other's code. This is the "separation of concerns" the brief asks for: you can change, test, build and deploy each one on its own.

### Go modules
`backend/go.mod` declares the module path `github.com/krishothaman/PollingTool/backend`. It also lists dependencies with exact versions, and `go.sum` stores their checksums. Our own packages are imported by that path, e.g. `.../backend/internal/config`.
- `cmd/server/main.go` is the entry point. Its job is only to *wire things together*.
- `internal/` holds our packages. Go forbids code outside this module from importing anything under `internal/`, which is a built-in way to keep them private.

### Vite, React and TypeScript
- **Vite** is the dev server and build tool. `npm run dev` gives instant reload, and `npm run build` makes optimized static files in `dist/`.
- **TypeScript** runs first (`tsc -b`) and fails the build if the types don't match. Bugs get caught before the browser ever sees them.
- **The proxy** in `vite.config.ts` forwards `/api/*` to `localhost:8080`. The browser thinks frontend and API are one site, which matters later for login cookies. In production, a Vercel rewrite does the same job.

### Tailwind CSS
Utility-first CSS: instead of writing `.card { padding: 24px }` in a stylesheet, you write `className="p-6"` on the element.
- Our **design tokens** (colours, radius, font) live in one `@theme` block in `src/index.css`. Tailwind turns `--color-surface` into classes like `bg-surface`.
- Every screen uses the same tokens, so the look stays consistent.

### Environment variables and secrets
Config that changes between your laptop and production lives in **environment variables**: database URLs, the JWT secret, the port.
- `.env.example` is committed and documents which variables exist.
- The real `.env` is in `.gitignore`, so **secrets never reach GitHub**.
- The same code runs everywhere; only the env vars differ.

### Hosted databases (no local installs)
We don't install MongoDB or Redis on the PC. Both run as free cloud services:
- **MongoDB Atlas** for the database
- **Upstash** for Redis

Development and production use the same kind of service. Only the URLs in `.env` differ, which also means there are fewer surprises when we deploy.

### Explain-it-back
1. Why are `frontend/` and `backend/` separate, and how do they communicate?
2. What is the `internal/` folder for in Go, and what does Go enforce about it?
3. Why is `.env` ignored by Git but `.env.example` committed?
4. What does the Vite `/api` proxy do, and why do we want frontend and API to look like one origin?
5. Why do we use hosted MongoDB/Redis instead of installing them on the PC?

---

## Phase 1 — Backend foundation

### How a request flows
```
browser → Gin router → middleware (Logger, Recovery) → handler → MongoDB / Redis → JSON response
```

### The files and their single jobs
| File | Job |
|---|---|
| `cmd/server/main.go` | **Wiring only.** Load config → connect DBs → build router → start server → shut down cleanly |
| `internal/config/config.go` | Read env vars into a `Config` struct; **fail fast** if a required one is missing |
| `internal/database/mongo.go` | Connect to MongoDB and ping it |
| `internal/database/redis.go` | Connect to Redis (TLS because of `rediss://`) and ping it |
| `internal/server/router.go` | Map URLs to handlers; add middleware |
| `internal/handlers/health.go` | `GET /api/health` reports whether Mongo and Redis are reachable |

### Go concepts used here
- **Struct**: a named group of fields, like `Config{Port, MongoURI, ...}`. It's Go's version of an object.
- **Errors are values.** Functions return `(result, error)`, and the caller checks `if err != nil`. Nothing is hidden in exceptions, so every failure path is visible in the code.
  - `fmt.Errorf("mongo ping: %w", err)` *wraps* an error with context, so the final message tells you exactly where it failed. You saw this with `mongo ping: ... bad auth`.
- **`context.Context`** carries a deadline or cancellation signal.
  - `context.WithTimeout(ctx, 10*time.Second)` means "give up after 10s" rather than hanging forever.
  - `signal.NotifyContext` cancels the context when you press Ctrl+C or Render stops the app.
- **`defer`** runs a line when the function returns. We use it to always close DB connections, even on errors.
- **Goroutine** (`go func() { ... }()`): a lightweight concurrent function. The HTTP server runs in one while `main` waits for a shutdown signal.
- **Channel** (`make(chan error, 1)`): a pipe for sending values between goroutines. The server goroutine sends its error to `main` through it.
- **`select`** waits on several channels and acts on whichever is ready first: a server error or a shutdown signal.
- **Dependency injection**: `Deps{Config, Mongo, Redis}` is created once in `main` and passed into the router and handlers. There are no global variables, which makes the code explicit and testable.

### Why these design choices
- **Fail fast at startup.** We ping both databases before accepting traffic. A wrong password crashes the server immediately with a clear message, instead of every user request failing later.
- **One shared client per database.** Each client keeps a *connection pool* and is safe to use from many goroutines. Opening a new connection per request would be slow.
- **Server timeouts** (`ReadHeaderTimeout` etc.) stop slow or malicious clients from holding connections open forever.
- **Graceful shutdown**: on a stop signal, stop accepting new requests, let in-flight ones finish (up to 10s), then close the DB connections. Deploys don't cut users off mid-request.
- **`gin.Recovery()`**: if one request panics, that request gets a 500 and the server keeps running for everyone else.
- **The health endpoint doesn't leak internals.** It says `"mongo": "down"`, never the raw error, because error text can reveal hostnames or config.

### Explain-it-back
1. What does `main.go` do, and why does it contain no business logic?
2. What happens, step by step, if `MONGO_URI` has the wrong password? Why is that better than finding out later?
3. What is a `context.Context` used for here? Give two examples.
4. Why do we create the MongoDB and Redis clients once instead of per request?
5. Explain graceful shutdown. What would go wrong without it during a deploy?
6. What are a goroutine and a channel, and where does `main.go` use each?

---

## Phase 2 — Login & signup

### Endpoints
| Method | Path | Protected? | What it does |
|---|---|---|---|
| POST | `/api/auth/signup` | rate limited 5/min | create an account, log in |
| POST | `/api/auth/login` | rate limited 10/min | check the password, log in |
| POST | `/api/auth/logout` | no | delete the session cookie |
| GET | `/api/auth/me` | **RequireAuth** | return the logged-in user |

### The layers (each does one job)
```
handler (auth.go)        read JSON → validate → call service → set cookie → respond
service (auth.go)        business rules: hash password, check password, issue token
repository (users.go)    MongoDB queries only: insert user, find by email/id
auth/ (password, jwt)    crypto helpers: bcrypt, JWT sign/verify
validation/              request shapes + rules, turns errors into friendly field messages
middleware/              runs BEFORE handlers: rate limit, body limit, RequireAuth
```
Interview line: *"Handlers know HTTP, services know the rules, repositories know MongoDB. I can change one without touching the others."*

### Passwords: bcrypt
- We **never store the password**, only a **hash**, which is a one-way scramble. If the database leaks, attackers still don't have the passwords.
- **bcrypt** is deliberately *slow*: cost 12 is about 250ms per check. That's fine for a single login, but it makes guessing billions of passwords impractical.
- It adds a random **salt** automatically, so two users with the same password get different hashes.
- bcrypt only reads the first 72 bytes, so we cap passwords at 72.

### Sessions: JWT in an httpOnly cookie
A **JWT** (JSON Web Token) is three base64 parts: `header.payload.signature`.
- The payload holds `sub` (user ID), `iat` (issued at) and `exp` (expires in 7 days).
- The **signature** is made with our `JWT_SECRET` (HMAC-SHA256). If anyone changes the payload, the signature no longer matches and `Parse` rejects it. Only the server knows the secret, so only the server can create valid tokens.
- `Parse` also **pins the algorithm** to HS256 and **requires an expiry**. Both block well-known JWT attacks.

The token travels in a **cookie** named `session` with these flags:
| Flag | Why |
|---|---|
| `HttpOnly` | JavaScript can't read it, so an XSS bug can't steal the session |
| `SameSite=Lax` | the browser won't send it on cross-site POSTs, which blocks CSRF |
| `Secure` (production) | only sent over HTTPS |
| `Max-Age` 7 days | matches the token expiry |

Why a cookie and not localStorage? localStorage is readable by any JavaScript on the page; an httpOnly cookie isn't.

### Security details worth mentioning in interviews
- **Same error for a wrong email and a wrong password** ("invalid email or password"). This stops attackers from discovering which emails are registered (*user enumeration*).
- **Timing protection:** for an unknown email we still run a bcrypt check against a dummy hash. Otherwise "unknown email" would answer in 1ms and "wrong password" in 250ms, which leaks the same information.
- **Unique index on `email`** in MongoDB. Even if two signups race, the database rejects the duplicate, and we return 409.
- **Input normalisation:** emails are lowercased and trimmed, and names have extra spaces collapsed. `Test@X.com` and `test@x.com` are one account.
- **Unknown JSON fields are rejected.** `{"isAdmin": true}` → 400, so clients can't sneak in fields.
- **Body limit 1 MB** stops huge request bodies from eating memory.
- **`json:"-"` on `PasswordHash`** means the hash is never included in any API response.

### Rate limiting with Redis (Redis doing real work #1)
```
INCR rl:login:<ip>       → 1, 2, 3 ... (atomic counter)
EXPIRE rl:login:<ip> 60  → set only on the first hit, so the window is 60s
count > 10               → 429 Too Many Requests + Retry-After header
```
- Why Redis? It's shared by every server instance and it's fast. `INCR` is atomic, so two requests at the same moment can't both read "9".
- If Redis is down we **fail open** (allow the request and log a warning), so a Redis blip doesn't lock everyone out of login.

### Status codes used
`200` ok · `201` created · `204` no content · `400` bad input · `401` not logged in / wrong password · `409` email taken · `429` too many requests · `500` our bug (details logged, never sent)

### ✍️ Your task: write `RequireAuth`
File: `backend/internal/middleware/auth.go`. Right now it returns 501 for everything, which is safe but useless. Middleware runs **before** the handler, and its job is: *"Is this request from a logged-in user? If yes, remember who and continue. If not, stop with 401."*

Steps inside the returned `func(c *gin.Context)`:
1. Read the cookie: `token, err := c.Cookie(auth.SessionCookie)`. If `err != nil`, nobody is logged in → stop with 401.
2. Verify the token: `userIDHex, err := tokens.Parse(token)`. On error (fake, tampered or expired) → 401.
3. Convert the ID string into a MongoDB ID: `bson.ObjectIDFromHex(userIDHex)`. On error → 401.
4. Store it for the handler: `c.Set(userIDKey, id)`. That's what `UserID(c)` reads later.
5. Continue to the handler: `c.Next()`.

To stop with 401, use `c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "not logged in"})` and then `return`. *Abort* means no later handler runs.

When it's done: `GET /api/auth/me` returns your user while logged in, and 401 after logout.

### Explain-it-back
1. Why do we store a bcrypt hash instead of the password? Why is bcrypt being slow a *good* thing?
2. What stops someone from editing their JWT to change the user ID?
3. Explain each cookie flag: HttpOnly, SameSite=Lax, Secure.
4. Why do login errors never say "email not found"? What is the dummy-hash trick for?
5. How does the Redis rate limiter work, and why is `INCR` safe with simultaneous requests?
6. Walk through what `RequireAuth` does when a request arrives (a) with a valid cookie, (b) with no cookie.

## Phase 3 — Polls: validating what people send us

### Two layers of validation
1. **Struct tags** (`binding:"required,max=8"`). The validator library checks simple, single-field rules automatically.
2. **`Check()`** runs our own Go code for rules that tags can't express: counting emoji correctly, finding duplicate options, or "Read the Room only works in reveal mode" (a rule that involves two fields).

`Bind` runs them in order: decode JSON → `Normalize()` → tag rules → `Check()`. If the request type has a `Check` method, `Bind` calls it. Go finds out with a **type assertion**, `req.(Checker)`, which asks "does this value also satisfy the `Checker` interface?" When `Check` returns any problems, `Bind` returns a `*FieldsError`, and the handler turns it into:
```json
{"error": "validation failed", "fields": {"options": "option 2 must be 1–80 characters"}}
```
The frontend can show each message under its own input box.

**Normalize first, then validate.** `"  Go  "` and `"Go"` must count as the same option, so whitespace is collapsed *before* anything is checked. The mode is lowercased, and an empty mode becomes `"live"`.

**Fail closed:** while `Check()` was still a placeholder, it reported an error for every poll. A missing rule blocks everything instead of letting bad data in.

### How `Check()` works
File: `backend/internal/validation/poll.go`. It returns a `map[string]string` of *field → problem*. An empty map means the poll is valid. Each field gets at most one message, so the UI shows one clear error per input.

| Rule | How it's checked | Why it's written that way |
|---|---|---|
| Question 5–200 characters | `utf8.RuneCountInString(r.Question)` | `len()` counts **bytes**: `len("🍕")` is 4. A *rune* is one character, so a 5-emoji question counts as 5, not 20. |
| 2–6 options | `len(r.Options)` | Here we're counting list items, so `len` is right. |
| Each option 1–80 characters | rune count per option, `break` at the first bad one | The message uses `i+1` because people count from 1: `"option 2 must be…"`. |
| No duplicate options | `seen := map[string]bool{}`, keyed by `strings.ToLower(o)` | A map lookup is instant, so there's no need to compare every pair. Lowercasing makes `Go` and `go` duplicates. |
| Mode is `live` or `reveal` | plain comparison | `Normalize` has already lowercased it and turned `""` into `"live"`. |
| Read the Room only in reveal mode | `r.ReadTheRoom && r.Mode != "reveal"` | A rule across **two fields**, which struct tags can't express. |
| Duration is 1, 2, 5, 10 or 30, or not set | `r.DurationMinutes != nil && !slices.Contains(AllowedDurations, *r.DurationMinutes)` | It's a `*int` (a pointer). `nil` means "no countdown", and a plain `int` couldn't tell "not sent" apart from `0`. `*r.DurationMinutes` reads the number the pointer points at. |

The per-option loop only runs if the *number* of options is OK (the `else` branch). With 7 options, the useful message is "must have 2–6 options", not a complaint about option 7.

`fmt.Sprintf("must be %d–%d characters", MinQuestion, MaxQuestion)` builds the message from the constants. If a limit ever changes, the message changes with it.

The test cases in `poll_test.go` are the spec. Each row changes one thing on a valid poll and says which field must complain.

### Explain-it-back
1. Why does `len("🍕")` give 4? Why does that matter for a 5-character minimum?
2. Why do we normalize *before* validating?
3. What does `req.(Checker)` do, and what happens for a request type with no `Check` method?
4. Why is `DurationMinutes` a `*int` instead of an `int`?
5. The placeholder `Check()` returned an error for every poll. Why is that safer than returning an empty map?
