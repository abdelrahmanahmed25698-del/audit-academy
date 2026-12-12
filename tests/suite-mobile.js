'use strict';
/* Mobile ergonomics: what a learner on a phone actually gets, in both languages.
 *
 *   node tests/suite-mobile.js
 *
 * Each locale tree is served on its own origin, exactly as Cloudflare Pages
 * serves it, and driven in Chromium at 390x780 (a common phone) and 320x568
 * (the narrowest phone still in use). The checks pin the fixes made after the
 * live audit, so a regression fails here instead of on a learner's phone:
 *
 *   1. no horizontal page scroll on the routes a phone user opens first
 *   2. in-page jumps and deep links land below the sticky header, not under it
 *   3. phone form fields are at least 16px, so iOS never zooms the page
 *   4. standalone source links meet the 24px minimum touch target
 *   5. the sections drawer scrolls, its last link is reachable, focus enters it
 *      and Escape closes it
 *   6. text enlarged to 200% does not push the page sideways
 *   7. no un-exempted interactive element is smaller than 24x24
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, eq, ok } = require('./lib/harness');

const { chromium } = require('/opt/appjet/browser/node_modules/playwright');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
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

/* Routes a phone user opens first, plus the two heavy form pages. */
const ROUTES = ['/', '/calculators/', '/reference', '/standards/'];

/* ---- measurements, evaluated in the page --------------------------------- */

const MEASURE_OVERFLOW = () => ({
  over: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
  vw: window.innerWidth
});

const MEASURE_HEADER = () => {
  const sticky = [...document.querySelectorAll('header, .topbar, .mast')].filter(el => {
    const cs = getComputedStyle(el);
    return cs.position === 'sticky' || cs.position === 'fixed';
  });
  if (!sticky.length) return { h: 0, found: false };
  const r = sticky[0].getBoundingClientRect();
  return { h: Math.round(r.height), found: true };
};

const MEASURE_ANCHORS = () => {
  const sticky = [...document.querySelectorAll('header, .topbar, .mast')].filter(el => {
    const cs = getComputedStyle(el);
    return cs.position === 'sticky' || cs.position === 'fixed';
  });
  const headerH = sticky.length ? Math.round(sticky[0].getBoundingClientRect().height) : 0;
  const bad = [];
  for (const el of document.querySelectorAll('[id]')) {
    if (!el.id || el.id === 'rail' || el.id === 'main') continue;
    if (!el.matches('h1, h2, h3, h4, section, article, div, li, tr, dt')) continue;
    const cs = getComputedStyle(el);
    const m = parseFloat(cs.scrollMarginBlockStart) || 0;
    if (m + 0.5 < headerH) bad.push({ id: el.id, margin: Math.round(m) });
  }
  return { headerH, bad: bad.slice(0, 6), badCount: bad.length };
};

const MEASURE_DEEPLINK = id => {
  const el = document.getElementById(id);
  if (!el) return { found: false };
  const sticky = [...document.querySelectorAll('header, .topbar, .mast')].filter(x => {
    const cs = getComputedStyle(x);
    return cs.position === 'sticky' || cs.position === 'fixed';
  });
  const headerBottom = sticky.length ? sticky[0].getBoundingClientRect().bottom : 0;
  return { found: true, top: Math.round(el.getBoundingClientRect().top), headerBottom: Math.round(headerBottom) };
};

const MEASURE_FIELDS = () => [...document.querySelectorAll('input, select, textarea')]
  .filter(el => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden';
  })
  .map(el => ({
    sig: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.name ? '[name=' + el.name + ']' : ''),
    fs: parseFloat(getComputedStyle(el).fontSize)
  }))
  .filter(f => f.fs < 16);

const MEASURE_REF_LINKS = () => {
  const links = [...document.querySelectorAll('.ref a, .refs a, .rd-docs a')]
    .map(a => {
      const r = a.getBoundingClientRect();
      return { h: Math.round(r.height), w: Math.round(r.width), t: (a.textContent || '').trim().slice(0, 24) };
    })
    .filter(x => x.h > 0);
  return {
    count: links.length,
    min: links.length ? Math.min(...links.map(l => l.h)) : null,
    worst: links.filter(l => l.h < 24).slice(0, 4)
  };
};

const OPEN_DRAWER = () => {
  const btn = document.getElementById('menu');
  if (!btn) return { ok: false, why: 'no #menu' };
  btn.click();
  return { ok: true };
};

