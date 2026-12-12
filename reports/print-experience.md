# Print experience — audit and prototype

Scope: printing a lesson (`/learn/`), a standard summary (`/standards/`), the reference page
(`/reference/`) and the exam route (`/itemexam/`) in both locales. Branch `appjet` only; `main`
untouched, nothing deployed.

Method: `tools/audit-print.js` drives Chromium in print media emulation and records, per route:

| measurement | what it means |
| --- | --- |
| `ink` | area of near-opaque dark surfaces, in cm² and as % of one A4 sheet |
| `prints:` | chrome elements that still occupy paper (nav, footer, button, input, select, video) |
| `controls` | count of interactive controls that print |
| `spoilers` | answer/solution blocks visible on paper |
| `dir` | computed direction of `html` / `body` / `main` |
| `ltr-islands` | `dir="ltr"` elements whose text contains Arabic |
| `overflow` | horizontal overflow in print layout |
| `pages` | estimated A4 page count |

Two modes: `--live` (the deployed sites) and `--local` (the repo, each locale served on its own
origin). Usage:

```bash
node tools/audit-print.js            # both locales, live
node tools/audit-print.js --live     # explicit
node tools/audit-print.js --local    # repository tree, one origin per locale
node tools/audit-print.js --json     # machine-readable
```

## Findings before the change (live sites, today's content)

Ranked by what it costs a learner who actually presses Ctrl+P.

**1. Critical — a standard page prints ~7,000 cm² of solid ink.** `/standards/` prints
7,358.6 cm² (en) and 6,855.7 cm² (ar): that is 1181% and 1100% of a single A4 sheet covered in
near-black, across 207 dark surfaces. In practice the page prints as a stack of black panels —
several sheets of toner per copy, and the text inside them is unreadable for anyone whose print
settings have "background graphics" off (which is the default in Chrome). The `<video>` player and
the row `.actions` also print, so every one of the 343 links and the media chrome lands on paper.

**2. Critical — quiz answers are spoiled on paper.** `/reference/` prints 105 `.answer` blocks per
locale with the solution visible, right under each question. Printing a page to practise on is
therefore pointless: the answer is already on the sheet. (`/learn/quiz/` grades correctly on
screen, but the reference drills print their answers.)

**3. Major — lessons print the site's furniture.** `/learn/` prints nav, footer, buttons, inputs
and selects: 134 controls, 509.8 cm² (en) / 516 cm² (ar) of ink, 65 dark surfaces, 139 links.

**4. Major — the exam route prints its own controls.** `/itemexam/` prints 10 controls and its
view header; low ink (4.2 cm²) but the sheet is unusable as a paper test.

**5. Minor — dark theme was already patched for print, but only partially.** The existing layer
redeclares dark tokens under `@media print`, yet the palette block later in the same sheet
redeclared them unconditionally, so a dark-theme user printed near-white ink on white. A rescue
block existed for this; the new layer keeps the fix and extends it to the surfaces the rescue
missed.

**6. Arabic RTL — correct, with one pre-existing island.** `html`, `body` and `main` all compute
`direction: rtl` on the Arabic pages, so Arabic prints right-aligned. One mixed heading
(`Exposure Drafts — مشروعات قيد التطوير`, 2 occurrences in `ar/reference.html`) was wrapped in a
single `<bdi dir="ltr">`, which ordered the Arabic half left-to-right on paper. Fixed by splitting
the island (see below); Arabic pages now report 0 LTR islands holding Arabic text.

## The prototype

Four files, no new dependency, no build step:

- `en/assets/enhance.css` and `ar/assets/enhance.css` — a print layer in the sheet every lesson,
  standards, exam and assertions route already loads.
- `en/reference.html` and `ar/reference.html` — the same rules inline as `<style media="print">`,
  because the reference pages link no external stylesheet at all.

What it does:

- **Suppresses chrome**: nav, footer, buttons, inputs, selects, the video player, the rail/side
  panels, the toolbar and anything marked `.no-print`.
- **Flattens ink**: white page, black text, neutral borders, shadows off, and the dark-theme tokens
  overridden under print so a dark-mode learner does not print white-on-white.
- **Suppresses answers**, so a printed quiz is a test rather than an answer sheet.
- **Keeps study content.** This is the one that needed a correction: the first draft hid `.nav`,
  `.module-guide` and `.thread`, which are teaching content, not chrome. `tests/suite-print.js`
  caught it and the rules were narrowed.
- **Preserves Arabic RTL** explicitly rather than by inheritance:
  `html[dir="rtl"] body{direction:rtl;text-align:right}`, forced `rtl` on `.ref`, `.sub`, `.muted`,
  `.num`, and `ltr` isolation on `.en-term`, `code` and external links — the Latin fragments inside
  Arabic prose keep their order, and the surrounding paragraph keeps its right alignment. The layer
  deliberately does **not** force `text-align:left` on `bdi[dir="ltr"]`: the attribute already
  isolates the run, and forcing the alignment pulled mixed headings to the wrong edge.

## Before / after

Same content, same detector: the pristine snapshot (`d2d29df`) checked out beside the patched tree.

| measurement | before | after |
| --- | --- | --- |
| total ink, all routes | 80.8 cm² | 0 cm² |
| dark surfaces | 240 | 0 |
| printed controls | 152 | 0 |
| answer spoilers | 210 | 0 |
| estimated pages | 446 | 433 |
| `/standards/` pages (en / ar) | 67 / 52 | 36 / 28 |
| Arabic LTR islands holding Arabic | 1 | 0 |

The live sites measure larger than this baseline because their content has grown since the
snapshot; that is why the before/after pair above uses identical content rather than live numbers.

## Verification

- `node tests/run-all.js` → **566/566 passed**, including `tests/suite-print.js` (en + ar).
- `node tools/audit-print.js --local` → ink 0 cm², dark surfaces 0, printed controls 0, spoilers 0,
  `dir rtl/rtl/rtl` and 0 LTR islands on every Arabic route, 0 overflow.
- Direct probe on `ar/reference.html` in print emulation: `html`/`body`/`main` all `rtl`, and the
  mixed heading now measures `text-align: right` with no LTR island.

## Honest notes

- The detector counts only *near-opaque dark surfaces* as ink; it does not model toner per page for
  text, so the ink figures compare like with like rather than predicting a real cost per copy.
- `[data-correct]` is the question *wrapper* (plain black, no marker), and `.ix-body` /
  `.as-card-body` are study content; all three were removed from the spoiler list after inspecting
  the rendered output, so the "210 spoilers" figure is answers only.
- Printing a quiz now yields no answer key at all. That is deliberate for a practice sheet; if a
  key is wanted, the right place is an explicit "print with answers" control, not a silent default.
- Page counts are an A4 estimate from content height, not a real print job.
