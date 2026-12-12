'use strict';
/*
 * Consolidated live-audit suite — the rules behind `node tools/audit-live.js`.
 *
 * The command crawls the two live origins and merges eleven checker areas into
 * one ranked report. Everything worth testing lives in two pure modules:
 *
 *   tools/live/model.js   finding shape, ranking, tally, gate, rendering
 *   tools/live/checks.js  link, control, count, localisation and adapter rules
 *
 * The rules are tested here rather than against the live site, because the live
 * site changes and the rules must not. Each test below pins a defect this
 * command actually had during development, so the report cannot silently start
 * lying again:
 *
 *   1. "not in my crawl list" is not "dead". The first run reported 354 false
 *      criticals by assuming any uncrawled route was broken; a route is only
 *      dead when it was requested and answered 404/410, or when a page that was
 *      crawled is missing an anchor it was crawled for.
 *   2. Query strings are not part of a route path.
 *   3. `#x` on a page that renders id="x" is an anchor, not a dead hash route.
 *   4. Hundreds of dead anchors from one generated link list are one finding.
 *   5. "IAS 39", "ISRS 4400" and "2026–2029" are not counts.
 *   6. A page that renders no countable element for a unit has not been proven
 *      to contradict its claim — that is info, not a major finding.
 *
 * No browser and no network: `node tests/suite-live-audit.js` runs in ~50ms.
 */

const path = require('path');
const { ROOT, section, test, eq, ok } = require('./lib/harness');

const model = require(path.join(ROOT, 'tools', 'live', 'model.js'));
const checks = require(path.join(ROOT, 'tools', 'live', 'checks.js'));

const AR = 'https://auditdose.pages.dev';
const EN = 'https://auditdose-en.pages.dev';
const ORIGINS = { ar: AR, en: EN };

/* A snapshot is one rendered page. Only the fields a rule reads are set. */
function snap(over) {
  return Object.assign({
    locale: 'ar',
    route: '/',
    url: AR + '/',
    ids: [],
    links: [],
    controls: [],
    measured: {},
    claims: [],
    scripts: []
  }, over || {});
}

function statusMap(entries) {
  return new Map(entries || []);
}

