---
name: PollingTool
description: Live polls that float in a dusk landscape; the audience is the sky.
colors:
  night: "#030303"
  base: "#0a0a0a"
  surface: "#141414"
  raised: "#1c1c1d"
  sidebar: "#0b0a0b"
  scene-panel: "#0c0b0c"
  line: "rgb(255 255 255 / 0.08)"
  line-strong: "rgb(255 255 255 / 0.14)"
  ink: "#f5f5f5"
  soft: "#c9c6c8"
  muted: "#8a8a8a"
  dim: "#4a4749"
  pill: "#ececec"
  pill-ink: "#0d0b0c"
  rose: "#e8a6b6"
  rose-deep: "#b8687d"
  on-rose: "#120b0f"
  leader-from: "#7e3f53"
  leader-to: "#b4657b"
  mauve: "#5b4352"
  danger: "#f0908f"
typography:
  display:
    fontFamily: "Gros Ventre, ui-sans-serif, system-ui, sans-serif"
    fontSize: "2.6rem"
    fontWeight: 500
    lineHeight: 1.02
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Gros Ventre, ui-sans-serif, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 500
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Gros Ventre, ui-sans-serif, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 500
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Gros Ventre, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Gros Ventre, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Gros Ventre, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    fontFeature: "tnum"
rounded:
  pill: "9999px"
  panel: "1.5rem"
  scene: "18px"
  control: "12px"
  row: "11px"
  bar: "10px"
  lg: "8px"
spacing:
  unit: "4px"
  control-sm: "36px"
  control-md: "44px"
  option-row: "52px"
  chip: "24px"
  sidebar: "236px"
  scene-max: "520px"
  page-max: "1200px"
components:
  button-primary:
    backgroundColor: "{colors.pill}"
    textColor: "{colors.pill-ink}"
    rounded: "{rounded.pill}"
    height: "{spacing.control-md}"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "#ffffff"
    textColor: "{colors.pill-ink}"
  button-ghost:
    textColor: "{colors.soft}"
    rounded: "{rounded.pill}"
    height: "{spacing.control-md}"
    padding: "0 20px"
  button-quiet:
    textColor: "{colors.soft}"
    rounded: "{rounded.pill}"
  button-danger:
    textColor: "{colors.danger}"
    rounded: "{rounded.pill}"
  input:
    backgroundColor: "rgb(255 255 255 / 0.03)"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    height: "{spacing.control-md}"
    padding: "0 14px"
  chip:
    textColor: "{colors.soft}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "{spacing.chip}"
    padding: "0 10px"
  status-live:
    backgroundColor: "rgb(232 166 182 / 0.10)"
    textColor: "{colors.rose}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "{spacing.chip}"
  vote-option:
    backgroundColor: "rgb(255 255 255 / 0.04)"
    textColor: "{colors.soft}"
    rounded: "{rounded.row}"
    height: "{spacing.option-row}"
    padding: "12px 16px"
  vote-option-selected:
    backgroundColor: "rgb(232 166 182 / 0.10)"
    textColor: "{colors.ink}"
    rounded: "{rounded.row}"
  scene-panel:
    backgroundColor: "rgb(12 11 12 / 0.92)"
    textColor: "{colors.ink}"
    rounded: "{rounded.scene}"
---

# Design System: PollingTool

## Overview

**Creative North Star: "The Audience Is the Sky"**

A near-black product that steps outside at dusk for the moments people share. The public and audience-facing screens (landing, sign in/up, the voter poll page, the reveal, the presenter view, error and 404) sit in a dusk landscape: a slate-to-mauve sky gradient, layered SVG ridges in plum, mauve and rose, a grain overlay, and on the poll page one star per viewer. The poll panel rests on the ridges, in front of them.

The working screens where a signed-in owner manages polls (dashboard, new poll) stay plain night inside a sidebar shell. No landscape, no stars. Calm tooling, then a scene when the room shows up.

