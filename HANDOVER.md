# HANDOVER — everything built on `appjet`, in porting order

**Branch:** `abdelrahmanahmed25698-del/audit-academy@appjet`
**Base:** 1 December 2025 snapshot · **363 commits** · **265 files changed** (49.8k insertions)
**Status:** full suite `node tests/run-all.js` → **625/625 checks passed**. `main` untouched. Nothing deployed.

This is a prototype branch, not a release candidate. Every change below was verified against
locally served copies of the branch's own trees (`tests/lib/harness.js` starts one static server
per locale, mirroring the two live origins). Nothing here has been verified inside the live
Cloudflare deployment, and the branch's *content* is 12 days older than the live site.

---

## 0. Read this before porting anything

Four facts determine how every item below must be adapted.

1. **Content on the branch is stale — port code, never data.** Branch snapshot vs live:
   glossary 55 → **148** cards per locale; standards 131 → **132**; videos 104/104 → 104/104
   (sets match, titles have moved); question bank and `learning.js` rows have changed.
   Copying any content file from this branch to production would *delete live content*.
2. **The branch restructured the tree; the live deployment did not.** The snapshot had a single
   root site (`index.html`, `reference.html`, `_headers`, `robots.txt`, `sitemap.xml`, `404.html`);
   the branch moved everything into `ar/` and `en/` subtrees served per origin. Do **not**
   reproduce that restructure on the live repo — remap the paths in each patch instead.
   Item paths below are given as `<locale>/…` for that reason.
3. **The branch runs without the production CSP.** `ar/_headers` / `en/_headers` exist on the
   branch and are validated locally, but every local test ran with no CSP applied. Any inline
   script edit changes a CSP hash — after porting inline-script work run `node tests/generate-csp.js`
   or the live page will break, not degrade.
4. **One storage key, two origins.** Learner state lives under
   `audit-accounting-academy-ultimate-v1` on each origin separately. Every patch must keep
   read-compatibility with payloads already stored by live learners (no renames, no shape changes
   without a migration path).

---

## 1. Wave 1 — security and data integrity (port first, small diffs)

| # | What it is | Live problem it solves | Adapt because of the snapshot |
|---|---|---|---|
| 1.1 | **Storage-poisoning XSS fix** — `esc()` helper + `esc(resume.title)` in `<locale>/assets/portal.js` `refresh()` | A poisoned `lessonTitle` in localStorage rendered as live markup in the home resume strip; proved executed (`window.__xss=1`) in both locales | Pure code, 6 lines per locale. Port as-is; re-run the probe against live to confirm the live bundle's own handling |
| 1.2 | **Carry-over merge validation** — `<locale>/assets/core.js` `mergeProgress()` | `#carry=` payload could write unvalidated, arbitrary-length values into progress keys | Strings only, ≤120 chars. Must not reject payloads that live learners already carry |
| 1.3 | **Resilience contract** — `core.js` storage state machine (`ok / corrupt / corrupt-salvaged / full / blocked`), salvage of truncated payloads, original kept under `…-unreadable`, four distinct EN/AR messages, `persist()` returns boolean | Corrupted, full or blocked storage silently lost learner progress; quota was reported as "blocked browser" | Coupled to `reference.html` inline script → **changes a CSP hash**. Also touches the save path every page uses: port alone, then re-run `suite-resilience` against live |
| 1.4 | **Truthfulness pack** — 404 page with search + nav, resume strip showing the stored lesson instead of onboarding text, videos page single `h1` and consistent counts | 404 stranded learners with 4 links; resume strip lied; videos page contradicted itself (104 vs "60 of 104") and had two `h1`s | The videos page markup on live differs (counts already differ) — re-apply the fix to live markup, don't copy the file |
| 1.5 | **Foundational bug fixes already landed** — dangling `aria-labelledby` on the home view, non-idempotent `search-categories` `innerHTML +=`, `print()` details-restore fallback; Arabic heading letter-spacing; assertion chips that could not wrap in RTL | Real defects found in the original review; the Arabic CSS ones broke headings and chips at 375 px | Code-only, minimal declarations. Safe to port individually |

**Why first:** every item is small, self-contained, and protects learner data or prevents a
security hole. None depends on the content refresh.

## 2. Wave 2 — accessibility and learner-facing correctness

