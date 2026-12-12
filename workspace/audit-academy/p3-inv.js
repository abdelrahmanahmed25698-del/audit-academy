const { chromium } = require('/opt/appjet/browser/node_modules/playwright/index.js');
const SITES = [
  { loc: 'EN', base: 'https://auditdose-en.pages.dev' },
  { loc: 'AR', base: 'https://auditdose.pages.dev' },
];
const ROUTES = ['/library/', '/reviewroom/', '/appliedcases/', '/socpaclinic/', '/reference/', '/zzz-no-such-page-9931/'];

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const out = [];
  for (const site of SITES) {
    for (const r of ROUTES) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await ctx.newPage();
      const cerr = [], perr = [], bad = [];
      page.on('console', m => { if (m.type() === 'error') cerr.push(m.text().slice(0, 200)); });
      page.on('pageerror', e => perr.push(String(e).slice(0, 200)));
      page.on('response', res => { if (res.status() >= 400) bad.push(res.status() + ' ' + res.url().slice(0, 120)); });
      let status = 0, navErr = null;
      try {
        const resp = await page.goto(site.base + r, { waitUntil: 'load', timeout: 45000 });
        status = resp ? resp.status() : 0;
        await page.waitForTimeout(1200);
      } catch (e) { navErr = String(e).slice(0, 160); }
      let d = {};
      try {
        d = await page.evaluate(() => {
          const txt = s => (s || '').replace(/\s+/g, ' ').trim();
          const heads = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => ({ l: +h.tagName[1], t: txt(h.textContent).slice(0, 70) }));
          const skips = [];
          for (let i = 1; i < heads.length; i++) if (heads[i].l - heads[i - 1].l > 1) skips.push('H' + heads[i - 1].l + '->H' + heads[i].l + ' "' + heads[i].t.slice(0, 40) + '"');
          const nameOf = el => {
            let n = el.getAttribute('aria-label') || el.getAttribute('title') || '';
            if (!n && el.id) { const l = document.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (l) n = txt(l.textContent); }
            if (!n) { const l = el.closest('label'); if (l) n = txt(l.textContent); }
            if (!n) n = txt(el.textContent);
            return n.slice(0, 60);
          };
          const ctrls = [...document.querySelectorAll('button,input,select,textarea,a[href],[role=button],[role=tab],[role=radio]')];
          const unnamed = ctrls.filter(c => !nameOf(c) && !(c.type === 'hidden')).map(c => c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + '.' + (c.className || '').toString().slice(0, 30));
          const imgs = [...document.querySelectorAll('img')];
          const counts = [];
          document.querySelectorAll('button,a,[role=tab],summary').forEach(e => {
            const t = txt(e.textContent);
            if (t && t.length < 70 && (/\d/.test(t) || /of|total/i.test(t))) counts.push(t.slice(0, 60));
          });
          return {
            title: document.title.slice(0, 90),
            h1: txt((document.querySelector('h1') || {}).textContent).slice(0, 90),
            hN: heads.length, skips: skips.slice(0, 8),
            dir: document.documentElement.getAttribute('dir'), lang: document.documentElement.getAttribute('lang'),
            ctrls: ctrls.length, unnamedN: unnamed.length, unnamed: [...new Set(unnamed)].slice(0, 14),
            details: document.querySelectorAll('details').length,
            radios: document.querySelectorAll('input[type=radio]').length,
            checks: document.querySelectorAll('input[type=checkbox]').length,
            imgs: imgs.length, noAlt: imgs.filter(i => !i.hasAttribute('alt')).length, emptyAlt: imgs.filter(i => i.getAttribute('alt') === '').length,
            links: document.querySelectorAll('a[href]').length,
            textLen: txt(document.body.innerText).length,
            bodyStart: txt(document.body.innerText).slice(0, 320),
            counts: [...new Set(counts)].slice(0, 22),
          };
        });
      } catch (e) { d = { evalErr: String(e).slice(0, 120) }; }
      out.push({ loc: site.loc, route: r, status, navErr, cerr: cerr.length, cerrS: cerr.slice(0, 3), perr: perr.slice(0, 2), bad: bad.slice(0, 4), ...d });
      await ctx.close();
    }
  }
  await browser.close();
  console.log(JSON.stringify(out, null, 1));
})();
