'use strict';
/* Mobile-experience audit of the academy, live or local.
 *
 *   node tools/audit-mobile.js                        # live AR + EN, phone widths
 *   node tools/audit-mobile.js --local                # serve <locale>/ trees on localhost
 *   node tools/audit-mobile.js --widths=320,390,414   # choose widths
 *   node tools/audit-mobile.js --locale=ar --route=/calculators/ --json
 *
 * Per locale, route and phone width it measures, with numbers rather than
 * impressions:
 *   1. horizontal page scroll, and which elements cause it;
 *   2. tap-target sizes (WCAG 2.2 AA 2.5.8: 24x24 minimum, spacing exception
 *      applied; 44x44 reported as advisory);
 *   3. sticky/fixed bars: how much of the last content they permanently cover at
 *      maximum scroll, and whether anchor targets clear a sticky header;
 *   4. text scaling: viewport meta that blocks pinch zoom, share of text locked
 *      to px (ignores the browser's text-size setting), reflow at 200% text, and
 *      form fields below 16px (iOS zooms the page on focus);
 *   5. forms/calculators: field geometry and a real calculation at 390px;
 *   6. the sections drawer: open, width, internal scroll, Escape, focus.
 *
 * Exit code 1 when any ERROR-level finding is produced, so a suite can gate on it.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright';
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const LIVE = { ar: 'https://auditdose.pages.dev', en: 'https://auditdose-en.pages.dev' };
const DEFAULT_ROUTES = ['/', '/learn/', '/calculators/', '/standards/', '/reference/', '/itemexam/', '/progress/'];
const HEIGHT = { 320: 640, 360: 740, 390: 844, 414: 896 };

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
      if (!file) { res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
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
const locales = opt('locale', 'ar,en').split(',').filter(Boolean);
const widths = opt('widths', '320,390').split(',').map(Number).filter(Boolean);
const routeArgs = args.filter(a => a.startsWith('--route=')).map(a => a.slice(8)).filter(Boolean);
const routes = routeArgs.length ? routeArgs : DEFAULT_ROUTES;

const findings = [];
const add = (level, id, locale, route, width, detail, fix) =>
  findings.push({ level, id, locale, route, width, detail, fix });

/* --------------------------------------------------------------- in-page code */

