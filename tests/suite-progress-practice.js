'use strict';
/*
 * Practice grading suite — /progress/ must be practisable, not just a list.
 *
 * The defect this suite locks down: /progress/ rendered "Review priorities" as a
 * bare list of links to /learn/#q-anchor-…, so the questions shown there had no
 * options and could not be answered at all, while the identical questions graded
 * correctly on /learn/.
 *
 * The fix renders real radio options on /progress/ and calls the same grader the
 * learning path uses (saveAnswer in learning.js), which writes the single
 * "practice" record read by every counter on both pages. This suite therefore
 * checks the whole chain rather than the markup alone:
 *
 *   1. options are rendered (the reported bug),
 *   2. the answer is graded (feedback states correct / the accurate answer),
 *   3. the answer is stored (the "practice" record gains seen/correct/streak/
 *      wrong/due, with the documented 10-minute reschedule when wrong),
 *   4. the counters reflect it (questions attempted and recent correct move),
 *   5. the learning path sees the same record (/learn/ quiz stats go 0 -> 1),
 *   6. a second answer on the same question updates rather than duplicates.
 *
 * The expected outcome is derived from the feedback the page itself shows, so
 * the suite does not hardcode which choice happens to be the right one.
 *
 * Uses the Chromium AppJet supplies; nothing is installed into the repo.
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

const CORRECT_LABEL = { en: 'Correct answer', ar: 'الإجابة الصحيحة' };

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
  if (!executablePath) throw new Error('Chromium not found for the practice suite');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

/* Reads the "practice" record the site keeps, wherever core.js stores it. */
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

