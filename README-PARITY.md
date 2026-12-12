# Content parity checker (Arabic vs English)

`tools/parity-check.js` compares the two mirrored trees **section by section** and
reports where Arabic is thinner or missing. No dependencies, no build step: it
reads the served HTML, which is prerendered on every route.

## How to run it

```bash
# Live sites, all 32 mirrored routes, ranked report on stdout
node tools/parity-check.js

# Write machine-readable + markdown reports
node tools/parity-check.js --json reports/parity-live.json --md reports/parity-live.md

# One route, or the first five
node tools/parity-check.js --routes /reference.html
node tools/parity-check.js --limit 5

# Local trees instead of the live sites (offline, same logic)
node tools/parity-check.js --ar ./ar --en ./en

# Stricter or looser thin threshold
node tools/parity-check.js --threshold 0.9 --struct-threshold 0.9
```

| Option | Meaning |
| --- | --- |
| `--ar <url\|dir>` | Arabic root. Default `https://auditdose.pages.dev` |
| `--en <url\|dir>` | English root. Default `https://auditdose-en.pages.dev` |
| `--routes a,b` | Only these routes |
| `--limit N` | First N routes |
| `--threshold 0.8` | Text-ratio cutoff for the character-only fallback |
| `--struct-threshold 0.75` | Block-count ratio below which a section is thin |
| `--delay 150` | ms between requests |
| `--json <file>` / `--md <file>` | Write reports |
| `--quiet` | No per-route progress |

Exit codes: `0` clean, `1` findings (usable as a CI gate), `2` a route could not
be read.

## What it compares

For each route it parses every `<section>` and `<article>` inside `<main>`,
resolving nesting so a parent never double-counts its children. Units are
aligned across locales by their element key (`section#view-glossary>article#term-contract-asset`),
which the two trees share because both are generated from the same structure.
Navigation, header and footer chrome are excluded by scoping to `<main>`.

Per section it reports:

- **text ratio** — Arabic characters / English characters.
- **word ratio** — the same for words.
- **structural blocks** — paragraphs + list items + table rows + definition
  terms + headings, in each language. This is the language-independent signal.

A section is flagged as:

| Kind | Meaning |
| --- | --- |
| `missing` | Present in English, absent in Arabic |
| `empty` | Present but carries no text |
| `untranslated` | Arabic text is mostly Latin script (the English text was copied through) |
| `thin` | Fewer structural blocks than English — a paragraph, bullet, row or example is absent |
| `thin-text` | Structure matches but the Arabic text is under half the English length |

Findings are ranked by missing content volume: structural blocks first
(weighted by kind), then characters.

## Why text ratio alone is not enough

Arabic is denser than English. A faithful translation of the same sentence
usually needs 10–20% fewer characters, so a complete Arabic site scores below
100% everywhere — which is exactly what a naive character count reports as
"Arabic is thin". The structural block count is immune to that: a missing
paragraph or bullet is a count that does not match, whatever the script.

Both numbers are reported so the two effects stay distinguishable: `structure:
same` with a 54% text ratio is density; `structure: fewer` is missing content.

## The live result (32 routes)

```
Visible text:            English 1,150,727 chars   Arabic 836,223 chars  (73%)
Words:                                                              (77%)
Structural blocks:       English 7,248             Arabic 7,248        (100%)
Findings: 0 missing, 0 empty, 0 untranslated, 0 thin
```

Section keys match exactly on the routes checked by hand: `/glossary/` 150/150,
`/reference.html` 175/175, `/standards/` 135/135, `/assertions/` 12/12, with zero
one-sided sections. The 73–87% figures are Arabic character density, not absent
content — confirmed by reading the thinnest sections in both languages, e.g.
`/glossary/#term-contract-asset`: 190 English chars / 38 words vs 103 Arabic
chars / 23 words, the same three paragraphs and heading, the same meaning.

## Limitations

- **Structure is not semantics.** The checker proves a section exists with the
  same block count; it cannot prove the Arabic says everything the English says.
  The thinnest-sections table is the human review queue for that — the outliers
  in the current run were spot-checked and are faithful translations.
- Character and word ratios are proxies; they never prove translation quality.
- Only `<section>`/`<article>` inside `<main>` are units. Text that lives
  directly in `<main>` without a wrapper counts toward the route total only.
- Embedded English technical terms (`ISA 315`, `IFRS 15`) count as text in both
  trees, so they inflate Arabic volume slightly. The `untranslated` check exists
  to catch sections that are *entirely* English.
- The route list is discovered from the local `ar/` tree; a route that exists
  only on the live site must be passed with `--routes`.

## CI

`tests/suite-parity.js` runs the same comparison against the local trees and
fails if any section is missing, empty or structurally thin, so a section added
to one language only cannot ship unnoticed:

```bash
node tests/suite-parity.js
```
