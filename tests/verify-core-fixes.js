#!/usr/bin/env node
'use strict';
/*
 * Regression tests for the core.js fixes, run against BOTH locale mirrors
 * (en/ and ar/), because en/assets/core.js and ar/assets/core.js are
 * hand-maintained copies that drift apart.
 *
 *   1. search-categories build — was `byId("search-categories").innerHTML +=`
 *      which re-serialises and re-parses existing children on every build.
 *      Now guarded by a `data-built` marker and uses insertAdjacentHTML, so the
 *      static <legend> survives and a second build cannot duplicate the radios.
 *      NOTE: a literal second Academy.start() is not reachable — register()
 *      throws "Duplicate academy module library" before the fieldset code — so
 *      the guard is proven by its observable contract (unique radio values,
 *      one legend, marker set) plus a source assertion that the destructive
 *      pattern is gone.
 *
 *   2. print() details restore — the non-library branch opened every <details>
 *      and relied solely on "afterprint" to put them back. A browser that
 *      never fires afterprint (cancelled dialog, some mobile/embedded engines)
 *      left every panel forced open. It now schedules the same 60s idempotent
 *      fallback the library branch already had.
 *
 *   3. home view aria-labelledby — an invariant guard, not a fix. The home view
 *      is built with head="" but portal.js renders <h1 id="title-home"> inside
 *      .view-body, so aria-labelledby="title-home" is valid and must keep
 *      resolving to a heading INSIDE the view.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';
const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

function serve(rootDir) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let urlPath;
      try { urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { urlPath = '/'; }
      let file = path.join(rootDir, urlPath);
      if (!file.startsWith(rootDir)) { res.writeHead(403); res.end(); return; }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const results = [];
function check(name, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  results.push({ name, pass, actual, expected });
  const shown = typeof actual === 'object' ? JSON.stringify(actual) : String(actual);
  console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${name}` + (pass ? '' : `  (got ${shown}, expected ${JSON.stringify(expected)})`));
  return pass;
}
function info(name, value) {
  console.log(`  INFO  ${name}: ${JSON.stringify(value)}`);
}

// Routes that render <details>, ordered by how many they contain.
const ROUTES = ['reporting', 'engagement', 'itemexam', 'revenue', 'standards', 'calculators', 'estimates', 'review', 'learning'];

async function pickDetailsRoute(page) {
  let best = null;
  for (const route of ROUTES) {
    await page.evaluate(r => { location.hash = '#' + r; }, route);
    try {
      await page.waitForSelector(`#view-${route} details`, { timeout: 5000 });
    } catch {
      continue;
    }
    // Some modules (judgement.js) deliberately re-close their <details> when a
    // prerequisite textarea is empty. Only trust panels that stay open.
    await page.evaluate(r => {
      document.getElementById('view-' + r).querySelectorAll('details').forEach(d => { d.open = true; });
    }, route);
    await page.waitForTimeout(120);
    const stayed = await page.evaluate(r =>
      [...document.getElementById('view-' + r).querySelectorAll('details')].map(d => d.open), route);
    const unguarded = stayed.map((open, i) => (open ? i : -1)).filter(i => i >= 0);
    if (unguarded.length && (!best || unguarded.length > best.unguarded.length)) {
      best = { route, unguarded };
      if (unguarded.length >= 2) break;
    }
  }
  return best;
}

async function runLocale(browser, locale) {
  console.log(`\n===== ${locale.code.toUpperCase()} =====`);
  const { server, port } = await serve(locale.dir);
  const base = `http://127.0.0.1:${port}`;
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e && e.message || e)));

  try {
    await page.goto(base + '/index.html#home', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#title-home', { timeout: 20000 });

    // ---------- 3. home view aria-labelledby invariant ----------
    const a11y = await page.evaluate(() => {
      const view = document.getElementById('view-home');
      const labelledby = view.getAttribute('aria-labelledby');
      const ref = labelledby ? document.getElementById(labelledby) : null;
      return {
        duplicates: document.querySelectorAll('#view-home').length,
        labelledby,
        resolves: !!ref,
        inside: !!(ref && view.contains(ref)),
        tag: ref ? ref.tagName : null,
        text: ref ? ref.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : null
      };
    });
    check('aria: home view is labelled', a11y.labelledby, 'title-home');
    check('aria: IDREF resolves to an element', a11y.resolves, true);
    check('aria: resolved heading lives inside the home view', a11y.inside, true);
    check('aria: resolved element is the H1', a11y.tag, 'H1');
    info('aria: heading used for the accessible name', a11y.text);
    if (a11y.duplicates > 1) info('aria: WARNING duplicate #view-home elements', a11y.duplicates);

    // ---------- 1. search-categories build contract ----------
    const cats = await page.evaluate(() => {
      const field = document.getElementById('search-categories');
      const radios = [...field.querySelectorAll('input[name="academy-category"]')];
      return {
        radios: radios.length,
        labels: field.querySelectorAll('label').length,
        uniqueValues: new Set(radios.map(r => r.value)).size,
        checked: radios.filter(r => r.checked).length,
        legends: field.querySelectorAll('legend').length,
        marker: field.dataset.built || null
      };
    });
    check('categories: radios rendered', cats.radios >= 2, true);
    check('categories: one label per radio', cats.labels, cats.radios);
    check('categories: no duplicated radio values', cats.uniqueValues, cats.radios);
    check('categories: exactly one preselected', cats.checked, 1);
    check('categories: static <legend> preserved', cats.legends, 1);
    check('categories: build marker set', cats.marker, '1');

    // ---------- 1b. the destructive pattern is gone from the source ----------
    const src = fs.readFileSync(locale.core, 'utf8');
    check('categories: destructive innerHTML += removed from source',
      /search-categories"\)\.innerHTML\s*\+=/.test(src), false);
    check('categories: guarded build present in source',
      /categorySlot\.dataset\.built/.test(src), true);

    // ---------- 2. print() details restore ----------
    const target = await pickDetailsRoute(page);
    check('print: found a route with unguarded <details>', !!target, true);
    if (!target) return;

    const { route, unguarded } = target;
    info('print: route under test', route);
    info('print: unguarded <details> indices', unguarded);

    // Snapshot a mixed open/closed state across the unguarded panels.
    await page.evaluate(({ r, idx }) => {
      const ds = [...document.getElementById('view-' + r).querySelectorAll('details')];
      ds.forEach((d, i) => { d.open = idx.includes(i) ? (idx.indexOf(i) % 2 === 0) : false; });
    }, { r: route, idx: unguarded });
    await page.waitForTimeout(120);
    const readState = () => page.evaluate(r =>
      [...document.getElementById('view-' + r).querySelectorAll('details')].map(d => d.open), route);
    const before = await readState();
    info('print: state before printing', before);

    // Instrument window.print and capture scheduled timers so the fallback can
    // be fired deterministically instead of waiting a real 60 seconds.
    await page.evaluate(() => {
      window.__printed = 0;
      window.__timers = [];
      const realSetTimeout = window.setTimeout;
      window.setTimeout = function (fn, ms) {
        window.__timers.push({ ms, fn });
        return realSetTimeout.call(window, fn, ms);
      };
      Object.defineProperty(window, 'print', {
        configurable: true,
        writable: true,
        value: () => { window.__printed++; }
      });
    });

    await page.evaluate(() => document.getElementById('print-view').click());
    await page.waitForTimeout(150);

    const printed = await page.evaluate(() => window.__printed);
    const fallbackTimers = await page.evaluate(() => window.__timers.filter(t => t.ms === 60000).length);
    const during = await readState();

    check('print: window.print() invoked once', printed, 1);
    check('print: a 60s restore fallback was scheduled', fallbackTimers >= 1, true);
    check('print: unguarded <details> are open while printing',
      unguarded.every(i => during[i] === true), true);

    // Fire the fallback as a browser that never fires afterprint would.
    await page.evaluate(() => {
      window.__timers.filter(t => t.ms === 60000).forEach(t => t.fn());
    });
    await page.waitForTimeout(50);
    const afterFallback = await readState();
    info('print: state after fallback', afterFallback);
    check('print: fallback restored each <details> to its prior state',
      afterFallback, before);

    // A real afterprint arriving afterwards must not disturb the restored state.
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.waitForTimeout(50);
    const afterEvent = await readState();
    check('print: restore is idempotent when afterprint also fires',
      afterEvent, before);

    check('no uncaught page errors', errors, []);
  } finally {
    await context.close();
    await new Promise(r => server.close(r));
  }
}

(async () => {
  if (!fs.existsSync(CHROME)) {
    console.error('Chromium not found at ' + CHROME);
    process.exit(1);
  }
  const { chromium } = require(PLAYWRIGHT);
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  try {
    await runLocale(browser, { code: 'en', dir: path.join(ROOT, 'en'), core: path.join(ROOT, 'en/assets/core.js') });
    await runLocale(browser, { code: 'ar', dir: path.join(ROOT, 'ar'), core: path.join(ROOT, 'ar/assets/core.js') });
  } finally {
    await browser.close();
  }

  const failed = results.filter(r => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log('FAILED:');
    failed.forEach(f => console.log('  - ' + f.name));
    process.exit(1);
  }
  console.log('All core.js regression checks passed.');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
