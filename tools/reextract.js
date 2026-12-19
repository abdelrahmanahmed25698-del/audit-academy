#!/usr/bin/env node
'use strict';
/*
 * Re-extraction completeness checker (final-phase prototype).
 *
 * Given live rendered pages, extract every visible sentence and diff the
 * result against a supplied baseline file. The baseline is a plain-text,
 * byte-reviewable format generated from an approved capture:
 *
 *   # reextract-baseline v1
 *   @@ /learn/
 *   Sentence one from the approved capture.
 *   Sentence two.
 *
 *   @@ /standards/
 *   ...
 *
 * What is exact:
 *   - Arabic/English punctuation, diacritics (harakat), hamza forms, teh
 *     marbuta, tatweel and Arabic-Indic digits are never normalised away.
 *   - Numbers, dates and standard codes are emitted as exact-match tokens and
 *     compared as multisets, so ٣١٥ vs 315, 31 ديسمبر 2025 vs 31 ديسمبر 2026,
 *     or IAS 36 vs IAS 37 are reported even when the sentence is otherwise
 *     identical.
 *   - Only invisible bidi controls/zero-width marks are stripped and runs of
 *     whitespace (including NBSP and Unicode spaces) collapse to one space;
 *     the sentence comparison is otherwise exact.
 *
 * Usage:
 *   node tools/reextract.js capture --base https://example.org \
 *       --routes /,/learn/ --out baseline.txt
 *   node tools/reextract.js diff --base https://example.org \
 *       --baseline baseline.txt --json report.json --md report.md
 *
 *   node tools/reextract.js capture --base https://example.org \
 *       --sitemap /sitemap.xml --out baseline.txt
 *
 * `capture` and `diff` drive Chromium (supplied by AppJet) so only rendered,
 * visible content is extracted. Hidden elements, display:none, aria-hidden
 * subtrees, scripts, styles and noscript are excluded. Same-origin frames
 * embedded by the page are included. Exit code 1 means the diff failed
 * (missing or changed sentences, or extra sentences with --strict-extra).
 */

const fs = require('fs');
const { URL } = require('url');

const PLAYWRIGHT = '/opt/appjet/browser/node_modules/playwright/index.js';
const CHROME_CANDIDATES = [
  '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome',
  '/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome'
];
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const VERSION = 1;
const SIMILARITY_THRESHOLD = 0.6;

const USAGE = [
  'node tools/reextract.js capture --base <url> [--routes a,b,c] [--sitemap <url>] --out baseline.txt',
  'node tools/reextract.js diff --base <url> --baseline baseline.txt [--routes a,b,c] [--json f] [--md f] [--strict-extra]',
  'options: --timeout <ms> (navigation timeout, default 45000), --settle <ms> (default 8000), --quiet'
].join('\n');

/* ------------------------------------------------------------------ normalisation */

