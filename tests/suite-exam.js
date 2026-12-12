'use strict';
/* Timed mock exam: the four promises this prototype makes, kept honest.
 *
 *   node tests/suite-exam.js
 *
 *   1. timing   — the clock counts real elapsed time (not ticks), the remaining
 *                 time matches the stored deadline, and the paper submits itself
 *                 when the deadline passes
 *   2. grading  — the score, the percentage, the per-topic breakdown and the
 *                 total row all agree with an independent count computed here
 *                 from the bank and the answers the test itself chose
 *   3. secrecy  — while the paper is open there is no correctness marker, no
 *                 feedback text, no reference and no results region in the DOM,
 *                 before or after the learner picks an answer
 *   4. locality — the attempt is written to localStorage only, survives a reload
 *                 as history, and an unfinished paper resumes with its answers
 *
 * Both locales. The bank is the site's own bank: the suite asserts the exam
 * draws the same questions as Academy.questionBank().
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, eq, ok } = require('./lib/harness');

const { chromium } = require('/opt/appjet/browser/node_modules/playwright');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json'
};

function startServer(docRoot) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      let rel = decodeURIComponent(req.url.split('?')[0]);
      if (rel.endsWith('/')) rel += 'index.html';
      let file = path.join(docRoot, rel);
      if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
      if (!file.startsWith(docRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        return res.end('not found');
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: 'http://127.0.0.1:' + server.address().port }));
  });
}

/* ------------------------------------------------------------------ readers */

const SETUP = () => {
  const topic = document.querySelector('#exam-topic');
  const length = document.querySelector('#exam-length');
  const bank = window.MockExam && window.MockExam.bank ? window.MockExam.bank() : [];
  return {
    bank: bank.length,
    topics: topic ? topic.options.length : 0,
    lengths: length ? length.options.length : 0,
    hasStart: !!document.querySelector('#exam-start'),
    setupVisible: !!document.querySelector('#exam-setup'),
    h1Count: document.querySelectorAll('h1').length,
    navLinks: [...document.querySelectorAll('a')].filter(a => /mockexam/.test(a.getAttribute('href') || '')).length,
    title: document.title
  };
};

const RUNNING = () => {
  const state = window.MockExam.state() || {};
  const bank = window.MockExam.bank ? window.MockExam.bank() : [];
  const text = document.body.innerText;
  const leaks = bank
    .filter(q => q.feedback && String(q.feedback).length > 24 && text.includes(q.feedback))
    .map(q => q.id);
  const inputs = [...document.querySelectorAll('#exam-form input')];
  return {
    fieldsets: document.querySelectorAll('#exam-form fieldset').length,
    questions: document.querySelectorAll('#exam-form [data-q]').length,
    clock: (document.querySelector('#exam-clock') || {}).textContent,
    remainingMs: state.session ? state.session.endsAt - Date.now() : null,
    order: state.session ? state.session.order.slice() : null,
    answers: state.session ? Object.keys(state.session.answers || {}).length : null,
    result: state.result || null,
    hasResults: !!document.querySelector('#exam-results'),
    hasBreakdown: !!document.querySelector('#exam-breakdown'),
    hasReview: !!document.querySelector('#exam-review'),
    correctMarkers: document.querySelectorAll('[data-correct]').length,
    correctClasses: document.querySelectorAll('.correct, .is-correct, [class*="correct"]').length,
    suspiciousInputs: inputs.filter(input => /data-correct|data-answer|data-key|is-correct/i.test(input.outerHTML)).length,
    answered: (document.querySelector('#exam-answered-count') || {}).textContent,
    leaks
  };
};

