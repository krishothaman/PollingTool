# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Live session hosts.** Teachers, meetup and event hosts, team leads running a meeting. They create a poll, put it on a shared screen or send the link, and the room votes from their phones.
- **Anyone sharing a quick poll.** People who want a fast poll to drop into a group chat or channel, with no presenter or room context.
- **Voters.** Need no account. They open a link or scan a QR code, vote in seconds, and watch the results.
- **Evaluators.** The GUVI/HCL internship reviewers try the live link as if they were a host and voter, and read the code. Interviewers later ask the owner to explain it.

## Product Purpose

A live polling tool. A signed-in creator makes a poll and shares it, the audience votes, and every open screen updates in real time with no refresh. Success means a host gets an honest, instant read of a room, and voters enjoy taking part.

## Positioning

**Read the Room.** In a reveal poll, each voter also predicts which option the room will pick. When the poll closes, the reveal shows each voter whether they read the room, and what share of the room called it. Mainstream tools (Mentimeter, Slido, AhaSlides) only do "vote and watch the bars move".

It is backed by two poll modes:
- **Live:** counts visible to everyone as votes arrive.
- **Reveal:** the server hides per-option counts and predictions until the close; only a live vote total is shown.

## Operating Context

- **The host:** on a laptop, often projecting a presenter view with a QR code.
- **Voters:** on phones, often on one shared Wi-Fi.
- **Sessions:** short (one to thirty minutes), sometimes with a countdown that closes the poll automatically.
- **Evaluators:** open the deployed link on their own devices and try the full flow.

## Capabilities and Constraints

- **Flow:** sign up / log in → create poll (question, 2–6 options, Live or Reveal mode, optional Read the Room in reveal mode, optional countdown of 1, 2, 5, 10 or 30 minutes) → share the link or QR → vote (no account; one vote per device/browser) → live results → close (manual or countdown) → reveal.
- **Extras:**
  - presenter view
  - "👀 N watching" live count
  - "New leader!" flash on live polls
- **Stack (fixed by the brief):** React + TypeScript + Tailwind v4 (Vite) frontend; Go (Gin) backend; MongoDB; Redis.
- **Hosting:** Vercel (frontend) and Render (backend).
- **Not in scope:** quizzes with scores, Q&A, word clouds, analytics or export, editing polls after creation.
- **Product name:** undecided. "PollingTool" is a placeholder held in `APP_NAME` (`frontend/src/config.ts`).

## Brand Commitments

- The name is not final; every surface reads it from `APP_NAME`.
- Fixed copy strings:
  - "Read the Room"
  - "What will the room pick?"
  - "You read the room ✓"
  - "The room surprised you ✗"
  - "{N}% of the room called it"
  - "{N} votes in"
  - "👀 {N} watching"
  - "New leader!"
  - "results reveal at the end"
- The owner's style reference is a dark, cinematic landing page (Fora on Collect UI). It is a style inspiration only: no copied copy, logo or imagery.

## Evidence on Hand

None yet: no users, testimonials, customer logos, usage numbers or press. Future work must not invent any of these.

## Product Principles

1. **Live first.** A vote must visibly land on every screen instantly; everything else is secondary.
2. **One playful twist, not ten.** Read the Room is the signature; resist feature soup.
3. **No friction for voters.** No account, a few taps, and it works on any phone.
4. **Honest by construction.** Hidden means hidden on the server, not just in the UI.
5. **Explainable.** Every part must be simple enough for the owner to explain in an interview.
