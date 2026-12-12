# HANDOVER — everything built on `appjet`, in porting order

**Branch:** `abdelrahmanahmed25698-del/audit-academy@appjet`
**Base:** 1 December 2025 snapshot · **497 commits** on `appjet` (363 at the last handover)
**Status:** **1034/1034 checks across 33 suites**, all passing, no flakes (§12 has the per-slice
breakdown and how it was measured). `main` untouched. Nothing deployed.

The porting order, the per-item adaptation, the verification step and the risk of getting it wrong
are consolidated in **§8 — the porting runbook**. The wave tables above are the inventory and the
"why"; §8 is what to execute and in what sequence. **§9** is the costed same-origin vs two-origin
decision, which gates steps 17 and 18.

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
   (If the team chooses the same-origin option in §9, the restructure becomes the goal, but it is
   then done deliberately with a redirect map and a migration, not by copying this branch's tree.)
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

Suites are wired into `tests/run-all.js` (33 suites; `suite-live-audit.js` was added in the
consolidation round). Contract: each suite module must export an **async function** — `run-all`
does `await require(path)()`.

`tools/audit-live.js` is the umbrella over eleven of these areas (links, controls, counts, l10n,
contrast, perf, question bank, videos, standards, glossary, parity) and is the single command to run
against live after any port. See `README-LIVE-AUDIT.md`.

## 6. Wave 6 — learner experience (port after Waves 1–2; the four are independent)

| # | What it is | Live problem it solves | Adapt |
|---|---|---|---|
| 6.1 | **Mobile ergonomics** — `scroll-margin-block-start` on in-page anchors, 16 px phone form fields, 24 px touch targets, no horizontal scroll; `tools/audit-mobile.js`, `tests/suite-mobile.js` | At 390 px and 320 px: in-page jumps and deep links landed *under* the 69 px sticky topbar, iOS zoomed the page whenever a field under 16 px took focus, and standalone source links fell below the 24 px minimum | CSS only. The offsets are measured from the branch's own topbar — **re-measure live's topbar height first**. `reference.html` links no stylesheet, so it needs its own copy of the rules: put it in a dedicated `<style id="ref-topbar-css">`, never appended before `</head>` (breaks `tools/seo.js` idempotency) and never in the last style block (that one is `media="print"` and therefore inert) |
| 6.2 | **Lesson experience** — "lesson N of M in this path" plus a progress bar, previous offered wherever next is, and completion that updates the counter, the bar and an `aria-live` status and survives a reload; `tools/audit-lessons.js`, `tests/suite-lessons.js` | A learner could not tell where they were in a path, could not go back from the last screen, and got no confirmation that marking complete had worked | Live `/learn/` markup and lesson ids have moved on: port the three behaviours, not the file |
| 6.3 | **Timed mock exam** — countdown computed from a stored deadline (real elapsed time, not ticks), auto-submit at the deadline, grading cross-checked against an independent count, per-topic breakdown, and no answer leakage while the paper is open | The bank could only be practised untimed with answers visible as you went, so there was no way to rehearse exam conditions | Uses the bank's existing record shape. **Verify against the live bank** (live has more questions than the snapshot) and keep the suite's independent recount — without it, grading drifts silently |
| 6.4 | **Portable progress restore code** — short copyable code as a second transport beside file export, merge-not-overwrite, corrupted code changes nothing; `tests/suite-restore-code.js` | Moving progress between devices or browsers needed a file download/upload, which is awkward on a phone | Same caution as 2.4: the code carries progress, so keep it an explicit user action and say what it holds. Test with two isolated storage contexts, as the suite does |

## 7. Wave 7 — quality gates to port as CI, not as findings

| # | What it is | Live problem it solves | Adapt |
|---|---|---|---|
| 7.1 | **Colour contrast and visual accessibility** — token palette fixes, navy-on-light / gold-on-navy focus ring, dual focus ring, glyphs for quiz correct/wrong, non-colour cues on status badges; `tools/audit-contrast.js`, `tests/suite-contrast.js` (77 checks) | Hero links at 2.95:1, control borders around 1.2:1, a focus ring that was navy-on-navy, and correct/wrong conveyed by colour alone | The suite recomputes ratios from each locale's `academy.css` *and* asserts the rendered result, and it keeps **guard checks that prove the old values fail** — so a palette edit cannot quietly reintroduce them. Re-derive against live's actual tokens; live's palette is not the snapshot's |
| 7.2 | **Performance budgets** — `tools/perf-budget.js`: 7 metrics × 2 targets per route, `--live` and repo modes, `--strict` exits 1; `tests/suite-perf-budget.js` (24 checks) | Route weight was never measured, so nobody could say whether a change made the site heavier | **Port the tool, then re-derive the budgets from live.** The shipped numbers are justified against the branch's own measurement; budgets set from the wrong baseline either fail on day one or enforce nothing |
| 7.3 | **Localisation completeness** — `Academy.l10n` pinning `numberingSystem:"latn"` + `calendar:"gregory"`, delegation from the money and calculator modules, `tools/audit-l10n.js`, `tests/suite-l10n.js` (23 checks) | Numbers were formatted with bare `toLocaleString()`, so digits depended on the visitor's OS language; the Arabic mock exam used `dateLocale:"ar-SA"`, which renders Arabic-Indic digits and can pick the Hijri calendar | Best value per line in this document: `https://auditdose.pages.dev/assets/revenue.js` **still ships `new Intl.NumberFormat('en-US')` on line 91**. Port the helper first, then let the checker find live's call sites instead of copying the branch's modules |

---

## 8. The porting runbook — order, adaptation, verification, risk

Six rules apply to every step below.

1. **One item per change set.** Every item here is independently revertable; a combined port cannot
   be bisected when the live site breaks.
2. **Never copy a file from this branch into production.** The branch's content is 12 days stale and
   its tree is restructured. Port the *behaviour* into live's file.
3. **Re-derive every count from live before publishing it.** The numbers in §0 are live-as-measured,
   not live-as-of-today.
4. **Keep storage read-compatibility.** No key renames, no record-shape changes without a migration
   path; payloads already stored by live learners must still load.
5. **After any inline-script edit, run `node tests/generate-csp.js`** before shipping (§0 fact 3).
6. **Run the named check and keep its output.** A port is not done because the diff looks right.

Order rationale: data safety first (nothing else matters if a learner loses progress or a hole stays
open), then accessibility and correctness, then new capability, then discovery/performance/offline,
and headers strictly last because they hash the inline scripts edited by steps 5, 21 and 22.

### Phase A — data safety (ship these five alone, in this order)

#### 1 · `1.1` Storage-poisoning XSS — `<locale>/assets/portal.js`
- **Adapt:** add the `esc()` helper and wrap `esc(resume.title)` inside `refresh()` — 6 lines per
  locale. Live's `portal.js` is 12 days newer and renders the hero and cover cards at runtime
  (`COVER_W`, `founder-96`): port the two lines, never the file.
- **Verify:** on a locally served copy, write `{lessonTitle:"<img src=x onerror=window.__xss=1>"}` into
  `audit-accounting-academy-ultimate-v1`, reload home in both locales, assert the text renders as
  text and `window.__xss` is `undefined`; then `node tests/run-all.js --only security`.
- **Risk if careless:** replacing `portal.js` regresses live's runtime hero and resume strip; escaping
  the title but leaving its sibling interpolations raw leaves the sink open. The live sink was never
  proven exploitable (§11) — verify rather than announce a vulnerability.

#### 2 · `1.5` Foundational defects — home `aria-labelledby`, search-categories `innerHTML +=`, `print()` details restore, Arabic heading letter-spacing, RTL assertion chips
- **Adapt:** five minimal code/CSS declarations. The two Arabic CSS fixes re-apply to live's
  `academy.css` — live's tokens are not the snapshot's, so re-read the selector before pasting.
- **Verify:** `node tests/run-all.js --only a11y`, `--only print`, and `node tools/audit-mobile.js`
  for the Arabic heading at 375 px.
- **Risk if careless:** the usual `innerHTML +=` "fix" replaces the block and drops the delegated
  listeners on the category chips — the search palette is this site's main navigation, so search
  then dies silently.

#### 3 · `1.2` Carry-over merge validation — `core.js` `mergeProgress()`
- **Adapt:** strings only, ≤120 characters. It must **accept** the payloads live learners already
  carry: validation stricter than the current writer silently discards their progress.
- **Verify:** `node tests/run-all.js --only handoff` (the runner exits 1 when no suite matches, so a
  wrong substring cannot pass silently), plus a probe with a payload captured from live storage.
- **Risk if careless:** a reject-on-doubt rule turns every existing `#carry=` link into a no-op, and
  the learner sees "transfer complete" with nothing transferred.

#### 4 · `1.4` Truthfulness pack — 404 page, resume strip, videos `h1` and counts
- **Adapt:** live markup has moved on; re-apply the fixes to live's pages. The videos page on live
  already serves 104 in both languages while this branch's tree holds 69 — copy the *fix*, never the
  file. Drop the "13 future standards" copy entirely (§10: 4 future + 5 withdrawn + 4 non-binding).
- **Verify:** `node tests/run-all.js --only truthfulness` and `node tools/audit-live.js --only counts`.
- **Risk if careless:** copying the videos page deletes 35 of live's videos from the page; copying
  the 404 page loses whatever live added since.

#### 5 · `1.3` Resilience contract — `core.js` storage state machine, salvage, four messages, `persist()` boolean
- **Adapt:** this touches `reference.html`'s inline script, so it **changes a CSP hash**. Keep the
  unreadable copy under the single stable key `…-unreadable`, and keep the
  `Academy.storage()` / `unreadable()` / `isDurable()` names so live callers are unaffected.
- **Verify:** `node tools/audit-resilience.js` against a served copy (corrupt, full, blocked),
  `node tests/run-all.js --only resilience`, then `node tests/generate-csp.js` and `--only headers`.
- **Risk if careless:** a stricter parser that rejects an existing payload shape reads as *every*
  learner's progress being reset. Drop the `…-unreadable` copy and corruption becomes silent,
  unrecoverable data loss.

### Phase B — accessibility and correctness

#### 6 · `2.1` Accessibility label pack — 123 note textareas, 10 calculator fields, 5 filter chips, learn next links
- **Adapt:** label inside the data loop that builds the textareas, not in the rendered markup.
  Confirmed live today: **123 unlabelled `<textarea>` (pattern `v3-note`) on the Arabic `/reference/`**.
- **Verify:** `node tools/audit-live.js --only controls --gate` → unlabelled count 0 for these patterns.
- **Risk if careless:** `aria-label="Note"` on all 123 makes the count pass while leaving 123
  identically-named fields — a screen-reader user still cannot tell them apart. The label must carry
  the row's identity.

#### 7 · `2.2` Dead standard deep links — hash → `setStatus('all')`
- **Adapt:** live holds 132 entries (branch 131) and 8 rows render in Arabic only. Confirmed live
  today: **13 `#std-row-*` targets from `/map/` do not resolve in either locale**.
- **Verify:** `node tools/audit-live.js --only links --gate` → `/standards/` dead anchors 0, and
  `node tests/run-all.js --only standards`.
- **Risk if careless:** calling `setStatus('all')` on *every* load removes the default `effective`
  filter for normal visitors. Scope it to hash arrivals and clear it when the user picks a filter.

#### 8 · `7.3` Localisation helper — `Academy.l10n` with `numberingSystem:"latn"`, `calendar:"gregory"`
- **Adapt:** port the helper into live `core.js`, then let the checker find live's call sites instead
  of copying branch modules. Live's `revenue.js:91` still ships `Intl.NumberFormat('en-US')`, and the
  live audit found four locale-blind formatters in the Arabic tree: `core.js:249` (`en-US`),
  `portal.js:106` (`en-CA`), `calculators.js:49` (`en-US`), `itemexam.js:41` (`en-US`).
- **Verify:** `node tools/audit-live.js --only l10n --gate` → 0 locale-blind formats on the Arabic
  origin; spot-check money, calculator output and the exam date in both languages.
- **Risk if careless:** routing everything through `ar-SA` flips the Arabic tree to Arabic-Indic digits
  and can select the Hijri calendar — amounts stop being scannable and exam dates stop matching the
  course schedule. Pin `latn` + `gregory` explicitly.

#### 9 · `2.3` Practisable practice — `/progress/` questions wired to the `/learn/quiz/` path
- **Adapt:** port the answering/grading wiring, not the `/progress/` markup (it has moved). Counters
  must write the **same** `practice` records the quiz writes.
- **Verify:** `node tests/run-all.js --only progress`; answer one question and confirm the record and
  the streak/wrong counters move.
- **Risk if careless:** writing to a new key splits the learner's history in two, and the
  spaced-repetition queue in step 10 then never sees those answers.

### Phase C — learning value

#### 10 · `3.1` Spaced-repetition queue — due-first ordering, 1/3/7/14/30 ladder, 10 min on a miss
- **Adapt:** pure logic over existing `practice` records — the safest item in this document. Verify
  against a payload captured from a real live learner, not the branch's fixture.
- **Verify:** `node tests/run-all.js --only spaced` (or the learning suite by substring), then a run
  over the captured live payload.
- **Risk if careless:** assuming fields live records may lack (`due`, `streak`, `wrong`) makes
  everything due today — the queue floods on first open and the feature is judged broken.

#### 11 · `3.3` Local-only progress report — strengths, weak topics, due reviews, streak, CSV/JSON export
- **Adapt:** reads stored data only. Keep the honest-limits copy; it is what makes the numbers
  trustworthy. Keep the streak definition identical to the site's existing one.
- **Verify:** `node tests/run-all.js --only report`; compare every displayed number against storage.
- **Risk if careless:** computing "streak" from a different source than the site's own display puts
  two contradicting numbers on adjacent pages.

#### 12 · `3.2` Term drill integrated with the queue
- **Adapt:** live glossary has 148 terms per locale versus 55 on this branch (93 live terms are absent
  from the snapshot), so test against the live id set. Write `term:<id>` into the shared `practice`
  map with `learning.js`'s exact record shape.
- **Verify:** `node tests/run-all.js --only termdrill`; run the drill over live ids and confirm the
  keys appear in the shared map and are counted by `/progress/`.
- **Risk if careless:** a drill with its own key space is invisible to both `/progress/` and the
  review queue — the learner answers 40 terms and the site says nothing happened.

#### 13 · `3.4` Shareable calculator links — validated `?mt=` state
- **Adapt:** live field names may differ from the branch's; validation must reject malformed
  parameters **without** breaking the page.
- **Verify:** `node tests/run-all.js --only calculator`; open a shared link and compare inputs and
  outputs exactly; feed a malformed link and confirm defaults plus no console error.
- **Risk if careless:** a share link is attacker-controlled input. Echoing a parameter into the DOM
  unvalidated is an XSS that spreads by being shared.

### Phase D — learner experience

#### 14 · `6.1` Mobile ergonomics — anchor offsets, 16 px fields, 24 px targets
- **Adapt:** **re-measure live's sticky topbar first** — the branch's 69 px gives `81px`
  `scroll-margin-block-start`, and live's chrome is not the snapshot's. `reference.html` links no
  stylesheet, so it needs its own copy inside `<style id="ref-topbar-css">` — never appended before
  `</head>` (breaks `tools/seo.js` idempotency) and never in the last style block (that one is
  `media="print"` and therefore inert).
- **Verify:** `node tools/audit-mobile.js` at 320 px and 390 px, `node tests/run-all.js --only mobile`.
- **Risk if careless:** a wrong offset is worse than none — every in-page jump lands either under the
  topbar or short of it. A style block in the wrong position is silently inert, so the page passes a
  visual glance while nothing changed.

#### 15 · `6.2` Lesson experience — "lesson N of M", progress bar, previous, completion feedback
- **Adapt:** port the three behaviours, not the file; live lesson ids and markup have moved.
- **Verify:** `node tests/run-all.js --only lessons`; mark a lesson complete and confirm the counter,
  the bar and the `aria-live` status update **and survive a reload**.
- **Risk if careless:** storing completion in a new key makes the lesson page and `/progress/`
  disagree about the same lesson.

#### 16 · `6.3` Timed mock exam — deadline-based countdown, auto-submit, per-topic breakdown
- **Adapt:** live's bank is larger than the snapshot's. Keep the suite's independent recount, and keep
  answers out of the DOM while the paper is open.
- **Verify:** `node tests/run-all.js --only exam`; reload mid-exam and confirm the remaining time is
  computed from the stored deadline, not from ticks.
- **Risk if careless:** without the recount, grading drifts silently and nobody notices until a
  learner disputes a score. Rendering correctness flags with the options leaks the answers.

#### 17 · `6.4` Portable progress restore code
- **Adapt:** short copyable code as a second transport beside file export; **merge, never overwrite**;
  a corrupted code must change nothing; explicit user action with honest copy about what it holds.
- **Verify:** `node tests/run-all.js --only restore`; round-trip between two isolated storage contexts
  and confirm a truncated code leaves the target untouched.
- **Risk if careless:** overwrite semantics destroy the receiving device's existing progress — the
  worst possible outcome for a feature whose purpose is protecting progress.

#### 18 · `2.4` Cross-origin handoff — **only if §9 decides to stay on two origins**
- **Adapt:** interim transport, never automatic. Progress travels in the URL fragment: not sent to a
  server, but visible in browser history and in any shared link — say so in the UI.
- **Verify:** `node tests/run-all.js --only handoff`; both directions, with progress already stored on
  both origins, preserved rather than replaced.
- **Risk if careless:** making it automatic puts learner data into history and shared links without
  consent; treating it as the permanent answer locks in the origin split that §9 costs out.

### Phase E — discovery, performance, offline

#### 19 · `4.1` SEO — `hreflang`, canonical, sitemap, OG, structured data
- **Adapt:** re-run `tools/seo.js` against live first; the branch's route list is 12 days old and the
  crawl found **80 linked routes per locale** outside the 14-route sample. `hreflang` pairs are
  cross-origin today and become path pairs if §9 chooses same-origin.
- **Verify:** `node tools/seo.js --live`; assert reciprocity in both directions and that every
  sitemap URL is a route that renders.
- **Risk if careless:** `hreflang` pointing at routes that 404, or a canonical pinned to the wrong
  origin, deindexes a whole language — the most expensive mistake available in this document.

#### 20 · `4.2` Search quality — Arabic normalisation, synonyms, standard-code ranking
- **Adapt:** port the normaliser; re-check the synonym lists against live content (the glossary alone
  gained 93 terms).
- **Verify:** `node tools/audit-search.js --live`; queries for `ISA 540` and `IFRS 15` in both
  languages, plus Arabic hamza/teh-marbuta variants, must each find their target.
- **Risk if careless:** over-normalising makes every query match everything and ranking collapses;
  this palette is the site's primary navigation.

#### 21 · `4.3` Lazy JS · `4.4` media weight · `4.5` PWA cache
- **Adapt:** re-derive each route's true dependency list from **live's** script tags. Regenerate media
  from live masters — never copy the branch's `webp` (note the trap: the homepage hero and cover
  cards are built at runtime by `portal.js` via `COVER_W`/`founder-96`, so static scanning misses them
  and double-counts downloads). Rebuild the service-worker cache lists from the live route map and
  bump the cache version.
