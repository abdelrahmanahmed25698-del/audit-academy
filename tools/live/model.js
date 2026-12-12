'use strict';
/*
 * Shared vocabulary for the consolidated live audit.
 *
 * Every checker — the DOM checks that run inside tools/audit-live.js and the
 * adapters that wrap the older single-purpose tools — emits the same finding
 * shape, so one ranked report can be assembled from all of them:
 *
 *   { area, id, severity, title, evidence, where, impact, fix }
 *
 *   area      one of AREAS (the eleven gates the user asked to consolidate)
 *   id        stable slug, "<area>/<kind>", so a finding can be tracked over time
 *   severity  critical | major | minor | info
 *   title     one line, what is wrong
 *   evidence  the measurement that proves it (a number, a URL, a snippet)
 *   where     live URL or live asset the evidence came from
 *   impact    what it costs a learner
 *   fix       the smallest change that removes it
 *
 * Nothing in this file touches the network or the file system: it is pure so
 * tests/suite-live-audit.js can pin ranking and rendering without a browser.
 */

const SEVERITY_ORDER = ['critical', 'major', 'minor', 'info'];
const SEVERITY_RANK = { critical: 4, major: 3, minor: 2, info: 1 };

/* Ranking tie-break: a broken link costs a learner a dead end, an unlabelled
 * control costs a screen-reader user the ability to use the page at all, so
 * accessibility outranks cosmetics inside the same severity band. */
const AREAS = [
  'links',
  'controls',
  'counts',
  'contrast',
  'perf',
  'l10n',
  'parity',
  'questions',
  'videos',
  'standards',
  'glossary'
];
const AREA_RANK = AREAS.reduce((acc, a, i) => ((acc[a] = i), acc), {});

const AREA_LABEL = {
  links: 'Link integrity',
  controls: 'Unlabelled controls',
  counts: 'Counts truthfulness',
  contrast: 'Colour contrast',
  perf: 'Performance budgets',
  l10n: 'Localisation',
  parity: 'Arabic/English parity',
  questions: 'Question bank',
  videos: 'Video library',
  standards: 'Standards library',
  glossary: 'Glossary'
};

function isSeverity(value) {
  return Object.prototype.hasOwnProperty.call(SEVERITY_RANK, value);
}

/* Build one canonical finding. Unknown severities degrade to `minor` rather
 * than being dropped: silently losing a finding is the failure mode this whole
 * exercise exists to avoid. */
function finding(spec) {
  if (!spec || typeof spec !== 'object') throw new Error('finding() needs an object');
  const area = AREAS.includes(spec.area) ? spec.area : null;
  if (!area) throw new Error('finding() needs a known area, got ' + JSON.stringify(spec.area));
  const severity = isSeverity(spec.severity) ? spec.severity : 'minor';
  const id = spec.id || area + '/unspecified';
  return {
    area,
    id,
    severity,
    title: String(spec.title || id),
    evidence: String(spec.evidence == null ? '' : spec.evidence),
    where: String(spec.where || ''),
    impact: String(spec.impact || ''),
    fix: String(spec.fix || '')
  };
}

/* Map a tool's own severity vocabulary onto ours. */
function mapSeverity(value, fallback) {
  const v = String(value == null ? '' : value).toUpperCase();
  if (v === 'CRITICAL' || v === 'ERROR' || v === 'FAIL' || v === 'FAILURE') return 'critical';
  if (v === 'MAJOR' || v === 'HIGH' || v === 'SEVERE') return 'major';
  if (v === 'WARN' || v === 'WARNING' || v === 'MEDIUM' || v === 'MINOR') return 'minor';
  if (v === 'INFO' || v === 'NOTE' || v === 'LOW') return 'info';
  return fallback || 'minor';
}

