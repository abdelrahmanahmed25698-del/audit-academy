'use strict';
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const out = {};

  for (const [locale, base] of [['en', 'https://auditdose-en.pages.dev'], ['ar', 'https://auditdose.pages.dev']]) {
    for (const p of ['/reference/', '/itemexam/', '/assertions/']) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(base + p, { waitUntil: 'networkidle', timeout: 45000 });
      await page.waitForTimeout(500);
      await page.emulateMedia({ media: 'print' });
      out[locale + p] = await page.evaluate(() => {
        const vis = el => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden';
        };
        const info = el => {
          const chain = [];
          let n = el;
          for (let i = 0; i < 4 && n; i++, n = n.parentElement) {
            chain.push(n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : '') + (n.tagName === 'DETAILS' ? '[open=' + n.open + ']' : ''));
          }
          return { chain, text: (el.innerText || '').replace(/\s+/g, ' ').slice(0, 120), vis: vis(el) };
        };
        const dc = [...document.querySelectorAll('[data-correct]')].filter(vis).slice(0, 3).map(info);
        const ix = [...document.querySelectorAll('.ix-body')].filter(vis).slice(0, 2).map(info);
        const as = [...document.querySelectorAll('.as-card-body')].slice(0, 2).map(info);
        const ltr = [...document.querySelectorAll('[dir="ltr"]')].filter(vis)
          .filter(el => /[\u0600-\u06FF]/.test(el.innerText || ''))
          .slice(0, 3).map(info);
        return {
          dataCorrectCount: document.querySelectorAll('[data-correct]').length,
          dataCorrectVisible: [...document.querySelectorAll('[data-correct]')].filter(vis).length,
          dataCorrect: dc, ixBodies: ix, asBodies: as, ltrArabic: ltr,
          detailsOpen: [...document.querySelectorAll('details')].filter(d => d.open).length,
          detailsTotal: document.querySelectorAll('details').length
        };
      });
      await page.close();
    }
  }
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
})();
