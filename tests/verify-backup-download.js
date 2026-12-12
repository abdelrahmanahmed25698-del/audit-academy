#!/usr/bin/env node
'use strict';
/*
 * Regression test for the progress backup download (en/assets/core.js backup()).
 *
 * The bug: backup() clicked a detached <a download> element. Browsers that require
 * the element to be in the document start no download at all, so the user's only
 * durable copy of their progress silently failed to save.
 *
 * The key assertion is therefore that the anchor is CONNECTED at the moment of the
 * click. That fails against the old code (connected: false) and passes against the
 * fix, so this test pins the cause rather than an incidental side effect.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.join(__dirname, '..', 'en');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json'
};

function serve() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
      if (rel === '/' || rel === '') rel = '/index.html';
      let file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      // Pages live at <name>/index.html, so a directory request must resolve to its index.
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end(); return;
      }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const failures = [];
function check(label, actual, expected) {
  const ok = actual === expected;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
  if (!ok) failures.push(label);
}

(async () => {
  const server = await serve();
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    const ctx = await browser.newContext({ acceptDownloads: true });

    // Record, at click time, whether the download anchor was attached to the document.
    await ctx.addInitScript(() => {
      window.__downloadClicks = [];
      const original = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.hasAttribute('download')) {
          window.__downloadClicks.push({
            connected: this.isConnected === true,
            inBody: document.body.contains(this),
            download: this.getAttribute('download')
          });
        }
        return original.apply(this, arguments);
      };
    });

    const page = await ctx.newPage();
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') console.log('  CONSOLE ERROR:', m.text()); });
    page.on('requestfailed', r => console.log('  REQUEST FAILED:', r.url(), r.failure() && r.failure().errorText));
    page.on('response', r => { if (r.status() >= 400) console.log('  HTTP', r.status(), r.url()); });

    await page.goto(`${base}/index.html#progress`, { waitUntil: 'load' });
    try {
      await page.waitForSelector('#export-progress', { timeout: 20000 });
    } catch (err) {
      const bodyText = await page.evaluate(() => document.body ? document.body.innerText.slice(0, 400) : '(no body)');
      const mainHtml = await page.evaluate(() => { const m = document.getElementById('main'); return m ? m.innerHTML.slice(0, 400) : '(no #main)'; });
      console.log('  DIAG url:', page.url());
      console.log('  DIAG pageerrors:', JSON.stringify(pageErrors));
      console.log('  DIAG body text:', JSON.stringify(bodyText));
      console.log('  DIAG #main html:', JSON.stringify(mainHtml));
      throw err;
    }

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      page.click('#export-progress')
    ]);

    const suggested = download.suggestedFilename();
    const filePath = await download.path();
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const clicks = await page.evaluate(() => window.__downloadClicks);
    const strayAnchors = await page.evaluate(() => document.querySelectorAll('a[download]').length);

    console.log(`\n-- observed --`);
    console.log(`download anchor clicks: ${JSON.stringify(clicks)}`);

    check('exactly one download anchor clicked', clicks.length, 1);
    check('anchor was attached to the document at click time', clicks[0] && clicks[0].connected, true);
    check('anchor was inside document.body at click time', clicks[0] && clicks[0].inBody, true);
    check('download filename', suggested, 'audit-academy-progress.json');
    check('download reported no failure', download.failure() === null || download.failure() === undefined, true);
    check('payload type', payload.type, 'audit-academy-ultimate');
    check('payload version', payload.version, 1);
    check('payload progress is an object',
      !!payload.progress && typeof payload.progress === 'object' && !Array.isArray(payload.progress), true);
    check('no stray download anchors left in the DOM', strayAnchors, 0);
    check('no uncaught page errors', pageErrors.length, 0);
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\n${failures.length === 0 ? 'ALL CHECKS PASSED' : `FAILED: ${failures.join(', ')}`}`);
  process.exit(failures.length === 0 ? 0 : 1);
})().catch(err => {
  console.error('ERROR', err);
  process.exit(1);
});