/* Everything below is serialised into the page; keep it free of outer closures. */
const MEASURE = (opts) => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const out = { vw, vh };
  /* Measurement must not race a smooth scroll or a drawer transition. */
  const prevBehaviour = document.documentElement.style.scrollBehavior;
  document.documentElement.style.scrollBehavior = 'auto';

  const describe = el => {
    let sig = el.tagName.toLowerCase();
    if (el.id) sig += '#' + el.id;
    const cls = (el.className && typeof el.className === 'string' ? el.className : '').trim().split(/\s+/).filter(Boolean).slice(0, 3);
    if (cls.length) sig += '.' + cls.join('.');
    return sig;
  };
  const textOf = el => (el.textContent || el.value || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  const visible = el => {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  /* Content inside an element that scrolls horizontally by design is not page overflow. */
  const scrollAncestor = el => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1) return p;
    }
    return null;
  };
  /* Off-canvas panels (closed drawers) live outside the viewport on purpose. */
  const offcanvas = el => {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.position === 'fixed' && (/(auto|scroll|hidden)/.test(cs.overflowX) || p.getAttribute('aria-hidden') === 'true')) return true;
      if (p.matches && p.matches('[inert], [aria-hidden="true"]')) return true;
    }
    return false;
  };

  /* --- 1. horizontal page scroll ------------------------------------------ */
  const docEl = document.documentElement;
  out.scrollWidth = docEl.scrollWidth;
  out.overflowX = Math.max(0, docEl.scrollWidth - vw);
  const offenders = [];
  if (out.overflowX > 0) {
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el) || offcanvas(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const over = Math.max(r.right - vw, -r.left);
      if (over > 1 && !scrollAncestor(el)) {
        offenders.push({ sig: describe(el), over: Math.round(over), w: Math.round(r.width), left: Math.round(r.left), text: textOf(el) });
      }
    }
    offenders.sort((a, b) => b.over - a.over);
  }
  out.offenders = offenders.slice(0, 8);
  out.offenderCount = offenders.length;

  /* --- 2. tap targets ------------------------------------------------------ */
  const SEL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="link"]';
  const targets = [];
  for (const el of document.querySelectorAll(SEL)) {
    if (!visible(el) || offcanvas(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > docEl.scrollHeight) continue;
    targets.push({ el, r, sig: describe(el), text: textOf(el), w: Math.round(r.width), h: Math.round(r.height) });
  }
  const small = targets.filter(t => t.w < 24 || t.h < 24);
  /* WCAG 2.5.8 has an explicit exception for links sitting inline in a sentence:
     their box is small but the surrounding text is the real target. */
  const inlineInText = t => {
    if (t.el.tagName !== 'A') return false;
    const cs = getComputedStyle(t.el);
    if (!/inline/.test(cs.display)) return false;
    const parent = t.el.parentElement;
    if (!parent) return false;
    const parentText = (parent.textContent || '').trim().length;
    return parentText > (t.text || '').length * 1.5 + 10;
  };
  /* WCAG 2.5.8 spacing exception: an undersized target passes if a 24x24 box
     centred on it does not intersect another target's box. */
  const intersects = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const violations = small.filter(t => {
    if (inlineInText(t)) return false;
    /* A checkbox or radio is a 16px box on purpose: its label is the real target. */
    if (t.el.matches('input[type="checkbox"], input[type="radio"]')) {
      const label = t.el.closest('label') ||
        (t.el.id ? document.querySelector('label[for="' + CSS.escape(t.el.id) + '"]') : null);
      if (label) {
        const lr = label.getBoundingClientRect();
        if (lr.width >= 24 && lr.height >= 24) return false;
      }
    }
    const cx = t.r.left + t.r.width / 2;
    const cy = t.r.top + t.r.height / 2;
    const box = { left: cx - 12, right: cx + 12, top: cy - 12, bottom: cy + 12 };
    return targets.some(o => o !== t && intersects(box, o.r));
  });
  out.targets = targets.length;
  out.small = small.length;
  out.inlineExempt = small.filter(inlineInText).length;
  out.smallViolations = violations.length;
  out.under44 = targets.filter(t => t.w < 44 || t.h < 44).length;
  const bySig = {};
  for (const t of violations) {
    const key = t.sig;
    bySig[key] = bySig[key] || { sig: key, count: 0, minW: 999, minH: 999, text: t.text };
    bySig[key].count += 1;
    bySig[key].minW = Math.min(bySig[key].minW, t.w);
    bySig[key].minH = Math.min(bySig[key].minH, t.h);
  }
  out.smallBySig = Object.values(bySig).sort((a, b) => b.count - a.count).slice(0, 10);

  /* --- 3. sticky / fixed occlusion ---------------------------------------- */
  const fixedBars = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 12 || r.width < 60) continue;
    fixedBars.push({ el, sig: describe(el), pos: cs.position, top: r.top, bottom: r.bottom, height: Math.round(r.height) });
  }
  out.fixedBars = fixedBars.map(b => ({ sig: b.sig, pos: b.pos, height: b.height, top: Math.round(b.top) }));

  /* Anchor targets must clear a sticky header, otherwise a deep link lands the
     heading underneath the bar. */
  const stickyTop = fixedBars.filter(b => b.pos === 'sticky' && b.top <= 2);
  if (stickyTop.length) {
    const barBottom = Math.max(...stickyTop.map(b => b.bottom));
    const heads = [...document.querySelectorAll('h1[id],h2[id],h3[id],section[id],[data-std]')].slice(0, 80);
    const tight = [];
    for (const h of heads) {
      const cs = getComputedStyle(h);
      const margin = parseFloat(cs.scrollMarginTop) || 0;
      if (margin < barBottom) tight.push({ sig: describe(h), margin: Math.round(margin) });
    }
    out.anchorBar = { barBottom: Math.round(barBottom), tight: tight.slice(0, 6), tightCount: tight.length };
  }

  /* At maximum scroll, how much of the final content sits under a fixed bar and
     can therefore never be read? Only elements actually inside the viewport at
     that scroll position count — anything still below the fold is not covered. */
  const maxScroll = Math.max(0, docEl.scrollHeight - vh);
  window.scrollTo(0, maxScroll);
  const atMax = Math.abs(window.scrollY - maxScroll) < 4;
  out.scrolledToMax = atMax;
  const bottomBars = fixedBars.filter(b => {
    const r = b.el.getBoundingClientRect();
    return r.bottom >= vh - 4 && r.top > vh / 2;
  });
  out.bottomBars = bottomBars.map(b => {
    const r = b.el.getBoundingClientRect();
    return { sig: b.sig, top: Math.round(r.top), height: Math.round(r.height) };
  });
  if (bottomBars.length) {
    const barTop = Math.min(...bottomBars.map(b => b.el.getBoundingClientRect().top));
    const leaves = [...document.querySelectorAll('body *')].filter(el =>
      el.children.length === 0 && (el.textContent || '').trim().length > 1 && visible(el) &&
      !bottomBars.some(b => b.el.contains(el)) && !bottomBars.some(b => b.el === el));
    let covered = 0;
    let worst = null;
    for (const el of leaves) {
      const r = el.getBoundingClientRect();
      /* inside the viewport, and its lower edge is behind the bar */
      if (r.top >= vh || r.bottom <= 0) continue;
      if (r.bottom > barTop + 1 && r.top < vh - 1) {
        covered += 1;
        const px = Math.round(Math.min(r.bottom, vh) - barTop);
        if (!worst || px > worst.px) worst = { sig: describe(el), px, text: textOf(el) };
      }
    }
    out.coveredAtBottom = { barTop: Math.round(barTop), covered, worst };
  }
  window.scrollTo(0, 0);

  /* --- 4. text scaling ----------------------------------------------------- */
  const meta = document.querySelector('meta[name="viewport"]');
  const content = meta ? (meta.getAttribute('content') || '') : '';
  out.viewportMeta = content;
  out.blocksZoom = /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i.test(content);

  const sample = [...document.querySelectorAll('body *')]
    .filter(el => el.children.length === 0 && (el.textContent || '').trim().length > 1 && visible(el))
    .slice(0, 300);
  const before = sample.map(el => getComputedStyle(el).fontSize);
  docEl.style.fontSize = '200%';
  const after = sample.map(el => getComputedStyle(el).fontSize);
  const locked = before.filter((size, i) => size === after[i]).length;
  out.textSample = sample.length;
  out.pxLocked = locked;
  out.pxLockedShare = sample.length ? Math.round((locked / sample.length) * 100) : 0;
  /* Reflow at 200% text: horizontal overflow and clipped text. */
  out.overflow200 = Math.max(0, docEl.scrollWidth - vw);
  const offenders200 = [];
  if (out.overflow200 > 1) {
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el) || offcanvas(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const over = Math.max(r.right - vw, -r.left);
      if (over > 1 && !scrollAncestor(el)) offenders200.push({ sig: describe(el), over: Math.round(over), w: Math.round(r.width), text: textOf(el) });
    }
    offenders200.sort((a, b) => b.over - a.over);
  }
  out.offenders200 = offenders200.slice(0, 6);
  /* Visually-hidden helpers (skip links, .sr-only) are clipped on purpose. */
  const srOnly = el => el.closest('.sr-only, .skip, [clip-path*="inset(50%)"], [hidden]') ||
    (() => { const cs = getComputedStyle(el); return parseFloat(cs.width) <= 2 && parseFloat(cs.height) <= 2; })();
  const clipped = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    if (!/(hidden|clip)/.test(cs.overflowX) && !/(hidden|clip)/.test(cs.overflowY)) continue;
    if (el.children.length) continue;
    if (!(el.textContent || '').trim()) continue;
    if (srOnly(el)) continue;
    if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
      clipped.push({ sig: describe(el), text: textOf(el), by: el.scrollHeight - el.clientHeight });
    }
  }
  out.clipped200 = clipped.slice(0, 8);
  out.clipped200Count = clipped.length;
  docEl.style.fontSize = '';
  document.documentElement.style.scrollBehavior = prevBehaviour;

  /* iOS zooms the page when a field smaller than 16px receives focus. */
  const fields = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')].filter(visible);
  const tinyFields = fields.map(el => ({ sig: describe(el), size: parseFloat(getComputedStyle(el).fontSize), type: el.type || el.tagName }))
    .filter(f => f.size < 16);
  out.fields = fields.length;
  out.tinyFields = tinyFields.slice(0, 8);
  out.tinyFieldCount = tinyFields.length;
  /* Only text inputs need inputmode: a type=number field and a <select> already
     raise the right keypad, so counting them here produced false findings. */
  out.numericNoInputMode = fields.filter(el => {
    const type = (el.type || '').toLowerCase();
    if (type !== 'text' && type !== 'search') return false;
    return !el.getAttribute('inputmode') && /amount|materiality|risk|percent|rate|value|sample|size/i.test(el.name || el.id || '');
  }).length;

  /* --- 5. field geometry --------------------------------------------------- */
  /* Checkboxes and radios are 16px boxes by design; their label is the target. */
  const geo = fields
    .filter(el => !['checkbox', 'radio', 'file', 'range', 'color'].includes((el.type || '').toLowerCase()))
    .map(el => {
      const r = el.getBoundingClientRect();
      return { sig: describe(el), w: Math.round(r.width), h: Math.round(r.height), size: parseFloat(getComputedStyle(el).fontSize) };
    });
  out.narrowFields = geo.filter(g => g.w < 80 || g.h < 24).slice(0, 8);
  out.narrowFieldCount = geo.filter(g => g.w < 80 || g.h < 24).length;
  /* Small checkboxes still need a label that is itself a comfortable target. */
  out.smallCheckboxLabels = [...document.querySelectorAll('input[type="checkbox"], input[type="radio"]')]
    .filter(visible)
    .filter(el => {
      const label = el.closest('label') || (el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null);
      if (!label) return true;
      const r = label.getBoundingClientRect();
      return r.width < 24 || r.height < 24;
    }).length;

  return out;
};