- **Verify:** `node tools/perf-budget.js --live` before and after, `node tools/verify-media-local.js`,
  `node tools/verify-pwa-offline.js`, and the three routes (`/map/`, `/itemexam/`, `/standards/`) must
  still work with the console clean.
- **Risk if careless:** deferring a script the route actually needs gives a blank standards list or a
  dead calculator; copying webp files ships 12-day-old crops; a stale cache version serves the last
  deploy's HTML after the next one.

#### 22 · `4.6` CSP + HSTS — **last, and only after steps 5, 21 and 22 are final**
- **Adapt:** hashes are content-derived from inline scripts, so any edit after this point invalidates
  them. Justify every directive against what live actually loads (search, fonts, video embeds,
  analytics).
- **Verify:** `node tests/generate-csp.js`, then serve with the headers applied and confirm no CSP
  violation on any crawled route; `node tests/run-all.js --only headers`.
- **Risk if careless:** a hash mismatch does not degrade — it blocks the inline script outright, so
  `reference.html`'s storage init and the page itself stop working. This is the one item that can
  take the site down without a JavaScript error anyone expects.

### Continuous — port the gates as CI (Waves 5 and 7)

Run `node tools/audit-live.js --gate` against live on every deploy. Exit 1 means a critical or major
finding remains; exit 2 means the run itself failed (no browser, no network) and must not be read as
"clean". Port the individual tools as repository checks so they fail the build, and keep the
"prove the old value fails" guard checks in the contrast suite — they are what stop a palette edit
from quietly reintroducing 2.95:1 hero links.

