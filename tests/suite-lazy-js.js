'use strict';
/*
 * Lazy module loading suite — the heavy routes must ship only the JavaScript they
 * render with, and must still behave exactly as before once the rest arrives.
 *
 * The three heaviest routes (/map/, /itemexam/, /standards/) used to load every
 * module on the site as a parser-blocking script. They now load four files and
 * fetch the remaining modules after the first render. This suite proves both
 * halves of that claim:
 *
 *   weight  — the eager script list in the HTML, resolved against the real files
 *             on disk, stays inside a byte and request budget;
 *   behaviour — the route renders, its own controls still filter and navigate,
 *             the deferred modules still reach the navigation list, the search
 *             index still spans them, and a deep link to a deferred route still
 *             opens that route.
 *
 * Weight is read from the HTML rather than from a timing window: the prefetch is
 * fast enough to land inside any "initial load" measurement, which would hide the
 * very saving being claimed.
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

/* Budgets. The four eager files are reference-index.js (the search index data),
   core.js, practice.js and the route's own module, so a route may not exceed five
   scripts; the byte ceiling leaves room for a module growing without letting the
   page drift back towards the old full bundle. */
const MAX_EAGER_SCRIPTS = 5;
const MAX_EAGER_BYTES = 620 * 1024;
const ROUTES = ['map', 'itemexam', 'standards'];

function startServer(docRoot) {
  const root = path.resolve(docRoot);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const base = path.join(root, url);
    const resolved = [base, base + '.html', path.join(base, 'index.html')]
      .map(candidate => path.resolve(candidate))
      .find(candidate => candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!resolved) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(resolved)] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function chromium() {
  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!executablePath) throw new Error('Chromium not found for the lazy-loading suite');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

