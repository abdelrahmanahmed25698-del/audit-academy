'use strict';
/* Keyboard-only audit of the academy, live or local.
 *
 *   node tools/audit-keyboard.js                 # live AR + EN, default routes
 *   node tools/audit-keyboard.js --local         # serve <locale>/ trees on localhost
 *   node tools/audit-keyboard.js --route=/standards/ --locale=ar
 *   node tools/audit-keyboard.js --json
 *
 * Probes, per locale and route, with the keyboard only (no mouse): skip link
 * reachability and where it actually moves focus, visible focus indicator on
 * every tab stop, the search palette open / arrow / Tab-containment / Escape /
 * focus-return cycle, the sections drawer trap and return, the term dialog,
 * tab-order anomalies (positive tabindex, zero-sized or off-screen stops, stops
 * inside a closed overlay) and Tab traps.
 *
 * The palette moved between releases (#open-search + <dialog id="search-dialog">
 * in the snapshot, #global-search + .ad-pal-overlay[role=dialog] live), so the
 * trigger and the overlay are both discovered rather than hard-coded.
 *
 * Exit code 1 when any ERROR-level finding is produced, so a suite can gate on it.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright';
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const LIVE = {
  ar: 'https://auditdose.pages.dev',
  en: 'https://auditdose-en.pages.dev'
};

const DEFAULT_ROUTES = ['/', '/learn/', '/standards/', '/calculators/', '/map/', '/itemexam/', '/reference/', '/progress/'];

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4'
};

function serve(base) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const clean = decodeURIComponent(req.url.split('?')[0]).replace(/\/+$/, '');
      const candidates = clean ? [clean, clean + '.html', clean + '/index.html'] : ['/index.html'];
      const file = candidates.map(c => path.join(base, c)).find(c => c.startsWith(base) && fs.existsSync(c) && fs.statSync(c).isFile());
      if (!file) {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const hit = args.find(a => a.startsWith('--' + name + '='));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const flag = name => args.includes('--' + name);
const asJson = flag('json');
const local = flag('local');
const locales = (opt('locale', 'ar,en')).split(',').filter(Boolean);
const routeArgs = args.filter(a => a.startsWith('--route=')).map(a => a.slice(8)).filter(Boolean);
const routes = routeArgs.length ? routeArgs : DEFAULT_ROUTES;

const findings = [];
const add = (level, id, locale, route, detail, fix) => findings.push({ level, id, locale, route, detail, fix });

/* Runs inside the page: describe the focused element without depending on ids. */
const describeFocus = () => {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { tag: 'BODY', selector: 'body', text: '' };
  const attrs = ['id', 'class', 'type', 'role', 'aria-label', 'href', 'name'];
  const bits = [];
  for (const a of attrs) {
    const v = el.getAttribute(a);
    if (v) bits.push(a + '=' + (v.length > 70 ? v.slice(0, 70) + '…' : v));
  }
  const inOverlay = el.closest('dialog[open], [role="dialog"][aria-modal="true"]');
  return {
    tag: el.tagName,
    selector: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''),
    attrs: bits.join(' '),
    text: (el.textContent || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 60),
    region: inOverlay ? (inOverlay.id || inOverlay.className || 'overlay') : (el.closest('#rail') ? 'rail' : ''),
    rect: (() => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) }; })()
  };
};

/* Compare the focused computed style: a rule that exists but looks identical is not a ring. */
const focusStyle = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  return {
    outlineStyle: cs.outlineStyle,
    outlineWidth: cs.outlineWidth,
    outlineColor: cs.outlineColor,
    boxShadow: cs.boxShadow,
    backgroundColor: cs.backgroundColor,
    color: cs.color,
    textDecoration: cs.textDecorationLine,
    borderColor: cs.borderColor
  };
};

async function tab(page, n = 1, shift = false) {
  for (let i = 0; i < n; i++) await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab');
}

