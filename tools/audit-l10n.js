#!/usr/bin/env node
'use strict';
/*
 * Localisation completeness checker.
 *
 *   node tools/audit-l10n.js            # audit the repo trees
 *   node tools/audit-l10n.js --json     # machine-readable
 *   node tools/audit-l10n.js --strict   # WARN becomes a failure too
 *
 * The site has no runtime i18n dictionary: each locale ships its own copy of
 * every module under <locale>/assets/. That design makes two things go wrong
 * quietly, and this tool checks both.
 *
 *  1. FORMATTING. A formatter call that names a foreign locale, or that omits
 *     the numbering system / calendar, renders whatever the host machine
 *     decides. The Arabic tree is the dangerous one: bare `ar-SA` yields
 *     Arabic-Indic digits (١٢) and may select the Umm al-Qura calendar, so one
 *     page can show ١٢ beside 12 and a date in a different year.
 *
 *  2. CROSS-TREE TEXT. Arabic inside en/, or English inside ar/, that reaches
 *     the learner. The trees legitimately carry a great deal of the other
 *     language — filenames, the other half of a LANG table, bilingual search
 *     synonyms, diacritic normalisation, glossary term pairs — so a checker
 *     that simply greps for Arabic drowns in false positives and gets ignored.
 *     This tool therefore reports a cross-tree defect only for a string that
 *     actually lands on screen (a UI label, or an innerHTML/textContent sink),
 *     and only when it sits outside a comment and outside the other language's
 *     own LANG block. Everything else is counted and classified, not flagged.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TREES = ['ar', 'en'];
const ARABIC_CHAR = /[\u0600-\u06FF]/;
const LATIN_WORD = /[A-Za-z]{2,}/;

const FORMATTERS = [
  { name: 'Intl.NumberFormat', kind: 'number', re: /new\s+Intl\.NumberFormat\s*\(/g },
  { name: 'Intl.DateTimeFormat', kind: 'date', re: /new\s+Intl\.DateTimeFormat\s*\(/g },
  { name: 'toLocaleString', kind: 'number', re: /\.toLocaleString\s*\(/g },
  { name: 'toLocaleDateString', kind: 'date', re: /\.toLocaleDateString\s*\(/g },
  { name: 'toLocaleTimeString', kind: 'date', re: /\.toLocaleTimeString\s*\(/g }
];

/* String literals that are assigned to a rendered slot. */
const UI_PATTERNS = [
  /(?:label|title|text|note|message|msg|heading|placeholder|desc|description|summary|hint|error|status|caption|alt|ariaLabel|aria-label|value)\s*[:=]\s*(["'`])([\s\S]*?)\1/g,
  /(?:innerHTML|outerHTML|textContent|innerText|insertAdjacentHTML|alert|confirm|prompt)\s*(?:=|\()\s*(["'`])([\s\S]*?)\1/g
];

/* ------------------------------------------------------------ helpers */

/** Text between the call's opening paren and its matching close paren. */
function argsAt(source, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return source.slice(openIndex + 1, i);
    }
  }
  return source.slice(openIndex + 1);
}

function lineOf(source, index) {
  return source.slice(0, index).split('\n').length;
}

function firstQuoted(text) {
  const match = /^\s*(["'`])([^"'`]*)\1/.exec(text);
  return match ? match[2] : null;
}

function localeFamily(locale) {
  if (!locale) return null;
  return locale.toLowerCase().split(/[-_]/)[0];
}

/** Does this file ship a bilingual {en:..., ar:...}[LANG] table? */
function shipsBilingualTable(source) {
  return /\bar\s*:\s*\{/.test(source) && /\ben\s*:\s*\{/.test(source);
}

/**
 * Character ranges of every comment. Text inside a comment never reaches the
 * learner, so a string quoted there is documentation, not a defect.
 * `(?<!:)` keeps `https://` inside a string literal from opening a comment.
 */
function commentRanges(source) {
  const ranges = [];
  const pattern = /\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*/g;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    ranges.push([match.index, match.index + match[0].length]);
  }
  return ranges;
}

/**
 * Character ranges of every `key: { ... }` block, so strings belonging to the
 * *other* language's copy can be recognised as deliberate.
 */
function blockRanges(source, key) {
  const ranges = [];
  const re = new RegExp('\\b' + key + '\\s*:\\s*\\{', 'g');
  let match;
  while ((match = re.exec(source)) !== null) {
    const open = source.indexOf('{', match.index);
    if (open === -1) continue;
    let depth = 0;
    for (let i = open; i < source.length; i += 1) {
      if (source[i] === '{') depth += 1;
      else if (source[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          ranges.push([match.index, i]);
          break;
        }
      }
    }
  }
  return ranges;
}

function within(ranges, index) {
  return ranges.some(([start, end]) => index >= start && index <= end);
}

/**
 * What a rendered string actually says: drop HTML tags, entities and `${...}`
 * holes so markup and interpolation cannot be mistaken for English prose.
 */
function visibleText(text) {
  return text
    .replace(/\$\{[\s\S]*?\}/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------------------------- formatting analysis */

/**
 * Find locale-blind formatter calls in one source file.
 * @param {string} source
 * @param {{file: string, tree: string}} meta
 */
function scanFormatting(source, meta) {
  const findings = [];
  const arabicTree = meta.tree === 'ar';
  // Options passed by reference cannot be read statically; accept them only if
  // the file's own dateOptions declaration pins both calendar and digits.
  const dateOptionsPinned =
    /dateOptions\s*:\s*\{[^}]*calendar\s*:[^}]*numberingSystem\s*:/.test(source) ||
    /dateOptions\s*:\s*\{[^}]*numberingSystem\s*:[^}]*calendar\s*:/.test(source);

  for (const formatter of FORMATTERS) {
    formatter.re.lastIndex = 0;
    let match;
    while ((match = formatter.re.exec(source)) !== null) {
      const openIndex = match.index + match[0].length - 1;
      const args = argsAt(source, openIndex);
      const line = lineOf(source, match.index);
      const digits = /numberingSystem\s*:/.test(args);
      const calendar = /calendar\s*:/.test(args);
      const locale = firstQuoted(args);
      const family = localeFamily(locale);
      const hasSecondArg = args.includes(',');

      // Fully pinned: correct by construction.
      if (digits && (formatter.kind !== 'date' || calendar)) continue;

      if (locale && family && family !== meta.tree) {
        findings.push({
          level: 'ERROR',
          code: 'foreign-locale',
          file: meta.file,
          line,
          message: formatter.name + " pins '" + locale + "' inside the " + meta.tree + ' tree'
        });
        continue;
      }

      if (!locale && hasSecondArg && dateOptionsPinned) continue;

      // `ar` and `ar-SA` are the *right* family but default to Arabic-Indic
      // digits, so a family match is not enough: the digits must be pinned.
      const mayUseArabicDigits = arabicTree && (!locale || family === 'ar');
      if (mayUseArabicDigits && !digits) {
        findings.push({
          level: 'ERROR',
          code: 'arabic-indic-digits',
          file: meta.file,
          line,
          message: formatter.name +
            ' can render Arabic-Indic digits in the Arabic tree because the numbering system is not pinned to latn'
        });
        continue;
      }
      if (formatter.kind === 'date' && mayUseArabicDigits && !calendar) {
        findings.push({
          level: 'ERROR',
          code: 'hijri-calendar',
          file: meta.file,
          line,
          message: formatter.name +
            ' can select a non-Gregorian calendar in the Arabic tree because the calendar is not pinned'
        });
        continue;
      }
      if (formatter.kind === 'date' && !calendar) {
        findings.push({
          level: 'WARN',
          code: 'unpinned-calendar',
          file: meta.file,
          line,
          message: formatter.name + ' follows the host calendar'
        });
      }
    }
  }
  return findings;
}

/* --------------------------------------------------- cross-tree analysis */

/** Every string literal that is rendered to the learner. */
function uiStrings(source) {
  const out = [];
  for (const pattern of UI_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(source)) !== null) {
      out.push({ index: match.index, text: match[2] });
    }
  }
  return out;
}

/** Bucket one line carrying the "other" language, for the tally. */
function classifyLine(line, tree, bilingual) {
  const trimmed = line.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return 'comment';
  if (/\.(mp4|jpe?g|png|webp|svg|gif|mp3|vtt)\b/i.test(line)) return 'filename';
  if (/\(\?<=|\.replace\(|\/g,|RegExp\(|\\u06/.test(line)) return 'normalisation';

  const quoted = line.match(/"[^"]*"|'[^']*'/g) || [];
  const hasArabic = quoted.some(text => ARABIC_CHAR.test(text));
  const hasLatin = quoted.some(text => /[A-Za-z]{3,}/.test(text));
  if (quoted.length >= 2 && hasArabic && hasLatin) return 'bilingual-data';
  if (bilingual) return 'bilingual-table';

  if (tree === 'ar' && /\b(ISA|IFRS|IAS|IFRIC|SOCPA|ACCA|CMA|CIA)\b/i.test(line)) return 'standard-code';
  if (hasArabic || hasLatin) return 'term-data';
  return 'code-identifier';
}

/**
 * Cross-tree language hits in one file. Returns the tally of everything found
 * plus findings for the strings that actually reach the learner.
 */
function scanCrossTree(source, meta) {
  const bilingual = shipsBilingualTable(source);
  const tally = Object.create(null);

  source.split('\n').forEach(line => {
    const wrong = meta.tree === 'en' ? ARABIC_CHAR.test(line) : LATIN_WORD.test(line);
    if (!wrong) return;
    const kind = classifyLine(line, meta.tree, bilingual);
    tally[kind] = (tally[kind] || 0) + 1;
  });

  const otherLang = meta.tree === 'en' ? 'ar' : 'en';
  const foreignBlocks = bilingual ? blockRanges(source, otherLang) : [];
  const comments = commentRanges(source);

  const findings = [];
  for (const ui of uiStrings(source)) {
    if (within(foreignBlocks, ui.index)) continue; // the other language's own copy
    if (within(comments, ui.index)) continue;      // documentation, never rendered
    const arabic = ARABIC_CHAR.test(ui.text);

    if (meta.tree === 'en' && arabic) {
      findings.push({
        level: 'ERROR',
        code: 'cross-tree-ui',
        file: meta.file,
        line: lineOf(source, ui.index),
        message: 'Arabic text is rendered by the English tree: "' +
          visibleText(ui.text).slice(0, 60) + '"'
      });
      continue;
    }

    if (meta.tree === 'ar' && !arabic) {
      const prose = visibleText(ui.text);
      const words = (prose.match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;
      if (words >= 3) {
        findings.push({
          level: 'WARN',
          code: 'cross-tree-ui',
          file: meta.file,
          line: lineOf(source, ui.index),
          message: 'English text is rendered by the Arabic tree: "' + prose.slice(0, 60) + '"'
        });
      }
    }
  }

  return { findings, tally };
}

/* ----------------------------------------------------------------- driver */

function jsFiles(tree) {
  const dir = path.join(ROOT, tree, 'assets');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(name => name.endsWith('.js')).sort()
    .map(name => path.join(dir, name));
}

function scan() {
  const findings = [];
  const tallies = {};
  const files = [];

  for (const tree of TREES) {
    for (const file of jsFiles(tree)) {
      const relative = path.relative(ROOT, file).split(path.sep).join('/');
      const source = fs.readFileSync(file, 'utf8');
      const meta = { file: relative, tree };
      files.push(relative);
      findings.push(...scanFormatting(source, meta));
      const cross = scanCrossTree(source, meta);
      findings.push(...cross.findings);
      tallies[tree] = tallies[tree] || {};
      for (const [kind, count] of Object.entries(cross.tally)) {
        tallies[tree][kind] = (tallies[tree][kind] || 0) + count;
      }
    }
  }

  findings.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file.localeCompare(b.file)));
  return { findings, tallies, files };
}

function report(result) {
  const { findings, tallies, files } = result;
  const errors = findings.filter(f => f.level === 'ERROR');
  const warns = findings.filter(f => f.level === 'WARN');

  console.log('Localisation completeness — ' + files.length + ' JS files across ' + TREES.join(' + '));
  console.log('');
  console.log('Cross-tree text, by classification (deliberate data is not a defect):');
  for (const tree of TREES) {
    const entries = Object.entries(tallies[tree] || {}).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((sum, [, n]) => sum + n, 0);
    console.log('  ' + tree + '/  ' + total + ' line(s) carrying the other language');
    for (const [kind, count] of entries) {
      console.log('      ' + kind.padEnd(16) + String(count).padStart(4));
    }
  }

  if (!findings.length) {
    console.log('\nNo localisation defects found.');
    return 0;
  }

  console.log('\n' + errors.length + ' error(s), ' + warns.length + ' warning(s)\n');
  let currentFile = null;
  for (const finding of findings) {
    if (finding.file !== currentFile) {
      currentFile = finding.file;
      console.log(currentFile);
    }
    console.log('  ' + finding.level.padEnd(6) + String(finding.line).padStart(5) + '  ' +
      finding.code + '  ' + finding.message);
  }
  return errors.length ? 1 : 0;
}

module.exports = {
  ROOT,
  TREES,
  FORMATTERS,
  scanFormatting,
  scanCrossTree,
  classifyLine,
  shipsBilingualTable,
  blockRanges,
  commentRanges,
  visibleText,
  uiStrings,
  argsAt,
  firstQuoted,
  localeFamily,
  scan,
  report
};

if (require.main === module) {
  const argv = process.argv.slice(2);
  const result = scan();
  if (argv.includes('--json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    process.exitCode = report(result);
  }
  if (argv.includes('--strict')) {
    const warns = result.findings.filter(f => f.level === 'WARN');
    if (warns.length) process.exitCode = 1;
  }
}
