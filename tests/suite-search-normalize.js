'use strict';
/*
 * Search normalization suite — live palette, both mirrors.
 *
 * Complements suite-search.js by pinning the normalization contract itself:
 * Arabic diacritics, hamza forms, teh marbuta, Arabic-Indic digits and
 * standard-code separators must canonicalise to the same query and therefore
 * produce the same result count through the real palette in Chromium.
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
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4'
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

function normalizeSource(tree) {
  const source = fs.readFileSync(path.join(ROOT, tree, 'assets', 'core.js'), 'utf8');
  const start = source.indexOf('const normalize = value =>');
  const end = source.indexOf('const categories = {', start);
  return start === -1 || end === -1 ? null : source.slice(start, end).trim();
}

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
    const arDirect = status.match(/^(?:عدد\s+)?(\d+)\s+نتيجة/);
    if (of) count = Number(of[1]);
    else if (direct) count = Number(direct[1]);
    else if (arDirect) count = Number(arDirect[1]);
    else if (/no results/i.test(status) || /لا توجد نتائج/.test(status)) count = 0;
    return {
      count,
      shown,
      status,
      firstPill: (rows[0]?.querySelector('.pill')?.textContent || '').trim(),
      titles: rows.slice(0, 3).map(row => (row.querySelector('strong')?.textContent || '').trim())
    };
  }, text);
}

async function openPalette(page) {
  await page.click('#open-search');
  await page.waitForSelector('#academy-query', { state: 'visible', timeout: 20000 });
  await page.waitForFunction(() => {
    const input = document.getElementById('academy-query');
    if (!input) return false;
    input.value = 'isa 315';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const status = (document.getElementById('academy-search-status')?.textContent || '').trim();
    return status.length > 0 && !/loading/i.test(status);
  }, null, { timeout: 30000 });
}

async function run() {
  section('search normalization: source contract (both mirrors)');
  const enSource = normalizeSource('en');
  const arSource = normalizeSource('ar');
  check('both mirrors expose the normalize function', Boolean(enSource) && Boolean(arSource));
  check('normalize implementations are byte-identical across mirrors', enSource === arSource,
    enSource === arSource ? '' : 'normalize blocks drifted between en and ar');
  if (enSource) {
    check('normalize strips Arabic diacritics', /\\u064b-\\u065f/.test(enSource));
    check('normalize folds hamza forms', /\[أإآٱ\]/.test(enSource));
    check('normalize folds alef maqsura and teh marbuta', /ى/.test(enSource) && /ة/.test(enSource));
    check('normalize converts Arabic-Indic and extended digits to ASCII', /٠-٩/.test(enSource) || /\\u0660/.test(enSource));
    check('normalize canonicalises standard-code separators', /ifrs\|ias\|isa\|isqm\|isre/.test(enSource));
  }

  const browser = await chromium.launch({ args: ['--no-sandbox'] });

  try {
    for (const locale of ['en', 'ar']) {
      const { server, port } = await startServer(locale);
      const page = await browser.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(String(error).slice(0, 160)));

      try {
        await page.goto('http://127.0.0.1:' + port + '/index.html', { waitUntil: 'load', timeout: 45000 });
        await openPalette(page);
        const standardPill = locale === 'ar' ? /المعايير/ : /standard/i;

        section('search normalization: ' + locale + ' — Arabic diacritics');
        const withDiacritics = await query(page, 'المَعَايِير');
        const plain = await query(page, 'المعايير');
        check(locale + ': diacriticised and plain query return the same count', withDiacritics.count === plain.count,
          'with diacritics=' + withDiacritics.count + ', plain=' + plain.count);
        check(locale + ': diacriticised query returns results', withDiacritics.count > 0,
          'count: ' + withDiacritics.count);

        section('search normalization: ' + locale + ' — hamza and teh-marbuta folding');
        const canonical = await query(page, 'الأهمية النسبية');
        const folded = await query(page, 'الاهميه النسبيه');
        check(locale + ': folded spelling returns the same count as canonical', folded.count === canonical.count,
          'folded=' + folded.count + ', canonical=' + canonical.count);
        check(locale + ': folded spelling returns results', folded.count > 0,
          'count: ' + folded.count);

        section('search normalization: ' + locale + ' — Arabic-Indic digits');
        const indic = await query(page, '٥٤٠');
        const ascii = await query(page, '540');
        check(locale + ': ٥٤٠ and 540 return the same count', indic.count === ascii.count,
          'indic=' + indic.count + ', ascii=' + ascii.count);
        check(locale + ': ٥٤٠ returns results', indic.count > 0, 'count: ' + indic.count);
        check(locale + ': ISA ٥٤٠ ranks a standard first', indic.count > 0 && standardPill.test(indic.firstPill),
          'pill: ' + indic.firstPill);

        const arabicWordIndic = await query(page, 'معيار التدقيق ٥٤٠');
        const arabicWordAscii = await query(page, 'معيار التدقيق 540');
        check(locale + ': Arabic code wording with ٥٤٠ matches the ASCII-digit form',
          arabicWordIndic.count === arabicWordAscii.count && arabicWordIndic.count > 0,
          'indic=' + arabicWordIndic.count + ', ascii=' + arabicWordAscii.count);

        section('search normalization: ' + locale + ' — standard-code separators');
        const pairs = [
          ['ISA-540', 'ISA 540', 'hyphen'],
          ['IFRS 15', 'IFRS-15', 'IFRS hyphen'],
          ['IFRS 15', 'IFRS – 15', 'IFRS en dash'],
          ['IAS 2', 'IAS-2', 'IAS hyphen'],
          ['ISA 315', 'ISA-315', 'ISA 315 hyphen']
        ];
        for (const [canonicalForm, variant, label] of pairs) {
          const a = await query(page, canonicalForm);
          const b = await query(page, variant);
          check(locale + ': "' + variant + '" (' + label + ') matches "' + canonicalForm + '" count',
            a.count === b.count && b.count > 0,
            'canonical=' + a.count + ', variant=' + b.count);
        }

        section('search normalization: ' + locale + ' — negative control and page errors');
        const nonsense = await query(page, 'zzzqqqxyz');
        check(locale + ': nonsense still returns nothing', nonsense.count === 0, 'count: ' + nonsense.count);
        check(locale + ': palette raised no page errors', pageErrors.length === 0, pageErrors.join(' | '));
      } finally {
        await page.close();
        await new Promise(resolve => server.close(resolve));
      }
    }
  } finally {
    await browser.close();
  }

  section('search normalization: summary');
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

module.exports = run;
