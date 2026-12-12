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

const SELS = ['nav', '.module-guide', '.guide-main', '.thread', '.local-index', '.side', '.fields', '.v3-topic-tools', '.actions', '.chips', '.progress', '.toolbar', 'input', 'select', 'footer', '.mast', '.rail'];

const probe = (sels) => {
  const vis = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 1 && r.height > 1;
  };
  const main = document.querySelector('main') || document.body;
  const out = { mainText: (main.innerText || '').length, blocks: [] };
  for (const s of sels) {
    const els = [...document.querySelectorAll(s)];
    if (!els.length) continue;
    const shown = els.filter(vis);
    out.blocks.push({
      s, n: els.length, shown: shown.length,
      hiddenChars: els.filter(e => !vis(e)).reduce((a, e) => a + (e.innerText || '').trim().length, 0),
      sample: (shown[0] && (shown[0].innerText || '').trim().slice(0, 60).replace(/\s+/g, ' ')) || ''
    });
  }
  return out;
};

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const rootArg = process.argv[2] || '/workspace/audit-academy';
  for (const loc of ['en', 'ar']) {
    const { server, url } = await serve(path.join(rootArg, loc));
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    for (const route of ['/learn/', '/standards/', '/reference.html']) {
      await page.goto(url + route, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      await page.emulateMedia({ media: 'screen' });
      const screen = await page.evaluate(probe, SELS);
      await page.emulateMedia({ media: 'print' });
      await page.waitForTimeout(250);
      const print = await page.evaluate(probe, SELS);
      console.log(`\n### ${loc} ${route}  mainText screen=${screen.mainText} print=${print.mainText} (${(100 * print.mainText / Math.max(1, screen.mainText)).toFixed(1)}%)`);
      for (const b of print.blocks) {
        const flag = b.shown === 0 ? 'HIDDEN' : b.shown === b.n ? 'kept' : 'partial';
        console.log(`  ${b.s.padEnd(16)} n=${String(b.n).padEnd(4)} shown=${String(b.shown).padEnd(4)} ${flag.padEnd(8)} hiddenChars=${String(b.hiddenChars).padEnd(6)} ${b.sample}`);
      }
    }
    await page.close();
    await new Promise(r => server.close(r));
  }
  await browser.close();
})();
