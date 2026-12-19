#!/usr/bin/env node
'use strict';
/*
 * Fresh rendered-DOM re-verification of the live site, both origins, at a
 * desktop and a 390px viewport, over every route in both sitemaps.
 *
 *   node tools/reverify-live.js --json reports/reverify-live.json --md reports/reverify-live.md
 *   node tools/reverify-live.js --viewports desktop --routes "/,/learn/"
 *   node tools/reverify-live.js --baseline reports/live-gate-sitemap.json
 *
 * What it adds over tools/audit-live.js (which it re-uses rather than
 * duplicates):
 *   - console errors / uncaught page errors / failed child requests per route
 *   - horizontal overflow at 390px (scrollWidth - clientWidth, plus offenders)
 *   - the same DOM is collected at two viewports, not one
 *   - AR/EN structural signature + text ratio per route
 *   - verdicts against a previous finding set: closed / open / regressed
 *
 * Re-used verbatim: discoverRoutes + PAGE_COLLECTOR (tools/audit-live.js) and
 * linkFindings / controlFindings / countFindings (tools/live/checks.js), so a
 * finding here is the same shape as the §14 baseline and can be diffed by key.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const model = require('./live/model');
const checks = require('./live/checks');
const audit = require('./audit-live');

const ORIGINS = audit.ORIGINS;
const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

const VIEWPORTS = {
  desktop: { name: 'desktop', width: 1280, height: 800, isMobile: false, hasTouch: false },
  mobile: { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true }
};

/* Runs inside the page alongside PAGE_COLLECTOR. Overflow is measured on
 * documentElement (the scroller) and only bounds offenders that actually poke
 * outside the viewport; a 1px tolerance absorbs sub-pixel rounding. */
const DOM_PROBE = function probe() {
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const vw = window.innerWidth;
  const doc = document.documentElement;
  const overflowPx = Math.max(0, doc.scrollWidth - doc.clientWidth);
  const offenders = [];
  if (overflowPx > 1) {
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const over = Math.max(r.right - vw, -r.left);
      if (over <= 1) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      offenders.push({
        tag: el.tagName.toLowerCase(),
        id: el.id || '',
        cls: clean(el.getAttribute('class')).slice(0, 70),
        over: Math.round(over),
        w: Math.round(r.width),
        text: clean(el.textContent).slice(0, 50)
      });
    }
    offenders.sort((a, b) => b.over - a.over);
  }
  const sig = {
    h1: document.querySelectorAll('h1').length,
    h2: document.querySelectorAll('h2').length,
    h3: document.querySelectorAll('h3').length,
    sections: document.querySelectorAll('section').length,
    articles: document.querySelectorAll('article').length,
    details: document.querySelectorAll('details').length,
    tables: document.querySelectorAll('table').length,
    controls: document.querySelectorAll('button, input, select, textarea').length,
    links: document.querySelectorAll('a[href]').length,
    scripts: document.querySelectorAll('script[src]').length
  };
  const dir = doc.getAttribute('dir') || getComputedStyle(document.body).direction || '';
  return {
    overflowPx: Math.round(overflowPx),
    offenders: offenders.slice(0, 8),
    offendersTotal: offenders.length,
    sig,
    dir,
    lang: doc.getAttribute('lang') || '',
    viewportWidth: vw
  };
};

function launchBrowser() {
  let chromium;
  try { ({ chromium } = require(PLAYWRIGHT)); } catch (e) {
    throw new Error('Playwright is not available at ' + PLAYWRIGHT + ': ' + e.message);
  }
  const executablePath = CHROME_CANDIDATES.find(p => { try { return fs.existsSync(p); } catch (e) { return false; } });
  return chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
}

/* Collect every id rendered in the page and in any same-origin frame it embeds.
 * /library/ renders its content inside an iframe, so an anchor that resolves
 * there is not present in the main document. */
async function collectIdsAcrossFrames(page) {
  const ids = new Set();
  for (const frame of page.frames()) {
    try {
      const list = await frame.evaluate(() => Array.from(document.querySelectorAll('[id]')).map(e => e.id));
      for (const id of list) ids.add(id);
    } catch (e) { /* detached or cross-origin frame: ignore */ }
  }
  return ids;
}

