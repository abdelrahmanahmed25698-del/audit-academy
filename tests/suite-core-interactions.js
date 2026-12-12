'use strict';
/*
 * Core interaction suite — runs the real site in Chromium.
 *
 * The vm suites cover pure logic. This one covers what static analysis cannot:
 * does every navigation target actually mount a view, does the router survive a
 * full sweep, and is each locale tree correctly directed (en LTR / ar RTL)?
 *
 * Each locale tree is served as its own document root, because index.html
 * references absolute /assets/*.js paths.
 *
 * Uses the Chromium that AppJet supplies; nothing is installed into the repo.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, testAsync, eq, ok } = require('./lib/harness');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.csv': 'text/csv'
};

function startServer(docRoot) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(docRoot, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    const resolved = path.resolve(file);
    if (!resolved.startsWith(path.resolve(docRoot)) ||
        !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(resolved)] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function runLocale(browser, locale, expectedDir) {
  const { server, port } = await startServer(path.join(ROOT, locale));
  const base = 'http://127.0.0.1:' + port;
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  try {
    await page.goto(base + '/index.html', { waitUntil: 'load' });

    // core.js start() replaces the prerendered home view; wait for real content.
    await page.waitForFunction(() => {
      const el = document.getElementById('view-home');
      return el && el.textContent.trim().length > 0;
    }, null, { timeout: 20000 });
    await page.waitForFunction(
      () => document.querySelectorAll('.nav-link').length > 0,
      null,
      { timeout: 20000 }
    );

    section('core interactions: ' + locale + ' tree');

    await testAsync(locale + ': the shell boots and exposes the router', async () => {
      const booted = await page.evaluate(() => ({
        hasAcademy: typeof Academy !== 'undefined',
        hasHome: !!document.getElementById('view-home'),
        navCount: document.querySelectorAll('.nav-link').length
      }));
      eq(booted.hasAcademy, true, 'Academy global');
      eq(booted.hasHome, true, '#view-home');
      ok(booted.navCount > 10, 'expected a full navigation, saw ' + booted.navCount);
    });

    await testAsync(locale + ': document language and direction are correct', async () => {
      const info = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        dir: document.documentElement.dir || getComputedStyle(document.documentElement).direction
      }));
      eq(info.lang, locale);
      eq(info.dir, expectedDir);
    });

    // The shipped nav is the authoritative route list; read it from the page
    // rather than hard-coding ids that could drift.
    const routes = await page.evaluate(() =>
      [...new Set([...document.querySelectorAll('.nav-link')]
        .map(link => link.dataset.page)
        .filter(Boolean))]
    );
    ok(routes.length > 10, 'expected more than 10 routes, found ' + routes.length);

    await testAsync(locale + ': every navigation target mounts a non-empty view', async () => {
      const failures = [];
      for (const id of routes) {
        await page.evaluate(hash => { location.hash = hash; }, id);
        try {
          await page.waitForFunction(
            viewId => {
              const el = document.getElementById('view-' + viewId);
              return el && el.textContent.trim().length > 0;
            },
            id,
            { timeout: 8000 }
          );
        } catch (error) {
          failures.push(id);
        }
      }
      eq(failures, [], 'routes that did not mount: ' + failures.join(', '));
    });

    await testAsync(locale + ': the sections drawer opens and navigates to a module', async () => {
      await page.evaluate(() => { location.hash = 'home'; });
      // The section index lives inside the #rail dialog, which is hidden until
      // the Sections button is pressed, so exercise the real user path.
      await page.click('#menu');
      await page.waitForSelector('#rail.open', { state: 'visible', timeout: 10000 });
      const expanded = await page.getAttribute('#menu', 'aria-expanded');
      eq(expanded, 'true', 'the toggle should report its expanded state');

      await page.click('#rail .nav-link[data-page="calculators"]');
      await page.waitForFunction(
        () => location.hash === '#calculators' &&
          document.getElementById('view-calculators') &&
          document.getElementById('view-calculators').textContent.trim().length > 0,
        null,
        { timeout: 10000 }
      );
      eq(await page.evaluate(() => location.hash), '#calculators');
      // show() must close the drawer after a tap, otherwise the new view is
      // hidden behind the overlay on a phone.
      await page.waitForFunction(
        () => !document.getElementById('rail').classList.contains('open'),
        null,
        { timeout: 5000 }
      );
    });

    await testAsync(locale + ': the calculator view renders real output', async () => {
      const text = await page.$eval('#view-calculators', el => el.textContent);
      ok(/Materiality/i.test(text), 'materiality calculator should be rendered');
      ok(text.length > 500, 'calculator view looks empty (' + text.length + ' chars)');
    });

    await testAsync(locale + ': deep-linking to a module renders that module', async () => {
      await page.goto(base + '/index.html#sampling', { waitUntil: 'load' });
      await page.waitForFunction(() => {
        const el = document.getElementById('view-sampling');
        return el && el.textContent.trim().length > 0;
      }, null, { timeout: 15000 });
      const text = await page.$eval('#view-sampling', el => el.textContent);
      ok(/Sampling|IPE/i.test(text), 'sampling studio should render on deep link');
    });

    await testAsync(locale + ': the sweep raised no uncaught page errors', async () => {
      eq(pageErrors, [], 'page errors: ' + pageErrors.join(' | '));
    });

    return routes.length;
  } finally {
    await page.close();
    server.close();
  }
}

module.exports = async function run() {
  let playwright;
  try {
    playwright = require(PLAYWRIGHT);
  } catch (error) {
    section('core interactions: browser');
    console.log('  SKIP  Playwright is unavailable in this environment: ' + error.message);
    return false;
  }

  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!executablePath) {
    section('core interactions: browser');
    console.log('  SKIP  No Chromium binary found in the known locations.');
    return false;
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage']
    });
    const enRoutes = await runLocale(browser, 'en', 'ltr');
    const arRoutes = await runLocale(browser, 'ar', 'rtl');
    console.log('\n  route sweep: en ' + enRoutes + ' routes, ar ' + arRoutes + ' routes');
    return true;
  } finally {
    if (browser) await browser.close();
  }
};

if (require.main === module) {
  module.exports().then(() => process.exit(require('./lib/harness').summary()));
}
