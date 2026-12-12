'use strict';
/*
 * Link integrity suite — every generated internal link must resolve.
 *
 * The router's link grammar is #route/anchor. A link is dead when the route is
 * not registered, or when following it never surfaces an element with that id.
 *
 * Resolution is checked in two stages, cheapest first:
 *   1. the route's initial render (ids harvested once per route, including any
 *      same-origin frame it embeds);
 *   2. if the id is not there, the real link is followed and the page re-checked.
 *      Modules may materialise a target on navigation through their onAnchor hook
 *      (the standards index reveals rows hidden by its default status filter; the
 *      learn route expands the lesson or question the fragment points at), so
 *      checking only the first render would report working links as dead.
 *
 * It covers both families that can drift apart:
 *   - generated links: every record the search index builds (legacy reference
 *     records, module link lists, authored content, the question bank);
 *   - static links: every href="#route/anchor" and href="/page/#anchor" that is
 *     hand-written in the HTML.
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
  const root = path.resolve(docRoot);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const base = path.join(root, url);
    // Cloudflare Pages serves clean URLs: /reference resolves to reference.html
    // and /learn/ resolves to learn/index.html. The harness must do the same or
    // embedded frames and absolute links 404 here while working in production.
    const resolved = [base, base + '.html', path.join(base, 'index.html')]
      .map(candidate => path.resolve(candidate))
      .find(candidate => candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!resolved) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(resolved)] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function chromium() {
  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!executablePath) throw new Error('Chromium not found for the link integrity suite');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

/* Ids a route renders: its own document plus any embedded same-origin frame,
   because the library route forwards fragments into the frame it shows. Route
   content arrives after the view is shown (module render, content fetch,
   embedded frame), so ids are harvested only once the set stops changing —
   otherwise every anchor looks missing and the suite reports nonsense. */
async function anchorsFor(page, route) {
  await page.evaluate(r => { location.hash = '#' + r; }, route);
  await page.waitForFunction(r => {
    const view = document.getElementById('view-' + r);
    return Boolean(view && !view.hidden);
  }, route, { timeout: 20000 });
  await page.waitForFunction(() => [...document.querySelectorAll('iframe')].every(frame => {
    try { return Boolean(frame.contentDocument) && frame.contentDocument.readyState === 'complete'; }
    catch { return true; }
  }), null, { timeout: 15000 }).catch(() => {});
  return page.evaluate(async () => {
    const snapshot = () => {
      const ids = new Set();
      for (const element of document.querySelectorAll('[id]')) ids.add(element.id);
      for (const frame of document.querySelectorAll('iframe')) {
        try {
          const doc = frame.contentDocument;
          if (!doc) continue;
          for (const element of doc.querySelectorAll('[id]')) ids.add(element.id);
        } catch { /* cross-origin frame: not ours to read */ }
      }
      return ids;
    };
    let lastSize = -1;
    let stable = 0;
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      const ids = snapshot();
      if (ids.size > 0 && ids.size === lastSize) {
        stable += 1;
        if (stable >= 3) return [...ids];
      } else {
        stable = 0;
        lastSize = ids.size;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return [...snapshot()];
  });
}

/* Follow the real link and see whether the target ever appears. This exercises
   the route's own onAnchor hook, which is what a learner's click does. */
async function materialises(page, route, anchor) {
  await page.evaluate(({ r, a }) => { location.hash = '#' + r + '/' + a; }, { r: route, a: anchor });
  const present = a => {
    if (document.getElementById(a)) return true;
    for (const frame of document.querySelectorAll('iframe')) {
      try {
        if (frame.contentDocument && frame.contentDocument.getElementById(a)) return true;
      } catch { /* cross-origin frame: not ours to read */ }
    }
    return false;
  };
  // A route that embeds a document (library shows the reference) needs that frame
  // to load before the anchor exists, so wait for the element instead of guessing.
  try {
    await page.waitForFunction(present, anchor, { timeout: 6000, polling: 100 });
    return true;
  } catch {
    return false;
  }
}

/* Hand-written links in the HTML: #route/anchor and /page/#anchor. */
function staticLinks(locale) {
  const found = [];
  const walk = directory => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!entry.name.endsWith('.html')) continue;
      const source = fs.readFileSync(full, 'utf8');
      const relative = path.relative(ROOT, full);
      const push = (route, anchor) => found.push({ file: relative, route, anchor });
      for (const match of source.matchAll(/href="#([^"]*)"/g)) {
        const value = match[1];
        if (!value.includes('/')) continue;
        const [route, ...rest] = value.split('/');
        push(decodeURIComponent(route), decodeURIComponent(rest.join('/')));
      }
      for (const match of source.matchAll(/href="\/([A-Za-z0-9_-]+)\/?#([^"]*)"/g)) {
        push(match[1], match[2]);
      }
    }
  };
  walk(path.join(ROOT, locale));
  return found;
}