async function probe(browser, origin, locale, route) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
  await page.goto(origin + route, { waitUntil: 'load', timeout: 45000 });
  await page.waitForTimeout(400);

  /* --- 1. skip link ------------------------------------------------------- */
  await page.evaluate(() => { document.body.focus(); window.scrollTo(0, 0); });
  await tab(page, 1);
  const firstStop = await page.evaluate(describeFocus);
  const skipExists = await page.evaluate(() => !!document.querySelector('a.skip, .skip-link, a[href="#main"]'));
  const isSkip = /skip|main/i.test((firstStop.selector || '') + ' ' + (firstStop.attrs || ''));
  if (!skipExists) {
    add('ERROR', 'skip-missing', locale, route, 'No skip link in the DOM at all.', 'Add <a class="skip" href="#main"> as the first focusable element.');
  } else if (!isSkip) {
    add('MAJOR', 'skip-not-first', locale, route, 'First Tab stop is not the skip link: ' + JSON.stringify(firstStop), 'Make the skip link the first focusable element in <body>.');
  } else {
    const before = await page.evaluate(() => window.scrollY);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const after = await page.evaluate(describeFocus);
    const scrollY = await page.evaluate(() => window.scrollY);
    const moved = after.tag !== 'BODY' && after.selector !== firstStop.selector;
    if (!moved) {
      add('MAJOR', 'skip-no-focus-move', locale, route,
        'Skip link is reachable but Enter leaves focus on the link itself (' + firstStop.selector + '); scrollY ' + before + '→' + scrollY + '. The next Tab returns to the header instead of the content.',
        'Focus a focusable target: keep tabindex="-1" on <main id="main"> and focus it on skip-link activation.');
    } else if (!/main/i.test(after.selector || '')) {
      add('MINOR', 'skip-wrong-target', locale, route, 'Skip link moves focus to ' + JSON.stringify(after) + ' instead of <main>.', 'Point the skip link at the main landmark.');
    } else if (scrollY === 0 && after.rect.top > 200) {
      add('MINOR', 'skip-no-scroll', locale, route, 'Focus moved to main but the page did not scroll (scrollY ' + scrollY + ').', 'Scroll the main landmark into view on activation.');
    }
  }

  /* --- 2. visible focus on every tab stop -------------------------------- */
  await page.evaluate(() => { document.body.focus(); window.scrollTo(0, 0); });
  const stops = [];
  for (let i = 0; i < 25; i++) {
    await tab(page, 1);
    const info = await page.evaluate(describeFocus);
    const style = await page.evaluate(focusStyle);
    if (info.tag === 'BODY') break;
    if (stops.length && stops[stops.length - 1].selector === info.selector && stops[stops.length - 1].text === info.text) break;
    const visible = style && (
      (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) ||
      (style.boxShadow && style.boxShadow !== 'none') ||
      style.textDecoration !== 'none' ||
      style.backgroundColor !== 'rgba(0, 0, 0, 0)'
    );
    stops.push({ ...info, style, visible });
  }
  const noRing = stops.filter(s => !s.visible);
  if (noRing.length) {
    add('MAJOR', 'focus-invisible', locale, route,
      noRing.length + ' of ' + stops.length + ' tab stops show no focus indicator (no outline, shadow, underline or background change): ' +
      noRing.slice(0, 6).map(s => s.selector + ' «' + s.text + '»').join(' | '),
      'Provide a :focus-visible ring; never set outline:none without a replacement.');
  }
  const offscreen = stops.filter(s => s.rect && (s.rect.w === 0 || s.rect.h === 0));
  if (offscreen.length) {
    add('MAJOR', 'focus-zero-size', locale, route,
      offscreen.length + ' tab stop(s) have a zero-sized box: ' + offscreen.slice(0, 5).map(s => s.selector).join(', '),
      'Remove zero-sized controls from the tab order or give them a real box.');
  }
  const hiddenRegion = stops.filter(s => s.region === 'rail');
  if (hiddenRegion.length) {
    add('MAJOR', 'focus-in-closed-overlay', locale, route,
      hiddenRegion.length + ' tab stop(s) land inside the closed sections drawer: ' + hiddenRegion.slice(0, 5).map(s => s.selector).join(', '),
      'Closed overlays must be hidden with display:none / inert so their controls leave the tab order.');
  }
  const positive = await page.evaluate(() => [...document.querySelectorAll('[tabindex]')].filter(el => Number(el.getAttribute('tabindex')) > 0).length);
  if (positive) {
    add('MINOR', 'tabindex-positive', locale, route, positive + ' element(s) use a positive tabindex, overriding document order.', 'Use tabindex="0"/"-1" only.');
  }

  /* --- 3. search palette ------------------------------------------------- */
  const trigger = await page.evaluate(() => {
    const el = document.querySelector('#open-search, #global-search, button[aria-haspopup="dialog"][id*="search"]');
    if (!el) return null;
    if (el.id) return { selector: '#' + el.id, label: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 40) };
    return null;
  });
  const overlayState = () => ({
    open: (() => {
      const list = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]')]
        .filter(d => !d.classList.contains('aa-panel') && d.getBoundingClientRect().width > 0);
      const d = list[list.length - 1];
      return d ? { id: d.id || d.className, contains: d.contains(document.activeElement) } : null;
    })(),
    focus: (() => { const el = document.activeElement; return el && (el.id || el.tagName); })()
  });

  if (!trigger) {
    /* Some routes (the portal-style landing page) ship without a palette. That is a
     * product choice, not a defect — but Ctrl+K must then do something sane, not throw. */
    const before = errors.length;
    await page.evaluate(() => { document.body.focus(); });
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(400);
    const state = await page.evaluate(overlayState);
    const threw = errors.length > before;
    add(threw ? 'MAJOR' : 'MINOR', 'palette-absent', locale, route,
      'Route has no search trigger in the DOM. Ctrl+K ' + (threw
        ? 'throws: ' + errors.slice(before).join(' | ')
        : state.open ? 'opens ' + state.open.id + ' with focus on ' + state.focus
        : 'does nothing (focus stays on ' + state.focus + ')'),
      threw ? 'Guard the shortcut when the palette is absent.' : 'Route offers no keyboard search affordance; add one or document it.');
  } else {
    await page.evaluate(() => { document.body.focus(); window.scrollTo(0, 0); });
    await page.focus(trigger.selector);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const opened = await page.evaluate(overlayState);
    if (!opened.open) {
      add('ERROR', 'palette-not-open', locale, route, 'Enter on ' + trigger.selector + ' («' + trigger.label + '») does not open a palette: ' + JSON.stringify(opened), 'Open the palette on keyboard activation.');
    } else {
      const focusInfo = await page.evaluate(describeFocus);
      if (!opened.open.contains || !['INPUT', 'TEXTAREA'].includes(focusInfo.tag)) {
        add('MAJOR', 'palette-no-initial-focus', locale, route,
          'Palette ' + opened.open.id + ' opened but focus is on ' + focusInfo.selector + ' instead of its query field.',
          'Move focus to the query input when the palette opens.');
      }
      await page.keyboard.type('ISA 540');
      await page.waitForTimeout(450);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(200);
      const arrow = await page.evaluate(describeFocus);
      const activeDesc = await page.evaluate(() => {
        const el = document.activeElement;
        const ad = el && el.getAttribute && el.getAttribute('aria-activedescendant');
        const overlay = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')]
          .filter(d => !d.classList.contains('aa-panel') && d.getBoundingClientRect().width > 0).pop();
        const selected = overlay ? overlay.querySelector('[aria-selected="true"], .is-active, .active, [data-active="true"]') : null;
        return { ariaActivedescendant: ad, selectedText: selected ? selected.textContent.trim().replace(/\s+/g, ' ').slice(0, 70) : null };
      });
      /* Focus staying on the input is correct when the palette tracks the cursor with
       * aria-activedescendant; only a palette with no cursor movement at all is a defect. */
      if (!/^A$|^BUTTON$/.test(arrow.tag) && !activeDesc.ariaActivedescendant && !activeDesc.selectedText) {
        add('MAJOR', 'palette-arrow-down', locale, route, 'ArrowDown in the palette moved neither focus nor an aria-activedescendant/selected result: ' + JSON.stringify({ tag: arrow.tag, text: arrow.text, ...activeDesc }), 'Focus the first result on ArrowDown, or track it with aria-activedescendant.');
      }
      /* Tab must stay inside the modal, never reach the page behind it. */
      let escaped = false;
      for (let i = 0; i < 12; i++) {
        await tab(page, 1);
        const state = await page.evaluate(overlayState);
        if (!state.open || !state.open.contains) { escaped = true; break; }
      }
      if (escaped) {
        add('ERROR', 'palette-focus-escapes', locale, route, 'Tab escapes the open palette into the page behind it.', 'Trap Tab inside the palette while it is open.');
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      const closed = await page.evaluate(overlayState);
      if (closed.open) add('ERROR', 'palette-no-escape', locale, route, 'Escape does not close the palette.', 'Close the palette on Escape.');
      else if (closed.focus !== trigger.selector.slice(1)) {
        add('MAJOR', 'palette-no-focus-return', locale, route, 'Escape closed the palette but focus went to ' + closed.focus + ' instead of ' + trigger.selector + '.', 'Return focus to the trigger that opened the palette.');
      }
    }
  }

  /* --- 4. sections drawer ------------------------------------------------ */
  const hasDrawer = await page.evaluate(() => !!document.getElementById('menu') && !!document.getElementById('rail'));
  if (hasDrawer) {
    await page.evaluate(() => { document.body.focus(); window.scrollTo(0, 0); });
    await page.focus('#menu');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    const drawer = await page.evaluate(() => {
      const rail = document.getElementById('rail');
      const el = document.activeElement;
      return { open: rail.classList.contains('open'), inside: rail.contains(el), focus: el && (el.id || el.className || el.tagName) };
    });
    if (!drawer.open) {
      add('MAJOR', 'drawer-not-open', locale, route, 'Enter on the sections button does not open the drawer.', 'Open the drawer on keyboard activation.');
    } else {
      if (!drawer.inside) {
        add('MAJOR', 'drawer-no-initial-focus', locale, route, 'Drawer opened but focus stayed outside it on ' + drawer.focus + '.', 'Move focus into the drawer (close button or first link).');
      }
      let left = false;
      for (let i = 0; i < 14; i++) {
        await tab(page, 1);
        const inside = await page.evaluate(() => document.getElementById('rail').contains(document.activeElement));
        if (!inside) { left = true; break; }
      }
      if (left) add('ERROR', 'drawer-focus-escapes', locale, route, 'Tab leaves the open drawer and reaches the page behind it (role=dialog aria-modal=true claims otherwise).', 'Trap Tab inside the drawer while open.');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      const afterEsc = await page.evaluate(() => {
        const rail = document.getElementById('rail');
        const el = document.activeElement;
        return { open: rail.classList.contains('open'), focus: el && (el.id || el.className || el.tagName), inPage: !!el && !rail.contains(el) };
      });
      if (afterEsc.open) add('ERROR', 'drawer-no-escape', locale, route, 'Escape does not close the drawer.', 'Close the drawer on Escape.');
      else if (!/menu/.test(afterEsc.focus || '')) {
        add('MAJOR', 'drawer-no-focus-return', locale, route, 'Escape closed the drawer but focus went to ' + afterEsc.focus + ' instead of the sections button.', 'Return focus to the trigger.');
      }
    }
  }

  /* --- 5. term dialog (glossary buttons) --------------------------------- */
  const termButton = await page.$('[data-term]');
  if (termButton) {
    await page.evaluate(() => { document.querySelector('[data-term]').scrollIntoView({ block: 'center' }); document.querySelector('[data-term]').focus(); });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    const term = await page.evaluate(() => {
      const d = document.getElementById('term-dialog');
      const el = document.activeElement;
      return { open: !!d && d.open, inside: !!d && d.contains(el), focus: el && (el.id || el.tagName) };
    });
    if (term.open) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      const back = await page.evaluate(() => {
        const d = document.getElementById('term-dialog');
        const el = document.activeElement;
        return { open: !!d && d.open, focus: el && (el.id || el.getAttribute('data-term') || el.tagName) };
      });
      if (back.open) add('ERROR', 'term-no-escape', locale, route, 'Escape does not close the term dialog.', 'Close it on Escape.');
      else if (!/data-term|term/i.test(JSON.stringify(back))) {
        add('MAJOR', 'term-no-focus-return', locale, route, 'Term dialog closed but focus landed on ' + back.focus + ' instead of the term that opened it.', 'Return focus to the invoking term button.');
      }
    }
  }

  /* --- 6. tab-order walk + trap detection -------------------------------- */
  await page.evaluate(() => { document.body.focus(); window.scrollTo(0, 0); });
  const walk = [];
  for (let i = 0; i < 60; i++) {
    await tab(page, 1);
    const info = await page.evaluate(describeFocus);
    walk.push(info);
    if (info.tag === 'BODY') break;
  }
  const distinct = new Set(walk.map(w => w.selector + '|' + w.text)).size;
  if (walk.length >= 60 && distinct <= 3) {
    add('ERROR', 'keyboard-trap', locale, route, 'Tab cycles inside only ' + distinct + ' stop(s) across 60 presses — a keyboard trap.', 'Let Tab leave the region or document why it is modal.');
  }

  if (errors.length) add('ERROR', 'console-errors', locale, route, 'Page errors while keyboard-driving the route: ' + errors.join(' | '), 'Fix the thrown error; it can abort the wiring that follows it.');

  await ctx.close();
  return { stops: stops.length, noRing: noRing.length, walk: walk.length };
}

