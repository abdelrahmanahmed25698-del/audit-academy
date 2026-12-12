#!/usr/bin/env node
'use strict';
/*
 * One command, eleven checks, one ranked report — against the live site.
 *
 *   node tools/audit-live.js                  # everything, live, text report
 *   node tools/audit-live.js --gate            # same, but exit 1 on critical/major
 *   node tools/audit-live.js --only links,counts
 *   node tools/audit-live.js --json live.json --md live.md
 *   node tools/audit-live.js --list            # the eleven areas and what each does
 *
 * Why this exists
 * ---------------
 * Each queue of work produced its own checker. Individually they are fine and
 * collectively they are unusable: nobody runs eleven commands, in the right
 * order, then merges eleven different output formats by hand. This wraps them
 * behind one entry point and one finding shape so the answer to "what is wrong
 * with the live site today?" is a single ranked list.
 *
 * How it is put together
 * ----------------------
 *   links, controls, counts   new — one browser pass over the live routes,
 *                             then pure functions from tools/live/checks.js
 *   l10n                      new — scans the JavaScript the live pages load
 *   contrast, perf, parity,   adapters — the existing tools already do this
 *   questions, videos,        well; we run them with --live and translate
 *   standards, glossary       their JSON into the shared shape
 *
 * What it proves, and what it does not
 * ------------------------------------
 * Proves: the measurements in the report were taken from the live origins during
 * this run, and every finding names the URL or asset it came from.
 * Does not prove: that the live site is free of problems this package does not
 * look for, that third-party links resolve (they are not fetched), or that a
 * "clean" area is correct in any sense beyond its own check.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const model = require('./live/model');
const checks = require('./live/checks');

const ROOT = path.resolve(__dirname, '..');

const ORIGINS = {
  ar: 'https://auditdose.pages.dev',
  en: 'https://auditdose-en.pages.dev'
};

/* The routes the site actually publishes. Kept in step with perf-budget.js so a
 * route cannot be budgeted but un-audited, or the reverse. */
const ROUTES = [
  '/', '/learn/', '/videos/', '/standards/', '/library/', '/reference/',
  '/calculators/', '/itemexam/', '/map/', '/reviewroom/', '/appliedcases/',
  '/socpaclinic/', '/progress/', '/glossary/'
];

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];

const AREA_HELP = {
  links: 'every internal href and #anchor resolved against the rendered live pages',
  controls: 'buttons/inputs/selects/textareas without an accessible name, grouped by pattern',
  counts: 'numeric claims on a page compared with what the page actually renders',
  contrast: 'declared colour pairs and live computed styles (tools/audit-contrast.js)',
  perf: 'per-route transfer weight against budget (tools/perf-budget.js)',
  l10n: 'locale-pinned formatters in the JavaScript the live pages load',
  parity: 'Arabic vs English text volume per section (tools/parity-check.js)',
  questions: 'duplicates, option bias, missing feedback, cross-language counts (tests/question-bank.js)',
  videos: 'video catalogue parity and media health (tools/audit-videos.js)',
  standards: 'counts, anchors, cross-references, locale parity (tools/audit-standards.js)',
  glossary: 'term counts, definitions, duplicates, drift (tools/audit-glossary.js)'
};

/* ------------------------------------------------------------------- args */

function parseArgs(argv) {
  const opts = {
    only: null,
    json: null,
    md: null,
    gate: false,
    list: false,
    routes: ROUTES.slice(),
    timeout: 240000,
    quiet: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--only') opts.only = String(next() || '').split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--json') opts.json = next();
    else if (a === '--md') opts.md = next();
    else if (a === '--gate') opts.gate = true;
    else if (a === '--list') opts.list = true;
    else if (a === '--quiet') opts.quiet = true;
    else if (a === '--routes') opts.routes = String(next() || '').split(',').map(s => s.trim()).filter(Boolean);
    else if (a === '--timeout') opts.timeout = Number(next()) || opts.timeout;
    else if (a === '--help' || a === '-h') opts.list = true;
    else throw new Error('unknown argument: ' + a);
  }
  if (opts.only) {
    const unknown = opts.only.filter(a => !model.AREAS.includes(a));
    if (unknown.length) throw new Error('unknown area(s): ' + unknown.join(', ') + ' — see --list');
  }
  return opts;
}

