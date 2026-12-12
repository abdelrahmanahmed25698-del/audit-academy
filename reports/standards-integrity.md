# Standards library integrity — 119 / 132 / 136 reconciled

Scope: live `https://auditdose-en.pages.dev/standards/` and `https://auditdose.pages.dev/standards/`,
compared with the repository snapshot (`en/assets/standards.js`, `ar/assets/standards.js`,
`<locale>/standards/index.html`). Checker: `node tools/audit-standards.js [--live] [--json]`.

## 1. The three numbers are all correct, and mean three different things

| Number | What it actually counts | Source of truth |
| --- | --- | --- |
| **132** | catalogue entries in the live data — the `All (132)` chip | live filter chips |
| **119** | rows rendered under the default `Current & recent` filter — "Showing 119 of 132" | live status line |
| **136** | elements carrying an `id` starting `std-` in the rendered DOM | live DOM |

`136 = 119 row anchors + 14 family section heads + 3 page ids`.

* 119 row anchors: `std-row-<CODE>` for each entry in the default filter.
* 14 family heads: `std-ifrs`, `std-ias`, `std-interp`, `std-framework`, `std-issb`, `std-sme`,
  `std-isa`, `std-isqm`, `std-isre`, `std-isae`, `std-isrs`, `std-iapn`, `std-issa`, `std-ethics`.
* 3 page ids: `std-q` (search box), `std-fam` (family filter group), `std-sme-compare`
  (hand-written IFRS-for-SMEs comparison block).

Live chip counts, identical in both locales: `current 113`, `recent 6`, `future 4`,
`withdrawn 5`, `reference 4` — which sums to 132 exactly (`113 + 6 = 119`).

### The "13 future standards" label is wrong

13 entries are indeed excluded by the default filter, but they are **not 13 future standards**:

| Bucket | Count | Examples (live EN) |
| --- | --- | --- |
| future | 4 | IFRS 18, IFRS 19, ISSA 5000, ISA 240 — Consequential |
| withdrawn | 5 | IFRS 4, IFRIC 9, SIC 15, SIC 27, SIC 31 |
| non-binding reference | 4 | IFRS Practice Statement 1, IFRS Practice Statement 2, … |

Only 4 of the 13 are future standards. A learner reading "13 future standards excluded" would
conclude the library holds 13 standards that are not yet in force; it holds 4, plus 9 that are
withdrawn or non-binding. Nothing in the shipped UI says "13 future" — the page says
"Showing 119 of 132" — so this was a description of the page, not a printed claim. The 132 → 136
gap is not standards at all: it is section ids.

### Where the numbers come from in code

* `en/assets/standards.js:29` — `let statusF='effective';` (default filter).
* `en/assets/standards.js:89` — the row filter: `statusF==='effective' ? (d.b==='current'||d.b==='recent') : d.b===statusF`.
* `en/assets/standards.js:11-17` — `badgeOf()` derives the bucket from the status *text*
  (`Withdrawn`, `Non-binding`, `Revised — forthcoming` / `from 2027`), with `STATUS_OVERRIDE`
  taking precedence.
* Row anchor id: `d.c.replace(/[^A-Za-z0-9]+/g,'-')` → `ISA 540 (Revised)` becomes
  `std-row-ISA-540-Revised-` (note the trailing dash — see finding 4).
* `ar/assets/standards.js` is the mirror with Arabic status text.

## 2. Cross-reference audit

89 internal references per locale (anchor links plus JS/data router targets), collected from every
`.html`/`.js` file in the locale tree:

* **0 dead** — every `#std-…` target exists in the default render.
* **0 wrong target** — the code named in the link text always matches the anchor it points at,
  including the two easy-to-get-wrong cases:
  * `ISA 540 — Auditing Accounting Estimates` → `#std-row-ISA-540-Revised-` (correct: the revised
    text is the one in force, and the catalogue code is `ISA 540 (Revised)`);
  * `ISA 240` → `#std-row-ISA-240` while the *consequential* amendments row is
    `#std-row-ISA-240-Consequential-` (correct: two distinct entries, correctly separated).

The checker compares link text against the target with prefix matching, so `ISA 540 → ISA 540
(Revised)` stays quiet while `ISA 570 → ISA 540 (Revised)` is still reported.

## 3. Findings, ranked

### F1 — Major: deep links into the 13 hidden entries are dead after the renderer runs

The no-JS prerender contains an anchor for **every** entry, including the 13 the default filter
hides. `standards.js` then replaces that block with the 119 filtered rows, and nothing reads
`location.hash` to switch the filter.

Evidence (`--live` probe, both locales):

```
en: hiddenLink {"target":"std-row-IFRS-4",  "resolves":false,"renderedRows":119,"activeStatus":"effective"}
ar: hiddenLink {"target":"std-row-IFRS-18", "resolves":false,"renderedRows":119,"activeStatus":"effective"}
```

A search result or a shared link to a withdrawn/future standard therefore lands the learner at the
top of a 119-row list with no highlight and no explanation. This is the same class of bug as the
earlier dead `#std-…` deep links, but only for the 13 non-effective entries — which is why the
"0 dead references" result above does not catch it.