const WS = /[\s\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/g;
const BIDI = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

function normalizeText(value) {
  return String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(BIDI, '')
    .replace(WS, ' ')
    .trim();
}

/* ------------------------------------------------------------------ sentence splitting */

const D = '[0-9\\u0660-\\u0669\\u06F0-\\u06F9]';

function maskProtected(text) {
  const store = [];
  let out = text;
  const mask = (regex, keepCase) => {
    out = out.replace(regex, match => {
      const id = '\uE000' + store.length + '\uE001';
      store.push(match);
      return id;
    });
  };
  // Decimals, versions and standard sub-clauses: 15.31, 1.2.3, 36.90
  mask(new RegExp(D + '+\\.' + D + '+(?:\\.' + D + '+)*', 'g'));
  mask(/https?:\/\/[^\s]+/g);
  mask(/\b[\w-]+\.(?:com|org|net|gov|edu|io|sa|ae|eg|uk|info|co)(?:\.[a-z]{2})?\b/gi);
  // Latin abbreviations and single-letter initials inside a sentence.
  mask(/\b(?:e\.g|i\.e|etc|al|vs|Dr|Mr|Mrs|Ms|Prof|No|Nos|pp|p|vol|fig|para|cf|St|Inc|Ltd|Co|Corp|Jr|Sr|edn|ed|ch|sec|art|approx|ca)\./gi);
  mask(/\b[A-Z]\./g);
  // A gate/standard shorthand followed by a sub-clause: IFRS 15.31 is already
  // covered above; this covers NBSP between a code and its number.
  return { text: out, restore: outText => outText.replace(/\uE000(\d+)\uE001/g, (_, i) => store[Number(i)]) };
}

function splitSentences(value) {
  const text = normalizeText(value);
  if (!text) return [];
  const masked = maskProtected(text);
  const source = masked.text;
  const closing = new Set(['"', "'", '\u201d', '\u2019', '\u00bb', ')', ']', '}', '\uff09']);
  const terminators = new Set(['\u061f', '?', '!', '\u06d4', '\u2026']);
  const out = [];
  let current = '';
  let i = 0;
  const push = (raw) => {
    const sentence = masked.restore(raw).trim();
    // Keep a fragment only when it carries a letter or digit: stray quote or
    // punctuation runs are not sentences.
    if (sentence && /[\p{L}\p{N}]/u.test(sentence)) out.push(sentence);
  };
  while (i < source.length) {
    const ch = source[i];
    let end = i;
    let term = false;
    if (terminators.has(ch)) {
      end = i + 1;
      term = true;
    } else if (ch === '.') {
      end = i;
      while (end < source.length && source[end] === '.') end += 1;
      const next = end < source.length ? source[end] : '';
      term = next === '' || /\s/.test(next) || closing.has(next);
    }
    if (!term) {
      current += ch;
      i += 1;
      continue;
    }
    // Absorb the terminator run and any closing quote/bracket that belongs to it.
    let stop = end;
    while (stop < source.length) {
      const c = source[stop];
      if (c === '.' || terminators.has(c) || closing.has(c)) {
        if (c === '.' && source[stop + 1] && !/[\s"'”’»)\]}]/.test(source[stop + 1]) && source[stop - 1] === '.') break;
        stop += 1;
      } else break;
    }
    current += source.slice(i, stop);
    push(current);
    current = '';
    i = stop;
    while (i < source.length && /\s/.test(source[i])) i += 1;
  }
  if (current.trim()) push(current);
  return out;
}

/* ------------------------------------------------------------------ exact tokens */

const HARAKAT = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;

const MONTHS_EN = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Sep|Sept|Oct|Nov|Dec';
const MONTHS_AR = 'يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|كانون الثاني|كانون الأول|شباط|آذار|أذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|محرم|صفر|ربيع الأول|ربيع الآخر|ربيع الثاني|جمادى الأولى|جمادى الآخرة|جمادى الثانية|رجب|شعبان|رمضان|شوال|ذو القعدة|ذو الحجة';
const MONTH = '(?:' + MONTHS_EN + '|' + MONTHS_AR + ')';

const STANDARD_RE = /\b(?:ISA|ISQM|ISAE|IFRS|IAS|IFRIC|SIC|IPSAS|SOCPA|AAOIFI|ISSAI|INTOSAI)\s+(?:S\s*\d{1,2}|\d{1,4}(?:\.\d{1,2})?)(?:\s*\(\s*Revised(?:\s+\d{4})?\s*\))?/gi;
const DATE_RES = [
  new RegExp(D + '{1,2}\\s+' + MONTH + '\\s*,?\\s*' + D + '{2,4}', 'g'),
  new RegExp(MONTH + '\\s+' + D + '{1,2}\\s*,?\\s*' + D + '{2,4}', 'g'),
  new RegExp(D + '{4}-' + D + '{2}-' + D + '{2}', 'g'),
  new RegExp(D + '{1,2}[\\/.-]' + D + '{1,2}[\\/.-]' + D + '{2,4}', 'g')
];
const DIACRITIC_WORD_RE = /[\p{L}\u064B-\u065F\u0670\u06D6-\u06ED]+/gu;
const PUNCT_RE = /[\u060c\u061b\u061f\u06d4\u066a\u00ab\u00bb\u201c\u201d\u201e\u2026]+|[!?;:]+|\.{3,}/g;
const NUMBER_RE = new RegExp('[+\\-\\u2212]?' + D + '+(?:[.,\\u066B\\u066C]' + D + '+)*(?:\\s?(?:%|\\u066A|percent|بالمئة|في المئة))?', 'gi');

const PRIORITY = { standard: 1, date: 2, diacritic: 3, punct: 4, number: 5 };

function extractTokens(value) {
  const text = normalizeText(value);
  const spans = [];
  const add = (regex, type) => {
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(text))) {
      if (!match[0]) { regex.lastIndex += 1; continue; }
      if (type === 'diacritic' && !HARAKAT.test(match[0])) continue;
      spans.push({
        type,
        value: normalizeText(match[0]),
        index: match.index,
        end: match.index + match[0].length,
        priority: PRIORITY[type]
      });
    }
  };
  add(STANDARD_RE, 'standard');
  for (const re of DATE_RES) add(re, 'date');
  add(DIACRITIC_WORD_RE, 'diacritic');
  add(PUNCT_RE, 'punct');
  add(NUMBER_RE, 'number');
  spans.sort((a, b) => a.index - b.index || a.priority - b.priority || (b.end - b.index) - (a.end - a.index));
  const chosen = [];
  let lastEnd = -1;
  for (const span of spans) {
    if (span.index < lastEnd) continue;
    chosen.push({ type: span.type, value: span.value });
    lastEnd = span.end;
  }
  return chosen;
}

function tokenKey(token) {
  return token.type + ':' + token.value;
}

function tokenDrift(baselineSentence, liveSentence) {
  const baseline = extractTokens(baselineSentence);
  const live = extractTokens(liveSentence);
  const count = list => {
    const map = new Map();
    for (const token of list) {
      const key = tokenKey(token);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  };
  const left = count(baseline);
  const right = count(live);
  const baselineOnly = [];
  const liveOnly = [];
  for (const [key, n] of left) {
    const surplus = n - (right.get(key) || 0);
    for (let i = 0; i < surplus; i += 1) baselineOnly.push(key);
  }
  for (const [key, n] of right) {
    const surplus = n - (left.get(key) || 0);
    for (let i = 0; i < surplus; i += 1) liveOnly.push(key);
  }
  return { baselineOnly, liveOnly };
}

/* ------------------------------------------------------------------ sentence diff */

function wordsOf(sentence) {
  return normalizeText(sentence)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function similarity(left, right) {
  const a = wordsOf(left);
  const b = wordsOf(right);
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;
  const counts = new Map();
  for (const word of a) counts.set(word, (counts.get(word) || 0) + 1);
  let shared = 0;
  for (const word of b) {
    const n = counts.get(word) || 0;
    if (n > 0) {
      shared += 1;
      counts.set(word, n - 1);
    }
  }
  return (2 * shared) / (a.length + b.length);
}

function diffSentences(baseline, live) {
  const base = (baseline || []).map(normalizeText).filter(Boolean);
  const liveList = (live || []).map(normalizeText).filter(Boolean);
  const liveCounts = new Map();
  for (const sentence of liveList) liveCounts.set(sentence, (liveCounts.get(sentence) || 0) + 1);

  const matched = [];
  const onlyBaseline = [];
  for (const sentence of base) {
    const n = liveCounts.get(sentence) || 0;
    if (n > 0) {
      liveCounts.set(sentence, n - 1);
      matched.push(sentence);
    } else onlyBaseline.push(sentence);
  }
  const remainingLive = new Map();
  for (const sentence of liveList) remainingLive.set(sentence, (remainingLive.get(sentence) || 0) + 1);
  for (const sentence of base) {
    const n = remainingLive.get(sentence) || 0;
    if (n > 0) remainingLive.set(sentence, n - 1);
  }
  const onlyLive = [];
  for (const sentence of liveList) {
    const n = remainingLive.get(sentence) || 0;
    if (n > 0) {
      remainingLive.set(sentence, n - 1);
      onlyLive.push(sentence);
    }
  }

  const candidates = [];
  for (let i = 0; i < onlyBaseline.length; i += 1) {
    for (let j = 0; j < onlyLive.length; j += 1) {
      const score = similarity(onlyBaseline[i], onlyLive[j]);
      if (score >= SIMILARITY_THRESHOLD) candidates.push({ i, j, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const usedBaseline = new Set();
  const usedLive = new Set();
  const changed = [];
  for (const candidate of candidates) {
    if (usedBaseline.has(candidate.i) || usedLive.has(candidate.j)) continue;
    usedBaseline.add(candidate.i);
    usedLive.add(candidate.j);
    const baseSentence = onlyBaseline[candidate.i];
    const liveSentence = onlyLive[candidate.j];
    const drift = tokenDrift(baseSentence, liveSentence);
    changed.push({
      baseline: baseSentence,
      live: liveSentence,
      similarity: Number(candidate.score.toFixed(4)),
      tokenDrift: drift
    });
  }
  const missing = onlyBaseline.filter((_, i) => !usedBaseline.has(i));
  const extra = onlyLive.filter((_, j) => !usedLive.has(j));
  return { baselineCount: base.length, liveCount: liveList.length, matched, missing, extra, changed };
}

/* ------------------------------------------------------------------ baseline format */

function normRoute(route) {
  let value = String(route == null ? '' : route).trim();
  if (!value) return '/';
  if (!value.startsWith('/')) value = '/' + value;
  if (value === '/') return value;
  const lastSegment = value.split('/').pop();
  if (!/\.[a-z0-9]+$/i.test(lastSegment) && !value.endsWith('/')) value += '/';
  return value;
}

function formatBaseline(byRoute, meta) {
  const lines = ['# reextract-baseline v' + VERSION];
  if (meta) {
    lines.push('# generated ' + (meta.generated || new Date().toISOString()));
    if (meta.base) lines.push('# base ' + meta.base);
  }
  for (const route of Object.keys(byRoute).sort()) {
    lines.push('');
    lines.push('@@ ' + route);
    for (const sentence of byRoute[route]) lines.push(normalizeText(sentence));
  }
  return lines.join('\n') + '\n';
}

function parseBaseline(text) {
  const routes = {};
  const errors = [];
  let current = null;
  const lines = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
  for (let n = 0; n < lines.length; n += 1) {
    const raw = lines[n];
    const line = normalizeText(raw);
    if (!line) continue;
    if (line.startsWith('#')) continue;
    if (line.startsWith('@@')) {
      const route = normRoute(line.slice(2));
      if (!routes[route]) routes[route] = [];
      current = route;
      continue;
    }
    if (!current) {
      errors.push('line ' + (n + 1) + ': sentence before any "@@ /route" header');
      continue;
    }
    routes[current].push(line);
  }
  return { routes, errors };
}

/* ------------------------------------------------------------------ report */

function buildReport(baselineByRoute, liveByRoute, opts) {
  const options = opts || {};
  const strictExtra = Boolean(options.strictExtra);
  const routes = [];
  const seen = new Set();
  for (const route of Object.keys(baselineByRoute || {})) {
    const key = normRoute(route);
    if (!seen.has(key)) { seen.add(key); routes.push(key); }
  }
  for (const route of Object.keys(liveByRoute || {})) {
    const key = normRoute(route);
    if (!seen.has(key)) { seen.add(key); routes.push(key); }
  }
  routes.sort();

  const findings = [];
  let totalMissing = 0;
  let totalExtra = 0;
  let totalChanged = 0;
  let totalMatched = 0;
  let totalBaseline = 0;
  let totalLive = 0;
  const perRoute = [];

  for (const route of routes) {
    const baseList = (baselineByRoute && (baselineByRoute[route] || baselineByRoute[route.replace(/\/$/, '')] || baselineByRoute[route + '/'])) || [];
    const liveRaw = (liveByRoute && (liveByRoute[route] || liveByRoute[route.replace(/\/$/, '')] || liveByRoute[route + '/'])) || [];
    const diff = diffSentences(baseList, liveRaw);
    totalBaseline += diff.baselineCount;
    totalLive += diff.liveCount;
    totalMatched += diff.matched.length;
    totalMissing += diff.missing.length;
    totalExtra += diff.extra.length;
    totalChanged += diff.changed.length;

    for (const sentence of diff.missing) {
      findings.push({
        severity: 'error',
        kind: 'missing',
        route,
        baseline: sentence,
        evidence: 'baseline sentence not found in the rendered live page'
      });
    }
    for (const item of diff.changed) {
      findings.push({
        severity: 'error',
        kind: 'changed',
        route,
        baseline: item.baseline,
        live: item.live,
        similarity: item.similarity,
        tokenDrift: item.tokenDrift,
        evidence: item.tokenDrift.baselineOnly.length || item.tokenDrift.liveOnly.length
          ? 'exact tokens differ: baseline-only [' + item.tokenDrift.baselineOnly.join(', ') + '], live-only [' + item.tokenDrift.liveOnly.join(', ') + ']'
          : 'sentence text differs (no exact-token class drift)'
      });
    }
    for (const sentence of diff.extra) {
      findings.push({
        severity: strictExtra ? 'error' : 'info',
        kind: 'extra',
        route,
        live: sentence,
        evidence: 'live sentence not present in the baseline'
      });
    }
    perRoute.push({
      route,
      baseline: diff.baselineCount,
      live: diff.liveCount,
      matched: diff.matched.length,
      missing: diff.missing.length,
      extra: diff.extra.length,
      changed: diff.changed.length
    });
  }

  const errorCount = findings.filter(f => f.severity === 'error').length;
  return {
    tool: 'reextract',
    version: VERSION,
    generated: new Date().toISOString(),
    base: options.base || '',
    baseline: options.baselinePath || '',
    strictExtra,
    status: errorCount === 0 ? 'pass' : 'fail',
    routes: perRoute,
    totals: {
      routes: routes.length,
      baselineSentences: totalBaseline,
      liveSentences: totalLive,
      matched: totalMatched,
      missing: totalMissing,
      extra: totalExtra,
      changed: totalChanged,
      errors: errorCount,
      infos: findings.length - errorCount
    },
    findings
  };
}

function renderText(report) {
  const t = report.totals;
  const lines = [
    'reextract: ' + report.status.toUpperCase() + ' — ' + t.routes + ' route(s), ' + t.baselineSentences + ' baseline / ' + t.liveSentences + ' live sentence(s)',
    '  matched ' + t.matched + ', missing ' + t.missing + ', changed ' + t.changed + ', extra ' + t.extra + ', errors ' + t.errors
  ];
  for (const route of report.routes) {
    lines.push('  ' + route + ': baseline ' + route.baseline + ' / live ' + route.live + ' — matched ' + route.matched +
      ', missing ' + route.missing + ', changed ' + route.changed + ', extra ' + route.extra);
  }
  for (const finding of report.findings) {
    if (finding.kind === 'missing') lines.push('  [' + finding.severity + '] ' + finding.route + ' missing: ' + finding.baseline);
    else if (finding.kind === 'changed') lines.push('  [' + finding.severity + '] ' + finding.route + ' changed: "' + finding.baseline + '" -> "' + finding.live + '"; ' + finding.evidence);
    else lines.push('  [' + finding.severity + '] ' + finding.route + ' extra: ' + finding.live);
  }
  return lines.join('\n');
}

function renderMarkdown(report) {
  const t = report.totals;
  const lines = [
    '# Re-extraction completeness report',
    '',
    '- Status: **' + report.status + '**',
    '- Base: ' + (report.base || 'n/a'),
    '- Baseline: ' + (report.baseline || 'n/a'),
    '- Generated: ' + report.generated,
    '- Totals: ' + t.routes + ' routes, ' + t.baselineSentences + ' baseline sentences, ' + t.liveSentences + ' live sentences, ' +
      t.matched + ' matched, ' + t.missing + ' missing, ' + t.changed + ' changed, ' + t.extra + ' extra',
    '',
    '| Route | Baseline | Live | Matched | Missing | Changed | Extra |',
    '|---|---:|---:|---:|---:|---:|---:|'
  ];
  for (const route of report.routes) {
    lines.push('| `' + route.route + '` | ' + route.baseline + ' | ' + route.live + ' | ' + route.matched + ' | ' +
      route.missing + ' | ' + route.changed + ' | ' + route.extra + ' |');
  }
  lines.push('', '## Findings', '');
  if (!report.findings.length) lines.push('No differences: the live pages reproduce every baseline sentence exactly.');
  const cell = value => String(value || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  for (const finding of report.findings) {
    if (finding.kind === 'missing') {
      lines.push('- **' + finding.severity + ' / missing** `' + finding.route + '` — ' + cell(finding.baseline));
    } else if (finding.kind === 'changed') {
      lines.push('- **' + finding.severity + ' / changed** `' + finding.route + '` — baseline: ' + cell(finding.baseline) +
        ' → live: ' + cell(finding.live) + ' (' + cell(finding.evidence) + ')');
    } else {
      lines.push('- **' + finding.severity + ' / extra** `' + finding.route + '` — ' + cell(finding.live));
    }
  }
  return lines.join('\n') + '\n';
}

/* ------------------------------------------------------------------ rendered capture */

async function chromium() {
  const executablePath = CHROME_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!executablePath) throw new Error('Chromium not found for the re-extraction checker');
  return require(PLAYWRIGHT).chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

/* Runs inside the page. Returns visible block texts from the visible route
   container plus any same-origin visible iframe it embeds. Hidden subtrees
   (hidden attribute, aria-hidden, display:none, visibility:hidden) and
   script/style/noscript are excluded. Leaf blocks are collected; a wrapper
   with nested blocks contributes only its own direct text nodes. */
const EXTRACT_IN_PAGE = () => {
  const BLOCK = 'h1,h2,h3,h4,h5,h6,p,li,dt,dd,td,th,blockquote,figcaption,summary,button,label,legend,caption,div,section,article,aside,header,footer,figure';
  const visible = el => {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest('[hidden],[aria-hidden="true"]')) return false;
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: false })) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
    if (el.getClientRects().length === 0) return false;
    return true;
  };
  const collect = doc => {
    const out = [];
    let root = null;
    const mains = [...doc.querySelectorAll('main')].filter(visible);
    if (mains.length === 1) root = mains[0];
    if (!root) {
      const views = [...doc.querySelectorAll('[id^="view-"]')].filter(visible);
      if (views.length === 1) root = views[0];
    }
    if (!root) root = doc.body;
    if (!root || !visible(root)) return out;
    for (const el of root.querySelectorAll(BLOCK)) {
      if (!visible(el)) continue;
      if (el.querySelector(BLOCK)) {
        const direct = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
        if (direct) out.push(direct);
        continue;
      }
      const text = (el.innerText || el.textContent || '').trim();
      if (text) out.push(text);
    }
    return out;
  };
  const walk = doc => {
    const out = collect(doc);
    for (const frame of doc.querySelectorAll('iframe')) {
      if (!visible(frame)) continue;
      try {
        const child = frame.contentDocument;
        if (child && child.body) out.push(...walk(child));
      } catch (error) { /* cross-origin frame: not ours to read */ }
    }
    return out;
  };
  return walk(document);
};

async function collectRoute(page, base, route, opts) {
  const options = opts || {};
  const target = new URL(route, base).href;
  await page.goto(target, { waitUntil: 'load', timeout: options.timeout || 45000 });
  await page.waitForLoadState('networkidle', { timeout: Math.min(options.timeout || 45000, 15000) }).catch(() => {});
  const settleMs = options.settleMs == null ? 8000 : options.settleMs;
  const deadline = Date.now() + settleMs;
  let blocks = [];
  let previous = '';
  let stable = 0;
  while (Date.now() < deadline) {
    const got = await page.evaluate(EXTRACT_IN_PAGE);
    const key = JSON.stringify(got);
    blocks = got;
    if (key === previous) {
      stable += 1;
      if (stable >= 2) break;
    } else {
      stable = 0;
      previous = key;
    }
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  const sentences = [];
  for (const block of blocks) sentences.push(...splitSentences(block));
  return { blocks, sentences };
}

async function captureRoutes(opts) {
  const options = opts || {};
  if (!options.base) throw new Error('captureRoutes requires base');
  const routes = (options.routes || ['/']).map(normRoute);
  const browser = await chromium();
  const out = {};
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    for (const route of routes) {
      const captured = await collectRoute(page, options.base, route, options);
      out[route] = captured.sentences;
    }
    await page.close();
  } finally {
    await browser.close();
  }
  return out;
}

/* ------------------------------------------------------------------ CLI */

async function routesFromSitemap(base, sitemapUrl) {
  const target = new URL(sitemapUrl, base).href;
  const response = await fetch(target, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('sitemap HTTP ' + response.status);
  const xml = await response.text();
  const origin = new URL(base).origin;
  const routes = [];
  const re = /<loc>\s*([^<]+?)\s*<\/loc>/gi;
  let match;
  while ((match = re.exec(xml))) {
    try {
      const url = new URL(match[1].replace(/&amp;/g, '&'));
      if (url.origin !== origin) continue;
      const path = normRoute(url.pathname);
      if (!routes.includes(path)) routes.push(path);
    } catch (error) { /* malformed loc: skipped */ }
  }
  return routes;
}

function parseArgs(argv) {
  const args = argv.slice();
  const command = args[0] && !args[0].startsWith('--') ? args.shift() : 'diff';
  if (!['capture', 'diff', 'help'].includes(command)) {
    throw new Error('unknown command "' + command + '"\n' + USAGE);
  }
  const opts = {
    command, base: '', routes: null, sitemap: '', out: '', baseline: '',
    json: '', md: '', strictExtra: false, quiet: false, timeout: 45000, settleMs: 8000
  };
  const value = flag => {
    if (!args.length) throw new Error('missing value for ' + flag);
    return args.shift();
  };
  while (args.length) {
    const flag = args.shift();
    if (flag === '--base') opts.base = value(flag);
    else if (flag === '--routes') opts.routes = value(flag).split(',').map(s => s.trim()).filter(Boolean);
    else if (flag === '--sitemap') opts.sitemap = value(flag);
    else if (flag === '--out') opts.out = value(flag);
    else if (flag === '--baseline') opts.baseline = value(flag);
    else if (flag === '--json') opts.json = value(flag);
    else if (flag === '--md') opts.md = value(flag);
    else if (flag === '--timeout') opts.timeout = Number(value(flag)) || 45000;
    else if (flag === '--settle') opts.settleMs = Number(value(flag)) || 8000;
    else if (flag === '--strict-extra') opts.strictExtra = true;
    else if (flag === '--quiet' || flag === '-q') opts.quiet = true;
    else if (flag === '--help' || flag === '-h') opts.command = 'help';
    else throw new Error('unknown option ' + flag + '\n' + USAGE);
  }
  return opts;
}

async function main(argv) {
  const opts = parseArgs(argv || process.argv.slice(2));
  if (opts.command === 'help') {
    console.log(USAGE);
    return 0;
  }
  if (!opts.base) throw new Error('--base is required\n' + USAGE);
  let routes = opts.routes;
  if (!routes && opts.sitemap) routes = await routesFromSitemap(opts.base, opts.sitemap);

  if (opts.command === 'capture') {
    if (!opts.out) throw new Error('--out is required for capture');
    if (!routes) routes = ['/'];
    const live = await captureRoutes({ base: opts.base, routes, timeout: opts.timeout, settleMs: opts.settleMs });
    const text = formatBaseline(live, { base: opts.base, generated: new Date().toISOString() });
    fs.writeFileSync(opts.out, text);
    const sentences = Object.values(live).reduce((sum, list) => sum + list.length, 0);
    if (!opts.quiet) console.log('captured ' + Object.keys(live).length + ' route(s), ' + sentences + ' sentence(s) -> ' + opts.out);
    return 0;
  }

  if (!opts.baseline) throw new Error('--baseline is required for diff');
  const parsed = parseBaseline(fs.readFileSync(opts.baseline, 'utf8'));
  if (parsed.errors.length) throw new Error('baseline is malformed: ' + parsed.errors.slice(0, 3).join('; '));
  if (!routes) routes = Object.keys(parsed.routes);
  const live = await captureRoutes({ base: opts.base, routes, timeout: opts.timeout, settleMs: opts.settleMs });
  const report = buildReport(parsed.routes, live, {
    base: opts.base,
    baselinePath: opts.baseline,
    strictExtra: opts.strictExtra
  });
  if (opts.json) fs.writeFileSync(opts.json, JSON.stringify(report, null, 2) + '\n');
  if (opts.md) fs.writeFileSync(opts.md, renderMarkdown(report));
  if (!opts.quiet) console.log(renderText(report));
  return report.status === 'pass' ? 0 : 1;
}

module.exports = {
  VERSION,
  UA,
  normalizeText,
  splitSentences,
  extractTokens,
  tokenDrift,
  similarity,
  diffSentences,
  normRoute,
  formatBaseline,
  parseBaseline,
  buildReport,
  renderText,
  renderMarkdown,
  routesFromSitemap,
  parseArgs,
  captureRoutes,
  collectRoute,
  EXTRACT_IN_PAGE,
  main
};

if (require.main === module) {
  main().then(code => process.exit(code)).catch(error => {
    console.error('reextract: ' + (error && error.message ? error.message : error));
    process.exit(2);
  });
}