/* The scripts a route document loads before it can paint, with their real sizes. */
function eagerScripts(locale, route) {
  const file = path.join(ROOT, locale, route, 'index.html');
  const source = fs.readFileSync(file, 'utf8');
  const files = [...source.matchAll(/<script src="\/assets\/([a-z-]+)\.js\?v=[^"]+"><\/script>/g)].map(match => match[1]);
  const bytes = files.reduce((total, name) => total + fs.statSync(path.join(ROOT, locale, 'assets', name + '.js')).size, 0);
  return { files, bytes };
}

async function ready(page, route) {
  await page.waitForFunction(r => {
    const view = document.getElementById('view-' + r);
    return Boolean(view && !view.hidden && view.textContent.trim().length > 200);
  }, route, { timeout: 25000 });
}

/* The deferred modules arrive after the first render; wait for the navigation to
   reach its final size rather than guessing a delay. */
async function settled(page) {
  await page.waitForFunction(() => document.querySelectorAll('.nav-link').length >= 20, null, { timeout: 20000 });
  // core.js declares `const Academy = (() => {...})()`, a top-level lexical
  // binding that is not a window property, so it is reached by name.
  await page.waitForFunction(() => typeof Academy !== 'undefined' && Academy.links &&
    Academy.links.records().length > 200, null, { timeout: 20000 });
}

async function runRoute(browser, locale, route, label, results) {
  const { server, port } = await startServer(path.join(ROOT, locale));
  const base = 'http://127.0.0.1:' + port;
  const page = await browser.newPage();
  const pageErrors = [];
  const scriptRequests = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', response => {
    const url = response.url();
    if (/\/assets\/[a-z-]+\.js/.test(url)) scriptRequests.push(url.split('/assets/')[1].split('?')[0]);
  });

  try {
    await page.goto(base + '/' + route + '/', { waitUntil: 'load' });
    await ready(page, route);

    await testAsync(label + '/' + route + ': the route renders its own content', async () => {
      const info = await page.evaluate(r => {
        const view = document.getElementById('view-' + r);
        return { text: view.textContent.trim().length, controls: view.querySelectorAll('input,select,button,a[href]').length };
      }, route);
      ok(info.text > 800, 'rendered text is substantial (' + info.text + ' characters)');
      ok(info.controls > 0, 'the route exposes working controls (' + info.controls + ')');
    });

    // The route's own controls must still work: they live in the eager module.
    if (route === 'standards' || route === 'itemexam') {
      await testAsync(label + '/' + route + ': searching and filtering still narrow the list', async () => {
        const rows = () => page.evaluate(r => {
          const view = document.getElementById('view-' + r);
          return view.querySelectorAll(r === 'standards' ? '.doc-row' : '.ix-card').length;
        }, route);
        const before = await rows();
        ok(before > 5, 'the route lists items before filtering (' + before + ')');
        const term = route === 'standards' ? '570' : 'inventory';
        await page.fill('#view-' + route + ' [data-q]', term);
        await page.waitForFunction(({ r, t }) => {
          const view = document.getElementById('view-' + r);
          const count = view.querySelectorAll(r === 'standards' ? '.doc-row' : '.ix-card').length;
          return count > 0 && count < 100 && view.textContent.toLowerCase().includes(t);
        }, { r: route, t: term }, { timeout: 10000 });
        const narrowed = await rows();
        ok(narrowed > 0 && narrowed < before, 'the query "' + term + '" narrows ' + before + ' items to ' + narrowed);
        await page.fill('#view-' + route + ' [data-q]', '');
        await page.waitForFunction(r => document.getElementById('view-' + r).querySelectorAll('.doc-row,.ix-card').length > 5, route, { timeout: 10000 });
        // The second filter surface differs by route: standards filters by status,
        // the item exam by topic family. Both are chips drawn by the eager module.
        const chipSelector = route === 'standards' ? '[data-status="all"]' : '[data-fam]:not([data-fam="all"])';
        ok(Boolean(await page.$('#view-' + route + ' ' + chipSelector)), 'the route renders a second filter chip');
        await page.click('#view-' + route + ' ' + chipSelector);
        await page.waitForFunction(({ r, sel }) => {
          const element = document.querySelector('#view-' + r + ' ' + sel);
          return element && element.getAttribute('aria-pressed') === 'true';
        }, { r: route, sel: chipSelector }, { timeout: 10000 });
        const filtered = await rows();
        if (route === 'standards') ok(filtered >= before, 'the status filter re-includes hidden items (' + filtered + ' ≥ ' + before + ')');
        else ok(filtered > 0 && filtered < before, 'the topic chip narrows ' + before + ' items to ' + filtered);
      });
    }

    if (route === 'map') {
      await testAsync(label + '/map: a map link still opens the lesson it points at', async () => {
        const target = await page.evaluate(() => {
          const view = document.getElementById('view-map');
          const link = [...view.querySelectorAll('a[href^="#"]')]
            .map(anchor => anchor.getAttribute('href').slice(1))
            .find(href => href && !href.startsWith('map'));
          return link || null;
        });
        ok(Boolean(target), 'the map exposes a link to another section');
        await page.click('#view-map a[href="#' + target + '"]');
        const route = target.split('/')[0];
        await ready(page, route);
        await testAsync(label + '/map: the linked section renders', async () => {
          ok(true, '#' + target + ' opened #view-' + route);
        });
      });
    }

    // Deferred modules must still reach the navigation and the search index.
    await settled(page);
    await testAsync(label + '/' + route + ': the deferred modules still fill the navigation', async () => {
      const state = await page.evaluate(() => ({
        links: document.querySelectorAll('.nav-link').length,
        calculators: Boolean(document.querySelector('.nav-link[data-page="calculators"]')),
        registered: typeof Academy !== 'undefined' && Academy.modules ? Academy.modules().length : 0
      }));
      ok(state.links >= 20, 'the navigation lists every section (' + state.links + ' links)');
      ok(state.calculators, 'a deferred section appears in the navigation');
      ok(state.registered >= 20, 'the deferred modules registered (' + state.registered + ' modules)');
    });

    await testAsync(label + '/' + route + ': the search index still spans the deferred sections', async () => {
      const pages = await page.evaluate(() =>
        [...new Set((Academy.links.records() || []).map(record => record.page))]);
      ok(pages.length >= 10, 'the index covers many sections (' + pages.length + ')');
      const deferred = pages.filter(name => ['calculators', 'sampling', 'companies', 'revenuedesk', 'quality'].includes(name));
      ok(deferred.length > 0, 'the index contains records from deferred modules: ' + deferred.join(', '));
    });

    // A deep link to a module that was not loaded at boot must open that route.
    await testAsync(label + '/' + route + ': a deep link to a deferred section opens it', async () => {
      await page.evaluate(() => { location.hash = '#calculators'; });
      await page.waitForFunction(() => {
        const view = document.getElementById('view-calculators');
        return Boolean(view && !view.hidden && view.textContent.trim().length > 200);
      }, null, { timeout: 20000 });
      ok(true, '#calculators rendered without a reload');
    });

    await testAsync(label + '/' + route + ': no page errors', async () => {
      eq(pageErrors.length, 0, 'page errors: ' + pageErrors.slice(0, 3).join(' | '));
    });

    results.push({ locale, route, requests: new Set(scriptRequests).size });
  } finally {
    await page.close();
    server.close();
  }
}

