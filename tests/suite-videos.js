'use strict';
/*
 * Video library integrity suite.
 *
 * The live site claims "104 videos" in both languages. The shipped English tree
 * has 69 — 35 ids that exist in Arabic are missing, because the tree snapshot is
 * behind the live origin. Nothing in the build caught that: the gallery derives
 * its displayed count from its own IDS list, so a tree that has lost 35 videos
 * still looks internally consistent and still prints a confident number.
 *
 * These tests pin the checker that closes that gap (tools/audit-videos.js):
 * every finding code is driven with a fixture that must trigger it, a clean set
 * must stay quiet, and the real tree must be reported as internally consistent
 * while the Arabic/English gap is flagged as an ERROR rather than passing.
 */

const { section, test, testAsync, eq, ok } = require('./lib/harness');
const {
  parseVideos,
  parseGalleryIds,
  extractClaims,
  checkLocale,
  compareLocales,
  compareTreeToLive,
  probeMedia,
  readTree
} = require('../tools/audit-videos');

/* ------------------------------------------------------------------ fixtures */

const VIDEOS_SRC = `
  const VIDEOS = {
 "1": {
  "f": "01-intro.mp4",
  "t": "Engagement Acceptance",
  "c": "ISA 210",
  "d": "4:02",
  "p": "01-intro-hq.webp"
 },
 "2": {
  "f": "02-planning.mp4",
  "t": "Planning the Audit",
  "c": "ISA 300",
  "d": "3:25",
  "p": "02-planning-hq.webp"
 }
  };
`;

const GALLERY_SRC = 'const IDS = "1,2".split(",");';

function entry(overrides) {
  return Object.assign({ f: 'a.mp4', t: 'A title', c: 'ISA 1', d: '1:00', p: 'a.webp' }, overrides);
}

function codes(findings) {
  return findings.map((f) => f.code);
}

function has(findings, code, severity) {
  return findings.some((f) => f.code === code && (!severity || f.severity === severity));
}

/* -------------------------------------------------------------------- tests */