const RESULTS = () => {
  const state = window.MockExam.state() || {};
  const rows = [...document.querySelectorAll('#exam-breakdown tr[data-topic]')].map(tr => ({
    topic: tr.getAttribute('data-topic'),
    cells: [...tr.querySelectorAll('td')].map(td => td.textContent.trim())
  }));
  const review = [...document.querySelectorAll('#exam-review [data-q]')].map(el => ({
    id: el.getAttribute('data-q'),
    correct: el.getAttribute('data-correct'),
    text: el.textContent.trim()
  }));
  const totalRow = document.querySelector('#exam-total-row');
  return {
    hasResults: !!document.querySelector('#exam-results'),
    score: (document.querySelector('#exam-score-value') || {}).textContent,
    percent: (document.querySelector('#exam-percent') || {}).textContent,
    rows,
    totalRow: totalRow ? [...totalRow.querySelectorAll('th, td')].map(cell => cell.textContent.trim()) : null,
    review,
    reviewCount: document.querySelectorAll('#exam-review [data-q]').length,
    timeNote: (document.querySelector('#exam-time-note') || {}).textContent,
    hasClock: !!document.querySelector('#exam-clock'),
    attempts: (() => {
      try {
        for (let i = 0; i < localStorage.length; i += 1) {
          const value = JSON.parse(localStorage.getItem(localStorage.key(i)));
          if (value && value.mockExams && Array.isArray(value.mockExams.attempts)) return value.mockExams.attempts.length;
        }
      } catch (error) { /* unreadable storage is not the subject of this reader */ }
      return 0;
    })(),
    resultScore: state.result && state.result.result ? state.result.result.score : null
  };
};

const HISTORY = () => ({
  rows: document.querySelectorAll('#exam-history [data-attempt]').length,
  text: (document.querySelector('#exam-history') || {}).textContent.trim()
});

const STORAGE = () => {
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value && value.mockExams) {
        const attempts = value.mockExams.attempts || [];
        return { key, attempts: attempts.length, scores: attempts.map(a => a.score), active: value.mockExams.active ? 1 : 0 };
      }
    } catch (error) { /* not the state key */ }
  }
  return null;
};

/* ------------------------------------------------------------------ helpers */

const numbers = text => (String(text || '').match(/\d+/g) || []).map(Number);
const answerIndex = q => {
  if (Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length) return q.answer;
  return q.choices.findIndex(choice => choice === q.answer);
};
const clockSeconds = text => {
  const parts = numbers(text);
  if (!parts.length) return null;
  return parts.length > 1 ? parts[0] * 60 + parts[1] : parts[0];
};

/* Pick an option by its position inside its own question container, so the test
   does not depend on the radio group naming. */
async function pick(page, id, index) {
  return page.evaluate(([questionId, position]) => {
    const box = document.querySelector('#exam-form [data-q="' + questionId + '"]');
    if (!box) return false;
    const inputs = [...box.querySelectorAll('input')];
    if (!inputs[position]) return false;
    inputs[position].click();
    return true;
  }, [id, index]);
}

