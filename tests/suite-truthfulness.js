'use strict';
/*
 * Truthfulness suite — three claims the site was making that were not true.
 *
 *  (a) The 404 page offered four links and no way to search or navigate.
 *      Now it carries a real search form, navigation and a language switch.
 *  (b) The resume strip showed onboarding copy ("choose your role…") even when a
 *      learner had a lesson stored, so the stored progress was invisible.
 *  (c) /videos/ said "104 videos" in the header and "60 of 104" in the body, and
 *      rendered two <h1> elements in both languages.
 *
 * The h1 rule is structural, not cosmetic: core.js show() builds
 * <h1 id="title-<id>"> from the registered title and renders the module inside
 * .view-body, so a gallery module that emits its own <h1> always produces a
 * second heading. The count rule is the same idea for numbers: every figure is
 * derived from the module's own IDS list or from window.__CHAPTERED_VIDEOS, so
 * the header and the body cannot disagree.
 *
 * Static checks read the shipped files; the browser checks drive the real pages
 * in Chromium (AppJet supplies it — nothing is installed into the repo), with
 * each locale tree served as its own document root because pages use absolute
 * /assets/*.js paths.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, test, testAsync, eq, ok } = require('./lib/harness');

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

const STORE_KEY = 'audit-accounting-academy-ultimate-v1';

const TREES = [
  { id: 'ar', root: 'ar', h1: 'الفيديوهات التعليمية', seededLesson: 'درس التحقق من الاستمرار' },
  { id: 'en', root: 'en', h1: 'Teaching videos', seededLesson: 'Persistence check lesson' }
];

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

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

/* Comments in the gallery modules quote the old markup and the old wording, so
 * structural checks run on code only. Block comments are stripped; string
 * literals are left intact because that is where the markup really lives. */
function codeOnly(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '');
}

/* Total is read from the gallery module itself: that is the single source of truth. */
function videoTotal(tree) {
  const source = read(path.join(tree.root, 'assets', 'videosgallery.js'));
  const match = source.match(/IDS = "([0-9,]+)"/);
  ok(match, tree.id + '/assets/videosgallery.js must declare an IDS list');
  return match[1].split(',').length;
}