/* ------------------------------------------------------- browser collection */

function launchBrowser() {
  let chromium;
  try {
    ({ chromium } = require(PLAYWRIGHT));
  } catch (error) {
    throw new Error('Playwright is not available at ' + PLAYWRIGHT + ': ' + error.message);
  }
  const executablePath = CHROME_CANDIDATES.find(p => { try { return fs.existsSync(p); } catch (e) { return false; } });
  return chromium.launch({ executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
}

/* Collected inside the page. Everything the three DOM checks need is captured in
 * one visit per route, so the cost is 2 x routes page loads, not 6 x routes. */
const PAGE_COLLECTOR = function collectInPage() {
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const meaningful = v => /[0-9A-Za-z\u0600-\u06FF]/.test(v);

  function accessibleName(el) {
    const aria = clean(el.getAttribute('aria-label'));
    if (aria) return aria;
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy.split(/\s+/).map(id => {
        const node = document.getElementById(id);
        return node ? clean(node.textContent) : '';
      }).join(' ');
      if (meaningful(text)) return text;
    }
    if (el.id) {
      try {
        const label = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
        if (label && meaningful(clean(label.textContent))) return clean(label.textContent);
      } catch (e) { /* invalid selector from a hostile id: fall through */ }
    }
    const ancestorLabel = el.closest('label');
    if (ancestorLabel && meaningful(clean(ancestorLabel.textContent))) return clean(ancestorLabel.textContent);
    if (el.getAttribute('title')) return clean(el.getAttribute('title'));
    if (el.tagName === 'BUTTON') {
      const text = clean(el.textContent);
      if (meaningful(text)) return text;
      const aria2 = clean(el.getAttribute('value'));
      if (meaningful(aria2)) return aria2;
    }
    if (el.tagName === 'INPUT' && /^(submit|button|reset)$/i.test(el.type || '')) {
      const value = clean(el.value);
      if (meaningful(value)) return value;
    }
    return '';
  }

  const controls = [...document.querySelectorAll('button, input, select, textarea')].map(el => {
    const name = accessibleName(el);
    return {
      tag: el.tagName.toLowerCase(),
      type: (el.getAttribute('type') || '').toLowerCase(),
      id: el.id || '',
      name: el.getAttribute('name') || '',
      cls: clean(el.getAttribute('class')).split(' ').slice(0, 2).join(' '),
      text: clean(el.tagName === 'BUTTON' ? el.textContent : '').slice(0, 40),
      placeholder: clean(el.getAttribute('placeholder')).slice(0, 40),
      hasName: meaningful(name),
      name
    };
  });

  const links = [...document.querySelectorAll('a[href]')].map(a => ({
    href: a.getAttribute('href'),
    text: clean(a.textContent).slice(0, 60)
  }));

  const ids = [...document.querySelectorAll('[id]')].map(el => el.id).filter(Boolean);

  const measured = {
    videos: document.querySelectorAll('[data-video], .video-card, .vcard').length,
    terms: document.querySelectorAll('.term-card, [data-term], .glossary-card').length,
    standards: document.querySelectorAll('[id^="std-row-"]').length,
    lessons: document.querySelectorAll('[data-lesson], .lesson-card').length,
    questions: null
  };

  const hasPager = !!document.querySelector('.pager, [data-page], [data-more], [data-show-more], .pagination');
  const text = document.body ? document.body.innerText : '';

  const UNIT_WORDS = [
    [/\b(videos?)\b/gi, 'videos'],
    [/\b(lessons?)\b/gi, 'lessons'],
    [/\b(standards?)\b/gi, 'standards'],
    [/\b(terms?|glossary terms?)\b/gi, 'terms'],
    [/\b(questions?)\b/gi, 'questions'],
    [/(فيديوهات|فيديو)/g, 'videos'],
    [/(دروس|درس)/g, 'lessons'],
    [/(معايير|معيار)/g, 'standards'],
    [/(مصطلحات|مصطلح)/g, 'terms'],
    [/(أسئلة|اسئلة|سؤال)/g, 'questions']
  ];

  const claims = [];
  const seen = new Set();
  for (const [re, unit] of UNIT_WORDS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      const start = Math.max(0, m.index - 24);
      const before = text.slice(start, m.index);
      const pair = before.match(/(\d[\d,]{0,5})\s*(?:of|من)\s*(\d[\d,]{0,5})\s*$/i);
      const single = before.match(/(\d[\d,]{0,5})\s*$/);
      let value = null;
      let total = null;
      if (pair) {
        value = Number(pair[1].replace(/,/g, ''));
        total = Number(pair[2].replace(/,/g, ''));
      } else if (single) {
        value = Number(single[1].replace(/,/g, ''));
      } else {
        continue;
      }
      /* "IAS 39" and "2026–2029" are not counts. Reject a number that is really a
       * standard code or the tail of a year range, and values that cannot
       * plausibly be an inventory count — a wrong claim is worse than no claim. */
      const numTail = before.match(/(\d[\d,]{0,5})\s*$/);
      const prefix = numTail ? before.slice(0, before.length - numTail[0].length) : before;
      if (/(?:IAS|IFRS|ISA|ISRS|ISQM|ISAE|IFRIC|SIC|IFR)\s*$/i.test(prefix)) continue;
      const around = text.slice(Math.max(0, m.index - 20), m.index + m[0].length + 12);
      if (/\d{4}\s*[–—-]\s*\d{4}/.test(around)) continue;
      if (!Number.isFinite(value) || value <= 0 || value > 5000) continue;

      const raw = clean(text.slice(start, m.index + m[0].length));
      if (seen.has(raw)) continue;
      seen.add(raw);
      claims.push({ raw, unit, value, total });
    }
  }

  return {
    title: document.title,
    h1: [...document.querySelectorAll('h1')].map(h => clean(h.textContent)).slice(0, 4),
    ids,
    links,
    controls,
    measured,
    hasPager,
    claims,
    scripts: [...document.querySelectorAll('script[src]')].map(s => s.getAttribute('src')).filter(Boolean),
    textLength: text.length
  };
};

