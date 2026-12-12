#!/usr/bin/env node
/* Lesson-experience audit — measures real lesson pages as a learner meets them.
 *
 *   node tools/audit-lessons.js --live        # both live origins
 *   node tools/audit-lessons.js               # local ar/ and en/ trees
 *   node tools/audit-lessons.js --live --json
 *
 * For the first three lessons of each locale it records: the URL and document
 * title that identify the lesson, the heading outline, whether previous/next
 * controls exist and where they go, any visible "N of M" position cue, what
 * completion marking changes (label, pressed state, counter, announcement),
 * and whether every related link inside the lesson resolves.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');
const LIVE = { ar: 'https://auditdose.pages.dev', en: 'https://auditdose-en.pages.dev' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain' };

function serve(dir) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel.endsWith('/')) rel += 'index.html';
      let file = path.join(dir, rel);
      if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found');
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: 'http://127.0.0.1:' + server.address().port }));
  });
}

const snapshot = page => page.evaluate(() => {
  const main = document.querySelector('#main, main') || document.body;
  const outline = [...main.querySelectorAll('h1, h2, h3')].map(h => h.tagName + ' ' + (h.textContent || '').trim().slice(0, 60));
  const controls = [...main.querySelectorAll('button, a')]
    .filter(el => /next|prev|back|complete|done|mark|التالي|السابق|أتمم|مكتمل|رجع/i.test((el.textContent || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('rel') || '')))
    .map(el => ({ tag: el.tagName.toLowerCase(), text: (el.textContent || '').trim().slice(0, 50), href: el.getAttribute('href'), id: el.id || null, aria: el.getAttribute('aria-label') }));
  const links = [...main.querySelectorAll('a[href]')].map(a => ({ text: (a.textContent || '').trim().slice(0, 40), href: a.getAttribute('href') }));
  const text = main.textContent || '';
  const pos = text.match(/(?:الدرس|lesson)\s*(\d+)\s*(?:من|of|\/)\s*(\d+)/i) || text.match(/(\d+)\s*(?:من|\/|of)\s*(\d+)/);
  const live = [...document.querySelectorAll('[aria-live], [role=status]')].map(el => (el.id || el.className || 'status') + ':' + (el.textContent || '').trim().slice(0, 50));
  const doneBtn = [...main.querySelectorAll('button, [role=button]')].find(el => /مكتمل|complete|done/i.test((el.textContent || '') + (el.getAttribute('aria-label') || '')));
  return {
    url: location.href, title: document.title, h1: (main.querySelector('h1') || {}).textContent?.trim().slice(0, 70) || null,
    outline, controls, links, live, pos: pos ? pos[0] : null,
    done: doneBtn ? { text: (doneBtn.textContent || '').trim().slice(0, 40), pressed: doneBtn.getAttribute('aria-pressed') } : null,
    paragraphs: main.querySelectorAll('p').length, words: (text.match(/\S+/g) || []).length,
    progressEl: !!main.querySelector('progress, [role=progressbar], .progress')
  };
});

async function auditLocale(page, base) {
  const out = { base, lessons: [], errors: [] };
  await page.goto(base + '/learn/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  const hrefs = await page.evaluate(base => [...new Set([...document.querySelectorAll('a[href]')]
    .map(a => a.getAttribute('href'))
    .filter(h => h && /\/learn\/[a-z0-9-]+\/?$/.test(h) && !/\/learn\/$/.test(h))
    .map(h => new URL(h, location.href).href))].slice(0, 3), base);
  out.catalogue = await page.evaluate(() => {
    const main = document.querySelector('#main, main') || document.body;
    const t = main.textContent || '';
    const m = t.match(/(\d+)\s*(?:درس|lesson)/i);
    return { claims: m ? m[0] : null, cards: document.querySelectorAll('a[href*="/learn/"]').length, hasFilter: !!document.querySelector('#q, [type=search]') };
  });
  if (!hrefs.length) { out.errors.push('no lesson links found on /learn/'); return out; }

  for (const href of hrefs) {
    try {
      await page.goto(href, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(900);
      const entry = { href, first: await snapshot(page) };
      const next = await page.evaluate(() => {
        const el = [...document.querySelectorAll('a[rel=next], a[href*="/learn/"]')]
          .find(a => /next|التالي/i.test((a.textContent || '') + (a.getAttribute('rel') || '') + (a.getAttribute('aria-label') || '')));
        return el ? { text: (el.textContent || '').trim().slice(0, 50), href: el.href } : null;
      });
      const prev = await page.evaluate(() => {
        const el = [...document.querySelectorAll('a[rel=prev], a[href*="/learn/"]')]
          .find(a => /prev|السابق|رجوع/i.test((a.textContent || '') + (a.getAttribute('rel') || '') + (a.getAttribute('aria-label') || '')));
        return el ? { text: (el.textContent || '').trim().slice(0, 50), href: el.href } : null;
      });
      entry.next = next; entry.prev = prev;

      /* Completion: what does the learner see change? */
      const doneSel = await page.evaluate(() => {
        const el = [...document.querySelectorAll('button, [role=button]')]
          .find(b => /مكتمل|complete|done/i.test((b.textContent || '') + (b.getAttribute('aria-label') || '')));
        if (!el) return null;
        if (!el.id) el.id = 'audit-done-probe';
        return el.id;
      });
      if (doneSel) {
        const before = await snapshot(page);
        await page.click('#' + CSS.escape(doneSel));
        await page.waitForTimeout(400);
        const after = await snapshot(page);
        entry.completion = {
          labelBefore: before.done?.text, labelAfter: after.done?.text,
          pressedBefore: before.done?.pressed, pressedAfter: after.done?.pressed,
          liveBefore: before.live, liveAfter: after.live,
          counterChanged: before.pos !== after.pos,
          urlChanged: before.url !== after.url
        };
        if (doneSel === 'audit-done-probe') await page.evaluate(() => document.getElementById('audit-done-probe')?.removeAttribute('id'));
      }

      /* Follow next and check the learner stays oriented. */
      if (next) {
        const beforeTitle = entry.first.title, beforeUrl = entry.first.url;
        await page.goto(next.href, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(700);
        const after = await snapshot(page);
        entry.afterNext = { title: after.title, url: after.url, pos: after.pos, h1: after.h1,
          titleChanged: after.title !== beforeTitle, urlChanged: after.url !== beforeUrl };
        await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
        await page.waitForTimeout(400);
      }

      /* Related links resolve? Same-origin only. */
      const related = [];
      for (const link of entry.first.links.slice(0, 14)) {
        const raw = link.href || '';
        if (!raw || raw.startsWith('mailto:') || raw.startsWith('javascript:')) continue;
        let url;
        try { url = new URL(raw, href); } catch (e) { continue; }
        if (url.origin !== new URL(href).origin) { related.push({ ...link, resolves: null, note: 'external' }); continue; }
        const frag = url.hash ? url.hash.slice(1) : null;
        const probe = await page.evaluate(async u => {
          const r = await fetch(u, { method: 'GET' });
          return { status: r.status, body: r.ok ? (await r.text()).slice(0, 400000) : '' };
        }, url.origin + url.pathname + url.search).catch(() => ({ status: 0, body: '' }));
        let ok = probe.status === 200;
        if (ok && frag) ok = probe.body.includes('id="' + frag + '"') || probe.body.includes("id='" + frag + "'");
        related.push({ ...link, resolves: ok, status: probe.status, frag });
      }
      entry.related = related;
      out.lessons.push(entry);
    } catch (error) {
      out.errors.push(href + ': ' + error.message);
    }
  }
  return out;
}

