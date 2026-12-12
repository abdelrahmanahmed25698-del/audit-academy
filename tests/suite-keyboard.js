'use strict';
/*
 * Keyboard suite — the audit's keyboard findings, pinned so they cannot come back.
 *
 * Findings this suite encodes (live, both locales, keyboard only):
 *   ERROR  /reference/ (ar + en) shipped with no skip link at all, so a keyboard
 *          user had to tab the whole topbar and sidebar on every visit.
 *   MAJOR  the sections drawer (#menu -> #rail, role=dialog aria-modal) closed on
 *          Escape but dropped focus onto a link behind it instead of returning to
 *          #menu. Cause: clearing `inert` on the shell restores focus to the node
 *          that was focused before it was set, which lands after our focus() call.
 *   MAJOR  the /map/ stations are focusable SVG <g> nodes and no UA outline is
 *          drawn on SVG, so they were tab stops with no visible focus.
 *   MAJOR  core.js wired `document.querySelector("a.skip")` unguarded; on pages
 *          without a skip link that threw and aborted every listener registered
 *          after it (search, menu, theme, router).
 *   MINOR  the palette could only be opened by clicking; no Ctrl/Cmd+K or "/".
 *
 * Everything runs against the repository trees, served per locale on its own
 * origin exactly as Cloudflare Pages serves them, with the Chromium AppJet
 * supplies. Nothing is installed into the repo.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, testAsync, eq, ok } = require('./lib/harness');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.mp4': 'video/mp4'
};

function startServer(docRoot) {
  const base = path.resolve(docRoot);
  const server = http.createServer((req, res) => {
    const clean = decodeURIComponent(req.url.split('?')[0]).replace(/\/+$/, '');
    const candidates = clean ? [clean, clean + '.html', clean + '/index.html'] : ['/index.html'];
    const file = candidates
      .map(c => path.join(base, c))
      .find(c => c.startsWith(base) && fs.existsSync(c) && fs.statSync(c).isFile());
    if (!file) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' })
      .end(fs.readFileSync(file));
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port }));
  });
}

const describeFocus = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return { tag: 'BODY', id: '', text: '' };
  return {
    tag: el.tagName,
    id: el.id || '',
    text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 60)
  };
};

/* Tab until the wanted element is focused. Keyboard only: no programmatic focus. */
async function tabTo(page, predicate, limit) {
  for (let i = 0; i < (limit || 40); i++) {
    await page.keyboard.press('Tab');
    const hit = await page.evaluate(predicate);
    if (hit) return i + 1;
  }
  return 0;
}