## 9. The origin decision — same-origin restructure vs two origins

This gates steps 17 and 18. Everything else can ship either way.

**The problem in one line.** Learner state lives under `audit-accounting-academy-ultimate-v1` in
`localStorage`, and `localStorage` is per origin. Arabic is served from `auditdose.pages.dev`, English
from `auditdose-en.pages.dev`, so a learner who switches language arrives with an empty account.
Steps 18 (`#carry=`) and 17 (restore code) are workarounds for that; two well-tested workarounds are
still workarounds.

### Option A — keep two origins

**Benefits**
- Zero migration risk: no redirects, no reindex, no broken bookmarks, no PWA cache reset, no domain
  decision. Both origins keep their own working `_headers`, sitemap, 404 and service worker.
- No content move: 148 glossary terms, 132 standards and 104 videos per locale stay where they are.
- Deployment pipeline unchanged; the change is confined to two JS modules and a notice.
- Progress transfer is explicit and auditable: the learner sees exactly what moves.

**Costs, concretely**
- Progress stays split forever. Every cross-language journey needs an explicit transfer, so a learner
  who reads one lesson in Arabic and continues in English must take an action most will never find.
- Every fix ships twice. This round alone produced **8 dead-anchor findings that are the same four
  defects counted once per locale**, and four locale-blind formatters that exist only in the Arabic
  tree.
