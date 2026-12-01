# Analogue Clock

## Application Overview

A single-page analogue clock showing local system time, with a continuously
sweeping second hand and a localised digital readout beneath the dial. The whole
face — rim, hour marks, hands and centre pin — is drawn in CSS, so the page
loads no images, has no build step and carries no third-party code.

The dial holds two palettes and turns itself over with the hour: burnt orange on
white through the day, silver and lilac on deep plum at night.

## Key Features

- **CSS-drawn dial** — twelve hour marks positioned by rotation, with every
  third mark drawn longer and darker as on a real dial. No image asset is
  loaded.
- **Continuous sweep** — hands are driven by fractional time, so the hour hand
  sits halfway between 3 and 4 at half past three rather than stepping in 30°
  jumps.
- **Frame-aligned repaint** via `requestAnimationFrame`, which matches the
  display refresh rate and suspends automatically while the tab is hidden.
- **Reduced-motion cadence** — under `prefers-reduced-motion: reduce` the hands
  step once per second instead of sweeping, honoured live without a reload.
- **Drift-free stepping** — each stepped timeout is re-aimed at the next whole
  second, so the handler's own run time never accumulates as drift.
- **Digital readout** in a `<time>` element, formatted with
  `toLocaleTimeString()` and carrying a machine-readable ISO 8601 `datetime`
  attribute.
- **Automatic day/night dial** switching at 06:00 and 18:00 local time, with no
  reload, including the browser's own `theme-color` chrome.
- **Dual-axis sizing** — `min(80vw, 60vh, 26rem)` keeps the dial fully visible
  in portrait and landscape with no media-query breakpoints.
- **Strict Content Security Policy** and a `<noscript>` notice.

## Technology Stack

| Layer | Technology |
|---|---|
| Markup | HTML5 |
| Styling | CSS3 — custom properties with property-to-property indirection, `color-scheme`, `aspect-ratio`, `clamp()`, `min()`, `transform-origin`, `nth-child` |
| Logic | Vanilla JavaScript (ES2015+), strict mode |
| Browser APIs | `Date`, `Intl` (via `toLocaleTimeString`), `matchMedia`, `requestAnimationFrame`, Page Visibility |
| Dependencies | None |
| Build tooling | None |

## Technical Implementation

**Dial geometry.** Each hour mark is a full-height sliver pinned to the dial's
centre and rotated about it, with the visible dash drawn by a `::before`
pseudo-element at its top. The rotation index lives in the stylesheet rather
than in a `style` attribute on each element, which keeps the markup free of
presentation and lets the page run with no `unsafe-inline` in `style-src`. Every
length inside the dial is a percentage of the dial itself, so the whole face
rescales from the single `.clock { width }` rule.

**Angle calculation.** `paint()` converts the current time into fractional units
before deriving angles, carrying the fraction of each unit into the next:
seconds take the millisecond fraction when sweeping, minutes take the second
fraction, and hours take the minute fraction. Each hand is then rotated by
`hours * 30`, `minutes * 6` and `seconds * 6` degrees. Because the stylesheet
centres each hand with `translateX(-50%)` and assigning `transform` replaces the
whole property, the translate is reapplied on every write.

**Palette switching.** Every colour is declared once as a `--day-*` or
`--night-*` token; two short blocks map one set onto the generic names the rest
of the stylesheet reads. The script owns only the decision, stamping a single
`data-period` attribute on `<html>` and updating `<meta name="theme-color">`.
The write is skipped unless the period actually changed, so a sweeping clock
performs one comparison per frame and no DOM writes until a boundary arrives.
The day palette is the default on `:root` so the dial stays correctly styled
before — or without — JavaScript.

**Tick cadence.** `start()` is idempotent: it cancels any pending frame or
timeout, then begins whichever cadence currently applies. It is re-entered on a
`prefers-reduced-motion` change and on `visibilitychange`, which stops the clock
while the tab is hidden and repaints immediately on return. The readout is
written only when its formatted string changes, so a sweeping clock performs one
DOM write per second rather than one per frame.

## Installation & Execution

No dependencies and no build. Open the file directly, or serve the directory.

```bash
# Open directly
start index.html                 # Windows
open index.html                  # macOS
xdg-open index.html              # Linux
```

```bash
# Or serve it (recommended — the context the CSP is written for)
npx serve .                      # http://localhost:3000
python3 -m http.server 8000      # http://localhost:8000
```

To deploy, publish the directory as a static site; no configuration is needed.
