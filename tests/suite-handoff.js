#!/usr/bin/env node
'use strict';
/*
 * Language hand-off regression suite.
 *
 * The Arabic site (auditdose.pages.dev) and the English site
 * (auditdose-en.pages.dev) are separate origins, so each has its own
 * localStorage. Before this change, switching language silently abandoned the
 * learner's progress. These tests prove three things:
 *
 *   1. The merge is safe  — existing saved work on the receiving side is never
 *      deleted or overwritten by a conflicting value from the other side.
 *   2. The transport works — real UTF-8 (Arabic notes, emoji) survives the URL
 *      fragment in both directions, and a corrupted payload changes nothing.
 *   3. The switch works   — two genuine origins in Chromium, clicked both ways,
 *      with the payload verified never to reach the server.
 *
 * The vm tests execute the real shipped core.js from en/assets or ar/assets;
 * nothing here reimplements the logic under test.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');

const {
  ROOT, buildSandbox, section, test, testAsync, eq, ok, throws
} = require('./lib/harness');

const STORE_KEY = 'audit-accounting-academy-ultimate-v1';

/* ------------------------------------------------------------------ helpers */

/**
 * Run the real core.js for one locale inside the shared sandbox and return the
 * public API it exposes, plus the storage it wrote and any history rewrites.
 */
function loadCore(lang, options) {
  const opts = options || {};
  const file = path.join(ROOT, lang, 'assets', 'core.js');
  // core.js assigns its API to a lexical const, so capture it for assertions.
  const source = fs.readFileSync(file, 'utf8') + '\n;globalThis.__academyApi = Academy;';
  const sandbox = buildSandbox({ lang, storage: opts.storage || {} });
  // Browsers provide btoa/atob; the vm sandbox does not. Match browser
  // semantics exactly (latin1 binary string <-> base64) so the payload code is
  // exercised unmodified rather than stubbed out.
  sandbox.btoa = value => Buffer.from(value, 'latin1').toString('base64');
  sandbox.atob = value => Buffer.from(value, 'base64').toString('latin1');
  sandbox.location = {
    hash: opts.hash || '',
    href: 'http://localhost/',
    pathname: opts.pathname || '/',
    search: '',
    reload() {}
  };
  const replaced = [];
  sandbox.history = {
    pushState() {},
    replaceState(_state, _title, url) {
      replaced.push(url);
      sandbox.location.hash = url.includes('#') ? '#' + url.split('#').slice(1).join('#') : '';
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: path.relative(ROOT, file) });
  return { api: sandbox.__academyApi, storage: sandbox.localStorage, replaced, sandbox };
}

/** Storage seeded the way a real learner's browser already holds it. */
function seed(progress) {
  return {
    [STORE_KEY]: JSON.stringify(Object.assign({
      bookmarks: [], lessonDone: [], practice: {}, theme: 'light'
    }, progress))
  };
}

function saved(storage) {
  return JSON.parse(storage.getItem(STORE_KEY));
}

/** Minimal static file server; one per locale tree, so ports differ => origins differ. */
function serve(rootDir) {
  const requests = [];
  const server = http.createServer((request, response) => {
    const raw = decodeURIComponent((request.url || '/').split('?')[0].split('#')[0]);
    requests.push(request.url || '');
    let file = path.join(rootDir, raw === '/' ? 'index.html' : raw);
    if (!file.startsWith(rootDir)) { response.writeHead(403); response.end(); return; }
    try {
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    } catch { response.writeHead(404); response.end('not found'); return; }
    fs.readFile(file, (error, buffer) => {
      if (error) { response.writeHead(404); response.end('not found'); return; }
      const type = file.endsWith('.js') ? 'text/javascript'
        : file.endsWith('.css') ? 'text/css'
        : file.endsWith('.html') ? 'text/html; charset=utf-8'
        : 'application/octet-stream';
      response.writeHead(200, { 'content-type': type });
      response.end(buffer);
    });
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, requests, origin: 'http://127.0.0.1:' + server.address().port }));
  });
}

function loadPlaywright() {
  const candidates = ['playwright', '/opt/appjet/browser/node_modules/playwright/index.js'];
  for (const candidate of candidates) {
    try { return require(candidate); } catch { /* try next */ }
  }
  return null;
}

/* -------------------------------------------------------------------- suite */