- Two of everything to maintain: CSP and headers, sitemap and robots, 404 page, service worker,
  analytics view, `hreflang` reciprocity, `canonical`.
- Divergence is already visible: 123 unlabelled textareas only in the Arabic `/reference/`, 8 standards
  rows rendered in Arabic only, four formatters only in the Arabic assets. Two trees drift; one tree
  cannot.
- The permanent transfer UI keeps learner progress inside a URL fragment — visible in history and in
  any shared link — as a standing design compromise.

### Option B — same-origin restructure (`/ar/` + `/en/` on one host)

**Benefits**
- **Progress follows the learner with no transfer code at all** — one origin, one storage, one key.
  This retires steps 17 and 18 as permanent answers and removes the whole class.
- One CSP/`_headers`, one sitemap, one `robots.txt`, one 404, one service worker, one analytics view.
- `hreflang` becomes a path pair on one host — simpler, and Google no longer sees two near-duplicate
  domains competing for the same queries.
- Every fix ships once. The dead-anchor, l10n and parity findings in this document halve.
- The layout is already proven locally: this branch runs `ar/` + `en/` subtrees and 33 suites pass
  against them, so the structure is not speculative.

**Costs, concretely**
- A redirect map for every live route on **both** origins: ~80 linked routes per locale plus the 14
  crawled ones, and deep links only survive if the target ids survive. This is the single largest
  piece of work in this document.