module.exports = async function run() {
  section('(c) /videos/ headings and counts are derived, not typed');

  for (const tree of TREES) {
    const page = read(path.join(tree.root, 'videos', 'index.html'));
    const gallery = codeOnly(read(path.join(tree.root, 'assets', 'videosgallery.js')));
    const total = videoTotal(tree);

    test(tree.id + ': /videos/ page has exactly one <h1>', () => {
      const headings = page.match(/<h1\b/g) || [];
      eq(headings.length, 1, tree.id + '/videos/index.html must contain exactly one <h1>, found ' + headings.length);
      ok(page.includes('id="title-videos"'), tree.id + ': the single h1 must be the view title core.js manages');
    });

    test(tree.id + ': the gallery module does not emit its own <h1>', () => {
      const headings = gallery.match(/<h1\b/g) || [];
      eq(headings.length, 0, tree.id + '/assets/videosgallery.js must not render a second <h1> (core.js owns it)');
      ok(/Academy\.register\(\{ id: "videos"/.test(gallery), tree.id + ': the module must register the videos route');
    });

    test(tree.id + ': stated video total matches the IDS list (' + total + ')', () => {
      const stated = new RegExp('\\b' + total + '\\b');
      ok(stated.test(page), tree.id + '/videos/index.html must state ' + total + ' videos, the length of its own IDS list');
      ok(!/60 من 104/.test(gallery), tree.id + ': the old "60 من 104" body claim must be gone');
      ok(!/of 104/.test(gallery), tree.id + ': no hardcoded 104 in the gallery module');
      ok(/IDS\.length|total/.test(gallery), tree.id + ': the module must compute its counts from IDS');
    });

    test(tree.id + ': gallery cards and player slots cover every video', () => {
      ok(/data-academy-video/.test(gallery), tree.id + ': cards must expose [data-academy-video] slots for videos.js');
      ok(/\.map\(/.test(gallery), tree.id + ': cards must be generated from the IDS list, not hand-written');
    });
  }

  section('(a) the 404 page offers search, navigation and a language switch');

  for (const tree of TREES) {
    const notFound = read(path.join(tree.root, '404.html'));
    test(tree.id + ': 404 page has a working search form', () => {
      ok(/role="search"/.test(notFound), tree.id + '/404.html must expose a search landmark');
      ok(/name="q"/.test(notFound), tree.id + '/404.html must submit a q= parameter the site can read');
      ok(/action="\/"/.test(notFound), tree.id + '/404.html search must submit to the site root');
    });
    test(tree.id + ': 404 page has navigation and a language switch', () => {
      const links = (notFound.match(/<a\b[^>]*href=/g) || []).length;
      ok(links > 4, tree.id + '/404.html should offer more than the original four links, found ' + links);
      ok(/href="\/learn\//.test(notFound), tree.id + '/404.html must link into the learning routes');
      ok(/hreflang="(ar|en)"/.test(notFound), tree.id + '/404.html must offer the other language');
    });
  }

  section('(a)(b)(c) behaviour in Chromium, both locales');

  let playwright;
  try {
    playwright = require(PLAYWRIGHT);
  } catch (error) {
    throw new Error('Chromium is required for the truthfulness suite: ' + error.message);
  }
  const executablePath = CHROME_CANDIDATES.find(p => fs.existsSync(p));
  const browser = await playwright.chromium.launch(executablePath ? { executablePath } : {});

  try {
    for (const tree of TREES) {
      const { server, port } = await startServer(tree.root);
      const base = 'http://127.0.0.1:' + port;
      const total = videoTotal(tree);

      try {
        await testAsync(tree.id + ': /videos/ renders one heading and the full gallery', async () => {
          const context = await browser.newContext();
          const page = await context.newPage();
          const pageErrors = [];
          page.on('pageerror', error => pageErrors.push(String(error)));
          await page.goto(base + '/videos/', { waitUntil: 'load' });
          await page.waitForSelector('#view-videos .video-gallery', { timeout: 20000 });
          const info = await page.evaluate(() => ({
            headings: [...document.querySelectorAll('h1')].map(h => h.textContent.trim()),
            cards: document.querySelectorAll('.video-gallery .video-card').length,
            slots: document.querySelectorAll('.video-gallery [data-academy-video]').length
          }));
          eq(info.headings.length, 1, tree.id + ' /videos/ must render exactly one h1, got ' + JSON.stringify(info.headings));
          eq(info.headings[0], tree.h1, tree.id + ' /videos/ h1 text');
          eq(info.cards, total, tree.id + ' /videos/ must render one card per video');
          eq(info.slots, total, tree.id + ' /videos/ must expose one player slot per video');
          eq(pageErrors.length, 0, tree.id + ' /videos/ must not throw: ' + pageErrors.join(' | '));
          await context.close();
        });

        await testAsync(tree.id + ': the resume strip prefers the stored lesson over onboarding copy', async () => {
          const emptyContext = await browser.newContext();
          const emptyPage = await emptyContext.newPage();
          await emptyPage.goto(base + '/', { waitUntil: 'load' });
          await emptyPage.waitForSelector('#studio-resume', { timeout: 20000 });
          const unseeded = (await emptyPage.innerText('#studio-resume')).replace(/\s+/g, ' ').trim();
          await emptyContext.close();

          const seededContext = await browser.newContext();
          await seededContext.addInitScript(args => {
            try { localStorage.setItem(args.key, args.value); } catch (error) { /* storage blocked */ }
          }, { key: STORE_KEY, value: JSON.stringify({ lesson: 'acceptance', lessonTitle: tree.seededLesson }) });
          const seededPage = await seededContext.newPage();
          await seededPage.goto(base + '/', { waitUntil: 'load' });
          await seededPage.waitForSelector('#studio-resume', { timeout: 20000 });
          const seeded = (await seededPage.innerText('#studio-resume')).replace(/\s+/g, ' ').trim();
          await seededContext.close();

          ok(unseeded.length > 0, tree.id + ': the resume strip must render');
          ok(!unseeded.includes(tree.seededLesson), tree.id + ': the stored lesson must not appear without storage');
          ok(seeded.includes(tree.seededLesson), tree.id + ': the resume strip must show the stored lesson title, got: ' + seeded);
        });

        await testAsync(tree.id + ': the 404 search really opens the search palette', async () => {
          const context = await browser.newContext();
          const page = await context.newPage();
          await page.goto(base + '/404.html', { waitUntil: 'load' });
          await page.fill('#q', 'IFRS 15');
          await Promise.all([
            page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }),
            page.press('#q', 'Enter')
          ]);
          eq(new URL(page.url()).pathname, '/', tree.id + ': the 404 search must submit to the site root');
          /* core.js consumes ?q= and cleans it out of the address bar, so the
           * user-visible outcome is the open palette holding the query. */
          await page.waitForSelector('#search-dialog[open]', { timeout: 15000 });
          const carried = await page.evaluate(() => {
            const input = document.querySelector('#academy-query');
            return input ? input.value : '';
          });
          ok(carried.trim().length > 0, tree.id + ': the palette must open with the query from the 404 page, got "' + carried + '"');
          ok(carried.includes('IFRS 15'), tree.id + ': the palette must carry the query typed on the 404 page, got "' + carried + '"');
          await context.close();
        });
      } finally {
        server.close();
      }
    }
  } finally {
    await browser.close();
  }
};