module.exports = async function run() {
  section('parsing');

  test('parseVideos reads every entry with its fields', () => {
    const entries = parseVideos(VIDEOS_SRC);
    eq(Object.keys(entries).length, 2, 'entry count');
    eq(entries['1'].t, 'Engagement Acceptance', 'title of id 1');
    eq(entries['2'].p, '02-planning-hq.webp', 'poster of id 2');
    eq(entries['1'].d, '4:02', 'duration of id 1');
  });

  test('parseGalleryIds reads the rendered id list', () => {
    eq(parseGalleryIds(GALLERY_SRC), ['1', '2'], 'ids');
    eq(parseGalleryIds('const OTHER = "1";'), [], 'missing IDS yields empty list');
  });

  test('extractClaims finds the Arabic and English claim numbers', () => {
    const ar = extractClaims('<meta name="description" content="104 فيديو عربي في صفحة واحدة">');
    eq(ar.map((c) => c.number), [104], 'arabic claim');
    const en = extractClaims('<p>69 published videos on a single page</p>');
    eq(en.map((c) => c.number), [69], 'english claim');
    const live = extractClaims('<p>Teaching videos</p><p>104 in English on one page.</p>');
    eq(live.map((c) => c.number), [104], 'live english phrasing');
  });

  test('extractClaims reads a claim that lives only in a meta description', () => {
    /* The Arabic page states its count in the meta description, not the body. */
    const html = '<meta name="description" content="104 فيديو عربي في صفحة واحدة">';
    eq(extractClaims(html).map((c) => c.number), [104], 'meta-only claim is found');
  });

  test('extractClaims ignores numbers in scripts and styles', () => {
    const html = '<script>var n = 104; // videos</script><style>/* 104 videos */</style><p>No claim here</p>';
    eq(extractClaims(html), [], 'no claims outside prose');
  });

  section('per-locale checks');

  test('a page that claims more videos than it renders is an ERROR', () => {
    const findings = checkLocale('en', {
      entries: { '1': entry({}), '2': entry({ t: 'Second' }) },
      ids: ['1', '2'],
      html: '<p>104 published videos on a single page</p>'
    });
    ok(has(findings, 'CLAIM_MISMATCH', 'ERROR'), 'CLAIM_MISMATCH raised');
    const finding = findings.find((f) => f.code === 'CLAIM_MISMATCH');
    eq(finding.detail.claimed, 104, 'claimed number recorded');
    eq(finding.detail.rendered, 2, 'rendered number recorded');
  });

  test('a gallery slot with no entry renders an empty frame — ERROR', () => {
    const findings = checkLocale('en', {
      entries: { '1': entry({}) },
      ids: ['1', '2'],
      html: '<p>2 videos</p>'
    });
    ok(has(findings, 'SLOT_WITHOUT_ENTRY', 'ERROR'), 'empty slot flagged');
    eq(findings.find((f) => f.code === 'SLOT_WITHOUT_ENTRY').detail.ids, ['2'], 'missing id listed');
  });

  test('an entry the gallery never shows is a warning', () => {
    const findings = checkLocale('en', {
      entries: { '1': entry({}), '2': entry({ t: 'Second' }) },
      ids: ['1'],
      html: '<p>1 videos</p>'
    });
    ok(has(findings, 'HIDDEN_ENTRY', 'WARN'), 'hidden entry flagged');
  });

  test('an entry without a poster, file, title or duration is an ERROR', () => {
    const findings = checkLocale('en', {
      entries: { '1': entry({ p: '', t: '  ' }) },
      ids: ['1'],
      html: '<p>1 videos</p>'
    });
    ok(has(findings, 'MISSING_FIELD', 'ERROR'), 'missing fields flagged');
    const gaps = findings.find((f) => f.code === 'MISSING_FIELD').detail.entries;
    eq(gaps['1'].sort(), ['p', 't'], 'exactly the empty fields');
  });

  test('bad durations, duplicate titles and wrong-language titles warn', () => {
    const findings = checkLocale('en', {
      entries: {
        '1': entry({ d: '4 minutes' }),
        '2': entry({ t: 'A title' }),
        '3': entry({ t: 'قبول الارتباط' })
      },
      ids: ['1', '2', '3'],
      html: '<p>3 videos</p>'
    });
    ok(has(findings, 'BAD_DURATION', 'WARN'), 'duration format');
    ok(has(findings, 'DUPLICATE_TITLE', 'WARN'), 'duplicate title');
    ok(has(findings, 'TITLE_LANGUAGE', 'WARN'), 'arabic title in english tree');
  });

  test('a clean locale produces no ERROR', () => {
    const findings = checkLocale('ar', {
      entries: { '1': entry({ t: 'قبول الارتباط', p: 'a.webp' }) },
      ids: ['1'],
      html: '<p>1 فيديو</p>'
    });
    eq(findings.filter((f) => f.severity === 'ERROR').length, 0, 'no errors');
  });

  section('cross-language parity');

  test('videos published in one language only are an ERROR naming the ids', () => {
    const findings = compareLocales(
      { entries: { '1': entry({}), '2': entry({}), '3': entry({}) } },
      { entries: { '1': entry({}) } }
    );
    const gap = findings.find((f) => f.code === 'ONLY_IN_ONE_LOCALE');
    ok(gap, 'gap reported');
    eq(gap.severity, 'ERROR', 'gap severity');
    eq(gap.detail.ids.sort(), ['2', '3'], 'exact missing ids');
  });

  test('equal sets report parity instead of a gap', () => {
    const findings = compareLocales(
      { entries: { '1': entry({}) } },
      { entries: { '1': entry({}) } }
    );
    ok(has(findings, 'PARITY_OK', 'INFO'), 'parity reported');
    ok(!has(findings, 'ONLY_IN_ONE_LOCALE'), 'no gap');
  });

  test('a tree behind the live origin is flagged with the missing ids', () => {
    const tree = { ar: { entries: { '1': entry({}) } }, en: { entries: { '1': entry({}) } } };
    const live = {
      ar: { entries: { '1': entry({}), '2': entry({}) } },
      en: { entries: { '1': entry({}), '2': entry({}), '3': entry({}) } }
    };
    const findings = compareTreeToLive(tree, live);
    const stale = findings.filter((f) => f.code === 'STALE_VS_LIVE');
    eq(stale.length, 2, 'both locales behind');
    const en = stale.find((f) => f.locale === 'en');
    eq(en.detail.ids.sort(), ['2', '3'], 'english ids missing from the tree');
  });

  section('media reachability');

  const okFetch = () => async (url) => ({
    status: 200,
    headers: { get: () => (String(url).includes('.mp4') ? 'video/mp4' : 'image/webp') }
  });

  testAsync('every reachable poster and video passes', async () => {
    const entries = { '1': entry({ f: 'a.mp4', p: 'a.webp' }) };
    const result = await probeMedia('en', entries, {
      origin: 'https://example.test',
      fetchImpl: okFetch(),
      concurrency: 2
    });
    eq(result.checked, 2, 'both urls probed');
    eq(result.failures.length, 0, 'no failures');
    ok(result.findings.some((f) => f.code === 'MEDIA_OK'), 'MEDIA_OK reported');
  });

  testAsync('a 404 poster is an ERROR naming the url', async () => {
    const entries = { '7': entry({ f: 'a.mp4', p: 'missing.webp' }) };
    const fetchImpl = async (url) => ({
      status: url.includes('missing') ? 404 : 200,
      headers: { get: () => (url.includes('.mp4') ? 'video/mp4' : 'image/webp') }
    });
    const result = await probeMedia('en', entries, { origin: 'https://example.test', fetchImpl });
    eq(result.failures.length, 1, 'one failure');
    eq(result.failures[0].id, '7', 'failing id');
    const finding = result.findings.find((f) => f.code === 'MEDIA_UNREACHABLE');
    eq(finding.severity, 'ERROR', 'severity');
  });

  testAsync('a 200 HTML error page is not a video', async () => {
    const entries = { '1': entry({ f: 'gone.mp4', p: 'a.webp' }) };
    const fetchImpl = async (url) => ({
      status: 200,
      headers: { get: () => (url.includes('gone') ? 'text/html' : 'image/webp') }
    });
    const result = await probeMedia('en', entries, { origin: 'https://example.test', fetchImpl });
    eq(result.failures.length, 1, 'content-type mismatch caught');
    eq(result.failures[0].kind, 'video', 'video flagged');
  });

  testAsync('one transient socket error is retried, not reported', async () => {
    const entries = { '1': entry({ f: 'a.mp4', p: 'a.webp' }) };
    let calls = 0;
    const fetchImpl = async (url) => {
      calls += 1;
      if (url.includes('.mp4') && calls === 1) throw new Error('socket hang up');
      return { status: 200, headers: { get: () => (url.includes('.mp4') ? 'video/mp4' : 'image/webp') } };
    };
    const result = await probeMedia('en', entries, { origin: 'https://example.test', fetchImpl });
    eq(result.failures.length, 0, 'retry absorbed the transient error');
  });

  section('the real tree');

  const tree = readTree();

  test('every locale parses with as many gallery slots as entries', () => {
    for (const locale of ['ar', 'en']) {
      const count = Object.keys(tree[locale].entries).length;
      ok(count > 0, `${locale} publishes videos (got ${count})`);
      eq(tree[locale].ids.length, count, `${locale} gallery slots match entry count`);
    }
    /* Arabic is the reference set: the video production pipeline ships 104. */
    ok(Object.keys(tree.ar.entries).length >= 104, 'arabic publishes the known 104');
  });

  test('each locale is internally consistent — no empty slot, no missing field', () => {
    for (const locale of ['ar', 'en']) {
      const findings = checkLocale(locale, tree[locale]);
      eq(findings.filter((f) => f.severity === 'ERROR').length, 0, `${locale} has no ERROR`);
    }
  });

  test('any Arabic/English gap in the tree is reported as an ERROR, not hidden', () => {
    const arCount = Object.keys(tree.ar.entries).length;
    const enCount = Object.keys(tree.en.entries).length;
    const findings = compareLocales(tree.ar, tree.en);

    if (arCount === enCount) {
      ok(has(findings, 'PARITY_OK'), 'equal sets report parity');
      ok(!has(findings, 'ONLY_IN_ONE_LOCALE'), 'no phantom gap when the trees agree');
      return;
    }

    /* Trees disagree: the checker must name the lagging language and every id. */
    const gap = findings.find((f) => f.code === 'ONLY_IN_ONE_LOCALE');
    ok(gap, 'gap reported');
    eq(gap.severity, 'ERROR', 'a language gap is an error, never a silent pass');
    eq(gap.locale, arCount > enCount ? 'en' : 'ar', 'names the language that is behind');
    eq(gap.detail.ids.length, Math.abs(arCount - enCount), 'lists exactly the missing ids');
  });
};
