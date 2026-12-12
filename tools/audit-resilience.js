'use strict';
/* Resilience audit for the academy, live or local.
 *
 *   node tools/audit-resilience.js                 # live AR + EN
 *   node tools/audit-resilience.js --local         # serve <locale>/ trees on localhost
 *   node tools/audit-resilience.js --locale=ar --only=corrupt
 *   node tools/audit-resilience.js --json --gate   # exit 1 when progress is lost silently
 *
 * Five hostile conditions a learner actually hits:
 *
 *   corrupt   the stored progress value is unparseable (partial write, extension,
 *             interrupted sync). Does the app notice, keep a copy, and say so?
 *   quota     localStorage is full. Does a save fail loudly or vanish?
 *   disabled  storage access throws (Safari private mode, blocked cookies).
 *   nojs      JavaScript is off. Is there readable content and an honest note?
 *   slow      ~100 kbps + 400 ms latency. When does content appear, and is
 *             anything on screen meanwhile?
 *
 * "Silent loss" is the verdict that matters: the learner's data changed or
 * failed to change and no visible message told them.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');
const CHROME_BIN = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';
const LIVE = { ar: 'https://auditdose.pages.dev', en: 'https://auditdose-en.pages.dev' };
const STORE = 'audit-accounting-academy-ultimate-v1';
const REF_STORE = 'auditref_realestate_v4';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon'
};

function serve(base) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.join(base, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!path.extname(file)) {
      for (const candidate of [file + '.html', path.join(file, 'index.html')]) {
        if (fs.existsSync(candidate)) { file = candidate; break; }
      }
    }
    if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return;
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, base: 'http://127.0.0.1:' + server.address().port })));
}

const NOTICE = '#durable-warning, .notice.warning, .notice[role="alert"], [role="alert"], #storage-notice';

async function visibleNotices(page) {
  return page.evaluate(sel => {
    const out = [];
    document.querySelectorAll(sel).forEach(el => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const shown = style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
      if (shown) out.push((el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160));
    });
    return out;
  }, NOTICE).catch(() => []);
}

async function mainText(page) {
  return page.evaluate(() => {
    const main = document.getElementById('main') || document.body;
    return ((main && main.innerText) || '').replace(/\s+/g, ' ').trim();
  }).catch(() => '');
}

/* ---------- scenarios ---------------------------------------------------- */

async function scenarioCorrupt(browser, base, locale, log) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error.message || error).slice(0, 200)));
  const result = { scenario: 'corrupt', locale, route: '/progress/', errors, notice: [], backups: [], before: null, after: null };
  try {
    await page.goto(base + '/progress/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(600);
    // Seed a half-written value, then reload so the app loads it for real.
    await page.evaluate(store => {
      localStorage.clear();
      localStorage.setItem(store, '{"practice":{"q-isa540":{"seen":4,"correct":3},"q-ifrs15":{"seen":2}},"lessonDone":["l3","l7"],"bookmarks":["b1"]');
    }, STORE);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1200);
    result.before = await page.evaluate(store => {
      const keys = Object.keys(localStorage).filter(key => key.startsWith(store + '-corrupt'));
      return { raw: (localStorage.getItem(store) || '').slice(0, 80), backups: keys.length };
    }, STORE).catch(() => null);
    result.notice = await visibleNotices(page);
    result.text = (await mainText(page)).slice(0, 300);
    result.progressShown = /0\s*\/|no progress|start/i.test(result.text) ? 'looks empty' : 'has content';
    // The learner keeps working: the next save persists the empty in-memory
    // state over the unreadable value, so the old progress is gone for good.
    const note = page.locator('#personal-note');
    if (await note.count()) {
      await note.fill('Checking whether my saved progress survived.');
      const save = page.locator('#save-note');
      if (await save.count()) await save.click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    result.after = await page.evaluate(store => {
      const raw = localStorage.getItem(store) || '';
      let parsed = null;
      try { parsed = JSON.parse(raw); } catch (error) { parsed = null; }
      return { raw: raw.slice(0, 60), valid: !!parsed, keys: parsed ? Object.keys(parsed) : [] };
    }, STORE).catch(() => null);
    result.noteStatus = await page.evaluate(() => (document.getElementById('note-status') || {}).textContent || '').catch(() => '');
    result.noticeAfter = await visibleNotices(page);
    result.corruptBackupKept = !!(result.before && result.before.backups > 0);
    result.progressWiped = !!(result.before && result.after && result.before.raw !== result.after.raw && result.after.valid);
    result.toldLearner = result.notice.length > 0 || (result.noticeAfter || []).length > 0;
    result.silent = !result.toldLearner;
  } catch (error) {
    result.fatal = String(error.message || error).slice(0, 200);
  }
  await context.close();
  log(result);
  return result;
}