| # | What it is | Live problem it solves | Adapt |
|---|---|---|---|
| 2.1 | **Accessibility label pack** — labels for the 123 note textareas in `/reference/`, the 10 unlabelled calculator fields (incl. materiality), the 5 standards filter chips, and the learn "next" links | 138 unlabelled controls per language: screen-reader users cannot operate notes, calculators or filters | Label *pattern*, not markup: live `/reference/` builds its 123 textareas from a data loop — apply the labelling inside that loop. Suite asserts unlabelled count = 0 for these patterns |
| 2.2 | **Dead standard deep links** — hash → `setStatus('all')` in `<locale>/assets/standards.js` | Search results pointed at `/library/#std-…` anchors that only render once the hidden rows are unhidden | Also correct the "13 future standards" copy: the real split is 4 future + 5 withdrawn + 4 non-binding. Live has 132 entries, branch 131 |
| 2.3 | **Practisable practice** — `/progress/` questions wired to the same answering/grading path as `/learn/quiz/` | Practice questions rendered with no options; learners could not answer them | Live `/progress/` markup has moved on; port the wiring, verify counters still write to the same `practice` records |
| 2.4 | **Cross-origin progress handoff** — `packHandoff` / `unpackHandoff` / `mergeProgress`, `wireHandoffSwitch`, honest notice | Switching Arabic ↔ English loses progress because the languages live on different origins with separate localStorage | **Interim only, and a decision for you.** It works and is tested both directions with existing stored progress preserved, but it does not remove the origin split. Progress travels in the URL fragment: not sent to a server, but visible in history and in a shared link — keep it an explicit user action, never automatic. The real fix is same-origin restructuring, which only you can decide |

## 3. Wave 3 — learning value (new capability, port after the above is stable)

| # | What it is | Live problem it solves | Adapt |
|---|---|---|---|
| 3.1 | **Spaced-repetition queue** — `learning.js` scheduling over existing `practice` records, due-first ordering, ladder 1/3/7/14/30 days, 10 min on a miss | Stored streak/wrong/due data existed but nothing surfaced *what to review today* | Pure logic over existing records — the safest feature to port. Verify against a real live learner payload shape |
| 3.2 | **Term drill integrated with SR** — `<locale>/assets/termdrill.js` writing `term:<id>` into the shared `practice` map, counted in `/progress/` queue summary | Glossary had no drill and no memory of what the learner got wrong | Live glossary is 148 terms vs 55 on the branch — the drill reads ids at runtime, so it adapts; but test it against the live id set |
| 3.3 | **Local-only progress report** — `<locale>/assets/report.js` + `/progress/` mount; strengths, weak topics, due reviews, streak; CSV/JSON export | Learners had no way to see or take their own progress; no backend exists to add one | Reads only stored data. Keep the "honest about data limits" copy — it is what makes it trustworthy |
| 3.4 | **Shareable calculator links** — validated `?mt=` etc. state for materiality and audit-risk | Learners could not send a colleague the same calculation | Validation must reject malformed params without breaking the page; live calculator fields may have changed names — remap |

## 4. Wave 4 — discovery, performance, offline (each must be re-derived against live)

| # | What it is | Live problem it solves | Adapt |
|---|---|---|---|
| 4.1 | **SEO fixes** — `hreflang` between the two origins, canonical, sitemap completeness, OG/structured data (`tools/seo.js`, `suite-seo.js`) | Two origins with no `hreflang` link: Google sees duplicates and the wrong locale | Re-run the tool against live first — the route list on the branch is 12 days old |
| 4.2 | **Search quality** — synonym coverage parity, Arabic normalisation (hamza/teh-marbuta), standard-code ranking, cross-language matching (`tools/audit-search.js`) | Arabic queries with variant spellings returned nothing; `ISA 540`/`IFRS 15` ranked poorly | Pure query logic; port the normaliser, re-check synonym lists against live content |
| 4.3 | **Route-level lazy JS** — deferred non-critical scripts on `/map/`, `/itemexam/`, `/standards/` (`suite-lazy-js.js`) | Those three routes are the heaviest on the live site | Script tags on live pages differ — re-derive each route's true dependency list, then prove the route still works |
| 4.4 | **Media weight pattern** — width variants + `srcset`/`sizes`/`loading`/`decoding`/dimensions, `tools/optimise-media.js apply` | Heaviest assets dominated page weight; hero images unresponsive | **Regenerate from live masters, do not copy the webp files.** Note the trap: the homepage hero and cover cards are rendered at *runtime* by `portal.js` (`COVER_W` + `founder-96` template), so static HTML scanning misses them and double-counts downloads. Scroll before measuring (`tools/verify-media-local.js`) |
| 4.5 | **PWA / offline completeness** — `sw.js` cache lists, update behaviour, install experience (`tools/audit-pwa.js`, `suite-pwa.js`) | Some routes/assets break offline; stale cache after deploy | Cache lists name routes that changed — rebuild them from the live route map and bump the cache version |
| 4.6 | **CSP + HSTS headers** — `ar/_headers`, `en/_headers`, `README-HEADERS.md`, `tests/generate-csp.js`, `suite-headers.js` | Live site has **no CSP and no HSTS** while frame/nosniff/referrer/permissions exist | **Last in this wave, and only after every inline-script edit is final.** Hashes are content-derived: port after 1.3, 4.3, 4.5 or the site breaks. Justify each directive against what the live pages actually load |

