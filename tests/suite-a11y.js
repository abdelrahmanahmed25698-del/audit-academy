'use strict';
/*
 * Accessibility suite — interactive controls must have an accessible name.
 *
 * The audit found four unlabelled patterns on the live site: the note textareas
 * in /reference/, the calculator fields in the Arabic tree, the status filter
 * chips in /standards/ and the next-lesson links in /learn/. This suite counts
 * unlabelled controls per route and fails until each pattern is labelled.
 *
 * The name computation follows the HTML-AAM order that assistive technology
 * actually uses: aria-labelledby -> aria-label -> <label for> / wrapping label
 * -> title -> alt -> own text content for buttons and links. `placeholder` is
 * deliberately NOT accepted as a name: it disappears on input and is not a
 * label (WCAG 1.3.1 / 4.1.2), which is exactly why the note textareas were
 * flagged while every one of them carries a placeholder.
 *
 * A name that contains no letter or digit (an arrow, a star, an emoji) is also
 * treated as missing — a screen reader announcing "right arrow" is not a label.
 *
 * Anti-vacuity: before counting, the suite plants an unlabelled textarea in the
 * live DOM and requires the counter to see it. Zero unlabelled controls on a
 * page therefore means "none", not "the selector matched nothing".
 *
 * Uses the Chromium that AppJet supplies; nothing is installed into the repo.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, testAsync, eq, ok } = require('./lib/harness');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.csv': 'text/csv'
};

function startServer(docRoot) {
  const root = path.resolve(docRoot);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const base = path.join(root, url);
    // Cloudflare Pages serves clean URLs: /reference resolves to reference.html.
    const resolved = [base, base + '.html', path.join(base, 'index.html')]
      .map(candidate => path.resolve(candidate))
      .find(candidate => candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!resolved) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(resolved)] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function chromium() {
  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!executablePath) throw new Error('Chromium not found for the accessibility suite');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

/* Routes under audit. `expect` is the minimum number of controls the route must
   render before its zero-count means anything. */
const ROUTES = [
  { id: 'reference', file: 'reference.html', controls: 'textarea.v3-note', expect: 100,
    pattern: 'note textareas' },
  { id: 'calculators', file: 'calculators/index.html', controls: '.calc-field input, .calc-field select', expect: 8,
    pattern: 'calculator fields' },
  { id: 'standards', file: 'standards/index.html', controls: '.filter-chip', expect: 5,
    pattern: 'filter chips' },
  { id: 'learn', file: 'learn/index.html', controls: 'a[href]', expect: 5,
    pattern: 'next-lesson links' }
];

/* Installed into the page: returns every interactive control without a usable
   accessible name, with enough context to identify it. */
const COUNTER = `
window.__a11yUnlabelled = function () {
  const text = value => (value || '').replace(/\\s+/g, ' ').trim();
  const meaningful = value => /[0-9A-Za-z\\u0600-\\u06FF]/.test(value);
  const nameOf = el => {
    const labelledby = el.getAttribute('aria-labelledby');
    if (labelledby) {
      const joined = labelledby.split(/\\s+/)
        .map(id => document.getElementById(id))
        .filter(Boolean)
        .map(node => text(node.textContent))
        .join(' ');
      if (meaningful(joined)) return joined;
    }
    const aria = text(el.getAttribute('aria-label'));
    if (meaningful(aria)) return aria;
    if (el.labels && el.labels.length) {
      const joined = [...el.labels].map(label => text(label.textContent)).join(' ');
      if (meaningful(joined)) return joined;
    }
    const tag = el.tagName;
    if (tag === 'INPUT' && /^(submit|button|reset)$/i.test(el.getAttribute('type') || '')) {
      const value = text(el.value);
      if (meaningful(value)) return value;
    }
    const title = text(el.getAttribute('title'));
    if (meaningful(title)) return title;
    const alt = text(el.getAttribute('alt'));
    if (meaningful(alt)) return alt;
    if (tag === 'BUTTON' || tag === 'A') {
      const own = text(el.textContent);
      if (meaningful(own)) return own;
    }
    return '';
  };
  const selector = 'input:not([type=hidden]), select, textarea, button, a[href]';
  const out = [];
  for (const el of document.querySelectorAll(selector)) {
    if (el.closest('[aria-hidden="true"]')) continue;
    if (nameOf(el)) continue;
    out.push({
      tag: el.tagName.toLowerCase(),
      cls: String(el.className || '').slice(0, 70),
      id: el.id || '',
      html: el.outerHTML.replace(/\\s+/g, ' ').slice(0, 130)
    });
  }
  return out;
};
`;

