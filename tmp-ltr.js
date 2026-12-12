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
const find = () => {
  const isAr = s => /[\u0600-\u06FF]/.test(s);
  return [...document.querySelectorAll('[dir="ltr"]')].filter(el => {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 1 && isAr(el.innerText || '');
  }).map(el => ({
  tag: el.tagName.toLowerCase(),
  cls: typeof el.className === 'string' ? el.className : '',
  text: (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 90),
  parent: el.parentElement ? el.parentElement.tagName.toLowerCase() + '.' + (typeof el.parentElement.className === 'string' ? el.parentElement.className : '') : ''
}));
};
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (const [label, root] of [['patched', '/workspace/audit-academy/ar'], ['baseline d2d29df', '/tmp/before-print/ar']]) {
    const { server, url } = await serve(root);
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(url + '/reference.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    await page.emulateMedia({ media: 'print' });
    await page.waitForTimeout(250);
    console.log(`\n### ${label}: ${JSON.stringify(await page.evaluate(find), null, 1)}`);
    await page.close();
    await new Promise(r => server.close(r));
  }
  await browser.close();
})();
