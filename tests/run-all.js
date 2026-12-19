#!/usr/bin/env node
'use strict';
/*
 * Single entry point for the Audit Academy test suite.
 *
 *   node tests/run-all.js
 *
 * No dependencies, no network, no build step. The logic suites execute the real
 * shipped module files in a vm sandbox; the interaction suite drives the real
 * site in Chromium. Exit code 0 means every check passed.
 */

const { summary, recordFail } = require('./lib/harness');

const suites = [
  ['calculators (numeric logic)', './suite-calculators'],
  ['shareable calculator links (both locales)', './suite-calc-share'],
  ['sampling (domain logic)', './suite-sampling'],
  ['pwa offline + install contract (worker sandbox, both locales)', './suite-pwa'],
  ['language hand-off (progress across origins)', './suite-handoff'],
  ['portable progress restore code (round-trip, merge, corruption, both locales)', './suite-restore-code'],
  ['core interactions (browser, both locales)', './suite-core-interactions'],
  ['link integrity (browser, both locales)', './suite-links'],
  ['live-audit rules (ranking, link/control/count/localisation rules, false-positive regressions)', './suite-live-audit'],
  ['sitemap route discovery (both origins, asset and index locs, outage fallback, curated order)', './suite-sitemap-routes'],
  ['external link targets (dead / blocked / redirected / wrong place, GET-only, both locales)', './suite-external-links'],
  ['accessibility (unlabelled controls, both locales)', './suite-a11y'],
  ['keyboard & focus (skip links, drawer and palette focus handling, SVG focus ring, both locales)', './suite-keyboard'],
  ['practice grading (browser, both locales)', './suite-progress-practice'],
  ['spaced repetition (browser, both locales)', './suite-spaced-review'],
  ['progress report (numbers vs stored data, exports, both locales)', './suite-report'],
  ['adversarial client-side pass (XSS via search, notes, share links, carry-over, storage poisoning, both locales)', './suite-security-xss'],
  ['term drill (shared practice schedule, both locales)', './verify-termdrill'],
  ['lazy modules (route weight, browser, both locales)', './suite-lazy-js'],
  ['response headers (CSP + HSTS enforced locally, both locales)', './suite-headers'],
  ['content parity (Arabic vs English, section by section)', './suite-parity'],
  ['truthfulness (404 entry points, resume strip, /videos/ headings + counts)', './suite-truthfulness'],
  ['video library integrity (claims vs gallery vs entries, AR/EN parity, media)', './suite-videos'],
  ['seo metadata (canonical, hreflang, OG, JSON-LD, sitemap)', './suite-seo'],
  ['search quality (cross-language, codes, phrasings, both locales)', './suite-search'],
  ['re-extraction completeness checker (Arabic punctuation/diacritics, exact numeric/date/code tokens, rendered fixture)', './suite-reextract'],
  ['calculator numeric edge cases (zero, negative, min/max, huge/tiny, thresholds, AR/EN parity)', './suite-calc-edge'],
  ['search normalization (diacritics, hamza/teh-marbuta, Arabic-Indic digits, standard-code separators)', './suite-search-normalize'],
  ['media weight (responsive variants, lazy loading, quality)', './suite-media'],
  ['standards library integrity (counts, anchors, cross-references, both locales)', './suite-standards'],
  ['print experience (chrome, ink, answers and RTL on paper, both locales)', './suite-print'],
  ['mobile ergonomics (phone widths, drawer, touch targets, text scaling, both locales)', './suite-mobile'],
  ['resilience (corrupted, full and blocked storage, no-JS fallback, both locales)', './suite-resilience'],
  ['lesson experience (position cue, completion, prev/next, deep links, both locales)', './suite-lessons'],
  ['timed mock exam (countdown, auto-submit, grading, per-topic breakdown, answer secrecy, both locales)', './suite-exam'],
  ['colour contrast (WCAG ratios, focus ring, non-colour state cues, both locales)', './suite-contrast'],
  ['performance budgets (per-route weight vs justified budgets, live + repo)', './suite-perf-budget'],
  ['localisation completeness (l10n contract, cross-tree leaks, locale-blind formatting)', './suite-l10n']
];

// Optional selection so the browser-heavy suites can be run in slices.
//   node tests/run-all.js --only resilience   (substring match on the suite name)
//   node tests/run-all.js --from 16 --to 24   (index range)
const argv = process.argv.slice(2);
const argValue = (flag) => {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : null;
};

let selected = suites;
const only = argValue('--only');
if (only) {
  const needle = only.toLowerCase();
  selected = suites.filter(([name]) => name.toLowerCase().includes(needle));
  if (!selected.length) {
    console.error('No suite name matches --only ' + JSON.stringify(only));
    process.exit(1);
  }
}

// Number(null) is 0, so an absent flag must stay NaN rather than become 0.
const numericArg = (flag) => {
  const raw = argValue(flag);
  return raw === null ? NaN : Number(raw);
};
const from = numericArg('--from');
const to = numericArg('--to');
if (Number.isFinite(from) || Number.isFinite(to)) {
  const a = Number.isFinite(from) ? from : 0;
  const b = Number.isFinite(to) ? to : suites.length;
  selected = (only ? selected : suites).slice(a, b);
}

if (!selected.length) {
  // Never report success for a selection that ran nothing.
  console.error('Suite selection is empty: nothing would run. Check --only/--from/--to.');
  process.exit(1);
}

if (selected.length !== suites.length) {
  console.log('Running ' + selected.length + ' of ' + suites.length + ' suites');
}

(async () => {
  // Six suites (contrast, search, resilience, restore code, headers, term drill)
  // keep their own counters instead of the shared harness, so they report
  // failure by setting process.exitCode. That flag has to be captured after
  // every suite: the final process.exit(summary()) would otherwise discard it
  // and report a green run over a real failure.
  let privateFailure = 0;
  for (const [name, modulePath] of selected) {
    console.log('\n' + '='.repeat(64));
    console.log('SUITE: ' + name);
    console.log('='.repeat(64));
    process.exitCode = 0;
    try {
      await require(modulePath)();
    } catch (error) {
      recordFail(name + ': suite crashed', error);
    }
    if (process.exitCode) {
      privateFailure = 1;
      console.log('\n' + name + ' reported a failing check (exit code ' + process.exitCode + ')');
    }
  }
  const harnessFailed = summary();
  process.exit(harnessFailed || privateFailure ? 1 : 0);
})();
