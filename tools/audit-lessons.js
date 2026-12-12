#!/usr/bin/env node
/* Lesson-experience audit.
 *
 *   node tools/audit-lessons.js            # local ar/ and en/ trees
 *   node tools/audit-lessons.js --live     # https://auditdose.pages.dev + -en
 *   node tools/audit-lessons.js --json     # machine-readable
 *
 * Measures what a learner actually gets on /learn/: reading structure, the
 * heading outline, whether there is a previous control, whether the URL or
 * document title identifies the lesson, whether completion is visible or
 * announced, whether "next" keeps the learner inside their chosen path, and
 * whether every related link resolves to a real anchor.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');
const LIVE = { ar: 'https://auditdose.pages.dev', en: 'https://auditdose-en.pages.dev' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon' };

function serve(dir) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.join(dir, rel);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found');
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: 'http://127.0.0.1:' + server.address().port }));
  });
}

async function auditLesson(page, base, locale) {
  const out = { locale, base };
  await page.goto(base + '/learn/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#academy-reading article', { timeout: 20000 });

  const read = () => page.evaluate(() => {
    const article = document.querySelector('#academy-reading article');
    const outline = [...document.querySelectorAll('#main h1, #main h2, #main h3')]
      .map(h => h.tagName + ' ' + (h.textContent || '').trim().slice(0, 48));
    const links = [...(article ? article.querySelectorAll('a[href]') : [])]
      .map(a => ({ text: (a.textContent || '').trim().slice(0, 40), href: a.getAttribute('href') }));
    const controls = [...(article ? article.querySelectorAll('button, a.button') : [])]
      .map(b => ({ id: b.id || null, text: (b.textContent || '').trim().slice(0, 48), aria: b.getAttribute('aria-label') }));
    const live = [...document.querySelectorAll('[aria-live], [role=status]')].map(el => (el.id || el.className) + ':' + (el.textContent || '').trim().slice(0, 40));
    return {
      articleId: article ? article.id : null,
      title: article ? (article.querySelector('h2') || {}).textContent.trim() : null,
      docTitle: document.title,
      url: location.href,
      hash: location.hash,
      outline, links, controls, live,
      articleText: article ? article.textContent : '',
      scrollY: Math.round(window.scrollY),
      nextLabel: (() => { const b = article && article.querySelector('#next-lesson'); return b ? (b.textContent || '').trim() : null; })(),
      prevExists: !!(article && article.querySelector('#prev-lesson')),
      positionCue: (() => { const t = article ? article.textContent : ''; const m = t.match(/(\d+)\s*(?:من|\/|of)\s*(\d+)/); return m ? m[0] : null; })(),
      doneLabel: (() => { const b = article && article.querySelector('#done-lesson'); return b ? (b.textContent || '').trim() : null; })(),
      donePressed: (() => { const b = article && article.querySelector('#done-lesson'); return b ? b.getAttribute('aria-pressed') : null; })()
    };
  });

  out.first = await read();

  /* Advance one lesson and see what identifies the new position. */
  const before = { id: out.first.articleId, title: out.first.title, docTitle: out.first.docTitle, hash: out.first.hash };
  if (await page.$('#next-lesson')) {
    await page.click('#next-lesson');
    await page.waitForFunction(id => {
      const a = document.querySelector('#academy-reading article');
      return a && a.id !== id;
    }, before.id, { timeout: 10000 });
    await page.waitForTimeout(150);
    const after = await read();
    out.afterNext = {
      id: after.articleId, title: after.title, docTitle: after.docTitle,
      hash: after.hash, url: after.url, nextLabel: after.nextLabel,
      positionCue: after.positionCue, scrollY: after.scrollY,
      docTitleChanged: after.docTitle !== before.docTitle,
      hashChanged: after.hash !== before.hash
    };
  } else {
    out.afterNext = null;
  }

  /* Completion marking: what changes for the learner? */
  await page.evaluate(() => { try { localStorage.removeItem('audit-accounting-academy-ultimate-v1'); } catch (e) {} });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#academy-reading article');
  const doneBefore = await read();
  await page.click('#done-lesson');
  await page.waitForTimeout(200);
  const doneAfter = await read();
  out.completion = {
    labelBefore: doneBefore.doneLabel,
    labelAfter: doneAfter.doneLabel,
    pressedBefore: doneBefore.donePressed,
    pressedAfter: doneAfter.donePressed,
    liveRegions: doneAfter.live,
    hasCounter: /(\d+)\s*(?:من|\/|of)\s*(\d+)/.test(doneAfter.articleText.replace(doneBefore.title || '', '')),
    stored: await page.evaluate(() => { try { const raw = localStorage.getItem('audit-accounting-academy-ultimate-v1'); return /lessonDone/.test(raw || ''); } catch (e) { return null; } })
  };

  /* Related links: does every same-origin fragment resolve after rendering? */
  const libAnchors = await page.evaluate(async () => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;left:-9999px;width:900px;height:600px';
    document.body.appendChild(frame);
    await new Promise(r => { frame.onload = r; frame.src = '/library/'; });
    await new Promise(r => setTimeout(r, 2500));
    const doc = frame.contentDocument;
    const ids = new Set([...doc.querySelectorAll('[id]')].map(el => el.id));
    frame.remove();
    return [...ids];
  }).catch(() => []);
  const anchorSet = new Set(libAnchors);
  const related = [];
  for (const link of out.first.links) {
    const href = link.href || '';
    const frag = href.includes('#') ? href.split('#')[1] : null;
    const target = href.replace(/#.*$/, '');
    if (!frag) { related.push({ ...link, resolves: true, kind: 'page' }); continue; }
    const isLibrary = /\/library\/?$/.test(target) || /\/library\//.test(target);
    related.push({ ...link, resolves: isLibrary ? anchorSet.has(frag) : null, kind: isLibrary ? 'library-anchor' : 'other-anchor', checked: isLibrary });
  }
  out.related = related;

  /* The next-chain: how many distinct lessons does "next" actually reach? */
  const chain = [];
  for (let i = 0; i < 6; i++) {
    const id = await page.evaluate(() => { const a = document.querySelector('#academy-reading article'); return a ? a.id : null; });
    chain.push(id);
    if (!(await page.$('#next-lesson'))) break;
    await page.click('#next-lesson');
    await page.waitForTimeout(120);
  }
  out.chain = chain;
  out.libraryAnchorCount = libAnchors.length;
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
    try {
      report.locales[locale] = await auditLesson(page, base, locale);
    } catch (error) {
      report.locales[locale] = { locale, base, error: error.message };
    }
    await ctx.close();
    if (server) await new Promise(r => server.close(r));
  }
  await browser.close();

  if (json) { console.log(JSON.stringify(report, null, 2)); return; }

  for (const [locale, r] of Object.entries(report.locales)) {
    console.log('\n=== ' + locale + ' — ' + r.base + ' ===');
    if (r.error) { console.log('ERROR ' + r.error); continue; }
    console.log('first lesson      : ' + r.first.articleId + ' — ' + r.first.title);
    console.log('document.title    : ' + r.first.docTitle);
    console.log('url               : ' + r.first.url);
    console.log('heading outline   : ' + r.first.outline.join(' | '));
    console.log('article controls  : ' + r.first.controls.map(c => (c.id || '?') + ' "' + c.text + '"').join(' | '));
    console.log('previous control  : ' + (r.first.prevExists ? 'present' : 'ABSENT'));
    console.log('visible position  : ' + (r.first.positionCue || 'NONE in article text'));
    console.log('next label        : ' + r.first.nextLabel);
    if (r.afterNext) {
      console.log('after next        : ' + r.afterNext.id + ' | title changed=' + r.afterNext.docTitleChanged + ' | hash=' + (r.afterNext.hash || '(none)') + ' | scrollY=' + r.afterNext.scrollY);
      console.log('  next label now  : ' + r.afterNext.nextLabel + ' | position=' + (r.afterNext.positionCue || 'NONE'));
    }
    console.log('completion        : "' + r.completion.labelBefore + '" -> "' + r.completion.labelAfter + '" pressed=' + r.completion.pressedBefore + '->' + r.completion.pressedAfter);
    console.log('  announced       : ' + (r.completion.liveRegions.length ? r.completion.liveRegions.join(' ; ') : 'no live region text change'));
    console.log('  counter visible : ' + r.completion.hasCounter + ' | stored=' + r.completion.stored);
    console.log('related links     : ' + r.related.map(l => l.text + ' -> ' + l.href + ' ' + (l.checked ? (l.resolves ? 'OK' : 'DEAD') : '')).join('\n                    '));
    console.log('library anchors   : ' + r.libraryAnchorCount);
    console.log('next-chain        : ' + r.chain.join(' -> '));
  }
})();
