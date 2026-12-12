'use strict';
/*
 * Spaced-repetition review queue — /progress/, both locales.
 *
 * The requirement: learner practice data already stores a due date, a correct
 * streak and a wrong count. The queue must surface due questions first, reuse
 * that stored data with no backend and no accounts, and answering must move the
 * schedule.
 *
 * What this suite proves, against seeded records written into the site's own
 * storage key (nothing is stubbed — the real pages, the real grading path):
 *
 *   1. the queue panel renders, with the three counts (due / new / scheduled);
 *   2. due questions come before unseen ones, and questions scheduled into the
 *      future sink to the end;
 *   3. due questions are ordered by how overdue they are, and relevance (wrong
 *      counts, role topic) never jumps a more overdue question;
 *   4. the head of the queue is the question the practice form asks;
 *   5. answering reschedules it — one day after a correct answer, ten minutes
 *      after a wrong one — and updates seen / streak / wrong;
 *   6. the answered question leaves the due group and the next due question
 *      takes the head;
 *   7. seeded records that were not answered are preserved byte for byte;
 *   8. no new storage key appears: the queue reuses the existing practice map;
 *   9. a question stored with a four-answer streak is scheduled 30 days out when
 *      it is answered correctly, so the interval comes from stored state.
 *
 * The expected outcome of an answer is read from the feedback the page itself
 * shows, so the suite never hardcodes which choice happens to be right.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { ROOT, section, testAsync, eq, ok } = require('./lib/harness');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

const STORE_KEY = 'audit-accounting-academy-ultimate-v1';
const DAY = 86_400_000;
const CORRECT_LABEL = { en: 'Correct answer', ar: 'الإجابة الصحيحة' };
const QUEUE_TITLE = { en: 'Review queue', ar: 'قائمة المراجعة' };
const HEAD_MARKER = { en: 'Review next', ar: 'راجع هذا التالي' };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.csv': 'text/csv'
};

function startServer(docRoot) {
  const root = path.resolve(docRoot);
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const base = path.join(root, url);
    const resolved = [base, base + '.html', path.join(base, 'index.html')]
      .map(candidate => path.resolve(candidate))
      .find(candidate => candidate.startsWith(root) && fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!resolved) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(resolved)] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function chromium() {
  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!executablePath) throw new Error('Chromium not found for the review-queue suite');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

/* Reads the "practice" map the site keeps, wherever core.js stores it. */
const READ_PRACTICE = () => {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value && typeof value === 'object' && value.practice && typeof value.practice === 'object') {
        return { key, practice: value.practice };
      }
    } catch (error) { /* not our key */ }
  }
  return null;
};