(async () => {
  let browser;
  try {
    const { chromium } = require(PLAYWRIGHT);
    browser = await chromium.launch({ executablePath: CHROME });
  } catch (e) {
    console.error('browser unavailable: ' + e.message);
    process.exit(2);
  }

  const origins = {};
  const servers = [];
  if (local) {
    for (const locale of locales) {
      const server = await serve(path.join(ROOT, locale));
      servers.push(server);
      origins[locale] = 'http://127.0.0.1:' + server.address().port;
    }
  } else {
    Object.assign(origins, LIVE);
  }

  const summary = [];
  for (const locale of locales) {
    for (const route of routes) {
      try {
        const stats = await probe(browser, origins[locale], locale, route);
        summary.push({ locale, route, ...stats });
      } catch (e) {
        add('ERROR', 'probe-failed', locale, route, 'Could not complete the keyboard probe: ' + String(e.message).slice(0, 200), 'Re-run the probe; the route may not render.');
      }
    }
  }
  await browser.close();
  for (const s of servers) s.close();

  const rank = { ERROR: 0, MAJOR: 1, MINOR: 2 };
  findings.sort((a, b) => rank[a.level] - rank[b.level] || a.id.localeCompare(b.id));

  if (asJson) {
    console.log(JSON.stringify({ origins, routes, summary, findings }, null, 2));
  } else {
    console.log('Keyboard audit — ' + (local ? 'local trees' : 'live') + ' — ' + locales.join(', ') + ' — ' + routes.join(' '));
    for (const s of summary) console.log('  ' + s.locale + ' ' + s.route + ': ' + s.stops + ' tab stops, ' + s.noRing + ' without a focus ring, ' + s.walk + ' walked');
    console.log('');
    if (!findings.length) console.log('No keyboard findings.');
    for (const f of findings) {
      console.log('[' + f.level + '] ' + f.id + ' — ' + f.locale + ' ' + f.route);
      console.log('   ' + f.detail);
      console.log('   fix: ' + f.fix);
    }
    const counts = findings.reduce((m, f) => (m[f.level] = (m[f.level] || 0) + 1, m), {});
    console.log('\nTotals: ' + (counts.ERROR || 0) + ' error, ' + (counts.MAJOR || 0) + ' major, ' + (counts.MINOR || 0) + ' minor');
  }
  process.exit(findings.some(f => f.level === 'ERROR') ? 1 : 0);
})();
