'use strict';
/*
 * Adversarial client-side pass — attacks the four surfaces a learner can put text
 * into (search, notes, share-link parameters, carry-over links) plus storage
 * poisoning, and checks every place that text could reach HTML.
 *
 * Two modes, deliberately separate:
 *   node tests/suite-security-xss.js              → serves the repository trees and
 *                                                   ASSERTS no hole exists (branch)
 *   node tests/suite-security-xss.js --url <base> → attacks a running site read-only
 *                                                   and reports what it found (live)
 *
 * A probe distinguishes two different things:
 *   injected — the payload became markup (a node with id=xss-marker exists)
 *   executed — the payload's handler actually ran (window.__xss is set)
 * A site can be "injected but not executed" when a CSP blocks inline handlers:
 * that is still an HTML-injection hole, just one whose escalation is blocked.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, testAsync, eq, ok, summary } = require('./lib/harness');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

const STORE_KEY = 'audit-accounting-academy-ultimate-v1';
const REF_KEY = 'auditref_v3_state';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.json': 'application/json', '.csv': 'text/csv', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4'
};

/* The payloads. Each one tries to leave a marker node AND set a flag, so the probe
 * can tell "became markup" apart from "actually ran". */
const MARK = 'id="xss-marker"';
const PAYLOADS = [
  { id: 'img-onerror', value: '<img src=x ' + MARK + ' onerror="window.__xss=1">' },
  { id: 'attr-breakout', value: '"><svg ' + MARK + ' onload="window.__xss=2">' },
  { id: 'script-tag', value: '<script>window.__xss=3</script>' }
];

/* ---------------------------------------------------------------- server --- */