- Choosing the surviving host and 301-ing the other (or folding it under a path), then a **one-time
  progress migration** for existing learners on the losing origin — which requires steps 18/17 as the
  bridge *anyway*, so the workarounds ship first either way.
- Reindex risk: two domains become one, so ranking history, backlinks and existing search equity are
  in play; expect a temporary ranking dip.
- PWA: every installed client resets its cache and re-fetches; the service worker must be versioned
  for the move.
- `_headers`/CSP, sitemap, `robots.txt` and `hreflang` all get rewritten, and media paths change or
  need a rewrite rule.
- Deployment pipeline change (Cloudflare Pages project/domain mapping) — the one step that is not a
  code change.

### How I would decide

- **If the team will do one infrastructure change this quarter: choose B.** It converts a permanent,
  recurring cost (double fixes, split progress, dual CSP, `hreflang` upkeep) into a one-time migration
  whose hardest part — the progress bridge — is already written and tested on this branch.
- **If it will not: choose A, and stop calling the split a bug.** Then port steps 18 and 17 as
  deliberate, well-explained transfer features, put the explanation where learners will see it, and
  drop the idea of automatic transfer.
- **What should not happen** is the current middle state: a split nobody decided, with the transfer
  code treated as an optional extra rather than as the only thing making the site coherent across
  languages.

