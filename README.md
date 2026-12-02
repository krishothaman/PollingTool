# PollingTool

A live polling tool: **create a poll → share the link → audience votes → everyone sees results update live**, with no page refresh.

> 🚧 Work in progress. This README grows with each build phase. Run instructions and key decisions are kept up to date.

## Tech stack

| Layer | Tech | Role |
|---|---|---|
| Frontend | React + TypeScript (Vite), Tailwind CSS | UI, live results |
| Backend | Go + Gin | REST API, WebSockets, validation, auth |
| Database | MongoDB | users, polls, votes (durable source of truth) |
| Realtime | Redis | live vote counts, pub/sub fan-out, dedupe, rate limits |

## Project structure

```
/frontend          React app
/backend           Go service
docs/LEARNING.md   concepts and design notes
```

## Running locally

Prerequisites: Go, Node.js, a free MongoDB Atlas cluster and a free Upstash Redis database.

```bash
# 1. Backend: copy the env template and fill in your Atlas + Upstash URLs
cp .env.example backend/.env
cd backend && go run ./cmd/server

# 2. Frontend (new terminal)
cd frontend && npm install && npm run dev
```

## Key decisions

_Filled in as we build._
