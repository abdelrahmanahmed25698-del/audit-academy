'use strict';
/*
 * Learner progress report — proves the report's numbers are exactly the stored
 * data, and nothing else.
 *
 * Part A loads <locale>/assets/report.js in a sandbox and checks compute(), csv()
 * and json() against a hand-computed fixture whose expectations are written out
 * literally in this file, so a change in the module cannot silently change them.
 *
 * Part B serves each locale tree, seeds the site's own storage key with a known
 * pattern of real question ids, and compares every number the page renders — and
 * every row it exports — against an independent recomputation from what is
 * actually in localStorage.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, section, testAsync, eq, ok, summary } = require('./lib/harness');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

const STORE_KEY = 'audit-accounting-academy-ultimate-v1';
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 12, 9, 0, 0);

const TITLE = { en: 'Your progress report', ar: 'تقرير تقدّمك' };
const LIMITS_TITLE = { en: 'What this report can and cannot tell you', ar: 'ما يستطيع هذا التقرير قوله وما لا يستطيعه' };
const STAT_LABEL = { en: 'Questions answered', ar: 'أسئلة أجبت عنها' };
const CSV_NAME = 'audit-academy-progress-report.csv';
const JSON_NAME = 'audit-academy-progress-report.json';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.json': 'application/json', '.csv': 'text/csv', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json'
};

/* ---------------------------------------------------------------- Part A --- */

function loadModule(locale) {
  const code = fs.readFileSync(path.join(ROOT, locale, 'assets', 'report.js'), 'utf8');
  const sandbox = { window: {}, console, setTimeout };
  sandbox.document = {
    createElement: () => ({ style: {}, remove() {}, click() {} }),
    body: { appendChild() {} }
  };
  sandbox.Blob = function Blob() {};
  sandbox.URL = { createObjectURL: () => 'blob:test', revokeObjectURL() {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: locale + '/assets/report.js' });
  if (!sandbox.window.ProgressReport) throw new Error('report.js did not expose window.ProgressReport in ' + locale);
  return sandbox.window.ProgressReport;
}

/* Bank: acceptance has four answered, risk three, the rest one or none. */
const BANK = [
  { id: 'q1', topic: 'acceptance' }, { id: 'q2', topic: 'acceptance' },
  { id: 'q7', topic: 'acceptance' }, { id: 'q8', topic: 'acceptance' },
  { id: 'q3', topic: 'risk' }, { id: 'q4', topic: 'risk' }, { id: 'q9', topic: 'risk' },
  { id: 'q5', topic: 'materiality' }, { id: 'q6', topic: 'evidence' },
  { id: 'q10', topic: 'materiality' }
];

/* Hand-computed: answered 11, correct 8, wrong 3, due now 4, scheduled 7,
   longest streak 3, consolidated 3 (q1, q8, term), unseen 1 (q10). */
const PRACTICE = {
  q1: { correct: true, streak: 3, wrong: 0, seen: 4, due: NOW + 5 * DAY },
  q2: { correct: true, streak: 1, wrong: 1, seen: 2, due: NOW + 2 * DAY },
  q3: { correct: false, streak: 0, wrong: 4, seen: 5, due: NOW - DAY },
  q4: { correct: false, streak: 0, wrong: 2, seen: 3, due: NOW - 3 * DAY },
  q5: { correct: true, streak: 0, wrong: 2, seen: 3, due: NOW - 3600000 },
  q6: { correct: true, streak: 1, wrong: 0, seen: 1, due: NOW + 7 * DAY },
  q7: { correct: true, streak: 1, wrong: 0, seen: 1, due: NOW + 3 * DAY },
  q8: { correct: true, streak: 2, wrong: 0, seen: 3, due: NOW + 3 * DAY },
  q9: { correct: false, streak: 0, wrong: 1, seen: 1, due: NOW },
  'term:isa540': { correct: true, streak: 2, wrong: 1, seen: 3, due: NOW + 10 * DAY },
  'ix-ca-01': { correct: true, streak: 1, wrong: 0, seen: 1, due: NOW + DAY }
};

