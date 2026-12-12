'use strict';
/* Print-output audit for the academy, live or local.
 *
 *   node tools/audit-print.js                          # live AR + EN, default routes
 *   node tools/audit-print.js --local                  # serve <locale>/ trees on localhost
 *   node tools/audit-print.js --route=/standards/ --locale=ar
 *   node tools/audit-print.js --json --pdf=/tmp/pdfs
 *   node tools/audit-print.js --local --gate           # exit 1 on an ERROR finding
 *
 * For each locale and route it switches the page to print media (the same
 * stylesheet cascade a real print uses), then measures what a learner would
 * actually get on paper:
 *
 *   textChars       characters of body text that survive in print
 *   pages / bytes   a real A4 PDF: how many sheets, how heavy
 *   chrome          navigation, footer, toolbars, buttons, form controls that
 *                   still print (wasted ink, unusable on paper)
 *   inkCm2          area covered by an opaque background darker than 0.75
 *                   luminance, converted to cm², plus its share of one A4 text
 *                   block (623 cm² at 13 mm margins) — the wasted-ink metric
 *   overflow        elements wider than their box in print (tables and code
 *                   that get clipped at the paper edge)
 *   dir             computed direction of <body>, <main> and the first heading,
 *                   and Arabic text sitting in a dir="ltr" island (RTL damage)
 *   spoilers        answer-bearing blocks (feedback boxes, closed <details>
 *                   bodies, assertion answer cards) that become visible in
 *                   print, i.e. answers spoiled on a printed quiz
 *
 * Exit code 1 with --gate when any ERROR-level finding is produced.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright';
const CHROME_BIN = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const LIVE = {
  ar: 'https://auditdose.pages.dev',
  en: 'https://auditdose-en.pages.dev'
};

const DEFAULT_ROUTES = [
  { key: 'lesson', path: '/learn/' },
  { key: 'standard', path: '/standards/' },
  { key: 'reference', path: '/reference/' },
  { key: 'quiz', path: '/itemexam/' },
  { key: 'assertions', path: '/assertions/' }
];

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
      const file = candidates
        .map(c => path.join(base, c))
        .find(c => c.startsWith(base) && fs.existsSync(c) && fs.statSync(c).isFile());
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

/* ------------------------------------------------------------ in-page probe */

function probe() {
  const seen = (el, style) => {
    if (!el || !el.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const s = style || getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity || 1) > 0.05;
  };
  const lum = c => {
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return 1;
    const p = m[1].split(',').map(Number);
    if (p.length > 3 && p[3] < 0.5) return 1; // transparent
    const [r, g, b] = p;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  };
  const PX_PER_CM = 96 / 2.54;

  const CHROME = ['.mast', '.rail', '.site-foot', '.mast-tools', '.breadcrumbs', '.filter-row',
    '.actions', '.view-head', '.veil', 'nav', 'footer', 'aside', 'video', 'iframe',
    'button', 'input', 'select', 'textarea', 'form'];
  /* Containers whose presence on paper is always a defect. `.view-head` and `form` are excluded:
     a printed page title/description is useful, and a <form> wrapper carries no visible chrome by
     itself. Their surviving controls are counted separately by interactiveVisible. */
  const CHROME_SERIOUS = ['.mast', '.rail', '.site-foot', '.mast-tools', '.breadcrumbs', '.filter-row',
    '.actions', '.veil', 'nav', 'footer', 'aside', 'video', 'iframe', 'button', 'input', 'select',
    'textarea'];
  const chrome = {};
  for (const sel of CHROME) {
    const hits = [...document.querySelectorAll(sel)].filter(el => seen(el));
    if (hits.length) chrome[sel] = hits.length;
  }
  const chromeSerious = CHROME_SERIOUS.filter(sel => chrome[sel]);

  /* Real answer surfaces only. `[data-correct]` sits on the question wrapper (div.q) and renders
     plain black text, `.ix-body`/`.as-card-body` are study content — counting them reported
     spoilers that a reader cannot actually see. */
  const ANSWER = ['.feedback-box', '.as-feedback', '.est-answer', '.answer', '.solution',
    '.quiz-answer', '.marking-guide', '[data-answer]:not([data-revealed])',
    '.opt.good', '.opt.bad', '.opt[aria-pressed="true"]', '.sim-opt.picked-good'];
  const spoilers = [];
  for (const sel of ANSWER) {
    for (const el of document.querySelectorAll(sel)) {
      if (!seen(el)) continue;
      const text = (el.innerText || '').replace(/\s+/g, ' ').trim();
      if (text.length < 15) continue;
      spoilers.push({ sel, chars: text.length, sample: text.slice(0, 90) });
    }
  }

  let inkPx = 0, darkSurfaces = 0, gradients = 0, images = 0, overflow = [];
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el);
    if (!seen(el, s)) continue;
    const r = el.getBoundingClientRect();
    const area = r.width * r.height;
    if (area >= 2500 && lum(s.backgroundColor) < 0.75) { inkPx += area; darkSurfaces++; }
    if (area >= 2500 && s.backgroundImage && s.backgroundImage !== 'none') gradients++;
    if (el.tagName === 'IMG' && area > 400) images++;
    if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2 && area > 5000) {
      overflow.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string'
        ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''));
    }
  }

  const ARABIC = /[\u0600-\u06FF]/;
  let ltrIslands = 0;
  for (const el of document.querySelectorAll('[dir="ltr"]')) {
    if (!seen(el)) continue;
    const text = (el.innerText || '').trim();
    if (text.length > 10 && ARABIC.test(text)) ltrIslands++;
  }

  const body = getComputedStyle(document.body);
  const main = document.querySelector('main') || document.body;
  const h1 = document.querySelector('h1');
  const text = (document.body.innerText || '').replace(/\s+/g, ' ').trim();

  return {
    textChars: text.length,
    inkCm2: +(inkPx / (PX_PER_CM * PX_PER_CM)).toFixed(1),
    inkShareOfPage: +(inkPx / (PX_PER_CM * PX_PER_CM) / 623 * 100).toFixed(1),
    darkSurfaces,
    gradients,
    images,
    chrome,
    chromeSerious,
    interactiveVisible: [...document.querySelectorAll('button,input,select,textarea')].filter(el => seen(el)).length,
    linksVisible: [...document.querySelectorAll('a[href]')].filter(el => seen(el)).length,
    overflow: [...new Set(overflow)].slice(0, 6),
    overflowCount: overflow.length,
    dir: {
      body: body.direction,
      main: getComputedStyle(main).direction,
      h1: h1 ? getComputedStyle(h1).direction : null,
      htmlLang: document.documentElement.lang,
      htmlDir: document.documentElement.dir
    },
    ltrIslands,
    spoilers: spoilers.slice(0, 8),
    spoilerCount: spoilers.length,
    firstHeading: h1 ? (h1.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 70) : null
  };
}

