'use strict';
/* Serves each locale tree as its own origin (as Cloudflare Pages does), loads the
 * heaviest routes at desktop and mobile, and reports real image bytes transferred,
 * the candidate each <img> actually chose, and whether anything failed to render. */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = '/workspace/audit-academy';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8'
};

function serve(base) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(base, p);
      if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const ROUTES = ['/', '/reference/', '/learn/', '/videos/', '/reviewroom/'];

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome' });
  for (const loc of ['en', 'ar']) {
    const server = await serve(path.join(ROOT, loc));
    const origin = `http://127.0.0.1:${server.address().port}`;
    for (const [label, vp] of [['desktop 1280 dpr1', { width: 1280, height: 900, deviceScaleFactor: 1 }],
                               ['mobile 390 dpr3', { width: 390, height: 844, deviceScaleFactor: 3 }]]) {
      for (const route of ROUTES) {
        const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.deviceScaleFactor });
        const page = await ctx.newPage();
        const bytes = new Map();
        page.on('response', async r => {
          if (r.request().resourceType() !== 'image') return;
          try { bytes.set(path.basename(new URL(r.url()).pathname), (await r.body()).length); } catch {}
        });
        await page.goto(origin + route, { waitUntil: 'load' });
        /* lazy images only load once they near the viewport: walk the page first, else
         * every below-fold image would be misread as broken */
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 600) {
            window.scrollTo(0, y);
            await new Promise(r => setTimeout(r, 60));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(1500);
        const imgs = await page.evaluate(() => Array.from(document.images).map(i => ({
          file: (i.currentSrc || i.src).split('/').pop(),
          natural: `${i.naturalWidth}x${i.naturalHeight}`,
          shown: `${Math.round(i.getBoundingClientRect().width)}x${Math.round(i.getBoundingClientRect().height)}`,
          status: !i.complete ? 'pending' : (i.naturalWidth > 0 ? 'rendered' : 'BROKEN')
        })));
        const hero = await page.evaluate(() => getComputedStyle(document.querySelector('.studio-hero, .hero, header') || document.body, '::before').backgroundImage);
        const total = [...bytes.values()].reduce((a, b) => a + b, 0);
        const broken = imgs.filter(i => i.status === 'BROKEN');
        console.log(`\n${loc} ${route}  [${label}]`);
        console.log(`  images: ${imgs.length}  transferred: ${total.toLocaleString()} B  broken: ${broken.length}`);
        for (const [f, b] of [...bytes.entries()].sort((a, b) => b[1] - a[1])) console.log(`    ${f.padEnd(28)} ${b.toLocaleString()} B`);
        for (const i of imgs) console.log(`    ${i.file.padEnd(28)} natural ${i.natural.padEnd(10)} shown ${i.shown.padEnd(10)} ${i.status}`);
        if (hero && hero !== 'none') console.log(`  hero background: ${hero.replace(/^.*\/([^/"')]+).*$/, '$1')}`);
        if (broken.length) console.log('  BROKEN IMAGES: ' + broken.map(b => b.file).join(', '));
        await ctx.close();
      }
    }
    server.close();
  }
  await browser.close();
})();
