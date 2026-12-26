# NutriTrack Design System — v4 (MASTER)

> Source of truth for all UI styling. **v4 has two modes and four accents**: Light (default) and a
> neutral Dark, each with Lime (default), Blue, Purple or Orange. The user picks them per device on the
> Customize page (§1b); any mode works with any accent. §1 is **Light + Lime**, the `:root` default.
> Earlier versions are archived and are references only: `MASTER-v3-dark-lime.md` (v3.2 dark lime,
> where the shared building blocks, motion rules and contrast floor below were introduced; its green
> dark theme is *not* today's dark mode), `MASTER-v2-light-olive.md`, `MASTER-v1-dark-navy.md`.
> **Style:** clean and minimal on a light grey canvas, white cards with soft shadows, near-black type
> and big bold numbers, generous roundness, lime as the fill accent with dark text on it.
> Tokens live in `frontend/src/index.css`; `frontend/src/styles/colors.ts` names (as `var(--token)`)
> the ones charts need.

---

## 1. Palette

### Surfaces
| Token | Value | Use |
|---|---|---|
| `--bg` | `#E9E9EE` | Canvas — light grey, clearly darker than white so cards lift off it |
| `--surface` / `--card-bg` | `#FFFFFF` | Cards, sheets, menus, fields placed directly on the canvas |
| `--surface-2` | `#F2F2F5` | Inputs, chips, secondary buttons (inside white containers) |
| `--surface-3` | `#E5E5EA` | Pressed fills, handles, stepper buttons |
| `--border` | `rgba(17, 18, 20, 0.08)` | Hairlines |
| `--border-strong` | `rgba(17, 18, 20, 0.16)` | Hover borders, float-tier edges, skeleton lines |

### Text
| Token | Value | Use |
|---|---|---|
| `--text` | `#111214` | Primary text and key numbers (near-black) |
| `--muted` | `#575B63` | Secondary text, labels, idle nav (≥ 6.5:1 on white) |
| `--text-dim` | `#8B9099` | **Placeholders and disabled states only** — never real text (≈3:1) |

### Accent — lime as a FILL, olive as INK
| Token | Value | Use |
|---|---|---|
| `--accent` | `#A3E635` | **Fill only:** + button, primary buttons, selected day, active tab, progress fills, toast strip, camera frame |
| `--accent-cta` / `--accent-press` | `#84CC16` / `#65A30D` | Primary hover / pressed fills |
| `--accent-disabled` | `#E3E8D6` | Disabled primary fill (label turns `--muted`) |
| `--accent-soft` | `rgba(132, 204, 22, 0.16)` | Lime tint behind ink (selected toggles, accent chip, meal thumb, focus ring) |
| `--on-accent` | `#1A2E05` | Text/icons **on** a lime fill (≈11:1). Never white on lime. |
| `--on-accent-soft` | `rgba(26, 46, 5, 0.12)` | Badges sitting on a lime fill |
| `--accent-ink` | `#3F6212` | Every accent **text, icon, outline and border** (active nav, links, "Show macros", focus rings) — 7.6:1 on white |
| `--shadow-accent` | `0 6px 16px rgba(101, 163, 13, 0.30)` | Soft lime shadow under lime fills (+ button, shutter) |

Rule: `background` uses `--accent`; `color`, `stroke`, `outline` and `border` use `--accent-ink`
(exception: a border that matches its own lime fill).

### Macros
| Role | Protein | Carbs | Fat | Fiber |
|---|---|---|---|---|
| Hue (rings, swatches) `--macro-*` | `#F43F5E` | `#F59E0B` | `#14B8A6` | `#A855F7` |
| Ink (chip text, icons) `--macro-*-ink` | `#BE123C` | `#92400E` | `#0F766E` | — |
| Tint (chip/thumb bg) `--macro-*-soft` | rose 12% | amber 14% | teal 13% | — |

Chips layer their tint over an opaque `--surface`, so their contrast never depends on what's behind.

### States & data
| Token | Value | Note |
|---|---|---|
| `--success` | `#15803D` | Text-safe green (≠ lime accent) |
| `--warning` | `#B45309` | Surplus / over goal |
| `--error` | `#B91C1C` | Errors, destructive |
| `--danger-soft` | `rgba(185, 28, 28, 0.08)` | Destructive hover tint; RIR 0 |
| `--warning-soft` | `rgba(180, 83, 9, 0.08)` | Tint behind `--warning` text (RIR 1–2) |
| `--success-soft` | `rgba(21, 128, 61, 0.08)` | Tint behind `--success` text (RIR 3+) |
| `--water` | `#0EA5E9` | Water fill |
| `--ring-track` | `rgba(17, 18, 20, 0.07)` | Empty ring/bar track |
| `--scrim` | `rgba(17, 18, 20, 0.32)` | Behind sheets and the + menu |

### Charts (`styles/colors.ts`)
`colors.ts` holds `var(--token)` strings: SVG presentation attributes (`fill`, `stroke`) and inline
styles resolve `var()`, and recharts passes colour strings through untouched, so rings and charts
follow the theme with no JS. Values (Light + Lime):
- Ring arcs (hero, weekly ring): `--accent-ring` `#84CC16` — one step deeper than the fill so the
  stroke holds up on white. Macro rings: the macro hues.
- Weight trend line: `--accent-line` `#4D7C0F` (data line ≥ 3:1 on white); target dashed `muted`;
  dots filled `--surface`.
- Weekly bars: `--chart-bar-deficit` `#16A34A` / `--chart-bar-surplus` `#D97706` (graphics ≥ 3:1).
- Axis text `muted`, `--chart-grid` / `--ring-track` `rgba(17,18,20,0.07)`, `--chart-cursor` and
  `--chart-bar-track` `rgba(17,18,20,0.04)`, tooltip `--glass-float-bg` with `--tooltip-shadow`.

---

## 1b. Themes — mode × accent

`styles/theme.ts` sets `data-theme="light|dark"` and `data-accent="lime|blue|purple|orange"` on
`<html>` (System resolves to light/dark from `prefers-color-scheme`, live); a pre-paint script in
`public/index.html` does the same before the CSS loads. `index.css` overrides **tokens only**, in
`html[data-accent]`, `html[data-theme="dark"]` and `html[data-theme="dark"][data-accent]` blocks.
Components never carry per-theme styles.

**Accent family** — every accent defines all of: `--accent` (fill), `--accent-cta` (hover),
`--accent-press`, `--accent-disabled`, `--accent-soft` (tint behind ink), `--on-accent` (text on the
fill), `--on-accent-soft` (badge on the fill), `--accent-ink` (text, icons, borders),
`--shadow-accent`, `--accent-ring`, `--accent-line`, plus a `--swatch-*` for the Customize page.

| Token | L Lime | L Blue | L Purple | L Orange | D Lime | D Blue | D Purple | D Orange |
|---|---|---|---|---|---|---|---|---|
| `--accent` | `#A3E635` | `#2563EB` | `#7C3AED` | `#FB923C` | `#A3E635` | `#60A5FA` | `#A78BFA` | `#FB923C` |
| `--accent-cta` | `#84CC16` | `#1D4ED8` | `#6D28D9` | `#F97316` | `#BEF264` | `#93C5FD` | `#C4B5FD` | `#FDBA74` |
| `--accent-press` | `#65A30D` | `#1E40AF` | `#5B21B6` | `#EA580C` | `#84CC16` | `#3B82F6` | `#8B5CF6` | `#F97316` |
| `--accent-disabled` | `#E3E8D6` | `#DDE3EE` | `#E5DFF0` | `#F0E3D8` | `#2E3424` | `#252C38` | `#2C2838` | `#382C24` |
| `--on-accent` | `#1A2E05` | `#FFFFFF` | `#FFFFFF` | `#2A1003` | `#1A2E05` | `#0B1A33` | `#140630` | `#2A1003` |
| `--on-accent-soft` | ink 12% | black 20% | black 20% | ink 12% | ink 14% | ink 14% | ink 14% | ink 14% |
| `--accent-ink` | `#3F6212` | `#1D4ED8` | `#6D28D9` | `#9A3412` | `#A3E635` | `#93C5FD` | `#C4B5FD` | `#FDBA74` |
| `--accent-ring` | `#84CC16` | `#2563EB` | `#7C3AED` | `#EA580C` | = accent | = accent | = accent | = accent |
| `--accent-line` | `#4D7C0F` | `#1D4ED8` | `#6D28D9` | `#C2410C` | = accent | = accent | = accent | = accent |

Blue and Purple fills are deep in light mode, so text on them is white; `--on-accent-soft` then
*darkens* the fill (black 20%) so a white badge stays ≥ 4.5:1. Every other fill takes dark text.

**Dark mode** — neutral surfaces (no green cast), cards lighter than the canvas, floats lighter still:

| Token | Dark | Token | Dark |
|---|---|---|---|
| `--bg` | `#0E0F12` | `--text` | `#F2F3F5` |
| `--surface` / `--card-bg` / `--glass-bg` | `#1A1B1F` | `--muted` | `#A1A5AE` |
| `--surface-2` | `#25272C` | `--text-dim` | `#6E737C` |
| `--surface-3` | `#30323A` | `--border` / `--border-strong` | white 8% / 16% |
| `--glass-inset-bg` | `#141518` | `--glass-border` | white 6% |
| `--glass-float-bg` | `#222328` | `--ring-track`, `--chart-grid` | white 8% |
| `--glass-nav-bg` / `--glass-bg-solid` | `#1A1B1F` 72% / 96% | `--chart-cursor`, `--chart-bar-track` | white 5% |
| `--scrim` | black 60% | `--danger-soft` | red 12% |
| `--warning-soft` | amber 12% | `--success-soft` | green 12% |

- Shadows are black and kept low: floats lift by their lighter fill. `--shadow-raised` stays soft
  (`0 2px 6px` 20% + `0 12px 28px` 24%), so a toast's shadow doesn't dim the accent fill below it.
- Fixed-meaning colours, brightened for dark (never follow the accent): success `#4ADE80`,
  warning `#FBBF24`, error `#F87171`, water `#38BDF8`; macro hues protein `#FB7185`, carbs `#FBBF24`,
  fat `#2DD4BF`, fiber `#C084FC` (ink = hue, tints 16%); bars deficit `#22C55E` / surplus `#F59E0B`.
- `color-scheme: dark`; `theme-color` follows `--bg`. `manifest.json` (static) stays light.
- Known near-hues: Blue sits near water, Purple near fiber, Orange near carbs/surplus. The fixed
  colours keep their meaning; the accent picks a distinct shade.

---

## 2. Typography, shape, elevation

- **Font:** Inter (Google Fonts, weights 400–800) for headings, body and numbers
  (`--font-head` = `--font-body`).
- **Big bold numbers:** hero number `--text-display` 3.2rem at weight 800 with
  `--tracking-display` (-0.035em); ring/macro/preview numbers weight 800 with `--tracking-tight`
  (-0.02em); headings use `--tracking-tight`. `tabular-nums` for figures.
- **Type scale:** `--text-xs .72` · `--text-sm .85` · `--text-base .95` · `--text-md 1.1` ·
  `--text-lg 1.3` · `--text-xl 1.75` · `--text-display 3.2` (rem). Form controls `--text-input`
  1rem (never below 16px: iOS zooms on focus).
- **Radii (generous):** `--r-control` 14 (inputs, chips) · `--r-card` 22 · `--r-raised` 28 (hero) ·
  `--r-sheet` 32 · `--r-pill`. **Buttons are pills**; icon buttons are circles.
- **Elevation (soft, low):** `--shadow-card` `0 1px 2px rgba(17,18,20,.04), 0 8px 24px rgba(17,18,20,.06)` ·
  `--shadow-raised` `0 2px 6px …/.06, 0 16px 40px …/.12` · `--shadow-sheet` `0 -8px 32px …/.12` ·
  `--shadow-nav` a 1px hairline.
- **Spacing:** `--space-*` 4/8/12/16/24/32 for padding/margin/gap. Allowed literals: optical
  micro-spacing ≤ 5px inside chips/steppers/badges, negative optical offsets, fluid `clamp()` gutters.
- `color-scheme` follows the mode; browser chrome (`theme-color`) = `--bg` of the active mode
  (manifest colours are static and light).

---

## 3. Surface tiers

| Tier | Class / surface | Treatment |
|---|---|---|
| Card | `.glass` | `--glass-bg` white + `--glass-border` hairline + `--shadow-card`. Solid, **no blur**. |
| Inset | `.glass-inset` | `--glass-inset-bg` `#F7F7F9` — a recessed well *inside* a card or sheet (History day detail, picker items, preview). |
| Float | `.glass-float` | `--glass-float-bg` white + `--border-strong` + `--shadow-raised`, no blur. `<ActionMenu>`, the + menu, `<Sheet>` (upward `--shadow-sheet`, no bottom border), toasts, chart tooltips. |
| Nav | `.bottomnav` | **The only blurred surface:** `--glass-nav-bg` (white 72%) + `blur(var(--glass-blur))` 10px; `--glass-bg-solid` (white 96%) without `backdrop-filter`. |

Doubled selectors (`.glass.glass` …) beat component backgrounds regardless of bundle order;
radius/padding stay with the component. The canvas is flat: no gradient, no glow layers.

Context rules:
- Fields and secondary/destructive buttons that sit **directly on the canvas** (Saved foods search,
  today's weight, Log out) use a white fill — the grey control fill would match the canvas.
- Skeleton blocks are white card shapes on the canvas and grey (`--surface-2`) inside white
  containers (`.glass`, `.sheet`).

---

## 4. Shared building blocks — use these, never a per-screen copy

- **Buttons** — `.btn` + `.btn-primary` (lime fill, dark text) / `.btn-secondary` / `.btn-danger` (red text) /
  `.btn-danger-fill` (red fill, only for the last step of something that can't be undone),
  optional `.btn-sm` / `.btn-block` / `.btn-icon`. Press-compress, focus ring in `--accent-ink`,
  hover gated to `(hover: hover)`. `.btn-strong` (filled with the text colour) is the main action inside a
  card on a screen that already has an accent one; `.btn-dashed` ends a list with "+ Add …". Toggles: `.btn-secondary` + `aria-pressed="true"`. Waiting on the
  server: `.btn-loading` + `disabled` + `aria-busy` (transform-only spinner). Only `transform` is
  transitioned.
- **Form fields** — `.field` > `.field-label` + `.input` (`.input-sm` next to `.btn-sm`), errors as
  `<p class="form-error" role="alert">`. Focus = ink border + soft lime ring; `aria-invalid="true"`
  gives the error border.
- **Bottom sheet** — `<Sheet title ariaLabel onClose>` (`components/sheet/`); `<ConfirmSheet>` on top of it for
  "are you sure?".
- **Page layout** — `<PageHead title subtitle backTo>` (back arrow + title + optional button), `.page-stack`
  (cards one under the other), `.panel` + `.panel-title` (card with a heading), `.sticky-action` (the page's
  main button, kept just above the nav), `.load-error` + `.hint` (failed load with a retry).
- **Choices** — `.segmented` (pill track, `aria-pressed` marks the selected one; scrolls sideways when full),
  `<Switch checked label onChange>` for on/off.
- **Loading** — `<Skeleton shape="line|block|circle">` in `<SkeletonGroup label>`; opacity-only pulse.
- **Lists & chips** — `.card-list` + `.stagger`; `.chip` + `.chip-accent` / `-protein` / `-carbs` /
  `-fat` / `-burn`.
- **Card actions** — `<ActionMenu label items busy>`: "⋯" trigger, float-tier menu, WAI-ARIA menu
  keyboard pattern, focus returns to the trigger, opens upward near the nav.
- **Entrances** — `.rise-in`, `.stagger` (cascade capped at the 8th child), `.fade-in` (opacity only).
- **Toasts with an action** — `toastBus.show({ …, action: { label, onAction }, durationMs })` renders
  a `.btn-sm` (e.g. "Undo" after adding water, 5s) that runs the action and dismisses.

---

## 5. Motion

- Tokens: `--ease-out` / `--ease-in` / `--ease-spring` / `--ease-in-out`; `--dur-fast` 150,
  `--dur-base` 200, `--dur-slow` 250, `--dur-press` 50, `--dur-sweep` 550, `--dur-pulse` 1100,
  `--stagger` 40ms.
- **Transform/opacity only.** Entrance keyframes never use `animation-fill-mode: forwards/both` — a
  held `transform` on an ancestor captures `position: fixed` children.
- Page transition: `Main` keys a wrapper by pathname with `.fade-in`.
- **Allowed exception:** the shared `Ring` sweeps by transitioning `stroke-dashoffset`
  (`--dur-sweep`, `--ease-out`) — a small SVG arc, once per value change.
- Charts: recharts animates in JS; `chartTheme.animation` mirrors `--dur-sweep` / `--ease-out` and
  turns animation off under `prefers-reduced-motion` (the CSS kill-switch can't reach it).

---

## 6. Contrast & verification

- Text ≥ 4.5:1 everywhere (3:1 for large text) **in every mode × accent**; data graphics ≥ 3:1.
- The fill is never text: text/icons on it use `--on-accent`; accent text uses `--accent-ink`.
- `--text-dim` is for placeholders/disabled only.
- **Verified** with `tools/ui-check/audit.mjs` (`jobs/audit.json`, 64 screen states at 375 and
  412px — every route, the + menu, all logging sheets, a toast, the report panel, the crash screen),
  run in all eight combinations with `THEME=light|dark ACCENT=lime|blue|purple|orange`. Lowest text
  contrast per combination: Light Lime 4.76, Blue 4.73, Purple 4.72, Orange 4.72; Dark Lime 4.92,
  Blue 4.68, Purple 4.81, Orange 4.92 (Dark Orange's final run covered 23 of the 64 states, toast
  included; its earlier full run, before the toast-shadow fix, failed only that toast).
  One known false positive: on Home scrolled 700px the bottom 1–2px of a meal subtotal's text box
  touches the raised + button, and the audit samples the button's fill; the glyphs sit on the card.
  Blurred layers = 1 (the nav) on every in-app screen, 0 on auth, onboarding and the crash screen.
  Re-run it in every combination after any colour change.

## 7. Anti-patterns (do not)
- The accent fill as text or icon colour (use `--accent-ink`); white text on lime/orange.
- Per-component dark or accent styles; literal colours in `colors.ts` (use `var(--token)`).
- Macro, water or state colours that change with the accent.
- Grey controls directly on the grey canvas; white skeletons inside white cards.
- Blur on anything but the nav; heavy dark shadows; gradients or glows behind content.
- Hex/rgb/ms literals outside `index.css` and the `colors.ts` mirror; layout-property animation.
