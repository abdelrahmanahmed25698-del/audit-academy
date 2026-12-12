# Adversarial client-side security pass — report

Harness: `tests/suite-security-xss.js` (7 attack classes × 3 payloads × 2 locales = 42 probes per target).
Each probe separates two things that are easy to conflate:

- **injected** — the payload became a DOM node (`#xss-marker` exists)
- **executed** — the payload's handler actually ran (`window.__xss` is set)

A site can be *injected but not executed* (a CSP blocks the inline handler) and that is still
an HTML-injection hole, just one whose escalation is blocked.

Payloads: `<img src=x id="xss-marker" onerror="window.__xss=1">`, attribute-breakout
`"><svg id="xss-marker" onload="window.__xss=2">`, and `<script>window.__xss=3</script>`.

Surfaces attacked: search box (Ctrl+K palette), `?q=` search parameter, URL fragment router,
reference notes (textarea round-trip **and** a value written straight into the note store),
calculator share parameters (`?mt=`, unknown `zz=`), carry-over `#carry=` link, and poisoned
`localStorage` (`audit-accounting-academy-ultimate-v1`).

```
node tests/suite-security-xss.js                                  # branch: asserts no hole
node tests/suite-security-xss.js --url https://auditdose.pages.dev # live: read-only report
```

## Branch findings (appjet snapshot) — fixed here

### B1 — HIGH — Storage poisoning → XSS in the home resume strip (fixed)

**Files:** `en/assets/portal.js`, `ar/assets/portal.js` — `refresh()` inside the home module.

**Proof (before the fix).** With `localStorage['audit-accounting-academy-ultimate-v1']` set to
`{"lesson":"x","lessonTitle":"<img src=x id=\"xss-marker\" onerror=\"window.__xss=1\">"}`,
loading `/` rendered:

```html
<p>The last lesson you opened · <img src="x" id="xss-marker" onerror="window.__xss=1"></p>
```

and `window.__xss` became `1` — the handler ran. Arabic rendered the same markup inside
`آخر درس فتحته · …`.

**Cause:** the resume strip read `lessonTitle` with `api.get()` and interpolated it into
`innerHTML` with no escaping. Anything that can write that key — the carry-over link
(`#carry=`), a poisoned profile, a shared browser, a hand-edited storage value — became script.

**Fix:** an `esc()` helper and `esc(resume.title)` at the render site, in both locales.
After the fix the probe reports `injected=false`, `escapedAsText=true`, and the payload shows
as literal text.

### B2 — MEDIUM — Carry-over merge accepted unvalidated values (hardened)

**File:** `en/assets/core.js`, `ar/assets/core.js` — `mergeProgress()`.

**Cause:** the merge copied `theme`, `mode`, `role`, `lesson`, `lastActivity` from the decoded
`#carry=` payload without the type/length checks the import path applies, so a link could
write arbitrary-length junk into progress keys. It was **not exploitable** at the time —
no renderer treated those five as HTML (B1 was the one that did, through `lessonTitle`).

**Fix:** strings only, capped at 120 characters.

## Branch surfaces that held (regression-covered)

Search box, `?q=`, hash router, share params, carry link, notes round-trip (both the textarea
path and the stored-value path), and the report panel / term drill rendering under poisoned
`practice` records: all clean. `node tests/run-all.js` includes the suite, so a future
regression fails the build.

## Live findings (auditdose.pages.dev, auditdose-en.pages.dev)

21 probes per origin, **0 holes** (`reports/security-xss-live-auditdose.json`,
`reports/security-xss-live-auditdose-en.json`).

The poisoned `lesson`/`lessonTitle` did **not** reach the live resume strip: it stayed in its
onboarding state ("Start your personal path" / `ابدأ مسارك الشخصي`) with `executedOn: []`.
So B1 could not be reproduced live — the live build either derives the title from content by
id or validates on load. I did not inspect the live bundle, so I am not claiming live is
patched; I am reporting that this payload class did not reach the sink there. The live notes
probe exercised a real textarea (the page has 123) and was clean.

## Honest limits

- "Clean" means these payload classes did not become markup or execute. It is not proof that
  no XSS exists.
- The local trees are served without the production CSP (`ar/_headers`, `en/_headers`), so
  branch results are code-level truth; in production the CSP additionally blocks inline
  handlers but would not stop markup injection.
- No fuzzing, no DOM-clobbering payloads, no server-side testing, and no third-party service
  was touched.