module.exports = async function run() {
  /* ------------------------------------------------------------------ model */

  section('finding shape');
  test('a finding gets area, id, severity and the learner-facing fields', () => {
    const f = model.finding({
      area: 'links',
      id: 'links/dead-route',
      severity: 'critical',
      title: 't',
      evidence: 'e',
      where: 'w',
      impact: 'i',
      fix: 'f'
    });
    eq(f.area, 'links', 'area');
    eq(f.severity, 'critical', 'severity');
    eq(f.id, 'links/dead-route', 'id');
    ok(f.impact && f.fix, 'impact and fix are carried through');
  });

  test('an unknown severity is mapped, never silently kept', () => {
    eq(model.mapSeverity('fatal', 'minor'), 'minor', 'unknown falls back');
    eq(model.mapSeverity('HIGH', 'info'), 'major', 'case and synonyms map');
    ok(model.isSeverity('critical') && model.isSeverity('info'), 'known severities accepted');
    ok(!model.isSeverity('blocker'), 'unknown severity rejected');
  });

  section('ranking, tally and gate');
  const mixed = [
    model.finding({ area: 'counts', id: 'c1', severity: 'minor', title: 'minor one', where: '/a' }),
    model.finding({ area: 'links', id: 'l1', severity: 'critical', title: 'critical one', where: '/b' }),
    model.finding({ area: 'links', id: 'l2', severity: 'major', title: 'major one', where: '/c' }),
    model.finding({ area: 'perf', id: 'p1', severity: 'info', title: 'info one', where: '/d' })
  ];

  test('rank puts the worst first', () => {
    const order = model.rank(mixed).map(f => f.severity);
    eq(order.join(','), 'critical,major,minor,info', 'severity order');
  });

  test('rank does not mutate the input', () => {
    const before = mixed.map(f => f.severity).join(',');
    model.rank(mixed);
    eq(mixed.map(f => f.severity).join(','), before, 'input untouched');
  });

  test('tally counts every severity and totals them', () => {
    const t = model.tally(mixed);
    eq(t.critical, 1, 'critical');
    eq(t.major, 1, 'major');
    eq(t.minor, 1, 'minor');
    eq(t.info, 1, 'info');
    eq(t.total, 4, 'total');
  });

  test('the gate fails only on critical and major', () => {
    eq(model.gateFailures(mixed).length, 2, 'critical + major');
    eq(model.gateFailures(mixed.filter(f => f.severity === 'minor' || f.severity === 'info')).length, 0, 'minor and info pass');
  });

  test('byArea groups findings per checker area', () => {
    /* byArea returns an object keyed by area, which is what renderText reads
     * (`report.areas[area]`). The first version of this test expected an array
     * of {area, findings} groups and therefore could never pass. */
    const groups = model.byArea(mixed);
    ok(Array.isArray(groups.links) && groups.links.length === 2, 'links area holds both link findings');
    ok(Array.isArray(groups.perf) && groups.perf.length === 1, 'perf area holds its own');
    ok(Array.isArray(groups.contrast) && groups.contrast.length === 0, 'a clean area is present and empty');
    eq(groups.counts[0].id, 'c1', 'findings keep their identity');
  });

  test('dedupe collapses the same finding reported twice', () => {
    const dup = mixed.concat([model.finding({ area: 'links', id: 'l1', severity: 'critical', title: 'critical one', where: '/b' })]);
    eq(model.dedupe(dup).length, 4, 'duplicate removed');
  });

  test('rendered text names every finding and its severity', () => {
    /* renderText renders a whole report, not a bare {findings, tally} pair:
     * it prints the origins header and the per-area outcome. */
    const text = model.renderText({
      origins: ORIGINS,
      generated: '2026-12-12T00:00:00.000Z',
      checksRun: ['links', 'counts'],
      tally: model.tally(mixed),
      findings: model.rank(mixed),
      areas: model.byArea(mixed),
      areasSkipped: []
    });
    ok(text.includes('critical one'), 'title present');
    ok(text.includes('info one'), 'info present');
    ok(/CRITICAL/.test(text), 'severity shown');
    ok(text.includes(AR) && text.includes(EN), 'both origins named');
    ok(/per-area outcome/.test(text), 'per-area section rendered');
  });

  /* ------------------------------------------------------------------ links */

  section('link integrity — what is not a dead link');
  const libraryIds = [];

  test('an anchor that the crawled page does render is not a finding', () => {
    const out = checks.linkFindings([
      snap({ route: '/standards/', url: AR + '/standards/', ids: ['std-q', 'std-row-ISA-200'], links: [{ href: '/standards/#std-row-ISA-200' }] })
    ], { status: statusMap(), origins: ORIGINS });
    eq(out.filter(f => f.area === 'links').length, 0, 'no finding for a live anchor');
  });

  test('a route that was never crawled is not reported as dead', () => {
    /* The 354-false-critical regression: a link to a route outside the crawl
     * list with no status evidence must never be critical. */
    const out = checks.linkFindings([
      snap({ route: '/', links: [{ href: '/somewhere-not-crawled/' }] })
    ], { status: statusMap(), origins: ORIGINS });
    eq(out.filter(f => f.id === 'links/dead-route').length, 0, 'no dead-route claim without evidence');
  });

  test('a route that answered 404 is critical', () => {
    const out = checks.linkFindings([
      snap({ route: '/', links: [{ href: '/gone/' }] })
    ], { status: statusMap([['ar|/gone/', 404]]), origins: ORIGINS });
    const dead = out.filter(f => f.id === 'links/dead-route');
    eq(dead.length, 1, 'one dead route');
    eq(dead[0].severity, 'critical', 'severity');
    ok(dead[0].title.includes('404'), 'status named in the title');
  });

  test('a query string does not make a route path dead', () => {
    const out = checks.linkFindings([
      snap({ route: '/learn/', url: AR + '/learn/', ids: ['lesson-x'], links: [{ href: '/learn/?topic=ifric23#lesson-x' }] })
    ], { status: statusMap(), origins: ORIGINS });
    eq(out.filter(f => f.id === 'links/dead-route').length, 0, 'query string stripped');
  });

  test('a same-page anchor is an anchor, not a dead hash route', () => {
    const out = checks.linkFindings([
      snap({ route: '/library/', url: AR + '/library/', ids: ['m8'], links: [{ href: '#m8' }] })
    ], { status: statusMap(), origins: ORIGINS });
    eq(out.filter(f => f.id === 'links/dead-route').length, 0, 'present id treated as anchor');
  });

  test('hundreds of dead anchors on one page collapse into one finding', () => {
    const links = [];
    for (let i = 0; i < 330; i += 1) links.push({ href: '/library/#m' + i });
    const out = checks.linkFindings([
      snap({ route: '/map/', url: AR + '/map/', ids: [], links }),
      snap({ route: '/library/', url: AR + '/library/', ids: libraryIds })
    ], { status: statusMap(), origins: ORIGINS });
    const anchors = out.filter(f => f.id === 'links/dead-anchor');
    eq(anchors.length, 1, 'one finding per target page, not one per anchor');
    ok(anchors[0].title.includes('330'), 'the count is in the title');
    eq(anchors[0].severity, 'major', 'severity');
    ok(anchors[0].where.includes('/library/'), 'points at the target page');
  });

  section('link helpers');
  test('routeIdToPath maps a hash route to its path', () => {
    eq(checks.routeIdToPath('learn/quiz'), '/learn/quiz/', 'nested route');
    eq(checks.routeIdToPath('/standards/'), '/standards/', 'path passthrough');
  });

  test('normalisePath strips the query and the fragment', () => {
    eq(checks.normalisePath('/learn/?topic=x#y'), '/learn/', 'query and hash removed');
    eq(checks.normalisePath('/learn/'), '/learn/', 'a clean path is unchanged');
    eq(checks.normalisePath('/learn#top'), '/learn/', 'a bare fragment still gets its slash');
    eq(checks.normalisePath('/assets/core.js?v=2'), '/assets/core.js', 'a file keeps its extension, loses the query');
    eq(checks.normalisePath(''), '/', 'empty is the root');
  });

  test('splitHashTarget separates the route from the anchor', () => {
    const t = checks.splitHashTarget('#standards/std-row-ISA-200');
    eq(t.routeId, 'standards', 'route');
    eq(t.anchor, 'std-row-ISA-200', 'anchor');
  });

  /* ----------------------------------------------------------------- counts */

  section('counts truthfulness — what is not a count');
  test('standard codes and years are rejected as claims', () => {
    eq(checks.isPlausibleClaim({ raw: 'IAS 39 Financial instruments', unit: 'standards', value: 39 }), false, 'IAS 39');
    eq(checks.isPlausibleClaim({ raw: 'ISRS 4400 Case 37 Terms', unit: 'terms', value: 37 }), false, 'ISRS 4400');
    eq(checks.isPlausibleClaim({ raw: '2026–2029', unit: 'standards', value: 2029 }), false, 'year range');
    eq(checks.isPlausibleClaim({ raw: 'IAASB 2026 معايير', unit: 'standards', value: 2026 }), false, 'a bare year');
    eq(checks.isPlausibleClaim({ raw: '58 lessons', unit: 'lessons', value: 58 }), true, 'a real count survives');
  });

  test('a claim that cannot be measured from the DOM is info, not a contradiction', () => {
    /* The "renders 0" regression: /learn/ claims 58 lessons and exposes no
     * countable lesson element, which proves nothing about the claim. */
    const out = checks.countFindings([
      snap({ route: '/learn/', measured: { lessons: 0 }, claims: [{ raw: '58 lessons', unit: 'lessons', value: 58 }] })
    ]);
    eq(out.filter(f => f.severity === 'major').length, 0, 'no major finding');
    eq(out.filter(f => f.severity === 'info').length, 1, 'reported as unverifiable');
  });

  test('a claim the DOM does contradict is major', () => {
    const out = checks.countFindings([
      snap({ route: '/standards/', measured: { standards: 119 }, claims: [{ raw: '2026 standards', unit: 'standards', value: 132 }] })
    ]);
    const mismatch = out.filter(f => f.id === 'counts/claim-mismatch-standards');
    eq(mismatch.length, 1, 'one mismatch');
    eq(mismatch[0].severity, 'major', 'severity');
    ok(mismatch[0].title.includes('132') && mismatch[0].title.includes('119'), 'both numbers named');
  });

  test('a claim that matches the DOM produces nothing', () => {
    const out = checks.countFindings([
      snap({ route: '/glossary/', measured: { terms: 148 }, claims: [{ raw: '148 terms', unit: 'terms', value: 148 }] })
    ]);
    eq(out.filter(f => f.severity === 'major' || f.severity === 'minor').length, 0, 'agreement is silent');
  });

  /* --------------------------------------------------------------- controls */

  section('unlabelled controls');
  test('unlabelled controls of one pattern group into a single finding', () => {
    const controls = [];
    for (let i = 0; i < 123; i += 1) controls.push({ tag: 'textarea', type: '', cls: 'note', hasName: false });
    const out = checks.controlFindings([snap({ route: '/reference/', controls })]);
    eq(out.length, 1, 'one grouped finding');
    eq(out[0].severity, 'major', 'severity');
    ok(out[0].title.includes('123'), 'count in the title');
  });

  test('a labelled control is not reported', () => {
    const out = checks.controlFindings([snap({
      controls: [
        { tag: 'input', type: 'text', cls: 'f', hasName: true },
        { tag: 'textarea', type: '', cls: 'note', hasName: false }
      ]
    })]);
    ok(out.every(f => f.title.includes('1')), 'only the unlabelled one is counted');
  });

  /* ----------------------------------------------------------- localisation */

  section('localisation in live assets');
  test('a locale-blind formatter in shipped JavaScript is found', () => {
    /* The detector flags an *explicit* locale pin, which is exactly what the
     * live Arabic tree ships: toLocaleDateString('en-US') in ar/assets/core.js.
     * A no-argument call follows the browser locale and is not a finding, so
     * this test uses the real defect rather than an invented one. */
    const out = checks.l10nFindings([
      { locale: 'ar', path: 'ar/assets/core.js', url: AR + '/assets/core.js', text: "var d = new Date().toLocaleDateString('en-US');" }
    ]);
    eq(out.length, 1, 'one finding');
    eq(out[0].area, 'l10n', 'area');
    eq(out[0].id, 'l10n/locale-blind-format', 'stable id');
    eq(out[0].severity, 'major', 'Arabic page pinned to an English locale');
    ok(out[0].title.includes('en-US'), 'the pinned locale is named');
    ok(out[0].where.includes('core.js'), 'points at the asset');
  });

  test('an Arabic locale pin without latn numbering is minor, and a matching pin is silent', () => {
    /* ar + 'ar-SA' is right for dates but renders Arabic-Indic digits unless
     * numberingSystem:'latn' is requested — the audit treats that as minor. */
    const minor = checks.l10nFindings([
      { locale: 'ar', path: 'ar/assets/a.js', url: AR + '/assets/a.js', text: "new Intl.NumberFormat('ar-SA').format(1);" }
    ]);
    eq(minor.length, 1, 'Arabic digits warning');
    eq(minor[0].severity, 'minor', 'severity');

    const clean = checks.l10nFindings([
      { locale: 'ar', path: 'ar/assets/b.js', url: AR + '/assets/b.js', text: "new Intl.NumberFormat('ar-SA', { numberingSystem: 'latn' }).format(1);" },
      { locale: 'en', path: 'en/assets/c.js', url: EN + '/assets/c.js', text: "new Date().toLocaleDateString('en-US');" }
    ]);
    eq(clean.length, 0, 'a latn pin and a matching English pin are not findings');
  });

  test('clean JavaScript produces no localisation finding', () => {
    const out = checks.l10nFindings([
      { locale: 'ar', path: 'ar/assets/clean.js', text: 'var n = 1 + 2; var s = "نص";' }
    ]);
    eq(out.length, 0, 'nothing invented');
  });

  /* --------------------------------------------------------------- adapters */

  section('tool adapters');
  test('adapter findings keep the area they were imported into', () => {
    const out = checks.adapterFindings('videos', {
      findings: [{ severity: 'major', title: '69 of 104 videos present', evidence: 'tree vs live', where: '/videos/' }]
    }, { origin: EN, locale: 'en' });
    ok(out.length >= 1, 'payload finding imported');
    eq(out[0].area, 'videos', 'area is the adapter name');
    eq(out[0].severity, 'major', 'severity preserved');
  });

  test('an empty adapter payload adds nothing', () => {
    eq(checks.adapterFindings('perf', { findings: [] }, { origin: AR, locale: 'ar' }).length, 0, 'no phantom findings');
  });

  test('every finding from every rule has the fields the report renders', () => {
    const all = [].concat(
      checks.linkFindings([
        snap({ route: '/', links: [{ href: '/gone/' }] })
      ], { status: statusMap([['ar|/gone/', 404]]), origins: ORIGINS }),
      checks.countFindings([snap({ measured: { terms: 1 }, claims: [{ raw: '9 terms', unit: 'terms', value: 9 }] })]),
      checks.controlFindings([snap({ controls: [{ tag: 'input', type: 'text', cls: 'x', hasName: false }] })])
    );
    ok(all.length >= 3, 'rules produced findings');
    for (const f of all) {
      ok(f.area && f.id && f.severity && f.title, 'identity fields: ' + f.id);
      ok(f.evidence && f.where, 'evidence and location: ' + f.id);
      ok(f.impact && f.fix, 'learner impact and fix: ' + f.id);
    }
  });
};
