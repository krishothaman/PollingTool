---
version: 1
slug: "frontend-src-pages-pollpage-tsx"
primary_target: "frontend/src/pages/PollPage.tsx"
related_targets: ["frontend/src/pages/PresentPage.tsx"]
---

## Scope

- **Surface:** `/p/:id` poll page (voter + owner) and `/p/:id/present` presenter view.
- **Mode:** Operate (the visitor completes a task: vote, then watch).
- **Audience:** voters arriving from a QR code or link on a phone, and the signed-in owner on a laptop.
- **Task:** cast one vote (plus an optional room guess in Read the Room polls), then watch results land live.
- **Constraints:** no account needed to vote; reveal polls hide per-option counts until close; all copy original; no emoji icons; works at 375px.

## Direction contract

seed: seed:e8409210dfa4ee81 (surface roll, user chose "The watching sky", code-led)

**THESIS:** the poll card rests in the dusk hills and the audience is the sky above it: every viewer is a star. It refuses the category default of a flat white card with bars on a grey page.

**OWN-WORLD:** the landing's dusk gradient, layered hill ridges and grain; one #0c0b0c/92% panel with a white/14% hairline and 18px radius; Schibsted Grotesk; rose #e8a6b6 only for live state, your vote and the leader; tabular numbers everywhere a count changes.

**STORY:** voter lands, sees how many people are here, taps an option (and guesses the room on Read the Room polls), watches their row fill into a bar among everyone else's. Owner sees the same page plus share, close, delete and presenter controls.

**FIRST VIEWPORT:** top strip with logo left and Live pill + countdown right; the sky band holds one star per viewer with "N watching" centred under it; the panel sits over the ridges with the question at 30px, a vote count line, and 52px option rows that fill into result bars after voting.

**SIGNATURE:** stars are presence: a star appears when someone joins, fades when they leave, and a star briefly glows when a vote lands. The panel rests on the ridges, in front of them; nothing decorative covers it.

**FINISH:** responsive to 375px (sky shortens, panel full width), every state built (loading, not found, closed, reveal hidden, reveal result, deleted, reconnecting, vote errors), reduced motion respected.