const OPEN_DRAWER = () => {
  const btn = document.getElementById('menu') || document.querySelector('[aria-controls="rail"], [aria-haspopup="dialog"]');
  if (!btn) return { exists: false };
  btn.click();
  return { exists: true };
};

const DRAWER_STATE = () => {
  const rail = document.getElementById('rail');
  const btn = document.getElementById('menu');
  if (!rail) return { rail: false };
  const cs = getComputedStyle(rail);
  const r = rail.getBoundingClientRect();
  const links = [...rail.querySelectorAll('a[href], button')].filter(el => {
    const rect = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && st.visibility !== 'hidden';
  });
  const offscreenLinks = links.filter(el => {
    const rect = el.getBoundingClientRect();
    return rect.top < r.top - 1 || rect.bottom > r.bottom + 1;
  }).length;
  return {
    rail: true,
    open: rail.classList.contains('open') || cs.transform !== 'none' && cs.visibility !== 'hidden' || (r.width > 0 && r.left >= -1 && r.right <= window.innerWidth + 1 && cs.position === 'fixed'),
    rect: { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) },
    vw: window.innerWidth,
    overflowsRight: r.right > window.innerWidth + 2,
    overflowsLeft: r.left < -2,
    anchorInlineStart: cs.insetInlineStart || cs.insetInlineEnd || null,
    scrollable: /(auto|scroll)/.test(cs.overflowY) && rail.scrollHeight > rail.clientHeight + 1,
    needsScroll: rail.scrollHeight > r.height + 1,
    links: links.length,
    offscreenLinks,
    smallLinks: links.filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width < 24 || rect.height < 24;
    }).length,
    focusInside: rail.contains(document.activeElement),
    focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
    expanded: btn ? btn.getAttribute('aria-expanded') : null,
    bodyOverflow: getComputedStyle(document.body).overflow,
    docOverflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
  };
};