(async () => {
  const live = process.argv.includes('--live');
  const json = process.argv.includes('--json');
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const report = { live, locales: {} };
  for (const locale of ['ar', 'en']) {
    let base, server;
    if (live) base = LIVE[locale];
    else { const s = await serve(path.join(ROOT, locale)); server = s.server; base = s.base; }
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    try { report.locales[locale] = await auditLocale(page, base); }
    catch (error) { report.locales[locale] = { base, error: error.message, lessons: [], errors: [error.message] }; }
    await ctx.close();
    if (server) await new Promise(r => server.close(r));
  }
  await browser.close();

  if (json) { console.log(JSON.stringify(report, null, 2)); return; }

  for (const [locale, r] of Object.entries(report.locales)) {
    console.log('\n=== ' + locale + ' — ' + r.base + ' ===');
    if (r.catalogue) console.log('catalogue         : ' + r.catalogue.claims + ' | lesson links=' + r.catalogue.cards + ' | filter=' + r.catalogue.hasFilter);
    for (const e of r.lessons) {
      console.log('\n-- ' + e.href);
      console.log('  title           : ' + e.first.title);
      console.log('  h1              : ' + e.first.h1);
      console.log('  outline         : ' + e.first.outline.slice(0, 6).join(' | '));
      console.log('  position cue    : ' + (e.first.pos || 'NONE'));
      console.log('  progress element: ' + e.first.progressEl);
      console.log('  prev control    : ' + (e.prev ? '"' + e.prev.text + '" -> ' + e.prev.href : 'ABSENT'));
      console.log('  next control    : ' + (e.next ? '"' + e.next.text + '" -> ' + e.next.href : 'ABSENT'));
      if (e.completion) {
        console.log('  completion      : "' + e.completion.labelBefore + '" -> "' + e.completion.labelAfter + '"');
        console.log('    pressed       : ' + e.completion.pressedBefore + ' -> ' + e.completion.pressedAfter + ' | counter changed=' + e.completion.counterChanged + ' | url changed=' + e.completion.urlChanged);
        console.log('    announced     : ' + (e.completion.liveAfter.join(' ; ') || 'no live region'));
      }
      if (e.afterNext) console.log('  after next      : ' + e.afterNext.title + ' | url changed=' + e.afterNext.urlChanged + ' | pos=' + (e.afterNext.pos || 'NONE'));
      const dead = (e.related || []).filter(l => l.resolves === false);
      const ext = (e.related || []).filter(l => l.resolves === null);
      console.log('  related links   : ' + (e.related || []).length + ' checked, ' + dead.length + ' DEAD, ' + ext.length + ' external');
      for (const d of dead.slice(0, 5)) console.log('    DEAD          : "' + d.text + '" -> ' + d.href + ' (status ' + d.status + (d.frag ? ', missing #' + d.frag : '') + ')');
    }
    if (r.errors?.length) console.log('errors            : ' + r.errors.join(' | '));
  }
})();
