'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
function serve(root) {
  const base = path.resolve(root);
  const server = http.createServer((req, res) => {
    const clean = decodeURIComponent(req.url.split('?')[0]).replace(/\/+$/, '');
    const cands = clean ? [clean, clean + '.html', clean + '/index.html'] : ['/index.html'];
    const f = cands.map(c => path.join(base, c)).find(c => c.startsWith(base) && fs.existsSync(c) && fs.statSync(c).isFile());
    if (!f) return res.writeHead(404).end('nf');
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, url: 'http://127.0.0.1:' + server.address().port })));
}
const dumpCorrect = () => {
  const out = [];
  for (const el of [...document.querySelectorAll('[data-correct]')].slice(0, 3)) {
    const cs = getComputedStyle(el);
    const after = getComputedStyle(el, '::after');
    const before = getComputedStyle(el, '::before');
    out.push({
      tag: el.tagName.toLowerCase(),
      cls: el.className,
      attrs: [...el.attributes].map(a => a.name + '=' + a.value.slice(0, 20)).join(' '),
      text: (el.innerText || '').trim().slice(0, 50),
      color: cs.color, bg: cs.backgroundColor, border: cs.borderColor,
      afterContent: after.content, beforeContent: before.content, afterColor: after.color,
      parentCls: el.parentElement && el.parentElement.className
    });
  }
  return out;
};
const dumpControls = () => [...document.querySelectorAll('button,input,select,textarea,a[role=button]')].filter(e => {
  const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
  return cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 1;
}).map(e => ({ tag: e.tagName.toLowerCase(), cls: (typeof e.className === 'string' ? e.className : ''), type: e.type, text: (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 40) }));
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const { server, url } = await serve('/workspace/audit-academy/en');
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url + '/reference.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(200);
  console.log('REFERENCE [data-correct] in print:\n' + JSON.stringify(await page.evaluate(dumpCorrect), null, 1));
  await page.goto(url + '/learn/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(200);
  console.log('\nLEARN visible controls in print:\n' + JSON.stringify(await page.evaluate(dumpControls), null, 1));
  await page.goto(url + '/itemexam/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(200);
  const ix = await page.evaluate(() => {
    const el = document.querySelector('.ix-body');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { chars: (el.innerText || '').length, sample: (el.innerText || '').trim().slice(0, 100), display: cs.display, hasAnswer: !!el.querySelector('.answer,[data-answer],[data-correct]') };
  });
  console.log('\nITEMEXAM .ix-body in print: ' + JSON.stringify(ix));
  await browser.close();
  await new Promise(r => server.close(r));
})();
