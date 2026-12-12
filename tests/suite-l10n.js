#!/usr/bin/env node
'use strict';
/*
 * Localisation completeness (both locales).
 *
 * Two halves:
 *   A. the shipped L10N contract in <locale>/assets/core.js actually formats
 *      numbers and dates with Western digits and the Gregorian calendar in the
 *      Arabic tree (the bug this pack fixes);
 *   B. tools/audit-l10n.js detects the real defect classes and — just as
 *      important — does not flag the bilingual data the trees legitimately
 *      carry. A checker that cries wolf is worse than no checker.
 *
 * No network, no browser, no build step.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const { section, test, eq, ok, summary } = require('./lib/harness');
const { buildSandbox } = require('./lib/harness');
const l10n = require('../tools/audit-l10n');

const ROOT = path.resolve(__dirname, '..');
const ARABIC_INDIC = /[\u0660-\u0669\u06F0-\u06F9]/;

function source(tree, file) {
  return fs.readFileSync(path.join(ROOT, tree, 'assets', file), 'utf8');
}

/** Load a tree's core.js in the harness sandbox and return its public API. */
function loadAcademy(tree) {
  const sandbox = buildSandbox({ lang: tree });
  vm.createContext(sandbox);
  const code = source(tree, 'core.js');
  // core.js declares `const Academy`; appending the identifier yields the value.
  return vm.runInContext(code + '\n;Academy', sandbox, { filename: tree + '/assets/core.js' });
}