const MEASURE_DRAWER = () => {
  const rail = document.getElementById('rail');
  const nav = document.getElementById('navigation');
  if (!rail) return { ok: false, why: 'no #rail' };
  const r = rail.getBoundingClientRect();
  const cs = getComputedStyle(rail);
  const vw = window.innerWidth;
  const out = {
    ok: true,
    open: rail.classList.contains('open') || cs.visibility !== 'hidden',
    rect: { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) },
    vw,
    insideViewport: r.left >= -2 && r.right <= vw + 2 && r.width <= vw + 2,
    focusInside: rail.contains(document.activeElement),
    nav: null
  };
  if (nav) {
    const ncs = getComputedStyle(nav);
    const nr = nav.getBoundingClientRect();
    const links = [...nav.querySelectorAll('a[href]')];
    const last = links[links.length - 1];
    nav.scrollTop = nav.scrollHeight;
    const lr = last ? last.getBoundingClientRect() : null;
    out.nav = {
      overflowY: ncs.overflowY,
      scrollHeight: nav.scrollHeight,
      clientHeight: nav.clientHeight,
      scrollable: nav.scrollHeight > nav.clientHeight + 1,
      links: links.length,
      lastReachable: !!lr && lr.bottom <= nr.bottom + 2 && lr.top >= nr.top - 2,
      lastText: last ? (last.textContent || '').trim().slice(0, 30) : null,
      smallest: links.length ? Math.round(Math.min(...links.map(a => a.getBoundingClientRect().height))) : null
    };
    nav.scrollTop = 0;
  }
  return out;
};

const CLOSE_DRAWER = () => {
  const rail = document.getElementById('rail');
  const btn = document.getElementById('menu');
  return {
    expanded: btn ? btn.getAttribute('aria-expanded') : null,
    stillOpen: rail ? rail.classList.contains('open') : null
  };
};

const MEASURE_TARGETS = () => {
  const SEL = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], summary';
  const inlineInText = el => {
    if (el.tagName !== 'A') return false;
    const cs = getComputedStyle(el);
    if (!/inline/.test(cs.display)) return false;
    const p = el.parentElement;
    if (!p) return false;
    return (p.textContent || '').trim().length > (el.textContent || '').trim().length + 12;
  };
  const bad = [];
  for (const el of document.querySelectorAll(SEL)) {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    /* The skip link is clipped to 1x1 until it is focused, when it expands to a
       full-size button — it is not a small target a thumb has to hit. */
    if (r.width < 2 || r.height < 2) continue;
    if (r.width >= 24 && r.height >= 24) continue;
    if (inlineInText(el)) continue;
    if (el.matches('input[type="checkbox"], input[type="radio"]')) {
      /* A checkbox inside its own text label is a target in a block of text
         (WCAG 2.5.8 inline exception): the label text is what the thumb hits. */
      const label = el.closest('label') ||
        (el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null);
      if (label && (label.textContent || '').trim().length > 0) continue;
    }
    bad.push({
      sig: el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''),
      w: Math.round(r.width),
      h: Math.round(r.height),
      text: (el.textContent || '').trim().slice(0, 24)
    });
  }
  return { count: bad.length, sample: bad.slice(0, 5) };
};

/* ---- one locale at two phone widths -------------------------------------- */