/* Prove or disprove candidate dead anchors in the rendered DOM: open each
 * target page WITH the hash (a JS hash handler can render rows that the
 * landing DOM does not contain) and accept the anchor when the id is rendered
 * in the page or any frame. One representative load per target page reveals
 * hash-driven renderers; any candidate still missing is re-tried with its own
 * hash individually. A load that fails is recorded as unverified, never dead. */
async function verifyAnchors(candidates, options) {
  const opts = options || {};
  const settled = Math.max(1500, opts.settle || 800);
  const grouped = new Map();
  for (const c of candidates) {
    const k = c.locale + '|' + c.path;
    if (!grouped.has(k)) grouped.set(k, []);
    if (!grouped.get(k).some(x => x.anchor === c.anchor)) grouped.get(k).push(c);
  }
  const resolved = new Set();
  const unverified = new Set();
  const pages = [];
  if (!grouped.size) return { resolved, unverified, pages };
  const browser = await launchBrowser();
  try {
    for (const [k, anchors] of grouped) {
      const locale = k.slice(0, k.indexOf('|'));
      const routePath = k.slice(k.indexOf('|') + 1);
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      let failed = false;
      const before = resolved.size;
      try {
        await page.goto(ORIGINS[locale] + routePath + '#' + (anchors[0].hash || anchors[0].anchor), { waitUntil: 'load', timeout: 45000 });
        await page.waitForTimeout(settled);
        const ids = await collectIdsAcrossFrames(page);
        for (const c of anchors) {
          if (ids.has(c.anchor)) resolved.add(locale + '|' + routePath + '|' + c.anchor);
        }
        for (const c of anchors) {
          const key = locale + '|' + routePath + '|' + c.anchor;
          if (resolved.has(key)) continue;
          try {
            await page.goto(ORIGINS[locale] + routePath + '#' + (c.hash || c.anchor), { waitUntil: 'load', timeout: 45000 });
            await page.waitForTimeout(Math.max(800, opts.settle || 800));
            const ids2 = await collectIdsAcrossFrames(page);
            if (ids2.has(c.anchor)) resolved.add(key);
          } catch (e) { failed = true; unverified.add(key); }
        }
      } catch (e) {
        failed = true;
        for (const c of anchors) unverified.add(locale + '|' + routePath + '|' + c.anchor);
      }
      await context.close();
      pages.push({ locale, path: routePath, anchors: anchors.length, resolved: resolved.size - before, failed });
    }
  } finally {
    await browser.close();
  }
  return { resolved, unverified, pages };
}

/* Parallel pages inside one browser, each with its own event listeners. The
 * listeners must be attached before goto or the first console error is lost. */
async function collect(browser, routes, viewport, options) {
  const settle = Number.isFinite(options.settle) ? options.settle : 450;
  const concurrency = Math.max(1, Math.min(8, options.concurrency || 5));
  const snapshots = [];
  const runtime = [];
  for (const locale of ['ar', 'en']) {
    const context = await browser.newContext({
      locale: locale === 'ar' ? 'ar-SA' : 'en-GB',
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: !!viewport.isMobile,
      hasTouch: !!viewport.hasTouch,
      deviceScaleFactor: 1
    });
    let cursor = 0;
    async function worker() {
      const page = await context.newPage();
      page.setDefaultTimeout(30000);
      while (cursor < routes.length) {
        const route = routes[cursor++];
        const url = ORIGINS[locale] + route;
        const consoleErrors = [];
        const pageErrors = [];
        const failedRequests = [];
        const badResponses = [];
        const onConsole = msg => {
          if (msg.type() !== 'error') return;
          if (consoleErrors.length < 12) consoleErrors.push(String(msg.text()).replace(/\s+/g, ' ').slice(0, 300));
        };
        const onPageerror = err => {
          if (pageErrors.length < 12) pageErrors.push(String(err && err.message ? err.message : err).replace(/\s+/g, ' ').slice(0, 300));
        };
        const onRequestFailed = req => {
          const failure = req.failure();
          const reason = failure && failure.errorText ? failure.errorText : 'failed';
          if (/ERR_ABORTED/i.test(reason)) return; /* navigation away cancels; not a page defect */
          if (failedRequests.length < 12) failedRequests.push({ url: req.url().slice(0, 240), reason });
        };
        const onResponse = res => {
          const status = res.status();
          if (status >= 400 && badResponses.length < 12) badResponses.push({ url: res.url().slice(0, 240), status });
        };
        page.on('console', onConsole);
        page.on('pageerror', onPageerror);
        page.on('requestfailed', onRequestFailed);
        page.on('response', onResponse);
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
          await page.waitForTimeout(settle);
          const snap = await page.evaluate(audit.PAGE_COLLECTOR);
          const probe = await page.evaluate(DOM_PROBE);
          snapshots.push(Object.assign({ locale, route, url, viewport: viewport.name }, snap, { probe }));
          runtime.push({ locale, route, viewport: viewport.name, consoleErrors, pageErrors, failedRequests, badResponses });
        } catch (error) {
          snapshots.push({ locale, route, url, viewport: viewport.name, error: error.message, ids: [], links: [], controls: [], measured: {}, claims: [], scripts: [], probe: null });
          runtime.push({ locale, route, viewport: viewport.name, consoleErrors, pageErrors, failedRequests, badResponses, navError: error.message });
        } finally {
          page.off('console', onConsole);
          page.off('pageerror', onPageerror);
          page.off('requestfailed', onRequestFailed);
          page.off('response', onResponse);
        }
      }
      await page.close();
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, routes.length) }, worker));
    await context.close();
  }
  return { snapshots, runtime };
}