async function collectSnapshots(browser, routes, log) {
  const snapshots = [];
  for (const locale of ['ar', 'en']) {
    const context = await browser.newContext({ locale: locale === 'ar' ? 'ar-SA' : 'en-GB' });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    for (const route of routes) {
      const url = ORIGINS[locale] + route;
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForTimeout(700);
        const data = await page.evaluate(PAGE_COLLECTOR);
        snapshots.push(Object.assign({ locale, route, url }, data));
      } catch (error) {
        log('  ! ' + url + ' — ' + error.message);
        snapshots.push({ locale, route, url, error: error.message, ids: [], links: [], controls: [], measured: {}, claims: [], scripts: [] });
      }
    }
    await context.close();
  }
  return snapshots;
}

/* Fetch the JavaScript each live page loads, for the l10n scan. Only the tree's
 * own assets are fetched — never a third-party CDN, which the l10n rules do not
 * apply to anyway. */
async function fetchAssets(snapshots, log) {
  const seen = new Set();
  const assets = [];
  for (const snap of snapshots) {
    for (const src of snap.scripts || []) {
      if (!src.startsWith('/')) continue;
      const url = ORIGINS[snap.locale] + src;
      if (seen.has(url)) continue;
      seen.add(url);
      try {
        const res = await fetch(url, { redirect: 'follow' });
        if (!res.ok) { log('  ! ' + url + ' — HTTP ' + res.status); continue; }
        assets.push({ locale: snap.locale, url, text: await res.text() });
      } catch (error) {
        log('  ! ' + url + ' — ' + error.message);
      }
    }
  }
  return assets;
}

/* Resolve the targets we did not render with real requests, so linkFindings can
 * tell "missing" (404) from "not looked at". Cached per locale|path, bounded
 * concurrency, and capped so an audit does not turn into a crawl of the site. */
async function verifyTargets(snapshots, knownRoutes, log) {
  const status = new Map();
  const paths = checks.unknownTargets(snapshots).filter(p => !knownRoutes.has(p));
  const pairs = [];
  for (const p of paths) for (const locale of ['ar', 'en']) pairs.push({ locale, path: p });
  const CAP = 160;
  const work = pairs.slice(0, CAP);
  if (pairs.length > CAP) log('  ! status check capped at ' + CAP + ' of ' + pairs.length + ' target(s)');

  let cursor = 0;
  async function worker() {
    while (cursor < work.length) {
      const item = work[cursor++];
      try {
        const res = await fetch(ORIGINS[item.locale] + item.path, { redirect: 'follow' });
        status.set(item.locale + '|' + item.path, res.status);
      } catch (error) {
        /* no status: the target stays "unverified" rather than becoming a finding */
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, work.length) }, worker));
  return status;
}