async function runLocale(browser, locale) {
  const { server, url } = await startServer(path.join(ROOT, locale));
  section(`mobile ergonomics — ${locale}`);
  try {
    for (const width of [390, 320]) {
      const height = width === 390 ? 780 : 568;
      const ctx = await browser.newContext({
        viewport: { width, height },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));

      const load = async route => {
        const res = await page.goto(url + route, { waitUntil: 'load', timeout: 45000 });
        await page.waitForTimeout(250);
        await page.evaluate(() => document.fonts && document.fonts.ready);
        return res ? res.status() : 0;
      };

      /* 1. horizontal scrolling */
      for (const route of ROUTES) {
        const status = await load(route);
        ok(status < 400, `[${locale} ${width}] ${route} serves (HTTP ${status})`);
        const o = await page.evaluate(MEASURE_OVERFLOW);
        eq(o.over, 0, `[${locale} ${width}] ${route} has no horizontal page scroll`);
      }

      /* 2. anchors clear the sticky header */
      await load('/');
      const anchors = await page.evaluate(MEASURE_ANCHORS);
      ok(anchors.headerH > 0, `[${locale} ${width}] a sticky header is present (${anchors.headerH}px)`);
      eq(anchors.badCount, 0,
        `[${locale} ${width}] every anchor target reserves the header height` +
        (anchors.badCount ? ' — offenders: ' + JSON.stringify(anchors.bad) : ''));

      const deep = await page.evaluate(() => {
        const target = document.querySelector('section[id], h2[id], h1[id]');
        return target ? target.id : null;
      });
      if (deep) {
        await load('/#' + deep);
        const landed = await page.evaluate(MEASURE_DEEPLINK, deep);
        ok(landed.found && landed.top >= landed.headerBottom - 2,
          `[${locale} ${width}] deep link #${deep} lands below the header (top ${landed.top} vs header ${landed.headerBottom})`);
      }

      /* 3 + 4. form fields and source links */
      await load('/reference');
      const fields = await page.evaluate(MEASURE_FIELDS);
      eq(fields.length, 0,
        `[${locale} ${width}] no phone field is under 16px (iOS zoom)` +
        (fields.length ? ' — offenders: ' + JSON.stringify(fields.slice(0, 5)) : ''));

      const refLinks = await page.evaluate(MEASURE_REF_LINKS);
      ok(refLinks.count > 0, `[${locale} ${width}] reference page has source links to check (${refLinks.count})`);
      ok(refLinks.min === null || refLinks.min >= 24,
        `[${locale} ${width}] source links meet the 24px touch target (min ${refLinks.min}px)` +
        (refLinks.worst.length ? ' — offenders: ' + JSON.stringify(refLinks.worst) : ''));

      await load('/calculators/');
      const calcFields = await page.evaluate(MEASURE_FIELDS);
      eq(calcFields.length, 0,
        `[${locale} ${width}] calculator fields are at least 16px` +
        (calcFields.length ? ' — offenders: ' + JSON.stringify(calcFields.slice(0, 5)) : ''));

      /* 5. the sections drawer */
      await load('/');
      const opened = await page.evaluate(OPEN_DRAWER);
      if (opened.ok) {
        await page.waitForTimeout(500);
        const drawer = await page.evaluate(MEASURE_DRAWER);
        ok(drawer.ok && drawer.open, `[${locale} ${width}] the sections drawer opens`);
        ok(drawer.insideViewport,
          `[${locale} ${width}] the drawer sits inside the viewport (${JSON.stringify(drawer.rect)} of ${drawer.vw}px)`);
        ok(drawer.focusInside, `[${locale} ${width}] focus moves into the drawer`);
        ok(!!drawer.nav, `[${locale} ${width}] the drawer exposes a scrollable navigation region`);
        if (drawer.nav) {
          ok(drawer.nav.scrollable,
            `[${locale} ${width}] drawer navigation scrolls (${drawer.nav.scrollHeight}px of links in ${drawer.nav.clientHeight}px)`);
          ok(drawer.nav.lastReachable,
            `[${locale} ${width}] the last drawer link «${drawer.nav.lastText}» is reachable`);
          ok(drawer.nav.smallest === null || drawer.nav.smallest >= 24,
            `[${locale} ${width}] drawer links meet the touch minimum (smallest ${drawer.nav.smallest}px)`);
        }
        const overWhileOpen = await page.evaluate(MEASURE_OVERFLOW);
        eq(overWhileOpen.over, 0, `[${locale} ${width}] an open drawer does not widen the page`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(300);
        const closed = await page.evaluate(CLOSE_DRAWER);
        eq(closed.expanded, 'false', `[${locale} ${width}] Escape resets aria-expanded on the drawer button`);
        eq(closed.stillOpen, false, `[${locale} ${width}] Escape closes the drawer`);
      }

      /* 6. 200% text must not push the page sideways */
      for (const route of ['/', '/reference']) {
        await load(route);
        const zoomed = await page.evaluate(() => {
          const de = document.documentElement;
          de.style.fontSize = '200%';
          void de.offsetWidth;
          const over = Math.max(0, de.scrollWidth - window.innerWidth);
          de.style.fontSize = '';
          return over;
        });
        eq(zoomed, 0, `[${locale} ${width}] ${route} keeps its width at 200% text`);
      }

      /* 7. touch targets */
      for (const route of ['/', '/reference']) {
        await load(route);
        const targets = await page.evaluate(MEASURE_TARGETS);
        eq(targets.count, 0,
          `[${locale} ${width}] ${route} has no sub-24px touch target` +
          (targets.count ? ' — offenders: ' + JSON.stringify(targets.sample) : ''));
      }

      eq(errors.length, 0, `[${locale} ${width}] no page errors while measuring`);
      await ctx.close();
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = async function run() {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    await runLocale(browser, 'ar');
    await runLocale(browser, 'en');
  } finally {
    await browser.close();
  }
};

if (require.main === module) module.exports();