function topicRow(model, topic) {
  return model.topics.filter(row => row.topic === topic)[0] || null;
}

async function partA(locale) {
  const Report = loadModule(locale);
  const model = Report.compute(PRACTICE, BANK, NOW);

  section('report — ' + locale + ': counts equal the stored records');
  await testAsync(locale + ': answered counts only records with seen > 0', () => {
    eq(model.answered, 11, 'answered should be the 11 seeded records');
  });
  await testAsync(locale + ': correct and wrong counts follow the last answer', () => {
    eq(model.lastCorrect, 8, 'eight records have correct:true');
    eq(model.misses, 3, 'three records have correct:false');
    eq(model.lastCorrect + model.misses, model.answered, 'every answered question is counted once');
  });
  await testAsync(locale + ': due now uses rec.due <= now, scheduled is the remainder', () => {
    eq(model.dueNow, 4, 'q3, q4, q5 and q9 (due exactly now) are due');
    eq(model.scheduled, 7, 'the other seven are scheduled ahead');
    eq(model.dueNow + model.scheduled, model.answered, 'due and scheduled partition the records');
  });
  await testAsync(locale + ': longest streak and consolidated are read, not inferred', () => {
    eq(model.longestStreak, 3, 'q1 has the longest streak');
    eq(model.consolidated, 3, 'q1, q8 and the term record have streak >= 2');
  });
  await testAsync(locale + ': unseen is the bank minus the answered ids', () => {
    eq(model.bankSize, 10, 'the bank has ten questions');
    eq(model.unseen, 1, 'only q10 has no record');
  });

  section('report — ' + locale + ': topics, strengths and weak topics');
  await testAsync(locale + ': per-topic numbers are the sum of their records', () => {
    const acceptance = topicRow(model, 'acceptance');
    eq(acceptance.answered, 4, 'acceptance has four answered questions');
    eq(acceptance.lastCorrect, 4, 'all four acceptance answers were correct');
    eq(acceptance.rate, 1, 'acceptance rate is 1');
    const risk = topicRow(model, 'risk');
    eq(risk.answered, 3, 'risk has three answered questions');
    eq(risk.lastCorrect, 0, 'none of the risk answers were correct');
    eq(risk.dueNow, 3, 'all three risk questions are due');
    const terms = topicRow(model, 'terms');
    eq(terms.answered, 1, 'the term record is bucketed under terms');
    eq(terms.consolidated, 1, 'the term record is consolidated');
    const other = topicRow(model, 'other');
    eq(other.answered, 1, 'an id missing from the bank falls into other, not into a real topic');
  });
  await testAsync(locale + ': only topics with enough answers are judged', () => {
    eq(model.strengths.map(row => row.topic).join(','), 'acceptance', 'acceptance is the only strength');
    eq(model.weak.map(row => row.topic).join(','), 'risk', 'risk is the only weak topic');
    ok(!model.strengths.concat(model.weak).some(row => row.answered < 3),
      'a topic with fewer than three answers must not be called strong or weak');
    ok(!topicRow(model, 'materiality') || model.weak.every(row => row.topic !== 'materiality'),
      'materiality has one answer and must not be a weakness');
    eq(model.threshold.minAttempts, 3, 'the threshold is stated, not hidden');
  });
  await testAsync(locale + ': a single wrong answer is not yet a weakness', () => {
    const single = Report.compute({ q3: { correct: false, streak: 0, wrong: 1, seen: 1, due: NOW - DAY } }, BANK, NOW);
    eq(single.weak.length, 0, 'one wrong answer in a topic is not enough to be called weak');
    eq(single.answered, 1, 'the record is still counted');
  });

  section('report — ' + locale + ': malformed storage cannot inflate the report');
  await testAsync(locale + ': records with seen <= 0 or a broken shape are ignored', () => {
    const dirty = Object.assign({}, PRACTICE, {
      qx: { correct: true, streak: 1, wrong: 0, seen: 0, due: NOW + DAY },
      qy: null,
      qz: 'not a record'
    });
    const dirtyModel = Report.compute(dirty, BANK, NOW);
    eq(dirtyModel.answered, 11, 'unseen-zero and broken records must not be counted');
    ok(!dirtyModel.topics.some(row => row.topic === 'qx'), 'a seen:0 record must not create a topic row');
  });
  await testAsync(locale + ': a missing or unusable practice map yields an empty report', () => {
    [null, undefined, [], 'text', 42].forEach(value => {
      const empty = Report.compute(value, BANK, NOW);
      eq(empty.answered, 0, 'answered must be 0 for ' + JSON.stringify(value));
      eq(empty.dueNow, 0, 'dueNow must be 0 for ' + JSON.stringify(value));
      eq(empty.topics.length, 0, 'no topic rows for ' + JSON.stringify(value));
      eq(empty.unseen, 10, 'the whole bank is unseen');
    });
  });

  section('report — ' + locale + ': exports carry the same numbers');
  const copy = Report.copy;
  const csvText = Report.csv(model, copy);
  const csvLines = csvText.replace(/^\ufeff/, '').split('\r\n');
  await testAsync(locale + ': CSV states the summary numbers', () => {
    ok(csvText.startsWith('\ufeff'), 'the CSV starts with a BOM so Excel reads Arabic');
    ok(csvLines.some(line => line === '"' + copy.labels.answered + '","11"'), 'CSV answered row should be 11');
    ok(csvLines.some(line => line === '"' + copy.labels.dueNow + '","4"'), 'CSV due-now row should be 4');
    ok(csvLines.some(line => line === '"' + copy.labels.streak + '","3"'), 'CSV longest-streak row should be 3');
  });
  await testAsync(locale + ': CSV has one row per topic with the same figures', () => {
    const rows = csvLines.filter(line => line.indexOf('"acceptance"') === 0 || line.indexOf('"' + (copy.labels.topicNames.acceptance) + '"') === 0);
    eq(rows.length, 1, 'exactly one acceptance row');
    eq(rows[0], '"' + copy.labels.topicNames.acceptance + '","4","4","0","2","0","4","3"',
      'acceptance row must be 4 answered, 4 correct, 0 wrong, 2 consolidated (q1 streak 3, q8 streak 2), 0 due, 4 scheduled, streak 3');
    eq(csvLines.filter(line => line.indexOf('"' + copy.labels.topicNames.risk) === 0).length, 1, 'one risk row');
    eq(csvLines.length, 12 + model.topics.length, 'the CSV has the summary block plus one row per topic');
  });
  await testAsync(locale + ': CSV neutralises a topic name that looks like a formula', () => {
    const injected = Report.compute({ q1: { correct: true, streak: 1, wrong: 0, seen: 1, due: NOW + DAY } },
      [{ id: 'q1', topic: '=cmd|calc' }], NOW);
    const text = Report.csv(injected, copy);
    ok(text.indexOf('"\'=cmd|calc"') !== -1, 'a leading = must be prefixed so a spreadsheet does not run it');
  });
  await testAsync(locale + ': JSON export reproduces the stored records exactly', () => {
    const parsed = JSON.parse(Report.json(model, PRACTICE, copy));
    eq(parsed.type, 'audit-academy-progress-report', 'the export is typed');
    eq(parsed.summary.answered, 11, 'JSON answered is 11');
    eq(parsed.summary.dueNow, 4, 'JSON due-now is 4');
    eq(parsed.strengths.join(','), 'acceptance', 'JSON strengths match the panel');
    eq(parsed.weak.join(','), 'risk', 'JSON weak list matches the panel');
    eq(Object.keys(parsed.records).length, 11, 'every stored record is exported');
    eq(parsed.records.q1.streak, 3, 'the record fields are carried through unchanged');
    eq(parsed.records['term:isa540'].due, NOW + 10 * DAY, 'term records keep their due date');
    eq(parsed.thresholds.minAttempts, 3, 'the export states the threshold used');
  });
}