async function runLocale(browser, locale, label) {
  const { server, port } = await startServer(path.join(ROOT, locale));
  const base = 'http://127.0.0.1:' + port;
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  try {
    await page.goto(base + '/index.html', { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const element = document.getElementById('view-home');
      return element && element.textContent.trim().length > 0;
    }, null, { timeout: 20000 });
    await page.waitForFunction(() => document.querySelectorAll('.nav-link').length > 0, null, { timeout: 20000 });

    // Every route the site can navigate to, taken from the rendered navigation.
    const routes = await page.evaluate(() =>
      [...new Set([...document.querySelectorAll('[data-page]')].map(element => element.dataset.page))].filter(Boolean));

    const anchors = new Map();
    for (const route of routes) {
      const ids = await anchorsFor(page, route);
      anchors.set(route, new Set(ids));
    }

    // Guard against a vacuous pass: if the harvest cannot see real content, the
    // link checks below would mean nothing.
    await testAsync(label + ': the anchor harvest sees real rendered content', async () => {
      for (const route of ['learn', 'library', 'standards']) {
        ok(anchors.has(route), 'route ' + route + ' is reachable');
        ok(anchors.get(route).size > 20, 'route ' + route + ' exposes ids (' + anchors.get(route).size + ')');
      }
    });

    const cache = new Map();
    // Modules are lazy-loaded, so a route can be absent from the nav harvest
    // while still being reachable: renderRoute() ensures its module on demand,
    // exactly as a learner's click does. Follow the route and keep it only if
    // its view really renders; a route that never renders stays dead.
    const routeRenders = async route => {
      await page.evaluate(r => { location.hash = '#' + r; }, route);
      try {
        await page.waitForFunction(r => {
          const view = document.getElementById('view-' + r);
          return !!(view && view.textContent.trim().length > 20);
        }, route, { timeout: 8000 });
        return true;
      } catch { return false; }
    };
    const resolves = async (route, anchor) => {
      const key = route + '/' + (anchor || '');
      if (cache.has(key)) return cache.get(key);
      if (!anchors.has(route) && await routeRenders(route)) anchors.set(route, new Set(await anchorsFor(page, route)));
      let reachable = false;
      if (anchors.has(route)) {
        if (!anchor || anchors.get(route).has(anchor)) reachable = true;
        else reachable = await materialises(page, route, anchor);
      }
      cache.set(key, reachable);
      return reachable;
    };

    // 1. Generated links: the records the search index really builds.
    const records = await page.evaluate(() =>
      (window.Academy || Academy).links.records().map(item => ({ page: item.page, anchor: item.anchor, title: item.title })));

    const deadGenerated = [];
    for (const item of records) {
      if (!(await resolves(item.page, item.anchor))) deadGenerated.push(item);
    }

    await testAsync(label + ': every generated search link resolves to a real route and anchor', async () => {
      const sample = deadGenerated.slice(0, 8).map(item => '#'.concat(item.page, '/', item.anchor, '  <- "', String(item.title).slice(0, 48), '"'));
      eq(deadGenerated.length, 0, deadGenerated.length + ' of ' + records.length + ' generated links point at a missing route or anchor:\n      ' + sample.join('\n      '));
      ok(records.length > 200, 'the search index actually produced records (' + records.length + ')');
    });

    // 2. A standards deep link must land on the standards route, not on library.
    const standardLinks = records.filter(item => /^std-/.test(item.anchor || ''));
    await testAsync(label + ': standards anchors are published under the standards route', async () => {
      ok(standardLinks.length > 0, 'the index contains standards anchors to check (' + standardLinks.length + ')');
      const misplaced = standardLinks.filter(item => item.page !== 'standards');
      eq(misplaced.length, 0, 'standards anchors published under the wrong route: ' +
        misplaced.slice(0, 6).map(item => '#'.concat(item.page, '/', item.anchor)).join(', '));
    });

    // 3. Hand-written links in the HTML.
    const staticFound = staticLinks(locale);
    const deadStatic = [];
    for (const link of staticFound) {
      if (!(await resolves(link.route, link.anchor))) deadStatic.push(link);
    }
    await testAsync(label + ': every hand-written internal link resolves', async () => {
      const sample = deadStatic.slice(0, 8).map(link => link.file + ' -> #'.concat(link.route, '/', link.anchor));
      eq(deadStatic.length, 0, deadStatic.length + ' of ' + staticFound.length + ' hand-written links are dead:\n      ' + sample.join('\n      '));
      ok(staticFound.length > 0, 'hand-written deep links were found to check (' + staticFound.length + ')');
    });

    // 4. Nothing on the route sweep broke the page.
    await testAsync(label + ': the route sweep raises no page errors', async () => {
      eq(pageErrors.length, 0, 'page errors: ' + pageErrors.slice(0, 3).join(' | '));
    });
  } finally {
    await page.close();
    server.close();
  }
}

module.exports = async function run() {
  section('link integrity: generated and hand-written internal links must resolve');
  const browser = await chromium();
  try {
    await runLocale(browser, 'en', 'en');
    await runLocale(browser, 'ar', 'ar');
  } finally {
    await browser.close();
  }
};

if (require.main === module) {
  const { summary } = require('./lib/harness');
  module.exports()
    .then(() => process.exit(summary()))
    .catch(error => { console.error(error); process.exit(1); });
}
