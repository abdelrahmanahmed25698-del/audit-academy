#!/usr/bin/env node
'use strict';
/*
 * Regression tests for three core.js defects, run against BOTH locale mirrors
 * (en/ and ar/), because the two core.js files are hand-maintained copies.
 *
 *   1. show() — the home view rendered head="" so no #title-home element ever
 *      existed, yet the section still got aria-labelledby="title-home". That is
 *      an invalid IDREF: the home section had no accessible name.
 *
 *   2. start() — `byId("search-categories").innerHTML += ...` re-serialised and
 *      re-parsed the container and appended. A second boot produced duplicate
 *      radio groups and destroyed any state inside the fieldset.
 *
 *   3. print() — the non-library branch restored <details> state from
 *      `afterprint` alone. The library branch already paired that with a
 *      setTimeout fallback because afterprint is not guaranteed. Without the
 *      fallback, a browser that never fires it leaves every <details> forced
 *      open and the reader's expand/collapse state is lost for good.
 *
 * Each assertion is written to pin the CAUSE, so it fails on the old code:
 *   - home view must have no aria-labelledby, and must resolve if present
 *   - radio count must be identical before/after a second Academy.start()
 *   - a 60000ms fallback timer must actually be registered by print(), and
 *     firing it must restore the pre-print open/closed state
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

const LOCALES = [
  { id: 'en', homeLabel: 'Home', routes: ['judgement', 'reporting', 'engagement', 'standards'] },
  { id: 'ar', homeLabel: 'الرئيسية', routes: ['judgement', 'reporting', 'engagement', 'standards'] }
];

function serve(root) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
      if (rel === '/' || rel === '') rel = '/index.html';
      let file = path.join(root, rel);
      if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const failures = [];
function check(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
  if (!ok) failures.push(label);
}

// Reads the generated category radios plus the static legend of the fieldset.
const readCategories = () => {
  const slot = document.getElementById('search-categories');
  if (!slot) return { missing: true };
  return {
    radios: slot.querySelectorAll('input[name="academy-category"]').length,
    labels: slot.querySelectorAll('label').length,
    checked: slot.querySelectorAll('input[name="academy-category"]:checked').length,
    legends: slot.querySelectorAll('legend').length,
    legendText: (slot.querySelector('legend') || {}).textContent || ''
  };
};

async function runLocale(browser, locale) {
  const root = path.join(__dirname, '..', locale.id);
  const server = await serve(root);
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') console.log(`  [${locale.id}] CONSOLE ERROR:`, m.text()); });

  try {
    console.log(`\n===== ${locale.id.toUpperCase()} =====`);

    // ---------- 1. aria-labelledby on the home view ----------
    await page.goto(`${base}/index.html#home`, { waitUntil: 'load' });
    await page.waitForSelector('#view-home', { timeout: 20000 });

    const home = await page.evaluate(() => {
      const view = document.getElementById('view-home');
      const labelledby = view.getAttribute('aria-labelledby');
      return {
        labelledby,
        label: view.getAttribute('aria-label'),
        headingExists: !!document.getElementById('title-home'),
        idrefResolves: labelledby ? !!document.getElementById(labelledby) : null
      };
    });

    console.log(`  home view: ${JSON.stringify(home)}`);
    check(`${locale.id}: home renders no #title-home heading`, home.headingExists, false);
    check(`${locale.id}: home view has no dangling aria-labelledby`, home.labelledby, null);
    check(`${locale.id}: home view has an aria-label fallback`, home.label, locale.homeLabel);

    // A non-home view must keep its real heading reference.
    await page.evaluate(() => { location.hash = '#progress'; });
    await page.waitForSelector('#view-progress', { timeout: 20000 });
    const progress = await page.evaluate(() => {
      const view = document.getElementById('view-progress');
      const labelledby = view && view.getAttribute('aria-labelledby');
      return { labelledby, idrefResolves: labelledby ? !!document.getElementById(labelledby) : false };
    });
    check(`${locale.id}: progress view keeps aria-labelledby`, progress.labelledby, 'title-progress');
    check(`${locale.id}: progress aria-labelledby resolves to a real element`, progress.idrefResolves, true);

    // ---------- 2. search-categories idempotency ----------
    const before = await page.evaluate(readCategories);
    console.log(`  categories before 2nd boot: ${JSON.stringify(before)}`);

    // Second boot: every page calls Academy.start(), so a repeat is the real
    // scenario in which the old innerHTML += duplicated the radio group.
    const startResult = await page.evaluate(() => {
      try { Academy.start(); return 'ok'; } catch (e) { return String(e); }
    });
    check(`${locale.id}: second Academy.start() did not throw`, startResult, 'ok');

    const after = await page.evaluate(readCategories);
    console.log(`  categories after 2nd boot:  ${JSON.stringify(after)}`);

    check(`${locale.id}: radio count unchanged after second boot`, after.radios, before.radios);
    check(`${locale.id}: label count unchanged after second boot`, after.labels, before.labels);
    check(`${locale.id}: exactly one category stays selected`, after.checked, 1);
    check(`${locale.id}: static <legend> preserved`, after.legends, 1);
    check(`${locale.id}: <legend> text preserved`, after.legendText, before.legendText);
    check(`${locale.id}: no duplicate radios were appended`, after.radios > 0 && after.radios === before.radios, true);

    // ---------- 3. print() details-restore fallback ----------
    let route = null;
    for (const candidate of locale.routes) {
      await page.evaluate(id => { location.hash = '#' + id; }, candidate);
      try {
        await page.waitForSelector(`#view-${candidate} details`, { timeout: 8000 });
        route = candidate;
        break;
      } catch { /* try the next route that renders <details> */ }
    }
    check(`${locale.id}: found a route rendering <details>`, !!route, true);

    if (route) {
      // Record the actual timers the app registers, so the 60000ms fallback can
      // be detected and fired deterministically instead of waiting a minute.
      await page.evaluate(() => {
        window.__appTimers = [];
        const original = window.setTimeout;
        window.setTimeout = function (fn, delay) {
          window.__appTimers.push({ delay, fn });
          return original.apply(window, arguments);
        };
        window.print = () => {}; // simulate a browser that never fires afterprint
      });

      const snapshot = await page.evaluate(r => {
        const view = document.getElementById('view-' + r);
        const details = [...view.querySelectorAll('details')];
        details.forEach((d, i) => { d.open = i % 2 === 0; }); // mixed open/closed
        return details.map(d => d.open);
      }, route);
      console.log(`  [${route}] details before print: ${JSON.stringify(snapshot)}`);

      await page.click('#print-view');

      const during = await page.evaluate(r =>
        [...document.getElementById('view-' + r).querySelectorAll('details')].map(d => d.open), route);
      check(`${locale.id}: all <details> open for printing`, during.every(Boolean), true);
      check(`${locale.id}: details count unchanged during print`, during.length, snapshot.length);

      // The fix registers a fallback timer; the old code registered none.
      const scheduled = await page.evaluate(() =>
        window.__appTimers.filter(t => t.delay === 60000).length);
      check(`${locale.id}: print() registered a 60000ms restore fallback`, scheduled, 1);

      // Fire it, exactly as the browser would if afterprint never arrives.
      const restored = await page.evaluate(r => {
        window.__appTimers.filter(t => t.delay === 60000).forEach(t => t.fn());
        return [...document.getElementById('view-' + r).querySelectorAll('details')].map(d => d.open);
      }, route);
      console.log(`  [${route}] details after fallback: ${JSON.stringify(restored)}`);
      check(`${locale.id}: fallback restored each <details> to its own prior state`, restored, snapshot);

      // afterprint may still arrive afterwards; the restore must stay idempotent.
      const afterBoth = await page.evaluate(r => {
        window.dispatchEvent(new Event('afterprint'));
        return [...document.getElementById('view-' + r).querySelectorAll('details')].map(d => d.open);
      }, route);
      check(`${locale.id}: restore is idempotent when afterprint also fires`, afterBoth, snapshot);
    }

    check(`${locale.id}: no uncaught page errors`, pageErrors.length, 0);
    if (pageErrors.length) console.log(`  page errors: ${JSON.stringify(pageErrors)}`);
  } finally {
    await ctx.close();
    server.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    for (const locale of LOCALES) await runLocale(browser, locale);
  } finally {
    await browser.close();
  }
  console.log(`\n${failures.length === 0 ? 'ALL CHECKS PASSED' : `FAILED (${failures.length}): ${failures.join(', ')}`}`);
  process.exit(failures.length === 0 ? 0 : 1);
})().catch(err => {
  console.error('ERROR', err);
  process.exit(1);
});
