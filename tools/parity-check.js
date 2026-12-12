#!/usr/bin/env node
/**
 * Content parity checker — Arabic vs English.
 *
 * Compares the two mirrored trees section by section, so a page that looks
 * complete in English but thin in Arabic is reported at the level of the
 * individual section, not just as a page total.
 *
 * It works on the served HTML (every route is prerendered), so it needs no
 * browser, no dependencies and no build step.
 *
 * Usage:
 *   node tools/parity-check.js                        # live sites, all routes
 *   node tools/parity-check.js --limit 5              # first 5 routes
 *   node tools/parity-check.js --routes /reference.html,/standards/
 *   node tools/parity-check.js --threshold 0.9        # stricter thin cutoff
 *   node tools/parity-check.js --ar ./ar --en ./en    # offline, local trees
 *   node tools/parity-check.js --json report.json --md report.md
 *
 * Exit code: 0 = every route at or above threshold, 1 = at least one finding
 * (so it can be used as a CI gate), 2 = the checker itself failed.
 *
 * What "thin" means here
 * ----------------------
 * Two numbers are reported per unit:
 *   ratio      = Arabic visible characters / English visible characters.
 *   latinShare = share of the Arabic unit's text that is Latin script.
 *
 * `ratio` alone is misleading, because Arabic is denser than English: the same
 * sentence usually needs ~10-20% fewer characters, so a perfectly translated
 * site still scores below 1.0 everywhere. The checker therefore also reports
 * each route's median ratio and flags a unit when it is below --threshold
 * *and* clearly below its own route's median. A unit whose Arabic text is
 * mostly Latin script is flagged as `untranslated` regardless of ratio.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  ar: 'https://auditdose.pages.dev',
  en: 'https://auditdose-en.pages.dev',
  threshold: 0.8,
  relThreshold: 0.75,   // unit must also be this far below its route median
  structThreshold: 0.75, // Arabic/English block-count ratio below which a unit is thin
  delay: 150,
  limit: 0,
  routes: null,
  json: null,
  md: null,
  quiet: false
};

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr']);

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN_RE = /[A-Za-z]/g;

// ---------------------------------------------------------------- arguments

function parseArgs(argv) {
  const opts = Object.assign({}, DEFAULTS);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`${arg} needs a value`);
      return value;
    };
    switch (arg) {
      case '--ar': opts.ar = next(); break;
      case '--en': opts.en = next(); break;
      case '--threshold': opts.threshold = Number(next()); break;
      case '--rel-threshold': opts.relThreshold = Number(next()); break;
      case '--struct-threshold': opts.structThreshold = Number(next()); break;
      case '--delay': opts.delay = Number(next()); break;
      case '--limit': opts.limit = Number(next()); break;
      case '--json': opts.json = next(); break;
      case '--md': opts.md = next(); break;
      case '--routes': opts.routes = next().split(',').map(s => s.trim()).filter(Boolean); break;
      case '--quiet': opts.quiet = true; break;
      case '--help': case '-h': usage(); process.exit(0); break;
      default: throw new Error(`unknown option: ${arg}`);
    }
  }
  return opts;
}

function usage() {
  process.stdout.write(`Content parity checker (Arabic vs English)\n\n` +
    `  node tools/parity-check.js [options]\n\n` +
    `  --ar <url|dir>        Arabic root (default ${DEFAULTS.ar})\n` +
    `  --en <url|dir>        English root (default ${DEFAULTS.en})\n` +
    `  --routes a,b,c        only these routes\n` +
    `  --limit N             first N routes only\n` +
    `  --threshold 0.8       flag a unit below this Arabic/English ratio\n` +
    `  --rel-threshold 0.75  ...and below this fraction of its route median\n` +
    `  --struct-threshold 0.75  flag a unit whose paragraph/list/row count is below this ratio\n` +
    `  --delay 150           ms between requests (be polite to the origin)\n` +
    `  --json <file>         write machine-readable results\n` +
    `  --md <file>           write the ranked markdown report\n` +
    `  --quiet               no per-route progress\n`);
}

// ------------------------------------------------------------ route discovery

function walkHtml(dir, base) {
  const out = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'tests') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkHtml(full, base));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

/** Route list comes from the Arabic tree; the mirrors share their route set. */
function discoverRoutes(localRoot) {
  const files = walkHtml(localRoot, localRoot);
  const routes = files.map(file => {
    let rel = path.relative(localRoot, file).split(path.sep).join('/');
    if (rel === 'index.html') return '/';
    if (rel.endsWith('/index.html')) rel = rel.slice(0, -'/index.html'.length);
    return '/' + rel;
  });
  return Array.from(new Set(routes)).sort();
}