/* ------------------------------------------------------------- findings */

function runtimeFindings(runtime, details) {
  const out = [];
  const group = new Map();
  const add = (kind, locale, route, viewport, message, extra) => {
    const key = kind + '|' + locale + '|' + viewport + '|' + message;
    if (!group.has(key)) group.set(key, { kind, locale, route, viewport, message, routes: [route], count: 1, extra: extra || null });
    else { const g = group.get(key); g.count += 1; if (g.routes.length < 6 && !g.routes.includes(route)) g.routes.push(route); }
  };
  for (const r of runtime) {
    if (r.navError) add('navigation', r.locale, r.route, r.viewport, r.navError);
    for (const m of r.consoleErrors || []) add('console', r.locale, r.route, r.viewport, m);
    for (const m of r.pageErrors || []) add('pageerror', r.locale, r.route, r.viewport, m);
    for (const f of r.failedRequests || []) add('requestfailed', r.locale, r.route, r.viewport, f.reason + ' ' + f.url);
    for (const b of r.badResponses || []) add('http-error', r.locale, r.route, r.viewport, b.status + ' ' + b.url);
  }
  for (const g of group.values()) {
    const area = g.kind === 'console' || g.kind === 'pageerror' ? 'links' : 'links';
    out.push(model.finding({
      area: 'parity',
      id: 'runtime/' + g.kind,
      severity: g.kind === 'pageerror' || g.kind === 'console' ? 'major' : 'minor',
      title: g.count + ' route(s) [' + g.locale + '/' + g.viewport + '] ' + g.kind + ': ' + g.message,
      evidence: 'routes: ' + g.routes.join(', ') + (g.count > g.routes.length ? ' (+' + (g.count - g.routes.length) + ' more)' : ''),
      where: ORIGINS[g.locale] + g.route,
      impact: 'A script error or a failed asset leaves interactive parts of the page broken.',
      fix: 'Fix the throwing script or the failing asset in the live tree.'
    }));
  }
  return out;
}

function overflowFindings(snapshots) {
  const out = [];
  for (const snap of snapshots) {
    if (!snap.probe) continue;
    if (snap.probe.overflowPx > 1) {
      const top = snap.probe.offenders.slice(0, 3).map(o => o.tag + (o.id ? '#' + o.id : '') + (o.cls ? '.' + o.cls.split(' ')[0] : '') + ' +' + o.over + 'px').join('; ');
      out.push(model.finding({
        area: 'parity',
        id: 'layout/horizontal-overflow',
        severity: snap.probe.overflowPx > 40 ? 'major' : 'minor',
        title: 'horizontal overflow of ' + snap.probe.overflowPx + 'px on ' + snap.route + ' [' + snap.locale + '/' + snap.viewport + ']',
        evidence: (snap.probe.offendersTotal || 0) + ' element(s) outside the viewport; widest: ' + (top || 'unknown'),
        where: snap.url,
        impact: 'The page scrolls sideways, which in Arabic RTL also shifts the reading start off-screen.',
        fix: 'Constrain the offending element (max-width:100%, overflow-wrap) inside the content column.'
      }));
    }
  }
  return out;
}

/* Anchor families that are rendered by JS or only exist after a filter state:
 * reported separately, never as a bare dead anchor. */