**A cheaper intermediate exists and is worth stating:** keep two origins for now, but pick the
same-origin target *before* porting Wave 4 (SEO, sitemap, `hreflang`, PWA). Porting those twice — once
for the two-origin world and again after the move — is pure waste, and the SEO work is exactly the
work a move invalidates.

## 10. What should NOT be ported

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

## 11. What is *not* proven

- Every branch result comes from locally served trees **without** the production CSP. Header work
  is validated against the branch's own pages only.
- The live bundle was never inspected: the resume-strip XSS could not be reproduced live, which
  means live either derives the title from content or validates it on load — I could not confirm
  which, so treat 1.1 as "port and verify", not "live is vulnerable".
- The live site is 12 days ahead; counts quoted here (148 glossary, 132 standards, 104/104 videos)
  are what the live site served during these audits, not a guarantee for today.
- No fuzzing, no DOM-clobbering payloads, no server-side testing, no third-party service touched.
- `audit-academy-production` is a video pipeline with no HTML and AppJet has no write access to it.
- **Queue 3 and 4 items are prototypes over a snapshot.** The timed exam, restore code and lesson
  experience were proven against the branch's own question bank, glossary and lesson list. None of
  them has run against live data, and the l10n checker scanned the branch's trees — one live file
  (`revenue.js`) was confirmed by hand to still carry the old formatter, the rest of the live
  bundle was not swept.