/* -------------------------------------------------------------- tool runner */

function runTool(area, args, opts) {
  return new Promise(resolve => {
    const started = Date.now();
    execFile(process.execPath, args, { cwd: ROOT, maxBuffer: 64 * 1024 * 1024, timeout: opts.timeout },
      (error, stdout, stderr) => {
        resolve({
          area,
          ok: !error || typeof error.code === 'number',   // exit 1 is a finding, not a crash
          code: error && typeof error.code === 'number' ? error.code : 0,
          stdout: stdout || '',
          stderr: stderr || '',
          ms: Date.now() - started
        });
      });
  });
}

function parseJsonLoose(text) {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch (e) { /* fall through */ }
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try { return JSON.parse(trimmed.slice(start, end + 1)); } catch (e) { return null; }
  }
  return null;
}

/* The seven areas whose work is already done by a dedicated tool. Each entry
 * says how to invoke it and how to read its result. */
const TOOL_ADAPTERS = {
  contrast: {
    args: () => ['tools/audit-contrast.js', '--live', '--json'],
    adapt: json => checks.adapterFindings('contrast', json, {
      impact: 'Text a learner cannot read is content that does not exist for them.',
      fix: 'Raise the contrast of the failing pair while keeping the navy/gold identity.'
    })
  },
  perf: {
    args: () => ['tools/perf-budget.js', '--live', '--json'],
    adapt: (json, origins) => checks.fromPerf(json, origins)
  },
  videos: {
    args: () => ['tools/audit-videos.js', '--live', '--json'],
    adapt: (json, origins) => checks.fromVideos(json, origins)
  },
  standards: {
    args: () => ['tools/audit-standards.js', '--live', '--json'],
    adapt: (json, origins) => checks.fromStandards(json, origins)
  },
  glossary: {
    args: () => ['tools/audit-glossary.js', '--live', '--json'],
    adapt: (json, origins) => checks.fromGlossary(json, origins)
  },
  parity: {
    args: () => ['tools/parity-check.js', '--json', path.join(tmpDir(), 'parity.json')],
    adapt: (json, origins) => checks.fromParity(json, origins)
  },
  questions: {
    args: () => ['tests/question-bank.js', '--live', '--json', path.join(tmpDir(), 'questions.json')],
    adapt: (json, origins) => checks.adapterFindings('questions', json, {
      where: origins.ar + '/itemexam/',
      impact: 'A bank with biased or duplicated questions trains the wrong instinct, and missing feedback teaches nothing.',
      fix: 'Fix the flagged questions in the source data; both trees read the same bank.'
    })
  }
};

let TMP = null;
function tmpDir() {
  if (!TMP) TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-live-'));
  return TMP;
}

/* Some tools write their JSON to a file instead of stdout; read whichever exists. */
function readToolJson(result, area) {
  const fromStdout = parseJsonLoose(result.stdout);
  if (fromStdout) return fromStdout;
  const candidates = [path.join(tmpDir(), area + '.json'), path.join(tmpDir(), area === 'questions' ? 'questions.json' : 'parity.json')];
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) { /* try the next candidate */ }
  }
  return null;
}