function compare(a, b) {
  const s = (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
  if (s !== 0) return s;
  const ar = (AREA_RANK[a.area] == null ? 99 : AREA_RANK[a.area]) -
    (AREA_RANK[b.area] == null ? 99 : AREA_RANK[b.area]);
  if (ar !== 0) return ar;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/* One finding per (area, id, where): several pages tripping the same rule is
 * one problem with several places, not several problems. */
function dedupe(findings) {
  const seen = new Map();
  for (const f of findings) {
    const key = f.area + '|' + f.id + '|' + f.where;
    const prior = seen.get(key);
    if (!prior) { seen.set(key, f); continue; }
    if ((SEVERITY_RANK[f.severity] || 0) > (SEVERITY_RANK[prior.severity] || 0)) seen.set(key, f);
  }
  return [...seen.values()];
}

function rank(findings) {
  return dedupe(findings).sort(compare);
}

function tally(findings) {
  const out = { critical: 0, major: 0, minor: 0, info: 0, total: findings.length };
  for (const f of findings) out[f.severity] = (out[f.severity] || 0) + 1;
  return out;
}

function byArea(findings) {
  const out = {};
  for (const area of AREAS) out[area] = [];
  for (const f of findings) (out[f.area] = out[f.area] || []).push(f);
  return out;
}

/* --gate fails the command on anything a learner would notice: critical and
 * major. Minor and info stay visible in the report but do not block. */
function gateFailures(findings) {
  return findings.filter(f => f.severity === 'critical' || f.severity === 'major');
}

function truncate(text, max) {
  const s = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : s.slice(0, max - 1) + '…';
}

function renderText(report) {
  const lines = [];
  const t = report.tally;
  lines.push('');
  lines.push('LIVE AUDIT — ' + report.origins.ar + '  |  ' + report.origins.en);
  lines.push('generated ' + report.generated + '   checks: ' + report.checksRun.join(', '));
  lines.push('critical ' + t.critical + '   major ' + t.major + '   minor ' + t.minor + '   info ' + t.info +
    '   (total ' + t.total + ')');
  lines.push('');

  if (!report.findings.length) {
    lines.push('No findings. Every check ran and nothing failed.');
  } else {
    let n = 0;
    for (const f of report.findings) {
      n += 1;
      lines.push('[' + String(n).padStart(2, ' ') + '] ' + f.severity.toUpperCase() + '  ' + AREA_LABEL[f.area] +
        '  —  ' + f.title);
      if (f.evidence) lines.push('     evidence: ' + truncate(f.evidence, 300));
      if (f.where) lines.push('     where:    ' + truncate(f.where, 300));
      if (f.impact) lines.push('     impact:   ' + truncate(f.impact, 240));
      if (f.fix) lines.push('     fix:      ' + truncate(f.fix, 240));
      lines.push('');
    }
  }

  lines.push('per-area outcome');
  for (const area of AREAS) {
    const list = report.areas[area] || [];
    const worst = list.length ? rank(list)[0].severity : 'clean';
    lines.push('  ' + (AREA_LABEL[area] + ' ').padEnd(24, '.') + ' ' +
      (list.length ? list.length + ' finding(s), worst ' + worst : 'clean') +
      (report.areasSkipped.includes(area) ? '  (skipped)' : ''));
  }
  lines.push('');
  return lines.join('\n');
}

function renderMarkdown(report) {
  const t = report.tally;
  const lines = [];
  lines.push('# Live audit report');
  lines.push('');
  lines.push('- Arabic origin: ' + report.origins.ar);
  lines.push('- English origin: ' + report.origins.en);
  lines.push('- Generated: ' + report.generated);
  lines.push('- Checks run: ' + report.checksRun.join(', '));
  lines.push('- Totals: **' + t.critical + ' critical**, **' + t.major + ' major**, ' +
    t.minor + ' minor, ' + t.info + ' info (' + t.total + ' total)');
  lines.push('');
  lines.push('| # | Severity | Area | Finding | Evidence | Where | Fix |');
  lines.push('|---|---|---|---|---|---|---|');
  report.findings.forEach((f, i) => {
    const cell = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
    lines.push('| ' + (i + 1) + ' | ' + f.severity + ' | ' + AREA_LABEL[f.area] + ' | ' + cell(f.title) +
      ' | ' + cell(truncate(f.evidence, 200)) + ' | ' + cell(truncate(f.where, 120)) + ' | ' + cell(truncate(f.fix, 160)) + ' |');
  });
  lines.push('');
  return lines.join('\n');
}

module.exports = {
  AREAS,
  AREA_LABEL,
  AREA_RANK,
  SEVERITY_ORDER,
  SEVERITY_RANK,
  finding,
  mapSeverity,
  isSeverity,
  compare,
  dedupe,
  rank,
  tally,
  byArea,
  gateFailures,
  truncate,
  renderText,
  renderMarkdown
};
