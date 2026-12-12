'use strict';
/*
 * Search quality suite — the four things the live audit found broken.
 *
 * The live palette (/assets/palette.js on both deployed origins) matches literal
 * tokens and carries no synonym table at all, so:
 *   1. Arabic queries returned nothing on the English site, and vice versa
 *      (only words that happen to appear in Latin script in Arabic content worked).
 *   2. Synonym coverage was asymmetric: 45 English-only groups in the English
 *      mirror, 23 Arabic-only groups in the Arabic mirror.
 *   3. Standard-code forms failed: "٥٤٠" (Arabic-Indic digits), "اي اس ايه 540"
 *      and "معيار التدقيق 540" all returned 0 on both origins.
 *   4. Learner phrasings ("how to test inventory", "bad weather" style wordings)
 *      returned 0 with no suggestion.
 *
 * The prototype replaces the two one-sided arrays with a single bilingual concept
 * table that both mirrors share, normalises Arabic standard words onto the code
 * the records carry, and falls back to meaningful words only when no concept
 * matched as a phrase.
 *
 * These checks drive the real palette through the real DOM. Counts are read from
 * #academy-search-status and pills from #academy-results, so the suite measures
 * what a learner sees, not a reimplementation of the scorer.
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
};

let pass = 0;
let fail = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    pass += 1;
    console.log('  PASS  ' + name);
  } else {
    fail += 1;
    failures.push(name + (detail ? ' — ' + detail : ''));
    console.log('  FAIL  ' + name + (detail ? ' — ' + detail : ''));
  }
}

function section(title) {
  console.log('\n' + title);
}

function startServer(docRoot) {
  const root = path.resolve(ROOT, docRoot);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
    let target = path.join(root, url.endsWith('/') ? url + 'index.html' : url);
    if (!target.startsWith(root)) {
      res.writeHead(403, { 'content-type': 'text/plain' }).end('forbidden');
      return;
    }
    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      const notFound = path.join(root, '404.html');
      res.writeHead(404, { 'content-type': MIME['.html'] });
      res.end(fs.existsSync(notFound) ? fs.readFileSync(notFound) : 'not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(target)] || 'application/octet-stream' });
    res.end(fs.readFileSync(target));
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const read = relPath => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

/* The concept table is the contract between the two mirrors, so the suite reads
 * it straight from source rather than from a copy that could drift. */
function conceptBlock(tree) {
  const source = read(path.join(tree, 'assets', 'core.js'));
  const start = source.indexOf('const concepts = [');
  const end = source.indexOf('].map(group => group.map(normalize));', start);
  if (start === -1 || end === -1) return null;
  return source.slice(start, end + '].map(group => group.map(normalize));'.length);
}