/* ---------------------------------------------------------------- Part B --- */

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
  if (!executablePath) throw new Error('Chromium not found for the progress-report suite');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

/* An independent implementation of the same rules, written here so the test does
   not grade the module with the module. */
function recompute(practice, topicsById, now) {
  const rows = new Map();
  const out = { answered: 0, lastCorrect: 0, misses: 0, dueNow: 0, scheduled: 0, longestStreak: 0, consolidated: 0 };
  Object.keys(practice).forEach(id => {
    const rec = practice[id];
    if (!rec || typeof rec !== 'object') return;
    const seen = Number(rec.seen);
    if (!(seen > 0)) return;
    const topic = id.indexOf('term:') === 0 ? 'terms' : (topicsById[id] || 'other');
    if (!rows.has(topic)) rows.set(topic, { topic, answered: 0, lastCorrect: 0, dueNow: 0, longestStreak: 0 });
    const row = rows.get(topic);
    out.answered += 1; row.answered += 1;
    if (rec.correct === true) { out.lastCorrect += 1; row.lastCorrect += 1; } else { out.misses += 1; }
    const streak = Number(rec.streak) || 0;
    if (streak >= 2) out.consolidated += 1;
    if (streak > out.longestStreak) out.longestStreak = streak;
    if (streak > row.longestStreak) row.longestStreak = streak;
    if (Number(rec.due) <= now) { out.dueNow += 1; row.dueNow += 1; } else { out.scheduled += 1; }
  });
  out.rows = Array.from(rows.values()).sort((a, b) => a.topic.localeCompare(b.topic));
  return out;
}