## 5. Wave 5 — port the auditors as CI, not the findings

`tools/` + `tests/` are the most reusable thing on this branch: they encode every invariant
discovered across all queues. Port them as repository checks that run against the live tree
(or a served copy), and let them fail the build:

`tools/audit-standards.js` (counts, anchors, cross-refs, deep links) · `tools/audit-glossary.js`
(parity, duplicates, thin definitions, AR-term drift) · `tools/audit-videos.js` (per-language
counts, links, posters) · `tools/parity-check.js` (AR vs EN section-by-section text volume) ·
`tools/audit-search.js` · `tools/audit-media.js` + `tools/verify-media-local.js` ·
`tools/audit-keyboard.js` · `tools/audit-print.js` · `tools/audit-pwa.js` +
`tools/verify-pwa-offline.js` · `tools/audit-resilience.js` · `tools/seo.js` ·
`tests/question-bank.js` (duplicates, option bias, missing explanations, answer-not-in-options) ·
`tests/security-xss.js` (payload probes, injected vs executed) ·
`tests/production-tree.js` (structure/counts against a target tree).

Suites are wired into `tests/run-all.js` (25 suites). Contract: each suite module must export an
**async function** — `run-all` does `await require(path)()`.

---

## 6. What should NOT be ported

- **Any content payload from the snapshot** — `learning.js` glossary rows, `standards.js` `DATA`,
  video lists, question bank, `sitemap.xml`, `robots.txt`. Port the *code* and re-apply it to the
  live data. This is the single biggest way to damage the live site while "porting a fix".
- **The `ar/` + `en/` directory restructure.** It is a prototype convenience; the live deployment
  is two origins. Adapting paths is cheap, restructuring the live repo is not.
- **Generated media binaries** (`ar/media/*.webp` variants, icons). Regenerate from live masters;
  the branch's crops are 12 days and one content revision behind.
- **`reports/*`** — evidence of the 1 December state, kept as history. `reports/parity-live.*`,
  `reports/standards-integrity.md`, `reports/keyboard-focus.md`, `reports/print-experience.md`,
  `reports/resilience.md`, `reports/security-xss*.{md,json,txt}`. Useful to read, wrong to ship.
- **The "13 future standards" explanation** — it is factually wrong (4 future + 5 withdrawn +
  4 non-binding). Do not carry that copy forward.
- **The `#carry=` handoff as a permanent answer** to the two-origin problem. Ship it only as an
  explicit, clearly explained transfer action, or replace it with the same-origin restructure.
- **The 404 `robots.txt`/`sitemap.xml` at repo root** — replaced by per-locale files; porting the
  old ones would point crawlers at the branch layout.

---

## 7. What is *not* proven

- Every branch result comes from locally served trees **without** the production CSP. Header work
  is validated against the branch's own pages only.
- The live bundle was never inspected: the resume-strip XSS could not be reproduced live, which
  means live either derives the title from content or validates it on load — I could not confirm
  which, so treat 1.1 as "port and verify", not "live is vulnerable".
- The live site is 12 days ahead; counts quoted here (148 glossary, 132 standards, 104/104 videos)
  are what the live site served during these audits, not a guarantee for today.
- No fuzzing, no DOM-clobbering payloads, no server-side testing, no third-party service touched.
- `audit-academy-production` is a video pipeline with no HTML and AppJet has no write access to it.

---

## 8. Verification

```
node tests/run-all.js                     # 625/625 checks, 25 suites
node tests/run-all.js --only resilience   # single suite
node tools/audit-standards.js --live --json
node tools/parity-check.js --live
node tests/question-bank.js --live
```

Last full run on `appjet`: **625/625 passed**. Dependency scan: **not_applicable** (no manifest,
no lockfile — this is a static site), which says nothing about source-level security; that is
covered by `tests/security-xss.js`.
