'use strict';
/*
 * Standards library integrity suite.
 *
 * The live /standards/ page prints "Showing 119 of 132" while its DOM carries 136
 * ids with the std- prefix. Those three numbers are all correct and all mean
 * different things, which is exactly why nobody noticed the real gaps:
 *
 *   132 = catalogue entries in the live data (113 current + 6 recent + 4 future
 *         + 5 withdrawn + 4 non-binding) — the "all" chip
 *   119 = rows rendered under the default "Current & recent" filter
 *   136 = 119 row anchors + 14 family section heads + 3 page ids (std-q,
 *         std-fam, std-sme-compare)
 *
 * This suite pins the checker that keeps those numbers honest
 * (tools/audit-standards.js): every finding code is driven with a fixture that
 * must trigger it, a clean catalogue must stay quiet, and the real tree must be
 * reported as anchor-clean while the Arabic/English status drift is flagged.
 */

const { section, test, eq, ok } = require('./lib/harness');
const {
  parseData,
  badgeOf,
  slug,
  badgeCounts,
  renderedAnchors,
  idsOf,
  splitListContainer,
  collectRefs,
  codesInText,
  auditLocale,
  LOCALES,
} = require('../tools/audit-standards');

const FIXTURE = `const DATA=[
{"f":"isa","c":"ISA 570","n":"Going Concern","g":"A description long enough for the thin-entry threshold in the checker.","l":[["ISA 570","https://example.org"]]},
{"f":"isa","c":"ISA 540 (Revised)","n":"Accounting Estimates","g":"A description long enough for the thin-entry threshold in the checker.","l":[["ISA 540","https://example.org"]]},
{"f":"ifrs","c":"IFRS 4","n":"Insurance Contracts","g":"A description long enough for the thin-entry threshold in the checker.","l":[["IFRS 4","https://example.org"]],"s":"Withdrawn — superseded by IFRS 17 (effective 1 January 2023)"},
{"f":"ifrs","c":"IFRS 18","n":"Presentation and Disclosure","g":"A description long enough for the thin-entry threshold in the checker.","l":[["IFRS 18","https://example.org"]],"s":"Revised — forthcoming for periods beginning on or after 1 January 2027"},
{"f":"ifrs","c":"IFRS for SMEs","n":"SME Standard","g":"A description long enough for the thin-entry threshold in the checker.","l":[["SME","https://example.org"]],"s":"Non-binding reference in this library"}
];`;

function codes(findings) {
  return findings.map((f) => f.code);
}

function has(findings, code) {
  return codes(findings).includes(code);
}

/* -------------------------------------------------------------------- tests */