const ANCHOR_FAMILIES = [
  [/^std-row-/, 'std-row-*'],
  [/^std-/, 'std-* page/family ids'],
  [/^rev-?R/i, 'rev-R*'],
  [/^map-/, 'map-*'],
  [/^m\d+(\b|-)/, 'library frame ids (m<N>..)'],
  [/^ux-ref-/, 'library cross-reference ids'],
  [/^intro$|^toc\b/, 'library intro/toc ids']
];

function anchorFamily(anchor) {
  for (const [re, name] of ANCHOR_FAMILIES) if (re.test(anchor || '')) return name;
  return 'other';
}

/* Structural parity per route: heading/section/control signature + text ratio.
 * A route present in one sitemap and not the other is reported first. */
function parityFindings(snapshots) {
  const out = [];
  const byRoute = new Map();
  for (const snap of snapshots) {
    if (!snap.probe) continue;
    const key = snap.viewport + '|' + snap.route;
    if (!byRoute.has(key)) byRoute.set(key, {});
    byRoute.get(key)[snap.locale] = snap;
  }
  for (const [key, pair] of byRoute) {
    const viewport = key.split('|')[0];
    const route = key.slice(viewport.length + 1);
    const a = pair.ar, b = pair.en;
    if (!a || !b) {
      out.push(model.finding({
        area: 'parity', id: 'structure/route-missing', severity: 'major',
        title: 'route ' + route + ' was collected in only one locale [' + (a ? 'ar' : 'en') + '/' + viewport + ']',
        evidence: a ? 'ar rendered ' + a.url : 'en rendered ' + b.url,
        where: (a || b).url,
        impact: 'One language has no page where the other does.',
        fix: 'Publish the missing locale page or remove the sitemap entry.'
      }));
      continue;
    }
    for (const k of ['h1', 'h2', 'h3', 'sections', 'articles', 'details', 'tables', 'controls']) {
      if (a.probe.sig[k] !== b.probe.sig[k]) {
        out.push(model.finding({
          area: 'parity', id: 'structure/' + k, severity: 'minor',
          title: route + ' [' + viewport + ']: ' + k + ' count differs ar ' + a.probe.sig[k] + ' vs en ' + b.probe.sig[k],
          evidence: 'ar ' + a.url + ' vs en ' + b.url,
          where: a.url,
          impact: 'The two languages do not present the same structure, so one locale is missing or has extra content.',
          fix: 'Bring the thinner locale page to the same structure.'
        }));
      }
    }
    const shorter = Math.min(a.textLength || 0, b.textLength || 0);
    const longer = Math.max(a.textLength || 0, b.textLength || 0);
    if (longer > 300 && shorter / longer < 0.7) {
      out.push(model.finding({
        area: 'parity', id: 'structure/text-ratio', severity: 'minor',
        title: route + ' [' + viewport + ']: Arabic carries ' + Math.round((a.textLength / b.textLength) * 100) + '% of the English text volume',
        evidence: 'ar ' + a.textLength + ' chars vs en ' + b.textLength + ' chars',
        where: a.url,
        impact: 'Learners reading Arabic get materially less of the lesson on this route.',
        fix: 'Restore the missing Arabic sections from the verified live base rather than retranslating.'
      }));
    }
  }
  return out;
}

/* ------------------------------------------------------------ verdicts */

function normKey(finding) {
  const title = String(finding.title || '')
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .trim();
  const where = String(finding.where || '')
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/\?[^:]*/, '')
    .replace(/:(\d+)$/, ':$1')
    .replace(/#.*$/, '')
    .trim();
  return [finding.area, finding.id, title, where].join('|');
}

function compareBaseline(baseline, fresh) {
  const freshByKey = new Map();
  for (const f of fresh) {
    const k = normKey(f);
    if (!freshByKey.has(k)) freshByKey.set(k, []);
    freshByKey.get(k).push(f);
  }
  const verdicts = [];
  const matched = new Set();
  for (const base of baseline) {
    const k = normKey(base);
    const hits = freshByKey.get(k) || [];
    matched.add(k);
    verdicts.push({
      area: base.area, id: base.id, severity: base.severity, title: base.title, where: base.where,
      verdict: hits.length ? 'still open' : 'closed',
      freshEvidence: hits.length ? hits.map(h => h.title + ' — ' + h.where).join(' || ') : '',
      baselineEvidence: base.evidence
    });
  }
  for (const [k, hits] of freshByKey) {
    if (matched.has(k)) continue;
    for (const h of hits) verdicts.push({ area: h.area, id: h.id, severity: h.severity, title: h.title, where: h.where, verdict: 'new', freshEvidence: h.evidence, baselineEvidence: '' });
  }
  return verdicts;
}