async function scenarioQuota(browser, base, locale, log) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error.message || error).slice(0, 200)));
  const result = { scenario: 'quota', locale, route: '/reference/', errors, notice: [] };
  try {
    await page.goto(base + '/progress/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(800);
    // Fill the origin's quota, leaving almost no room.
    result.fill = await page.evaluate(() => {
      const chunk = 'x'.repeat(128 * 1024);
      let index = 0;
      try { for (; index < 400; index += 1) localStorage.setItem('filler-' + index, chunk); } catch (error) { /* quota reached */ }
      // Give back just enough for a small write, so the app's own save is
      // attempted and fails on size rather than on a blocked origin.
      while (index > 0) {
        index -= 1;
        localStorage.removeItem('filler-' + index);
        try { localStorage.setItem('probe', 'x'.repeat(256)); localStorage.removeItem('probe'); break; } catch (error) {}
      }
      return { filledKb: index * 128, roomForApp: (() => { try { localStorage.setItem('probe', 'x'.repeat(8192)); localStorage.removeItem('probe'); return '8KB+'; } catch (error) { return '<8KB'; } })() };
    });
    const before = await page.evaluate(store => localStorage.getItem(store), STORE);
    result.acted = false;
    const note = page.locator('#personal-note');
    if (await note.count()) {
      await note.fill('A note long enough that saving it cannot fit in what is left: ' + 'x'.repeat(3000));
      const save = page.locator('#save-note');
      if (await save.count()) { await save.click({ timeout: 5000 }).catch(() => {}); result.acted = true; }
    }
    await page.waitForTimeout(600);
    const after = await page.evaluate(store => localStorage.getItem(store), STORE);
    result.notice = await visibleNotices(page);
    result.noteStatus = await page.evaluate(() => (document.getElementById('note-status') || {}).textContent || '').catch(() => '');
    result.storedChanged = before !== after;
    result.claimsSaved = /saved|تم الحفظ|حُفظ/i.test(result.noteStatus || '');
    result.toldLearner = result.notice.length > 0;
    result.silent = result.acted && !result.storedChanged && !result.toldLearner;
  } catch (error) {
    result.fatal = String(error.message || error).slice(0, 200);
  }
  await context.close();
  log(result);
  return result;
}

async function scenarioDisabled(browser, base, locale, log) {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const deny = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
    Object.defineProperty(window, 'localStorage', { configurable: true, get: deny });
    Object.defineProperty(window, 'sessionStorage', { configurable: true, get: deny });
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error.message || error).slice(0, 200)));
  const result = { scenario: 'disabled', locale, route: '/learn/', errors, notice: [] };
  try {
    await page.goto(base + '/learn/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    const text = await mainText(page);
    result.textChars = text.length;
    result.usable = text.length > 400;
    result.notice = await visibleNotices(page);
    result.toldLearner = result.notice.length > 0;
    result.crashed = errors.length > 0;
    // The learner still expects their work to be remembered.
    await page.goto(base + '/progress/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(1000);
    result.progressText = (await mainText(page)).slice(0, 240);
    result.progressNotice = await visibleNotices(page);
    result.silent = result.usable && !result.toldLearner && !(result.progressNotice || []).length;
  } catch (error) {
    result.fatal = String(error.message || error).slice(0, 200);
  }
  await context.close();
  log(result);
  return result;
}

async function scenarioNoJs(browser, base, locale, log) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const result = { scenario: 'nojs', locale, routes: [] };
  try {
    for (const route of ['/', '/learn/', '/progress/', '/calculators/']) {
      await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(200);
      const data = await page.evaluate(() => {
        const main = document.getElementById('main') || document.body;
        const noscript = document.querySelector('noscript');
        const links = document.querySelectorAll('a[href]').length;
        const visible = el => {
          if (!el) return false;
          const style = getComputedStyle(el);
          const box = el.getBoundingClientRect();
          return style.display !== 'none' && box.width > 0 && box.height > 0;
        };
        return {
          textChars: ((main && main.innerText) || '').replace(/\s+/g, ' ').trim().length,
          noscriptText: noscript ? noscript.textContent.replace(/\s+/g, ' ').trim() : '',
          noscriptVisible: visible(noscript),
          links
        };
      }).catch(() => ({ textChars: 0, links: 0 }));
      result.routes.push(Object.assign({ route }, data));
    }
    result.toldLearner = result.routes.some(item => item.noscriptVisible && /javascript/i.test(item.noscriptText || ''));
    result.readable = result.routes.filter(item => item.textChars > 400).length;
  } catch (error) {
    result.fatal = String(error.message || error).slice(0, 200);
  }
  await context.close();
  log(result);
  return result;
}

