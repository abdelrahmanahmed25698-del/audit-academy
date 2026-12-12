# Keyboard and focus audit — live site, both languages

Scope: `https://auditdose-en.pages.dev` and `https://auditdose.pages.dev`, keyboard only
(no mouse, no scripted `.click()` on focusable elements), 1280×900, Chromium.
Routes per locale: `/`, `/learn/`, a lesson, `/standards/`, `/calculators/`, `/map/`,
`/reference/`, `/videos/` plus `/404` and `/offline`.

Tooling added: `tools/audit-keyboard.js` (live audit, `--locale=ar,en --json`) and
`tests/suite-keyboard.js` (regression suite, registered in `tests/run-all.js`).

## Findings, ranked

### ERROR — `/reference/` had no skip link at all (ar + en)
Evidence: on both live `/reference/` pages the first `Tab` landed on the language switch
inside `.ref-topbar`; no `.skip` anchor exists in the served markup, while every other
route has one. A keyboard user had to tab the topbar and the whole sidebar on every visit.
Fix: added the skip link plus `<main id="main" tabindex="-1">` to `ar/reference.html` and
`en/reference.html` (the sidebar keeps its own heading order).

### MAJOR — drawer closed but focus never came back to `#menu` (5 routes × 2 locales)
Evidence: open the sections drawer with `Enter` on `#menu`, press `Escape` — the drawer
closes, `aria-expanded` returns to `false`, but `document.activeElement` is a page element
(`A` on `/learn/`, `SUMMARY` on `/standards/`, `SELECT` on `/calculators/`). The learner
restarts their tab journey from the top of the page.
Cause: `toggleMenu()` focused `#navigation [aria-current=page]` — a node in `.mast`, which
`setDrawerBackgroundInert(true)` makes inert immediately afterwards, so focus was dropped.
Fix (`ar/assets/core.js`, `en/assets/core.js`): set the background inert first, then focus
the current item **inside** the rail; the existing `closeMenu()` still restores `#menu`.

### MAJOR — focusable SVG stations on `/map/` had no visible focus ring
Evidence: `Tab` to a `<g tabindex="0">` station on `/map/` and the computed outline is
`none` — the station is reachable but indistinguishable from an unfocused one.
Fix: `svg [tabindex]:focus { outline: 2px solid var(--accent); outline-offset: 2px; }` in
both `academy.css` files, verified by measuring the computed outline after real `Tab`.

### MAJOR — the drawer's Tab trap leaked (found by the new suite)
Evidence: the trap's focusable list was `a[href],button:not([disabled])`. The drawer also
contains `summary`/`select` controls, so one `Tab` from those left the modal; the guard only
recovered on the *next* keypress.
Fix: the trap now covers `input`, `select`, `textarea`, `summary` and `[tabindex]`, and wraps
by index, so an unknown focus target pulls focus back to the first item.

### MINOR — `Ctrl/Cmd+K` and `/` did nothing on `/standards/` and `/reference/`
Evidence: the shortcuts worked on `/`, `/learn/`, `/calculators/` and `/videos/` but a
keypress on `/standards/` or `/reference/` never opened the palette.
Fix: one document-level handler in `core.js` (both locales) opens the palette for
`Ctrl/Cmd+K` and for `/` when focus is not in a field, and ignores auto-repeat.

### MINOR — palette closed with focus on `<body>` (found by the new suite)
Evidence: `Escape` in the palette closed it, but focus went to `<body>` or to an unrelated
button when the palette was opened by shortcut (`showModal()` restores focus to whatever was
focused before it opened — `<body>` in that case).
Fix: `openSearch()` remembers the trigger, and a `close` listener returns focus to it (or to
`#open-search`) with a next-frame re-assert.

## Verified as already correct (no change)

* Skip links on `/`, `/learn/`, `/standards/`, `/calculators/`, `/map/`, `/videos/`, `/404`,
  `/offline` are the first Tab stop and move focus into `<main>`.
* No keyboard trap anywhere: `Shift+Tab` from the first control and `Tab` past the last one
  both keep moving on every route, including `/itemexam/` and the long `/reference/` page.
* The drawer and the palette both keep `Tab` inside while open, and `Escape` closes them.
* Palette arrow-key navigation (`ArrowDown` → first result, `Enter` → follow it) works in
  both languages, including with an Arabic query.
* The lesson accordion, calculator inputs and quiz options are all reachable and operable
  from the keyboard with a visible ring.

## Checks

* `node tests/suite-keyboard.js` → 20/20 checks passed (both locales).
* `node tests/run-all.js` → 564/564 checks passed.
* `node tools/audit-keyboard.js --locale=ar,en --json` → live audit, `--live` evidence above.

Branch `appjet` only; `main` untouched and nothing was deployed.