function conceptGroups(tree) {
  const block = conceptBlock(tree);
  if (!block) return [];
  const body = block.slice(block.indexOf('[') + 1, block.lastIndexOf(']'));
  return [...body.matchAll(/\[([\s\S]*?)\]/g)]
    .map(match => [...match[1].matchAll(/"([^"]*)"/g)].map(term => term[1]));
}

const TREE = { en: 'en', ar: 'ar' };
const ARABIC = /[\u0600-\u06ff]/;

/* A query result as the learner sees it: the count from the status line and the
 * pill of the first row. */
async function query(page, text) {
  return page.evaluate(async value => {
    const input = document.getElementById('academy-query');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise(resolve => setTimeout(resolve, 120));
    const status = (document.getElementById('academy-search-status')?.textContent || '').trim();
    const rows = [...document.querySelectorAll('#academy-results a.search-result')];
    const shown = rows.length;
    let count = shown;
    const of = status.match(/of\s+(\d+)/);
    const direct = status.match(/^(\d+)\s+results?/);
    if (of) count = Number(of[1]);
    else if (direct) count = Number(direct[1]);
    else if (/no results/i.test(status)) count = 0;
    return {
      count,
      shown,
      status,
      firstPill: (rows[0]?.querySelector('.pill')?.textContent || '').trim(),
      firstTitle: (rows[0]?.querySelector('strong')?.textContent || '').trim(),
      titles: rows.slice(0, 5).map(row => (row.querySelector('strong')?.textContent || '').trim())
    };
  }, text);
}

async function openPalette(page) {
  await page.click('#open-search');
  await page.waitForSelector('#academy-query', { state: 'visible', timeout: 20000 });
  /* The palette awaits ensureAll() before it can search, so wait until the index
   * has answered once. Readiness is "the status line rendered", not "a probe query
   * returned rows" — the Arabic tree legitimately has no ISA 315 record. */
  await page.waitForFunction(() => {
    const input = document.getElementById('academy-query');
    if (!input) return false;
    input.value = 'isa 315';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const status = (document.getElementById('academy-search-status')?.textContent || '').trim();
    return status.length > 0 && !/loading/i.test(status);
  }, null, { timeout: 30000 });
}

/* Concepts the live audit proved were unreachable. Each pair is one idea in both
 * wordings; a correct engine finds results for either wording on either mirror. */
const CROSS_LANGUAGE = [
  ['inventory', 'المخزون'],
  ['goodwill', 'الشهرة'],
  ['going concern', 'الاستمرارية'],
  ['materiality', 'الأهمية النسبية'],
  ['sampling', 'العينات'],
  ['fraud', 'الغش'],
  ['estimates', 'التقديرات'],
  ['confirmations', 'المصادقة'],
  ['receivables', 'الذمم المدينة'],
  ['revenue', 'الإيرادات'],
  ['leases', 'الإيجار'],
  ['deferred tax', 'الضريبة المؤجلة'],
  ['related parties', 'الأطراف ذات العلاقة'],
  ['provisions', 'المخصصات'],
  ['cash flow', 'التدفقات النقدية'],
  ['key audit matters', 'أمور المراجعة الرئيسية'],
  ['professional scepticism', 'الشك المهني'],
  ['audit evidence', 'أدلة التدقيق'],
  ['internal control', 'الرقابة الداخلية'],
  ['subsequent events', 'الأحداث اللاحقة']
];

async function run() {
  section('search: concept table parity (source contract)');
  const enBlock = conceptBlock(TREE.en);
  const arBlock = conceptBlock(TREE.ar);
  check('both mirrors define a concept table', Boolean(enBlock) && Boolean(arBlock));
  check('the two mirrors carry a byte-identical concept table', enBlock === arBlock,
    enBlock === arBlock ? '' : 'tables differ, so the mirrors can drift again');

  const groups = conceptGroups(TREE.en);
  check('concept table is populated', groups.length >= 40, 'groups: ' + groups.length);
  const oneSided = groups.filter(group => !group.some(term => ARABIC.test(term)) || !group.some(term => !ARABIC.test(term)));
  check('every concept has both an Arabic and an English form', oneSided.length === 0,
    oneSided.length + ' one-sided group(s): ' + JSON.stringify(oneSided.slice(0, 3)));

  const browser = await chromium.launch({ args: ['--no-sandbox'] });

  for (const locale of ['en', 'ar']) {
    const tree = TREE[locale];
    const { server, port } = await startServer(tree);
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(String(error).slice(0, 160)));

    try {
      await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load', timeout: 45000 });
      await openPalette(page);

      section('search: ' + locale + ' — cross-language recall');
      const inbound = locale === 'en'
        ? CROSS_LANGUAGE.map(([english, arabic]) => [arabic, english])
        : CROSS_LANGUAGE.map(([english, arabic]) => [english, arabic]);
      const emptyCross = [];
      for (const [asked, expected] of inbound) {
        const result = await query(page, asked);
        if (result.count === 0) emptyCross.push(asked + ' (expected to reach ' + expected + ')');
      }
      check(locale + ': a query in the other language finds content', emptyCross.length === 0,
        emptyCross.length + ' empty: ' + emptyCross.slice(0, 5).join(', '));

      section('search: ' + locale + ' — standard codes');
      /* The pill label is localised: Arabic renders "Standards" as المعايير, so a
       * locale-blind /standard/i would fail correct Arabic ranking. */
      const standardPill = locale === 'ar' ? /المعايير/ : /standard/i;
      const forms = ['ISA 540', 'isa540', 'ISA-540', 'isa 540'];
      const counts = [];
      for (const form of forms) {
        const result = await query(page, form);
        counts.push({ form, count: result.count, pill: result.firstPill });
      }
      const base = counts[0].count;
      check(locale + ': "ISA 540" returns results', base > 0, 'count: ' + base);
      check(locale + ': every spelling of ISA 540 returns the same count',
        counts.every(entry => entry.count === base),
        counts.map(entry => entry.form + '=' + entry.count).join(' '));
      check(locale + ': ISA 540 ranks a standard first', standardPill.test(counts[0].pill),
        'first pill: ' + counts[0].pill);

      for (const [code, label] of [['IFRS 15', 'IFRS 15'], ['IAS 2', 'IAS 2'], ['ISA 315', 'ISA 315']]) {
        const result = await query(page, code);
        check(locale + ': ' + label + ' ranks a standard first', result.count > 0 && standardPill.test(result.firstPill),
          'count ' + result.count + ', pill "' + result.firstPill + '"');
      }

      section('search: ' + locale + ' — Arabic code wordings');
      const arabicForms = [
        ['معيار التدقيق 540', 'audit standard word + number'],
        ['اي اس ايه 540', 'transliterated ISA'],
        ['معيار المحاسبة الدولية 2', 'accounting standard word + number']
      ];
      for (const [form, label] of arabicForms) {
        const result = await query(page, form);
        check(locale + ': "' + form + '" (' + label + ') returns standards', result.count > 0 && standardPill.test(result.firstPill),
          'count ' + result.count + ', pill "' + result.firstPill + '"');
      }
      const indic = await query(page, '٥٤٠');
      check(locale + ': Arabic-Indic digits "٥٤٠" return results', indic.count > 0, 'count: ' + indic.count);

      section('search: ' + locale + ' — learner phrasings that used to return nothing');
      const phrasings = locale === 'en'
        ? ['how to test inventory', 'bad debt', 'small entity audit']
        : ['كيفية اختبار المخزون', 'ديون معدومة', 'ميزان المراجعة', 'نموذج مخاطر التدقيق', 'شطب'];
      const stillEmpty = [];
      for (const phrasing of phrasings) {
        const result = await query(page, phrasing);
        if (result.count === 0) stillEmpty.push(phrasing);
      }
      check(locale + ': learner phrasings return results', stillEmpty.length === 0,
        stillEmpty.length + ' empty: ' + stillEmpty.join(', '));

      section('search: ' + locale + ' — negative controls (the suite is not vacuous)');
      for (const nonsense of ['zzzqqqxyz', 'qqq 999', 'غيرموجودنهائيا']) {
        const result = await query(page, nonsense);
        check(locale + ': "' + nonsense + '" still returns nothing', result.count === 0,
          'count: ' + result.count + ' (a matcher that returns rows for anything proves nothing)');
      }
      const stopwordOnly = await query(page, locale === 'en' ? 'the' : 'في');
      check(locale + ': a stopword-only query does not dump the whole index', stopwordOnly.count < 45,
        'count: ' + stopwordOnly.count);

      section('search: ' + locale + ' — precision guard');
      const precise = await query(page, 'isa 540');
      check(locale + ': the fallback does not balloon a precise code query', precise.count <= 30,
        'count: ' + precise.count);

      check(locale + ': palette raised no page errors', pageErrors.length === 0, pageErrors.join(' | '));
    } finally {
      await page.close();
      await new Promise(resolve => server.close(resolve));
    }
  }

  await browser.close();

  section('search: summary');
  console.log('  ' + pass + ' passed, ' + fail + ' failed');
  if (fail) {
    console.log('\n  Failures:');
    failures.forEach(name => console.log('   - ' + name));
  }
  return fail === 0;
}

if (require.main === module) {
  run().then(ok => {
    if (!ok) process.exitCode = 1;
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

/* run-all.js calls require(module)() directly, so the default export must be the
 * function itself; `.run` is kept for callers that prefer the named form. */
module.exports = run;
module.exports.run = run;
