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
 *     decides. The Arabic tree is the dangerous one: bare `ar-SA` produces
 *     Arabic-Indic digits (١٢) and may select the Umm al-Qura calendar, so a
 *     single page can show ١٢ beside 12 and a date in a different year.
 *
 *  2. CROSS-TREE TEXT. Arabic inside en/, or English prose inside ar/, that is
 *     not deliberate bilingual data. The trees legitimately carry a lot of the
 *     other language (filenames, the other half of a LANG table, search
 *     synonyms, diacritic normalisation), so this tool classifies every hit and
 *     only reports the unclassified remainder as a leak. A checker that simply
 *     greps for Arabic would drown in false positives and be ignored.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TREES = ['ar', 'en'];
const ARABIC = /[\u0600-\u06FF]/;
const LATIN_WORD = /[A-Za-z]{2,}/;

const FORMATTERS = [
  { name: 'Intl.NumberFormat', kind: 'number', re: /new\s+Intl\.NumberFormat\s*\(/g },
  { name: 'Intl.DateTimeFormat', kind: 'date', re: /new\s+Intl\.DateTimeFormat\s*\(/g },
  { name: 'toLocaleString', kind: 'number', re: /\.toLocaleString\s*\(/g },
  { name: 'toLocaleDateString', kind: 'date', re: /\.toLocaleDateString\s*\(/g },
  { name: 'toLocaleTimeString', kind: 'date', re: /\.toLocaleTimeString\s*\(/g }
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

/* ------------------------------------------------- formatting analysis */

/**
 * Find locale-blind formatter calls in one source file.
 * @param {string} source
 * @param {{file: string, tree: string}} meta
 */
function scanFormatting(source, meta) {
  const findings = [];
  const bilingual = shipsBilingualTable(source);
  const declaresDateOptions = /dateOptions\s*:/.test(source);

  for (const formatter of FORMATTERS) {
    formatter.re.lastIndex = 0;
    let match;
    while ((match = formatter.re.exec(source)) !== null) {
      const openIndex = match.index + match[0].length - 1;
      const args = argsAt(source, openIndex);
      const line = lineOf(source, match.index);
      const pinned = /numberingSystem\s*:/.test(args) || /calendar\s*:/.test(args);
      const locale = firstQuoted(args);
      const hasSecondArg = args.includes(',');

      if (pinned) continue; // explicit digits + calendar: correct by construction

      if (locale) {
        const family = localeFamily(locale);
        if (family && family !== meta.tree) {
          findings.push({
            level: 'ERROR',
            code: 'foreign-locale',
            file: meta.file,
            line,
            message: formatter.name + " pins '" + locale + "' inside the " + meta.tree +
              ' tree and does not pin the numbering system or calendar'
          });
          continue;
        }
        if (formatter.kind === 'date') {
          findings.push({
            level: 'WARN',
            code: 'unpinned-calendar',
            file: meta.file,
            line,
            message: formatter.name + " names '" + locale +
              "' but no calendar/numberingSystem, so the output follows the host"
          });
        }
        continue;
      }

      // No locale literal at all.
      if (formatter.kind === 'date') {
        if (hasSecondArg && declaresDateOptions) continue; // passed via S.dateOptions
        findings.push({
          level: 'ERROR',
          code: 'bare-date-format',
          file: meta.file,
          line,
          message: formatter.name + ' is called without a pinned calendar or numbering system'
        });
      } else if (!bilingual) {
        findings.push({
          level: 'WARN',
          code: 'host-number-format',
          file: meta.file,
          line,
          message: formatter.name + ' inherits its numbering system from the host machine'
        });
      }
    }
  }
  return findings;
}

/* --------------------------------------------------- cross-tree analysis */

/** Classify one line containing the "wrong" language for its tree. */
function classifyLine(line, tree, bilingual) {
  if (tree === 'en') {
    // Arabic inside the English tree.
    if (/\.(mp4|jpe?g|png|webp|svg|gif|mp3|vtt)\b/i.test(line)) return 'filename';
    if (/\\u06[0-9a-f]{2}/i.test(line)) return 'normalisation';
    if (/replace\(\s*\/\[/.test(line)) return 'normalisation';
    if (/["'][^"']*[\u0600-\u06FF][^"']*["']\s*:/.test(line)) return 'translation-key';
    if (bilingual) return 'bilingual-table';
    return 'leak';
  }
  // Latin text inside the Arabic tree.
  if (/\.(mp4|jpe?g|png|webp|svg|gif|mp3|vtt)\b/i.test(line)) return 'filename';
  if (/\b(ISA|IFRS|IAS|IFRIC|SOCPA|ACCA|CMA|CIA)\b\s*\d*/i.test(line)) return 'standard-code';
  if (bilingual) return 'bilingual-table';
  const prose = line.replace(/https?:\/\/\S+/g, ' ').match(/[A-Za-z][A-Za-z'’-]*(?:\s+[A-Za-z][A-Za-z'’-]*){3,}/);
  if (prose) return 'english-prose';
  return 'incidental';
}

/** Cross-tree language hits in one file, split into data vs leak. */
function scanCrossTree(source, meta) {
  const bilingual = shipsBilingualTable(source);
  const findings = [];
  const tally = Object.create(null);
  const lines = source.split('\n');

  lines.forEach((line, index) => {
    const hasArabic = ARABIC.test(line);
    const needsArabic = meta.tree === 'en';
    if (needsArabic ? !hasArabic : !LATIN_WORD.test(line)) return;

    const kind = classifyLine(line, meta.tree, bilingual);
    tally[kind] = (tally[kind] || 0) + 1;

    if (kind === 'leak') {
      findings.push({
        level: 'ERROR',
        code: 'cross-tree-text',
        file: meta.file,
        line: index + 1,
        message: 'Arabic text in the English tree that is not data, a filename or a LANG table'
      });
    } else if (kind === 'english-prose') {
      findings.push({
        level: 'WARN',
        code: 'cross-tree-prose',
        file: meta.file,
        line: index + 1,
        message: 'English prose in the Arabic tree outside a LANG table'
      });
    }
  });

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