/* ---------------------------------------------------------------- the probe */

async function probe(browser, origin, locale, route, width) {
  const height = HEIGHT[width] || Math.round(width * 2.1);
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 160)));
  await page.goto(origin + route, { waitUntil: 'load', timeout: 45000 });
  await page.waitForTimeout(350);

  const m = await page.evaluate(MEASURE, { width });

  /* 1. horizontal scroll */
  if (m.overflowX > 1) {
    add('ERROR', 'page-hscroll', locale, route, width,
      'The page scrolls horizontally by ' + m.overflowX + 'px (scrollWidth ' + m.scrollWidth + ' vs viewport ' + m.vw + '); ' +
      m.offenderCount + ' element(s) stick out, widest: ' +
      m.offenders.slice(0, 3).map(o => o.sig + ' +' + o.over + 'px («' + o.text + '»)').join(' | '),
      'Constrain the offending block (max-width:100%, overflow-wrap:anywhere) or wrap wide tables in a scrolling container.');
  }

  /* 2. tap targets */
  if (m.smallViolations > 0) {
    const level = m.smallViolations >= 3 ? 'MAJOR' : 'MINOR';
    add(level, 'tap-targets', locale, route, width,
      m.smallViolations + ' of ' + m.targets + ' interactive elements are smaller than 24x24px with no spacing exemption (WCAG 2.2 AA 2.5.8): ' +
      m.smallBySig.slice(0, 4).map(s => s.sig + ' ' + s.minW + 'x' + s.minH + ' ×' + s.count).join(', ') +
      '; a further ' + m.under44 + ' are below 44x44.',
      'Give small inline links and icon buttons min-width/min-height 24px (44px preferred) with padding, not font-size tricks.');
  }

  /* 3. sticky occlusion */
  if (m.coveredAtBottom && m.coveredAtBottom.covered > 0) {
    add('ERROR', 'fixed-covers-content', locale, route, width,
      m.coveredAtBottom.covered + ' content element(s) stay under a fixed bottom bar at maximum scroll (bar top ' +
      m.coveredAtBottom.barTop + 'px, worst: ' + (m.coveredAtBottom.worst ? m.coveredAtBottom.worst.sig + ' «' + m.coveredAtBottom.worst.text + '» hidden ' + m.coveredAtBottom.worst.px + 'px' : 'n/a') + ')',
      'Add bottom padding to the scroll container equal to the bar height (+ safe-area inset) so the last line can clear it.');
  }
  if (m.anchorBar && m.anchorBar.tightCount > 0) {
    add('MAJOR', 'anchor-under-header', locale, route, width,
      m.anchorBar.tightCount + ' anchor targets have scroll-margin-top below the sticky header height (' + m.anchorBar.barBottom + 'px): ' +
      m.anchorBar.tight.slice(0, 4).map(t => t.sig + ' ' + t.margin + 'px').join(', '),
      'Set scroll-margin-top >= header height on anchor targets.');
  }

  /* 4. text scaling */
  if (m.blocksZoom) {
    add('ERROR', 'zoom-blocked', locale, route, width,
      'Viewport meta blocks pinch zoom: content="' + m.viewportMeta + '"',
      'Drop user-scalable=no / maximum-scale=1 (WCAG 1.4.4).');
  }
  if (m.overflow200 > 1) {
    add('MAJOR', 'reflow-200', locale, route, width,
      'At 200% text the page overflows horizontally by ' + m.overflow200 + 'px.',
      'Size containers in relative units and let text wrap at 320px/200%.');
  }
  if (m.clipped200Count > 0) {
    add('MAJOR', 'clipped-200', locale, route, width,
      m.clipped200Count + ' text element(s) are clipped when text is doubled: ' +
      m.clipped200.slice(0, 3).map(c => c.sig + ' («' + c.text + '», +' + c.by + 'px)').join(' | '),
      'Avoid fixed heights on text containers; allow them to grow.');
  }
  if (m.tinyFieldCount > 0) {
    add('MAJOR', 'input-zoom', locale, route, width,
      m.tinyFieldCount + ' of ' + m.fields + ' form fields are below 16px (iOS zooms the whole page on focus): ' +
      m.tinyFields.slice(0, 4).map(f => f.sig + ' ' + f.size + 'px').join(', '),
      'Set font-size:16px (or max(16px,1rem)) on inputs at phone widths.');
  }
  if (m.numericNoInputMode > 0) {
    add('MINOR', 'numeric-inputmode', locale, route, width,
      m.numericNoInputMode + ' numeric-looking field(s) use type=text without inputmode, so phones show a full keyboard.',
      'Add inputmode="decimal" to numeric text fields.');
  }

  /* 5. field geometry */
  if (m.narrowFieldCount > 0) {
    add('MAJOR', 'narrow-fields', locale, route, width,
      m.narrowFieldCount + ' field(s) are narrower than 80px or shorter than 24px: ' +
      m.narrowFields.slice(0, 4).map(f => f.sig + ' ' + f.w + 'x' + f.h).join(', '),
      'Let number inputs take the full row width at phone widths.');
  }

  /* 6. calculator actually works at this width */
  if (/calculators/.test(route)) {
    const calc = await page.evaluate(() => {
      const scope = document.querySelector('#view-materiality, [id*="materiality"]') || document;
      const inputs = [...scope.querySelectorAll('input[type="number"], input[inputmode], input')]
        .filter(el => el.getBoundingClientRect().width > 0)
        .slice(0, 3);
      return { inputs: inputs.length };
    });
    if (calc.inputs >= 2) {
      const handle = await page.$('#view-materiality input, [id*="materiality"] input');
      if (handle) {
        await handle.click();
        await handle.fill('1000000');
        await page.waitForTimeout(200);
        const result = await page.evaluate(() => {
          const nodes = [...document.querySelectorAll('[id*="result"], .calc-result, output, [aria-live]')]
            .filter(el => el.getBoundingClientRect().width > 0 && (el.textContent || '').trim().length > 0);
          const el = nodes[0];
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 60), right: Math.round(r.right), vw: window.innerWidth, visible: r.top >= 0 && r.top < window.innerHeight };
        });
        if (!result) {
          add('MAJOR', 'calc-no-result', locale, route, width, 'Typing into the materiality calculator produced no visible result element at ' + width + 'px.', 'Render the result in a live region that stays in view.');
        } else if (result.right > result.vw + 1) {
          add('MAJOR', 'calc-result-offscreen', locale, route, width, 'Calculator result extends past the viewport (right ' + result.right + ' > ' + result.vw + ').', 'Let the result block wrap inside the viewport.');
        }
      }
    }
  }

  /* 7. drawer */
  if (route === '/' && width === 390) {
    const opened = await page.evaluate(OPEN_DRAWER);
    /* Let the slide-in transition finish before measuring its geometry. */
    await page.waitForTimeout(600);
    if (opened.exists) {
      await page.waitForTimeout(400);
      const state = await page.evaluate(DRAWER_STATE);
      if (!state.open) {
        add('MAJOR', 'drawer-not-open', locale, route, width, 'Tapping the sections button did not open the drawer (aria-expanded ' + state.expanded + ').', 'Open the drawer on tap.');
      } else {
        if (state.overflowsRight || state.overflowsLeft) {
          add('ERROR', 'drawer-offscreen', locale, route, width,
            'Open drawer sits outside the viewport: left ' + state.rect.left + ', right ' + state.rect.right + ', width ' + state.rect.width + ' vs viewport ' + state.vw + '.',
            'Size the drawer to 100% of the viewport width (max-width:100vw) and anchor it to the inline start.');
        }
        if (state.needsScroll && !state.scrollable) {
          add('ERROR', 'drawer-unscrollable', locale, route, width,
            state.offscreenLinks + ' of ' + state.links + ' drawer links sit outside its ' + state.rect.height + 'px box and the drawer cannot scroll.',
            'Give the drawer overflow-y:auto and max-height:100dvh.');
        }
        if (state.smallLinks > 0) {
          add('MAJOR', 'drawer-small-links', locale, route, width, state.smallLinks + ' drawer links are under 24px tall.', 'Increase drawer link padding.');
        }
        if (!state.focusInside) {
          add('MINOR', 'drawer-focus', locale, route, width, 'Focus stayed on ' + state.focus + ' after opening the drawer.', 'Move focus into the drawer.');
        }
        if (state.docOverflow > 1) {
          add('MAJOR', 'drawer-hscroll', locale, route, width, 'The page scrolls horizontally by ' + state.docOverflow + 'px while the drawer is open.', 'Keep the open drawer inside the viewport width.');
        }
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      const closed = await page.evaluate(() => {
        const rail = document.getElementById('rail');
        const btn = document.getElementById('menu');
        return { open: rail ? rail.classList.contains('open') : false, expanded: btn ? btn.getAttribute('aria-expanded') : null };
      });
      if (closed.open || closed.expanded === 'true') {
        add('MAJOR', 'drawer-no-escape', locale, route, width, 'Escape left the drawer open (aria-expanded ' + closed.expanded + ').', 'Close the drawer on Escape.');
      }
    }
  }

  if (errors.length) {
    add('MAJOR', 'console-errors', locale, route, width, 'Page errors at ' + width + 'px: ' + errors.slice(0, 3).join(' | '), 'Fix the thrown error; it can abort the wiring after it.');
  }

  await ctx.close();
  return {
    targets: m.targets, small: m.small, violations: m.smallViolations, under44: m.under44,
    inlineExempt: m.inlineExempt, checkboxUnlabelled: m.smallCheckboxLabels,
    clipped200Count: m.clipped200Count, overflow200: m.overflow200, offenders200: m.offenders200,
    smallBySig: m.smallBySig, narrowFieldCount: m.narrowFieldCount, numericNoInputMode: m.numericNoInputMode,
    fixedBars: m.fixedBars,
    overflowX: m.overflowX, pxLockedShare: m.pxLockedShare, tinyFields: m.tinyFieldCount,
    covered: m.coveredAtBottom ? m.coveredAtBottom.covered : 0
  };
}