module.exports = async function run() {
  /* ---------------------------------------------------------------- A */

  section('L10N contract — Western digits and Gregorian dates');

  const ar = loadAcademy('ar');
  const en = loadAcademy('en');

  test('both trees expose Academy.l10n', () => {
    ok(ar.l10n && typeof ar.l10n.number === 'function' && typeof ar.l10n.date === 'function',
      'ar/core.js must export l10n.number and l10n.date');
    ok(en.l10n && typeof en.l10n.number === 'function' && typeof en.l10n.date === 'function',
      'en/core.js must export l10n.number and l10n.date');
  });

  test('locales are Arabic for ar/ and en-GB for en/', () => {
    eq(ar.l10n.locale, 'ar', 'ar tree locale');
    eq(en.l10n.locale, 'en-GB', 'en tree locale');
  });

  test('Arabic tree renders Western digits, never Arabic-Indic', () => {
    const thousand = ar.l10n.number(1234.5);
    eq(thousand, '1,234.5', 'ar number(1234.5)');
    ok(!ARABIC_INDIC.test(thousand), 'ar number() leaked Arabic-Indic digits: ' + thousand);

    const large = ar.l10n.number(1234567.891, 3);
    eq(large, '1,234,567.891', 'ar number(1234567.891, 3) keeps 3 decimals');
    ok(!ARABIC_INDIC.test(large), 'ar number() leaked Arabic-Indic digits: ' + large);
  });

  test('Arabic tree formats dates on the Gregorian calendar', () => {
    const stamp = Date.UTC(2026, 5, 1);
    const rendered = ar.l10n.date(stamp);
    ok(rendered.includes('2026'),
      'ar date(2026-06-01) must show Gregorian year 2026, got: ' + rendered);
    ok(!ARABIC_INDIC.test(rendered), 'ar date() leaked Arabic-Indic digits: ' + rendered);
    // Umm al-Qura would render 1447/1448 for this date.
    ok(!/144[78]/.test(rendered), 'ar date() used a Hijri calendar: ' + rendered);
  });

  test('English tree formats dates day-first (en-GB)', () => {
    eq(en.l10n.date(Date.UTC(2026, 0, 15)), '15/01/2026', 'en date(2026-01-15)');
    eq(en.l10n.number(1234.5), '1,234.5', 'en number(1234.5)');
  });

  test('non-finite input degrades to a dash instead of NaN', () => {
    eq(ar.l10n.number(NaN), '—', 'ar number(NaN)');
    eq(en.l10n.number(Infinity), '—', 'en number(Infinity)');
  });

  test('both trees honour the same digits argument', () => {
    eq(ar.l10n.number(1.23456, 3), '1.235', 'ar rounds to 3 decimals');
    eq(en.l10n.number(1.23456, 3), '1.235', 'en rounds to 3 decimals');
    eq(ar.l10n.number(1.23456), '1.23', 'ar defaults to 2 decimals');
  });

  test('mock exam pins calendar and digits in its date options', () => {
    for (const tree of ['ar', 'en']) {
      const code = source(tree, 'mockexam.js');
      ok(/dateOptions\s*:\s*\{[^}]*calendar\s*:/.test(code),
        tree + '/mockexam.js dateOptions must pin a calendar');
      ok(/dateOptions\s*:\s*\{[^}]*numberingSystem\s*:/.test(code),
        tree + '/mockexam.js dateOptions must pin the numbering system');
    }
  });

  test('money and calculator modules route through L10N, not the host', () => {
    for (const tree of ['ar', 'en']) {
      for (const file of ['calculators.js', 'estimates.js', 'revenue.js']) {
        const code = source(tree, file);
        ok(!/\.toLocaleString\s*\(/.test(code),
          tree + '/assets/' + file + ' must not call toLocaleString directly');
        ok(/l10n/.test(code), tree + '/assets/' + file + ' must use the shared l10n helper');
      }
    }
  });

  /* ---------------------------------------------------------------- B */

  section('checker catches the real defect classes');

  const AR_SA = 'const f = new Intl.NumberFormat("ar-SA").format(12);';
  const found = l10n.scanFormatting(AR_SA, { file: 'ar/x.js', tree: 'ar' });
  test('ar-SA without a pinned numbering system is an error', () => {
    ok(found.some(f => f.code === 'arabic-indic-digits'),
      'ar tree must flag ar-SA digits risk, got: ' + JSON.stringify(found));
  });

  const pinned = 'const f = new Intl.NumberFormat("ar", { numberingSystem: "latn" }).format(12);';
  test('a pinned formatter is accepted', () => {
    eq(l10n.scanFormatting(pinned, { file: 'ar/x.js', tree: 'ar' }).length, 0,
      'pinned numberingSystem must not be reported');
  });

  test('a foreign locale in the wrong tree is an error', () => {
    const hits = l10n.scanFormatting(
      'const f = new Intl.NumberFormat("ar-SA").format(1);', { file: 'en/x.js', tree: 'en' });
    ok(hits.some(f => f.code === 'foreign-locale'), 'en tree must flag an Arabic locale');
  });

  test('an unpinned date formatter is an error', () => {
    const hits = l10n.scanFormatting(
      'const d = new Date(v).toLocaleDateString();', { file: 'ar/x.js', tree: 'ar' });
    ok(hits.some(f => f.code === 'arabic-indic-digits' || f.code === 'hijri-calendar'),
      'unpinned date must be flagged, got: ' + JSON.stringify(hits));
  });

  test('date options pinned in the file are accepted by reference', () => {
    const code = [
      'const S = { dateOptions: { calendar: "gregory", numberingSystem: "latn" } };',
      'const d = new Date(v).toLocaleDateString(S.locale, S.dateOptions);'
    ].join('\n');
    eq(l10n.scanFormatting(code, { file: 'ar/x.js', tree: 'ar' }).length, 0,
      'options passed by reference with pinned dateOptions must be accepted');
  });

  section('checker ignores legitimate bilingual data');

  test('Arabic inside a comment is documentation, not a leak', () => {
    const code = '/* ar/ has {title:"شروط الارتباط", en:"Engagement terms"} */\nconst x = 1;';
    eq(l10n.scanCrossTree(code, { file: 'en/x.js', tree: 'en' }).findings.length, 0,
      'commented example data must not be reported');
  });

  test("the other language's LANG block is deliberate", () => {
    const code = 'const S = { ar: { label: "شروط الارتباط" }, en: { label: "Engagement terms" } }[LANG];';
    eq(l10n.scanCrossTree(code, { file: 'en/x.js', tree: 'en' }).findings.length, 0,
      'the ar half of a LANG table must not be reported');
  });

  test('Arabic actually rendered by the English tree is an error', () => {
    const code = 'el.innerHTML = "<h2>شروط الارتباط</h2>";';
    const hits = l10n.scanCrossTree(code, { file: 'en/x.js', tree: 'en' }).findings;
    ok(hits.some(f => f.code === 'cross-tree-ui'), 'rendered Arabic must be reported');
  });

  test('HTML markup and interpolation are not English prose', () => {
    const code = 'el.innerHTML = "<div class=\\"filter-row\\">${plans.map(p => p.name)}</div>";';
    eq(l10n.scanCrossTree(code, { file: 'ar/x.js', tree: 'ar' }).findings.length, 0,
      'markup-only templates must not be reported as English text');
  });

  test('bilingual search synonyms classify as data', () => {
    const line = '["ecl", "expected credit losses", "الخسائر الائتمانية المتوقعة"],';
    eq(l10n.classifyLine(line, 'en', false), 'bilingual-data', 'synonym row classification');
  });

  test('filenames and comments classify as data', () => {
    eq(l10n.classifyLine('src: "أساسيات-المراجعة.mp4",', 'en', false), 'filename', 'filename');
    eq(l10n.classifyLine('  // ملاحظة للمطور', 'en', false), 'comment', 'comment');
  });

  /* ---------------------------------------------------------------- C */

  section('the shipped trees are clean');

  const result = l10n.scan();
  test('no localisation errors in either tree', () => {
    const errors = result.findings.filter(f => f.level === 'ERROR');
    ok(errors.length === 0,
      'expected 0 errors, got ' + errors.length + ': ' +
      errors.slice(0, 5).map(f => f.file + ':' + f.line + ' ' + f.code).join(', '));
  });

  test('both trees were actually scanned', () => {
    ok(result.files.some(f => f.startsWith('ar/')), 'ar/ files must be scanned');
    ok(result.files.some(f => f.startsWith('en/')), 'en/ files must be scanned');
    ok(result.files.length >= 40, 'expected the full module set, got ' + result.files.length);
  });

  test('cross-tree Arabic in en/ is all classified as data', () => {
    const tally = result.tallies.en || {};
    ok(!tally.leak, 'unclassified Arabic remains in en/: ' + (tally.leak || 0) + ' line(s)');
  });
};

/* Standalone: `node tests/suite-l10n.js` (run-all calls the export instead). */
if (require.main === module) {
  module.exports().then(() => {
    process.exit(summary());
  }, error => {
    console.error(error);
    process.exit(1);
  });
}