function summarise(list) {
  return list.slice(0, 6).map(item => '<' + item.tag + ' class="' + item.cls + '"> ' + item.html).join('\n      ');
}

async function runLocale(browser, locale, label) {
  const { server, port } = await startServer(path.join(ROOT, locale));
  const base = 'http://127.0.0.1:' + port;

  try {
    for (const route of ROUTES) {
      const page = await browser.newPage();
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      try {
        await page.goto(base + '/' + route.file, { waitUntil: 'load' });
        await page.addScriptTag({ content: COUNTER });
        await page.waitForFunction(
          selector => document.querySelectorAll(selector).length > 0,
          route.controls,
          { timeout: 20000 }
        );
        // Let route content settle (renderers and embedded frames are async).
        await page.waitForTimeout(600);

        // Anti-vacuity: the counter must see a control we know is unlabelled.
        const probe = await page.evaluate(() => {
          const textarea = document.createElement('textarea');
          textarea.id = '__a11y_probe';
          textarea.setAttribute('data-probe', '1');
          document.body.appendChild(textarea);
          const seen = window.__a11yUnlabelled().some(item => item.id === '__a11y_probe');
          textarea.remove();
          return seen;
        });
        await testAsync(label + '/' + route.id + ': the counter detects an unlabelled control', async () => {
          ok(probe, 'a planted unlabelled textarea was not counted — the name computation is broken, not the page');
        });

        // Scan the whole page, not just the pattern's selector: a zero count must
        // mean "no unlabelled control anywhere on this route".
        const unlabelled = await page.evaluate(() => window.__a11yUnlabelled());
        const controls = await page.evaluate(selector => document.querySelectorAll(selector).length, route.controls);
        const scanned = await page.evaluate(() => document.querySelectorAll('input:not([type=hidden]), select, textarea, button, a[href]').length);

        await testAsync(label + '/' + route.id + ': ' + route.pattern + ' all carry an accessible name', async () => {
          ok(controls >= route.expect,
            'only ' + controls + ' ' + route.pattern + ' rendered (expected at least ' + route.expect + '), so a zero count would be vacuous');
          eq(unlabelled.length, 0,
            unlabelled.length + ' unlabelled control(s) of ' + scanned + ' scanned on /' + route.id + '/:\n      ' + summarise(unlabelled));
        });

        await testAsync(label + '/' + route.id + ': the page raises no errors', async () => {
          eq(pageErrors.length, 0, 'page errors: ' + pageErrors.slice(0, 3).join(' | '));
        });

        // A name that exists but says nothing is not a fix. Every note field must
        // name the topic it belongs to, so a learner with several notes open knows
        // which one they are editing.
        if (route.id === 'reference') {
          const vague = await page.evaluate(() => {
            const out = [];
            for (const note of document.querySelectorAll('textarea.v3-note')) {
              const article = note.closest('article.topic');
              const heading = article && article.querySelector('h3');
              const title = heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '';
              const name = (note.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
              if (title && !name.includes(title)) out.push({ title: title.slice(0, 60), name: name.slice(0, 90) });
            }
            return out;
          });
          await testAsync(label + '/reference: every note field names its own topic', async () => {
            eq(vague.length, 0, vague.length + ' note field(s) whose label does not name the topic:\n      ' +
              vague.slice(0, 4).map(item => '"' + item.name + '" for topic "' + item.title + '"').join('\n      '));
          });
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    server.close();
  }
}

module.exports = async function run() {
  section('accessibility: every interactive control has an accessible name');
  const browser = await chromium();
  try {
    await runLocale(browser, 'en', 'en');
    await runLocale(browser, 'ar', 'ar');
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