module.exports = async function run() {
  /* ================================================ 1. transport integrity */
  section('transport: the progress payload survives the URL fragment');

  test('round-trips Arabic, diacritics and emoji without corruption', () => {
    const { api } = loadCore('en');
    const note = 'ملاحظة المراجع: اختبار انخفاض القيمة — IAS 36 ✍️🙂';
    const encoded = api.handoff.pack('learn/ias36', { personalNote: note, bookmarks: ['ias36'] });
    ok(/^[A-Za-z0-9_-]+$/.test(encoded),
      'payload must be fragment-safe base64url, got ' + encoded.slice(0, 40));
    ok(!/[+/=]/.test(encoded), 'payload must not need URL escaping');
    const payload = api.handoff.unpack(encoded);
    eq(payload.progress.personalNote, note, 'Arabic note survived byte-for-byte');
    eq(payload.from, 'en', 'payload records which side sent it');
    eq(payload.route, 'learn/ias36', 'the learner returns to the same route');
    eq(payload.v, 1, 'payload is versioned for future changes');
  });

  test('a 12,000-character Arabic note still fits the hand-off limit', () => {
    const { api } = loadCore('ar');
    const note = 'ملاحظة '.repeat(2000).slice(0, 12000);
    eq(note.length, 12000, 'fixture is exactly the 12,000-character note cap');
    const encoded = api.handoff.pack('', { personalNote: note });
    ok(encoded.length < api.handoff.max,
      'payload ' + encoded.length + 'B must stay under the ' + api.handoff.max + 'B cap');
    eq(api.handoff.unpack(encoded).progress.personalNote.length, 12000, 'full note recovered');
  });

  test('rejects corrupted and truncated payloads instead of guessing', () => {
    const { api } = loadCore('en');
    throws(() => api.handoff.unpack('not-base64-at-all!!'), 'garbage payload');
    throws(() => api.handoff.unpack(api.handoff.pack('', {}).slice(0, 12)), 'truncated payload');
    throws(() => api.handoff.unpack('eyJ2IjoxfQ'), 'payload without progress');
  });

  /* ==================================================== 2. merge behaviour */
  section('merge: existing saved work is preserved, never replaced');

  test('unions collections and keeps the more advanced practice record', () => {
    const { api } = loadCore('en');
    const local = {
      bookmarks: ['ifrs15'], lessonDone: ['l1'], theme: 'dark',
      practice: { 'q-1': { seen: 3, streak: 2, correct: true } }
    };
    const incoming = {
      bookmarks: ['ias36'], lessonDone: ['l1', 'l2'], theme: 'light', mode: 'exam',
      practice: { 'q-1': { seen: 5, streak: 4, correct: false }, 'q-2': { seen: 1, streak: 1 } }
    };
    const { state, report } = api.handoff.merge(local, incoming);
    eq(state.bookmarks, ['ifrs15', 'ias36'], 'bookmarks from both sides kept');
    eq(state.lessonDone, ['l1', 'l2'], 'lessons unioned without duplicates');
    eq(state.practice['q-1'].seen, 5, 'the further-along attempt wins');
    eq(state.practice['q-2'].seen, 1, 'practice unknown on this side is added');
    eq(state.theme, 'dark', 'a setting already saved here is not overwritten');
    eq(state.mode, 'exam', 'a setting missing here is filled from the other side');
    eq(report.bookmarks, 1, 'report tells the UI how much was new');
  });

  test('never overwrites a note the learner already wrote on this side', () => {
    const { api } = loadCore('en');
    const { state, report } = api.handoff.merge(
      { personalNote: 'my English note' },
      { personalNote: 'ملاحظتي العربية' }
    );
    eq(state.personalNote, 'my English note', 'the local note is kept');
    eq(report.noteKept, true, 'the conflict is reported so the UI can be honest');
  });

  test('fills an empty note from the other language', () => {
    const { api } = loadCore('ar');
    const { state, report } = api.handoff.merge({ personalNote: '   ' }, { personalNote: 'ملاحظة' });
    eq(state.personalNote, 'ملاحظة', 'an empty note is filled');
    eq(report.noteKept, false, 'no conflict when there was nothing to lose');
  });

  test('a learner with no progress at all receives everything', () => {
    const { api } = loadCore('en');
    const incoming = {
      bookmarks: ['ias36'], lessonDone: ['l1'], theme: 'dark',
      practice: { 'q-1': { seen: 2, streak: 2 } }, personalNote: 'ملاحظة'
    };
    const { state } = api.handoff.merge({}, incoming);
    eq(state.bookmarks, ['ias36'], 'bookmarks arrived');
    eq(state.lessonDone, ['l1'], 'lessons arrived');
    eq(state.theme, 'dark', 'theme arrived');
    eq(state.practice['q-1'].seen, 2, 'practice arrived');
    eq(state.personalNote, 'ملاحظة', 'note arrived');
  });

  test('merging is idempotent: arriving twice changes nothing', () => {
    const { api } = loadCore('en');
    const incoming = { bookmarks: ['ias36'], practice: { 'q-1': { seen: 2 } } };
    const once = api.handoff.merge(seedProgress(), incoming).state;
    const twice = api.handoff.merge(once, incoming).state;
    eq(twice, once, 'a repeated hand-off does not duplicate or drift');
  });

  /* ============================================ 3. receiver, both directions */
  section('receiver: progress survives a switch in both directions');

  test('English progress survives the switch into the Arabic origin', () => {
    const sender = loadCore('en');
    const payload = sender.api.handoff.pack('learn/ias36', {
      bookmarks: ['ias36'], practice: { 'q-1': { seen: 2, streak: 2 } }, personalNote: 'IAS 36 note'
    });
    // The Arabic side already has its own saved work — a real existing learner.
    const receiver = loadCore('ar', {
      storage: seed({ bookmarks: ['ifrs15'], personalNote: 'ملاحظة عربية', theme: 'dark' }),
      hash: '#carry=' + payload
    });
    const state = saved(receiver.storage);
    eq(state.bookmarks, ['ifrs15', 'ias36'], 'both sets of bookmarks survive');
    eq(state.practice['q-1'].seen, 2, 'English practice arrived in Arabic');
    eq(state.personalNote, 'ملاحظة عربية', 'the existing Arabic note is untouched');
    eq(state.theme, 'dark', 'the existing Arabic theme is untouched');
    eq(receiver.replaced[0], '/#learn/ias36', 'fragment stripped back to a clean SPA route');
  });

  test('Arabic progress survives the switch into the English origin', () => {
    const sender = loadCore('ar');
    const payload = sender.api.handoff.pack('', {
      bookmarks: ['socpa-1'], practice: { 'q-9': { seen: 1 } }, personalNote: 'ملاحظة'
    });
    eq(sender.api.handoff.unpack(payload).from, 'ar', 'Arabic side stamps the payload');
    const receiver = loadCore('en', { storage: seed({}), hash: '#carry=' + payload });
    const state = saved(receiver.storage);
    eq(state.bookmarks, ['socpa-1'], 'Arabic bookmarks arrived in English');
    eq(state.practice['q-9'].seen, 1, 'Arabic practice arrived in English');
    eq(receiver.replaced[0], '/', 'no stale fragment left behind when there is no route');
  });

  test('does nothing when there is no hand-off in the URL', () => {
    const { storage, replaced } = loadCore('en', {
      storage: seed({ bookmarks: ['ifrs15'] }),
      hash: '#learn'
    });
    eq(saved(storage).bookmarks, ['ifrs15'], 'stored progress untouched');
    eq(replaced.length, 0, 'the normal route is not rewritten');
  });

  test('a corrupted hand-off link changes nothing but still cleans the URL', () => {
    const { storage, replaced } = loadCore('ar', {
      storage: seed({ bookmarks: ['ifrs15'] }),
      hash: '#carry=%%%garbage'
    });
    eq(saved(storage).bookmarks, ['ifrs15'], 'existing progress intact');
    eq(replaced.length, 1, 'the unreadable fragment is removed from the URL');
  });

  test('a normal fragment route is never mistaken for a payload', () => {
    const { storage, replaced } = loadCore('ar', {
      storage: seed({ bookmarks: ['socpa-2'] }),
      hash: '#reference/ias36'
    });
    eq(saved(storage).bookmarks, ['socpa-2'], 'progress untouched');
    eq(replaced.length, 0, 'a real route is left alone');
  });

  /* ================================== 4. real two-origin switch in Chromium */
  section('browser: two genuine origins, clicked in both directions');

  const playwright = loadPlaywright();
  if (!playwright) {
    test('Chromium is available for the two-origin switch', () => {
      throw new Error('playwright not found; the two-origin switch could not be exercised');
    });
    return;
  }

  const english = await serve(path.join(ROOT, 'en'));
  const arabic = await serve(path.join(ROOT, 'ar'));
  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', error => problems.push('pageerror: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'error') problems.push('console: ' + message.text());
  });

  try {
    await testAsync('English -> Arabic: progress arrives, merge is reported honestly', async () => {
      await page.goto(english.origin + '/', { waitUntil: 'load' });
      await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
        [STORE_KEY, {
          theme: 'dark', bookmarks: ['ias36'], lessonDone: ['l1'],
          practice: { 'q-1': { seen: 3, streak: 2, correct: true } },
          personalNote: 'English note'
        }]);
      await page.reload({ waitUntil: 'load' });

      // Point the switch at the other test origin: different port, so a genuinely
      // separate origin with its own localStorage, exactly like production.
      await page.evaluate(target => { document.getElementById('lang-switch').href = target; }, arabic.origin + '/');
      await Promise.all([
        page.waitForURL(url => url.origin === arabic.origin, { timeout: 20000 }),
        page.click('#lang-switch')
      ]);
      await page.waitForSelector('#handoff-notice', { timeout: 10000 });

      const arrived = await page.evaluate(key => ({
        state: JSON.parse(localStorage.getItem(key) || '{}'),
        dir: document.documentElement.dir,
        notice: (document.getElementById('handoff-notice') || {}).textContent || ''
      }), STORE_KEY);

      eq(arrived.state.bookmarks, ['ias36'], 'bookmark arrived on the Arabic origin');
      eq(arrived.state.practice['q-1'].seen, 3, 'practice arrived on the Arabic origin');
      eq(arrived.state.theme, 'dark', 'theme arrived on the Arabic origin');
      eq(arrived.dir, 'rtl', 'the Arabic page is still RTL');
      ok(arrived.notice.includes('تم نقل تقدّمك'), 'the Arabic banner says what happened: ' + arrived.notice.slice(0, 60));
      ok(arrived.notice.includes('لا ينقل التقدّم'), 'the Arabic banner states the limit honestly');
    });

    await testAsync('Arabic -> English: progress returns and nothing is lost', async () => {
      // Add Arabic-side work first, then switch back.
      await page.evaluate(([key, extra]) => {
        const state = JSON.parse(localStorage.getItem(key) || '{}');
        state.bookmarks = [...new Set([...(state.bookmarks || []), ...extra.bookmarks])];
        state.practice = Object.assign({}, state.practice, extra.practice);
        localStorage.setItem(key, JSON.stringify(state));
      }, [STORE_KEY, { bookmarks: ['socpa-1'], practice: { 'q-9': { seen: 1, streak: 1 } } }]);
      await page.reload({ waitUntil: 'load' });

      await page.evaluate(target => { document.getElementById('lang-switch').href = target; }, english.origin + '/');
      await Promise.all([
        page.waitForURL(url => url.origin === english.origin, { timeout: 20000 }),
        page.click('#lang-switch')
      ]);
      await page.waitForSelector('#handoff-notice', { timeout: 10000 });

      const back = await page.evaluate(key => ({
        state: JSON.parse(localStorage.getItem(key) || '{}'),
        dir: document.documentElement.dir,
        notice: (document.getElementById('handoff-notice') || {}).textContent || ''
      }), STORE_KEY);

      eq(back.state.bookmarks, ['ias36', 'socpa-1'], 'both sides kept, round trip complete');
      eq(back.state.practice['q-1'].seen, 3, 'English practice still there');
      eq(back.state.practice['q-9'].seen, 1, 'Arabic practice arrived back');
      eq(back.state.personalNote, 'English note', 'the English note was never overwritten');
      eq(back.dir, 'ltr', 'the English page is still LTR');
      ok(back.notice.includes('Progress carried over'), 'the English banner says what happened');
      ok(back.notice.includes('Opening the other site directly does not carry progress'),
        'the English banner states the limit honestly');
    });

    await testAsync('the payload never leaves the browser', async () => {
      const leaked = [...english.requests, ...arabic.requests].filter(url => url.includes('carry'));
      eq(leaked, [], 'no request carried the progress payload to a server');
    });

    await testAsync('the switch leaves no console or page errors', async () => {
      eq(problems, [], 'no errors during either switch');
    });
  } finally {
    await context.close();
    await browser.close();
    english.server.close();
    arabic.server.close();
  }
};

/** Baseline state used by the idempotence check. */
function seedProgress() {
  return { bookmarks: ['ifrs15'], lessonDone: ['l1'], practice: { 'q-1': { seen: 2 } }, theme: 'dark' };
}