const readStoredPractice = page => page.evaluate(key => {
  try {
    const state = JSON.parse(localStorage.getItem(key)) || {};
    return state.practice && typeof state.practice === 'object' ? state.practice : {};
  } catch (error) { return {}; }
}, STORE_KEY);

/* Seeds real question ids so the page's own bank maps them to real topics. */
const seedReal = (page, now) => page.evaluate(({ key, now }) => {
  const bank = [];
  try {
    const academy = (typeof Academy !== 'undefined' ? Academy : window.Academy);
    const content = academy && academy.content;
    (content && content.questions ? content.questions : []).forEach(q => {
      if (q && q.id !== undefined) bank.push({ id: String(q.id), topic: String(q.topic || '') });
    });
  } catch (error) { /* reported by the assertions below */ }
  const chosen = bank.slice(0, 12);
  const practice = {};
  chosen.forEach((question, index) => {
    practice[question.id] = {
      correct: index % 3 !== 0,
      streak: index % 4,
      wrong: index % 3 === 0 ? 2 : 0,
      seen: 2,
      due: now + ((index % 5) - 2) * 86400000
    };
  });
  practice['term:isa540'] = { correct: true, streak: 2, wrong: 1, seen: 3, due: now + 5 * 86400000 };
  let state = {};
  try { state = JSON.parse(localStorage.getItem(key)) || {}; } catch (error) { state = {}; }
  state.practice = practice;
  localStorage.setItem(key, JSON.stringify(state));
  const topicsById = {};
  bank.forEach(question => { topicsById[question.id] = question.topic || 'other'; });
  return { count: chosen.length, topicsById };
}, { key: STORE_KEY, now });

const readPanel = page => page.evaluate(() => {
  const slot = document.querySelector('[data-progress-report]');
  if (!slot) return null;
  return {
    stats: Array.from(slot.querySelectorAll('.report-stats .study-stat')).map(node => ({
      value: (node.querySelector('strong') || {}).textContent || '',
      label: (node.querySelector('span') || {}).textContent || ''
    })),
    strengths: Array.from(slot.querySelectorAll('.report-lists > div:nth-child(1) li')).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim()),
    weak: Array.from(slot.querySelectorAll('.report-lists > div:nth-child(2) li')).map(li => (li.textContent || '').replace(/\s+/g, ' ').trim()),
    table: Array.from(slot.querySelectorAll('.report-table tbody tr')).map(tr => ({
      topic: (tr.querySelector('th') || {}).textContent || '',
      cells: Array.from(tr.querySelectorAll('td')).map(td => (td.textContent || '').replace(/\s+/g, ' ').trim())
    })),
    limits: (slot.querySelector('.report-limits') || {}).textContent || '',
    empty: (slot.querySelector('.muted') || {}).textContent || ''
  };
});

