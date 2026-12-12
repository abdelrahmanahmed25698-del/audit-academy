'use strict';
/* Portable progress restore code: round-trip fidelity, merge-not-overwrite,
 * and "a corrupted code changes nothing".
 *
 *   node tests/suite-restore-code.js          # standalone
 *   node tests/run-all.js                     # via the shared runner
 *
 * Every check drives a real Chromium against the local <locale>/ tree with two
 * isolated storage contexts, so "moving progress between devices" is proven the
 * way a learner does it: copy the code on one side, paste it on the other.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.join(__dirname, '..');
const STORE = 'audit-accounting-academy-ultimate-v1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const SECRET_NOTE = 'SECRET-NOTE-TEXT-123';

function serve(locale) {
  const root = path.join(ROOT, locale);
  const server = http.createServer((request, response) => {
    const url = decodeURIComponent((request.url || '/').split('?')[0].split('#')[0]);
    let file = path.join(root, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(root)) { response.writeHead(403).end(); return; }
    fs.readFile(file, (error, body) => {
      if (error) { response.writeHead(404, { 'content-type': 'text/plain' }).end('missing'); return; }
      response.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, pass: !!condition, detail: condition ? '' : detail });
  return !!condition;
}
function eq(actual, expected, name, detail = '') {
  return check(name, JSON.stringify(actual) === JSON.stringify(expected),
    `${detail} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

/* ---- page helpers ------------------------------------------------------- */
const rawStore = page => page.evaluate(store => localStorage.getItem(store), STORE);
const readStore = page => page.evaluate(store => {
  try { return JSON.parse(localStorage.getItem(store) || 'null'); } catch { return null; }
}, STORE);
const statusText = page => page.evaluate(() => (document.getElementById('code-status') || {}).textContent || '');

async function seed(page, base, payload) {
  await page.goto(base + '/progress/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(([store, value]) => {
    localStorage.clear();
    if (value) localStorage.setItem(store, JSON.stringify(value));
  }, [STORE, payload]);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
}

async function makeCode(page) {
  await page.locator('#make-code').click({ timeout: 8000 });
  await page.waitForTimeout(300);
  return page.inputValue('#code-out');
}

async function applyCode(page, code) {
  await page.locator('#code-in').fill(code);
  await page.locator('#apply-code').click({ timeout: 8000 });
  await page.waitForTimeout(450);
  return statusText(page);
}

/* The module ids a learner's data actually uses, read from the running app so
 * the fixtures cannot drift from the shipped content. */
async function fixtures(page, base) {
  await page.goto(base + '/learn/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const termId = await page.evaluate(() => {
    try {
      const rows = Academy.content && Academy.content.glossary;
      if (Array.isArray(rows) && rows[0]) {
        const first = rows[0];
        if (first && typeof first === 'object' && typeof first.id === 'string') return first.id;
        if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
      }
    } catch { /* module not ready: fall through to the DOM */ }
    return document.querySelector('[data-term]')?.getAttribute('data-term') || '';
  });
  await page.goto(base + '/progress/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  /* `Academy` is a lexical global, not a window property, so it is read by name
     inside a try/catch; the DOM ids are the fallback if the module is slow. */
  const rest = await page.evaluate(() => {
    let topics = [];
    try { topics = (Academy.content && Academy.content.topics) || []; } catch { topics = []; }
    if (!Array.isArray(topics) || !topics.length)
      topics = [...document.querySelectorAll('[id^="lesson-"]')].map(node => node.id.replace(/^lesson-/, ''));
    return {
      topics: topics.filter(topic => typeof topic === 'string' && topic).slice(0, 2),
      questionId: document.querySelector('[data-question-id]')?.getAttribute('data-question-id') || ''
    };
  });
  return { termId, topicA: rest.topics[0] || '', topicB: rest.topics[1] || '', questionId: rest.questionId };
}

/* Source device: the progress that travels. */
function sourcePayload(fx) {
  return {
    theme: 'light',
    bookmarks: [fx.topicB],
    lessonDone: [fx.topicB],
    practice: {
      [fx.questionId]: { correct: true, streak: 2, wrong: 0, seen: 3, due: 1700000000000 },
      ...(fx.termId ? { ['term:' + fx.termId]: { correct: true, streak: 1, wrong: 1, seen: 2, due: 1700000500000 } } : {})
    },
    'ea-answers': { 1: 2, 2: 0 },
    mockExams: { attempts: [{ at: 1700000000000, topic: fx.topicB, count: 5, score: 4, minutes: 3, byTopic: [{ topic: fx.topicB, asked: 5, correct: 4 }] }] },
    personalNote: SECRET_NOTE
  };
}

/* Target device: older/other work that must survive the merge. */
function localPayload(fx) {
  return {
    theme: 'dark',
    bookmarks: [fx.topicA],
    lessonDone: [fx.topicA],
    practice: { [fx.questionId]: { correct: false, streak: 1, wrong: 2, seen: 9, due: 1700000900000 } },
    'ea-answers': { 1: 1 },
    mockExams: { attempts: [{ at: 1700000100000, topic: fx.topicA, count: 5, score: 5, minutes: 2, byTopic: [] }] },
    personalNote: ''
  };
}

