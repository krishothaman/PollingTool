# Video outline (3 to 5 minutes)

Record the laptop screen with a phone visible, or record the phone screen separately and cut it in. Have three things ready before you start: a live poll, a reveal poll with Read the Room turned on, and the presenter view open on the laptop.

## 1. Intro and live link (20s)

- Name, and one line: "PollingTool is a live polling app. A host asks a question, the room votes from their phones, and every screen updates instantly."
- Show the live URL in the address bar.

## 2. Demo (90s)

1. **Create** (15s). Log in, click New poll, type a question and three options, pick a 2-minute countdown, create.
2. **Present** (15s). Open the presenter view. Point at the QR code: "Voters scan this. No account needed."
3. **Vote live** (30s). Scan with the phone and vote. The laptop bars move with no refresh, and a star lights up for each person watching. Vote again from a second browser to show the leader changing.
4. **Reveal and Read the Room** (30s). Open the reveal poll. On the phone, vote, then guess what the room will pick. Show that the laptop sees only the total. Close the poll: the winner appears, the phone says whether you read the room, and the room's accuracy shows.

## 3. The hardest problem (60s)

Pick the one you actually struggled with, and tell it as problem → what you tried → what worked.

- **Option A: keeping Redis and MongoDB in step on a vote.** Redis gives speed, MongoDB keeps the record. A vote touches both, and either write can fail. A Lua script does the duplicate check and the count in one atomic step. If the MongoDB write fails, the Redis count is undone. A unique index catches any duplicate that slips through.
- **Option B: cookies and the WebSocket in production.** The frontend and the API are on different domains, so the cookies would have been third-party and blocked. A Vercel rewrite makes `/api` same-origin. Vercel rewrites don't carry WebSockets, so the socket goes direct to the API. It carries no identity, only public updates, and the server checks its `Origin` header.

## 4. How AI tools were used (45s)

Say this in your own words. Be specific and honest.

- Which tools you used, and for what (planning, code, review, design, docs).
- One place where it clearly helped, with a concrete example.
- One place where it got in the way or was wrong, and how you caught it (a failing test, a review, trying it in the browser).
- What you checked yourself before trusting it.

## 5. Close (15s)

- "The code, the tests and the design decisions are in the README." Show the GitHub repo for a second.
- Thank the reviewers.