Recommended fix (≈4 lines in `draw()`, both mirrors): if `location.hash` matches
`std-row-…` for an entry outside the effective set, call `setStatus('all')` before the first
`draw()`; keep the row highlighted.

### F2 — Major: Arabic catalogue status drift (8 entries misclassified)

`badgeOf()` only recognises English status words. `ar/assets/standards.js` stores the status in
Arabic (`مُلغى — حلّ محلّه IFRS 17`, `بيان ممارسة غير ملزم`, `سارٍ للفترات التي تبدأ في … 2027`), so
every Arabic status falls through to `current`.

Measured on the repository tree: **127 effective** in Arabic vs **119** in English; Arabic reports
`withdrawn 0` and `reference 0`, while English reports `5` and `5 − 2 = 3`. Exactly **8** entries
differ — the 5 withdrawn and the 3 non-binding ones.

The live Arabic page is correct (119 effective, 5 withdrawn, 4 reference), so this is snapshot
drift, not a live bug — but a deploy from this tree would silently inflate the Arabic library by 8
standards and lose the withdrawn/non-binding buckets. The checker reports this as
`LOCALE_PARITY` (error) plus `TREE_STALE_COUNT` warnings.

Recommended fix: give the data a machine-readable field (`k:"withdrawn"`) instead of parsing
prose, or extend `badgeOf()` with the Arabic markers. Until then the suite pins the drift so it
cannot grow unnoticed.

### F3 — Minor: the snapshot is one standard behind the live site

Live has 132 entries; the tree has 131. The live library swapped **Assurance Framework** for
**ISSA 5000** and gained one non-binding reference (`current 113` vs tree `115`, `recent 6` vs tree
`4`, `reference 4` vs tree `3`). Checker output:

```
TREE_STALE en: tree row absent from live: std-row-Assurance-Framework
TREE_STALE en: live row absent from the tree: std-row-ISSA-5000
```

### F4 — Minor: the no-JS prerender lists a standard that no longer exists

`PRERENDER_STALE`: 146 ids inside `[data-list]`, while the renderer emits 144 (EN) / 145 (AR). One
prerendered entry (Assurance Framework) is absent from the data, so a learner with JavaScript
disabled sees a standard that the library no longer carries — the exact audience the prerender
exists for. Fix by regenerating the fallback from `DATA`.

### F5 — Minor: one thin entry in Arabic

`THIN_ENTRY`: Arabic `IFRS 4` carries a description below the checker's 40-character threshold
(English has the full withdrawal note). Low impact; listed for completeness.

### F6 — Info: trailing-dash anchor ids

`slug()` turns punctuation into dashes, so `ISA 540 (Revised)` becomes
`std-row-ISA-540-Revised-` and `ISA 240 — Consequential` becomes `std-row-ISA-240-Consequential-`.
The ids are stable and every internal reference matches, so nothing is broken — but they are ugly
to publish and easy to mistype by hand. No action recommended unless ids are ever documented.

## 4. The checker

```bash
node tools/audit-standards.js           # offline: catalogue + tree + cross-references
node tools/audit-standards.js --live    # + renders both live origins in Chromium
node tools/audit-standards.js --json    # machine-readable report
```

Exit code 1 on any ERROR. Findings carry a stable code:

| Code | Severity | Meaning |
| --- | --- | --- |
| `ENTRY_INCOMPLETE`, `DUPLICATE_CODE` | ERROR | broken catalogue entry |
| `SLUG_COLLISION` | ERROR | two codes render the same `std-row-…` anchor |
| `DUPLICATE_ANCHOR` | ERROR | an id is emitted twice in the rendered DOM |
| `WRONG_TARGET` | ERROR | link text names a standard the target does not contain |
| `DEAD_REF`, `HIDDEN_REF` | ERROR | reference to an anchor that does not exist / is filtered out |
| `LOCALE_PARITY` | ERROR | AR and EN disagree on counts or codes |
| `LIVE_*`, `TREE_STALE*` | ERROR/WARN | live DOM vs model vs tree disagreement |
| `HIDDEN_DEEPLINK`, `PRERENDER_STALE`, `THIN_ENTRY`, `NO_SOURCE_LINK` | WARN | quality issues |

It models the page the way the browser builds it: `splitListContainer()` tag-balances the
`[data-list]` element so ids inside the JS-replaced prerender are not mistaken for live anchors —
that distinction is what turns the raw "136 ids" into "119 rows + 17 section ids".

## 5. Test coverage

`tests/suite-standards.js`, registered in `tests/run-all.js` — 18 checks: parsing, badge
classification (including the pinned English-only limitation), slug/anchor model, prerender vs
static split, wrong-target detection, and the real tree's invariants (no duplicate or dead anchors,
AR/EN code parity, every row reference resolves). Two known gaps (F2's 8-entry drift, the
English-only `badgeOf`) are asserted explicitly so that fixing them updates the suite deliberately
instead of silently.

Full suite: **544/544 checks passed** (`node tests/run-all.js`).