module.exports = async function run() {
  section('catalogue parsing');

  test('parseData reads every entry and its fields', () => {
    const data = parseData(FIXTURE);
    eq(data.length, 5, 'entry count');
    eq(data[0].c, 'ISA 570', 'first code');
    eq(data[1].n, 'Accounting Estimates', 'name of second entry');
    ok(Array.isArray(data[0].l), 'source links are an array');
  });

  test('parseData throws when the catalogue is absent', () => {
    let threw = false;
    try { parseData('const OTHER=[];'); } catch (e) { threw = true; }
    ok(threw, 'missing DATA is an error, not an empty catalogue');
  });

  section('status badges');

  test('badgeOf classifies by the status text', () => {
    const data = parseData(FIXTURE);
    eq(badgeOf(data[0], {}), 'current', 'no status text => current');
    eq(badgeOf(data[2], {}), 'withdrawn', 'Withdrawn');
    eq(badgeOf(data[3], {}), 'future', 'Revised — forthcoming');
    eq(badgeOf(data[4], {}), 'reference', 'Non-binding');
  });

  test('badgeOf honours the override map over the text', () => {
    eq(badgeOf({ c: 'IAS 21', s: '' }, { 'IAS 21': 'recent' }), 'recent', 'override wins');
  });

  // Known gap, deliberately pinned: badgeOf() only recognises English status
  // words, so an Arabic status string falls through to "current". The repository's
  // ar/assets/standards.js carries Arabic statuses, which is why the Arabic tree
  // reports 127 effective standards against 119 in English. If this assertion ever
  // fails, badgeOf() was made locale-aware: drop the AR drift finding in
  // reports/standards-integrity.md and tighten the parity check in the suite.
  test('badgeOf is English-only (Arabic statuses fall through to current)', () => {
    eq(badgeOf({ c: 'IFRS 4', s: 'مُلغى — حلّ محلّه IFRS 17 (اعتبارًا من 1 يناير 2023)' }, {}), 'current',
      'Arabic "withdrawn" text is not recognised');
    eq(badgeOf({ c: 'IFRS 19', s: 'سارٍ للفترات التي تبدأ في أو بعد 1 يناير 2027' }, {}), 'current',
      'Arabic "from 2027" text is not recognised as future');
  });

  section('anchor model');

  test('slug mirrors the renderer', () => {
    eq(slug('ISA 540 (Revised)'), 'ISA-540-Revised-', 'punctuation becomes dashes');
    eq(slug('IFRS for SMEs'), 'IFRS-for-SMEs', 'case and spaces');
  });

  test('renderedAnchors emits rows only for current + recent', () => {
    const data = parseData(FIXTURE);
    data.forEach((d) => { d.b = badgeOf(d, {}); });
    const model = renderedAnchors(data);
    eq(model.visible.length, 2, 'two effective entries');
    eq(model.rows, ['std-row-ISA-570', 'std-row-ISA-540-Revised-'], 'row ids');
    eq(model.families, ['std-isa'], 'one family with visible rows');
  });

  test('badgeCounts splits total, effective and hidden', () => {
    const data = parseData(FIXTURE);
    data.forEach((d) => { d.b = badgeOf(d, {}); });
    const counts = badgeCounts(data);
    eq(counts.total, 5, 'total');
    eq(counts.effective, 2, 'effective');
    eq(counts.future, 1, 'future');
    eq(counts.withdrawn, 1, 'withdrawn');
    eq(counts.reference, 1, 'reference');
    eq(counts.effective + counts.future + counts.withdrawn + counts.reference, counts.total,
      'every entry is in exactly one bucket');
  });

  test('splitListContainer separates the JS-replaced prerender from static ids', () => {
    const html = '<main><div data-list><article id="std-row-ISA-570"></article></div>' +
      '<section id="std-sme-compare"></section></main>';
    const page = splitListContainer(html);
    eq(idsOf(page.inside), ['std-row-ISA-570'], 'prerender ids are inside');
    eq(idsOf(page.outside), ['std-sme-compare'], 'static section ids are outside');
  });

  test('splitListContainer without a list container treats the page as static', () => {
    const page = splitListContainer('<main><section id="std-lce"></section></main>');
    eq(page.inside, '', 'nothing inside');
    eq(idsOf(page.outside), ['std-lce'], 'all ids outside');
  });

  section('cross-references');

  test('codesInText reads the standard a link names', () => {
    eq(codesInText('ISA 540 — Auditing Accounting Estimates'), ['ISA 540'], 'ISA 540');
    eq(codesInText('IAS 1 — Presentation of Financial Statements'), ['IAS 1'], 'IAS 1');
    eq(codesInText('see the framework section'), [], 'no code');
  });

  test('a link whose text names another standard is a wrong target', () => {
    // ISA 540 (Revised) is the catalogue code, so "ISA 540" legitimately points at
    // std-row-ISA-540-Revised-; prefix matching keeps that quiet while still
    // catching a label that names a different standard.
    const target = 'std-row-ISA-540-Revised-';
    const wanted = codesInText('ISA 540 — Auditing Accounting Estimates').map((q) => 'std-row-' + slug(q));
    ok(wanted.some((w) => target.startsWith(w)), 'ISA 540 -> ISA 540 (Revised) is correct');
    const wrong = codesInText('ISA 570 — Going Concern').map((q) => 'std-row-' + slug(q));
    ok(!wrong.some((w) => target.startsWith(w)), 'ISA 570 -> ISA 540 (Revised) is a mismatch');
  });

  test('collectRefs finds anchor links with their text and bare JS targets', () => {
    const refs = collectRefs('en');
    ok(refs.length > 0, 'the English tree references the standards library');
    ok(refs.some((r) => r.linkText && r.linkText.length > 0), 'anchor refs carry link text');
    ok(refs.some((r) => r.target.startsWith('std-row-')), 'row targets are collected');
  });

  section('repository tree');

  for (const loc of LOCALES) {
    test(`${loc}: catalogue, counts and anchors are internally consistent`, () => {
      const local = auditLocale(loc);
      eq(local.duplicates.length, 0, 'no duplicate anchor ids');
      eq(local.counts.effective, local.visibleRows, 'effective count equals rendered rows');
      eq(local.counts.total, local.counts.effective + local.counts.future +
        local.counts.withdrawn + local.counts.reference, 'buckets add up to the total');
      eq(local.refs.dead.length, 0, 'no dead cross-references');
      eq(local.refs.wrong.length, 0, 'no cross-reference points at the wrong standard');
      ok(local.refs.total > 50, `the tree holds a realistic number of refs (${local.refs.total})`);
    });
  }

  test('both locales carry the same standard codes', () => {
    const en = parseData(require('fs').readFileSync(
      require('path').join(require('./lib/harness').ROOT, 'en', 'assets', 'standards.js'), 'utf8')).map((d) => d.c);
    const ar = parseData(require('fs').readFileSync(
      require('path').join(require('./lib/harness').ROOT, 'ar', 'assets', 'standards.js'), 'utf8')).map((d) => d.c);
    eq(ar.length, en.length, 'same number of entries');
    eq(ar.filter((c) => !en.includes(c)), [], 'no Arabic-only codes');
    eq(en.filter((c) => !ar.includes(c)), [], 'no English-only codes');
  });

  test('every row reference resolves to an anchor the renderer emits', () => {
    for (const loc of LOCALES) {
      const local = auditLocale(loc);
      const anchors = new Set(local.anchors);
      const rowRefs = [...new Set(local.refs.targets.filter((t) => t.startsWith('std-row-')))];
      const unresolved = rowRefs.filter((t) => !anchors.has(t));
      eq(unresolved, [], `${loc}: all row refs resolve`);
    }
  });

  // Known drift, pinned: the repository snapshot's Arabic catalogue stores status
  // text in Arabic, which badgeOf() does not read, so 8 entries that English marks
  // withdrawn/reference (5 + 3) count as current in Arabic. The live Arabic page is
  // correct (5 withdrawn, 4 reference), so this is snapshot drift, not a live bug —
  // but it means a deploy from this tree would regress the Arabic counts.
  test('Arabic tree drifts from English by exactly the 8 misclassified statuses', () => {
    const en = auditLocale('en').counts;
    const ar = auditLocale('ar').counts;
    eq(en.total, ar.total, 'same catalogue size');
    eq(ar.effective - en.effective, 8, 'Arabic counts 8 extra effective entries');
    eq(ar.withdrawn, 0, 'Arabic tree has no withdrawn bucket');
    eq(ar.reference, 0, 'Arabic tree has no non-binding bucket');
  });
};