async function runLocale(browser, label, dir) {
  const { server, port } = await startServer(path.join(ROOT, dir));
  const base = 'http://127.0.0.1:' + port;

  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    // ---- 1. options are rendered -------------------------------------------
    await page.goto(base + '/progress/', { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#progress-practice', { timeout: 20000 });

    const options = await page.$$eval('#progress-practice input[name="progress-choice"]', inputs => inputs.map(input => ({
      value: input.value,
      text: (input.parentElement.textContent || '').replace(/\s+/g, ' ').trim()
    })));

    await testAsync(label + '/progress: the practice question renders answerable options', async () => {
      ok(options.length >= 2, 'only ' + options.length + ' option(s) rendered — the question still cannot be answered');
      ok(options.every(option => option.text.length > 0), 'an option rendered with no text');
    });

    const idFrom = async () => {
      const href = await page.getAttribute('#progress-practice a[href*="q-anchor-"]', 'href');
      ok(href && href.includes('q-anchor-'), 'the practice form has no link carrying the question id: ' + href);
      return href.split('q-anchor-')[1];
    };
    const questionId = await idFrom();

    // ---- 2. the answer is graded -------------------------------------------
    const answer = async value => {
      // The panel re-renders after grading, so stamp the current form and wait
      // for its replacement: reading the old feedback would pass on stale text.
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
      const visible = await page.evaluate(() => {
        const box = document.querySelector('#progress-feedback');
        return Boolean(box && box.offsetParent !== null);
      });
      const text = await page.textContent('#progress-feedback strong');
      return { visible, text: (text || '').replace(/\s+/g, ' ').trim() };
    };

    const first = await answer(0);
    const firstCorrect = first.text.startsWith(CORRECT_LABEL[label]);

    await testAsync(label + '/progress: answering shows visible feedback', async () => {
      ok(first.visible, 'the feedback box exists but is not visible after submitting an answer');
      ok(first.text.length > 0, 'the feedback box is visible but empty');
      ok(firstCorrect || first.text.length > CORRECT_LABEL[label].length,
        'a wrong answer must state the accurate one, got: ' + first.text);
    });

    // ---- 3. the answer is stored -------------------------------------------
    const afterFirst = await page.evaluate(READ_PRACTICE);
    await testAsync(label + '/progress: the answer is stored in the practice record', async () => {
      ok(afterFirst, 'no "practice" record was written to storage');
      const record = afterFirst && afterFirst.practice[questionId];
      ok(record, 'no record stored for question ' + questionId);
      eq(record.seen, 1, 'seen after one answer: ' + JSON.stringify(record));
      eq(record.correct, firstCorrect, 'stored correctness disagrees with the feedback shown');
      eq(record.streak, firstCorrect ? 1 : 0, 'streak after one answer: ' + JSON.stringify(record));
      eq(record.wrong, firstCorrect ? 0 : 1, 'wrong count after one answer: ' + JSON.stringify(record));
      ok(Number(record.due) > Date.now(), 'due date was not scheduled in the future');
    });

    // ---- 4. the counters reflect it ----------------------------------------
    const metrics = await page.$$eval('.metrics .metric strong', nodes => nodes.map(node => (node.textContent || '').replace(/\s+/g, ' ').trim()));
    await testAsync(label + '/progress: the counters move after one answer', async () => {
      ok(/^1\s*\/\s*\d+$/.test(metrics[0] || ''), 'questions attempted shows "' + metrics[0] + '", expected "1 / N"');
      eq(metrics[1], firstCorrect ? '1' : '0', 'recent answers correct shows "' + metrics[1] + '"');
    });

    // ---- 5. a second answer updates the same record ------------------------
    // Asked again while the question is still pinned: the panel must update one
    // record rather than create a second one, and must reschedule it.
    const other = options.find(option => option.value !== '0');
    const second = await answer(other ? other.value : '1');
    const secondId = await idFrom();
    const secondCorrect = second.text.startsWith(CORRECT_LABEL[label]);
    const afterSecond = await page.evaluate(READ_PRACTICE);
    const record = afterSecond && afterSecond.practice[secondId];

    await testAsync(label + '/progress: a second answer updates one record and reschedules it', async () => {
      eq(secondId, questionId, 'the form switched question without being asked to');
      ok(record, 'no record stored for question ' + secondId);
      eq(record.seen, 2, 'seen after two answers: ' + JSON.stringify(record));
      eq(record.correct, secondCorrect, 'stored correctness disagrees with the second feedback');
      const wait = Number(record.due) - Date.now();
      if (secondCorrect) {
        ok(wait > 23 * 3600e3 && wait <= 24 * 3600e3 + 60e3, 'a correct answer should schedule about one day out, got ' + Math.round(wait / 60000) + ' minutes');
      } else {
        ok(wait > 9 * 60e3 && wait <= 10 * 60e3 + 30e3, 'a wrong answer should reschedule about ten minutes out, got ' + Math.round(wait / 60000) + ' minutes');
        ok(record.wrong >= 1, 'the wrong count did not increase');
      }
    });

    // ---- 6. the learning path sees the same record -------------------------
    await page.goto(base + '/learn/', { waitUntil: 'load' });
    await page.waitForSelector('[data-mode="practice"]', { timeout: 20000 });
    await page.click('[data-mode="practice"]');
    await page.waitForSelector('#quiz-stats', { timeout: 20000 });
    const learnStats = await page.textContent('#quiz-stats');
    await testAsync(label + '/learn: the quiz counts the answer given on /progress/', async () => {
      ok(/\b1\b/.test(learnStats || ''), 'the learning path does not see the answer: "' + (learnStats || '').trim() + '"');
      const stored = await page.evaluate(READ_PRACTICE);
      ok(stored && stored.practice[questionId] && stored.practice[questionId].seen === 2,
        'the learning path uses a different practice record than /progress/');
    });

    // ---- 7. the panel is still practisable after a reload ------------------
    await page.goto(base + '/progress/', { waitUntil: 'load' });
    await page.waitForSelector('#progress-practice', { timeout: 20000 });
    const reloaded = await page.$$eval('#progress-practice input[name="progress-choice"]', inputs => inputs.length);
    const storedCount = await page.$$eval('.metrics .metric strong', nodes => (nodes[0].textContent || '').trim());
    await testAsync(label + '/progress: the answer survives a reload and the panel stays answerable', async () => {
      ok(reloaded >= 2, 'only ' + reloaded + ' option(s) after reload');
      ok(/^1\s*\/\s*\d+$/.test(storedCount), 'questions attempted after reload shows "' + storedCount + '"');
    });

    // ---- 8. nothing threw along the way ------------------------------------
    await testAsync(label + '/progress: the practice flow raises no page errors', async () => {
      eq(pageErrors.length, 0, 'page errors: ' + pageErrors.slice(0, 3).join(' | '));
    });

    await page.close();
  } finally {
    server.close();
  }
}

module.exports = async function run() {
  section('practice grading: an answer on /progress/ is graded, stored and counted');
  const browser = await chromium();
  try {
    await runLocale(browser, 'en', 'en');
    await runLocale(browser, 'ar', 'ar');
  } finally {
    await browser.close();
  }
};

if (require.main === module) {
  const { summary } = require('./lib/harness');
  module.exports()
    .then(() => process.exit(summary()))
    .catch(error => { console.error(error); process.exit(1); });
}
