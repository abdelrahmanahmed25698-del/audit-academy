'use strict';
/*
 * Re-extraction checker suite.
 *
 * Two layers:
 *   - pure rules: sentence splitting, exact-token extraction (Arabic
 *     punctuation, diacritics, hamza/teh-marbuta forms, Arabic-Indic digits,
 *     numbers, dates, standard codes), token drift, sentence diff, baseline
 *     format round-trip, report building and CLI option parsing;
 *   - rendered layer: the real checker driving Chromium against a local
 *     Arabic RTL fixture, proving only visible sentences are extracted
 *     (hidden/aria-hidden/display:none/script/style/noscript excluded, nav and
 *     footer outside <main> excluded, same-origin iframe included) and that
 *     capture -> baseline -> diff round-trips and catches a mutated baseline.
 */

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, section, test, testAsync, eq, ok } = require('./lib/harness');
const R = require('../tools/reextract');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

function chromium() {
  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!executablePath) throw new Error('Chromium not found for the re-extraction suite');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

function startFixtureServer() {
  const root = path.join(ROOT, 'tests', 'fixtures');
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = path.resolve(path.join(root, pathname));
    if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, base: 'http://127.0.0.1:' + server.address().port }));
  });
}

const pick = (tokens, type) => tokens.filter(token => token.type === type).map(token => token.value);

