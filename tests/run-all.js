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

(async () => {
  for (const [name, modulePath] of suites) {
    console.log('\n' + '='.repeat(64));
    console.log('SUITE: ' + name);
    console.log('='.repeat(64));
    try {
      await require(modulePath)();
    } catch (error) {
      recordFail(name + ': suite crashed', error);
    }
  }
  process.exit(summary());
})();