/* --------------------------------------------------------------------- main */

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
      for (const width of widths) {
        try {
          const stats = await probe(browser, origins[locale], locale, route, width);
          summary.push({ locale, route, width, ...stats });
        } catch (e) {
          add('ERROR', 'probe-failed', locale, route, width, 'Probe did not complete: ' + String(e.message).slice(0, 200), 'Re-run; the route may not render at this width.');
        }
      }
    }
  }
  await browser.close();
  for (const s of servers) s.close();

  const rank = { ERROR: 0, MAJOR: 1, MINOR: 2 };
  findings.sort((a, b) => rank[a.level] - rank[b.level] || a.id.localeCompare(b.id));

  if (asJson) {
    console.log(JSON.stringify({ origins, routes, widths, summary, findings }, null, 2));
  } else {
    console.log('Mobile audit — ' + (local ? 'local trees' : 'live') + ' — ' + locales.join(', ') + ' — widths ' + widths.join('/') + ' — routes ' + routes.join(' '));
    for (const s of summary) {
      console.log('  ' + s.locale + ' ' + s.width + 'px ' + s.route + ': ' + s.targets + ' targets, ' + s.violations + ' undersized, ' + s.overflowX + 'px hscroll, ' + s.pxLockedShare + '% px-locked text, ' + s.tinyFields + ' tiny fields, ' + s.covered + ' covered');
    }
    console.log('');
    if (!findings.length) console.log('No mobile findings.');
    for (const f of findings) {
      console.log('[' + f.level + '] ' + f.id + ' — ' + f.locale + ' ' + f.route + ' @' + f.width + 'px');
      console.log('   ' + f.detail);
      console.log('   fix: ' + f.fix);
    }
    const counts = findings.reduce((m, f) => (m[f.level] = (m[f.level] || 0) + 1, m), {});
    console.log('\nTotals: ' + (counts.ERROR || 0) + ' error, ' + (counts.MAJOR || 0) + ' major, ' + (counts.MINOR || 0) + ' minor');
  }
  process.exit(findings.some(f => f.level === 'ERROR') ? 1 : 0);
})();
