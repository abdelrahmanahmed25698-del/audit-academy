# Resilience — hostile-storage, no-JS and slow-network audit

Branch `appjet` only. `main` untouched, nothing deployed.

Method: `tools/audit-resilience.js` drives Chromium against the live sites and against the
local `<locale>/` trees and records what a learner sees in five hostile conditions. The
companion suite `tests/suite-resilience.js` re-runs the same conditions as assertions
(29 checks, registered in `tests/run-all.js`).

```
node tools/audit-resilience.js                  # live AR + EN
node tools/audit-resilience.js --local --json   # local trees, machine readable
node tools/audit-resilience.js --only=corrupt --locale=ar
node tests/suite-resilience.js                  # 29 assertions
```

## Findings on the live site, ranked

### 1. Corrupted storage loses progress silently — Critical, both locales

A half-written value (interrupted write, full disk, a sync extension) is the realistic
corruption shape: `{"practice":{...},"lessonDone":["l3","l7"]` — cut mid-object.

| | live EN | live AR |
| --- | --- | --- |
| notice shown to the learner | **none** | **none** |
| `/progress/` counters after load | 0 / 16, 0 / 8, 0 / 58, 0 / 510 | identical |
| next note save | overwrote the unreadable value with `{"personalNote":…}` | identical |
| status text at that moment | **"Notes saved locally."** | **"تم حفظ الملاحظات محليًا."** |

The site did copy the bad payload to `…-corrupt-<timestamp>` before discarding it, so the data
was recoverable in principle — but nothing told the learner, and the next save replaced the
payload with an empty state. That is silent, permanent loss of every record the learner had.
A second defect: the backup key is `…-corrupt-` + `Date.now()`, so every reload of a corrupt
profile writes another copy, unbounded.

### 2. Blocked storage is invisible until the first failed write — Major, both locales

With `localStorage` writes blocked (Safari private browsing, hardened settings, enterprise
policy) the live `/learn/` loads normally (16,830 characters) and reports progress as 0 / 16
with no warning. The learner studies, answers questions, and only learns the truth when a save
happens to fail — and then gets a message written for a *different* cause.

### 3. A full store is reported as a blocked browser — Major, one message for two causes

`persist()` catches every exception and shows one banner. A learner whose origin quota is full
is told "This browser cannot save between sessions", which suggests a browser setting they
cannot fix, instead of "this site is out of space, export and clear". The live quota case could
not be forced from the harness (filling reached 4.8 MB with 8 KB still free), so this is
verified by fault injection in the suite, not live — see Limitations.

### 4. The reference page failed silently — Major, both locales

`en/reference.html` and `ar/reference.html` keep their own state under their own keys and wrap
every write in `catch(e){}`. On a full store, answers on the heaviest study page disappear on
reload with no indication at all.

### 5. JavaScript disabled — Minor, already graceful

Verified working, and worth stating because it is the fallback the rest depends on:
4 / 4 routes readable without JS (5,146 / 16,839 / 2,893 / 6,354 characters live), the
`<noscript>` notice is visible on `/`, `/learn/`, `/progress/` and `/calculators/`, and 21–66
static links remain usable. One gap: on the live `/learn/` the notice element was not visible
while the repository copy has it.

### 6. Very slow connection — Minor, readable but blind

Throttled to 1.6 Mbps / 150 ms: first content at **1,554 ms** (EN) and **1,568 ms** (AR) because
the pages are prerendered. But `document.readyState` was still `loading` after **20 s**, with no
loading indicator of any kind. A learner on a poor connection gets readable text and inert
controls with nothing explaining why the quiz and search do not respond.

## Prototype

`en/assets/core.js` + `ar/assets/core.js` (identical logic, localised strings):

- `storageState` — `ok | corrupt | corrupt-salvaged | full | blocked`, decided at load.
- `salvageJson()` — rebuilds the longest parsable prefix of a truncated payload by closing what
  was left open. A learner cut off mid-write keeps their earlier records instead of losing all.
- One stable recovery key `…-unreadable` (plus at most one timestamped copy per episode), so a
  corrupt profile no longer grows a new backup on every reload.
- A startup probe (write + remove of a 1-byte key) so blocked/full storage is known **before**
  the learner does any work, not after the first failed save.
- `warnStorage()` — four distinct, actionable messages per locale (unreadable / partly
  recovered / out of space / browser blocked), on a single `role="alert"` banner.
- `persist()` returns a boolean and separates quota errors (`QuotaExceededError`, codes 22 and
  1014) from blocked storage.
- `Academy.storage()`, `Academy.unreadable()`, `Academy.isDurable()` exposed on the public
  object for diagnostics and tests.

`en/reference.html` + `ar/reference.html`: both silent `catch(e){}` sites now raise a
`#ref-save-warning` notice explaining that answers on that page are not being kept.

## After the fix (same harness, local trees)

| scenario | before | after |
| --- | --- | --- |
| corrupt, EN | silent, counters 0/16, next save wiped | `silent:false`, notice shown, salvaged payload written back, `q-isa540` retained |
| corrupt, AR | silent, counters 0/16 | `silent:false`, Arabic notice, salvage retained |
| blocked, EN/AR | silent until a write fails | notice at load: "This browser is not letting this site save anything…" |
| reference page | silent `catch(e){}` | `#ref-save-warning` visible |
| no-JS | already readable | unchanged, still 4/4 routes + notices |
| slow | readable, no indicator | unchanged — **not fixed**, see Limitations |

Verification: `node tests/suite-resilience.js` → **29/29 passed**; `node tests/run-all.js`
→ see the run in this round. Two intermediate failures were bugs in the suite, not the app
(wrong accessor for the per-module API; an Arabic regex that only matched the
full-corruption wording), and both were fixed in the test.

## Limitations

- **Live quota was never forced.** Filling the origin reached 4.8 MB with 8 KB free, so the
  quota path is proven by fault injection (a `QuotaExceededError` thrown above 400 bytes) rather
  than by a genuinely full browser profile.
- **Slow-load feedback is not implemented.** Content is readable early, but there is still no
  indicator that interactive features are still arriving. Fixing it needs a decision on where
  the indicator belongs, and it risks hiding prerendered content — out of scope for a minimal
  patch.
- The local snapshot's `/learn/` HTML (22 KB) differs from the live page (100 KB), so script and
  stylesheet counts from `--local` and `--live` are not comparable; only the paint timings and
  the "never finishes loading" observation come from the live run.
- Salvage recovers the longest parsable prefix; a payload corrupted in the *middle* keeps only
  the records before the damage. The unreadable original is always retained for manual export.
- Progress stored under other origins (the separate Arabic/English hosts) is outside this
  round's scope.