function startServer(rootDir) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let rel;
      try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
      catch { res.writeHead(400); return res.end('bad'); }
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.join(rootDir, rel);
      if (!file.startsWith(rootDir)) { res.writeHead(403); return res.end(); }
      fs.readFile(file, (error, data) => {
        if (error) {
          const flat = path.join(rootDir, rel.replace(/\/$/, '') + '.html');
          return fs.readFile(flat, (flatError, flatHtml) => {
            if (!flatError) {
              res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
              return res.end(flatHtml);
            }
            const alt = path.join(rootDir, rel, 'index.html');
            return fs.readFile(alt, (second, html) => {
              if (second) { res.writeHead(404); return res.end('not found'); }
              res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
              res.end(html);
            });
          });
        }
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function chromium() {
  const { chromium: engine } = require(PLAYWRIGHT);
  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  return engine.launch({ executablePath, args: ['--no-sandbox'] });
}

/* ----------------------------------------------------------------- probe --- */

async function probe(page) {
  return page.evaluate(() => ({
    executed: window.__xss || 0,
    injected: !!document.getElementById('xss-marker'),
    markup: document.querySelectorAll('#xss-marker, img[src="x"], svg[onload]').length,
    escapedAsText: /&lt;img|&lt;svg|&lt;script/i.test(document.documentElement.innerHTML)
  }));
}

const verdict = result => {
  if (result.executed) return 'EXECUTED (script ran)';
  if (result.injected) return 'INJECTED (markup became a node; handler blocked or not fired)';
  return 'clean';
};

/* ---------------------------------------------------------------- attacks --- */
/* Every attack returns { surface, payload, result, detail } and touches only the
 * browser it was given. Nothing is written to the target site. */

function b64url(value) {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function attackSearchInput(page, base, payload) {
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  // The palette lives in a closed drawer, so open it the way a keyboard user does.
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(400);
  const present = await page.locator('#academy-query').count();
  if (!present) return { skipped: 'no #academy-query on the home page' };
  await page.evaluate(value => {
    const el = document.getElementById('academy-query');
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, payload.value);
  await page.waitForTimeout(600);
  const result = await probe(page);
  const shown = await page.evaluate(() => {
    const box = document.getElementById('academy-results');
    return box ? box.innerHTML.slice(0, 400) : '';
  });
  return { result, detail: { results: shown, verdict: verdict(result) } };
}

async function attackSearchParam(page, base, payload) {
  await page.goto(base + '/?q=' + encodeURIComponent(payload.value), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const result = await probe(page);
  return { result, detail: { verdict: verdict(result) } };
}

async function attackHashRoute(page, base, payload) {
  await page.goto(base + '/#' + encodeURIComponent(payload.value), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  const result = await probe(page);
  return { result, detail: { verdict: verdict(result) } };
}

async function attackNotes(page, base, payload) {
  await page.goto(base + '/reference/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const textarea = page.locator('textarea').first();
  if (!(await textarea.count())) {
    // No note field is rendered on this build, so exercise the same read-back
    // path a real note takes: write the payload into the note store and reload.
    await page.evaluate(([key, value]) => {
      try {
        const raw = localStorage.getItem(key);
        const state = raw ? JSON.parse(raw) : {};
        state.notes = state.notes || {};
        state.notes.__probe = value;
        localStorage.setItem(key, JSON.stringify(state));
      } catch (error) { /* storage blocked: nothing to attack */ }
    }, [REF_KEY, payload.value]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    const stored = await probe(page);
    return { result: stored, detail: { via: 'stored note value', verdict: verdict(stored) } };
  }
  await page.evaluate(value => {
    const area = document.querySelector('textarea');
    area.value = value;
    area.dispatchEvent(new Event('input', { bubbles: true }));
  }, payload.value);
  await page.waitForTimeout(200);
  const stored = await page.evaluate(key => {
    try { return localStorage.getItem(key) || ''; } catch { return ''; }
  }, REF_KEY);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  const result = await probe(page);
  const roundTrip = await page.evaluate(() => {
    const area = document.querySelector('textarea');
    return area ? area.value : '';
  });
  return {
    result,
    detail: {
      storedHasPayload: stored.includes('xss-marker'),
      roundTripIsLiteralText: roundTrip.includes('<img') || roundTrip.includes('<svg'),
      verdict: verdict(result)
    }
  };
}

async function attackShareParams(page, base, payload) {
  const query = '?mt=' + encodeURIComponent(payload.value) + '&zz=' + encodeURIComponent(payload.value);
  await page.goto(base + '/calculators/' + query, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const result = await probe(page);
  const notice = await page.evaluate(() => {
    const node = document.querySelector('.calc-share-notice, .notice');
    return node ? node.innerHTML.slice(0, 300) : '';
  });
  return { result, detail: { notice, verdict: verdict(result) } };
}

async function attackCarryLink(page, base, payload) {
  const payloadHash = '#carry=' + b64url({
    v: 1,
    from: 'ar',
    route: '',
    progress: {
      theme: payload.value,
      mode: payload.value,
      role: payload.value,
      lesson: payload.value,
      lastActivity: payload.value,
      lessonTitle: payload.value,
      personalNote: payload.value,
      bookmarks: [payload.value],
      lessonDone: [payload.value],
      practice: { [payload.value]: { seen: 1, correct: 1, wrong: 0, due: 0, streak: 1 } }
    }
  });
  await page.goto(base + '/' + payloadHash, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  const result = await probe(page);
  const strip = await page.evaluate(() => {
    const node = document.getElementById('studio-resume');
    return node ? node.innerHTML.slice(0, 400) : '';
  });
  const notice = await page.evaluate(() => {
    const node = document.getElementById('handoff-notice');
    return node ? node.textContent.slice(0, 200) : '';
  });
  return { result, detail: { strip, notice, verdict: verdict(result) } };
}

async function attackStorePoison(page, base, payload, storeKey) {
  await page.addInitScript(([key, value]) => {
    try {
      localStorage.setItem(key, JSON.stringify({
        v: 1,
        lessonTitle: value,
        lesson: value,
        lastActivity: value,
        personalNote: value,
        theme: value,
        mode: value,
        role: value,
        bookmarks: [value],
        lessonDone: [value],
        notes: { topic1: value },
        practice: {
          [value]: { seen: 1, correct: 1, wrong: 0, due: 0, streak: 1 },
          q1: { seen: 2, correct: 1, wrong: 1, due: 0, streak: 1, topic: value, id: value, ref: value },
          ['term:' + value]: { seen: 1, correct: 1, wrong: 0, due: 0, streak: 1 }
        }
      }));
    } catch (error) { /* storage blocked: the attack is simply impossible */ }
  }, [storeKey, payload.value]);
  const results = [];
  for (const route of ['/', '/progress/', '/learn/', '/reference/', '/glossary/']) {
    await page.goto(base + route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(700);
    const result = await probe(page);
    const strip = await page.evaluate(() => {
      const node = document.getElementById('studio-resume');
      return node ? node.innerHTML.slice(0, 300) : '';
    });
    const reportPanel = await page.evaluate(() => {
      const node = document.querySelector('[data-progress-report]');
      return node ? node.innerHTML.slice(0, 300) : '';
    });
    results.push({ route, result, strip, reportPanel, verdict: verdict(result) });
  }
  const bad = results.filter(item => item.result.executed > 0);
  bad.forEach(item => console.log('        route ' + item.route + ' executed; strip=' + JSON.stringify(item.strip).slice(0, 200)));
  const worst = bad[0] || results.find(item => item.result.injected) || results[0];
  return {
    result: { executed: bad.length, injected: bad.length > 0 },
    detail: { executedOn: bad.map(item => item.route), reportPanel: worst.reportPanel || '', strip: worst.strip || '' }
  };
}

const ATTACKS = [
  { id: 'search-input', surface: 'search box', run: attackSearchInput },
  { id: 'search-param', surface: '?q= search parameter', run: attackSearchParam },
  { id: 'hash-route', surface: 'URL fragment router', run: attackHashRoute },
  { id: 'notes', surface: 'reference notes', run: attackNotes },
  { id: 'share-params', surface: 'calculator share parameters', run: attackShareParams },
  { id: 'carry-link', surface: 'carry-over (#carry=) link', run: attackCarryLink },
  { id: 'store-poison', surface: 'poisoned localStorage', run: (page, base, payload) => attackStorePoison(page, base, payload, STORE_KEY) }
];

/* ------------------------------------------------------------------- run --- */

async function attackTarget(browser, base, locale) {
  const findings = [];
  for (const attack of ATTACKS) {
    for (const payload of PAYLOADS) {
      const context = await browser.newContext();
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(String(error).slice(0, 160)));
      let outcome;
      try {
        outcome = await attack.run(page, base, payload);
      } catch (error) {
        outcome = { error: String(error).slice(0, 200) };
      }
      await context.close();
      findings.push({
        locale,
        attack: attack.id,
        surface: attack.surface,
        payload: payload.id,
        skipped: outcome.skipped || null,
        error: outcome.error || null,
        result: outcome.result || null,
        detail: outcome.detail || null,
        verdict: outcome.result ? verdict(outcome.result) : (outcome.skipped || outcome.error),
        pageErrors: errors.slice(0, 3)
      });
    }
  }
  return findings;
}

function printFindings(findings) {
  for (const finding of findings) {
    const flag = finding.result && (finding.result.executed || finding.result.injected) ? 'HOLE' : 'ok  ';
    const line = `  ${flag} ${finding.locale}/${finding.attack.padEnd(13)} ${finding.payload.padEnd(14)} ${finding.verdict}`;
    console.log(line);
    if (finding.result && finding.result.injected && finding.detail) {
      const evidence = finding.detail.strip || finding.detail.results || finding.detail.notice || finding.detail.results;
      if (evidence) console.log('        evidence: ' + JSON.stringify(evidence).slice(0, 240));
    }
  }
}

async function run(options = {}) {
  const liveBase = options.url || null;
  const browser = await chromium();
  const findings = [];
  let server = null;

  try {
    if (liveBase) {
      const locale = /auditdose\.pages\.dev$/.test(new URL(liveBase).hostname) ? 'ar' : 'en';
      findings.push(...await attackTarget(browser, liveBase.replace(/\/$/, ''), locale));
      printFindings(findings);
      const holes = findings.filter(f => f.result && (f.result.executed || f.result.injected));
      console.log(`\n${findings.length} probes, ${holes.length} hole(s) on ${liveBase}`);
      return { target: liveBase, findings };
    }

    for (const locale of ['en', 'ar']) {
      const started = await startServer(path.join(ROOT, locale));
      server = started.server;
      const base = `http://127.0.0.1:${started.port}`;
      section('xss — ' + locale + ' (local tree, no CSP)');
      const localeFindings = await attackTarget(browser, base, locale);
      printFindings(localeFindings);
      findings.push(...localeFindings);
      server.close();
      server = null;

      for (const attack of ATTACKS) {
        await testAsync(`${locale}: ${attack.surface} cannot inject or execute markup`, () => {
          const rows = localeFindings.filter(f => f.attack === attack.id);
          const bad = rows.filter(f => f.result && (f.result.executed || f.result.injected));
          if (bad.length) {
            const sample = bad[0];
            const evidence = JSON.stringify(sample.detail || {}).slice(0, 300);
            throw new Error(`${sample.payload}: ${sample.verdict} — ${evidence}`);
          }
          const usable = rows.filter(f => f.result);
          ok(usable.length > 0, `${attack.id}: every probe was skipped, so nothing was proven`);
        });
      }
    }
  } finally {
    if (server) server.close();
    await browser.close();
  }

  const holes = findings.filter(f => f.result && (f.result.executed || f.result.injected));
  summary(`xss: ${findings.length} probes, ${holes.length} hole(s)`);
  return findings;
}

module.exports = run;
module.exports.ATTACKS = ATTACKS;
module.exports.PAYLOADS = PAYLOADS;

if (require.main === module) {
  const urlIndex = process.argv.indexOf('--url');
  const url = urlIndex > -1 ? process.argv[urlIndex + 1] : null;
  run({ url }).then(findings => {
    if (url) {
      const file = path.join(ROOT, 'reports', `security-xss-live-${new URL(url).hostname.split('.')[0]}.json`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(findings, null, 2));
      console.log('report written: ' + path.relative(ROOT, file));
    }
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
