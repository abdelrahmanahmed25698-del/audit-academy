# Audit Academy test suite

Dependency-free, runs against the real shipped files — no bundler, no mocks of
the logic under test.

```bash
node tests/run-all.js          # everything; exit code 0 = all green
node tests/suite-calculators.js
node tests/suite-sampling.js
node tests/suite-core-interactions.js
```

## How it works

Every module in `en/assets` and `ar/assets` is an IIFE that calls
`Academy.register({ id, render, models, ... })`. That `models` object is the
module's public surface, so it is what the tests drive. `tests/lib/harness.js`
executes the real file inside a `vm` context and stubs only the browser around
it (document, localStorage, CustomEvent, crypto). If a module fails to register,
the harness fails loudly instead of skipping.

`tests/suite-core-interactions.js` is the exception: it drives the real site in
Chromium, because routing and i18n cannot be proven from source. It serves each
locale tree as its own document root (the pages reference absolute
`/assets/*.js` paths) and sweeps every route in the shipped navigation.

## Coverage, highest risk first

| Suite | What it protects |
| --- | --- |
| `suite-calculators` | Materiality (OM/PM/CTT), tolerable misstatement, risk of material misstatement, detection risk, sample sizes, TOC daily failure rates, and division-by-zero guards. A wrong number here is a wrong audit conclusion. |
| `suite-sampling` | Population reconciliation, IPE completeness, systematic selection, sample plan, and the misstatement evaluation. Includes EN/AR mirror parity, so the Arabic tree cannot silently drift. |
| `suite-core-interactions` | The shell boots, `lang`/`dir` are correct per locale, all 31 routes mount, the sections drawer navigates and closes, deep links work, and no uncaught page errors occur. |

## Conventions

- Assertions come from the published rules and the module's own fixtures, not
  from recorded output — a test that only restates current behaviour cannot
  catch a regression.
- Use `close(actual, expected, tolerance)` for money and ratios.
- Add a test with any fix that changes a number or a route.