- **Contrast and mobile numbers are branch measurements.** Ratios and topbar offsets were read
  from the branch's CSS; live's tokens and chrome were not re-measured in this round.

---

## 12. Verification

```
node tests/run-all.js                     # all 33 suites, 1034 checks
node tests/run-all.js --only resilience   # one suite, matched by substring
node tests/run-all.js --from 16 --to 24   # a slice, for the slow browser suites
node tools/audit-standards.js --live --json
node tools/parity-check.js --live
node tests/question-bank.js --live
```

Last full run on `appjet`: **1034/1034 checks passed, 0 failed, 0 flakes**, executed as three slices
because a single command exceeds this environment's 600 s deadline inside the browser suites:

| Slice | Suites | Harness-counted | Result |
|---|---|---|---|
| `--to 11` | 1–11 | 248 | 248/248 |
| `--from 11 --to 22` | 12–22 | 344 | 344/344 |
| `--from 22` | 23–33 | 104 | 104/104 |

The three slices cover all 33 suites with no overlap, so the 696 harness-counted checks are real — but
they are **not the whole story**. Six suites keep private counters and never push into the shared
harness `results` array, so `summary()` cannot see them. Their own tallies add **338** more checks:

| Suite | Checks |
|---|---|
| `suite-restore-code.js` | 82 |
| `suite-contrast.js` | 77 |
| `suite-headers.js` | 61 |
| `verify-termdrill.js` | 49 |
| `suite-search.js` | 40 |
| `suite-resilience.js` | 29 |
| **total** | **338** |