async function scenarioSlow(browser, base, locale, log) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const result = { scenario: 'slow', locale, route: '/learn/' };
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 400, downloadThroughput: 100 * 1024 / 8, uploadThroughput: 40 * 1024 / 8
    });
    let bytes = 0;
    page.on('response', async response => {
      try { const headers = await response.allHeaders(); bytes += Number(headers['content-length'] || 0) || 0; } catch (error) {}
    });
    const started = Date.now();
    const nav = await page.goto(base + '/learn/', { waitUntil: 'commit', timeout: 60000 }).catch(() => null);
    const marks = { commit: Date.now() - started };
    const read = async () => page.evaluate(() => {
      const main = document.getElementById('main') || document.body;
      return {
        chars: ((main && main.innerText) || '').replace(/\s+/g, ' ').trim().length,
        ready: document.readyState,
        loading: /loading|جارٍ|جار التحميل/i.test(document.body ? document.body.innerText.slice(0, 400) : '')
      };
    }).catch(() => ({ chars: 0, ready: 'unavailable', loading: false }));
    const samples = [];
    for (let elapsed = 0; elapsed < 20000; elapsed += 1000) {
      await page.waitForTimeout(1000);
      const sample = await read();
      samples.push({ at: Date.now() - started, chars: sample.chars, ready: sample.ready, loading: sample.loading });
      if (sample.chars > 400) break;
    }
    result.firstContentMs = (samples.find(sample => sample.chars > 400) || {}).at || null;
    result.loaded = samples.some(sample => sample.ready === 'complete');
    result.loadingIndicator = samples.some(sample => sample.loading);
    result.samples = samples;
    result.transferKb = Math.round(bytes / 1024);
    result.blankForSeconds = result.firstContentMs ? Math.round(result.firstContentMs / 1000) : '>30';
    // What the browser must fetch before it can paint text. Read from the
    // source: mid-download the DOM does not contain the later tags yet.
    try {
      const html = await (await fetch(base + '/learn/')).text();
      const scriptTags = html.match(/<script\b[^>]*src="[^"]*"[^>]*>/g) || [];
      result.blocking = {
        blockingScripts: scriptTags.filter(tag => !/\bdefer\b|\basync\b/.test(tag)).length,
        deferredScripts: scriptTags.filter(tag => /\bdefer\b|\basync\b/.test(tag)).length,
        stylesheets: (html.match(/<link\b[^>]*rel="stylesheet"[^>]*>/g) || []).length,
        htmlKb: Math.round(html.length / 1024)
      };
    } catch (error) { result.blocking = { error: String(error.message || error).slice(0, 120) }; }
    result.silent = result.firstContentMs === null;
  } catch (error) {
    result.fatal = String(error.message || error).slice(0, 200);
  }
  await context.close();
  log(result);
  return result;
}

/* ---------- runner ------------------------------------------------------- */

const SCENARIOS = { corrupt: scenarioCorrupt, quota: scenarioQuota, disabled: scenarioDisabled, nojs: scenarioNoJs, slow: scenarioSlow };

(async () => {
  const args = process.argv.slice(2);
  const flag = name => args.includes('--' + name);
  const value = name => (args.find(item => item.startsWith('--' + name + '=')) || '').split('=')[1];
  const local = flag('local');
  const json = flag('json');
  const gate = flag('gate');
  const locales = (value('locale') || 'en,ar').split(',').filter(Boolean);
  const only = (value('only') || 'corrupt,quota,disabled,nojs,slow').split(',').filter(Boolean);
  const log = json ? () => {} : result => {
    const line = [`[${result.locale}] ${result.scenario}`];
    if (result.fatal) line.push('FATAL ' + result.fatal);
    if (result.silent !== undefined) line.push(result.silent ? 'SILENT' : 'told learner');
    if (result.notice && result.notice.length) line.push('notice: ' + result.notice[0].slice(0, 70));
    console.log(line.join(' | '));
  };

  const servers = [];
  const results = [];
  const browser = await chromium.launch({ executablePath: CHROME_BIN, args: ['--no-sandbox'] });
  try {
    for (const locale of locales) {
      let base = LIVE[locale];
      if (local) {
        const started = await serve(path.join(ROOT, locale));
        servers.push(started.server);
        base = started.base;
      }
      for (const name of only) {
        const scenario = SCENARIOS[name];
        if (!scenario) { console.error('unknown scenario: ' + name); continue; }
        results.push(await scenario(browser, base, locale, log));
      }
    }
  } finally {
    await browser.close();
    for (const server of servers) server.close();
  }

  if (json) console.log(JSON.stringify({ mode: local ? 'local' : 'live', results }, null, 2));
  const silent = results.filter(result => result.silent);
  const fatals = results.filter(result => result.fatal || (result.errors && result.errors.length));
  if (!json) {
    console.log('\n' + '='.repeat(64));
    console.log(`silent failures: ${silent.length}   errors: ${fatals.length}   scenarios: ${results.length}`);
    for (const result of silent) console.log(`  SILENT  [${result.locale}] ${result.scenario}`);
  }
  if (gate && silent.length) process.exit(1);
})().catch(error => { console.error(error); process.exit(2); });
