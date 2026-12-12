'use strict';
/* Print experience: what a learner gets on paper, in both languages.
 *
 *   node tests/suite-print.js
 *
 * Two layers of proof:
 *   1. static — the print layer exists in both locales, hides page chrome and
 *      controls, never force-opens an answer, and carries the Arabic RTL rules.
 *   2. runtime — each locale tree served on its own origin (exactly as Cloudflare
 *      Pages serves it), the page switched to print media with Playwright, then
 *      the computed style of the blocks that used to waste paper is asserted.
 *
 * The reference page is special: it links no external stylesheet at all, so its
 * print layer has to live inline in the document. That is asserted too.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, testAsync, eq, ok } = require('./lib/harness');

const { chromium } = require('/opt/appjet/browser/node_modules/playwright');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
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

const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const printBlock = css => {
  const i = css.indexOf('print layer (print-experience)');
  return i === -1 ? '' : css.slice(i);
};

/* Reads, in print media, the computed style + geometry of a selector. */
function probe(sel) {
  const el = document.querySelector(sel);
  if (!el) return { found: false };
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return {
    found: true,
    display: cs.display,
    visibility: cs.visibility,
    direction: cs.direction,
    textAlign: cs.textAlign,
    bg: cs.backgroundColor,
    fontSize: cs.fontSize,
    painted: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0
  };
}

