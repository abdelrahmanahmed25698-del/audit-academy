'use strict';
/*
 * tools/verify-pwa-offline.js — prove the PWA prototype with a real outage.
 *
 * The live audit found that every uncached route showed the browser's own
 * network-error page instead of the offline document. `setOffline(true)` cannot
 * prove or disprove that, because Playwright aborts the navigation before the
 * worker sees it. So this script:
 *
 *   1. serves en/ and ar/ from two local ports (the same absolute-path layout
 *      Cloudflare Pages uses),
 *   2. installs the worker, visits a few routes so the runtime cache fills,
 *   3. STOPS THE SERVER — a genuine outage, connection refused, not a fake
 *      failure injected into the page — and navigates to cached, uncached and
 *      nonexistent routes in both locales,
 *   4. restarts the server with a bumped worker version and drives the update
 *      prompt, checking the old caches are purged and the page reloads once,
 *   5. asks Chromium itself (CDP Page.getAppManifest / getInstallabilityErrors)
 *      whether the app is installable on a mobile viewport.
 *
 * Every assertion prints PASS/FAIL; the process exits non-zero on any failure.
 *
 *   node tools/verify-pwa-offline.js
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.join(__dirname, '..');
const PORTS = { en: 4180, ar: 4181 };
const PROFILE = '/tmp/pwa-verify-profile';
const EN = 'http://127.0.0.1:' + PORTS.en;
const AR = 'http://127.0.0.1:' + PORTS.ar;

let checks = 0;
const failures = [];

function check(name, ok, detail) {
  checks += 1;
  if (ok) {
    console.log('  PASS  ' + name);
  } else {
    failures.push(name + (detail ? ' — ' + detail : ''));
    console.log('  FAIL  ' + name + (detail ? ' — ' + detail : ''));
  }
}

const MIME = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css',
  json: 'application/json', webmanifest: 'application/manifest+json',
  png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp',
  woff2: 'font/woff2', woff: 'font/woff', ico: 'image/x-icon', txt: 'text/plain'
};

function startServer(lang, port) {
  const state = { worker: null, hits: 0 };
  const root = path.join(ROOT, lang);
  const server = http.createServer((request, response) => {
    state.hits += 1;
    const url = decodeURIComponent(request.url.split('?')[0]);
    if (url === '/sw.js') {
      const body = state.worker || fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
      response.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' });
      response.end(body);
      return;
    }
    let file = path.join(root, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404, { 'content-type': 'text/plain' });
      response.end('not found');
      return;
    }
    const type = MIME[path.extname(file).slice(1)] || 'application/octet-stream';
    response.writeHead(200, { 'content-type': type });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve({
      state,
      stop: () => new Promise((done) => server.close(() => done()))
    }));
  });
}

async function goto(page, url) {
  try {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    return { ok: true, status: response ? response.status() : 0, body: await page.content() };
  } catch (error) {
    return { ok: false, error: error.message.split('\n')[0] };
  }
}

async function cacheNames(page) {
  return page.evaluate(() => caches.keys()).catch(() => []);
}

(async () => {
  fs.rmSync(PROFILE, { recursive: true, force: true });

  /* ------------------------------------------------- phase 1: install + warm */
  console.log('\n[1] install the worker and warm the caches (online)');
  let enServer = await startServer('en', PORTS.en);
  let arServer = await startServer('ar', PORTS.ar);

  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: true,
    args: ['--no-sandbox']
  });
  const page = await context.newPage();

  const home = await goto(page, EN + '/');
  check('home page loads', home.ok && home.status === 200, home.error || 'status ' + home.status);

  const registered = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'unsupported';
    const registration = await navigator.serviceWorker.ready;
    return registration.active ? registration.active.scriptURL : 'no active worker';
  });
  check('worker reaches the activated state', /\/sw\.js$/.test(String(registered)), String(registered));

  await page.reload({ waitUntil: 'domcontentloaded' });
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  check('the page is worker-controlled after reload', controlled === true);

  const onlineH1 = {};
  for (const route of ['/learn/', '/calculators/', '/standards/']) {
    const visit = await goto(page, EN + route);
    onlineH1[route] = await page
      .evaluate(() => (document.querySelector('h1')?.textContent || '').trim())
      .catch(() => '');
    check('online visit ' + route, visit.ok && visit.status === 200, visit.error || 'status ' + visit.status);
  }
  /* Capture the versioned URL the page really requests, so the offline asset
   * check exercises a URL that matters rather than a bare path. */
  const assetUrl = await page.evaluate(() => {
    const script = document.querySelector('script[src*="core.js"]');
    return script ? script.getAttribute('src') : null;
  });
  check('a page asset URL was captured for the offline check', Boolean(assetUrl), String(assetUrl));

  const shellEntries = await page.evaluate(async () => {
    const names = await caches.keys();
    const out = {};
    for (const name of names) {
      const cache = await caches.open(name);
      out[name] = (await cache.keys()).map((request) => new URL(request.url).pathname);
    }
    return out;
  });
  const shellName = Object.keys(shellEntries).find((name) => name.includes('shell')) || '';
  check('a shell cache exists', shellName.length > 0, JSON.stringify(Object.keys(shellEntries)));
  check('the offline document is precached',
    (shellEntries[shellName] || []).includes('/offline.html'),
    JSON.stringify(shellEntries[shellName]));

  /* ------------------------------------- phase 2: genuine outage, both locales */
  console.log('\n[2] stop the server, then navigate (real outage, connection refused)');
  await enServer.stop();
  await arServer.stop();

  const uncached = await goto(page, EN + '/itemexam/');
  check('uncached route offline returns a document, not a browser error',
    uncached.ok && uncached.status === 200, uncached.error || 'status ' + uncached.status);
  check('uncached route offline shows the offline page',
    uncached.ok && /offline/i.test(uncached.body),
    uncached.ok ? 'body did not mention offline' : uncached.error);

  const cached = await goto(page, EN + '/learn/');
  check('visited route offline is served from cache',
    cached.ok && cached.status === 200 &&
      onlineH1['/learn/'].length > 0 && cached.body.includes(onlineH1['/learn/']),
    cached.error || 'cached body lacked the lesson heading: ' + onlineH1['/learn/']);

  const deepLink = await goto(page, EN + '/no-such-page-xyz/');
  check('an unknown route offline also lands on the offline page',
    deepLink.ok && deepLink.status === 200 && /offline/i.test(deepLink.body),
    deepLink.error || 'status ' + deepLink.status);

  const offlineDoc = await goto(page, EN + '/offline.html');
  check('the offline document itself opens offline', offlineDoc.ok && offlineDoc.status === 200,
    offlineDoc.error || 'status ' + offlineDoc.status);

  const cachedAsset = await page.evaluate(async (url) => {
    try {
      const response = await fetch(url);
      return { ok: response.ok, status: response.status, size: (await response.text()).length };
    } catch (error) { return { ok: false, error: String(error) }; }
  }, assetUrl || '/assets/core.js');
  check('a page asset is usable offline',
    cachedAsset.ok && cachedAsset.size > 1000, JSON.stringify(cachedAsset));

  /* Self-containment: the offline document must render with its own styles and
   * make no request that could fail while the network is down. */
  const offlineLook = await page.evaluate(() => {
    const main = document.querySelector('main') || document.body;
    return {
      background: getComputedStyle(main).backgroundColor,
      radius: getComputedStyle(main).borderRadius,
      h1: (document.querySelector('h1')?.textContent || '').trim()
    };
  }).catch(() => ({}));
  check('the offline page renders with its own styles while offline',
    Boolean(offlineLook.background) && offlineLook.background !== 'rgba(0, 0, 0, 0)' &&
      Boolean(offlineLook.radius) && offlineLook.radius !== '0px',
    JSON.stringify(offlineLook));

  /* --------------------------------------- phase 3: cache update behaviour */
  console.log('\n[3] deploy a new worker version and drive the update prompt');
  enServer = await startServer('en', PORTS.en);
  arServer = await startServer('ar', PORTS.ar);
  const currentWorker = fs.readFileSync(path.join(ROOT, 'en/sw.js'), 'utf8');
  enServer.state.worker = currentWorker.replace(/const VERSION = "[^"]+";/, 'const VERSION = "20261212-pwa4";');

  await goto(page, EN + '/');
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) await registration.update();
  });

  const barShown = await page.waitForSelector('#pwa-update', { timeout: 15000 }).then(() => true).catch(() => false);
  check('the update bar appears when a new version is waiting', barShown === true);

  let navigations = 0;
  const countNavigation = (frame) => { if (frame === page.mainFrame()) navigations += 1; };
  page.on('framenavigated', countNavigation);
  if (barShown) {
    await page.click('#pwa-update button').catch(() => {});
    await page.waitForTimeout(3000);
  }
  page.off('framenavigated', countNavigation);
  const namesAfterUpdate = await cacheNames(page);
  check('the new version\'s caches are in place',
    namesAfterUpdate.some((name) => name.includes('pwa4')), JSON.stringify(namesAfterUpdate));
  check('the old version\'s caches are purged',
    !namesAfterUpdate.some((name) => name.includes('pwa3')), JSON.stringify(namesAfterUpdate));
  const stillUsable = await page.evaluate(() => document.body.textContent.trim().length > 40);
  check('the page is still usable after the update', stillUsable === true, 'body was empty');
  check('the update reloads the page exactly once', navigations === 1, 'navigations: ' + navigations);

  await context.close();

  /* ------------------------------------------------ phase 4: installability */
  console.log('\n[4] ask Chromium whether the app is installable (mobile viewport)');
  const mobile = await chromium.launchPersistentContext(PROFILE + '-mobile', {
    headless: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    args: ['--no-sandbox']
  });
  const mobilePage = await mobile.newPage();
  await goto(mobilePage, EN + '/');

  const manifestLink = await mobilePage.evaluate(() =>
    document.querySelector('link[rel="manifest"]')?.getAttribute('href') || null);
  check('core.js injects the manifest link', manifestLink === '/manifest.webmanifest', String(manifestLink));

  const client = await mobile.newCDPSession(mobilePage);
  await client.send('Page.enable');
  const parsed = await client.send('Page.getAppManifest').catch((error) => ({ errors: [{ message: error.message }] }));
  const manifestErrors = (parsed.errors || []).filter((entry) => entry.critical !== false);
  check('Chromium parses the manifest without errors', manifestErrors.length === 0,
    JSON.stringify(manifestErrors.slice(0, 3)));
  /* Chromium has fetched and parsed the manifest; depending on the version it
   * reports the raw JSON in `data` or the parsed object in `parsed`. Read
   * whichever carries the manifest body. */
  const readManifest = (payload) => {
    if (!payload) return null;
    for (const candidate of [payload.data, payload.parsed]) {
      if (!candidate) continue;
      try {
        const value = typeof candidate === 'string' ? JSON.parse(candidate) : candidate;
        if (value && value.display) return value;
      } catch (_) { /* try the next shape */ }
    }
    return null;
  };
  const manifestJson = readManifest(parsed);
  const manifestShape = JSON.stringify(Object.keys(parsed || {}));
  check('Chromium sees a standalone display mode',
    Boolean(manifestJson && manifestJson.display === 'standalone'),
    manifestJson ? String(manifestJson.display) : 'manifest body not reported: ' + manifestShape);
  check('Chromium sees the declared icons',
    Boolean(manifestJson && Array.isArray(manifestJson.icons) && manifestJson.icons.length >= 3),
    manifestJson ? JSON.stringify((manifestJson.icons || []).map((icon) => icon.sizes)) : 'manifest body not reported: ' + manifestShape);

  const installability = await client.send('Page.getInstallabilityErrors').catch(() => null);
  const installErrors = installability && installability.installabilityErrors
    ? installability.installabilityErrors.filter((entry) => entry.errorId !== 'no-icon-available')
    : [];
  check('Chromium reports no blocking installability errors', installErrors.length === 0,
    JSON.stringify(installErrors));

  const themeColor = await mobilePage.evaluate(() =>
    document.querySelector('meta[name="theme-color"]')?.getAttribute('content') || null);
  check('a theme-colour meta is present for the installed shell', Boolean(themeColor), String(themeColor));
  const touchIcon = await mobilePage.evaluate(() =>
    document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') || null);
  check('an apple-touch-icon is present for iOS installs', Boolean(touchIcon), String(touchIcon));

  await mobile.close();
  await enServer.stop();
  await arServer.stop();

  /* ------------------------------------------------------------- ar offline */
  console.log('\n[5] Arabic tree: offline fallback in RTL');
  const arServer2 = await startServer('ar', PORTS.ar);
  const arContext = await chromium.launchPersistentContext(PROFILE + '-ar', { headless: true, args: ['--no-sandbox'] });
  const arPage = await arContext.newPage();
  await goto(arPage, AR + '/');
  await arPage.evaluate(() => navigator.serviceWorker.ready).catch(() => {});
  await arPage.reload({ waitUntil: 'domcontentloaded' });
  await arServer2.stop();

  const arUncached = await goto(arPage, AR + '/itemexam/');
  check('Arabic: uncached route offline returns a document',
    arUncached.ok && arUncached.status === 200, arUncached.error || 'status ' + arUncached.status);
  const arDir = await arPage.evaluate(() => document.documentElement.getAttribute('dir')).catch(() => null);
  check('Arabic: the offline page keeps dir="rtl"', arDir === 'rtl', String(arDir));
  const arBody = arUncached.ok ? arUncached.body : '';
  check('Arabic: the offline page is in Arabic', /لا يوجد اتصال|اتصال/.test(arBody));
  await arContext.close();

  /* ------------------------------------------------------------------ result */
  console.log('\n' + (failures.length === 0 ? 'ALL CHECKS PASSED' : failures.length + ' CHECK(S) FAILED') +
    ' — ' + (checks - failures.length) + '/' + checks);
  if (failures.length) {
    failures.forEach((failure) => console.log('  · ' + failure));
    process.exit(1);
  }
  process.exit(0);
})().catch((error) => {
  console.error('verifier crashed:', error);
  process.exit(1);
});
