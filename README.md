# Analogue Clock

A single-page analogue clock with a continuously sweeping second hand and a
localised digital readout beneath the dial. The entire face — rim, hour marks,
hands and centre pin — is drawn in CSS, so the page has no image dependency, no
build step and no third-party code.

The dial carries two palettes and turns itself over with the hour: **burnt
orange on white through the day, silver and lilac on deep plum at night.**

- **Run it:** open [index.html](index.html) in a browser, or see
  [Running the application](#running-the-application).
- **Repository:** <https://github.com/Shivam1Singh1/Clock>

---

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Running the application](#running-the-application)
- [Browser support](#browser-support)
- [Accessibility](#accessibility)
- [Security](#security)
- [Maintenance notes](#maintenance-notes)

---

## Features

| Feature | Detail |
|---|---|
| CSS-drawn dial | Twelve hour marks positioned by rotation; every third mark is drawn longer and darker, as on a real dial. No image asset is loaded. |
| Continuous sweep | Hands are driven by fractional time, so the hour hand sits halfway between 3 and 4 at half past three rather than stepping in 30° jumps. |
| Frame-aligned repaint | The sweep runs on `requestAnimationFrame`, so repaints match the display refresh rate and stop automatically while the tab is hidden. |
| Reduced-motion cadence | When `prefers-reduced-motion: reduce` is set, the hands step once per second instead of sweeping. The preference is honoured live — changing it mid-session switches cadence without a reload. |
| Drift-free stepping | In stepped mode each timeout is re-aimed at the next whole second, so the handler's own run time never accumulates as drift. |
| Digital readout | Rendered in a `<time>` element, formatted with `toLocaleTimeString()` and carrying a machine-readable ISO 8601 `datetime` attribute. |
| Day / night dial | Two palettes selected by the time of day — orange on white from 06:00, silver and lilac on plum from 18:00. The dial turns over on its own at the boundary, with no reload. |
| Dual-axis sizing | `min(80vw, 60vh, 26rem)` keeps the dial fully visible in portrait and landscape, with no media-query breakpoints. |
| No-JavaScript notice | A `<noscript>` message explains the static hands rather than leaving them silently frozen. |

---

## Technology stack

| Layer | Technology |
|---|---|
| Markup | HTML5 |
| Styling | CSS3 — custom properties (including property-to-property indirection for the palettes), `color-scheme`, attribute selectors, `aspect-ratio`, `clamp()`, `min()`, `transform-origin`, `calc()` over custom properties, `nth-child` |
| Logic | Vanilla JavaScript (ES2015+), strict mode, no framework |
| Browser APIs | `Date`, `Intl` (via `toLocaleTimeString`), `matchMedia`, `requestAnimationFrame`, Page Visibility |
| Dependencies | None |
| Build tooling | None — the files are served exactly as they are committed |

---

## Project structure

```
.
├── index.html        Dial container, twelve hour marks, three hands, centre pin, readout
├── index.css         Dial geometry, hand sizing, hour-mark indices, day/night palettes
├── index.js          Angle calculation, day/night switching, and the two tick cadences
├── assets/
│   └── clock.png     Unreferenced legacy face image from the original PNG-backed build
├── .editorconfig     Shared whitespace conventions
├── .gitignore        OS, editor, Node and build artefacts
└── README.md
```

`index.html`, `index.css` and `index.js` sit at the repository root because that
is what static hosts (GitHub Pages, Netlify, Vercel, `python -m http.server`)
serve as the site index with no configuration.

> **`assets/clock.png` is dead weight.** The dial is drawn in CSS and nothing
> references this file. It is retained only because it is the original project's
> artwork; it can be deleted without affecting the application.

---

## How it works

### Drawing the dial

Each hour mark is a full-height sliver pinned to the dial's centre and rotated
about it. The visible dash is drawn by a `::before` pseudo-element at the top of
that sliver:

```css
.tick {
    left: 50%;
    top: 0;
    height: 100%;
    transform: translateX(-50%) rotate(calc(var(--i) * 30deg));
}

.tick:nth-child(1) { --i: 1; }
/* ... through 12 */
```

The index lives in the stylesheet rather than in a `style` attribute on each
`<span>`, which keeps the markup free of presentation and lets the page run
under a Content Security Policy with no `unsafe-inline` in `style-src`.

`.tick:nth-child(3n)::before` lengthens and darkens the quarter marks (3, 6, 9,
12). Hands use `transform-origin: bottom center` so they pivot at the centre
pin.

Every length inside the dial is a percentage of the dial itself, so the whole
face rescales from the single `.clock { width }` rule.

### Angle calculation

`paint()` converts the current time into fractional units before deriving
angles, carrying the fraction of each unit into the next:

```js
const seconds = now.getSeconds() + (sweeping ? now.getMilliseconds() / 1000 : 0);
const minutes = now.getMinutes() + seconds / 60;
const hours   = (now.getHours() % 12) + minutes / 60;
```

Each hand is then rotated by `hours * 30`, `minutes * 6` and `seconds * 6`
degrees. Carrying the fraction forward is what makes the motion continuous
rather than stepped — and it is why the hour and minute hands stay correct
between whole units.

Because the stylesheet centres each hand with `translateX(-50%)` and assigning
`transform` replaces the whole property, the translate is reapplied on every
write:

```js
hand.style.transform = `translateX(-50%) rotate(${degrees}deg)`;
```

### Day and night palettes

The dial has two looks, chosen by the clock rather than by an operating-system
preference:

| Period | Hours (local) | Face | Hands | Second hand | Surround |
|---|---|---|---|---|---|
| Day | 06:00 – 17:59 | White `#ffffff` | Burnt orange `#7a3708` | Orange `#e8590c` | Warm amber `#fff4e6` → `#ffcf9e` |
| Night | 18:00 – 05:59 | Deep plum `#1e1830` | Silver `#dcdce9` | Lilac `#b88cf5` | Plum `#15101f` → `#2e2248` |

Every colour is declared exactly once in `index.css` as a `--day-*` or
`--night-*` token. Two short blocks then map one of those sets onto the generic
names (`--face`, `--hand`, …) that the rest of the stylesheet reads, so
adjusting a shade means editing a single line:

```css
:root[data-period="night"] {
    color-scheme: dark;
    --face: var(--night-face);
    --hand: var(--night-hand);
    /* ... */
}
```

`index.js` owns the decision and does nothing more than stamp one attribute:

```js
function periodFor(hour24) {
    const isDay = hour24 >= DAY_START_HOUR && hour24 < NIGHT_START_HOUR;
    return isDay ? "day" : "night";
}
```

`applyPeriod()` writes `data-period` to `<html>` and updates the
`<meta name="theme-color">` tag so the browser's own chrome matches the dial. It
returns early unless the period actually changed, so a sweeping clock performs
one comparison per frame and no DOM writes until 06:00 or 18:00 arrives — at
which point the dial turns over by itself, with no reload.

**Boundaries** are the two constants `DAY_START_HOUR` and `NIGHT_START_HOUR` at
the top of `index.js`. They are local whole hours on a 24-hour clock; day is the
half-open interval `[DAY_START_HOUR, NIGHT_START_HOUR)`.

**Before the script runs** there is no time to read, so the day palette is the
default on `:root` — which also means the dial stays correctly styled if
JavaScript never runs at all. One refinement avoids a flash of bright orange for
someone opening the page at night with their system in dark mode:

```css
@media (prefers-color-scheme: dark) {
    :root:not([data-period]) { /* night palette */ }
}
```

The `:not([data-period])` scope means this applies only until `index.js` stamps
the attribute, after which the time is authoritative and the system preference
is ignored.

Nothing in the stylesheet transitions between the two palettes. A fade would be
wasted on a dial nobody is watching at 06:00, and a `transition` on `.hand`
would fight the per-frame `transform` that drives the sweep.

### Tick cadence

`start()` is idempotent — it cancels any pending frame or timeout, then begins
whichever cadence currently applies:

| Condition | Driver | Behaviour |
|---|---|---|
| Default | `requestAnimationFrame` | Repaints once per display frame; the browser suspends it while the tab is hidden. |
| `prefers-reduced-motion: reduce` | `setTimeout` | Repaints once per second, each timeout re-aimed at `1000 - (Date.now() % 1000)` ms. |

Two events re-enter `start()`:

- a `change` on the `prefers-reduced-motion` media query, so the cadence follows
  the visitor's preference without a reload;
- `visibilitychange`, which stops the clock when the tab is hidden and repaints
  immediately on return, where background timers may have been throttled.

The readout is only written when its formatted string actually changes, so a
sweeping clock performs one DOM write per second rather than one per frame.

---

## Running the application

No build and no dependencies — open the file, or serve the directory.

```bash
# Open directly
start index.html                 # Windows
open index.html                  # macOS
xdg-open index.html              # Linux
```

```bash
# Or serve it (recommended — this is the context the CSP is written for)
npx serve .                      # http://localhost:3000
python3 -m http.server 8000      # http://localhost:8000
```

In VS Code, the **Live Server** extension also works: right-click
`index.html` → *Open with Live Server*.

> Serving over `http://` or `https://` is preferable to the `file://` protocol.
> The application itself works from `file://`, but origin-dependent browser
> behaviour — including Content Security Policy enforcement — only matches
> production when the page is served.

### Deploying

Publish the repository root as a static site. No configuration is needed:
GitHub Pages, Netlify, Vercel, Cloudflare Pages and S3 static hosting all serve
`index.html` as the directory index out of the box.

---

## Browser support

Any current version of Chrome, Edge, Firefox or Safari. The feature floor is set
by:

| Feature | Minimum |
|---|---|
| CSS `aspect-ratio` | Chrome/Edge 88, Firefox 89, Safari 15 |
| CSS `inset` | Chrome/Edge 87, Firefox 66, Safari 14.1 |
| `dvh` units | Chrome/Edge 108, Firefox 101, Safari 15.4 |
| `MediaQueryList.addEventListener` | Chrome/Edge 39, Firefox 55, Safari 14 |

Internet Explorer is not supported — the layout depends on CSS custom properties
and `aspect-ratio`.

---

## Accessibility

- The dial carries `role="img"` with `aria-label="Analogue clock face"`. Its
  ticks and hands convey nothing individually, and the time is already available
  as text, so exposing it as one labelled image avoids announcing twelve
  meaningless elements.
- The readout is a `<time>` element with an ISO 8601 `datetime` attribute,
  giving assistive technology and parsers an unambiguous value.
- `aria-live="off"` is set explicitly on the readout. It is the default, but it
  is stated to record the intent: a clock that announced itself every second
  would be unusable with a screen reader.
- `prefers-reduced-motion: reduce` replaces the sweep with a once-per-second
  step, and is honoured live rather than only at load.
- Both palettes were checked against WCAG 2.1. The readout clears the 4.5:1
  required of text (1.4.3) on both ends of its background gradient — 10.81:1 and
  8.20:1 by day, 13.73:1 and 10.74:1 at night. Hands and hour marks clear the
  3:1 required of graphical objects (1.4.11); the tightest margin is the day
  second hand at 3.58:1.
- `color-scheme` is declared per period (`light` by day, `dark` at night), so
  scrollbars and other native UI follow the dial rather than contradicting it.
  `<meta name="theme-color">` is updated alongside it.

---

## Security

The attack surface is very small. The following were checked:

| Area | Finding |
|---|---|
| Supply chain | No dependencies, no package manifest, no CDN or external origin of any kind. Nothing to audit or update. |
| Injection | There are only three dynamic DOM writes: `readout.textContent`, the `transform` on each hand, and the `data-period` / `theme-color` attributes. None parses markup, and all four values are derived from the system clock rather than from input. There is no `innerHTML`, `eval`, `new Function`, `document.write` or inline event handler anywhere in the project. |
| Untrusted input | There is none. The sole data source is the local system clock — no network requests, no storage, no cookies, no URL or query-string parsing, no user input. |
| Content Security Policy | Enforced via `<meta http-equiv>`: `default-src 'none'` with `script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`, `base-uri 'none'` and `form-action 'none'`. No `unsafe-inline` or `unsafe-eval` is required. |
| Inline styles | None in the markup — the hour-mark indices were moved into the stylesheet precisely so `style-src` could stay strict. Hand angles are set through the CSSOM (`element.style.transform`), which `style-src` does not restrict. |
| Privacy | Nothing is transmitted or persisted. `toLocaleTimeString()` reads the locale the browser already exposes to every page. |
| Outbound links | None, so no `target="_blank"` / `rel="noopener"` exposure. |

The strict CSP is defence-in-depth rather than a fix for a known hole: it means
that if markup is ever added carelessly, an injected `<script>` or remote asset
fails closed instead of executing.

---

## Maintenance notes

### Changing the look

| To change | Edit |
|---|---|
| Colours, either palette | The `--day-*` / `--night-*` tokens in `:root` at the top of `index.css` — each shade is declared there exactly once |
| When day becomes night | `DAY_START_HOUR` and `NIGHT_START_HOUR` at the top of `index.js` |
| Browser chrome colour | `THEME_COLOUR` in `index.js` — keep it matching `--day-bg-a` / `--night-bg-a` |
| Dial size | The single `.clock { width: min(80vw, 60vh, 26rem) }` rule — everything inside is a percentage and rescales with it |
| Hand proportions | `.hand--hour`, `.hand--minute`, `.hand--second` (`width` / `height` / `top` as percentages of the dial) |
| Readout format | The `toLocaleTimeString()` call in `paint()` — pass a locale and/or an `Intl.DateTimeFormat` options object |

### Relationship to the original build

This is a renovation of an earlier version of the clock. The behaviour is
unchanged — it is still an analogue clock showing local time — but the
implementation differs in ways worth knowing when reading older copies:

- The dial was a `40vw` square backed by `clock.png`. It is now drawn in CSS and
  constrained on both axes, so it no longer renders tiny on a phone, enormous on
  a desktop, or blank if the image fails to load. The image survives, unused, at
  `assets/clock.png`.
- The script assigned its variables with no declarations, creating implicit
  globals that would throw outright under strict mode, and reached its elements
  as bare `window` properties by `id` — a legacy behaviour that breaks on any
  name collision. All state is now declared, and elements are resolved with
  `getElementById` and validated at startup.
- The clock container sat between `</head>` and `<body>`, which is invalid HTML
  that browsers silently relocate. It is now inside `<body>`.
- The script was loaded in `<head>` without `defer`, so it ran before the
  elements it targeted existed. It is now deferred.
- The first tick ran a full second after load, leaving the hands at 12:00 until
  then. The clock now paints immediately.
- The second hand jumped once per second; it now sweeps, except under reduced
  motion where stepping is the intended behaviour.
- The original had no theming at all: three black hands at `opacity: 0.8` over
  the PNG face, identical at every hour. The day/night palettes are new.

The angle formulas were preserved rather than reinvented, with two deliberate
refinements:

| Hand | Original | Now | Difference |
|---|---|---|---|
| Second | `6 * s` | `6 * s` (plus the millisecond fraction when sweeping) | Identical on each whole second |
| Minute | `6 * m + s / 10` | `6 * (m + s / 60)` | Algebraically identical |
| Hour | `30 * h + m / 2` | `30 * (h % 12 + (m + s / 60) / 60)` | Agrees exactly on the minute; carries seconds in between, so the hand is never more than 0.5° behind where it belongs |

The `% 12` is a tidying rather than a fix: the original produced angles above
360° after midday (`30 * 15` = 450°), which CSS renders identically to 90°.
