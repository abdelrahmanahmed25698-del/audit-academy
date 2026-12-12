'use strict';
/*
 * Core interaction suite — runs the real site in Chromium.
 *
 * The vm-based suites cover pure logic. This one covers the interaction layer
 * that a static analysis cannot: does every navigation target actually mount a
 * view, does the router survive a full sweep of the site, and are the two
 * locale trees correctly directed (en LTR / ar RTL).
 *
 * Uses the Chromium that AppJet supplies; nothing is installed into the repo.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, test, eq, ok } = require('./lib/harness');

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
  '.woff2': 'font/woff2',
  '.json': 'application/json'
};

function startServer() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(ROOT, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function runLocale(browser, base, locale, dir) {
  const page = await browser.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto(base + '/' + locale + '/index.html', { waitUntil: 'load' });
  await page.waitForSelector('#view-home, [data-view]', { timeout: 15000 });

  section('core interactions: ' + locale + ' tree');

  test(locale + ': document language and direction are correct', async () => {
    const info = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir || getComputedStyle(document.documentElement).direction
    }));
    eq(info.lang, locale);
    eq(info.dir, dir);
  });

  // Collect the real navigation targets from the shipped page rather than
  // hard-coding a list that could drift away from the nav.
  const targets = await page.evaluate(() => {
    const hashes = [...document.querySelectorAll('a[href^="#"]')]
      .map(a => a.getAttribute('href').slice(1))
      .filter(Boolean);
    return [...new Set(hashes)];
  });
  ok(targets.length > 0, 'no navigation targets found');

  test(locale + ': every navigation target mounts a non-empty view', async () => {
    const failures = [];
    for (const id of targets) {
      await page.evaluate(hash => { location.hash = hash; }, id);
      try {
        await page.waitForFunction(
          viewId => {
            const el = document.getElementById('view-' + viewId);
            return el && el.textContent.trim().length > 0;
          },
          id,
          { timeout: 4000 }
        );
      } catch (error) {
        failures.push(id);
      }
    }
    eq(failures, [], 'routes that did not mount: ' + failures.join(', '));
  });

  test(locale + ': the router reports no uncaught page errors across the sweep', async () => {
    eq(pageErrors, [], 'page errors: ' + pageErrors.join(' | '));
  });

  test(locale + ': the calculator view renders a real result', async () => {
    await page.evaluate(() => { location.hash = 'calculators'; });
    await page.waitForSelector('#view-calculators', { timeout: 5000 });
    const text = await page.$eval('#view-calculators', el => el.textContent);
    ok(/Materiality/i.test(text), 'materiality calculator should be present');
  });

  await page.close();
  return { targets: targets.length, pageErrors, consoleErrors };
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

  const { server, port } = await startServer();
  const base = 'http://127.0.0.1:' + port;
  let browser;
  try {
    browser = await playwright.chromium.launch({
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage']
    });
    await runLocale(browser, base, 'en', 'ltr');
    await runLocale(browser, base, 'ar', 'rtl');
    return true;
  } finally {
    if (browser) await browser.close();
    server.close();
  }
};

if (require.main === module) {
  module.exports().then(() => process.exit(require('./lib/harness').summary()));
}