async function runLocale(browser, locale, results) {
  for (const route of ROUTES) {
    await runRoute(browser, locale, route, locale, results);
  }
}

module.exports = async function run() {
  section('lazy modules: the heavy routes ship only what they render with');

  const results = [];
  const weights = [];
  for (const locale of ['en', 'ar']) {
    for (const route of ROUTES) {
      const { files, bytes } = eagerScripts(locale, route);
      weights.push({ locale, route, files: files.length, bytes });
    }
  }

  await testAsync('every heavy route ships at most ' + MAX_EAGER_SCRIPTS + ' parser-blocking scripts', async () => {
    for (const weight of weights) {
      ok(weight.files <= MAX_EAGER_SCRIPTS,
        weight.locale + '/' + weight.route + ' loads ' + weight.files + ' scripts (' + Math.round(weight.bytes / 1024) + ' KB)');
    }
  });

  await testAsync('every heavy route stays under ' + Math.round(MAX_EAGER_BYTES / 1024) + ' KB of eager JavaScript', async () => {
    for (const weight of weights) {
      ok(weight.bytes <= MAX_EAGER_BYTES,
        weight.locale + '/' + weight.route + ' eager JS is ' + Math.round(weight.bytes / 1024) + ' KB');
    }
  });

  await testAsync('no route still pulls the whole module set as parser-blocking scripts', async () => {
    for (const weight of weights) {
      const { files } = eagerScripts(weight.locale, weight.route);
      const missing = ['calculators', 'sampling', 'companies', 'revenuedesk', 'quality', 'reporting', 'engagement']
        .filter(name => files.includes(name));
      eq(missing.length, 0, weight.locale + '/' + weight.route + ' still loads ' + missing.join(', '));
    }
  });

  console.log('\n  route            locale   eager files   eager JS');
  console.log('  ' + '-'.repeat(52));
  for (const weight of weights) {
    console.log('  /' + weight.route.padEnd(15) + weight.locale.padEnd(9) +
      String(weight.files).padEnd(14) + Math.round(weight.bytes / 1024) + ' KB');
  }
  console.log('');

  const browser = await chromium();
  try {
    await runLocale(browser, 'en', results);
    await runLocale(browser, 'ar', results);
  } finally {
    await browser.close();
  }

  await testAsync('the deferred modules are really fetched, not silently dropped', async () => {
    for (const result of results) {
      ok(result.requests >= 15,
        result.locale + '/' + result.route + ' fetched ' + result.requests + ' module files in total');
    }
  });
};

if (require.main === module) {
  const { summary } = require('./lib/harness');
  module.exports()
    .then(() => process.exit(summary()))
    .catch(error => { console.error(error); process.exit(1); });
}