function renderMarkdown(report) {
  const lines = [];
  lines.push('# Fresh rendered-DOM re-verification');
  lines.push('');
  lines.push('Generated ' + report.generated + ' — `node tools/reverify-live.js`.');
  lines.push('');
  lines.push('| | |');
  lines.push('|---|---|');
  lines.push('| Routes | ' + report.routes.length + ' per locale (both sitemaps) |');
  lines.push('| Viewports | ' + report.viewports.map(v => v.name + ' ' + v.width + '×' + v.height).join(', ') + ' |');
  lines.push('| Page loads | ' + report.pageLoads.total + ' (' + report.pageLoads.ok + ' ok, ' + report.pageLoads.failed + ' failed) |');
  lines.push('| Runtime findings | ' + report.runtimeSummary.routeHits + ' route-hit(s) → ' + report.findings.filter(f => f.id.startsWith('runtime/')).length + ' grouped |');
  lines.push('');
  if (report.runtimeSummary.items.length) {
    lines.push('## Console / page errors and failed requests');
    lines.push('');
    lines.push('| Kind | Routes | Viewport | Message | Example route |');
    lines.push('|---|---|---|---|---|');
    for (const it of report.runtimeSummary.items) {
      lines.push('| ' + it.kind + ' | ' + it.count + ' [' + it.locale + '] | ' + it.viewport + ' | ' + String(it.message).replace(/\|/g, '\\|').slice(0, 140) + ' | ' + it.route + ' |');
    }
    lines.push('');
  } else {
    lines.push('No console errors, page errors, failed requests or HTTP ≥400 responses were observed on any collected route.');
    lines.push('');
  }
  lines.push('## Horizontal overflow (measured at each viewport)');
  lines.push('');
  lines.push('| Viewport | Routes with overflow | Worst |');
  lines.push('|---|---|---|');
  for (const v of report.overflow) {
    lines.push('| ' + v.viewport + ' | ' + v.routes + ' of ' + v.total + ' | ' + (v.worst ? v.worst.route + ' [' + v.worst.locale + '] +' + v.worst.px + 'px — ' + v.worst.note : 'none') + ' |');
  }
  lines.push('');
  if (report.overflowList.length) {
    lines.push('| Route | Locale | Viewport | px | Offender |');
    lines.push('|---|---|---|---|---|');
    for (const o of report.overflowList.slice(0, 40)) lines.push('| ' + o.route + ' | ' + o.locale + ' | ' + o.viewport + ' | ' + o.px + ' | ' + String(o.note).replace(/\|/g, '\\|').slice(0, 100) + ' |');
    lines.push('');
  }
  lines.push('## Rendered anchors');
  lines.push('');
  for (const a of report.anchors) {
    lines.push('- ' + a.label + ': ' + a.value);
  }
  lines.push('');
  lines.push('## Findings summary');
  lines.push('');
  lines.push('| Area | Findings |');
  lines.push('|---|---|');
  for (const [area, n] of Object.entries(report.areaCounts)) lines.push('| ' + area + ' | ' + n + ' |');
  lines.push('');
  if (report.findings.length) {
    lines.push('| Severity | Area | Title | Evidence |');
    lines.push('|---|---|---|---|');
    for (const f of report.findings) lines.push('| ' + f.severity + ' | ' + f.area + ' | ' + String(f.title).replace(/\|/g, '\\|').slice(0, 160) + ' | ' + String(f.evidence).replace(/\|/g, '\\|').slice(0, 200) + ' |');
    lines.push('');
  }
  if (report.verdicts) {
    lines.push('## Verdicts against ' + report.baselineName);
    lines.push('');
    lines.push('Baseline findings: ' + report.verdicts.length + ' (one entry per baseline finding + new findings)');
    lines.push('');
    const counts = {};
    for (const v of report.verdicts) counts[v.verdict] = (counts[v.verdict] || 0) + 1;
    lines.push('| Verdict | Count |');
    lines.push('|---|---|');
    for (const [k, n] of Object.entries(counts)) lines.push('| ' + k + ' | ' + n + ' |');
    lines.push('');
    lines.push('| # | Severity | Area | Baseline title | Verdict | Fresh evidence |');
    lines.push('|---|---|---|---|---|---|');
    report.verdicts.forEach((v, i) => {
      lines.push('| ' + (i + 1) + ' | ' + v.severity + ' | ' + v.area + ' | ' + String(v.title).replace(/\|/g, '\\|').slice(0, 120) + ' | ' + v.verdict + ' | ' + String(v.freshEvidence || '').replace(/\|/g, '\\|').slice(0, 160) + ' |');
    });
    lines.push('');
  }
  return lines.join('\n') + '\n';
}