async function runLocale(browser, locale) {
  const dir = path.join(ROOT, locale);
  const { server, url } = await startServer(dir);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(String(error && error.message)));
  try {
    /* 1 — static: every page that boots core.js must carry a skip link. */
    await testAsync('[' + locale + '] every page loading core.js has a skip link', async () => {
      const pages = fs.readdirSync(dir, { recursive: true })
        .filter(name => String(name).endsWith('.html'))
        .map(name => path.join(dir, String(name)))
        .filter(file => fs.readFileSync(file, 'utf8').includes('assets/core.js'));
      ok(pages.length > 0, 'no page in ' + locale + ' loads core.js — check the scan');
      const missing = pages.filter(file => !/class="skip"/.test(fs.readFileSync(file, 'utf8')));
      eq(missing.map(f => path.relative(ROOT, f)), [], 'pages loading core.js without a skip link');
    });

    /* 2 — /reference/ and /404/ are the pages the audit found broken. */
    for (const [route, file] of [['/reference', 'reference.html'], ['/404', '404.html'], ['/offline', 'offline.html']]) {
      await testAsync('[' + locale + '] ' + route + ' has a skip link and a focusable main', async () => {
        const html = fs.readFileSync(path.join(dir, file), 'utf8');
        ok(/class="skip"/.test(html), route + ' has no skip link');
        ok(/<main[^>]*id="main"/.test(html), route + ' main is not targetable by the skip link');
        ok(/<main[^>]*tabindex="-1"/.test(html), route + ' main cannot receive focus');
      });
    }

    /* 3 — the skip link is the first Tab stop and Enter lands in <main>. */
    await testAsync('[' + locale + '] skip link is the first Tab stop and moves focus into main', async () => {
      await page.goto(url + '/learn/', { waitUntil: 'load' });
      await page.waitForSelector('#main', { state: 'attached' });
      await page.keyboard.press('Tab');
      const first = await page.evaluate(describeFocus);
      ok(first.tag === 'A' && /skip/.test(await page.evaluate(() => (document.activeElement.className || ''))),
        'first Tab stop is ' + first.tag + '#' + first.id + ' — expected the skip link');
      await page.keyboard.press('Enter');
      const after = await page.evaluate(describeFocus);
      eq(after.id, 'main', 'Enter on the skip link did not focus <main>');
    });

    /* 4 — drawer: opens by keyboard, traps focus, Escape returns focus to #menu. */
    await testAsync('[' + locale + '] drawer traps Tab and returns focus to #menu on Escape', async () => {
      await page.goto(url + '/learn/', { waitUntil: 'load' });
      await page.waitForSelector('#menu', { state: 'visible' });
      const reached = await tabTo(page, () => document.activeElement && document.activeElement.id === 'menu', 30);
      ok(reached > 0, 'could not reach #menu with Tab in 30 presses');
      await page.keyboard.press('Enter');
      const opened = await page.evaluate(() => {
        const rail = document.getElementById('rail');
        return { open: rail.classList.contains('open'), inside: rail.contains(document.activeElement) };
      });
      ok(opened.open, 'Enter on #menu did not open the drawer');
      ok(opened.inside, 'focus did not move into the open drawer');
      for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
      const stillInside = await page.evaluate(() =>
        document.getElementById('rail').contains(document.activeElement));
      ok(stillInside, 'Tab escaped the open drawer — focus is outside #rail');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.getElementById('rail').classList.contains('open'), null, { timeout: 3000 });
      /* The focus return is re-asserted on the next frame; give it one. */
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const after = await page.evaluate(describeFocus);
      eq(after.id, 'menu', 'Escape closed the drawer but focus went to ' + after.tag + '#' + after.id);
      const expanded = await page.evaluate(() => document.getElementById('menu').getAttribute('aria-expanded'));
      eq(expanded, 'false', 'aria-expanded was not reset after closing the drawer');
    });

    /* 5 — palette: Ctrl+K opens it, Tab stays inside, Escape closes and returns focus. */
    await testAsync('[' + locale + '] Ctrl+K opens the palette, Tab stays inside, Escape returns focus', async () => {
      await page.goto(url + '/learn/', { waitUntil: 'load' });
      await page.waitForSelector('#open-search', { state: 'visible' });
      await page.evaluate(() => { window.__kbdOpener = document.activeElement; });
      await page.keyboard.press('Control+k');
      const opened = await page.evaluate(() => {
        const dialog = document.getElementById('search-dialog');
        return { exists: !!dialog, open: !!dialog && dialog.hasAttribute('open'), inside: !!dialog && dialog.contains(document.activeElement) };
      });
      ok(opened.exists, 'no #search-dialog on /learn/ — the palette probe needs updating');
      ok(opened.open, 'Ctrl+K did not open the palette');
      ok(opened.inside, 'Ctrl+K opened the palette without moving focus into it');
      for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
      const stillInside = await page.evaluate(() =>
        document.getElementById('search-dialog').contains(document.activeElement));
      ok(stillInside, 'Tab escaped the open palette');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.getElementById('search-dialog').hasAttribute('open'), null, { timeout: 3000 });
      const after = await page.evaluate(describeFocus);
      // Focus must come back to whatever had it when the shortcut fired, or to the
      // visible search trigger when the shortcut fired from <body>. Anything else
      // (and especially <body>) means the learner loses their place.
      const returned = await page.evaluate(() =>
        document.activeElement === window.__kbdOpener || (document.activeElement && document.activeElement.id === 'open-search'));
      ok(returned, 'Escape closed the palette but focus went to ' + after.tag + '#' + after.id);
      ok(after.tag !== 'BODY', 'Escape closed the palette and left focus on <body>');
    });

    /* 6 — "/" is a shortcut only while nothing is being typed into. */
    await testAsync('[' + locale + '] "/" opens the palette but does not steal typing', async () => {
      await page.goto(url + '/learn/', { waitUntil: 'load' });
      await page.waitForSelector('#open-search', { state: 'visible' });
      await page.keyboard.press('/');
      const viaSlash = await page.evaluate(() => document.getElementById('search-dialog').hasAttribute('open'));
      ok(viaSlash, '"/" did not open the palette');
      // The same key must stay literal inside a real page field, or a learner typing
      // a standard code such as "ISA 540/IFRS 15" would be yanked into search.
      await page.goto(url + '/reference/', { waitUntil: 'load' });
      await page.waitForSelector('textarea', { state: 'visible' });
      await page.focus('textarea');
      await page.keyboard.type('a/b');
      const typed = await page.evaluate(() => {
        const dialog = document.getElementById('search-dialog');
        return { open: !!dialog && dialog.hasAttribute('open'), value: document.activeElement.value };
      });
      eq(typed.open, false, '"/" opened the palette while typing in a page field');
      eq(typed.value, 'a/b', '"/" was swallowed instead of typed into the field');
      await page.goto(url + '/learn/', { waitUntil: 'load' });
      await page.waitForSelector('#open-search', { state: 'visible' });
      await page.keyboard.press('/');
      await page.waitForSelector('#academy-query', { state: 'visible' });
      await page.focus('#academy-query');
      await page.keyboard.press('/');
      const inField = await page.evaluate(() => ({
        open: document.getElementById('search-dialog').hasAttribute('open'),
        value: document.getElementById('academy-query').value
      }));
      eq(inField.open, true, 'typing "/" in the palette field closed the palette');
      ok(inField.value.includes('/'), '"/" was swallowed inside the palette field');
    });

    /* 7 — focusable SVG stops must show a focus ring. */
    await testAsync('[' + locale + '] a focusable SVG station shows a visible focus ring', async () => {
      await page.goto(url + '/map/', { waitUntil: 'load' });
      const ring = await page.evaluate(() => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '120');
        svg.setAttribute('height', '40');
        const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        group.setAttribute('tabindex', '0');
        group.setAttribute('data-audit-probe', '1');
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('width', '100');
        rect.setAttribute('height', '30');
        group.appendChild(rect);
        svg.appendChild(group);
        document.body.appendChild(svg);
        group.focus();
        const style = getComputedStyle(group);
        const result = {
          focused: document.activeElement === group,
          style: style.outlineStyle,
          width: parseFloat(style.outlineWidth) || 0
        };
        svg.remove();
        return result;
      });
      ok(ring.focused, 'a tabindex="0" SVG group cannot take focus — the probe is invalid');
      ok(ring.style !== 'none' && ring.width > 0,
        'focusable SVG shows no focus ring (outline-style=' + ring.style + ', width=' + ring.width + 'px)');
    });

    /* 8 — the guard: pages without a skip link must not throw during start-up. */
    await testAsync('[' + locale + '] /reference and /404 boot without a page error', async () => {
      pageErrors.length = 0;
      for (const route of ['/reference', '/404']) {
        await page.goto(url + route, { waitUntil: 'load' });
        await page.waitForTimeout(150);
      }
      eq(pageErrors, [], 'page errors on /reference or /404');
    });
  } finally {
    await page.close();
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = async function run() {
  section('keyboard: skip links, focus visibility, drawer and palette focus handling');
  const { chromium } = require(PLAYWRIGHT);
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    await runLocale(browser, 'en');
    await runLocale(browser, 'ar');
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
