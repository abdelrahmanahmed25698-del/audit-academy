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
const find = () => [...document.querySelectorAll('h2,h3')].map(h => {
  const cs = getComputedStyle(h); const r = h.getBoundingClientRect();
  const vis = cs.display !== 'none' && cs.visibility !== 'hidden' && r.height > 1;
  const chain = []; let p = h.parentElement;
  while (p && chain.length < 4) { if (p.className && typeof p.className === 'string') chain.push('.' + p.className.trim().split(/\s+/).join('.')); p = p.parentElement; }
  return { vis, text: (h.innerText || '').trim().slice(0, 40), chain: chain.join(' < ') };
});
(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (const loc of ['en', 'ar']) {
    const { server, url } = await serve('/workspace/audit-academy/' + loc);
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    for (const route of ['/reference.html', '/standards/']) {
      await page.goto(url + route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(400);
      await page.emulateMedia({ media: 'screen' });
      const s = await page.evaluate(find);
      await page.emulateMedia({ media: 'print' });
      await page.waitForTimeout(200);
      const p = await page.evaluate(find);
      const lost = p.map((x, i) => ({ ...x, was: s[i] && s[i].vis })).filter(x => x.was && !x.vis);
      console.log(`\n### ${loc} ${route}: ${lost.length} heading(s) visible on screen, hidden in print`);
      lost.slice(0, 10).forEach(x => console.log(`  "${x.text}"  <= ${x.chain}`));
    }
    await page.close();
    await new Promise(r => server.close(r));
  }
  await browser.close();
})();