async function partB(browser, locale) {
  const dir = locale;
  const { server, port } = await startServer(path.join(ROOT, dir));
  const base = 'http://127.0.0.1:' + port;
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

  try {
    section('report — ' + locale + ' browser: the panel matches stored data');
    await page.goto(base + '/progress/', { waitUntil: 'load' });
    await page.waitForSelector('[data-progress-report]', { timeout: 20000 });

    const now = await page.evaluate(() => Date.now());
    const seeded = await seedReal(page, now);
    ok(seeded.count >= 6, 'the page should expose a question bank to seed against, saw ' + seeded.count);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-progress-report] .report-stats', { timeout: 20000 });

    const stored = await readStoredPractice(page);
    const expected = recompute(stored, seeded.topicsById, now);
    const panel = await readPanel(page);

    await testAsync(locale + ': panel answers match the stored map', () => {
      eq(stored && Object.keys(stored).length, expected.answered, 'fixture sanity: stored records equal the recomputation');
      const answered = panel.stats[0] ? panel.stats[0].value.split('/')[0].trim() : '';
      eq(answered, String(expected.answered), 'the rendered answered count must equal the stored records');
      ok(panel.stats[0].label.indexOf(STAT_LABEL[locale]) === 0, 'the first stat must be labelled "' + STAT_LABEL[locale] + '"');
    });
    await testAsync(locale + ': due, scheduled, streak and consolidated match', () => {
      eq(panel.stats[1].value.trim(), String(expected.dueNow), 'due-now count');
      eq(panel.stats[2].value.trim(), String(expected.scheduled), 'scheduled count');
      eq(panel.stats[3].value.trim(), String(expected.longestStreak), 'longest streak');
      eq(panel.stats[4].value.trim(), String(expected.consolidated), 'consolidated count');
      eq(expected.dueNow + expected.scheduled, expected.answered, 'the two due buckets partition the records');
    });
    await testAsync(locale + ': every topic row is the sum of its records', () => {
      eq(panel.table.length, expected.rows.length, 'one row per topic with records');
      const renderedAnswered = panel.table.map(tr => Number(tr.cells[0])).sort((a, b) => a - b);
      const expectedAnswered = expected.rows.map(row => row.answered).sort((a, b) => a - b);
      eq(renderedAnswered.join(','), expectedAnswered.join(','), 'the per-topic answered counts must match the recomputation');
      const totals = panel.table.reduce((sum, tr) => sum + Number(tr.cells[0]), 0);
      eq(totals, expected.answered, 'the topic rows must add up to the answered total, not double-count');
      const correctTotal = panel.table.reduce((sum, tr) => sum + Number(tr.cells[1].split('/')[0].trim()), 0);
      eq(correctTotal, expected.lastCorrect, 'the correct counts in the table add up to the summary');
      const streakMax = Math.max.apply(null, panel.table.map(tr => Number(tr.cells[3])));
      eq(streakMax, expected.longestStreak, 'no topic row may claim a longer streak than the stored data');
    });
    await testAsync(locale + ': the report states its limits instead of overclaiming', () => {
      ok(panel.limits.indexOf(LIMITS_TITLE[locale]) !== -1, 'the limits section must be present');
      ok(panel.limits.length > 120, 'the limits section must actually explain the limits');
      const slotText = (panel.limits || '').toLowerCase();
      ok(/not a score|ليست درجة|ليس درجة/.test(slotText), 'the report must say it is not a score or certificate');
    });
    await testAsync(locale + ': exported CSV carries the same numbers the panel shows', async () => {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        page.click('[data-report-csv]')
      ]);
      eq(download.suggestedFilename(), CSV_NAME, 'the CSV keeps its filename');
      const file = await download.path();
      const text = fs.readFileSync(file, 'utf8');
      const lines = text.replace(/^\ufeff/, '').split('\r\n');
      ok(text.startsWith('\ufeff'), 'the CSV must start with a BOM so a spreadsheet reads the Arabic');
      const labels = loadModule(locale).copy.labels;
      const valueOf = label => {
        const row = lines.filter(line => line.indexOf('"' + label + '",') === 0)[0];
        return row ? Number((row.match(/","(.*)"$/) || [])[1]) : NaN;
      };
      eq(valueOf(labels.answered), expected.answered, 'CSV answered must equal the stored map, saw: ' + lines.slice(0, 6).join(' | '));
      eq(valueOf(labels.dueNow), expected.dueNow, 'CSV due-now must equal the stored map');
      eq(valueOf(labels.scheduled), expected.scheduled, 'CSV scheduled must equal the stored map');
      eq(valueOf(labels.streak), expected.longestStreak, 'CSV longest streak must equal the stored map');
      eq(valueOf(labels.consolidated), expected.consolidated, 'CSV consolidated must equal the stored map');
      const headerIndex = lines.findIndex(line => line.indexOf('"' + labels.topic + '",') === 0);
      ok(headerIndex > 0, 'the CSV must have a topic header row');
      const topicRows = lines.slice(headerIndex + 1).filter(line => line.length > 0);
      eq(topicRows.length, expected.rows.length, 'one CSV topic row per topic with records');
      const csvAnswered = topicRows.reduce((sum, line) => sum + Number((line.match(/^"[^"]*","(\d+)"/) || [])[1]), 0);
      eq(csvAnswered, expected.answered, 'the CSV topic rows must add up to the same total as the panel');
    });
    await testAsync(locale + ': exported JSON reproduces the stored records', async () => {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 15000 }),
        page.click('[data-report-json]')
      ]);
      eq(download.suggestedFilename(), JSON_NAME, 'the JSON keeps its filename');
      const parsed = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
      eq(parsed.summary.answered, expected.answered, 'JSON answered matches the stored map');
      eq(Object.keys(parsed.records).length, expected.answered, 'every stored record is exported');
      const storedIds = Object.keys(stored).sort().join(',');
      eq(Object.keys(parsed.records).sort().join(','), storedIds, 'the export must not add or drop records');
    });
    await testAsync(locale + ': the report loads without console or page errors', () => {
      eq(errors.length, 0, 'console/page errors: ' + errors.slice(0, 3).join(' | '));
    });
    await testAsync(locale + ': an empty profile gets an honest empty state', async () => {
      await page.evaluate(key => {
        let state = {};
        try { state = JSON.parse(localStorage.getItem(key)) || {}; } catch (error) { state = {}; }
        state.practice = {};
        localStorage.setItem(key, JSON.stringify(state));
      }, STORE_KEY);
      await page.reload({ waitUntil: 'load' });
      await page.waitForSelector('[data-progress-report]', { timeout: 20000 });
      const empty = await readPanel(page);
      eq(empty.stats.length, 0, 'no stat cards without records');
      eq(empty.table.length, 0, 'no topic table without records');
      ok(empty.empty && empty.empty.trim().length > 20, 'the empty state must explain how to fill the report');
    });
  } finally {
    await context.close();
    server.close();
  }
}

/* The two locale modules must differ only in their COPY block: same maths, same
 * exports, same guard. Drift here is how a fix lands in one language only. */
function codeOutsideCopy(locale) {
  const file = path.join(ROOT, locale, 'assets', 'report.js');
  const source = fs.readFileSync(file, 'utf8');
  const start = source.indexOf('  var COPY = {');
  const end = source.indexOf('  function num(');
  if (start < 0 || end < 0) throw new Error('COPY markers not found in ' + file);
  return source.slice(0, start) + source.slice(end);
}

module.exports = async function run() {
  section('report — locale parity');
  await testAsync('the Arabic and English modules differ only in their copy block', () => {
    eq(codeOutsideCopy('ar'), codeOutsideCopy('en'), 'the two locale modules drifted outside the copy block');
  });
  for (const locale of ['en', 'ar']) await partA(locale);
  const browser = await chromium();
  try {
    for (const locale of ['en', 'ar']) await partB(browser, locale);
  } finally {
    await browser.close();
  }
};
module.exports.run = module.exports;

if (require.main === module) {
  module.exports().then(() => { process.exitCode = summary(); }).catch(error => { console.error(error); process.exitCode = 1; });
}