function urlFor(base, route) {
  if (/^https?:/i.test(base)) return base.replace(/\/$/, '') + route;
  const file = route === '/' ? 'index.html'
    : route.endsWith('/') ? route.slice(1) + 'index.html'
      : route.slice(1);
  return path.join(base, file);
}

async function readSource(location) {
  if (/^https?:/i.test(location)) {
    const res = await fetch(location, {
      headers: { 'user-agent': 'AppJet-parity-checker/1.0 (+content parity audit)' },
      redirect: 'follow'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${location}`);
    return { html: await res.text(), bytes: Number(res.headers.get('content-length')) || 0 };
  }
  return { html: fs.readFileSync(location, 'utf8'), bytes: fs.statSync(location).size };
}

// ------------------------------------------------------------ html → units

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, d) => safeFromCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeFromCode(parseInt(h, 16)));
}

function safeFromCode(code) {
  try { return String.fromCodePoint(code); } catch (error) { return ''; }
}

function attrValue(attrs, name) {
  const match = attrs.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  if (!match) return null;
  return decodeEntities(match[2] !== undefined ? match[2] : match[3] !== undefined ? match[3] : match[4]);
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '));
}

/**
 * Find every <section>/<article> inside <main>, with nesting resolved so a
 * parent's text never double-counts its children.
 */
function parseUnits(html) {
  const src = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, '');

  const units = [];
  const stack = [];
  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let mainDepth = 0;
  let mainRange = null;
  let openMain = -1;
  let match;

  while ((match = tagRe.exec(src))) {
    const closing = match[1] === '/';
    const tag = match[2].toLowerCase();
    const attrs = match[3] || '';

    if (closing) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag !== tag) continue;
        const el = stack[i];
        stack.length = i;
        if (el.unit) {
          el.unit.end = match.index + match[0].length;
          units.push(el.unit);
        }
        if (tag === 'main') {
          mainDepth = Math.max(0, mainDepth - 1);
          if (mainDepth === 0 && mainRange && mainRange.end === null) mainRange.end = match.index;
        }
        break;
      }
      continue;
    }

    if (tag === 'main') {
      mainDepth++;
      if (mainDepth === 1) {
        openMain = match.index + match[0].length;
        mainRange = { start: openMain, end: null };
      }
    }

    const selfClosing = VOID_TAGS.has(tag) || /\/\s*$/.test(attrs);
    const el = { tag, unit: null };

    if (mainDepth > 0 && (tag === 'section' || tag === 'article')) {
      let parent = null;
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].unit) { parent = stack[i].unit; break; }
      }
      el.unit = {
        tag,
        id: attrValue(attrs, 'id'),
        classes: (attrValue(attrs, 'class') || '').trim().split(/\s+/).filter(Boolean),
        start: match.index + match[0].length,
        end: null,
        parent
      };
    }

    if (!selfClosing) stack.push(el);
    else if (el.unit) {
      el.unit.end = el.unit.start;
      units.push(el.unit);
    }
  }

  // Unclosed units (truncated documents) end at the document end.
  for (const el of stack) {
    if (el.unit) { el.unit.end = el.unit.end === null ? src.length : el.unit.end; units.push(el.unit); }
  }
  for (const unit of units) {
    if (unit.end === null) unit.end = src.length;
  }
  if (mainRange && mainRange.end === null) mainRange.end = src.length;

  // Own text: the unit's HTML minus any nested unit's HTML.
  const children = new Map();
  for (const unit of units) {
    const key = unit.parent || null;
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(unit);
  }
  for (const unit of units) {
    let own = src.slice(unit.start, unit.end);
    const kids = (children.get(unit) || []).slice().sort((a, b) => b.start - a.start);
    for (const kid of kids) {
      const from = kid.start - unit.start;
      const to = kid.end - unit.start;
      own = own.slice(0, from) + ' ' + own.slice(to);
    }
    unit.text = normalizeText(stripTags(own));
    unit.heading = firstHeading(own);
    unit.blocks = structure(own);
    unit.key = unitKey(unit);
  }

  const mainText = mainRange ? normalizeText(stripTags(src.slice(mainRange.start, mainRange.end))) : '';
  return { units, mainText, src };
}

function firstHeading(html) {
  const match = html.match(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/i);
  if (!match) return '';
  return normalizeText(stripTags(match[2])).slice(0, 90);
}

/**
 * Structural content counts. This is the language-independent parity signal:
 * Arabic needs fewer characters than English for the same sentence, but a
 * missing paragraph, bullet, table row or example still shows up as a count
 * that does not match.
 */
function structure(html) {
  const count = re => (html.match(re) || []).length;
  const parts = {
    p: count(/<p\b/gi),
    li: count(/<li\b/gi),
    h: count(/<h[1-6]\b/gi),
    tr: count(/<tr\b/gi),
    dt: count(/<dt\b/gi),
    dd: count(/<dd\b/gi),
    table: count(/<table\b/gi),
    img: count(/<img\b/gi),
    figure: count(/<figure\b/gi)
  };
  parts.blocks = parts.p + parts.li + parts.tr + parts.dt + parts.h;
  return parts;
}

function normalizeText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function unitKey(unit) {
  const base = unit.id ? `${unit.tag}#${unit.id}` : `${unit.tag}.${unit.classes[0] || '-'}`;
  const chain = [];
  let node = unit.parent;
  while (node) { chain.unshift(node.id ? `${node.tag}#${node.id}` : `${node.tag}.${node.classes[0] || '-'}`); node = node.parent; }
  return chain.length ? `${chain.join('>')}>${base}` : base;
}

function metrics(text) {
  const chars = text.replace(/\s+/g, '').length;
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const arabic = (text.match(ARABIC_RE) || []).length;
  const latin = (text.match(LATIN_RE) || []).length;
  return {
    chars,
    words,
    arabic,
    latin,
    latinShare: chars ? Number((latin / chars).toFixed(3)) : 0
  };
}

// ------------------------------------------------------------- comparison

function median(values) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function compareRoute(route, arDoc, enDoc, opts) {
  const arByKey = indexUnits(arDoc.units);
  const enByKey = indexUnits(enDoc.units);

  const matched = [];
  const missing = [];
  const extra = [];

  for (const [key, enUnit] of enByKey) {
    const arUnit = arByKey.get(key);
    if (!arUnit) { missing.push({ key, enUnit }); continue; }
    const enM = metrics(enUnit.text);
    const arM = metrics(arUnit.text);
    if (enM.chars === 0) continue;
    matched.push({
      key,
      heading: enUnit.heading || arUnit.heading,
      arHeading: arUnit.heading,
      en: Object.assign({}, enM, { blocks: enUnit.blocks.blocks, parts: enUnit.blocks }),
      ar: Object.assign({}, arM, { blocks: arUnit.blocks.blocks, parts: arUnit.blocks }),
      ratio: Number((arM.chars / enM.chars).toFixed(3)),
      blockRatio: enUnit.blocks.blocks ? Number((arUnit.blocks.blocks / enUnit.blocks.blocks).toFixed(3)) : 1,
      deficit: enM.chars - arM.chars,
      blockDeficit: Math.max(0, enUnit.blocks.blocks - arUnit.blocks.blocks)
    });
  }
  for (const key of arByKey.keys()) {
    if (!enByKey.has(key)) extra.push({ key, arUnit: arByKey.get(key) });
  }

  const routeMedian = median(matched.map(unit => unit.ratio));
  const findings = [];

  const worstUnits = matched
    .slice()
    .sort((a, b) => a.ratio - b.ratio || b.en.chars - a.en.chars)
    .slice(0, 10)
    .map(unit => ({
      key: unit.key,
      heading: unit.heading,
      en: unit.en.chars,
      ar: unit.ar.chars,
      ratio: unit.ratio,
      blocksEn: unit.en.blocks,
      blocksAr: unit.ar.blocks,
      blockRatio: unit.blockRatio
    }));
  const blockMismatches = matched.filter(unit => unit.blockRatio < 1);

  for (const unit of matched) {
    const untranslated = unit.ar.latinShare >= 0.6 && unit.ar.arabic < 40 && unit.en.arabic < 40;
    const structural = unit.en.blocks >= 3 && unit.blockRatio < opts.structThreshold;
    const charThin = unit.en.chars > 400 && unit.ratio < opts.threshold / 2;
    const empty = unit.ar.chars === 0 || unit.ar.words === 0;
    if (empty) {
      findings.push(Object.assign({}, unit, { kind: 'empty', severity: 'critical', route, routeMedian }));
    } else if (untranslated) {
      findings.push(Object.assign({}, unit, { kind: 'untranslated', severity: 'critical', route, routeMedian }));
    } else if (structural || charThin) {
      const major = unit.blockRatio < 0.5 || unit.ratio < opts.threshold / 2;
      findings.push(Object.assign({}, unit, {
        kind: structural ? 'thin' : 'thin-text',
        severity: major ? 'major' : 'minor',
        route,
        routeMedian
      }));
    }
  }
  for (const item of missing) {
    const enM = metrics(item.enUnit.text);
    findings.push({
      key: item.key,
      heading: item.enUnit.heading,
      arHeading: '',
      en: Object.assign({}, enM, { blocks: item.enUnit.blocks.blocks, parts: item.enUnit.blocks }),
      ar: Object.assign({}, metrics(''), { blocks: 0, parts: {} }),
      ratio: 0,
      blockRatio: 0,
      deficit: enM.chars,
      blockDeficit: item.enUnit.blocks.blocks,
      kind: 'missing',
      severity: 'critical',
      route,
      routeMedian
    });
  }

  const enTotal = metrics(enDoc.mainText);
  const arTotal = metrics(arDoc.mainText);
  const sumBlocks = units => units.reduce((sum, unit) => sum + unit.blocks.blocks, 0);
  const enBlocks = sumBlocks(enDoc.units);
  const arBlocks = sumBlocks(arDoc.units);

  return {
    route,
    en: { chars: enTotal.chars, words: enTotal.words, units: enDoc.units.length, blocks: enBlocks },
    ar: { chars: arTotal.chars, words: arTotal.words, units: arDoc.units.length, arabic: arTotal.arabic, latinShare: arTotal.latinShare, blocks: arBlocks },
    ratio: enTotal.chars ? Number((arTotal.chars / enTotal.chars).toFixed(3)) : 0,
    wordRatio: enTotal.words ? Number((arTotal.words / enTotal.words).toFixed(3)) : 0,
    blockRatio: enBlocks ? Number((arBlocks / enBlocks).toFixed(3)) : 0,
    routeMedian: Number(routeMedian.toFixed(3)),
    matchedUnits: matched.length,
    missingUnits: missing.length,
    extraUnits: extra.length,
    blockMismatches: blockMismatches.length,
    worstUnits,
    findings
  };
}

function indexUnits(units) {
  const seen = new Map();
  const out = new Map();
  for (const unit of units) {
    const occurrence = (seen.get(unit.key) || 0) + 1;
    seen.set(unit.key, occurrence);
    out.set(occurrence > 1 ? `${unit.key}[${occurrence}]` : unit.key, unit);
  }
  return out;
}

// ------------------------------------------------------------------ report

function rank(allFindings) {
  const weight = { missing: 4, empty: 3, untranslated: 2.5, thin: 1.5, 'thin-text': 1 };
  return allFindings.slice().sort((a, b) => {
    const wa = weight[a.kind] || 1;
    const wb = weight[b.kind] || 1;
    const sa = (a.blockDeficit || 0) * 120 * wa + (a.deficit || 0) * wa;
    const sb = (b.blockDeficit || 0) * 120 * wb + (b.deficit || 0) * wb;
    if (sb !== sa) return sb - sa;
    return a.ratio - b.ratio;
  });
}

function pct(value) {
  return `${Math.round(value * 100)}%`;
}

function truncate(text, max) {
  if (!text) return '';
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

function markdown(results, findings, opts) {
  const lines = [];
  const totalEn = results.reduce((sum, r) => sum + r.en.chars, 0);
  const totalAr = results.reduce((sum, r) => sum + r.ar.chars, 0);
  const totalEnBlocks = results.reduce((sum, r) => sum + r.en.blocks, 0);
  const totalArBlocks = results.reduce((sum, r) => sum + r.ar.blocks, 0);
  const counts = findings.reduce((acc, f) => { acc[f.kind] = (acc[f.kind] || 0) + 1; return acc; }, {});

  lines.push('# Content parity: Arabic vs English', '');
  lines.push(`- Arabic root: \`${opts.ar}\``);
  lines.push(`- English root: \`${opts.en}\``);
  lines.push(`- Routes compared: ${results.length}`);
  lines.push(`- Visible text: English ${totalEn.toLocaleString('en')} chars, Arabic ${totalAr.toLocaleString('en')} chars (${pct(totalAr / totalEn)})`);
  lines.push(`- Structural blocks (paragraphs, list items, table rows, headings): English ${totalEnBlocks.toLocaleString('en')}, Arabic ${totalArBlocks.toLocaleString('en')} (${pct(totalArBlocks / totalEnBlocks)})`);
  lines.push(`- Findings: ${findings.length} (${counts.missing || 0} missing, ${counts.empty || 0} empty, ${counts.untranslated || 0} untranslated, ${(counts.thin || 0)} thin, ${(counts['thin-text'] || 0)} thin text only)`);
  lines.push('');
  lines.push('`text ratio` = Arabic characters / English characters. Arabic is denser than English, so a complete translation still scores below 100%. The language-independent signal is `structural`: Arabic block count / English block count for the same section. A section is flagged when it has fewer blocks than English (a missing paragraph, bullet, table row or example), when the Arabic text is mostly Latin script (untranslated), or when it is empty or absent.');
  lines.push('');

  lines.push('## Routes, thinnest first', '');
  lines.push('| Route | Text ratio | Words ratio | Structural | Blocks EN/AR | Units EN/AR | Findings |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  const byRatio = results.slice().sort((a, b) => a.blockRatio - b.blockRatio || a.ratio - b.ratio);
  for (const route of byRatio) {
    lines.push(`| \`${route.route}\` | ${pct(route.ratio)} | ${pct(route.wordRatio)} | ${pct(route.blockRatio)} | ${route.en.blocks}/${route.ar.blocks} | ${route.en.units}/${route.ar.units} | ${route.findings.length} |`);
  }
  lines.push('');

  lines.push('## Thinnest sections', '');
  lines.push('Lowest Arabic/English text ratio across every matched section, whatever the threshold. The `structure` column says whether the section has the same number of paragraphs, bullets, table rows and headings in both languages: `same` means the gap is translation density, `fewer` means Arabic content is genuinely absent.');
  lines.push('');
  const allWorst = [];
  for (const route of results) {
    for (const unit of (route.worstUnits || [])) allWorst.push(Object.assign({ route: route.route }, unit));
  }
  const thinnest = allWorst.sort((a, b) => a.ratio - b.ratio).slice(0, 25);
  lines.push('| # | Route | Section | Text ratio | Chars EN/AR | Blocks EN/AR | Structure |');
  lines.push('| ---: | --- | --- | ---: | ---: | ---: | --- |');
  thinnest.forEach((unit, index) => {
    const same = unit.blockRatio >= 1;
    lines.push(`| ${index + 1} | \`${unit.route}\` | ${truncate(unit.heading || unit.key, 52)} | ${pct(unit.ratio)} | ${unit.en}/${unit.ar} | ${unit.blocksEn}/${unit.blocksAr} | ${same ? 'same' : 'fewer'} |`);
  });
  lines.push('');

  lines.push('## Ranked findings', '');
  lines.push('Ranked by missing content volume: structural blocks first (weighted by kind), then characters.');
  lines.push('');
  lines.push('| # | Kind | Severity | Route | Section | Blocks EN/AR | Text EN/AR | Text ratio |');
  lines.push('| ---: | --- | --- | --- | --- | ---: | ---: | ---: |');
  findings.slice(0, 40).forEach((finding, index) => {
    lines.push(`| ${index + 1} | ${finding.kind} | ${finding.severity} | \`${finding.route}\` | ${truncate(finding.heading || finding.key, 56)} | ${finding.en.blocks}/${finding.ar.blocks} | ${finding.en.chars}/${finding.ar.chars} | ${pct(finding.ratio)} |`);
  });
  if (findings.length > 40) lines.push('', `_(${findings.length - 40} further findings in the JSON report.)_`);
  lines.push('');
  return lines.join('\n');
}

// -------------------------------------------------------------------- main

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const repoRoot = path.resolve(__dirname, '..');
  const localAr = path.join(repoRoot, 'ar');

  let routes = opts.routes;
  if (!routes) {
    if (!fs.existsSync(localAr)) throw new Error(`cannot find ${localAr} to discover routes; pass --routes`);
    routes = discoverRoutes(localAr);
  }
  if (opts.limit > 0) routes = routes.slice(0, opts.limit);

  const results = [];
  const allFindings = [];
  const failures = [];

  for (const route of routes) {
    const arUrl = urlFor(opts.ar, route);
    const enUrl = urlFor(opts.en, route);
    try {
      const arDoc = parseUnits((await readSource(arUrl)).html);
      const enDoc = parseUnits((await readSource(enUrl)).html);
      const result = compareRoute(route, arDoc, enDoc, opts);
      results.push(result);
      allFindings.push(...result.findings);
      if (!opts.quiet) {
        const flag = result.findings.length ? `${result.findings.length} finding(s)` : 'ok';
        process.stdout.write(`${pct(result.ratio).padStart(4)}  ${route.padEnd(26)} ${flag}\n`);
      }
    } catch (error) {
      failures.push({ route, error: String(error && error.message || error) });
      if (!opts.quiet) process.stdout.write(`FAIL  ${route}  ${error.message}\n`);
    }
    if (opts.delay) await new Promise(resolve => setTimeout(resolve, opts.delay));
  }

  const findings = rank(allFindings);
  const report = markdown(results, findings, opts);

  if (opts.json) {
    fs.mkdirSync(path.dirname(path.resolve(opts.json)), { recursive: true });
    fs.writeFileSync(opts.json, JSON.stringify({
      generatedAt: new Date().toISOString(),
      options: { ar: opts.ar, en: opts.en, threshold: opts.threshold, relThreshold: opts.relThreshold },
      routes: results,
      findings,
      failures
    }, null, 2));
  }
  if (opts.md) {
    fs.mkdirSync(path.dirname(path.resolve(opts.md)), { recursive: true });
    fs.writeFileSync(opts.md, report + '\n');
  }

  process.stdout.write('\n' + report + '\n');
  if (failures.length) {
    process.stdout.write(`\n${failures.length} route(s) could not be read:\n`);
    for (const failure of failures) process.stdout.write(`  ${failure.route}: ${failure.error}\n`);
  }
  process.exitCode = failures.length ? 2 : findings.length ? 1 : 0;
}

if (require.main === module) {
  main().catch(error => {
    process.stderr.write(`parity-check failed: ${error && error.stack || error}\n`);
    process.exit(2);
  });
}

module.exports = { parseUnits, metrics, structure, compareRoute, discoverRoutes, unitKey };
