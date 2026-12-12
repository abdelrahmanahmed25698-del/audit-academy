'use strict';
/* Resilience regression suite: corrupted, full and disabled storage; no JavaScript.
 *
 *   node tests/suite-resilience.js          # standalone
 *   node tests/run-all.js                   # via the shared runner
 *
 * Each check drives a real Chromium against the local <locale>/ tree and fails
 * when the learner would lose progress without being told.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.join(__dirname, '..');
const STORE = 'audit-accounting-academy-ultimate-v1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

function serve(locale) {
  const root = path.join(ROOT, locale);
  const server = http.createServer((request, response) => {
    const url = decodeURIComponent((request.url || '/').split('?')[0].split('#')[0]);
    let file = path.join(root, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(root)) { response.writeHead(403).end(); return; }
    fs.readFile(file, (error, body) => {
      if (error) { response.writeHead(404, { 'content-type': 'text/plain' }).end('missing'); return; }
      response.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, pass: !!condition, detail: condition ? '' : detail });
  return !!condition;
}
const banner = page => page.evaluate(() => {
  const element = document.getElementById('durable-warning');
  if (!element) return null;
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  return { text: element.textContent || '', visible: style.display !== 'none' && style.visibility !== 'hidden' && box.height > 0 };
});
const noteStatus = page => page.evaluate(() => (document.getElementById('note-status') || {}).textContent || '');
const storageState = page => page.evaluate(() => (typeof Academy !== 'undefined' && Academy.storage ? Academy.storage() : 'no-api'));

async function saveNote(page, text) {
  const note = page.locator('#personal-note');
  if (!await note.count()) return false;
  await note.fill(text);
  const save = page.locator('#save-note');
  if (!await save.count()) return false;
  await save.click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(400);
  return true;
}

async function run() {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const hosts = {};
  try {
    for (const locale of ['en', 'ar']) hosts[locale] = await serve(locale);

    /* 1-4: corrupted payload is salvaged and announced, not wiped silently. */
    for (const locale of ['en', 'ar']) {
      const context = await browser.newContext();
      const page = await context.newPage();
      const base = hosts[locale].base;
      await page.goto(base + '/progress/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(400);
      await page.evaluate(store => {
        localStorage.clear();
        // A truncated write: the practice map is complete, the rest was cut off.
        localStorage.setItem(store, '{"practice":{"q-isa540":{"seen":4,"correct":3}},"lessonDone":["l3","l7"]');
      }, STORE);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(700);
      const shown = await banner(page);
      const state = await storageState(page);
      const keys = await page.evaluate(store => Object.keys(localStorage).filter(key => key.startsWith(store + '-corrupt') || key === store + '-unreadable'), STORE);
      check(`${locale}: corrupted payload is salvaged, not discarded`, state === 'corrupt-salvaged', `state=${state}`);
      check(`${locale}: learner is told the saved progress was unreadable`, !!shown && shown.visible && /unreadable|غير مقروء|تعذّرت قراءة/.test(shown.text), JSON.stringify(shown));
      check(`${locale}: unreadable payload is kept under a stable key`, keys.includes(STORE + '-unreadable'), keys.join(','));
      await saveNote(page, 'Checking that my progress survived.');
      const afterSave = await banner(page);
      check(`${locale}: warning survives the next save instead of vanishing`, !!afterSave && afterSave.visible, JSON.stringify(afterSave));
      const persisted = await page.evaluate(store => localStorage.getItem(store) || '', STORE);
      check(`${locale}: salvaged progress is written back, not replaced by an empty state`, persisted.includes('q-isa540'), persisted.slice(0, 160));
      await context.close();
    }

    /* 5-6: storage blocked outright is announced before the learner types. */
    {
      const context = await browser.newContext();
      await context.addInitScript(() => {
        const proto = Storage.prototype;
        proto.getItem = function () { return null; };
        proto.setItem = function () { const error = new Error('blocked'); error.name = 'SecurityError'; throw error; };
      });
      const page = await context.newPage();
      await page.goto(hosts.en.base + '/learn/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(600);
      const shown = await banner(page);
      check('en: blocked storage is announced without any user action', !!shown && shown.visible && /not letting this site save/i.test(shown.text), JSON.stringify(shown));
      check('en: blocked storage marks progress as not durable', await page.evaluate(() => (Academy.isDurable ? Academy.isDurable() : null) === false), 'isDurable stayed true');
      await context.close();
    }
    {
      const context = await browser.newContext();
      await context.addInitScript(() => {
        const proto = Storage.prototype;
        proto.getItem = function () { return null; };
        proto.setItem = function () { const error = new Error('blocked'); error.name = 'SecurityError'; throw error; };
      });
      const page = await context.newPage();
      await page.goto(hosts.ar.base + '/learn/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(600);
      const shown = await banner(page);
      check('ar: blocked storage is announced in Arabic', !!shown && shown.visible && /لا يسمح لهذا الموقع بالحفظ/.test(shown.text), JSON.stringify(shown));
      await context.close();
    }

    /* 7-9: a full store is distinguished from a blocked one, and the save is not faked. */
    for (const locale of ['en', 'ar']) {
      const context = await browser.newContext();
      await context.addInitScript(() => {
        const proto = Storage.prototype;
        const original = proto.setItem;
        proto.setItem = function (key, value) {
          if (typeof value === 'string' && value.length > 400) { const error = new Error('quota'); error.name = 'QuotaExceededError'; throw error; }
          return original.call(this, key, value);
        };
      });
      const page = await context.newPage();
      await page.goto(hosts[locale].base + '/progress/', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      const before = await page.evaluate(store => localStorage.getItem(store), STORE);
      const acted = await saveNote(page, 'A note long enough that it cannot fit: ' + 'x'.repeat(1200));
      const shown = await banner(page);
      const status = await noteStatus(page);
      const after = await page.evaluate(store => localStorage.getItem(store), STORE);
      check(`${locale}: full storage is reported as space, not as a blocked browser`,
        !!shown && shown.visible && (locale === 'en' ? /out of space/i.test(shown.text) : /ممتلئة/.test(shown.text)), JSON.stringify(shown));
      check(`${locale}: failed save does not claim the note was saved`,
        !(locale === 'en' ? /^Notes saved locally\.$/ : /^تم حفظ الملاحظات محليًا\.$/).test(status.trim()), `status="${status}"`);
      check(`${locale}: failed save leaves the stored payload untouched`, acted && before === after, `before=${before} after=${after}`);
      await context.close();
    }

    /* 10-11: the reference page no longer fails silently. */
    {
      const context = await browser.newContext();
      await context.addInitScript(() => {
        const proto = Storage.prototype;
        const original = proto.setItem;
        proto.setItem = function (key, value) {
          if (String(key).startsWith('auditref')) { const error = new Error('quota'); error.name = 'QuotaExceededError'; throw error; }
          return original.call(this, key, value);
        };
      });
      const page = await context.newPage();
      await page.goto(hosts.en.base + '/reference.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(600);
      const option = page.locator('.q .opt').first();
      if (await option.count()) await option.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(400);
      const warned = await page.evaluate(() => {
        const element = document.getElementById('ref-save-warning');
        return element ? element.textContent : '';
      });
      check('en: reference page reports a failed save', /not saving your answers/i.test(warned), `warning="${warned}"`);
      await context.close();
    }
    {
      const context = await browser.newContext();
      await context.addInitScript(() => {
        const proto = Storage.prototype;
        const original = proto.setItem;
        proto.setItem = function (key, value) {
          if (String(key).startsWith('auditref')) { const error = new Error('quota'); error.name = 'QuotaExceededError'; throw error; }
          return original.call(this, key, value);
        };
      });
      const page = await context.newPage();
      await page.goto(hosts.ar.base + '/reference.html', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(600);
      const option = page.locator('.q .opt').first();
      if (await option.count()) await option.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(400);
      const warned = await page.evaluate(() => {
        const element = document.getElementById('ref-save-warning');
        return element ? element.textContent : '';
      });
      check('ar: reference page reports a failed save in Arabic', /لا يحفظ إجاباتك/.test(warned), `warning="${warned}"`);
      await context.close();
    }

    /* 12-13: without JavaScript the lessons still read and the limit is stated. */
    for (const locale of ['en', 'ar']) {
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      for (const route of ['/learn/', '/progress/']) {
        await page.goto(hosts[locale].base + route, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(200);
        const sample = await page.evaluate(() => {
          const notice = document.querySelector('noscript .notice, noscript p');
          const text = (document.querySelector('main') || document.body).textContent.replace(/\s+/g, ' ').trim();
          return { chars: text.length, notice: notice ? notice.textContent.trim() : '', visible: notice ? notice.getBoundingClientRect().height > 0 : false };
        });
        check(`${locale}: ${route} stays readable without JavaScript`, sample.chars > 1500, `${sample.chars} chars`);
        check(`${locale}: ${route} explains that saving needs JavaScript`, sample.visible && sample.notice.length > 10, JSON.stringify(sample.notice));
      }
      await context.close();
    }
  } finally {
    await browser.close();
    for (const locale of Object.keys(hosts)) hosts[locale].server.close();
  }

  const failed = results.filter(item => !item.pass);
  for (const item of results) console.log(`  ${item.pass ? 'PASS' : 'FAIL'}  ${item.name}${item.pass ? '' : ' — ' + item.detail}`);
  console.log(`\nresilience: ${results.length - failed.length}/${results.length} passed`);
  return failed.length === 0;
}

/* run-all loads each suite as a function: `await require(path)()`. */
module.exports = async function () { return run(); };
module.exports.run = run;
module.exports.name = 'resilience';

if (require.main === module) {
  run().then(ok => process.exit(ok ? 0 : 1)).catch(error => { console.error(error); process.exit(1); });
}