/* ----------------------------------------------------------------- main */

function parseArgs(argv) {
  const opts = {
    json: 'reports/reverify-live.json', md: 'reports/reverify-live.md', routes: null, sitemap: false,
    settle: 450, concurrency: 5, viewports: ['desktop', 'mobile'], baseline: null, quiet: false, routesLimit: 0
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i], next = () => argv[++i];
    if (a === '--json') opts.json = next();
    else if (a === '--md') opts.md = next();
    else if (a === '--routes') opts.routes = String(next() || '').split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--sitemap') opts.sitemap = true;
    else if (a === '--settle') opts.settle = Number(next()) || opts.settle;
    else if (a === '--concurrency') opts.concurrency = Number(next()) || opts.concurrency;
    else if (a === '--viewports') opts.viewports = String(next() || '').split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--baseline') opts.baseline = next();
    else if (a === '--limit') opts.routesLimit = Number(next()) || 0;
    else if (a === '--quiet') opts.quiet = true;
    else throw new Error('unknown argument: ' + a);
  }
  for (const v of opts.viewports) if (!VIEWPORTS[v]) throw new Error('unknown viewport: ' + v);
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const log = opts.quiet ? () => {} : msg => console.error(msg);
  const started = Date.now();
  let routes = opts.routes || audit.ROUTES.slice();
  let sitemapInfo = null;
  if (opts.sitemap || !opts.routes) {
    log('discovering routes from both live sitemaps…');
    const found = await audit.discoverRoutes(ORIGINS, { log });
    routes = found.routes;
    sitemapInfo = { perLocale: Object.fromEntries(Object.entries(found.perLocale || {}).map(([k, v]) => [k, v.length])), errors: found.errors };
  }
  if (opts.routesLimit > 0) routes = routes.slice(0, opts.routesLimit);

  const browser = await launchBrowser();
  const allSnapshots = [];
  const allRuntime = [];
  try {
    for (const vname of opts.viewports) {
      log('collecting ' + vname + ' (' + VIEWPORTS[vname].width + 'x' + VIEWPORTS[vname].height + ')…');
      const { snapshots, runtime } = await collect(browser, routes, VIEWPORTS[vname], opts);
      allSnapshots.push(...snapshots);
      allRuntime.push(...runtime);
      const okCount = snapshots.filter(s => !s.error).length;
      log('  ' + vname + ': ' + okCount + '/' + snapshots.length + ' pages collected');
    }
  } finally {
    await browser.close();
  }

  const findings = [];
  const byViewport = {};
  for (const vname of opts.viewports) byViewport[vname] = allSnapshots.filter(s => s.viewport === vname);
  for (const vname of opts.viewports) {
    findings.push(...overflowFindings(byViewport[vname]));
    findings.push(...parityFindings(byViewport[vname]));
  }
  findings.push(...runtimeFindings(allRuntime));

  /* Link / control / count checks reuse the §14 module, desktop-viewport DOM
   * only — the DOM is the same content at 390px, and duplicating would
   * double-count every finding. */
  const desktopSnaps = allSnapshots.filter(s => s.viewport === opts.viewports[0]);
  /* status map for targets that are not sitemap routes: only for short route
   * sets; a full sitemap already contains every route the site publishes. */
  const knownRoutes = new Set(routes.map(checks.normalisePath));
  let status = new Map();
  if (routes.length <= 40) {
    const pairs = checks.unknownTargets(desktopSnaps).filter(p => !knownRoutes.has(p));
    for (const p of pairs.slice(0, 80)) {
      for (const locale of ['ar', 'en']) {
        try {
          const res = await fetch(ORIGINS[locale] + p, { redirect: 'follow' });
          status.set(locale + '|' + p, res.status);
        } catch (e) { /* unverified, not dead */ }
      }
    }
  }
  const desktopLite = desktopSnaps.map(s => Object.assign({}, s, { viewport: undefined }));
  /* Anchors are rendered by JS, so the landing DOM without the hash is not proof
   * that a deep link is dead (the §14.2 false-positive lesson). Collect every
   * candidate missing anchor, then prove or disprove it in the browser by
   * opening the target WITH the hash and reading ids in every frame. */
  const missingAnchors = new Map();
  checks.linkFindings(desktopLite, {
    origins: ORIGINS, knownRoutes, status,
    onMissingAnchor: rec => missingAnchors.set(rec.locale + '|' + rec.path + '|' + rec.anchor, rec)
  });
  const anchorVerification = await verifyAnchors([...missingAnchors.values()], { settle: opts.settle });
  log('  anchors: ' + missingAnchors.size + ' candidate(s); ' + anchorVerification.resolved.size +
    ' resolve in the rendered DOM when opened with the hash, ' + anchorVerification.unverified.size +
    ' unverified, ' + (missingAnchors.size - anchorVerification.resolved.size - anchorVerification.unverified.size) + ' still dead');
  findings.push(...checks.linkFindings(desktopLite, {
    origins: ORIGINS, knownRoutes, status,
    resolvedAnchors: anchorVerification.resolved,
    unverifiedAnchors: anchorVerification.unverified
  }));
  findings.push(...checks.controlFindings(desktopLite));
  findings.push(...checks.countFindings(desktopLite));

  const ranked = model.rank(findings);

  /* anchor evidence: how many dead anchors fall in a JS-rendered family */
  const anchorFindings = ranked.filter(f => f.id === 'links/dead-anchor');
  const anchorFamilies = {};
  for (const f of anchorFindings) {
    const m = /examples: ([^—]+)/.exec(f.evidence || '');
    const list = m ? m[1].split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean) : [];
    for (const a of list) {
      const fam = anchorFamily(a);
      anchorFamilies[fam] = (anchorFamilies[fam] || 0) + 1;
    }
  }
  const familyLine = Object.entries(anchorFamilies).map(([k, v]) => k + ' ' + v).join('; ') || 'none';

  /* overflow summary */
  const overflow = [];
  const overflowList = [];
  for (const vname of opts.viewports) {
    const snaps = byViewport[vname].filter(s => s.probe);
    const over = snaps.filter(s => s.probe.overflowPx > 1);
    over.sort((a, b) => b.probe.overflowPx - a.probe.overflowPx);
    const worst = over[0];
    overflow.push({
      viewport: vname, total: snaps.length, routes: over.length,
      worst: worst ? { route: worst.route, locale: worst.locale, px: worst.probe.overflowPx, note: (worst.probe.offenders[0] || {}).tag + ' ' + ((worst.probe.offenders[0] || {}).cls || '') } : null
    });
    for (const s of over.slice(0, 40)) {
      const o = s.probe.offenders[0] || {};
      overflowList.push({ route: s.route, locale: s.locale, viewport: vname, px: s.probe.overflowPx, note: o.tag + (o.id ? '#' + o.id : '') + ' ' + (o.cls || '') + ' +' + (o.over || 0) + 'px ' + (o.text || '') });
    }
  }

  const failedLoads = allSnapshots.filter(s => s.error);
  const runtimeItems = [...new Set(allRuntime.flatMap(r => [
    ...(r.navError ? [{ kind: 'navigation', locale: r.locale, route: r.route, viewport: r.viewport, message: r.navError, count: 1 }] : []),
    ...(r.consoleErrors || []).map(m => ({ kind: 'console', locale: r.locale, route: r.route, viewport: r.viewport, message: m, count: 1 })),
    ...(r.pageErrors || []).map(m => ({ kind: 'pageerror', locale: r.locale, route: r.route, viewport: r.viewport, message: m, count: 1 })),
    ...(r.failedRequests || []).map(f => ({ kind: 'requestfailed', locale: r.locale, route: r.route, viewport: r.viewport, message: f.reason + ' ' + f.url, count: 1 })),
    ...(r.badResponses || []).map(b => ({ kind: 'http-error', locale: r.locale, route: r.route, viewport: r.viewport, message: b.status + ' ' + b.url, count: 1 }))
  ]))];
  /* collapse identical messages per locale+viewport */
  const collapsed = new Map();
  for (const it of runtimeItems) {
    const k = [it.kind, it.locale, it.viewport, it.message].join('|');
    if (!collapsed.has(k)) collapsed.set(k, Object.assign({}, it));
    else { const c = collapsed.get(k); c.count += 1; }
  }
  const runtimeSummaryItems = [...collapsed.values()].sort((a, b) => b.count - a.count);

  const areaCounts = {};
  for (const f of ranked) areaCounts[f.area] = (areaCounts[f.area] || 0) + 1;

  const report = {
    generated: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    origins: ORIGINS,
    routes,
    sitemap: sitemapInfo,
    viewports: opts.viewports.map(v => VIEWPORTS[v]),
    pageLoads: { total: allSnapshots.length, ok: allSnapshots.length - failedLoads.length, failed: failedLoads.length, failures: failedLoads.slice(0, 20).map(s => ({ url: s.url, viewport: s.viewport, error: s.error })) },
    checksRun: {
      console: true, pageerror: true, requestfailed: true,
      overflow: opts.viewports.join(','),
      links: 'desktop DOM, rendered ids',
      controls: 'desktop DOM',
      counts: 'desktop DOM',
      parity: 'structure + text ratio per viewport'
    },
    runtimeSummary: { routeHits: runtimeItems.length, items: runtimeSummaryItems.slice(0, 60) },
    overflow,
    overflowList,
    anchors: [
      { label: 'Dead-anchor findings', value: anchorFindings.length },
      { label: 'Anchor families among reported examples', value: familyLine },
      { label: 'Hash-navigation verification', value: missingAnchors.size + ' candidate anchor(s) in the landing DOM; ' + anchorVerification.resolved.size + ' resolve when the target is opened with the hash (ids read in the page and its frames), ' + anchorVerification.unverified.size + ' unverified (page load failed), ' + (missingAnchors.size - anchorVerification.resolved.size - anchorVerification.unverified.size) + ' still absent after hash navigation' },
      { label: 'Verified anchor pages', value: anchorVerification.pages.map(p => p.locale + p.path + ' ' + p.resolved + '/' + p.anchors).join('; ') || 'none' },
      { label: 'Note', value: 'Anchors are judged in the rendered DOM, including after hash navigation and inside same-origin frames. A landing-DOM miss is re-tested by opening the URL with the hash; only an anchor still absent then is reported dead. A failed load is unverified, never dead.' }
    ],
    tally: model.tally(ranked),
    areaCounts,
    findings: ranked,
    durationMs: Date.now() - started
  };

  if (opts.baseline) {
    const basePath = path.resolve(opts.baseline);
    const base = JSON.parse(fs.readFileSync(basePath, 'utf8'));
    const baseFindings = base.findings || [];
    report.baselineName = path.basename(basePath);
    report.verdicts = compareBaseline(baseFindings, ranked);
    log('verdicts: ' + report.verdicts.length + ' rows against ' + baseFindings.length + ' baseline findings');
  }

  if (opts.json) { fs.mkdirSync(path.dirname(path.resolve(opts.json)), { recursive: true }); fs.writeFileSync(opts.json, JSON.stringify(report, null, 2)); }
  if (opts.md) { fs.mkdirSync(path.dirname(path.resolve(opts.md)), { recursive: true }); fs.writeFileSync(opts.md, renderMarkdown(report)); }

  process.stdout.write('reverify-live: ' + allSnapshots.length + ' page load(s), ' +
    (ranked.length) + ' finding(s) [' + Object.entries(report.tally).map(([k, v]) => k + ' ' + v).join(', ') + '], ' +
    'runtime items ' + runtimeSummaryItems.length + ', overflow routes ' + overflow.map(v => v.viewport + ':' + v.routes + '/' + v.total).join(' ') +
    (report.verdicts ? ', verdicts ' + JSON.stringify(report.verdicts.reduce((a, v) => ((a[v.verdict] = (a[v.verdict] || 0) + 1), a), {})) : '') + '\n');
  return 0;
}

if (require.main === module) {
  main().then(code => process.exit(code)).catch(err => { console.error('reverify-live failed: ' + (err && err.stack ? err.stack : err)); process.exit(2); });
}

module.exports = { parseArgs, VIEWPORTS, compareBaseline, normKey, anchorFamily, runtimeFindings, overflowFindings, parityFindings };