696 + 338 = **1034 checks, all passing**. An earlier revision of this document claimed "700/700";
that figure was a miscount and is corrected here.

**Fixed in this round — a false-green defect in the runner itself.** `tests/run-all.js` ended with
`process.exit(summary())`. `summary()` returns 0 when the *harness* has no failures, and
`process.exit(0)` discards a `process.exitCode = 1` set by a private-counter suite — so a genuine
failure inside contrast, search, resilience, restore code, headers or the term drill would have
exited 0 and reported a green run. That is exactly the false green this suite exists to prevent. The
loop now captures each suite's `process.exitCode` and exits non-zero if either the harness or any
private-counter suite failed. Verified by injecting a deliberately failing private-counter suite
into a throwaway copy of the runner: the fixed runner exits 1, the old logic exited 0.

The 33rd suite, `tests/suite-live-audit.js`, was added in the consolidation round and is the only
suite that exercises `tools/live/checks.js` and `tools/live/model.js`. It runs without a browser or
network in about 50 ms: `node tests/run-all.js --only live-audit` → **30/30**. Its first version was
not green — four checks failed and were fixed rather than deleted: two were wrong test expectations
(`byArea` returns an object keyed by area, and `renderText` renders a whole report, not a bare
`{findings, tally}` pair), and two were real defects — `normalisePath` did not strip the query string
or fragment, and the localisation test asserted on a no-argument `toLocaleDateString()` call, which
follows the browser locale and is correctly *not* a finding. The detector flags an explicit foreign
locale pin, which is what the live Arabic tree actually ships (`'en-US'` in `ar/assets/core.js`).

**`--only` / `--from` / `--to` were added to `tests/run-all.js` in this round.** Earlier versions of
this document told you to use `--only`; it did not exist, and `node tests/run-all.js --only
resilience` silently ran nothing and exited 0. A selection that matches no suite now exits 1.

Dependency scan: **not_applicable** (no manifest, no lockfile — this is a static site), which says
nothing about source-level security; that is covered by `tests/security-xss.js`.

---

## 13. What is worth doing next — and what is not

**Still genuinely useful, in this order.**

1. **Port 7.3 and re-run the checker against live.** It is the cheapest real defect still shipping
   (locale-blind formatting on the live Arabic tree), and the checker then guards it.
2. **Decide the origin question (§9 has the costed analysis).** Same-origin restructure, or an explicit decision to stay on two
   origins. Items 2.4 and 6.4 are workarounds for a hosting decision; two well-tested workarounds
   are still workarounds, and one decision retires the whole class.
3. **Port the gates, not the reports** (Waves 5 and 7): link integrity, unlabelled controls, count
   truthfulness, contrast, budgets, l10n — running against live, in CI.
4. **Close the content gaps the audits only measured**: Arabic materially thinner than English in
   `/reference/`, and Arabic/English parity in the question bank. These are writing tasks; no test
   does them for you, and they matter more to a learner than any remaining code item.
5. **Re-derive every count from live before publishing any of this.** The branch is a 1 December
   snapshot, so the numbers in these reports are already historical.

**Diminishing returns — I would stop here.**

- **More auditor tools.** The branch carries 32 suites plus a `tools/` directory of auditors over a
  site of roughly 265 files. Each new checker finds less than the last and every one needs upkeep.
  Fix what has already been found first.
- **More features** — another quiz mode, another drill, another export format. The site already has
  more surfaces than its content justifies; what limits a learner is Arabic content depth, not
  another interaction.
- **Further CSP tightening or header work.** The current configuration is validated locally and the
  remaining gain is marginal; the real risk is breaking a dependency you cannot see from here.
- **Re-auditing the 404 page, resume strip or video counts.** Fixed and tested; re-auditing spends
  budget re-proving known-good work.
- **Micro-optimising the branch's own performance.** Optimise live with live numbers, or the
  measurement is fiction.
- **Porting the `ar/` + `en/` restructure itself.** Convenient in a prototype, disruptive on a
  two-origin deployment, and it buys nothing that a same-origin decision would not buy properly.
