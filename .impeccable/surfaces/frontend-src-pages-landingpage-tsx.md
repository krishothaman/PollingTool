---
version: 1
slug: "frontend-src-pages-landingpage-tsx"
primary_target: "frontend/src/pages/LandingPage.tsx"
related_targets: []
---

## Scope

- **Surface:** `/` landing page.
- **Mode:** Persuade.
- **Audience:** live session hosts (classes, meetups, team calls), people who want a quick poll to share, and internship evaluators.
- **Action:** "Create a poll" (→ `/signup`), with "See how it works" as the secondary action.
- **Belief to leave behind:** votes land on every screen instantly, and Read the Room turns a poll into a guessing game.
- **Proof:** there are no testimonials, logos or numbers. The proof is the product itself, shown working: a simulated, labeled "Demo" poll that animates in the hero.
- **Constraints:**
  - all copy is original (the Fora reference is style only)
  - no invented claims
  - the name comes from `APP_NAME`
  - no eyebrow or kicker labels
  - no emoji as icons
  - code-led (no image generation)

## Direction contract

**THESIS:** a cinematic dusk landscape that the product floats in. The page proves "live" by letting the visitor watch votes land, instead of describing it. It refuses the category default of a centred headline over a flat gradient and a grid of icon cards.

**OWN-WORLD:**
- **Ground:** near-black (#0a0a0a / #000). A dusk sky goes from slate-blue to mauve, with layered SVG hills in plum, mauve and rose, grain and mist.
- **Cards:** #111/#141414 with white/8% hairlines and 18–24px radii.
- **Headlines:** two-tone, white over muted #8a8a8a.
- **Buttons:** pale pill (#ececec on dark ink); ghost secondaries.
- **Type:** Gros Ventre, self-hosted (CC BY 4.0, credited in the footer). One family for the landing and the app.
- **Mockups:** dark app chrome with a sidebar.

**STORY:** see it work → understand live vs. reveal and Read the Room → see that it's built for the room (presenter, QR) → doubts answered → create a poll.

**FIRST VIEWPORT:**
- **Navigation:** a thin nav at the top.
- **Headline block:** centred two-line headline (about 64px on desktop), a two-line muted subline, and the pale "Create a poll" pill with a ghost link beside it.
- **The mockup:** below, an app-window mockup about 860px wide rises out of the hills. Its live poll animates (bars grow, the total ticks, "New leader!" flashes) and it is labeled Demo.
- **The landscape:** the hills overlap the mockup's lower edge.

**FORM:**
- Fora-style dark product landing: hero, an intro statement that brightens on scroll, a tabbed showcase, split feature cards, a free statement, a FAQ with side tabs, a closing landscape CTA, then the footer.
- `seed: none (pinned)`. The owner said: "use the inspiration i have given you. Try to replicate it".

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Memorable moment

The hero poll visibly comes alive: bars race, the total ticks up, and a "New leader!" flash appears. Later in the page, the intro paragraph lights up word by word as you scroll.
