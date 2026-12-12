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

const SELS = ['.module-guide', '.local-index', '.thread', '.chips', '.filters', '.progress', '.view-head .toolbar', '.toolbar', '.actions', '.as-actions', '.v3-topic-tools', '.search', '.fact-strip', '.swipe-hint', '.video-card', '.guide-main'];

const probe = (sels) => {
  const out = {};
  const main = document.querySelector('main') || document.body;
  const total = (main.innerText || '').length;
  out.mainText = total;
  out.blocks = sels.map(s => {
    const els = [...document.querySelectorAll(s)];
    return {
      s, n: els.length,
      chars: els.reduce((a, e) => a + (e.innerText || '').trim().length, 0),
      sample: (els[0] && (els[0].innerText || '').trim().slice(0, 70)) || ''
    };
  }).filter(b => b.n > 0);
  return out;
};

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (const loc of ['en', 'ar']) {
    const { server, url } = await serve(path.join('/workspace/audit-academy', loc));
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    for (const route of ['/learn/', '/standards/', '/reference.html']) {
      await page.goto(url + route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      await page.emulateMedia({ media: 'screen' });
      const screen = await page.evaluate(probe, SELS);
      await page.emulateMedia({ media: 'print' });
      await page.waitForTimeout(200);
      const print = await page.evaluate(probe, SELS);
      console.log(`\n### ${loc} ${route}  main text: screen=${screen.mainText} print=${print.mainText}`);
      for (const b of screen.blocks) {
        console.log(`  ${b.s.padEnd(22)} n=${String(b.n).padEnd(4)} chars=${String(b.chars).padEnd(7)} ${b.sample.replace(/\s+/g, ' ')}`);
      }
    }
    await page.close();
    await new Promise(r => server.close(r));
  }
  await browser.close();
})();
