# Theme authoring guide

How to build a theme pack for Folium: a whole look (colours, cards, background, motion, fonts) in one folder. Everything a pack can change and every rule it must follow is on this page. You shouldn't need to read the rest of the codebase. The product vision is in [development/Themes.md](development/Themes.md); the reasoning is in [decisions/frontend.md](decisions/frontend.md) ("Themes are packs").

**Contents**

1. [The short version](#1-the-short-version)
2. [How it works](#2-how-it-works)
3. [Make a pack, step by step](#3-make-a-pack-step-by-step)
4. [Token contract](#4-token-contract)
5. [Skinnable parts](#5-skinnable-parts)
6. [Backgrounds](#6-backgrounds)
7. [Effects](#7-effects)
8. [Fonts](#8-fonts)
9. [Light, dark and the user's other settings](#9-light-dark-and-the-users-other-settings)
10. [Motion rules](#10-motion-rules)
11. [Phones and performance](#11-phones-and-performance)
12. [Readability and accessibility](#12-readability-and-accessibility)
13. [What a pack must never do](#13-what-a-pack-must-never-do)
14. [Checking a pack](#14-checking-a-pack)
15. [Recipes](#15-recipes)
16. [Troubleshooting](#16-troubleshooting)
17. [File reference](#17-file-reference)

---

## 1. The short version

A pack is a folder `src/features/themes/packs/<id>/` with:

| File | Required | What it is |
|---|---|---|
| `manifest.ts` | yes | Name, description, light/dark support, palette mode, browser bar colours, preview swatches, optional effects loader. |
| `theme.css` | yes | The look. Every selector starts with `[data-theme="<id>"]`. It mostly sets **tokens** (CSS custom properties), and may restyle a few **parts**. |
| `effects.tsx` | no | An animated layer (bubbles, fog, glitches) drawn behind the app, loaded only for this pack. |

Then register it in three places: `registry.ts` (manifest), `packs/index.css` (stylesheet), and `src/lib/i18n/id/themes.ts` (the Indonesian name and description).

The app itself never changes for a theme. If you find yourself editing a component to make a theme work, the component is missing a token or hook: add that once (section 5), and document it here.

## 2. How it works

```
user_settings.theme  ──►  themeAttributes()  ──►  <html data-theme="cyberpunk" data-mode="dark"
 { pack, mode,             (features/settings/        data-preset="green" data-font="geist"
   preset, accent,          theme.ts)                  data-density="comfortable" data-motion="full">
   font, density,
   motion }                                                   │
                                                              ▼
                          app/globals.css: base tokens on :root  (colours from --hue, radii, shadows…)
                          packs/<id>/theme.css: [data-theme="<id>"] overrides tokens, restyles parts
                                                              │
                                                              ▼
            components read tokens only ─► .tile (cards) · .panel (sheets, menus, toasts) · controls
                                           · pills · nav · .ambient (background) · <ThemeEffects>
```

- **The server renders the attributes** in the root layout (`app/layout.tsx`), so the first paint already has the user's pack. There is no flash of the default look.
- **Live changes** (Settings, the Themes page) set the same attributes on `<html>` from the browser (`applyTheme` in `settings-form.tsx`). Anything a pack does must work when `data-theme` changes without a reload; CSS does this for free, and `<ThemeEffects>` watches the attribute.
- **Load order:** `globals.css` first, then `packs/index.css` (both imported in `app/layout.tsx`). A pack rule `[data-theme="x"] { --surface-1: … }` has the same specificity as the base `:root` rule and comes later, so it wins.
- **Pack CSS ships to everyone** in the main stylesheet. Keep it small (at most 6 KB gzipped per pack, enforced by a test); images in `url()` only download when their rule matches.
- **Effects JavaScript** is a separate chunk per pack, loaded only when that pack is active and motion is allowed.

## 3. Make a pack, step by step

The example builds a pack called `cyberpunk`. Use a lowercase id with letters, digits and dashes.

### Step 1: the folder and manifest

`src/features/themes/packs/cyberpunk/manifest.ts`:

```ts
import type { ThemeManifest } from "../../manifest";

export const cyberpunkTheme = {
  id: "cyberpunk",
  label: "Cyberpunk", // English name = translation key (step 5)
  description: "Neon pink and cyan on near-black, glowing edges, scanlines.",
  scheme: "dark", // "both" | "dark" | "light". "dark" locks the app to dark mode.
  palette: "custom", // "custom": the pack sets its own colours. "preset": keep the user's colour and accent.
  chrome: { light: "#0b0710", dark: "#0b0710" }, // browser address bar / PWA title bar
  preview: { background: "#0b0710", surface: "#171022", primary: "#ff3ea5", highlight: "#2de2e6" },
  // effects: () => import("./effects"), // only if you add effects.tsx (step 6)
  status: "draft", // "draft" packs are listed only in development; set "ready" to ship
} as const satisfies ThemeManifest;
```

`label` and `description` are `MessageKey`s: TypeScript refuses them until the Indonesian entries exist (step 5).

### Step 2: the stylesheet

`src/features/themes/packs/cyberpunk/theme.css`. Start with tokens; add part rules only where tokens aren't enough.

```css
/* Cyberpunk. Every selector starts with [data-theme="cyberpunk"]; keyframes start with "cyberpunk-". */

[data-theme="cyberpunk"] {
  /* Palette: required for palette: "custom" (section 4.1). Dark-only, so plain oklch values. */
  --surface-0: oklch(0.13 0.03 300);
  --surface-1: oklch(0.18 0.04 300);
  --surface-2: oklch(0.22 0.05 300);
  --foreground: oklch(0.95 0.02 300);
  --muted-foreground: oklch(0.75 0.05 300);
  --primary: oklch(0.72 0.24 350);
  --primary-foreground: oklch(0.13 0.03 300);
  --border: oklch(0.4 0.12 320);
  --ring: oklch(0.85 0.15 195);
  /* …accent, secondary, muted, sidebar: see the token table */

  /* Shape */
  --radius: 0.25rem;
  --tile-radius: 0;
  --pill-radius: 0.25rem;
  --tile-clip: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px);

  /* Cards */
  --tile-border: color-mix(in oklab, var(--primary) 55%, transparent);
  --tile-shadow: none;

  /* Headline font (section 8) */
  --font-display-stack: var(--font-orbitron), ui-sans-serif, system-ui, sans-serif;

  /* Motion: snappier */
  --dur-fast: 120ms;
  --ease-out: cubic-bezier(0.2, 0.9, 0.1, 1);
}

/* Background: a grid scene and a scanline texture (section 6). */
[data-theme="cyberpunk"] .ambient::before {
  inset: 0;
  background:
    linear-gradient(var(--grid-line) 1px, transparent 1px) 0 0 / 40px 40px,
    linear-gradient(90deg, var(--grid-line) 1px, transparent 1px) 0 0 / 40px 40px;
}
[data-theme="cyberpunk"] .ambient::after {
  inset: 0;
  background: repeating-linear-gradient(to bottom, var(--scanline) 0 1px, transparent 1px 3px);
  animation: cyberpunk-flicker 6s steps(1) infinite;
}
[data-theme="cyberpunk"] {
  --grid-line: oklch(0.72 0.24 350 / 0.08);
  --scanline: oklch(0 0 0 / 0.25);
}

@keyframes cyberpunk-flicker {
  0%, 100% { opacity: 1; }
  92% { opacity: 0.85; }
  94% { opacity: 1; }
}
```

Notice that colours only appear in **custom properties** (`--grid-line`, `--scanline`). Real properties (`background`, `border-color`, `box-shadow`) only use `var(...)`, `transparent` or `currentColor`. The linter enforces this (section 14).

### Step 3: register the manifest

`src/features/themes/registry.ts`:

```ts
import { cyberpunkTheme } from "./packs/cyberpunk/manifest";
export const THEMES = [defaultTheme, cyberpunkTheme] as const satisfies readonly ThemeManifest[];
```

This automatically adds `"cyberpunk"` to the `theme.pack` setting (the Zod enum is built from `THEME_PACK_IDS`). No database migration is needed: settings are JSON merged over defaults, and an unknown stored pack falls back to `default`.

### Step 4: import the stylesheet

`src/features/themes/packs/index.css`, one line per pack, **in the same order as `THEMES`**:

```css
@import "./default/theme.css";
@import "./cyberpunk/theme.css";
```

### Step 5: translate the name

`src/lib/i18n/id/themes.ts`, under `// Packs`:

```ts
Cyberpunk: "Cyberpunk",
"Neon pink and cyan on near-black, glowing edges, scanlines.": "Neon merah muda dan sian di atas hitam pekat, tepi berpendar, garis pindai.",
```

### Step 6 (optional): effects, fonts, images

- Effects: section 7. Add `effects.tsx` and the `effects` line in the manifest.
- Fonts: section 8. Declare the font in `src/features/themes/fonts.ts`.
- Images: put them in `public/themes/<id>/` and use `url("/themes/<id>/file.avif")` in `theme.css`.

### Step 7: check it

```sh
bunx vitest run src/features/themes   # registry + pack linter + contrast
bun run typecheck && bunx biome check .
bun dev                               # open /themes: in development it lists packs with an Apply button
```

Then go through the manual checklist in section 14.

## 4. Token contract

Tokens are CSS custom properties declared in `src/app/globals.css`. A pack overrides any of them on `[data-theme="<id>"]`. Components read **only** these (they never hardcode colours, radii or fonts), so changing a token restyles every place that uses it.

**Custom properties resolve where they're declared.** Many tokens are built from others (`--card: var(--surface-1)`), and these are declared on `<html>` alongside your pack's overrides. Overriding `--surface-1` therefore also changes `--card`, `--tile-bg` and so on. You only need to override a derived token when you want it to differ from its source.

### 4.1 Palette

The default palette is computed from two numbers, `--hue` and `--chroma` (set by the user's colour preset), with `light-dark(light, dark)` values that follow the mode. A `palette: "preset"` pack can keep this and just tweak a few tokens. A `palette: "custom"` pack sets its own values; preset and custom accent then don't apply (Settings hides those pickers).

**Required for `palette: "custom"`** (the linter checks they're literal `oklch(...)` or `light-dark(oklch(...), oklch(...))`, and checks contrast):
`--surface-0`, `--surface-1`, `--surface-2`, `--foreground`, `--muted-foreground`, `--primary`, `--primary-foreground`, `--border`, `--ring`.

| Token | Used for | Default |
|---|---|---|
| `--hue`, `--chroma` | Source of the derived palette (preset packs) | from `data-preset` (green 152 / 0.13) |
| `--surface-0` | Page background | warm paper / tinted night |
| `--surface-1` | Cards, controls | one step up |
| `--surface-2` | Raised: popovers, sheets | two steps up |
| `--background` | = `--surface-0` | |
| `--foreground` | Body text | near-black / near-white, tinted |
| `--card`, `--card-foreground` | shadcn names for card colours | `--surface-1`, `--foreground` |
| `--popover`, `--popover-foreground` | Popovers, sheets, menus | `--surface-2`, `--foreground` |
| `--primary`, `--primary-foreground` | Main buttons, active nav icon, links, progress | accent hue |
| `--secondary`, `--secondary-foreground` | Secondary buttons | soft accent |
| `--muted`, `--muted-foreground` | Quiet backgrounds (bars, skeletons); secondary text | |
| `--accent`, `--accent-foreground` | Hover/selected surfaces (not the user's accent colour) | |
| `--destructive`, `--destructive-foreground` | Delete, errors | red |
| `--warning` | Overdue, behind pace, class changes | amber |
| `--money-in`, `--money-out` | Money amounts (in green, out = destructive) | fixed hues |
| `--border`, `--border-soft`, `--input` | Borders: strong (controls), soft (cards, dividers) | |
| `--ring` | Focus rings | accent |
| `--sidebar`, `--sidebar-foreground`, `--sidebar-border`, `--sidebar-active`, `--sidebar-active-foreground` | Desktop sidebar and its active item | translucent paper |
| `--shadow-color`, `--highlight` | Ingredients of the shadows below | |
| `--grain-opacity` | Default pack's grain strength (set by mode) | 0.035 / 0.05 |
| `--load-1` … `--load-4` | Week strip load shading | `--primary` mixed into `--surface-1` |
| `--paper-0..2` | Light-mode paper bases (default palette only) | |

### 4.2 Surfaces: cards and panels

| Token | Used for | Default |
|---|---|---|
| `--app-bg` | `<body>` background (under the ambient layer). May be a gradient. | `var(--background)` |
| `--tile-bg` | Card background. May be a gradient, or translucent for glass. | `var(--surface-1)` |
| `--tile-border` | Card border colour | `var(--border-soft)` |
| `--tile-border-width` | Card border width | `1px` |
| `--tile-shadow` | Card shadow | `var(--shadow-tile)` |
| `--tile-clip` | Card `clip-path` (cut corners). Clips the shadow too. | `none` |
| `--tint-surface`, `--tint-border` | How strongly a course colour tints a card (`.tile-tinted`) | `13%`, `28%` |
| `--panel-bg` | Sheets, menus, toasts, command palette, select popups | `var(--popover)` |
| `--panel-border` | Their border colour | `var(--border-soft)` |
| `--panel-shadow` | Their shadow | `var(--shadow-raised)` |
| `--shadow-tile`, `--shadow-raised` | The two big elevations | soft, hue-tinted |
| `--elevation-xs/sm/md/lg` | Behind Tailwind `shadow-xs/sm/md/lg` (buttons, controls) | Tailwind's defaults |

### 4.3 Shape

| Token | Used for | Default |
|---|---|---|
| `--radius` | Base radius. `rounded-xs/sm/md/lg/xl/2xl/3xl` are computed from it (−8, −4, −2, 0, +4, +6, +14 px, never below 0), and bare `rounded` uses it directly. | `0.625rem` |
| `--tile-radius` | Cards (`.tile`, `rounded-tile`: sheets, dialogs) | `1rem` |
| `--pill-radius` | Pill shapes (`rounded-pill`): read-only status labels (`Pill`, change chips), removable filter chips, progress bars | `9999px` |

`rounded-full` is reserved for **true circles** (dots, avatars, swatches, the add button) and doesn't change with themes. Set `--pill-radius: 0` for a sharp-edged theme.

**Pills are for status only.** Buttons, choice chips, filter selects, inputs and icon badges use `rounded-lg` (`--radius`), so they read as things you can press and stay rectangular under a pack that rounds pills. A pack that wants round chips can still set `--radius`.

### 4.4 Fonts

| Token | Used for | Default |
|---|---|---|
| `--font-app` | Body text. **The user's choice** (Settings → Font: Geist, Inter, system); a pack shouldn't override it. | Geist |
| `--font-display-stack` | Page titles, greeting, card titles, big numbers (`font-display`) | Fraunces |
| `--font-mono-stack` | `font-mono` (quick-add examples, `kbd`) | system mono |

### 4.5 Motion

| Token | Used for | Default |
|---|---|---|
| `--dur-fast`, `--dur-base`, `--dur-enter` | Hover/press, state changes, entrances | 150 / 250 / 500 ms |
| `--ease-out`, `--ease-in-out` | Easing | |
| `--rise` | How far entering content travels (`reveal`). "Subtle" motion sets it to 0. | `10px` |
| `--stagger` | Delay between items in a staggered entrance | `40ms` |

### 4.5b Sizing and wrapping (shared, not per pack)

These live in `globals.css` so every screen shares them. A pack shouldn't override them (the linter blocks layout properties anyway); they're listed so a pack's decoration doesn't fight them.

| Name | What it does |
|---|---|
| `--hit` | The smallest height of anything tappable (buttons, chips, tabs, inputs): `2.25rem` with a mouse, `2.75rem` on touch screens. Components use `min-h-(--hit)`, never a fixed `h-*`, so a long label grows its button instead of leaving it. |
| `auto-grid` | Columns follow the width they're given, not a breakpoint. Set `--col-min` for the narrowest a cell may get (`auto-grid [--col-min:12rem]`). |
| `amount` | An amount of money never splits between "Rp" and the digits; the row around it wraps. |
| `text-figure` | Headline figures (a total) scale with the width, so a large amount never overflows. |
| Base wrapping | A long unbroken word (a course name, a payee, an email) wraps inside its box (`overflow-wrap: break-word`). |
| Text floor | Nothing is set below 12px (`text-xs`). Labels are sentence case, not small capitals. |

### 4.6 Not tokens (on purpose)

- **Course colours and money account/category colours** are user data (`--tint`, `--course`, `--c`, set inline). A pack can't change them, but it controls how strongly they're mixed (`--tint-surface`, `--tint-border`) and the surfaces they sit on.
- **Spacing and density** (`--spacing`) belong to the user's Density setting.
- **Font size scale** stays fixed so layouts never move.

## 5. Skinnable parts

Tokens cover most of a look. When a pack needs more (a decoration, a different hover), it styles one of these stable hooks. **Only these are supported**: anything else (Tailwind class names, DOM structure) can change without notice.

| Part | Hook | Notes |
|---|---|---|
| Cards | `.tile` (also `<Tile>`, `<Card>`, empty states, stat tiles, every bento widget) | `::before` is **yours** (decoration layer; its animations pause with subtle motion and hidden tabs). `::after` is yours too. `position: relative` is already set. |
| Course-tinted cards | `.tile-tinted` | Uses `--tint` (the course colour). |
| Solid tile | `.tile-solid` (with `--solid` and `--on-solid` set inline) | The one focal block on a screen: a flat fill (the Money total in `--primary`; the soonest course in its own colour, from `solidPair()` in `lib/color.ts`, which keeps 4.5:1 between fill and text). Text on it is full strength, never muted. Draw a pack's own edge on `::before`/`::after`. |
| Empty states | `.tile` with `border-dashed`, a `leaf-veins` icon plate and the copy side by side | Left-aligned; the icon plate is `rounded-lg`. |
| Floating surfaces | `.panel` | Sheets, menus, toasts, command palette, dialogs. `::before` is **yours**: base CSS makes it `absolute; inset: 0; z-index: -1; pointer-events: none` inside an isolated panel, so it paints over the panel background and under its content. It's `content: none` until you set `content`. |
| Sheets | `[data-slot="sheet"]` | Bottom sheet on phones, side sheet from `md`. Also has `.panel`. |
| Toasts | `[data-slot="toast"]`, `[data-tone="default\|error"]` | Has `toast-in` as its entrance; a pack may replace the animation. |
| App area | `main[data-area="today\|courses\|tasks\|grades\|money\|settings\|other"]` | Give each area its own treatment instead of one decoration everywhere. |
| Dashboard widget | `[data-widget="<id>"][data-size="hero\|wide\|tall\|small"]` (ids in `features/dashboard/widget-ids.ts`) | Its header: `[data-slot="tile-header"]` (position: relative), `[data-slot="tile-title"]`, `[data-slot="tile-icon"]`, `[data-slot="tile-link"]` ("See all"). |
| Widget label | `[data-slot="tile-label"]` | An empty, `aria-hidden`, absolutely placed span over the widget header. Fill its `::before`/`::after` with decorative text (`content: "SYSTEM / TASKS"`); `aria-hidden` on the host keeps generated text out of screen readers, so don't rely on `content` alt-text syntax. |
| Emphasis | `[data-emphasis="primary"]`, with `data-state` | The one tile that matters most right now (the Today hero: `now`, `next`, `tomorrow`, `deadline`). |
| Logo | `[data-slot="logo"]` (wraps the leaf SVG; `position: relative`, colour = `currentColor`) | To use your own mark: `[data-slot="logo"] > svg { opacity: 0 }` and draw it on `::before` (`background: currentColor; mask: url("/themes/<id>/logo.svg") center / contain no-repeat`). Keep it recognisable at 28px (the sidebar). |
| Loaders | `[data-slot="loader"][data-variant="boot\|nav"]`, `loader-mark` (holds the logo plus five empty `loader-shard` layers with `--i` 0–4, made for building the logo from slices), `loader-bar` (its `::before`/`::after` are free), `loader-track`, `loader-fill` | "boot" is the first screen of a session, shown until the app hydrates; `--boot-hold` (default 200ms) lets it linger after that. "nav" is the curtain over the content area while a new page loads: it exists all the time but shows only under `[data-navigating]` (on `<html>`), raised the moment a half-loaded page commits (never for sheets) and kept for at least `--nav-min` (a plain millisecond number, default 350). Start curtain animations only under `[data-theme="x"][data-navigating] [data-variant="nav"]`, so they play from the start each time. It must appear in the same frame (no fade-in, or the half-loaded page shows through); a fade-out is fine. Folium's versions are in `globals.css` ("Loading"). Motion "off" and reduced motion skip the boot screen; the curtain then stands still, so its still frame must show the logo. |
| Scrollbars | `--scrollbar-thumb`, `--scrollbar-track` tokens | For a custom shape, set `scrollbar-color: auto` on your root inside `@supports selector(::-webkit-scrollbar)` and style `[data-theme="x"] ::-webkit-scrollbar*` (Chromium ignores those while `scrollbar-color` is set; Firefox keeps the tokens). |
| Hero art | `[data-slot="hero-art"]` | The decorative leaf on hero and welcome tiles. Replace its `mask` and `background`; `--leaf-veins` is the vein drawing as a mask image if you want the same leaf. It has no `loop` class, so a pack that animates it pauses it with the tab and under subtle motion itself (see the default pack). |
| Task check | `[data-slot="check"]`, with `data-pending` while the task is being completed or reopened | The ring that fills when a task is done. `data-pending` is set only at the click, so an animation keyed to it plays once at the action and never when a list loads. Its `::after` is free. |
| Sparklines and charts | `[data-slot="sparkline"]` | The account-card sparklines and the Reports net-worth line (SVG, drawn with `preserveAspectRatio="none"`, so animate `transform` and `opacity` only). |
| Empty states | `[data-slot="empty-state"]` (the card), `[data-slot="empty-icon"]` (the icon plate) | |
| Stat tiles | `[data-slot="stat"][data-tone]`, `[data-slot="stat-value\|stat-label\|stat-hint"]` | Big numbers. Change colour, weight, family; never `font-size` (layout). |
| Title effects | `[data-slot="page-header"] h1 > [data-slot="title-fx"]` | Empty, `aria-hidden` layer over the page title with the translated title in `data-text`. Use `content: attr(data-text)` on its `::before`/`::after` for glitch or echo effects; the h1 is `position: relative`. The h1's own `::before`/`::after` are free too. |
| Progress | `[data-slot="progress"]` (track, has `--value` 0–1), `[data-slot="progress-fill"]`; `[data-slot="progress-ring"]` | `<ProgressBar>` and `<ProgressRing>`. |
| Loading | `[data-slot="skeleton"]` | Skeleton blocks. |
| Tasks | `[data-slot="task-row"][data-priority][data-status][data-overdue]` | The row `li`; its `::before`/`::after` are free (give them `z-index: 1`, the row's content is positioned). |
| Week grid | `[data-slot="week-grid"]`, `[data-slot="week-day\|week-column"][data-today]`, `[data-slot="class-block"][data-status][data-past]` | The grid lines read `--border-soft`; re-declare it on `[data-slot="week-grid"]` to recolour them. |
| Courses | `[data-slot="course-card\|course-rail\|course-name"]` | |
| Money | `[data-slot="amount"]` (a transaction amount), `[data-slot="amount-total"]`, `[data-slot="amount-summary"]` (the In/Out/Net list) | Wider fonts make amounts wider: check long amounts on a phone. |
| View transitions | `::view-transition-old(*.page-out)`, `::view-transition-new(*.page-in)`, `::view-transition-group(nav-pill\|nav-pill-mobile)`, `::view-transition-old(*.task-out)` / `::view-transition-image-pair(*.task-out)` | Page changes, the nav highlight, and a task row leaving after it's completed. Write them as `[data-theme="x"]::view-transition-…`. They fire on every navigation where the browser supports the API; elsewhere pages just swap. |
| Buttons | `[data-slot="button"][data-variant="default\|destructive\|outline\|secondary\|ghost\|link"]` | |
| Text controls | `[data-slot="control"]` (inputs, textareas), `select[data-slot="select"]` | Keep the focus ring visible. |
| Pills | `[data-slot="pill"]` | Metadata labels (due dates, course codes). |
| Page title block | `[data-slot="page-header"]`, its `h1` | |
| Section tab bar | `[data-slot="section-tabs"]` | School and Money tabs. |
| Desktop sidebar | `[data-slot="sidebar"]`, `[data-slot="sidebar-nav"]` | |
| Phone tab bar | `[data-slot="bottom-nav"]` | Must stay solid and readable: no blur (section 11). |
| Nav items | `[data-slot="nav-item"]`, `[aria-current="page"]` for the active one; `.nav-pill` is the active highlight | |
| Add button (phones) | `[data-slot="fab"]` | |
| Background | `.ambient` (`[data-slot="ambient"]`) | Section 6. |
| Effects layer | `[data-slot="theme-effects"]` | Inside `.ambient`. Section 7. |

**Specificity.** Pack rules are unlayered, and Tailwind utilities live in `@layer utilities`, so `[data-theme="x"] .tile { … }` beats utility classes on the same element. That's useful, but it means a pack can accidentally override layout utilities (padding, gap, display). Only set visual properties (section 13).

**Adding a new hook.** If a part you need isn't listed, add a `data-slot="…"` to the component (once, for every pack) and add it to this table. Prefer a token when the change is one value.

## 6. Backgrounds

There are three layers, from back to front:

1. **`<body>`**: `--app-bg`. A colour or gradient. Static.
2. **`.ambient::before`**: the **scene**. Glows, gradients, grids, an image. May animate slowly.
3. **`.ambient::after`**: the **texture**. Grain, scanlines, vignette, noise. May flicker subtly.

Plus an optional **effects** component inside `.ambient`, between `::before` and `::after` (section 7).

The base CSS gives `.ambient` `position: fixed; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; contain: strict`, and gives both pseudo-elements `content: ""; position: absolute; pointer-events: none`. Your pack sets `inset`, `background`, `mask`, `opacity` and `animation`. If your pack doesn't style them, they are empty and the background is just `--app-bg`.

**Images:**
- Put them in `public/themes/<id>/`. Use AVIF or WebP, at most about 150 KB, and design for a tall phone (390×844) as well as wide screens.
- Use `background: url("/themes/<id>/bg.avif") center / cover no-repeat;` on `.ambient::before`. Never use `background-attachment: fixed`: it's broken on iOS, and `.ambient` is already fixed.
- For a dark/light pair, use two rules: `[data-theme="x"][data-mode="dark"] .ambient::before` (and handle `data-mode="system"` with `@media (prefers-color-scheme: dark)`), or keep one image and change an overlay token.
- The auth pages (login, sign-up) also render `.ambient`, so your background shows there too.

**Pausing.** Animations on `.ambient::before`/`::after` pause automatically while the tab is hidden and under "subtle" motion. "Off" motion and the device's reduce-motion setting remove them entirely.

## 7. Effects

Use effects for things CSS on two pseudo-elements can't do: many particles (bubbles, embers), several independent layers (fog banks), or randomised placement. If CSS can do it, prefer CSS.

`src/features/themes/packs/<id>/effects.tsx`:

```tsx
"use client";

import type { ThemeEffectProps } from "../../manifest";

/** Rising bubbles. Pure CSS animation; this component only places them. */
export default function Bubbles({ mobile, subtle }: ThemeEffectProps) {
  const count = subtle ? 0 : mobile ? 8 : 20;
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="underwater-bubble loop"
          style={{ "--x": `${(i * 37) % 100}%`, "--d": `${8 + (i % 5) * 3}s`, "--delay": `${-i * 1.7}s` } as React.CSSProperties}
        />
      ))}
    </>
  );
}
```

and in the manifest: `effects: () => import("./effects"),`.

Style the particles in an **`effects.css` next to it, imported by `effects.tsx`** (`import "./effects.css";`). It then ships in the effects chunk, so only users of your pack with motion on download it, while `theme.css` (which everyone downloads) stays small. The linter applies the same rules to it. Name particle classes `<id>-…`: those are your own elements, so they may use `position`, `width` and friends (section 13). Anything that must be visible in the still frame (motion off, "minimal") belongs in `theme.css`, not here.

```css
[data-theme="underwater"] .underwater-bubble {
  position: absolute;
  bottom: -2rem;
  left: var(--x);
  width: 0.75rem;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 1px solid var(--bubble-edge);
  animation: underwater-rise var(--d) linear var(--delay) infinite;
}
@keyframes underwater-rise {
  to { transform: translate3d(0, -110svh, 0); opacity: 0; }
}
```

**What `<ThemeEffects>` (`features/themes/effects.tsx`) guarantees:**
- It renders your component only when the pack is active, motion isn't "off", the device doesn't ask for reduced motion, data saving isn't on (`Save-Data` / `prefers-reduced-data`), and the user's **Theme effects** setting isn't "minimal".
- It loads your module on demand; users of other packs never download it.
- It re-renders on a live pack, motion or theme-effects change (it observes `<html>`).
- It passes `mobile` (viewport under 48rem), `subtle` ("subtle" motion: show nothing that travels; a still layer or nothing) and `intensity` (`"immersive"`: everything; `"balanced"`, the default: a calmer subset).

**Theme effects vs motion.** Settings shows "Theme effects" (Immersive / Balanced / Minimal, `<html data-effects>`) only for packs with effects. It scales **atmosphere only**: the effects layer, ambient animation (`[data-theme="x"][data-effects="minimal"] .ambient::before { animation: none }`) and decorative flourishes such as a title glitch on page entry. Functional feedback (a sheet opening, a task completing, a toast) follows **Motion** alone, and Motion "off" or the OS reduce-motion setting removes everything regardless.
- The wrapper is `absolute inset-0` inside the fixed, `aria-hidden`, non-interactive `.ambient`.

**Your effect must:**
- Animate with CSS keyframes (transform and opacity only), with the class `loop` on anything that loops, so it pauses when the tab is hidden. Avoid `requestAnimationFrame` loops; if you truly need one, stop when `document.hidden` and clean up on unmount.
- Be decorative only: no text, no focusable elements, no pointer handling.
- Stay within the particle budget (section 11).
- Default-export the component.

## 8. Fonts

Packs change the **headline** font (`--font-display-stack`). Body text stays the user's choice.

1. Declare the font once in `src/features/themes/fonts.ts`. It must be declared at module level (a `next/font` rule), with `preload: false` so only users of your pack download it:

   ```ts
   import { Orbitron } from "next/font/google";
   const orbitron = Orbitron({ variable: "--font-orbitron", subsets: ["latin"], display: "swap", preload: false });
   export const THEME_FONT_VARIABLES = [orbitron.variable];
   ```

   The root layout adds every variable class to `<html>`. This costs nothing until a rule uses the font.
2. Use it in `theme.css`: `--font-display-stack: var(--font-orbitron), ui-sans-serif, system-ui, sans-serif;`. Always end with system fallbacks.
3. Display fonts must stay readable at `text-xl` in card titles and include the characters Indonesian needs (Latin subset is enough). Avoid blackletter for anything longer than a page title. A gothic pack can use an old-style serif for `--font-display-stack` and keep blackletter for decoration only.

## 9. Light, dark and the user's other settings

| User setting | `scheme: "both"` pack | `scheme: "dark"` / `"light"` pack | `palette: "custom"` pack |
|---|---|---|---|
| Mode (system/light/dark) | Applies | Ignored; `data-mode` is forced, and Settings explains why | (as scheme says) |
| Colour preset | Applies if `palette: "preset"` | (as palette says) | Ignored; picker hidden, choice kept |
| Custom accent | Applies if `palette: "preset"` | (as palette says) | Ignored; kept for switching back |
| Font (body) | Applies | Applies | Applies |
| Density | Applies | Applies | Applies |
| Motion | Applies | Applies | Applies |

- **Both schemes:** write `light-dark(<light>, <dark>)` values. The browser picks one from `color-scheme`, which `data-mode` sets. `system` follows the OS with no JavaScript.
- **Dark-only or light-only:** plain values are fine, because `data-mode` is forced and `color-scheme` follows.
- **`chrome`** in the manifest colours the phone's address bar and the installed app's title bar. Match `--surface-0`.
- Previews: the Settings preset cards set `data-preset` on small elements, which re-declares the base palette there (see the decision "Theme tokens are re-declared on any `[data-preset]` element"). A future gallery preview can put `data-theme="<id>"` on a preview element: your token block applies to it too, because it matches `[data-theme="<id>"]` on any element.

## 10. Motion rules

The project rule is to **animate only `transform` and `opacity`**. These run on the compositor and stay smooth on cheap phones. The linter rejects keyframes that animate anything else (`box-shadow`, `filter`, `background-position`, colours, sizes).

- **Fake a pulsing glow:** put the glow (a shadow or gradient) on a pseudo-element or extra layer and animate that layer's `opacity`.
- **Fake a colour shift:** stack two layers and cross-fade them with `opacity`.
- **Moving texture** (scanlines, fog): make the layer larger than the viewport and `translate` it.
- **Hover effects:** transitions on `transform`/`opacity` only. `transition-duration` should use `--dur-fast`/`--dur-base`.

**The three motion levels:**
- `full`: everything runs.
- `subtle`: anything with the `loop` class, both ambient pseudo-elements and `.tile::before` pause. `--rise` is 0 (fades without movement). Effects get `subtle: true`.
- `off`, or the OS reduce-motion setting: every animation and transition is removed (`globals.css` forces `animation: none !important` and zero transition duration). Effects aren't rendered. **Design the still frame**: your background must look finished with no animation at all.

Keyframes must be named `<id>-…` so packs can't collide with each other or the app's own `reveal`, `sheet-up` and the rest. Reusing the app's keyframes (`reveal`, `grow-x`) by name is fine.

## 11. Phones and performance

Most use is on phones, often mid-range Android. The budget:

| Rule | Why |
|---|---|
| No `backdrop-filter` on `.tile` (many on screen) or on the bottom nav. One on `.panel` (a single sheet) is acceptable. | Blur on dozens of scrolling cards drops frames. |
| No `background-attachment: fixed`. | Broken on iOS; `.ambient` is already fixed. |
| Particles: at most **8 on phones** (`mobile`), **24 on desktop** (with "immersive" theme effects; "balanced", the default, should draw far fewer). | |
| At most **two** infinitely looping layers besides particles; up to **four** on desktop under "immersive". | |
| No static `filter: blur()` on anything that sits near an animated element. | Night City's neon glow was a blurred SVG next to a flickering one; profiling showed it as the main scroll cost. A wide, faint stroke looks close and costs nothing. |
| No animated `filter`, `box-shadow`, `clip-path` or `mask`. | These repaint every frame. |
| `will-change: transform` only on the one or two big moving layers. | Each one costs GPU memory. |
| Background images: AVIF or WebP, ≤ 150 KB, ≤ 2 per pack. | Mobile data. |
| Use `svh`/`dvh`, not `vh`, for anything sized to the screen. | Mobile browser bars. |
| Keep content clear of `env(safe-area-inset-*)`. | The shell already does this; don't add fixed decorations over notches. |
| `theme.css` at most **6 KB gzipped** (the test enforces it). Effect styling goes in `effects.css`. | It ships to every user. |

Things the app already handles for you: pausing loops when the tab is hidden, skipping effects with Save-Data, reduced data or "minimal" theme effects, and loading effects code only for the active pack.

**Profile before shipping.** Particle counts aren't a measurement. With 4× CPU throttling, compare your pack with Folium on Today and the week grid at phone and desktop sizes, while scrolling and while idle: frame times, main-thread time, layer count. Night City's numbers when it was added (headless Chromium, 4× throttle): no dropped frames in any mode; scroll jank 0% (balanced) and under 1% (immersive) vs 0% for Folium; idle main-thread time about 1.9× Folium's on immersive desktop. If your pack adds more than ~5% janky frames, cut effects until it doesn't.

## 12. Readability and accessibility

- **Contrast:** body text, muted text and button text need **4.5:1** against their backgrounds in every scheme the pack supports. The linter checks these pairs for custom palettes: `--foreground` on `--surface-0` and `--surface-1`, `--muted-foreground` on `--surface-1`, and `--primary-foreground` on `--primary`. Check the rest by eye with the browser's contrast tool: `--warning` and `--money-in`/`--money-out` on `--surface-1`, `--destructive` text, placeholder text.
- **Money and warnings:** keep in green-ish and out red-ish (users read meaning into them), but adjust the lightness for your surfaces. They're never the only signal (amounts also have a sign, rows an icon), so hue shifts are acceptable; low contrast isn't.
- **Course colours** are user-picked and mixed into your surfaces. On very dark or saturated surfaces, lower `--tint-surface` so tinted cards don't overpower their text.
- **Focus rings** (`--ring`) must be clearly visible on `--surface-0`, `--surface-1` and `--primary`.
- **Decorations** live in `aria-hidden` layers (`.ambient`, `.tile::before`) and never carry meaning.
- **Text over backgrounds:** text never sits directly on the ambient layer. Cards and the page surface sit between them, so keep scenes subtle enough that cards still read as separate.
- **No flashing:** flicker effects must stay under 3 flashes per second and change opacity by less than 20%.

## 13. What a pack must never do

- Move, hide, reorder or resize controls, or change spacing, `display`, `position`, `width`/`height` or font sizes of app parts. **Same app underneath.**
- Hide or weaken focus rings, or make disabled and enabled states look the same.
- Put text, links or anything interactive in effects or backgrounds.
- Play sound.
- Use selectors outside `[data-theme="<id>"]`, or style Tailwind utility classes (`.p-5`, `.rounded-xl`) as if they were hooks.
- Hardcode colours outside custom properties.
- Animate anything but `transform` and `opacity`.
- Edit components for one pack. Add a token or hook for everyone instead, and document it here.

The linter enforces the first rule: on the app's elements, a pack may not set `display`, `position`, `float`, sizes (`width`, `height`, `min-*`, `max-*`, `inline-size`, `block-size`), `margin*`, `padding*`, `gap`, `inset`/`top`/`right`/`bottom`/`left`, `flex*`, `grid*`, `order`, alignment (`align-*`, `justify-*`, `place-*`) or `font-size`. Pseudo-elements and the pack's own elements (classes named `<id>-…`) are exempt; they're decoration. A genuine exception needs `/* layout-ok: <reason> */` on the declaration, and a reviewer.

### Theme bug or app bug?

When something looks wrong under a pack, switch to Folium and look again.

- **Also wrong under Folium:** it's an app bug. Fix it once, in the component, `globals.css` or a token default, and every pack gets the fix. Examples found while building Night City: page grids without `grid-cols-1` grew wider than a phone when a long name or amount sat inside them, and a `<select>` stretched to its longest option.
- **Only wrong under the pack, because of something the pack legitimately changed** (a wider font makes an amount overflow): it's still usually the app's layout being fragile. Make the component cope with wider content (truncate, wrap, `min-w-0`) rather than shrinking the pack's font.
- **Only wrong under the pack, because the pack needs something the app doesn't expose:** add a token or hook for everyone (section 5). Never patch layout from pack CSS; the linter refuses it.

## 14. Checking a pack

**Automatic** (`bunx vitest run src/features/themes`, also part of `bun run test`):
- ids are unique; there's one folder per registered pack; `index.css` imports each pack once, in registry order; the setting's enum matches the registry;
- every selector is scoped to `[data-theme="<id>"]`; keyframes are named `<id>-…` and animate only transform/opacity; real properties contain no colour literals; no layout properties on the app's elements (section 13); the same rules for `effects.css`; `theme.css` is at most 6 KB gzipped;
- `palette: "custom"` packs: required tokens are literal oklch, and the contrast pairs pass in each supported scheme;
- the manifest's `effects` entry exists exactly when `effects.tsx` does; chrome and preview colours are `#rrggbb`.

`bun run typecheck` catches missing translations (the label must be a dictionary key) and manifest shape errors.

**Manual** (`bun dev`, then open `/themes`, which lists every pack with an Apply button in development):
1. Today, School (Courses cards, By day, Week), Tasks, Grades, Money (overview, transactions, a sheet), Settings, and the login page.
2. Phone width (375px) and desktop. Open a sheet, a toast (complete a task) and the command palette (Ctrl/⌘K).
3. Light and dark (for `scheme: "both"`), and Indonesian (labels are longer).
4. Motion: full, subtle, off. Also the device's "reduce motion" setting; the still frame must look finished.
5. Switch packs live from `/themes` and back: no leftovers from the previous pack.
6. Keyboard: Tab through a page; focus is always visible.
7. In Chrome DevTools, Performance with 4× CPU throttling: scrolling Today stays smooth.

**Shipping:** set `status: "ready"` in the manifest. Until the gallery exists, `/themes` shows "Available soon" in production; the gallery itself is a separate task (see [development/Themes.md](development/Themes.md)).

## 15. Recipes

**Cut corners (Cyberpunk):** `--tile-clip: polygon(...)` as in step 2. The clip hides the border on the cut edges; draw an outline with `.tile::before` using the same polygon and a 1px inset if you want it.

**Neon edge that pulses:**

```css
[data-theme="cyberpunk"] .tile::before {
  content: "";
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  pointer-events: none;
  box-shadow: 0 0 12px var(--neon), inset 0 0 0 1px var(--neon);
  opacity: 0.5;
  animation: cyberpunk-pulse 3s var(--ease-in-out) infinite alternate;
}
[data-theme="cyberpunk"] .tile:hover::before { opacity: 1; }
@keyframes cyberpunk-pulse { to { opacity: 0.9; } }
```

Animations on `.tile::before` pause automatically under "subtle" motion and in a hidden tab, like the ambient layers. For any other looping element, add the `loop` class. If you need a selector that combines your pack with a motion level, put both attributes on the same compound selector, because both are on `<html>`: `[data-theme="cyberpunk"][data-motion="subtle"] .x`.

**Frosted glass cards (Underwater):** keep it cheap. Use a translucent `--tile-bg` (`oklch(0.3 0.05 220 / 0.55)`) and a light `--tile-border`, **without** `backdrop-filter` on tiles; the ambient scene showing through faintly reads as glass. Put `backdrop-filter: blur(12px)` on `.panel` only.

**Stone texture (Gothic):** an SVG noise mask on `.tile::before` with `opacity: 0.06`, like the default pack's grain on `.ambient::after`. Sharp corners: `--tile-radius: 2px; --radius: 2px; --pill-radius: 2px`.

**Drifting fog:** two wide blurred radial gradients on `.ambient::before` (blur is in the gradient, not a `filter`), translated slowly with a 60–90 s keyframe; a vignette radial gradient on `.ambient::after`.

**Light rays:** `repeating-conic-gradient` from the top centre on `.ambient::before`, at low opacity, with a slow `rotate` keyframe.

**Scanlines:** `repeating-linear-gradient` on `.ambient::after` (step 2).

**Candle-like flicker:** opacity keyframe with `steps()` or irregular stops between 0.9 and 1 on a warm glow layer; keep the change under 20%.

## 16. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| My token does nothing | Check the selector is exactly `[data-theme="<id>"]` and the pack is in `index.css`. A derived token (`--card`) re-declared somewhere nested (`[data-preset]` previews) uses the base formula there. |
| Works after a reload, not on live switch | You used JavaScript reading the pack once. Use CSS, or observe `data-theme` like `<ThemeEffects>`. |
| Linter says "uses a colour directly" | Move the colour into a custom property on your root rule and use `var(--x)`. |
| Contrast failure | Adjust oklch lightness (the first number): text ≥ 0.9 on surfaces ≤ 0.25 in dark mode is a safe start. |
| Animation runs with motion off | It can't: `globals.css` removes all animations. If something still moves, it's a JavaScript loop; remove it. |
| Animation keeps running in a hidden tab | Add the `loop` class (or put it on `.ambient::before`/`::after` or `.tile::before`, which pause automatically). |
| A cut-corner card's `::after` edge is clipped | Expected: `clip-path` clips pseudo-elements at the corners. Draw your own edge on `::before`, inside the cut. |
| A layout changed under my theme | A part rule set a layout property, or out-specified a utility. Only set visual properties (section 13). |
| A font flashes in late | `display: "swap"` with `preload: false` is intended. Keep fallbacks in the stack with similar width. |
| `typecheck` error on `label` | Add the English label and description as keys in `src/lib/i18n/id/themes.ts`. |

## 17. File reference

| What | Where |
|---|---|
| Base tokens, utilities (`.tile`, `.panel`, `.ambient`, `.loop`), motion rules | `src/app/globals.css` |
| Pack stylesheets index | `src/features/themes/packs/index.css` |
| Reference pack (today's look: leaf-vein watermark, a few drifting leaves, feedback on actions, small graphics) | `src/features/themes/packs/default/` |
| A full pack: per-area styling, feedback, lazy `effects.css`, SVG assets | `src/features/themes/packs/cyberpunk/` (Night City), `public/themes/cyberpunk/` |
| `<main data-area>` | `src/components/app-shell/area-main.tsx`, `page-area.ts` |
| Title effect layer | `src/components/title-fx.tsx` |
| Logo, loaders | `src/components/leaf-mark.tsx`, `loader.tsx`, `app-shell/nav-curtain.tsx`; boot-once script in `app/layout.tsx` |
| Progress bar | `src/components/ui/progress-bar.tsx` |
| Manifest type, effect props | `src/features/themes/manifest.ts` |
| Registry, `getManifest`, `visibleThemes` | `src/features/themes/registry.ts` |
| Effects host | `src/features/themes/effects.tsx` (rendered by `src/components/motion/ambient.tsx`) |
| Theme fonts | `src/features/themes/fonts.ts` |
| Pack linter and its tests | `src/features/themes/lint.ts`, `packs.test.ts` |
| `<html>` attributes, accent handling, browser chrome colour | `src/features/settings/theme.ts` (`themeAttributes`, `chromeColors`) |
| The `theme.pack` and `theme.effects` settings, defaults | `src/features/settings/schema.ts` |
| Saving a pack | `setThemePack` in `src/features/settings/actions.ts` |
| Live re-theming in Settings | `applyTheme` in `src/features/settings/components/settings-form.tsx` |
| Root layout (attributes, fonts, theme-color, CSS order) | `src/app/layout.tsx` |
| Themes page | `src/app/(app)/themes/page.tsx` |
| Pack names in Indonesian | `src/lib/i18n/id/themes.ts` |
| Shared control look | `src/components/ui/control.ts` |
