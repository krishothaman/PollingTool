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
