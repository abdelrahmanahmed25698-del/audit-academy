'use strict';
/* Lesson experience: what a learner gets while reading a lesson, both languages.
 *
 *   node tests/suite-lessons.js
 *
 * The live audit found three gaps the snapshot prototype closes, and this suite
 * keeps them closed:
 *
 *   1. orientation — the reader states "lesson N of M in this path" and shows a
 *      progress bar, so a learner knows where they are
 *   2. movement — previous is offered wherever next is, and next moves the
 *      position forward without losing the learner
 *   3. completion — marking a lesson complete updates the counter, the progress
 *      bar and an aria-live status, and survives a reload
 *   4. addressability — selecting a lesson writes #lesson-<id> and the document
 *      title, and a deep link renders that lesson
 *   5. structure — one h1, the lesson title as h2, no skipped heading levels
 *   6. related links — the reference-chapter link points at a route that exists
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, eq, ok } = require('./lib/harness');

const { chromium } = require('/opt/appjet/browser/node_modules/playwright');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
};

function startServer(docRoot) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel.endsWith('/')) rel += 'index.html';
      let file = path.join(docRoot, rel);
      if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
      if (!file.startsWith(docRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        return res.end('not found');
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: 'http://127.0.0.1:' + server.address().port }));
  });
}

const READ = () => {
  const article = document.querySelector('#academy-reading article');
  const position = document.querySelector('#lesson-position');
  const progress = document.querySelector('#lesson-progress');
  const status = document.querySelector('#lesson-status');
  const prev = document.querySelector('#prev-lesson');
  const next = document.querySelector('#next-lesson');
  const done = document.querySelector('#done-lesson');
  const outline = [...document.querySelectorAll('#academy-reading h1, #academy-reading h2, #academy-reading h3, #academy-reading h4')]
    .map(h => Number(h.tagName.slice(1)));
  return {
    lessonId: article ? article.id.replace(/^lesson-/, '') : null,
    title: article ? (article.querySelector('h2') || {}).textContent?.trim() : null,
    position: position ? position.textContent.trim() : null,
    progressValue: progress ? Number(progress.value) : null,
    progressMax: progress ? Number(progress.max) : null,
    hasProgress: !!progress,
    status: status ? status.textContent.trim() : null,
    statusLive: status ? status.getAttribute('aria-live') : null,
    statusRole: status ? status.getAttribute('role') : null,
    prev: prev ? { label: prev.textContent.trim(), aria: prev.getAttribute('aria-label') } : null,
    next: next ? { label: next.textContent.trim(), aria: next.getAttribute('aria-label') } : null,
    done: done ? { pressed: done.getAttribute('aria-pressed'), label: done.textContent.trim() } : null,
    hash: location.hash,
    docTitle: document.title,
    h1Count: document.querySelectorAll('h1').length,
    outline,
    pathLength: document.querySelectorAll('#academy-lesson option').length,
    selected: (document.querySelector('#academy-lesson') || {}).value,
    refHref: (() => {
      const link = [...document.querySelectorAll('#academy-reading a')]
        .find(a => /library|الفصل المرجعي|reference chapter/i.test(a.getAttribute('href') + ' ' + a.textContent));
      return link ? link.getAttribute('href') : null;
    })()
  };
};

async function runLocale(browser, locale) {
  const docRoot = path.join(ROOT, locale);
  const { server, base } = await startServer(docRoot);
  section('lesson experience — ' + locale);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(base + '/learn/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#academy-reading article', { timeout: 15000 });
    const first = await page.evaluate(READ);

    /* 1. orientation */
    ok(first.hasProgress, `[${locale}] reader shows a progress element`);
    ok(!!first.position, `[${locale}] reader states the position in the path`);
    const posOf = text => { const found = (text || '').match(/(\d+)/); return found ? Number(found[1]) : null; };
    const numbersOf = text => (text || '').match(/\d+/g) ? (text.match(/\d+/g) || []).map(Number) : [];
    const [firstPos, firstTotal] = numbersOf(first.position);
    eq(firstPos, 1, `[${locale}] first lesson reports position 1`);
    ok(firstTotal > 0, `[${locale}] reader states a path length (${firstTotal})`);
    eq(first.progressMax, firstTotal, `[${locale}] progress max matches the stated path length`);
    eq(first.progressMax, first.pathLength, `[${locale}] position is scoped to the learner's path (${first.pathLength} lessons in the picker)`);
    eq(first.progressValue, 0, `[${locale}] nothing completed before marking`);

    /* 5. structure */
    eq(first.h1Count, 1, `[${locale}] exactly one h1 on the learn view`);
    eq(first.outline[0], 2, `[${locale}] lesson title is an h2 under the page h1`);
    const skips = first.outline.filter((level, i) => i > 0 && level - first.outline[i - 1] > 1);
    eq(skips.length, 0, `[${locale}] no skipped heading levels in the reader`);

    /* 2. movement */
    eq(first.prev, null, `[${locale}] first lesson offers no previous control`);
    ok(!!first.next, `[${locale}] first lesson offers next`);
    const nextLabel = first.next ? first.next.aria || first.next.label : '';
    ok(/\d+/.test(nextLabel), `[${locale}] next control names its position (${nextLabel})`);

    await page.click('#next-lesson');
    await page.waitForFunction(id => location.hash === '#lesson-' + id, await page.evaluate(() => document.querySelector('#academy-reading article').id.replace(/^lesson-/, '')));
    await page.waitForTimeout(250);
    const second = await page.evaluate(READ);
    ok(second.lessonId !== first.lessonId, `[${locale}] next moves to a different lesson`);
    eq(second.hash, '#lesson-' + second.lessonId, `[${locale}] advancing writes the lesson hash`);
    ok(second.docTitle.startsWith(second.title || '\u0000'), `[${locale}] document title names the lesson (${second.docTitle})`);
    ok(!!second.prev, `[${locale}] second lesson offers previous`);
    ok(posOf(second.position) === 2, `[${locale}] position advances to 2 (${second.position})`);

    await page.click('#prev-lesson');
    await page.waitForTimeout(250);
    const back = await page.evaluate(READ);
    eq(back.lessonId, first.lessonId, `[${locale}] previous returns to the lesson just left`);
    eq(back.hash, '#lesson-' + first.lessonId, `[${locale}] going back rewrites the hash`);

    /* 3. completion */
    eq(back.done && back.done.pressed, 'false', `[${locale}] completion starts unpressed`);
    await page.click('#done-lesson');
    await page.waitForTimeout(250);
    const done = await page.evaluate(READ);
    eq(done.done.pressed, 'true', `[${locale}] completion sets aria-pressed`);
    eq(done.progressValue, 1, `[${locale}] completion advances the progress bar`);
    ok(!!done.status && /1/.test(done.status), `[${locale}] completion is announced with the new count (${done.status})`);
    eq(done.statusLive, 'polite', `[${locale}] announcement region is polite`);
    eq(done.statusRole, 'status', `[${locale}] announcement region is a status`);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#academy-reading article', { timeout: 15000 });
    await page.waitForTimeout(300);
    const afterReload = await page.evaluate(READ);
    eq(afterReload.progressValue, 1, `[${locale}] completion survives a reload`);
    eq(afterReload.done.pressed, 'true', `[${locale}] reload restores the completed state`);

    /* 4. addressability: a deep link renders that lesson */
    const linkable = await page.evaluate(() => {
      const option = document.querySelectorAll('#academy-lesson option')[1];
      return option ? { id: option.value, title: option.textContent.trim() } : null;
    });
    ok(!!linkable, `[${locale}] lesson picker offers a second lesson to link to`);
    await page.goto(base + '/learn/#lesson-' + linkable.id, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#academy-reading article', { timeout: 15000 });
    await page.waitForTimeout(400);
    const deep = await page.evaluate(READ);
    eq(deep.lessonId, linkable.id, `[${locale}] #lesson-${linkable.id} deep link renders that lesson`);
    eq(deep.selected, linkable.id, `[${locale}] the lesson picker agrees with the deep-linked lesson`);
    ok(deep.docTitle.startsWith(deep.title || '\u0000'), `[${locale}] deep link sets the document title`);

    /* 6. related links resolve */
    ok(!!deep.refHref, `[${locale}] lesson offers a reference-chapter link`);
    if (deep.refHref) {
      const target = new URL(deep.refHref, base);
      const probe = await page.evaluate(async url => {
        const response = await fetch(url, { method: 'GET' });
        return { status: response.status, length: (await response.text()).length };
      }, target.origin + target.pathname + target.search);
      eq(probe.status, 200, `[${locale}] reference-chapter link resolves (${target.pathname}, ${probe.length} bytes)`);
    }

    eq(errors.length, 0, `[${locale}] no page errors while reading lessons` + (errors.length ? ' — ' + errors.join(' | ') : ''));
  } finally {
    await ctx.close();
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