async function run() {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const hosts = {};
  const codes = {};
  try {
    for (const locale of ['en', 'ar']) hosts[locale] = await serve(locale);

    /* ---- per locale: format, round-trip, merge, corruption, idempotency -- */
    for (const locale of ['en', 'ar']) {
      const base = hosts[locale].base;
      const found = await fixtures(await (await browser.newContext()).newPage(), base);
      const source = sourcePayload(found);
      check(`[${locale}] fixtures resolved (question, term, two topics)`,
        !!(Object.keys(source.practice).length === 2 && found.termId && found.topicA && found.topicB && found.topicA !== found.topicB),
        `fixtures: ${JSON.stringify(Object.keys(source.practice))} term=${JSON.stringify(found.termId)} topics=${JSON.stringify(found.topicA)}/${JSON.stringify(found.topicB)}`);
      const fx = { topicA: found.topicA, topicB: found.topicB, questionId: found.questionId, termId: found.termId };

      /* 1. The code is a short, typeable, self-describing string. */
      const sourceContext = await browser.newContext();
      const sourcePage = await sourceContext.newPage();
      await seed(sourcePage, base, source);
      const code = await makeCode(sourcePage);
      codes[locale] = code;
      check(`[${locale}] the code is created and shown to the learner`, typeof code === 'string' && code.length > 20, `code=${JSON.stringify(code && code.slice(0, 40))}`);
      check(`[${locale}] the code carries the ACA1 prefix and base32 body`,
        /^ACA1-[0-9A-HJKMNP-TV-Z]{7}(-[0-9A-HJKMNP-TV-Z]+)+$/.test(code), `code=${code && code.slice(0, 60)}`);
      check(`[${locale}] the code has no whitespace, so it survives copying`, !/\s/.test(code), 'whitespace found in code');
      check(`[${locale}] the code stays short enough to paste into a chat (${code.length} characters)`, code.length < 24000, `length=${code.length}`);
      const sizeLabel = await sourcePage.textContent('#code-size');
      check(`[${locale}] the UI states the real code length`, sizeLabel.includes(String(code.length)), `label=${JSON.stringify(sizeLabel)}`);
      check(`[${locale}] the code does not contain the personal note`, !code.includes(SECRET_NOTE) && !decodeURIComponent(code).includes(SECRET_NOTE), 'the note leaked into the code');

      /* 2. Round-trip into a device with no progress at all. */
      const emptyContext = await browser.newContext();
      const emptyPage = await emptyContext.newPage();
      await seed(emptyPage, base, null);
      const emptyStatus = await applyCode(emptyPage, code);
      const restored = await readStore(emptyPage);
      eq(restored.practice[fx.questionId], source.practice[fx.questionId], `[${locale}] round-trip: a practice record arrives unchanged`);
      if (fx.termId) eq(restored.practice['term:' + fx.termId], source.practice['term:' + fx.termId], `[${locale}] round-trip: a term-drill record arrives unchanged`);
      eq(restored.bookmarks, source.bookmarks, `[${locale}] round-trip: bookmarks arrive unchanged`);
      eq(restored.lessonDone, source.lessonDone, `[${locale}] round-trip: completed lessons arrive unchanged`);
      eq(restored['ea-answers'], source['ea-answers'], `[${locale}] round-trip: engagement answers arrive unchanged`);
      eq(restored.mockExams.attempts, source.mockExams.attempts, `[${locale}] round-trip: exam history arrives unchanged`);
      eq(restored.theme, source.theme, `[${locale}] round-trip: the saved theme arrives unchanged`);
      check(`[${locale}] round-trip: the personal note is not restored from a code`, restored.personalNote === undefined || restored.personalNote === '',
        `note=${JSON.stringify(restored.personalNote)}`);
      check(`[${locale}] the merge result is reported to the learner`, /Merged|تم الدمج/.test(emptyStatus), `status=${JSON.stringify(emptyStatus)}`);

      /* 3. Merge, never overwrite: newer local work wins, the rest is added. */
      const localContext = await browser.newContext();
      const localPage = await localContext.newPage();
      const local = localPayload(fx);
      await seed(localPage, base, local);
      const mergeStatus = await applyCode(localPage, code);
      const merged = await readStore(localPage);
      eq(merged.practice[fx.questionId], local.practice[fx.questionId], `[${locale}] merge: a more advanced local practice record is kept`);
      if (fx.termId) eq(merged.practice['term:' + fx.termId], source.practice['term:' + fx.termId], `[${locale}] merge: a missing term-drill record is added`);
      eq(merged.bookmarks.slice().sort(), [fx.topicA, fx.topicB].sort(), `[${locale}] merge: bookmarks are unioned, not replaced`);
      eq(merged.lessonDone.slice().sort(), [fx.topicA, fx.topicB].sort(), `[${locale}] merge: completed lessons are unioned, not replaced`);
      eq(merged.theme, 'dark', `[${locale}] merge: the local theme is not overwritten`);
      eq(merged['ea-answers'][1], 1, `[${locale}] merge: an existing local answer is not overwritten`);
      eq(merged['ea-answers'][2], 0, `[${locale}] merge: a missing answer is added from the code`);
      eq(merged.mockExams.attempts.length, 2, `[${locale}] merge: exam history is unioned`);
      eq(merged.mockExams.attempts.map(row => row.at), [1700000000000, 1700000100000], `[${locale}] merge: exam history stays in time order`);
      check(`[${locale}] merge: the local note is untouched by the code`, merged.personalNote === '', `note=${JSON.stringify(merged.personalNote)}`);
      check(`[${locale}] merge: the learner is told what was added`, /Merged|تم الدمج/.test(mergeStatus), `status=${JSON.stringify(mergeStatus)}`);

      /* 4. A corrupted code is rejected whole and changes nothing. */
      const body = code.slice(code.indexOf('-', 5) + 1);
      const flipAt = Math.floor(body.length / 2);
      const flipped = body[flipAt] === 'Z' ? 'Y' : 'Z';
      const corruptions = {
        'one character edited': code.slice(0, code.indexOf('-', 5) + 1) + body.slice(0, flipAt) + flipped + body.slice(flipAt + 1),
        'cut off at the end': code.slice(0, code.length - 10),
        'wrong prefix': 'ACA2' + code.slice(4)
      };
      for (const [label, badCode] of Object.entries(corruptions)) {
        const before = await rawStore(localPage);
        const badStatus = await applyCode(localPage, badCode);
        const after = await rawStore(localPage);
        check(`[${locale}] a code ${label} is rejected`, /not valid|غير صالح|Paste a restore code|الصق كودًا/i.test(badStatus), `status=${JSON.stringify(badStatus)}`);
        check(`[${locale}] a code ${label} changes no stored progress`, before === after, 'stored progress changed after a rejected code');
        check(`[${locale}] a code ${label} is not reported as merged`, !/Merged|تم الدمج/.test(badStatus), `status=${JSON.stringify(badStatus)}`);
      }
      const emptyStatus2 = await applyCode(localPage, '');
      check(`[${locale}] an empty paste is refused with a plain message`, emptyStatus2.length > 0 && !/Merged|تم الدمج/.test(emptyStatus2), `status=${JSON.stringify(emptyStatus2)}`);

      /* 5. Re-applying the same code is idempotent. */
      const settled = await rawStore(localPage);
      const secondStatus = await applyCode(localPage, code);
      const afterSecond = await rawStore(localPage);
      check(`[${locale}] re-applying the same code changes nothing`, settled === afterSecond, 'second apply changed stored progress');
      check(`[${locale}] re-applying says there was nothing new`, /Nothing new|لا جديد/.test(secondStatus), `status=${JSON.stringify(secondStatus)}`);

      /* 6. Tolerance: a retyped code (lower case, spaces, O/I confusion) works. */
      const retyped = await localPage.evaluate(([value]) => {
        const messy = value.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'i');
        try { return JSON.stringify(Academy.code.unpack(messy)) === JSON.stringify(Academy.code.unpack(value)); }
        catch (error) { return String(error && error.message); }
      }, [code]);
      check(`[${locale}] a retyped code (lower case, spaces, O/I) still decodes identically`, retyped === true, 'messy code did not decode to the same payload');

      await sourceContext.close();
      await emptyContext.close();
      await localContext.close();
    }

    /* ---- the point of the feature: the code crosses the language origins -- */
    const enContext = await browser.newContext();
    const enPage = await enContext.newPage();
    await seed(enPage, hosts.en.base, null);
    await applyCode(enPage, codes.ar);
    const crossed = await readStore(enPage);
    check('[cross-locale] a code created in the Arabic tree restores progress in the English tree',
      crossed && crossed.practice && Object.keys(crossed.practice).length > 0 && Array.isArray(crossed.bookmarks) && crossed.bookmarks.length > 0,
      `restored=${JSON.stringify(crossed && { practice: Object.keys(crossed.practice || {}), bookmarks: crossed.bookmarks })}`);
    const backContext = await browser.newContext();
    const backPage = await backContext.newPage();
    await seed(backPage, hosts.ar.base, null);
    await applyCode(backPage, codes.en);
    const back = await readStore(backPage);
    check('[cross-locale] a code created in the English tree restores progress in the Arabic tree',
      back && back.practice && Object.keys(back.practice).length > 0,
      `restored=${JSON.stringify(back && Object.keys(back.practice || {}))}`);
    await enContext.close();
    await backContext.close();
  } finally {
    for (const host of Object.values(hosts)) host.server.close();
    await browser.close();
  }

  for (const result of results) {
    console.log(`  ${result.pass ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? ' — ' + result.detail : ''}`);
  }
  const passed = results.filter(result => result.pass).length;
  console.log(`\nrestore code: ${passed}/${results.length} passed`);
  if (passed !== results.length) { console.error(`${results.length - passed} check(s) failed`); process.exitCode = 1; }
}

module.exports = run;
if (require.main === module) run().catch(error => { console.error(error); process.exit(1); });