**Key Characteristics:**
- Near-black ground (`night` #030303), hairline borders in white at 8% and 14%, tonal layering instead of shadows on working screens.
- One self-hosted sans (Gros Ventre, Regular 400 and Semibold for 500 to 600), set mostly at weight 500 with negative tracking on headings.
- A pale pill primary button; everything else is ghost or quiet.
- Rose (#e8a6b6) is a signal, never a fill or generic emphasis.
- Every number that changes is tabular.

## Colors

Tokens live in `frontend/src/index.css` under `@theme` and surface as Tailwind utilities (`bg-night`, `text-soft`, `border-line-strong`, `bg-rose/10`). Use them; do not add raw hex for neutrals.

### Primary
- **Dusk Rose** (`rose` #e8a6b6): live state (Live pill, pulsing live dot), your own vote ("your vote" label, rose border on your result row, selected option), your own star, the leader marker, and the global focus ring. `rose-deep` (#b8687d) and the leader bar gradient (`leader-from` #7e3f53 to `leader-to` #b4657b) are its darker forms for filled bars. Text on a rose fill is `on-rose` #120b0f.

### Neutral
- **Night** (`night` #030303): body background everywhere.
- **Base / Surface / Raised** (#0a0a0a, #141414, #1c1c1d): stepped tonal layers for cards and mockups. The shell sidebar is `#0b0a0b`; scene panels are `#0c0b0c` at 92% with a light backdrop blur.
- **Ink / Soft / Muted / Dim** (#f5f5f5, #c9c6c8, #8a8a8a, #4a4749): text from primary to disabled. Soft is default body and secondary button text; muted is helper text and the second line of two-tone headlines.
- **Pale Pill** (`pill` #ececec on `pill-ink` #0d0b0c): the primary button only.
- **Mauve** (#5b4352): user avatar disc in the shell; it is also the landscape's midtone.
- **Danger** (#f0908f): errors and destructive buttons, used at 30% border and 7 to 8% fill.

### Landscape palette
The sky is `linear-gradient(180deg, #121417 0%, #1c1e23 30%, #352d38 56%, #5f4452 80%, #2b1e26 100%)`. Ridge fills come from `components/landing/Hills.tsx` (valley and dunes variants) and fade into `night` at the bottom. These colors belong to the landscape components; do not reuse them for UI.

### Named Rules
**The Rose Means You Rule.** Rose marks live state, your own vote or star, the leader, and keyboard focus. It also marks small "on" or "done" signals: a switch that is on, the Copied tick, and the read-the-room spark in the new-poll preview. If an element is rose, a viewer should be able to say which of those it is.

## Typography

**Font:** Gros Ventre by Dimitri Antonov / Blue Curve Designstudio (CC BY 4.0, credit in the landing footer). Self-hosted TTF in `src/assets/fonts`: Regular for 400, Semibold for 500 to 600. Fallback `ui-sans-serif, system-ui`. One family for everything.

### Hierarchy
- **Display** (500, 2.6rem / 3.6rem / 4.4rem, line-height 1.02, -0.045em): landing hero only. Landing section statements run larger (up to 7 to 9rem for the numeric statement).
- **Headline** (500, 26px / 30px, -0.03em): working-screen page titles in the shell.
- **Title** (500, 24px / 28px, -0.025em): scene panel questions and messages; the voter question runs 24 to 30px with line-height 1.2.
- **Body** (400, 15px): inputs and vote options (16px from sm). Paragraph copy 13.5 to 14.5px, `leading-relaxed`, in `muted`.
- **Label** (500, 12 to 13.5px): chips, field labels, meta lines, counts.

Sizes are written as arbitrary Tailwind values (`text-[13.5px]`); stay within the steps above.

### Named Rules
**The Tabular Count Rule.** Any number that can change (votes, percentages, viewers, countdowns) uses `.tabular` or the `Digits` component so columns never jitter.

**The Two-Tone Headline Rule.** Landing section headings pair an ink line with a muted second line (`components/landing/ui.tsx`). No eyebrows or uppercase kickers above headings.

## Layout

- Breakpoints are Tailwind defaults (sm 640, md 768, lg 1024, xl 1280). The shell switches at `md`.
- **Working screens** (`AppShell`): a 236px sticky sidebar (`bg-[#0b0a0b]`, right hairline) with logo, nav and a My polls list carrying live dots; below `md` it becomes a sticky 56px top bar at `bg-night/85` with blur. A faint mauve radial glow sits at the top of the content column.
- **Scene screens**: a 64px top strip (`SceneTop`, max 1200px) with logo left and status right; the panel column is max 520px for messages and wider for the poll. `SceneMessage` is the shared error/404/empty layout.
- Density: 4px Tailwind spacing. Controls are 36px (sm) or 44px (md) tall; vote options are at least 52px; chips 24px.

## Elevation & Depth

Working screens are flat: separation is tonal layering plus hairlines. The one exception is the new-poll preview card: it shows what voters will see, so it wears the scene drop like a real scene panel.

### Shadow Vocabulary
- **Scene drop** (`0 50px 120px -30px rgba(0,0,0,.85), 0 12px 30px -12px rgba(0,0,0,.6)`): scene panels floating over the landscape (`scenePanelClass`) and the new-poll preview card. Landing mockups use a lighter version.
- **Rose under-glow** (`inset 0 -1px 0 rgba(0,0,0,.12), 0 8px 24px -12px rgba(232,166,182,.45)`): the pale pill primary button.
- **Focus halo** (`0 0 0 3px rgba(232,166,182,.14)`): focused inputs.
- **Star glow**: your star carries a soft rose halo; any star briefly blooms (`star-glow`, 1.6s) when a vote lands.

### Named Rules
**The Resting Panel Rule.** A scene panel sits inside `RidgeStage`, in front of a full-bleed `Foliage` landscape, so the panel rests on the ridges without anything covering it. Decoration never overlaps the task: no ridge, star or glow may cover a control or a line of copy at any viewport, including a 1280x720 laptop.

## Shapes

Round and soft. Buttons, chips, status pills, segmented controls and switches are full pills. Inputs are 12px, vote option rows 11px with 10px bar fills inside, scene panels 18px, larger landing cards 1.5rem (`rounded-panel`). The landscape ridges are the only organic shapes.

## Components

### Buttons
`components/ui/Button.tsx` (`Button`, `ButtonLink`, `buttonClass`). Pills, weight 500, 13px at sm (36px) and 14px at md (44px), press nudges 1px down.
- **Primary:** pale pill with rose under-glow; hover goes pure white. One per view.
- **Ghost:** `line-strong` border, soft text; hover brightens border and text.
- **Quiet:** text only, hover fills white at 6%.
- **Danger:** danger text with 30% danger border, 8% fill on hover.
- `loading` swaps in the inline `Spinner` and sets `aria-busy`.

### Chips and status
`components/ui/Pill.tsx`. `Chip`: 24px tabular pill with hairline border. `StatusPill`: open is the rose Live pill with a pulsing dot; closed is a neutral fill with a lock icon. `ModePill` marks Reveal polls with an eye-off icon on a strong hairline.

### Inputs
`components/ui/Field.tsx` (`controlClass`). 44px, 12px radius, white 3% fill, `line-strong` border, 15px ink text. Focus: rose 60% border plus a 3px rose halo (outline suppressed). Invalid: danger border, message below with icon. Labels 13.5px soft, hints 12.5px muted.

### Segmented control and switch
`components/ui/Choice.tsx`. Segmented is a pill track with the active segment at white 10% fill and ink text. Switch is a 42px pill track with an ink knob on the house easing.

### Vote option and result bars
`components/poll/VoteForm.tsx`, `ResultBars.tsx`. Options are 52px rows: white 4% fill, white 9% border; selected goes rose border and 10% rose fill with a filled rose check. After voting, rows become bars: the leader fills with the `leader-from` to `leader-to` gradient, others white 12%; widths ease over 900ms. Your row gets a rose border and a "your vote" label; a leader change flashes an ink tag (`anim-flash`).

### Star sky (signature)
`components/poll/StarSky.tsx`. One star per viewer above the panel; stars twinkle, appear on join, fade on leave, glow on a landed vote. Your star is larger (9px) and rose. "N watching" sits centered beneath in title type.

### Scene panel and message
`components/poll/PollScene.tsx`: `PollBackdrop` (sky, ridges, grain, fade to night), `RidgeStage`, `SceneTop`, `scenePanelClass`, `SceneMessage`. Reuse these for any new audience-facing state instead of building a new backdrop.

### Motion
One easing, `--ease-out-expo` `cubic-bezier(0.16, 1, 0.3, 1)`. Keyframe classes: `anim-rise` (1.2s), `anim-fade-up` (0.8s), `anim-panel` (0.6s), `anim-flash` (1.7s), `live-dot` (2s loop), `star-on`, `star-glow`. Every one is switched off under `prefers-reduced-motion`, which also collapses transitions; any new animation class must be added to that block.

## Do's and Don'ts

### Do:
- **Do** put the dusk landscape only on landing, auth, the poll/voter page, reveal, presenter, and error/404 screens.
- **Do** keep dashboard and new-poll on plain `night` inside `AppShell`.
- **Do** use rose only for live state, your own vote or star, the leader, focus, and small on/done signals.
- **Do** use `.tabular` or `Digits` on every changing number.
- **Do** build buttons through `buttonClass` and fields through `controlClass`.
- **Do** add every new keyframe class to the reduced-motion block in `index.css`.

### Don't:
- **Don't** put ridges, sky gradient, grain or stars on working screens.
- **Don't** use rose for large fills, backgrounds, or generic emphasis.
- **Don't** add a second primary button or a colored primary.
- **Don't** add eyebrows or uppercase kickers above headings.
- **Don't** add a second typeface or a system display face.
- **Don't** add drop shadows to working-screen cards (the new-poll preview is the one exception); use tonal layers and hairlines.