async function runLocale(browser, locale) {
  const { server, url } = await startServer(path.join(ROOT, locale));
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  const load = async p => {
    await page.goto(url + p, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(150);
  };
  const style = sel => page.evaluate(probe, sel);

  try {
    /* ---- reference page: chrome, controls, answers ---- */
    await load('/reference.html');
    const ref = {
      footer: await style('footer'),
      side: await style('.side'),
      toolbar: await style('.toolbar'),
      input: await style('input'),
      answer: await style('.answer'),
      h1: await style('h1'),
      shell: await style('.shell'),
      guide: await style('.module-guide'),
      thread: await style('.thread'),
      nav: await style('nav'),
      localIndex: await style('.local-index')
    };
    eq(ref.footer.found && ref.footer.painted, false, `[${locale}] reference: footer is not printed`);
    eq(ref.side.found && ref.side.painted, false, `[${locale}] reference: sticky sidebar is not printed`);
    eq(ref.toolbar.found && ref.toolbar.painted, false, `[${locale}] reference: toolbar is not printed`);
    eq(ref.input.found && ref.input.painted, false, `[${locale}] reference: form controls are not printed`);
    eq(ref.answer.found && ref.answer.painted, false, `[${locale}] reference: answers stay hidden on paper`);
    eq(ref.h1.found && ref.h1.painted, true, `[${locale}] reference: the page heading still prints`);
    ok(ref.shell.display === 'block', `[${locale}] reference: two-column shell collapses to one column`);
    /* content retention: hiding chrome must never delete teaching material */
    eq(ref.guide.found && ref.guide.painted, true, `[${locale}] reference: the module guide (central question) still prints`);
    eq(ref.thread.found && ref.thread.painted, true, `[${locale}] reference: the worked-example thread still prints`);
    eq(ref.nav.found && ref.nav.painted, false, `[${locale}] reference: site navigation is not printed`);
    eq(ref.localIndex.found && ref.localIndex.painted, false, `[${locale}] reference: the per-module topic index (duplicates the headings) is not printed`);

    /* heading parity: print keeps every section heading the screen shows */
    /* Heading parity: print keeps every teaching heading. Excluded from the baseline:
       (a) empty-text headings used as layout hooks, (b) headings inside interactive tool hubs
       (#v3hub/#v4hub), which the page itself has always dropped on paper. */
    const countVisible = sel => page.evaluate(s => [...document.querySelectorAll(s)]
      .filter(e => !e.closest('.tool-hub') && (e.innerText || '').trim().length > 0)
      .filter(e => {
        const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 1;
      }).length, sel);
    const headingParity = async (p, label) => {
      await page.goto(url + p, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(350);
      await page.emulateMedia({ media: 'screen' });
      const screenH = await countVisible('h2,h3');
      await page.emulateMedia({ media: 'print' });
      await page.waitForTimeout(200);
      const printH = await countVisible('h2,h3');
      eq(printH, screenH, `[${locale}] ${label}: every section heading survives print (${printH}/${screenH})`);
    };
    await headingParity('/reference.html', 'reference');
    await headingParity('/standards/', 'standards');

    /* no interactive control survives on paper, on the list-heavy routes */
    const noControls = async (p, label) => {
      await page.goto(url + p, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(350);
      await page.emulateMedia({ media: 'print' });
      await page.waitForTimeout(200);
      const n = await page.evaluate(() => [...document.querySelectorAll('button,input,select,textarea')].filter(e => {
        const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 1;
      }).length);
      eq(n, 0, `[${locale}] ${label}: no form control prints`);
    };
    await noControls('/learn/', 'lesson list');
    await noControls('/standards/', 'standards list');

    /* ---- lesson hub: chrome and quiz feedback ---- */
    await load('/learn/');
    const learn = {
      footer: await style('footer'),
      nav: await style('nav'),
      feedback: await style('.feedback'),
      h1: await style('h1'),
      viewHead: await style('.view-head')
    };
    eq(learn.footer.found && learn.footer.painted, false, `[${locale}] lesson hub: footer is not printed`);
    eq(learn.nav.found && learn.nav.painted, false, `[${locale}] lesson hub: navigation is not printed`);
    eq(learn.feedback.found && learn.feedback.painted, false, `[${locale}] lesson hub: quiz feedback (the answer) is not printed`);
    eq(learn.h1.found && learn.h1.painted, true, `[${locale}] lesson hub: the page heading still prints`);
    eq(learn.viewHead.found && learn.viewHead.painted, true, `[${locale}] lesson hub: the heading block is kept (only its controls are dropped)`);

    /* ---- standards library: media embeds and per-row actions ---- */
    await load('/standards/');
    const std = {
      footer: await style('footer'),
      video: await style('video'),
      actions: await style('.actions'),
      docActions: await style('.doc-row .actions'),
      num: await style('.num'),
      h1: await style('h1')
    };
    eq(std.footer.found && std.footer.painted, false, `[${locale}] standards: footer is not printed`);
    eq(std.video.found && std.video.painted, false, `[${locale}] standards: video embeds are not printed`);
    eq(std.actions.found && std.actions.painted, false, `[${locale}] standards: per-row action buttons are not printed`);
    eq(std.docActions.found && std.docActions.painted, false, `[${locale}] standards: .doc-row actions (printed on purpose before) are not printed`);
    eq(std.h1.found && std.h1.painted, true, `[${locale}] standards: the page heading still prints`);
    if (std.num.found) {
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(std.num.bg) || [];
      const dark = m.length && (Number(m[1]) < 120 && Number(m[2]) < 120 && Number(m[3]) < 120);
      eq(dark, false, `[${locale}] standards: dark number badges print as outlined text (was solid navy)`);
    }

    /* ---- Arabic RTL on paper ---- */
    if (locale === 'ar') {
      const body = await page.evaluate(() => getComputedStyle(document.body).direction);
      eq(body, 'rtl', '[ar] body still lays out right-to-left in print');
      const term = await style('.en-term');
      if (term.found) eq(term.direction, 'ltr', '[ar] English terms keep LTR direction in print');
      const ref = await style('.ref');
      if (ref.found) eq(ref.direction, 'rtl', '[ar] standard references align RTL in print');
    }

    /* ---- the page rule itself ---- */
    const pageRule = await page.evaluate(() =>
      [...document.styleSheets].some(s => {
        try { return [...s.cssRules].some(r => r.cssText && r.cssText.includes('@page')); } catch (e) { return false; }
      }));
    ok(pageRule, `[${locale}] an @page rule with A4 margins is applied`);

    eq(errors.length, 0, `[${locale}] no page errors while printing (${errors.slice(0, 2).join(' | ')})`);
  } finally {
    await page.close();
    await new Promise(r => server.close(r));
  }
}

module.exports = async function run() {
  section('print experience: chrome, ink, answers and RTL on paper');

  /* ---------- static contract ---------- */
  for (const locale of ['en', 'ar']) {
    const css = read(`${locale}/assets/enhance.css`);
    const block = printBlock(css);
    ok(block.length > 200, `[${locale}] enhance.css carries a print layer`);

    /* content retention: the print layer must not hide teaching material */
    const hideRule = (block.match(/\/\* 1\. chrome[^]*?\{display:none!important\}/) || [''])[0];
    ok(hideRule.length > 0, `[${locale}] print layer has an explicit chrome hide list`);
    for (const keep of ['.module-guide', '.thread', '.guide-main']) {
      ok(!hideRule.includes(keep), `[${locale}] print layer does not hide teaching content ${keep}`);
    }
    ok(!/[,{]\s*nav\s*[,}]/.test(hideRule), `[${locale}] print layer does not hide every <nav> (lesson lists live in one)`);
    ok(hideRule.includes('.local-index'), `[${locale}] print layer still drops the duplicated per-module topic index`);

    ok(/@page\{size:A4 portrait/.test(block), `[${locale}] print layer sets an A4 page with margins`);
    ok(/footer/.test(block) && /\.mast/.test(block) && /\.rail/.test(block), `[${locale}] print layer hides mast, rail and footer`);
    ok(/input,select,textarea\{display:none!important\}/.test(block), `[${locale}] print layer hides form controls`);
    ok(/video,iframe/.test(block), `[${locale}] print layer hides video embeds`);
    ok(/\.answer,\.feedback/.test(block) && /display:none!important/.test(block), `[${locale}] print layer hides answers and feedback`);
    ok(/break-inside:avoid/.test(block), `[${locale}] print layer keeps cards and questions from splitting`);
    ok(/html\[dir="rtl"\] body\{direction:rtl/.test(block), `[${locale}] print layer carries the Arabic RTL rules`);

    /* a print rule must never turn a hidden answer back on */
    const reveals = /(^|[,}])\s*(\.answer|\.feedback|\.as-feedback)[^{}]*\{[^}]*display:\s*block/.test(block);
    eq(reveals, false, `[${locale}] no print rule force-opens an answer block`);

    /* the reference page links no stylesheet, so its layer must be inline */
    const refHtml = read(`${locale}/reference.html`);
    const links = (refHtml.match(/<link[^>]+rel="stylesheet"/g) || []).length;
    eq(links, 0, `[${locale}] reference page still links no external stylesheet (its layer must be inline)`);
    const inline = (refHtml.match(/<style media="print">([\s\S]*?)<\/style>/) || [])[1] || '';
    ok(inline.length > 200, `[${locale}] reference page carries its own inline print layer`);
    ok(/@page\{size:A4 portrait/.test(inline), `[${locale}] reference inline layer sets the A4 page`);
    ok(/\.side,\.toolbar,\.search,\.progress,\.fields,footer/.test(inline), `[${locale}] reference inline layer hides sidebar, toolbar, controls and footer`);
    ok(/\.answer,\.feedback\{display:none!important\}/.test(inline), `[${locale}] reference inline layer keeps answers off paper`);
    ok(/html\[dir="rtl"\] body\{direction:rtl/.test(inline), `[${locale}] reference inline layer carries the Arabic RTL rules`);
  }

  /* ---------- runtime contract ---------- */
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    await testAsync('print media in the English tree', () => runLocale(browser, 'en'));
    await testAsync('print media in the Arabic tree', () => runLocale(browser, 'ar'));
  } finally {
    await browser.close();
  }
};

if (require.main === module) module.exports().catch(e => { console.error(e); process.exit(1); });