module.exports = async function run() {
  section('re-extraction: sentence splitting preserves Arabic punctuation and exact numeric/code forms');

  test('splits Arabic question and statement sentences without splitting IFRS 15.31', () => {
    eq(R.splitSentences('هل يطبق المراجع المعيار IFRS 15.31 على هذه الحالة؟ نعم، يطبقه.'),
      ['هل يطبق المراجع المعيار IFRS 15.31 على هذه الحالة؟', 'نعم، يطبقه.']);
  });

  test('does not split on abbreviations, standard codes or Arabic comma', () => {
    const input = 'راجع e.g. المعيار ISA 315 (Revised 2019) وفق ١٢٫٥٪ من المعايير. ثم انتهى!';
    eq(R.splitSentences(input),
      ['راجع e.g. المعيار ISA 315 (Revised 2019) وفق ١٢٫٥٪ من المعايير.', 'ثم انتهى!']);
    eq(R.splitSentences('بلغت النسبة ١٥٪ في 31 ديسمبر 2025، بينما سجلت ١٥٪ أخرى في 2026-01-15.'),
      ['بلغت النسبة ١٥٪ في 31 ديسمبر 2025، بينما سجلت ١٥٪ أخرى في 2026-01-15.']);
  });

  test('normalises only invisible bidi marks and whitespace, keeping diacritics and punctuation exact', () => {
    eq(R.normalizeText('  المعايير\u00a0\u200f المَعَايِير\u200e   الدولية،\tنص؟ '),
      'المعايير المَعَايِير الدولية، نص؟');
    ok(R.normalizeText('المَعَايِير') !== R.normalizeText('المعايير'),
      'diacritics must not be stripped');
  });

  section('re-extraction: exact tokens (standard codes, dates, numbers, Arabic punctuation, diacritics)');

  test('emits exact standard codes including revision and sub-clause forms', () => {
    const tokens = R.extractTokens('وفق ISA 315 (Revised 2019) و IFRS 15.31 و IAS 36 و IFRS S1 و ISQM 1');
    eq(pick(tokens, 'standard'),
      ['ISA 315 (Revised 2019)', 'IFRS 15.31', 'IAS 36', 'IFRS S1', 'ISQM 1']);
  });

  test('emits exact dates in Arabic and English forms', () => {
    const tokens = R.extractTokens('31 ديسمبر 2025 و 2026-01-15 و 15/01/2026 و December 31, 2025');
    eq(pick(tokens, 'date'),
      ['31 ديسمبر 2025', '2026-01-15', '15/01/2026', 'December 31, 2025']);
  });

  test('keeps Arabic-Indic digits distinct from Western digits and keeps percent signs', () => {
    const tokens = R.extractTokens('النسبة ١٥٪ مقابل 15% وفي ٣١٥ و315');
    eq(pick(tokens, 'number'), ['١٥٪', '15%', '٣١٥', '315']);
    ok(pick(tokens, 'number').includes('٣١٥') && pick(tokens, 'number').includes('315'),
      'both digit forms must stay separate exact tokens');
  });

  test('emits Arabic punctuation and diacritic words as exact tokens', () => {
    const tokens = R.extractTokens('المَعَايِير والمعايير، هل؟ برهان؛');
    eq(pick(tokens, 'diacritic'), ['المَعَايِير']);
    eq(pick(tokens, 'punct'), ['،', '؟', '؛']);
  });

  test('token drift flags code, date, digit, diacritic and punctuation changes', () => {
    const drift = R.tokenDrift(
      'تنطبق على ISA 315 في 31 ديسمبر 2025 بنسبة ١٥٪ وفق المَعَايِير، هل؟',
      'تنطبق على ISA 316 في 31 ديسمبر 2026 بنسبة 15% وفق المعايير، هل.'
    );
    ok(drift.baselineOnly.includes('standard:ISA 315'), 'baseline code drift');
    ok(drift.liveOnly.includes('standard:ISA 316'), 'live code drift');
    ok(drift.baselineOnly.includes('date:31 ديسمبر 2025'), 'baseline date drift');
    ok(drift.liveOnly.includes('date:31 ديسمبر 2026'), 'live date drift');
    ok(drift.baselineOnly.includes('number:١٥٪'), 'baseline Arabic-Indic digit drift');
    ok(drift.liveOnly.includes('number:15%'), 'live Western digit drift');
    ok(drift.baselineOnly.includes('diacritic:المَعَايِير'), 'baseline diacritic drift');
    ok(drift.baselineOnly.includes('punct:؟'), 'baseline Arabic question mark drift');
  });

  section('re-extraction: sentence diff and report');

  test('identical sentences match even when whitespace differs', () => {
    const result = R.diffSentences(['المعيار الأول\u00a0 ثابت.'], ['  المعيار الأول ثابت. ']);
    eq(result.matched, ['المعيار الأول ثابت.']);
    eq(result.missing, []);
    eq(result.changed, []);
    eq(result.extra, []);
  });

  test('classifies missing, extra and changed sentences (text drift without token drift)', () => {
    const base = ['جملة ستحذف.', 'تقول الصياغة الحالية إن ذلك مطلوب.', 'المعيار ثابت.'];
    const live = ['تقول الصياغة الحالية إن ذلك مستحسن.', 'المعيار ثابت.', 'جملة جديدة.'];
    const result = R.diffSentences(base, live);
    eq(result.missing, ['جملة ستحذف.']);
    eq(result.extra, ['جملة جديدة.']);
    eq(result.changed.length, 1);
    eq(result.changed[0].baseline, 'تقول الصياغة الحالية إن ذلك مطلوب.');
    eq(result.changed[0].live, 'تقول الصياغة الحالية إن ذلك مستحسن.');
    eq(result.changed[0].tokenDrift, { baselineOnly: [], liveOnly: [] });
  });

  test('counts duplicate sentences exactly', () => {
    const result = R.diffSentences(['مكرر.', 'مكرر.'], ['مكرر.']);
    eq(result.matched, ['مكرر.']);
    eq(result.missing, ['مكرر.']);
  });

  test('baseline format round-trips Arabic sentences, comments and blank lines', () => {
    const source = 'المعيار ISA 315 (Revised 2019) ينطبق، بنسبة ١٥٪. هل ينطبق؟';
    const formatted = R.formatBaseline({ '/learn/': ['أولاً، هذا نص.', source] },
      { base: 'https://example.test', generated: '2026-12-19T00:00:00.000Z' });
    ok(formatted.startsWith('# reextract-baseline v1\n'), 'version header');
    const parsed = R.parseBaseline(formatted);
    eq(parsed.errors, []);
    eq(parsed.routes, { '/learn/': ['أولاً، هذا نص.', source] });
  });

  test('malformed baseline reports a sentence before any route header', () => {
    const parsed = R.parseBaseline('جملة بلا مسار.\n@@ /learn/\nجملة.\n');
    eq(parsed.routes, { '/learn/': ['جملة.'] });
    eq(parsed.errors, ['line 1: sentence before any "@@ /route" header']);
  });

  test('report fails on missing/changed and treats extras as info unless --strict-extra', () => {
    const baseline = { '/learn/': ['جملة تبقى.', 'جملة تختلف بنسبة ١٥٪.'] };
    const live = { '/learn/': ['جملة تبقى.', 'جملة تختلف بنسبة 15%.', 'جملة زائدة.'] };
    const report = R.buildReport(baseline, live, { strictExtra: false });
    eq(report.status, 'fail');
    eq(report.totals.missing, 0);
    eq(report.totals.changed, 1);
    eq(report.totals.extra, 1);
    eq(report.totals.errors, 1);
    eq(report.findings.find(f => f.kind === 'extra').severity, 'info');
    ok(report.findings.find(f => f.kind === 'changed').tokenDrift.baselineOnly.includes('number:١٥٪'),
      'changed finding carries exact token drift');
    const strict = R.buildReport(baseline, live, { strictExtra: true });
    eq(strict.totals.errors, 2);
    eq(strict.findings.find(f => f.kind === 'extra').severity, 'error');
    const clean = R.buildReport(baseline, { '/learn/': ['جملة تبقى.', 'جملة تختلف بنسبة ١٥٪.'] });
    eq(clean.status, 'pass');
    eq(clean.totals.errors, 0);
    ok(R.renderMarkdown(clean).includes('reproduce every baseline sentence exactly'), 'markdown render');
  });

  test('route normalisation and CLI parsing reject unknown options', () => {
    eq(R.normRoute('learn'), '/learn/');
    eq(R.normRoute('/learn'), '/learn/');
    eq(R.normRoute('/'), '/');
    eq(R.normRoute('/page.html'), '/page.html');
    const opts = R.parseArgs(['diff', '--base', 'https://x.test', '--baseline', 'b.txt', '--routes', '/,/learn/', '--json', 'r.json', '--strict-extra']);
    eq(opts.command, 'diff');
    eq(opts.routes, ['/', '/learn/']);
    eq(opts.strictExtra, true);
    eq(opts.json, 'r.json');
    let error = null;
    try { R.parseArgs(['diff', '--nope']); } catch (caught) { error = caught; }
    ok(error && /unknown option --nope/.test(error.message), 'unknown option must throw');
  });

  await testAsync('sitemap discovery keeps same-origin unique routes only', async () => {
    const original = global.fetch;
    global.fetch = async () => ({
      ok: true,
      text: async () => '<urlset><url><loc>https://x.test/learn/</loc></url><url><loc>https://other.test/y/</loc></url>' +
        '<url><loc>https://x.test/learn/</loc></url><url><loc>https://x.test/</loc></url></urlset>'
    });
    try {
      eq(await R.routesFromSitemap('https://x.test', '/sitemap.xml'), ['/learn/', '/']);
    } finally {
      global.fetch = original;
    }
  });

  section('re-extraction: rendered fixture (visible sentences only, frame, capture/diff round-trip)');

  const { server, base } = await startFixtureServer();
  const browser = await chromium();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reextract-'));
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const captured = await R.collectRoute(page, base, '/reextract.html', { settleMs: 3000 });
    const sentences = captured.sentences;

    await testAsync('extracts every visible sentence from <main> and the same-origin frame, nothing hidden', async () => {
      eq(sentences, [
        'مراجعة المعايير',
        'تُعد المعايير الدولية للمراجعة معيار ISA 315 (Revised 2019) أساساً مهماً في المراجعة.',
        'هل يطبق المراجع المعيار IFRS 15.31 على هذه الحالة؟',
        'نعم، يطبقه.',
        'بلغت النسبة ١٥٪ في 31 ديسمبر 2025، بينما سجلت ١٥٪ أخرى في 2026-01-15.',
        'هذا نص ظاهر يحمل تشكيلاً المَعَايِير ويجب أن يبقى كما هو!',
        'ظاهر هنا ونهاية.',
        'نص داخل عنصر مضمن.',
        'نص مباشر',
        'فقرة داخل حاوية.',
        'نص من الإطار المضمّن بمعيار ISA 540 (Revised).'
      ]);
    });

    await testAsync('excludes hidden, aria-hidden, styled-hidden, script/style, noscript, nav and footer text', async () => {
      ok(!sentences.some(s => s.includes('خاصية hidden')), 'hidden attribute excluded');
      ok(!sentences.some(s => s.includes('بالتنسيق')), 'display:none excluded');
      ok(!sentences.some(s => s.includes('بالرؤية')), 'visibility:hidden excluded');
      ok(!sentences.some(s => s.includes('قارئ الشاشة')), 'aria-hidden excluded');
      ok(!sentences.some(s => s.includes('وهذا مخفي')), 'hidden child span excluded');
      ok(!sentences.some(s => s.includes('لا يجب أن يظهر')), 'script text excluded');
      ok(!sentences.some(s => s.includes('نص داخل الستايل')), 'style text excluded');
      ok(!sentences.some(s => s.includes('نوسكربت')), 'noscript text excluded');
      ok(!sentences.some(s => s.includes('حقوق النموذج')), 'footer outside main excluded');
      ok(!sentences.some(s => s.includes('التنقل') || s.includes('الرئيسية')), 'nav outside main excluded');
      ok(!sentences.some(s => s.includes('نص مخفي داخل الإطار')), 'hidden frame text excluded');
    });

    await testAsync('rendered fixture yields exact standard, date and Arabic-Indic number tokens', async () => {
      const tokens = sentences.flatMap(sentence => R.extractTokens(sentence));
      ok(pick(tokens, 'standard').includes('ISA 315 (Revised 2019)'), 'ISA 315 revised');
      ok(pick(tokens, 'standard').includes('IFRS 15.31'), 'IFRS 15.31');
      ok(pick(tokens, 'standard').includes('ISA 540 (Revised)'), 'ISA 540 revised');
      ok(pick(tokens, 'date').includes('31 ديسمبر 2025'), 'Arabic month date');
      ok(pick(tokens, 'date').includes('2026-01-15'), 'ISO date');
      ok(pick(tokens, 'number').includes('١٥٪'), 'Arabic-Indic percent');
      ok(pick(tokens, 'diacritic').includes('المَعَايِير'), 'diacritic word');
      ok(pick(tokens, 'punct').includes('،'), 'Arabic comma');
    });

    await testAsync('capture -> baseline -> diff passes on unchanged live pages (via main())', async () => {
      const baselinePath = path.join(tempDir, 'baseline.txt');
      const reportPath = path.join(tempDir, 'report.json');
      const mdPath = path.join(tempDir, 'report.md');
      const captureCode = await R.main(['capture', '--base', base, '--routes', '/reextract.html', '--out', baselinePath, '--settle', '2500', '--quiet']);
      eq(captureCode, 0);
      ok(fs.existsSync(baselinePath), 'baseline file written');
      const parsed = R.parseBaseline(fs.readFileSync(baselinePath, 'utf8'));
      eq(parsed.errors, []);
      eq(parsed.routes['/reextract.html'], sentences);
      const diffCode = await R.main(['diff', '--base', base, '--baseline', baselinePath, '--json', reportPath, '--md', mdPath, '--settle', '2500', '--quiet']);
      eq(diffCode, 0);
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      eq(report.status, 'pass');
      eq(report.totals.baselineSentences, sentences.length);
      eq(report.totals.matched, sentences.length);
      eq(report.totals.missing, 0);
      eq(report.totals.changed, 0);
      eq(report.findings, []);
      ok(fs.readFileSync(mdPath, 'utf8').includes('reproduce every baseline sentence exactly'), 'markdown report written');
    });

    await testAsync('a mutated baseline (diacritics/number/date/sentence) fails the diff with evidence', async () => {
      const baselinePath = path.join(tempDir, 'mutated.txt');
      const reportPath = path.join(tempDir, 'mutated.json');
      const lines = [
        '# reextract-baseline v1',
        '@@ /reextract.html',
        ...sentences
          .filter(s => s !== 'نص مباشر')
          .map(s => s
            .replace('المَعَايِير', 'المعايير')
            .replace('15.31', '15.32')
            .replace('31 ديسمبر 2025', '31 ديسمبر 2026')
            .replace('١٥٪', '15%')),
        'جملة مفقودة من الصفحة الحية.',
        'جملة زائدة في الصفحة الحية.'
      ];
      fs.writeFileSync(baselinePath, lines.join('\n') + '\n');
      const code = await R.main(['diff', '--base', base, '--baseline', baselinePath, '--json', reportPath, '--settle', '2500', '--quiet']);
      eq(code, 1);
      const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
      eq(report.status, 'fail');
      ok(report.totals.missing >= 2, 'missing sentences counted: ' + report.totals.missing);
      const missing = report.findings.filter(f => f.kind === 'missing').map(f => f.baseline);
      ok(missing.includes('جملة مفقودة من الصفحة الحية.'), 'explicit missing sentence reported');
      ok(missing.includes('جملة زائدة في الصفحة الحية.'), 'second baseline-only sentence reported as missing');
      const extra = report.findings.filter(f => f.kind === 'extra').map(f => f.live);
      ok(extra.includes('نص مباشر'),
        'live-only sentence reported as extra: ' + JSON.stringify(extra));
      const changed = report.findings.filter(f => f.kind === 'changed');
      ok(changed.length >= 3, 'changed sentences reported: ' + changed.length);
      const allBaseOnly = changed.flatMap(f => f.tokenDrift.baselineOnly);
      const allLiveOnly = changed.flatMap(f => f.tokenDrift.liveOnly);
      ok(allLiveOnly.includes('diacritic:المَعَايِير'), 'diacritic drift reported (baseline stripped diacritics, live kept them)');
      ok(allBaseOnly.includes('standard:IFRS 15.32') && allLiveOnly.includes('standard:IFRS 15.31'), 'code drift reported');
      ok(allBaseOnly.includes('date:31 ديسمبر 2026') && allLiveOnly.includes('date:31 ديسمبر 2025'), 'date drift reported');
      ok(allBaseOnly.includes('number:15%') && allLiveOnly.includes('number:١٥٪'), 'digit drift reported');
      ok(R.renderMarkdown(report).includes('## Findings'), 'markdown findings section');
    });

    await page.close();
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
};

if (require.main === module) {
  const { summary } = require('./lib/harness');
  module.exports()
    .then(() => process.exit(summary()))
    .catch(error => { console.error(error); process.exit(1); });
}
