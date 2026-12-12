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
const dump = () => {
  const vis = el => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 1; };
  const out = [];
  for (const h of document.querySelectorAll('h2,h3')) {
    const txt = (h.innerText || '').trim();
    if (!txt || vis(h)) continue;
    const chain = [];
    let p = h;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (cs.display === 'none') {
        chain.push(`${p.tagName.toLowerCase()}${p.id ? '#' + p.id : ''}.${(typeof p.className === 'string' ? p.className.trim().split(/\s+/).join('.') : '')} display=${cs.display}`);
      }
      p = p.parentElement;
    }
    out.push({ txt: txt.slice(0, 40), hiddenBy: chain });
  }
  return out;
};
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const { server, url } = await serve('/workspace/audit-academy/en');
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url + '/reference.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(200);
  console.log(JSON.stringify(await page.evaluate(dump), null, 1));
  await browser.close();
  await new Promise(r => server.close(r));
})();