function countPdfPages(buf) {
  const text = buf.toString('latin1');
  const pages = (text.match(/\/Type\s*\/Page[^s]/g) || []).length;
  const count = /\/Count\s+(\d+)/.exec(text);
  return pages || (count ? Number(count[1]) : 0);
}

/* --------------------------------------------------------------------- run */

async function run() {
  const args = process.argv.slice(2);
  const flag = name => args.includes('--' + name);
  const value = (name, fallback) => {
    const hit = args.find(a => a.startsWith('--' + name + '='));
    return hit ? hit.split('=').slice(1).join('=') : fallback;
  };

  const local = flag('local');
  const gate = flag('gate');
  const json = flag('json');
  const pdfDir = value('pdf', '');
  const locales = value('locale', 'ar,en').split(',').map(s => s.trim()).filter(Boolean);
  const routeArg = value('route', '');
  const routes = routeArg
    ? routeArg.split(',').map(p => ({ key: p.replace(/^\/|\/$/g, '') || 'home', path: p }))
    : DEFAULT_ROUTES;

  if (pdfDir) fs.mkdirSync(pdfDir, { recursive: true });

  const servers = {};
  const origins = {};
  if (local) {
    for (const locale of locales) {
      const server = await serve(path.join(ROOT, locale));
      servers[locale] = server;
      origins[locale] = 'http://127.0.0.1:' + server.address().port;
    }
  } else {
    Object.assign(origins, LIVE);
  }

  const { chromium } = require(PLAYWRIGHT);
  const browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME_BIN) ? CHROME_BIN : undefined,
    args: ['--no-sandbox']
  });

  const results = [];
  for (const locale of locales) {
    for (const route of routes) {
      const url = origins[locale] + route.path;
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(String(e.message || e)));
      let measured;
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
        await page.waitForTimeout(600);
        await page.emulateMedia({ media: 'print' });
        await page.waitForTimeout(250);
        measured = await page.evaluate(probe);
        let pages = 0, bytes = 0;
        try {
          const buf = await page.pdf({ format: 'A4', printBackground: true });
          pages = countPdfPages(buf);
          bytes = buf.length;
          if (pdfDir) {
            fs.writeFileSync(path.join(pdfDir, `${locale}-${route.key}.pdf`), buf);
          }
        } catch (err) {
          measured.pdfError = String(err.message || err);
        }
        measured.pages = pages;
        measured.pdfBytes = bytes;
      } catch (err) {
        measured = { error: String(err.message || err) };
      }
      measured.locale = locale;
      measured.route = route.key;
      measured.path = route.path;
      measured.url = url;
      measured.pageErrors = errors;
      results.push(measured);
      await context.close();
    }
  }

  await browser.close();
  for (const s of Object.values(servers)) s.close();

  /* ---------------------------------------------------------- findings */
  const findings = [];
  const add = (severity, locale, route, message) =>
    findings.push({ severity, locale, route, message });

  for (const r of results) {
    if (r.error) { add('ERROR', r.locale, r.route, 'route did not load: ' + r.error); continue; }
    const chromeKeys = Object.keys(r.chrome || {});
    if (chromeKeys.length && r.chromeSerious && r.chromeSerious.length) {
      add(r.interactiveVisible > 3 ? 'ERROR' : 'MAJOR', r.locale, r.route,
        `${r.interactiveVisible} interactive controls still print (chrome: ${chromeKeys.join(', ')})`);
    }
    if (r.inkShareOfPage > 25) {
      add('MAJOR', r.locale, r.route,
        `dark ink covers ${r.inkCm2} cm² (${r.inkShareOfPage}% of an A4 text block) across ${r.darkSurfaces} surfaces`);
    }
    if (r.spoilerCount) {
      add('ERROR', r.locale, r.route,
        `${r.spoilerCount} answer block(s) print while the quiz is unanswered (${r.spoilers.map(s => s.sel).join(', ')})`);
    }
    if (r.locale === 'ar') {
      if (r.dir.body !== 'rtl' || r.dir.main !== 'rtl') {
        add('ERROR', r.locale, r.route, `Arabic prints ${r.dir.body}/${r.dir.main} instead of rtl`);
      }
      if (r.ltrIslands) {
        add('MAJOR', r.locale, r.route, `${r.ltrIslands} dir="ltr" islands hold Arabic text in print`);
      }
    }
    if (r.overflowCount) {
      add('MINOR', r.locale, r.route, `${r.overflowCount} element(s) overflow the page box in print (${r.overflow.join(', ')})`);
    }
    if (r.pages && r.pages > 12) {
      add('MINOR', r.locale, r.route, `${r.pages} printed pages for one page`);
    }
  }

  const summary = {
    mode: local ? 'local' : 'live',
    routes: routes.map(r => r.path),
    locales,
    results,
    findings,
    totals: {
      inkCm2: +results.reduce((a, r) => a + (r.inkCm2 || 0), 0).toFixed(1),
      pages: results.reduce((a, r) => a + (r.pages || 0), 0),
      spoilers: results.reduce((a, r) => a + (r.spoilerCount || 0), 0),
      interactive: results.reduce((a, r) => a + (r.interactiveVisible || 0), 0)
    }
  };

  if (json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`\nprint audit (${summary.mode}) — ${locales.join(', ')}\n`);
    for (const r of results) {
      if (r.error) { console.log(`  ${r.locale} ${r.path}: ERROR ${r.error}`); continue; }
      console.log(`  ${r.locale} ${r.path}`);
      console.log(`    text ${r.textChars} chars · ${r.pages} page(s) · ${(r.pdfBytes / 1024).toFixed(0)} KB PDF`);
      console.log(`    ink ${r.inkCm2} cm² (${r.inkShareOfPage}% of A4) · ${r.darkSurfaces} dark surfaces · ${r.images} images`);
      console.log(`    prints: ${Object.keys(r.chrome).join(', ') || 'no chrome'} · ${r.interactiveVisible} controls · ${r.linksVisible} links`);
      console.log(`    dir ${r.dir.body}/${r.dir.main}/${r.dir.h1} · ltr-islands ${r.ltrIslands} · overflow ${r.overflowCount}`);
      console.log(`    spoilers ${r.spoilerCount}${r.spoilerCount ? ' → ' + r.spoilers.map(s => s.sel + ':' + s.chars).join(', ') : ''}`);
    }
    console.log('\nfindings');
    if (!findings.length) console.log('  none');
    for (const f of findings) console.log(`  ${f.severity.padEnd(5)} ${f.locale} ${f.route}: ${f.message}`);
    console.log(`\n  totals: ${summary.totals.inkCm2} cm² ink · ${summary.totals.pages} pages · ${summary.totals.spoilers} spoilers · ${summary.totals.interactive} printed controls\n`);
  }

  const errors = findings.filter(f => f.severity === 'ERROR').length;
  if (gate && errors) process.exit(1);
  return summary;
}

if (require.main === module) {
  run().catch(err => { console.error(err); process.exit(1); });
}

module.exports = { run, probe };
