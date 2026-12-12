# Mobile experience audit — live site, both languages

Method: `tools/audit-mobile.js` drives each locale tree in Chromium at **390×780**
(common phone) and **320×568** (narrowest phone still in use), with `isMobile`,
`hasTouch` and a real mobile UA. It measures tap-target geometry, horizontal
overflow, sticky-element occlusion, 200% text scaling, field font sizes and the
drawer. Findings were then re-measured against the live origins
`https://auditdose.pages.dev/` (Arabic) and `https://auditdose-en.pages.dev/`
(English).

Run it yourself:

```bash
node tools/audit-mobile.js                 # local ar/ and en/ trees
node tools/audit-mobile.js --live --json   # the two live origins
```

Fixes are pinned by `node tests/suite-mobile.js` (registered in `tests/run-all.js`).

---

## Ranked findings

### 1. MAJOR — every in-page anchor lands under the sticky topbar

Measured at 390px: the topbar is `position:sticky` and **69px** tall, while every
`[id]` element resolves `scroll-margin-block-start` to **0px**. Tapping a
section in the table of contents, a search result, or arriving from an external
`/reference#m5` deep link scrolls the heading to y=0, i.e. 69px behind the bar —
the reader lands mid-paragraph with no visible heading. This affects the two
longest documents (`/reference/`, `/standards/`) and every anchor the site's
search and cross-reference links produce.

Fix: `[id]{scroll-margin-block-start:81px}` (69px bar + 12px breathing room).
Measured after: the heading sits fully below the bar.

### 2. MAJOR — reference-page fields are 13px, so iOS zooms the whole page

`/reference/` holds 179 form controls. **32** of them computed `font-size:13px`
— `#bench`, `#omr`, `#pmr`, `#ctr`, `#ir` and their peers — plus `#search` at
14px. Safari on iOS zooms the viewport whenever a focused field is under 16px
and does not zoom back out, so a learner checking a benchmark ratio ends up on a
magnified page they must pinch to escape. Fix: force `16px` on
`input/select/textarea` below 700px. Measured after: 0 fields under 16px.

### 3. MAJOR — 88 tap targets smaller than 24×24px on one page

WCAG 2.5.8 (AA, 2.2) requires 24×24 CSS px unless the target is inline text.
Measured on `/reference/` at 390px, **88** targets failed:

| Pattern | Measured | Count |
|---|---|---|
| `.up-sources a` (source links) | 23px tall | 41 |
| `.ref a` / `.refs a` / `.rd-docs a` | 19px tall | 134 across routes |
| `.ref-lang` (EN switch in the reference toolbar) | 19×25px | 1 |
| `mast-nav a`, `footer nav a` | 23.6px tall | 7 on `/` |
| `p.foot-contact a` (LinkedIn) | 17px tall | 1 per page |
| `.calc-assumptions p > a` (citation links) | 20px tall | 20 on EN `/calculators/` |

Checkbox inputs inside `label.checkitem` (46 of the 88) are **not** findings:
they sit inside a text label, which is the inline-text exception — the label
text is the target and it is comfortably larger.

Fix: `min-height:24px` + `inline-flex` centring on those link patterns, and a
24×24 minimum on `.ref-lang`. Measured after: 0 sub-24px targets on `/`,
`/calculators/`, `/reference`, `/standards/` in both locales.

### 4. MINOR — sticky elements cover content only at the top of the page

The sticky topbar (69px) and the mobile tool rail (56px) overlap content when a
deep link or an anchor jump puts a heading at the very top. There is no
"content hidden while scrolling" defect: the bar is not translucent and page
padding accounts for it. This is the same root cause as finding 1 and is fixed
by the same rule.

### 5. PASS — the drawer, after checking it properly

Earlier live probing suggested the drawer might trap or clip long navigation.
Re-measured on a settled page at 390×780: `#navigation` is
`overflow-y:auto`, scrolls **3527px of content inside a 671px box**, reaches the
last link («Sources and How to Use» / «المصادر وكيفية الاستخدام»), whose target
is **44px** tall. Escape closes the drawer and returns focus to the toggle. In
Arabic the rail sits at `inset-inline-start:70px`, i.e. on the right edge —
correct RTL. **No finding.**

### 6. PASS — 200% text scaling

At 200% root font size, horizontal overflow measured **0px** on `/`,
`/calculators/`, `/reference`, `/standards/` in both locales, with no clipped
text nodes. An earlier run reported reflow, but it was not reproducible once the
page had settled and the measurement was taken after layout; I record 200% text
as **passing**, not as a defect.

### 7. Not a finding — "numeric fields missing inputmode"

The first pass counted `<select>` elements and `type=number` inputs as
"numeric text fields without `inputmode`". Both already raise the right keypad,
so this was a false positive in my own tool; the heuristic is now restricted to
`type=text|search` (`tools/audit-mobile.js`).

---

## Fixes on `appjet`

| File | Change |
|---|---|
| `ar/assets/academy.css`, `en/assets/academy.css` | appended phone-ergonomics block: anchor offset, 16px fields under 700px, 24px minimum on source/nav/footer/citation links, 24×24 `.ref-lang` |
| `ar/reference.html`, `en/reference.html` | same rules copied into the page's own screen `<style id="ref-topbar-css">` block — this page links no external stylesheet |
| `ar/calculators/index.html`, `en/calculators/index.html` | citation-link rule inside the page's own `<style>` |
| `tools/audit-mobile.js` | inputmode heuristic corrected |
| `tests/suite-mobile.js` | new suite, registered in `tests/run-all.js` |

No markup, copy, script or CSP hash changed — `style-src` already allows
`'unsafe-inline'`, and only scripts are hash-pinned, so the deployed CSP stays
valid.

## Test evidence

`node tests/suite-mobile.js` — 30 checks per locale (60 total): no horizontal
overflow at 390 and 320 on four routes, anchor margin ≥ topbar height, deep link
lands below the bar, no field under 16px, `.ref` links ≥ 24px, no sub-24px
target on four routes, drawer opens/scrolls/reaches its last link/closes on
Escape, and no reflow at 200% text.

Result: **passed, both locales** (`node tests/suite-mobile.js`,
`node tests/suite-seo.js` also re-run green after the style-block relocation,
revision 19).

## What I could not verify

- Real iOS Safari and Android Chrome: measurement is Chromium with mobile
  emulation, so the 16px zoom behaviour is verified as a font-size fact, not by
  observing the zoom on a device.
- The full 26-suite run (`node tests/run-all.js`) exceeded the 10-minute command
  deadline in this environment (exit 124, inconclusive), so the two affected
  suites were run directly instead of the whole set.
- These fixes are on `appjet` only, which is based on the 1 December snapshot;
  the live tree needs the same rules ported (see `HANDOVER.md`).