const readQueue = page => page.evaluate(() => Array.from(document.querySelectorAll('#review-queue-list li')).map(li => ({
  id: li.getAttribute('data-question-id'),
  state: li.getAttribute('data-state'),
  label: ((li.querySelector('.pill') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  text: (li.textContent || '').replace(/\s+/g, ' ').trim()
})));

const storageKeys = page => page.evaluate(() => {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
  return keys.sort();
});

/* Writes records into the site's own state object, exactly as the app would. */
const seed = (page, records) => page.evaluate(({ key, records }) => {
  let state = {};
  try { state = JSON.parse(localStorage.getItem(key)) || {}; } catch (error) { state = {}; }
  if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
  const current = (state.practice && typeof state.practice === 'object' && !Array.isArray(state.practice)) ? state.practice : {};
  state.practice = Object.assign({}, current, records);
  localStorage.setItem(key, JSON.stringify(state));
  return state.practice;
}, { key: STORE_KEY, records });

/* Replaces the practice map outright — used when a single record must be the
   only scheduled question so its position in the queue is unambiguous. */
const seedOnly = (page, records) => page.evaluate(({ key, records }) => {
  let state = {};
  try { state = JSON.parse(localStorage.getItem(key)) || {}; } catch (error) { state = {}; }
  if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
  state.practice = records;
  localStorage.setItem(key, JSON.stringify(state));
  return state.practice;
}, { key: STORE_KEY, records });

async function runLocale(browser, label, dir) {
  const { server, port } = await startServer(path.join(ROOT, dir));
  const base = 'http://127.0.0.1:' + port;

  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    const openProgress = async () => {
      await page.goto(base + '/progress/', { waitUntil: 'load' });
      await page.waitForSelector('#review-queue-list li', { timeout: 20000 });
    };

    await page.goto(base + '/progress/', { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await openProgress();

    const initial = await readQueue(page);
    ok(initial.length >= 3, 'the queue listed only ' + initial.length + ' question(s) before any seeding');
    const [q1, q2, q3] = initial.slice(0, 3).map(row => row.id);
    ok(q1 && q2 && q3 && new Set([q1, q2, q3]).size === 3, 'the queue did not expose three distinct question ids');

    // q1 is three days overdue, q2 one hour overdue but with more wrong answers,
    // q3 is scheduled five days into the future. Everything else is unanswered.
    const seededAt = Date.now();
    const records = {
      [q1]: { correct: false, streak: 0, wrong: 0, seen: 4, due: seededAt - 3 * DAY },
      [q2]: { correct: false, streak: 0, wrong: 3, seen: 5, due: seededAt - 3_600_000 },
      [q3]: { correct: true, streak: 1, wrong: 0, seen: 1, due: seededAt + 5 * DAY }
    };
    await seed(page, records);
    await openProgress();

    const queue = await readQueue(page);
    const summary = (await page.textContent('#queue-summary') || '').replace(/\s+/g, ' ').trim();
    const metrics = await page.$$eval('.metrics .metric strong', nodes => nodes.map(node => (node.textContent || '').replace(/\s+/g, ' ').trim()));
    const total = Number(((metrics[0] || '').match(/\/\s*(\d+)/) || [])[1]);

    // ---- 1. the panel renders, and its counts describe the stored data ------
    const heading = (await page.textContent('#review-queue h2') || '').trim();
    const numbers = (summary.match(/\d+/g) || []).map(Number);
    await testAsync(label + '/progress: the review queue renders with counts from the stored schedule', async () => {
      eq(heading, QUEUE_TITLE[label], 'queue heading is "' + heading + '"');
      ok(total > 3, 'could not read the question total from the counters: ' + metrics[0]);
      eq(numbers[0], 2, 'due count in "' + summary + '"');
      eq(numbers[1], total - 3, 'not-yet-answered count in "' + summary + '"');
      eq(numbers[2], 1, 'scheduled-ahead count in "' + summary + '"');
    });

    // ---- 2. due questions come first, scheduled ones sink -------------------
    await testAsync(label + '/progress: due questions come before unseen ones and scheduled ones sink', async () => {
      ok(queue.length >= 3, 'the queue rendered only ' + queue.length + ' item(s)');
      eq(queue[0].state, 'due', 'first queue item is "' + queue[0].state + '"');
      eq(queue[1].state, 'due', 'second queue item is "' + queue[1].state + '"');
      const tail = queue.slice(2);
      ok(tail.length > 0, 'the queue showed nothing after the due questions');
      ok(tail.every(row => row.state === 'new'), 'a question that is not due was listed before unseen questions: ' + tail.map(row => row.state).join(','));
      ok(!queue.some(row => row.id === q3), 'a question scheduled five days ahead is listed among the first six');
    });

    // ---- 3. most overdue first, and relevance cannot jump it ----------------
    await testAsync(label + '/progress: the most overdue question leads, whatever its wrong count', async () => {
      eq(queue[0].id, q1, 'the head of the queue is not the question that is most overdue');
      eq(queue[1].id, q2, 'the second due question is not the one that is one hour overdue');
      ok(/due now/i.test(queue[0].label) || queue[0].label.length > 0, 'the head of the queue carries no schedule label');
    });

    // ---- 4. the form asks the head of the queue ----------------------------
    const headHref = await page.getAttribute('#progress-practice a[href*="q-anchor-"]', 'href');
    await testAsync(label + '/progress: the practice form asks the head of the queue', async () => {
      ok(headHref && headHref.endsWith(q1), 'the form links to "' + headHref + '" instead of the queue head');
      ok(queue[0].text.includes(HEAD_MARKER[label]), 'the head item is not marked as next: "' + queue[0].text + '"');
    });

    // ---- 5. answering reschedules, and updates the stored counters ----------
    const answer = async value => {
      await page.evaluate(() => {
        const form = document.querySelector('#progress-practice');
        if (form) form.dataset.stamp = 'old';
      });
      await page.check('#progress-practice input[name="progress-choice"][value="' + value + '"]');
      await page.click('#progress-practice button[type="submit"]');
      await page.waitForFunction(() => {
        const form = document.querySelector('#progress-practice');
        const box = document.querySelector('#progress-feedback');
        return form && form.dataset.stamp !== 'old' && box && !box.hasAttribute('hidden') && (box.textContent || '').trim().length > 0;
      }, null, { timeout: 20000 });
      const text = await page.textContent('#progress-feedback strong');
      const clean = (text || '').replace(/\s+/g, ' ').trim();
      return { text: clean, correct: clean.startsWith(CORRECT_LABEL[label]) };
    };

    const keysBefore = await storageKeys(page);
    const first = await answer('0');
    const after = await page.evaluate(READ_PRACTICE);
    const answered = after && after.practice[q1];
    const wait = answered ? Number(answered.due) - Date.now() : NaN;

    await testAsync(label + '/progress: answering the head question reschedules it from stored state', async () => {
      ok(answered, 'no practice record was stored for ' + q1);
      eq(answered.seen, 5, 'seen after one more answer: ' + JSON.stringify(answered));
      eq(answered.correct, first.correct, 'stored correctness disagrees with the feedback shown');
      eq(answered.streak, first.correct ? 1 : 0, 'streak after a ' + (first.correct ? 'correct' : 'wrong') + ' answer: ' + JSON.stringify(answered));
      eq(answered.wrong, first.correct ? 0 : 1, 'wrong count after a ' + (first.correct ? 'correct' : 'wrong') + ' answer: ' + JSON.stringify(answered));
      if (first.correct) {
        ok(wait > 23.5 * 3_600_000 && wait <= DAY + 120_000, 'a correct answer should reschedule about one day out, got ' + Math.round(wait / 60_000) + ' minutes');
      } else {
        ok(wait > 9 * 60_000 && wait <= 10 * 60_000 + 60_000, 'a wrong answer should reschedule about ten minutes out, got ' + Math.round(wait / 60_000) + ' minutes');
      }
    });

    // ---- 6. the answered question leaves the due group ---------------------
    const afterQueue = await readQueue(page);
    await testAsync(label + '/progress: the answered question leaves the due group and the next one leads', async () => {
      eq(afterQueue[0].id, q2, 'the head of the queue after answering is "' + afterQueue[0].id + '"');
      eq(afterQueue[0].state, 'due', 'the new head is not in the due group');
      ok(!afterQueue.some(row => row.id === q1 && row.state === 'due'), 'the answered question is still listed as due');
    });

    // ---- 7. untouched stored records are preserved -------------------------
    const preserved = after && after.practice[q3];
    await testAsync(label + '/progress: answering one question leaves the other stored records untouched', async () => {
      ok(preserved, 'the seeded record for ' + q3 + ' disappeared');
      eq(preserved.seen, records[q3].seen, 'seen changed on an unanswered question');
      eq(preserved.streak, records[q3].streak, 'streak changed on an unanswered question');
      eq(preserved.correct, records[q3].correct, 'correctness changed on an unanswered question');
      eq(preserved.wrong, records[q3].wrong, 'wrong count changed on an unanswered question');
      eq(Number(preserved.due), records[q3].due, 'due date changed on an unanswered question');
    });

    // ---- 8. no new storage key --------------------------------------------
    const keysAfter = await storageKeys(page);
    await testAsync(label + '/progress: the queue adds no storage key of its own', async () => {
      eq(keysAfter.join(','), keysBefore.join(','), 'storage keys changed after answering: ' + keysBefore.join(',') + ' -> ' + keysAfter.join(','));
      ok(after && after.key === STORE_KEY, 'the practice map is not stored under the site key: ' + (after && after.key));
    });

    // ---- 9. the stored streak drives the next interval --------------------
    const optionCount = await page.$$eval('#progress-practice input[name="progress-choice"]', inputs => inputs.length);
    const heads = [];
    let correctValue = null;
    for (let value = 0; value < optionCount && correctValue === null; value++) {
      await seedOnly(page, { [q2]: { correct: true, streak: 4, wrong: 0, seen: 6, due: Date.now() - 1_000 } });
      await openProgress();
      heads.push((await readQueue(page))[0].id);
      const attempt = await answer(String(value));
      if (attempt.correct) correctValue = value;
    }
    const streakRecord = (await page.evaluate(READ_PRACTICE)).practice[q2];
    const streakWait = (Number(streakRecord.due) - Date.now()) / DAY;

    await testAsync(label + '/progress: a stored four-answer streak schedules the next review thirty days out', async () => {
      ok(correctValue !== null, 'no option graded as correct, so the streak interval could not be observed');
      ok(heads.every(id => id === q2), 'the overdue question was not the head of the queue: ' + heads.join(','));
      eq(streakRecord.streak, 5, 'streak after the fifth correct answer: ' + JSON.stringify(streakRecord));
      eq(streakRecord.seen, 7, 'seen after the fifth correct answer: ' + JSON.stringify(streakRecord));
      ok(streakWait > 29.5 && streakWait < 30.5, 'the fifth correct answer should be scheduled about 30 days out, got ' + streakWait.toFixed(2) + ' days');
    });

    // ---- 10. nothing threw along the way ----------------------------------
    await testAsync(label + '/progress: the review queue raises no page errors', async () => {
      eq(pageErrors.length, 0, 'page errors: ' + pageErrors.slice(0, 3).join(' | '));
    });

    await page.close();
  } finally {
    server.close();
  }
}

module.exports = async function run() {
  section('spaced repetition: due questions lead the queue and answering moves the schedule');
  const browser = await chromium();
  try {
    await runLocale(browser, 'en', 'en');
    await runLocale(browser, 'ar', 'ar');
  } finally {
    await browser.close();
  }
};