/* -------------------------------------------------------------------- main */

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }

  if (opts.list) {
    console.log('node tools/audit-live.js [--only a,b] [--json file] [--md file] [--gate] [--routes ...]\n');
    console.log('Areas (' + model.AREAS.length + '):');
    for (const area of model.AREAS) console.log('  ' + area.padEnd(10) + AREA_HELP[area]);
    return 0;
  }

  const selected = opts.only || model.AREAS.slice();
  const skipped = model.AREAS.filter(a => !selected.includes(a));
  const log = opts.quiet ? () => {} : msg => console.error(msg);
  const started = Date.now();
  const findings = [];
  const checksRun = [];
  const toolNotes = [];

  const needsDom = selected.some(a => a === 'links' || a === 'controls' || a === 'counts' || a === 'l10n');

  /* ---- DOM checks: one browser pass feeds all of them ---- */
  if (needsDom) {
    log('collecting live pages (' + opts.routes.length + ' routes x 2 locales)…');
    let browser = null;
    try {
      browser = await launchBrowser();
      const snapshots = await collectSnapshots(browser, opts.routes, log);
      const knownRoutes = new Set(opts.routes.map(checks.normalisePath));

      if (selected.includes('links')) {
        const status = await verifyTargets(snapshots, knownRoutes, log);
        findings.push(...checks.linkFindings(snapshots, { origins: ORIGINS, knownRoutes, status }));
        checksRun.push('links (' + status.size + ' target(s) status-checked)');
      }
      if (selected.includes('controls')) {
        findings.push(...checks.controlFindings(snapshots));
        checksRun.push('controls');
      }
      if (selected.includes('counts')) {
        findings.push(...checks.countFindings(snapshots));
        checksRun.push('counts');
      }
      if (selected.includes('l10n')) {
        const assets = await fetchAssets(snapshots, log);
        findings.push(...checks.l10nFindings(assets));
        checksRun.push('l10n (' + assets.length + ' live asset(s) scanned)');
      }
    } catch (error) {
      toolNotes.push('DOM collection failed: ' + error.message);
      for (const area of ['links', 'controls', 'counts', 'l10n']) {
        if (selected.includes(area)) toolNotes.push(area + ': not run — ' + error.message);
      }
    } finally {
      if (browser) await browser.close();
    }
  }

  /* ---- adapter areas: run each tool, translate its JSON ---- */
  /* The adapter tools are independent processes and mostly I/O bound, so they run
   * concurrently — four at a time, to stay inside one core's worth of work. */
  const adapterAreas = model.AREAS.filter(a => selected.includes(a) && TOOL_ADAPTERS[a]);
  const adapterResults = [];
  let adapterCursor = 0;
  async function adapterWorker() {
    while (adapterCursor < adapterAreas.length) {
      const area = adapterAreas[adapterCursor++];
      const adapter = TOOL_ADAPTERS[area];
      log('running ' + area + '…');
      adapterResults.push({ area, adapter, result: await runTool(area, adapter.args(), opts) });
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, adapterAreas.length) }, adapterWorker));

  for (const { area, adapter, result } of adapterResults) {
    const json = readToolJson(result, area);
    if (!json) {
      toolNotes.push(area + ': produced no readable JSON (exit ' + result.code + ')' +
        (result.stderr ? ' — ' + result.stderr.trim().split('\n')[0].slice(0, 200) : ''));
      continue;
    }
    const adapted = adapter.adapt(json, ORIGINS) || [];
    findings.push(...adapted);
    checksRun.push(area + ' (' + adapted.length + ' finding(s), ' + Math.round(result.ms / 100) / 10 + 's)');
  }

  const ranked = model.rank(findings);
  const report = {
    generated: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    origins: ORIGINS,
    routes: opts.routes,
    checksRun,
    areasSkipped: skipped,
    notes: toolNotes,
    tally: model.tally(ranked),
    findings: ranked,
    areas: model.byArea(ranked),
    durationMs: Date.now() - started
  };

  if (opts.json) {
    fs.mkdirSync(path.dirname(path.resolve(opts.json)), { recursive: true });
    fs.writeFileSync(opts.json, JSON.stringify(report, null, 2));
  }
  if (opts.md) {
    fs.mkdirSync(path.dirname(path.resolve(opts.md)), { recursive: true });
    fs.writeFileSync(opts.md, model.renderMarkdown(report) + '\n');
  }

  process.stdout.write(model.renderText(report));
  if (toolNotes.length) {
    process.stdout.write('notes\n');
    for (const note of toolNotes) process.stdout.write('  - ' + note + '\n');
    process.stdout.write('\n');
  }

  const failures = model.gateFailures(ranked);
  if (opts.gate && failures.length) {
    process.stderr.write('gate: ' + failures.length + ' critical/major finding(s)\n');
    return 1;
  }
  return 0;
}

if (require.main === module) {
  main()
    .then(code => {
      if (TMP) { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* best effort */ } }
      process.exit(code);
    })
    .catch(error => {
      console.error('audit-live failed: ' + (error && error.stack ? error.stack : error));
      process.exit(2);
    });
}

module.exports = { parseArgs, main, ORIGINS, ROUTES, TOOL_ADAPTERS, PAGE_COLLECTOR };