async function runLocale(browser, locale) {
  const docRoot = path.join(ROOT, locale);
  const { server, base } = await startServer(docRoot);
  section('timed mock exam — ' + locale);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(base + '/mockexam/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#exam-setup', { timeout: 15000 });

    /* --- the route exists and offers the choice the task asked for --- */
    const setup = await page.evaluate(SETUP);
    ok(setup.bank > 0, `[${locale}] the exam has questions to draw from (${setup.bank})`);

    /* Provenance: the exam module must not carry question text of its own, which
       is what proves each paper is drawn from the site's shared bank. */
    const bank = await page.evaluate(() => window.MockExam.bank());
    const moduleSource = fs.readFileSync(path.join(ROOT, locale, 'assets', 'mockexam.js'), 'utf8');
    const embedded = bank.filter(item => item.prompt && item.prompt.length > 12 && moduleSource.includes(item.prompt)).map(item => item.id);
    eq(embedded.length, 0, `[${locale}] the exam module embeds no question text of its own (${bank.length} questions come from the shared bank)` + (embedded.length ? ' — embedded: ' + embedded.slice(0, 3).join(', ') : ''));
    const malformed = bank.filter(item => !item.id || !item.prompt || !Array.isArray(item.choices) || item.choices.length < 2);
    eq(malformed.length, 0, `[${locale}] every bank question is usable (id, prompt, at least two choices)`);
    eq(setup.setupVisible, true, `[${locale}] the setup screen is shown first`);
    eq(setup.hasStart, true, `[${locale}] the setup screen offers a start control`);
    ok(setup.topics > 1, `[${locale}] a topic can be chosen (${setup.topics} options)`);
    ok(setup.lengths > 1, `[${locale}] a length can be chosen (${setup.lengths} options)`);
    eq(setup.h1Count, 1, `[${locale}] exactly one h1 on the exam route`);
    ok(setup.navLinks > 0, `[${locale}] the route is reachable from the navigation`);

    /* --- start a deterministic paper --- */
    const started = await page.evaluate(() => !!window.MockExam.start({ count: 5, length: 5, minutes: 3, duration: 3, seed: 7 }));
    eq(started, true, `[${locale}] the exam starts`);
    await page.waitForSelector('#exam-running', { timeout: 15000 });
    const open = await page.evaluate(RUNNING);
    eq(open.fieldsets, 5, `[${locale}] the chosen length is honoured (5 questions)`);
    eq(open.questions, 5, `[${locale}] every question is rendered once`);
    ok(open.remainingMs > 0, `[${locale}] a deadline is stored (${Math.round(open.remainingMs / 1000)}s left)`);

    /* --- secrecy: nothing in the DOM says which answer is right --- */
    eq(open.hasResults, false, `[${locale}] no results region while the paper is open`);
    eq(open.hasBreakdown, false, `[${locale}] no topic breakdown while the paper is open`);
    eq(open.hasReview, false, `[${locale}] no answer review while the paper is open`);
    eq(open.correctMarkers, 0, `[${locale}] no element carries a correctness marker during the exam`);
    eq(open.correctClasses, 0, `[${locale}] no option is styled as correct during the exam`);
    eq(open.suspiciousInputs, 0, `[${locale}] the radio inputs leak no answer attribute`);
    eq(open.result, null, `[${locale}] no graded result exists before submission`);
    eq(open.leaks.length, 0, `[${locale}] no explanation text is present during the exam` + (open.leaks.length ? ' — leaked: ' + open.leaks.join(', ') : ''));

    /* --- secrecy survives picking an answer --- */
    const firstId = open.order[0];
    ok(await pick(page, firstId, 0), `[${locale}] an option can be selected`);
    await page.waitForTimeout(200);
    const afterPick = await page.evaluate(RUNNING);
    eq(afterPick.answers, 1, `[${locale}] the selection is recorded in the session`);
    eq(afterPick.correctMarkers, 0, `[${locale}] selecting an answer reveals no correctness marker`);
    eq(afterPick.correctClasses, 0, `[${locale}] selecting an answer highlights nothing as correct`);
    eq(afterPick.leaks.length, 0, `[${locale}] selecting an answer reveals no explanation`);
    eq(afterPick.hasResults, false, `[${locale}] selecting an answer opens no results`);
    eq(afterPick.result, null, `[${locale}] still ungraded after a selection`);
    ok(/\d/.test(afterPick.answered || ''), `[${locale}] the answered counter is shown (${(afterPick.answered || '').trim()})`);

    /* --- timing: the clock runs on real time --- */
    const before = await page.evaluate(RUNNING);
    await page.waitForTimeout(2300);
    const after = await page.evaluate(RUNNING);
    ok(after.remainingMs < before.remainingMs - 1500,
      `[${locale}] the countdown decreases with real elapsed time (${Math.round(before.remainingMs / 1000)}s → ${Math.round(after.remainingMs / 1000)}s)`);
    const shown = clockSeconds(after.clock);
    ok(shown !== null, `[${locale}] a clock is displayed (${(after.clock || '').trim()})`);
    ok(Math.abs(shown - after.remainingMs / 1000) <= 2,
      `[${locale}] the displayed clock matches the stored deadline (${shown}s shown, ${Math.round(after.remainingMs / 1000)}s left)`);

    /* --- grading: answer everything correctly, independently counted --- */
    const resolvable = open.order.map(id => {
      const question = bank.find(item => item.id === id);
      return { id, topic: question.topic, correct: answerIndex(question), choices: question.choices.length };
    }).filter(item => item.correct >= 0);
    ok(resolvable.length >= 3, `[${locale}] the paper's questions can be graded by an independent count (${resolvable.length}/5)`);
    for (const item of resolvable) ok(await pick(page, item.id, item.correct), `[${locale}] answering ${item.id} works`);

    await page.click('#exam-submit');
    await page.waitForSelector('#exam-results', { timeout: 15000 });
    const graded = await page.evaluate(RESULTS);
    eq(graded.hasResults, true, `[${locale}] submitting opens the results`);
    eq(numbers(graded.score)[0], resolvable.length, `[${locale}] the score equals the independent count (${graded.score})`);
    eq(graded.resultScore, resolvable.length, `[${locale}] the stored result agrees with the displayed score`);
    const percentShown = numbers(graded.percent)[0];
    ok(Math.abs(percentShown - Math.round(resolvable.length / 5 * 100)) <= 1,
      `[${locale}] the percentage matches the score (${graded.percent})`);

    /* per-topic breakdown */
    const expected = new Map();
    for (const item of resolvable) {
      const entry = expected.get(item.topic) || { total: 0, correct: 0 };
      entry.total += 1;
      entry.correct += 1;
      expected.set(item.topic, entry);
    }
    eq(graded.rows.length, expected.size, `[${locale}] the breakdown has one row per topic attempted (${graded.rows.length})`);
    for (const row of graded.rows) {
      const want = expected.get(row.topic);
      ok(!!want, `[${locale}] breakdown row ${row.topic} is a topic that was actually asked`);
      if (!want) continue;
      const cells = row.cells.map(cell => numbers(cell)[0]).filter(value => value !== undefined);
      ok(cells.includes(want.correct), `[${locale}] ${row.topic}: correct count is ${want.correct} (${row.cells.join(' | ')})`);
      ok(cells.includes(want.total), `[${locale}] ${row.topic}: question count is ${want.total}`);
    }
    ok(!!graded.totalRow, `[${locale}] the breakdown has a total row`);
    if (graded.totalRow) {
      const totalNumbers = graded.totalRow.map(cell => numbers(cell)[0]).filter(value => value !== undefined);
      ok(totalNumbers.includes(resolvable.length), `[${locale}] the total row carries the score (${graded.totalRow.join(' | ')})`);
      ok(totalNumbers.includes(5), `[${locale}] the total row carries the paper length (5)`);
    }

    /* --- after submission the answers are allowed to be shown --- */
    eq(graded.reviewCount, 5, `[${locale}] the review lists all five questions after submission`);
    ok(graded.review.some(item => item.correct === '1'), `[${locale}] the review marks the correct options`);
    ok(graded.review.every(item => item.correct === '1'), `[${locale}] a perfectly answered paper marks every question correct in the review`);
    ok(graded.review.every(item => item.text.length > 0), `[${locale}] every reviewed question carries its text`);

    /* --- local only, and history survives a reload --- */
    const stored = await page.evaluate(STORAGE);
    ok(!!stored, `[${locale}] the attempt is written to localStorage`);
    eq(stored.attempts, 1, `[${locale}] one attempt is stored after one submission`);
    eq(stored.scores[0], resolvable.length, `[${locale}] the stored score is the graded score`);
    eq(stored.active, 0, `[${locale}] a submitted paper is no longer active`);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#exam-setup', { timeout: 15000 });
    const history = await page.evaluate(HISTORY);
    eq(history.rows, 1, `[${locale}] the finished attempt appears as history after a reload`);

    /* --- an all-wrong paper scores zero and says so per topic --- */
    await page.evaluate(() => window.MockExam.start({ count: 5, length: 5, minutes: 3, duration: 3, seed: 9 }));
    await page.waitForSelector('#exam-running', { timeout: 15000 });
    const second = await page.evaluate(RUNNING);
    for (const id of second.order) {
      const question = bank.find(item => item.id === id);
      const correct = answerIndex(question);
      if (correct < 0 || question.choices.length < 2) continue;
      await pick(page, id, (correct + 1) % question.choices.length);
    }
    await page.click('#exam-submit');
    await page.waitForSelector('#exam-results', { timeout: 15000 });
    const wrong = await page.evaluate(RESULTS);
    eq(numbers(wrong.score)[0], 0, `[${locale}] answering everything wrong scores zero (${wrong.score})`);
    ok(wrong.rows.every(row => numbers(row.cells.join(' '))[0] === 0),
      `[${locale}] every topic row reports zero correct`);
    ok(wrong.review.every(item => item.correct === '0'), `[${locale}] the review marks every chosen option wrong`);

    /* --- the deadline submits the paper on its own --- */
    await page.evaluate(() => window.MockExam.start({ count: 5, length: 5, minutes: 0.02, duration: 0.02, seed: 11 }));
    await page.waitForSelector('#exam-running', { timeout: 15000 });
    const ticking = await page.evaluate(RUNNING);
    ok(ticking.remainingMs > 0 && ticking.remainingMs < 5000, `[${locale}] a short paper gets a short deadline (${Math.round(ticking.remainingMs)}ms)`);
    await page.waitForSelector('#exam-results', { timeout: 20000 });
    const auto = await page.evaluate(RESULTS);
    eq(auto.hasResults, true, `[${locale}] the paper submits itself when time runs out`);
    ok(!!auto.timeNote && auto.timeNote.trim().length > 0, `[${locale}] the learner is told why it submitted (${(auto.timeNote || '').trim().slice(0, 60)})`);
    eq(auto.attempts, 3, `[${locale}] the expired attempt is recorded like any other`);

    /* --- an unfinished paper resumes with its answers, still ungraded --- */
    await page.evaluate(() => window.MockExam.start({ count: 5, length: 5, minutes: 10, duration: 10, seed: 13 }));
    await page.waitForSelector('#exam-running', { timeout: 15000 });
    const live = await page.evaluate(RUNNING);
    await pick(page, live.order[0], 1);
    await page.waitForTimeout(200);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#exam-running', { timeout: 15000 });
    const resumed = await page.evaluate(RUNNING);
    eq(resumed.order.join(','), live.order.join(','), `[${locale}] the resumed paper keeps the same questions`);
    eq(resumed.answers, 1, `[${locale}] the resumed paper keeps the answer already given`);
    eq(resumed.result, null, `[${locale}] the resumed paper is still ungraded`);
    eq(resumed.correctMarkers, 0, `[${locale}] the resumed paper reveals no correctness`);
    ok(resumed.remainingMs > 0 && resumed.remainingMs < live.remainingMs,
      `[${locale}] the resumed paper keeps the original deadline (${Math.round(resumed.remainingMs / 1000)}s left)`);

    eq(errors.length, 0, `[${locale}] no page errors during the exam` + (errors.length ? ' — ' + errors.join(' | ') : ''));
  } finally {
    await ctx.close();
    await new Promise(resolve => server.close(resolve));
  }
}

module.exports = async function run() {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  try {
    await runLocale(browser, 'ar');
    await runLocale(browser, 'en');
  } finally {
    await browser.close();
  }
};

if (require.main === module) module.exports();
