# Frontend decisions

Rendering and routing, app shell and navigation, the Today dashboard, theme and motion, forms and interaction. Newest first; each entry says what was decided, why, what it costs, and its status. Index and open questions: [README.md](README.md).

## Contents

**Rendering and routing**

- [2026-11-15: Add and edit happen in sheets (intercepted routes), with no catch-all in the slot](#2026-11-15-add-and-edit-happen-in-sheets-intercepted-routes-with-no-catch-all-in-the-slot)
- [2026-11-15: Client-wide data goes through an external store, not context](#2026-11-15-client-wide-data-goes-through-an-external-store-not-context)
- [2026-11-15: Per-widget error boundaries with `catchError`](#2026-11-15-per-widget-error-boundaries-with-catcherror)
- [2026-11-15: Not-found inside Suspense returns status 200](#2026-11-15-not-found-inside-suspense-returns-status-200)
- [2026-11-15: Root layout blocks to apply the saved theme](#2026-11-15-root-layout-blocks-to-apply-the-saved-theme)

**App shell, navigation and PWA**

- [2026-11-16: School is a route group with one tab bar; one paths constant](#2026-11-16-school-is-a-route-group-with-one-tab-bar-one-paths-constant)
- [2026-11-15: The Courses view is remembered in preferences, the URL wins](#2026-11-15-the-courses-view-is-remembered-in-preferences-the-url-wins)
- [2026-11-15: Installable app now; reminders not yet](#2026-11-15-installable-app-now-reminders-not-yet)
- [2026-11-15: Grades is a fifth top-level section](#2026-11-15-grades-is-a-fifth-top-level-section)

**Today dashboard**

- [2026-11-22: Calmer defaults: 3 Today widgets, 4-zone Money Overview, neutral overdue](#2026-11-22-calmer-defaults-3-today-widgets-4-zone-money-overview-neutral-overdue)
- [2026-11-22: Welcome back is backlog-driven, never gated on last activity](#2026-11-22-welcome-back-is-backlog-driven-never-gated-on-last-activity)
- [2026-11-17: Today shows a widget only when it has something to show](#2026-11-17-today-shows-a-widget-only-when-it-has-something-to-show)
- [2026-11-15: Today is a bento grid with fixed size hints per widget](#2026-11-15-today-is-a-bento-grid-with-fixed-size-hints-per-widget)
- [2026-11-15: Dashboard widgets come from a registry; the layout stores overrides only](#2026-11-15-dashboard-widgets-come-from-a-registry-the-layout-stores-overrides-only)

**Theme and motion**

- [2026-12-06: The default theme gets a living background: drifting leaves, feedback on actions, small graphics](#2026-12-06-the-default-theme-gets-a-living-background-drifting-leaves-feedback-on-actions-small-graphics)
- [2026-12-06: Flat focal blocks, no glow, status-only pills, content-sized controls, Money 4 tabs + More](#2026-12-06-flat-focal-blocks-no-glow-status-only-pills-content-sized-controls-money-4-tabs--more)
- [2026-11-17: Packs style shared hooks, never layout; a separate "theme effects" setting scales atmosphere](#2026-11-17-packs-style-shared-hooks-never-layout-a-separate-theme-effects-setting-scales-atmosphere)
- [2026-11-17: Themes are packs: a manifest plus scoped CSS on `data-theme`, effects lazy-loaded](#2026-11-17-themes-are-packs-a-manifest-plus-scoped-css-on-data-theme-effects-lazy-loaded)
- [2026-11-16: Translations are gettext-style, keyed by the English text](#2026-11-16-translations-are-gettext-style-keyed-by-the-english-text)
- [2026-11-16: A custom accent is adjusted per mode](#2026-11-16-a-custom-accent-is-adjusted-per-mode)
- [2026-11-15: Visual redesign uses CSS and View Transitions, no animation library](#2026-11-15-visual-redesign-uses-css-and-view-transitions-no-animation-library)
- [2026-11-15: Motion is a theme setting; the OS reduced-motion setting always wins](#2026-11-15-motion-is-a-theme-setting-the-os-reduced-motion-setting-always-wins)
- [2026-11-15: Theme tokens are re-declared on any `[data-preset]` element](#2026-11-15-theme-tokens-are-re-declared-on-any-data-preset-element)
- [2026-11-15: Theme tokens come from one hue, light and dark via `light-dark()`](#2026-11-15-theme-tokens-come-from-one-hue-light-and-dark-via-light-dark)
- [2026-11-15: Language preference is saved but `lang` stays `en`](#2026-11-15-language-preference-is-saved-but-lang-stays-en)

**Forms and interaction**

- [2026-11-16: One class-time form adds several weekdays](#2026-11-16-one-class-time-form-adds-several-weekdays)
- [2026-11-16: Forms share primitives and only enhance a real form](#2026-11-16-forms-share-primitives-and-only-enhance-a-real-form)
- [2026-11-15: Settings apply instantly; the action is called directly](#2026-11-15-settings-apply-instantly-the-action-is-called-directly)
- [2026-11-15: Forms echo submitted values back on error](#2026-11-15-forms-echo-submitted-values-back-on-error)

## 2026-12-06: The default theme gets a living background: drifting leaves, feedback on actions, small graphics

**Status:** active.

**Decision.** The default pack, which had only a flat page and grain, now uses the same slots as Night City, still flat (no glow, blur or gradients) and inside the rules of `docs/themes.md`:
- **Scene.** A still watermark of leaf veins in two corners, one flat accent layer through a two-image mask (`--leaf-veins`, now one token that the `leaf-veins` utility also reads), drifting a few pixels over 80 s. It is the page's finished still frame when motion is off.
- **Drifting leaves** (`packs/default/effects.tsx`, counts and motion in `leaves.ts`, tested): the logo's own leaf shapes, each a falling element wrapping a swaying one, faint (0.10 to 0.20 opacity), in the accent with about one in four nudged toward amber. Balanced (the default) draws 7 on desktop and 3 on a phone, Immersive 16 and 7, subtle motion 4 and 2 resting still; Minimal, motion off, reduced motion and Save-Data draw none. Where scroll-driven animations exist the canopy shifts a little with scrolling.
- **Feedback on actions** (always on; Theme effects scales atmosphere only): buttons lift a pixel on hover and press to 0.97, the phone add button turns its plus, and the check that completes a task pops with one expanding ring while it is being saved.
- **Graphics:** sparklines and the net-worth line unfold from the left, the leaf on hero cards sways, the logo wiggles on hover, empty states sprout in.
- Everything moves only `transform` and `opacity`, and nothing moves under subtle motion. Loops: the watermark drift and the hero sway, plus the leaf particles.
- New hooks for any pack: `data-slot` `check`, `sparkline`, `empty-state`, `empty-icon` (documented in `docs/themes.md`).

**Why.** With the glow gone the default felt bare. Leaves are the brand ("Folium"), flat shapes keep the look clean, and putting the atmosphere behind the existing Theme effects setting lets it be turned down or off without touching the feedback.

**Cost.** Settings now shows the Theme effects control for Folium too. The effects chunk loads for every default-pack user with motion on (small). Counts, speeds and opacities are tuned in `leaves.ts` and `effects.css`.

---

## 2026-12-06: Flat focal blocks, no glow, status-only pills, content-sized controls, Money 4 tabs + More

**Status:** active.

**Decision.**
1. **One solid block per screen, no glow.** The Money Total tile (`bg-primary`, text `--primary-foreground`) and the course with the soonest class (`tile-solid`, colours from `solidPair()` in `lib/color.ts`, tested for 4.5:1) are the only filled blocks. The default pack's drifting background glows, the pointer-following card spotlight (`[data-spotlight]`) and `focus-glow` are removed. No gradients on text, no blur. A negative Money total is the one state that isn't solid (red text on the accent fill wouldn't read).
2. **Pills are for status.** `Pill`, change chips, removable filter chips and progress bars keep `rounded-pill`; buttons, choice chips, filter selects, inputs and icon badges are `rounded-lg`.
3. **Controls size to their content.** `--hit` (36px with a mouse, 44px on touch) is a *minimum* height; `Button`, chips and tabs have no fixed height or `whitespace-nowrap`, so a long label (a translation, a course name) grows its box. Grids use `auto-grid` (columns follow the width, not breakpoints); headline figures use `text-figure` (fluid); amounts are `amount` (never split, the row wraps). Nothing is set under 12px, and headings are sentence case (no small capitals).
4. **One main button per section, and one name per action.** The balance sheet is "Update balances" everywhere (its button and toast say "Update"/"Updated", the Today card too); Today's safe-to-spend line reads like the Money hero ("a day for 14 days"). Money Overview's hero "Add" is gone (the quick-add bar is the primary); the header link is "Add with details". On `/courses` the empty state owns the primary action, so the header's "Add course" isn't drawn until a course exists. Empty states are left-aligned.
5. **Money tabs are Overview, Transactions, Recurring, Budgets plus Goals, Debts and Reports.** On a phone the last three sit behind a "More" menu that names the open page; from `md` up there is room, so they are ordinary tabs and the menu isn't drawn. The setup gear keeps Accounts, Categories and Import. The menus are native `<details>` (`ui/disclosure-menu.tsx`) placed outside the scrolling tab list, because a panel inside `overflow-x: auto` is clipped.
6. **The solid block means what it says.** In By day only the week we're in has a "next class" (`focalRowId`, tested): another week's first class isn't highlighted. A day row lays itself out by its own width (a container query): text with Attended/Skipped/Rescheduled/Cancelled underneath when narrow, side by side from 32rem, with 44px targets 8px apart on touch. By day shows the same "Your timetable is empty" prompt as Week when no course has a class time. "Copy to new semester" is a ghost button below the course cards (it is used once a semester), not among the controls above them.
7. **Stat banners cut.** Recurring leads with one number ("Still to pay this month") and keeps the other totals in a collapsed "Monthly totals"; Debts shows its two numbers as plain text; Reports drops the "year so far" tile into one line and puts the chart before the notes.
8. **Absence stays absence.** No invented `0`, `—`, `false` or sample values for missing data: `SafeToSpend` is a `left | over` union (no `over ?? 0n`), `AccountCards` takes `{ account, series }` pairs (no `series[id] ?? []`), `StatTile` takes a number only, and the placeholder room "B2.05" is gone. Fallbacks that stay are the necessary ones: URL/DB validation, the `?semester=all` sentinel, real zero counts, `defaultValue ?? ""` for uncontrolled inputs.

**Why.** The screens were busy with chrome (four stacked nav layers on Courses, three "Add" paths on Money, seven tabs that scrolled off a phone) and some text ran out of its box or sat too close to its neighbours on narrow screens, especially with longer Indonesian labels. Fixed heights and `nowrap` caused the overflow; one focal block and fewer repeated actions lets the eye land in one place.

**Cost.** Buttons and chips are taller on touch screens, and `sm` buttons moved from 12px to 15px text, so dense rows wrap earlier. `--glow-a/--glow-b` and the spotlight hook are gone from the theme contract (only the default pack used them; the cyberpunk pack is unchanged). Layout guard: `expectNoLayoutBreaks` in `e2e/helpers.ts` runs the Money tabs and Courses views at 320px with 125% text.

---

## 2026-11-22: Calmer defaults: 3 Today widgets, 4-zone Money Overview, neutral overdue

**Status:** active.

**Decision.** Apply four UI density rules across every overview screen:
1. **Say nothing when things are fine.** On overview screens, hide a block instead of announcing that it is empty or healthy ("Nothing due in the next 7 days", "never below zero", healthy budgets). Empty states stay only on dedicated pages like `/tasks`.
2. **Show each thing once per screen.** On Today, at most one top banner renders (Setup → Welcome back → Attendance), Next-up shows only the next class (falling back to `"Done for today"` instead of repeating `Due soon`), Classes shows today's rest and Tomorrow only when today has no classes.
3. **Numbers over sentences.** At most one muted line under any block (e.g. `Rp 45.000/day · 14d` with a warning only when negative); drop obvious page and card subtitles across School and Settings.
4. **Details are one tap deeper.** Course cards keep name, next meeting, and `Meeting 7/14` (SKS, meeting days, and campus stay on `/courses/[id]`); account cards keep name, inline balance, and sparkline.

New and reset Today layouts (`LAYOUT_VERSION = 2`) show only `next-up`, `classes`, and `due-soon` by default (with a quiet `"N waiting →"` link inside `due-soon` so overdue tasks stay visible; existing v1 layouts stay unchanged). Overdue labels use neutral `Waiting` copy instead of alarming red; `Due today` stays amber (`warning`) and red (`danger`) is reserved for timed tasks due within 3 hours. Money Overview drops to 4 blocks (Total + Safe-to-Spend + Sync/Add, Accounts with inline set-balance, conditional Needs attention showing only due bills and warn/over budgets, Recent) while month-by-month In/Out and category share bars merge into existing cards on `/money/reports`.

**Why.** After a few days away, opening a wall of 7 Money cards, 9 Today widgets, and red overdue badges discourages daily use. Cutting default volume and replacing alarm colours with neutral catch-up links keeps everyday screens calm while preserving every power view one tap away.

**Cost.** Users who want Stats, Week, Money, or Quick add on Today turn them on once in Customize.

---

## 2026-11-22: Welcome back is backlog-driven, never gated on last activity

**Status:** active.

**Decision.** Today renders one `<WelcomeBack>` catch-up card whenever real backlog from before yesterday exists: past-due bills (`due_on < today`), balances stale for 3+ days (hidden while past-due bills remain, dismissed across devices via `preferences.catchUp.balancesCheckedOn`), unmarked classes older than yesterday (up to 14 days back), and tasks overdue by more than 1 day. Bulk task moves offer Tomorrow and Next week (not Today), and every action wraps a real `<form>` for no-JS fallback with 1-tap Undo when JS is loaded.

**Why.** Gating the card on "last activity ≥ 2 days ago" breaks mid-catch-up because the first tap creates activity today and hides the remaining rows; it also misfires for users who only use tasks. Putting bills before balances (and posting paid catch-up bills on `due_on`, not today) stops a bill from being counted twice when syncing balances and keeps monthly Reports accurate.

**Cost.** One extra server query block on Today when loading the dashboard (reusing cached `listOpenTasks`, `listAccounts`, `getMeetingLog`).

---

## 2026-11-17: Today shows a widget only when it has something to show

**Status.** Accepted.

**Decision.** Before the grid renders, `getDashboardFacts()` (`features/dashboard/queries.ts`) counts what there is, using the same cached loaders as the widgets, and `widgetsToShow()` (`presence.ts`, tested) keeps only the visible widgets with at least one data point. There are no thresholds. With no course, task or transaction at all, Today is one `Welcome` prompt ("Add your first class" / "Start managing your finances"). "At a glance" shows only its non-zero numbers. The setup checklist and "Did you go?" render inside the dashboard's Suspense instead of their own, so they arrive with the grid. While a class is on, the hero offers Attend / Skip / Cancelled (`MeetingQuick`). The buttons name the meeting they log ("Log Meeting 7 of 16"), take one answer per class, and offer Undo inline and in the toast.

**Why.** A new user saw nine cards of zeros and "nothing yet". Deciding visibility up front, rather than letting each widget return null, keeps the layout from jumping as cards resolve: each card's skeleton holds its place until its data arrives.

**Cost.** The facts query runs before any widget streams, so the dashboard's first paint waits for it (cached data, shared with the widgets). A widget's own empty state now shows only if the data changes between the count and the render.

## 2026-11-17: Packs style shared hooks, never layout; a separate "theme effects" setting scales atmosphere

**Status.** Accepted, with the first full pack, Night City (`cyberpunk`, still `draft`).

**Decision.**
- **No pack-specific layouts.** A pack that wants a different interface language (HUD headers, technical labels, per-area treatments) gets it from theme-agnostic hooks added once to shared components:
  - `main[data-area]`;
  - `data-widget` and the `tile-header`/`tile-title`/`tile-icon`/`tile-link` slots;
  - an empty `aria-hidden` `tile-label` span that packs fill with CSS-generated text;
  - `data-emphasis`;
  - a `title-fx` layer over page titles;
  - `.panel::before`;
  - progress, skeleton, task-row, week-grid, course and money slots.
- **No per-pack text or layout from components.** Components carry no flavour text or per-pack branches. Decorative labels live in pack CSS, inside `aria-hidden` hosts, so screen readers never meet them without relying on CSS alt-text syntax.
- **The linter refuses layout from packs.** Packs may not set layout properties on the app's elements: `display`, `position`, sizes, spacing, flex/grid, `font-size`. Pseudo-elements and the pack's own `<id>-…` elements are exempt. A visual bug that also shows under Folium is fixed in the component, once, for every pack ("Theme bug or app bug?" in `docs/themes.md`).
- **Theme effects is a setting of its own.** `theme.effects` is Immersive / Balanced (default) / Minimal, rendered as `<html data-effects>`. It scales only ambient decoration (the effects layer, background animation, decorative flourishes). Functional feedback follows Motion only, and Motion "off" or OS reduced motion still removes everything.
- **Effect CSS loads lazily.** Heavy effect CSS lives in an `effects.css` imported by the pack's lazy `effects.tsx`. `theme.css` is capped at 6 KB gzipped by a test.
- **Completed tasks reuse the existing exit.** Task-completion feedback reuses the existing `task-out` view transition (`::view-transition-image-pair`) rather than a new feedback API.

**Why.**
- The user wants app bugs fixed once for every theme. Pack CSS that moves or resizes app parts is how themes turn into collections of per-theme fixes.
- Hooks keep Folium pixel-identical (they are attributes or empty layers), and the next pack can reuse every one of them.
- Some users like an aesthetic but not rain moving behind their coursework. Motion couldn't express that without also killing feedback.

**Cost.**
- A few more `data-slot` attributes to keep stable.
- The layout rule needs a `/* layout-ok: */` escape hatch for rare real cases.
- Building Night City exposed app bugs that were fixed in shared code: page grids now use `grid-cols-1` below their breakpoint, selects use `contain: inline-size`, the Money In/Out/Net row wraps, change chips wrap, and attendance buttons can shrink.
- The effects setting only shows in Settings when the pack has effects.

## 2026-11-17: Themes are packs: a manifest plus scoped CSS on `data-theme`, effects lazy-loaded

**Status.** Accepted (foundation only; no bold packs ship yet, and /themes shows "Available soon").

**Decision.** A theme is a *pack*: a folder in `src/features/themes/packs/<id>/` with a manifest (`manifest.ts`: name, `scheme` both/dark/light, `palette` preset/custom, browser chrome colours, optional lazy `effects`) and one stylesheet (`theme.css`) whose every selector starts with `[data-theme="<id>"]`. The `theme.pack` setting puts `data-theme` on `<html>` next to the existing `data-mode`, `data-preset` and the other attributes, from the server render. Packs restyle the app through a documented token contract (palette, `--tile-*`, `--panel-*`, radii, shadows, fonts, motion, `--app-bg`) and a short list of skinnable parts (`.tile`, `.panel`, `.ambient`, `data-slot` hooks). The old ambient glow is now the `default` pack. Pack stylesheets load right after `globals.css` (imported in the root layout), so they win by order. A Vitest linter (`features/themes/lint.ts`) enforces scoping, `<id>-` keyframe names, transform/opacity-only keyframes, colours only in tokens, and 4.5:1 contrast for custom palettes. The full guide is `docs/themes.md`.

**Why.** Opera GX-style themes change cards, backgrounds, motion and fonts, not just a hue. Putting everything a theme touches behind tokens and a few stable hooks makes a new theme one folder, with no component edits, and keeps the "same app underneath" rule enforceable. Shipping all pack CSS in the main stylesheet avoids a flash of the default look. Effects code is the only heavy part, so it's loaded per pack, and only when motion is allowed.

**Cost.** Every pack's CSS ships to every user (a few KB each; images in `url()` only download when matched). Packs can still write broad selectors inside their scope, so a careless pack can change layout; the guide forbids it, but only review catches it. `rounded-full` now means a true circle and `rounded-pill` a pill shape; new code has to pick the right one. The bottom nav has five tabs.

## 2026-11-16: Translations are gettext-style, keyed by the English text

**Status.** Accepted. Supersedes "Language preference is saved but `lang` stays `en`".

**Decision.** The Language setting (English or Bahasa Indonesia) now changes the whole app. `src/lib/i18n/` holds one Indonesian dictionary keyed by the English text (`id/*.ts`, merged in `id/index.ts`). Server code calls `getI18n()`/`getT()`, client code `useI18n()`/`useT()`, and `<Tr>`/`<TrL>` cover components that may render on either side. `t("Due {when}", { when })` fills `{placeholders}`; `rich()` puts elements into a translated sentence; `plural()` picks the one/other key. `<html lang>` follows the setting, and dates go through `Intl` with `id-ID` or `en-GB`. Server actions keep returning English; the components that show their messages (`Field`, `FormError`, `FormFooter`, toasts) look them up with `tl()`, which also matches a few patterns for messages that carry a value. Emails and the .ics export use the user's language.

**Why.** English keys keep components readable and need no key naming. `t()` only accepts keys that are in the Indonesian dictionary, so a missing translation fails `tsc`, and a test checks that each entry keeps its key's placeholders. Translating messages where they are shown avoids threading the language through every action and Zod schema.

**Cost.** Text passed as a prop and translated on display (`label="…"`, page titles, `tl()` messages) isn't type-checked: `id/loose.ts` and `id/messages.ts` must be kept up to date by hand. Both dictionaries ship to the client (a few dozen KB). Data the app seeds (default money categories and accounts) stays as created, and the quick-add parsers still read English words ("tomorrow", "#food").

## 2026-11-16: School is a route group with one tab bar; one paths constant

**Status.** Accepted.

**Decision.** The sidebar is Today, School, Money, Settings. Courses, Tasks and Grades live in `app/(app)/(school)/` with one `layout.tsx` rendering `SectionTabs` (shared with Money's tab bar). A route group, so every URL (`/courses`, `/tasks`, `/grades` and below) is unchanged and needs no redirects. `src/lib/sections.ts` holds `SCHOOL_TABS`/`SCHOOL_PATHS` (and `MONEY_TABS`): the ONE source for both the sidebar's active state and the tab bars; `isUnder` matches nested routes but not look-alikes (`/courses-archive`).

**Why.** Six top-level items crowded the phone tab bar; the three school sections belong together. **Cost:** add a school page under `(school)` or it loses the tabs; add a section path in `sections.ts`, not in the nav.

## 2026-11-16: One class-time form adds several weekdays

**Status.** Accepted.

**Decision.** The weekday chips are checkboxes on create; `createSlot` inserts one slot per picked day. Editing stays one slot (radio).

**Why.** "Mon and Wed 07:30" is one thought; the data model (one slot per weekday) stays simple and every slot remains editable on its own.

## 2026-11-16: Forms share primitives and only enhance a real form

**Status.** Accepted.

**Decision.** All forms use `src/components/form/` (FormSection, MoreDetails, ChipGroup, Stepper, FormFooter), the shared control look and a self-checking `Field`. Chips are real radio/checkbox inputs; previews and helpers read and set real inputs.

**Why.** One change improves every form and keeps them consistent. Everything still submits without JavaScript, as before.

## 2026-11-16: A custom accent is adjusted per mode

**Status.** Accepted.

**Decision.** A custom accent isn't used as-is: `accentTokens()` keeps its hue but clamps lightness per mode (light 0.42–0.56 with white text, dark 0.72–0.86 with dark text), through `light-dark()`.

**Why.** A dark accent (navy) made the primary button, logo and active nav icon nearly invisible in dark mode; a light one (yellow) failed with white text in light mode. UI components need about 3:1 against their background, and the main action should be the brightest thing, like the presets.

## 2026-11-15: The Courses view is remembered in preferences, the URL wins

**Status.** Accepted.

**Decision.** `preferences.coursesView` stores the last chosen view (saved on click); `?view=` overrides it. The settings form keeps the stored value instead of posting it.

**Why.** Shareable links open the same view, and a stale settings tab can't reset it.

## 2026-11-15: Add and edit happen in sheets (intercepted routes), with no catch-all in the slot

**Status.** Accepted.

**Decision.** `src/app/(app)/@modal` intercepts `/tasks/new`, `/tasks/[id]`, `/tasks/[id]/edit`, `/courses/new`, `/courses/[id]/slots/new`, `/courses/timetable/new` and the assessment new/edit routes, showing them in a `<Sheet>` (a native modal `<dialog>`) over the current page. Hard loads and shared links still render the full pages. Page bodies live in shared "screen" components with a `page | sheet` variant. A form inside a sheet sends `_sheet=1`; its action then returns `{ ok }` instead of redirecting, and the form closes the sheet, refreshes the page underneath and shows a toast.

**Why.** Small actions shouldn't cost a page load and a trip back, and URLs stay real (back closes the sheet, links are shareable).

**No `[...catchAll]` in the slot.** Next's docs suggest a catch-all page returning null so the slot clears on navigation. With Next 16.4 that page put the client router into an endless segment-prefetch loop (about 190 requests a second for one link, `/tasks?due=today`). Instead the slot only has `default.tsx`, and `<Sheet>` hides itself once `usePathname()` moves away from the URL it opened on. The page crossfade and nav pill key on `usePagePath()` (the main slot's segments), so opening a sheet doesn't remount the page behind it.

## 2026-11-15: Client-wide data goes through an external store, not context

**Status.** Accepted. Hardened 2026-11-16: the store ignores writes and returns nothing on the server (see gotchas).

**Decision.** Courses and preferences the client needs everywhere (row menus, quick-add parsing) are loaded once in the shell and handed to a `useSyncExternalStore` store (`client-data-store.ts`), not to React context.

**Why.** The data arrives just after hydration starts. A context update reaching a Suspense boundary that is still hydrating makes React discard the server HTML and client-render it (seen as a hidden duplicate of the page content and failed e2e tests under load). Components only subscribe to an external store after they hydrate, so the update can't do that.

## 2026-11-15: Settings apply instantly; the action is called directly

**Status.** Accepted.

**Decision.** Changing a setting re-themes `<html>` at once (the same `themeAttributes()` the server uses) and saves 500 ms after the last change by calling `updateSettings` directly, with an "Undo" toast. The Save button only renders without JavaScript.

**Why.** The preview already showed the result, so a separate Save step was friction. Calling the action directly (not via a form submission) avoids React's automatic reset of uncontrolled fields after a form action, which would snap fields back mid-edit.

## 2026-11-15: Installable app now; reminders not yet

**Status.** Accepted for the installable app. Reminders: open (see Open decisions in the index).

**Decision.** Folium ships a web app manifest, generated icons and a minimal service worker (offline fallback page only; no caching of personal data). Push or email reminders are not built.

**Why.** Reminders need infrastructure choices that aren't code-only: a scheduler (Supabase pg_cron or an external cron), a sender (an email provider, or Web Push with VAPID keys and a subscriptions table and migration), and per-user opt-in settings. Those should be decided first.

## 2026-11-15: Visual redesign uses CSS and View Transitions, no animation library

**Status.** Accepted.

**Decision.** The "rich and alive" redesign (bento Today page, layered surfaces, serif display font, motion) is built with CSS animations on `transform`/`opacity` and React's `<ViewTransition>` (the browser View Transitions API). Motion (Framer Motion) was not added. The only new download is Fraunces via `next/font`.

**Why.** Every animation we need is either an entrance (CSS keyframes, staggered by a `--i` variable), a loop (two allowed: the "now" dot and the ambient glow), or a layout change between two React states: the nav pill sliding between items and a checked-off task collapsing while the rows below close up. View Transitions animate those last ones as snapshots on the compositor, with no layout measuring and no extra JS bundle. Where they're unsupported the UI just switches instantly.

**Cost.** Layout animations only run in browsers with View Transitions (Chromium, recent Safari and Firefox). Rows only collapse when the list re-renders after the server action, so there's a short pending state first (the checkbox fills and the row dims while saving).

## 2026-11-15: Motion is a theme setting; the OS reduced-motion setting always wins

**Status.** Accepted.

**Decision.** `theme.motion` is `full | subtle | off` (default `full`, no migration: settings merge over defaults). It's applied as `data-motion` on `<html>`. `subtle` keeps fades and drops movement, loops and count-ups; `off` and `prefers-reduced-motion: reduce` turn every animation and view transition off in CSS. Client code reads the same rule from `motionLevel()`.

**Why.** Some people find motion distracting without having turned on the OS setting; others want it everywhere but on one device. Animations are entrances and feedback, never information, so turning them off loses nothing.

## 2026-11-15: Today is a bento grid with fixed size hints per widget

**Status.** Accepted.

**Decision.** Each registry entry has a fixed `size` (`hero`, `wide`, `tall`, `small`) and `frame` (`tile` or `bare`). The grid is a container query grid (1 column, 2 from `@xl`, 12 from `@4xl`) with `grid-auto-flow: dense`; tiles keep their content height, except the day timeline, which stretches to fill its two-row slot because a time axis can be any height. Sizes aren't user-resizable; order and visibility still come from the saved layout.

**Why.** Varied tile sizes give the page hierarchy, and fixed sizes keep the layout predictable and the default order balanced (rows add up to 12 columns). Container queries rather than viewport breakpoints, because the space next to the sidebar is what matters.

**Also.** The existing `classes` widget became the day timeline, keeping its id and title so saved layouts and links keep working, instead of adding a second "today's classes" widget. New ids (`next-up`, `stats`, `week`) are appended for users who saved a layout before they existed.

## 2026-11-15: Theme tokens are re-declared on any `[data-preset]` element

**Status.** Accepted.

**Decision.** The token block in `globals.css` applies to `:root, [data-preset]`, not just `:root`. A custom accent also sets `--hue` (its OKLCH hue) inline on `<html>`.

**Why.** Custom properties built from `var(--hue)` resolve where they're declared, so a nested element with another `data-preset` didn't re-theme its contents. Re-declaring makes the settings preview and the preset cards real miniatures of each theme. Setting `--hue` from a custom accent tints the neutrals and the ambient glow to match, instead of keeping the preset's hue under a different accent.

**Cost.** The handful of nested `[data-preset]` elements each recompute the token set (negligible).

## 2026-11-15: Per-widget error boundaries with `catchError`

**Status.** Accepted.

**Decision.** Each dashboard widget is wrapped in `SectionErrorBoundary`, built with Next's `catchError` (works with `redirect`/`notFound`, supports `retry`). Added `src/app/error.tsx` (auth pages), `global-error.tsx` (root layout) and `(app)/not-found.tsx` (not-found inside the shell). Error UIs never show raw error messages.

## 2026-11-15: Grades is a fifth top-level section

**Status.** Accepted.

**Decision.** "Grades" joins the sidebar and the bottom nav (now five columns). It's used weekly, like Tasks; hiding it under Courses would bury the GPA.

## 2026-11-15: Dashboard widgets come from a registry; the layout stores overrides only

**Status.** Accepted.

**Decision.** `src/features/dashboard/widget-ids.ts` lists widget ids in default order, and `registry.tsx` maps each id to its title, icon and server component. The dashboard renders whatever the user's layout lists, each widget in its own `<Suspense>`. Adding a widget: one id plus one registry entry; no dashboard code changes.

**Layout format** (`user_settings.dashboard_layout`): `{ version: 1, order?: string[], hidden?: string[] }`, storing only what differs from the default. Reading (`resolveLayout`) drops unknown ids and duplicates, and appends registry ids missing from a saved order, so a widget added later appears for users who already saved a layout. Tested in `layout.test.ts`.

**Editing** happens on `/?edit=1` with dnd-kit (pointer, touch with a press delay, and keyboard sensors with spoken announcements) plus move up/down buttons for phones. Nothing is saved until "Save layout".

## 2026-11-15: Forms echo submitted values back on error

**Status.** Accepted.

**Decision.** Every form action returns the submitted values on failure, and the form uses them as each field's `defaultValue`, remounting with a `key` so selects pick them up.

**Why.** React 19 resets uncontrolled fields when a form action finishes, even when it returns an error, so a rejected save would wipe what the user typed. Checked in a real browser (Playwright) for course, class-time, settings and task forms.

## 2026-11-15: Not-found inside Suspense returns status 200

**Status.** Accepted.

**Decision.** Course pages call `notFound()` inside `<Suspense>`, so the response streams the not-found UI with a `noindex` tag but keeps status 200.

**Why.** The page shell (header, back link) streams before the course loads. Getting a real 404 would mean blocking the whole page on the query. The pages are private, so the status code has no SEO impact; RLS already guarantees nothing of another user's course is returned.

## 2026-11-15: Root layout blocks to apply the saved theme

**Status.** Accepted. Revisit if first-load latency becomes a problem.

**Decision.** The root layout reads the user's settings and puts the theme on `<html>` as data attributes, with `export const instant = false`.

**Why.** The plan requires the saved theme on the server render, with no flash of the wrong colours. With Cache Components, a session read outside `<Suspense>` isn't allowed unless the segment opts out of instant validation, and `<html>` can't be wrapped in `<Suspense>`.

**Cost.** Every full page load waits for one `getClaims()` and one `user_settings` query before streaming. Client-side navigations don't re-render the root layout, so they aren't affected. `instant = false` on the root also turns off static-shell validation app-wide; deeper pages can still opt in with `instant = true`.

**Alternative considered.** A cookie copy of the theme plus an inline script that sets the attributes before paint (the next-themes approach). It keeps a static shell, but the server render no longer carries the theme and there are two sources of truth. Revisit if first-load latency becomes a problem.

## 2026-11-15: Theme tokens come from one hue, light and dark via `light-dark()`

**Status.** Accepted. Its custom-accent part was amended 2026-11-16 ("A custom accent is adjusted per mode").

**Decision.** Every colour token in `globals.css` is `light-dark(<light>, <dark>)` built from `--hue` and `--chroma`. A preset only sets those two numbers. Mode sets `color-scheme` (`light`, `dark`, or `light dark` for system).

**Why.** One token block instead of a duplicated dark block, "system" mode with no JavaScript, and presets that are two numbers. A custom accent is an inline `--primary` override with a contrast-checked foreground.

**Cost.** Needs `light-dark()` (all evergreen browsers since 2024).

## 2026-11-15: Language preference is saved but `lang` stays `en`

**Status.** Superseded on 2026-11-16 by "Translations are gettext-style, keyed by the English text".

**Decision.** The language setting is stored, but `<html lang>` stays `en`.

**Why.** `lang` must match the page text, or screen readers pronounce English as Indonesian. Apply the preference when translations ship.
