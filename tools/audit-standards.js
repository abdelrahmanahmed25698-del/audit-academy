#!/usr/bin/env node
'use strict';
/*
 * Standards library integrity checker.
 *
 *   node tools/audit-standards.js            # offline, repository tree
 *   node tools/audit-standards.js --live     # + rendered DOM of both live origins
 *   node tools/audit-standards.js --json     # machine-readable report
 *
 * Checks, per locale:
 *   1. catalogue integrity  - duplicate codes, missing fields, AR/EN code parity
 *   2. counts               - total / per-badge / effective (current+recent) vs the
 *                             numbers the page prints (filter chips, result status)
 *   3. anchors              - the id set the renderer produces under the default
 *                             "Current & recent" filter, duplicate ids, orphan refs
 *   4. cross-references     - every #std-... target: dead, hidden by the status
 *                             filter, or pointing at the wrong family section
 *   5. live                 - rendered DOM: anchor ids, duplicates, chips, status text
 *
 * Severity: ERROR (broken or misleading), WARN (fragile), INFO (context).
 * Exit code 1 when any ERROR is reported, 0 otherwise.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LOCALES = ['en', 'ar'];
const ORIGIN = {
  en: 'https://auditdose-en.pages.dev',
  ar: 'https://auditdose.pages.dev',
};

// ---------------------------------------------------------------- source parsing

// Return the balanced [...] or {...} literal that starts at `start`.
function balancedLiteral(src, start) {
  const open = src[start];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let quote = null;
  let esc = false;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error('unbalanced literal starting at ' + start);
}

function readSource(loc) {
  return fs.readFileSync(path.join(ROOT, loc, 'assets', 'standards.js'), 'utf8');
}

function parseData(src) {
  const i = src.indexOf('const DATA=');
  if (i < 0) throw new Error('DATA catalogue not found');
  const start = src.indexOf('[', i);
  // eslint-disable-next-line no-new-func
  return new Function('return ' + balancedLiteral(src, start))();
}

function parseOverride(src) {
  const m = src.match(/const STATUS_OVERRIDE\s*=\s*(\{[\s\S]*?\})\s*;/);
  if (!m) return {};
  // eslint-disable-next-line no-new-func
  return new Function('return ' + m[1])();
}

// Mirrors badgeOf() in standards.js.
function badgeOf(d, override) {
  if (override[d.c]) return override[d.c];
  const s = d.s || '';
  if (s.includes('Withdrawn')) return 'withdrawn';
  if (s.includes('Non-binding')) return 'reference';
  if (s.includes('Revised — forthcoming') || s.includes('from 2027')) return 'future';
  return 'current';
}

// Mirrors the row id in standards.js: d.c.replace(/[^A-Za-z0-9]+/g,'-')
function slug(code) {
  return String(code).replace(/[^A-Za-z0-9]+/g, '-');
}

// ---------------------------------------------------------------- model

function badgeCounts(data) {
  const by = {};
  data.forEach(d => { by[d.b] = (by[d.b] || 0) + 1; });
  return {
    total: data.length,
    by,
    effective: (by.current || 0) + (by.recent || 0),
    future: by.future || 0,
    withdrawn: by.withdrawn || 0,
    reference: by.reference || 0,
  };
}

// The ids the renderer produces with the default status filter
// (statusF='effective' => current|recent) and no search/family filter.
function renderedAnchors(data) {
  const visible = data.filter(d => d.b === 'current' || d.b === 'recent');
  const rows = visible.map(d => 'std-row-' + slug(d.c));
  const families = [...new Set(visible.map(d => d.f))].map(f => 'std-' + f);
  return { visible, rows, families };
}

function idsOf(text) {
  const ids = [];
  const re = /\bid="(std-[^"]+)"/g;
  let m;
  while ((m = re.exec(text))) ids.push(m[1]);
  return ids;
}

// The prerendered page carries the whole list inside the [data-list] element and
// standards.js replaces that element's innerHTML on boot. Ids inside it are the
// no-JS fallback, not extra anchors in the live DOM; ids outside it belong to the
// hand-written sections that stay in place.
function splitListContainer(html) {
  const attr = html.search(/\bdata-list\b/);
  if (attr < 0) return { inside: '', outside: html };
  const tagStart = html.lastIndexOf('<', attr);
  const openEnd = html.indexOf('>', attr) + 1;
  const tag = (html.slice(tagStart + 1).match(/^[a-zA-Z0-9-]+/) || ['div'])[0];
  const re = new RegExp('<' + tag + '\\b|</' + tag + '>', 'gi');
  re.lastIndex = openEnd;
  let depth = 1;
  let m;
  let closeStart = html.length;
  while ((m = re.exec(html))) {
    if (m[0][1] === '/') {
      depth--;
      if (depth === 0) { closeStart = m.index; break; }
    } else depth++;
  }
  const closeEnd = html.indexOf('>', closeStart) + 1;
  return {
    inside: html.slice(openEnd, closeStart),
    outside: html.slice(0, tagStart) + html.slice(closeEnd),
  };
}

// Every internal reference to the standards library in a locale tree.
function collectRefs(loc) {
  const refs = [];
  const walk = dir => {
    for (const name of fs.readdirSync(dir)) {
      const p = path.join(dir, name);
      const st = fs.statSync(p);
      if (st.isDirectory()) { if (name !== 'media') walk(p); continue; }
      if (!/\.(html|js)$/.test(name)) continue;
      const text = fs.readFileSync(p, 'utf8');
      const rel = path.relative(ROOT, p);
      const anchorRe = /<a\b[^>]*href\s*=\s*["']([^"']*#std-[^"']+)["'][^>]*>([\s\S]*?)<\/a>/g;
      let m;
      const seen = new Set();
      while ((m = anchorRe.exec(text))) {
        const target = m[1].slice(m[1].indexOf('#') + 1);
        const linkText = m[2].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
        seen.add(target);
        refs.push({ file: rel, target, linkText });
      }
      // Bare JS/data references (router targets, generated hrefs) without link text.
      const bareRe = /["']([^"']*#std-[A-Za-z0-9_.-]+)["']/g;
      while ((m = bareRe.exec(text))) {
        const target = m[1].slice(m[1].indexOf('#') + 1);
        if (!seen.has(target)) refs.push({ file: rel, target, linkText: '' });
      }
    }
  };
  walk(path.join(ROOT, loc));
  return refs;
}

// Codes quoted in link text, e.g. "ISA 570" / "IFRS for SMEs".
function codesInText(text) {
  const out = [];
  const re = /\b(ISA|IAS|IFRS|IFRIC|SIC|ISQM|ISRE|ISAE|ISRS|ISSA)\s*(\d+[A-Za-z]*)\b/g;
  let m;
  while ((m = re.exec(text))) out.push(m[1] + ' ' + m[2]);
  return out;
}

function auditLocale(loc) {
  const src = readSource(loc);
  const html = fs.readFileSync(path.join(ROOT, loc, 'standards', 'index.html'), 'utf8');
  const data = parseData(src);
  const override = parseOverride(src);
  data.forEach(d => { d.b = badgeOf(d, override); });

  const counts = badgeCounts(data);
  const hiddenProbe = (data.find(d => d.b !== 'current' && d.b !== 'recent') || {}).c;
  const hiddenProbeId = hiddenProbe ? 'std-row-' + slug(hiddenProbe) : null;
  const model = renderedAnchors(data);
  const page = splitListContainer(html);
  const prerender = idsOf(page.inside);
  const statics = [...new Set(idsOf(page.outside).concat(idsOf(src).filter(id => !id.includes('${'))))];
  const anchors = new Map(); // id -> kind
  const dupes = [];

  const add = (id, kind) => {
    if (anchors.has(id)) dupes.push({ id, kinds: [anchors.get(id), kind] });
    else anchors.set(id, kind);
  };
  model.rows.forEach(id => add(id, 'row'));
  model.families.forEach(id => add(id, 'family'));
  statics.forEach(id => {
    // Static ids that repeat a generated family/row id are genuine duplicate ids.
    add(id, 'static');
  });

  // ---- catalogue integrity
  const errors = [];
  const warns = [];
  const infos = [];

  const seen = new Map();
  data.forEach((d, i) => {
    if (!d.c || !d.n) errors.push({ code: 'ENTRY_INCOMPLETE', msg: `entry #${i} missing code/name`, entry: d.c || i });
    if (seen.has(d.c)) errors.push({ code: 'DUPLICATE_CODE', msg: `duplicate standard code "${d.c}"`, entry: d.c });
    else seen.set(d.c, i);
    if (!d.g || d.g.length < 40) warns.push({ code: 'THIN_ENTRY', msg: `"${d.c}" has a missing/thin description`, entry: d.c });
    if (!Array.isArray(d.l) || d.l.length === 0) warns.push({ code: 'NO_SOURCE_LINK', msg: `"${d.c}" has no official source link`, entry: d.c });
  });

  // Two different codes can normalise to the same row id: the second card then
  // steals the first card's deep link.
  const slugSeen = new Map();
  data.forEach(d => {
    const s = slug(d.c);
    if (slugSeen.has(s)) {
      errors.push({ code: 'SLUG_COLLISION', msg: `"${d.c}" and "${slugSeen.get(s)}" both render the anchor std-row-${s}`, entry: d.c });
    } else slugSeen.set(s, d.c);
  });

  // ---- anchors
  const expectedPrerender = data.length + model.families.length;
  if (prerender.length && prerender.length !== expectedPrerender) {
    warns.push({
      code: 'PRERENDER_STALE',
      msg: `no-JS prerender has ${prerender.length} ids inside [data-list], the renderer emits ${expectedPrerender}`,
    });
  }
  dupes.forEach(d => errors.push({
    code: 'DUPLICATE_ANCHOR',
    msg: `id "${d.id}" is emitted twice (${d.kinds.join(' + ')})`,
    entry: d.id,
  }));

  // ---- cross-references
  const refs = collectRefs(loc);
  const dead = [];
  const hidden = [];
  const wrong = [];
  for (const r of refs) {
    const quoted = codesInText(r.linkText);
    if (quoted.length && r.target.startsWith('std-row-')) {
      // "ISA 540" legitimately targets "ISA 540 (Revised)", so compare by prefix.
      const wanted = quoted.map(q => 'std-row-' + slug(q));
      if (!wanted.some(w => r.target.startsWith(w))) {
        wrong.push({ file: r.file, target: r.target, quoted: quoted.join(', ') });
      }
    }
    if (anchors.has(r.target)) continue;
    const isRow = r.target.startsWith('std-row-');
    const hiddenByFilter = data.some(d => d.b !== 'current' && d.b !== 'recent' &&
      (isRow ? 'std-row-' + slug(d.c) === r.target : 'std-' + d.f === r.target));
    const rec = { file: r.file, target: r.target };
    if (hiddenByFilter) hidden.push(rec);
    else dead.push(rec);
  }
  wrong.forEach(w => errors.push({
    code: 'WRONG_TARGET',
    msg: `${w.file}: link text names ${w.quoted} but points at #${w.target}`,
    entry: w.target,
  }));
  hidden.forEach(h => errors.push({
    code: 'HIDDEN_REF',
    msg: `${h.file} -> #${h.target}: target exists in the catalogue but is hidden by the default "Current & recent" filter`,
    entry: h.target,
  }));
  dead.forEach(d => errors.push({
    code: 'DEAD_REF',
    msg: `${d.file} -> #${d.target}: no such anchor in the default render`,
    entry: d.target,
  }));

  // ---- counts vs what the page prints
  // Chip labels are generated from COUNT at runtime, so the offline tree can only
  // be checked against the catalogue itself; live mode compares the rendered text.
  const claims = extractClaims(src, html);
  const claimErrors = checkClaims(claims, counts);
  claimErrors.forEach(c => errors.push(c));

  return {
    locale: loc,
    counts,
    families: [...new Set(data.map(d => d.f))].length,
    visibleRows: model.visible.length,
    renderedFamilies: model.families.length,
    anchors: [...anchors.keys()],
    duplicates: dupes,
    refs: { total: refs.length, targets: refs.map(r => r.target), dead, hidden, wrong },
    hiddenProbe: hiddenProbeId,
    claims,
    errors,
    warns,
    infos,
  };
}

// Numbers printed by the page: filter chips with counts, and prose like "119 of 132".
function extractClaims(src, html) {
  const claims = [];
  const chipRe = /data-status="(effective|all|future|current|recent|withdrawn|reference)"[^>]*>([^<]*<bdi>\((\d+)\)<\/bdi>|[^<]*\((\d+)\))/g;
  let m;
  while ((m = chipRe.exec(src))) {
    claims.push({ kind: 'chip', status: m[1], value: Number(m[3] || m[4]) });
  }
  const proseRe = /(\d+)\s*(?:of|من)\s*(\d+)/g;
  while ((m = proseRe.exec(html))) {
    claims.push({ kind: 'prose', shown: Number(m[1]), total: Number(m[2]) });
  }
  return claims;
}

function checkClaims(claims, counts) {
  const out = [];
  for (const c of claims) {
    if (c.kind === 'chip') {
      const expected = c.status === 'all' ? counts.total
        : c.status === 'effective' ? counts.effective
          : (counts.by[c.status] || 0);
      if (c.value !== expected) {
        out.push({
          code: 'COUNT_MISMATCH',
          msg: `chip "${c.status}" says ${c.value}, catalogue has ${expected}`,
          entry: c.status,
        });
      }
    }
    if (c.kind === 'prose') {
      if (c.total !== counts.total) {
        out.push({ code: 'COUNT_MISMATCH', msg: `prose says ${c.shown} of ${c.total}, catalogue has ${counts.total}`, entry: 'prose' });
      }
      if (c.shown !== counts.effective) {
        out.push({ code: 'COUNT_MISMATCH', msg: `prose says ${c.shown} shown, effective count is ${counts.effective}`, entry: 'prose' });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- live DOM

async function liveLocale(loc, refTargets, hiddenProbe) {
  let chromium;
  try {
    ({ chromium } = require('/opt/appjet/browser/node_modules/playwright'));
  } catch (e) {
    return { locale: loc, error: 'playwright unavailable: ' + e.message };
  }
  const url = ORIGIN[loc] + '/standards/';
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const consoleErrors = [];
    page.on('pageerror', e => consoleErrors.push(String(e)));
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('[data-list] .doc-row', { timeout: 30000 });
    const dom = await page.evaluate((targets) => {
      const ids = [...document.querySelectorAll('[id^="std-"]')].map(e => e.id);
      const counts = {};
      ids.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
      const chipText = [...document.querySelectorAll('[data-status]')]
        .map(b => ({ status: b.dataset.status, text: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') }));
      const status = document.querySelector('[role="status"]');
      return {
        ids,
        duplicateIds: Object.keys(counts).filter(k => counts[k] > 1).map(k => ({ id: k, n: counts[k] })),
        nonRowIds: ids.filter(id => !id.startsWith('std-row-')),
        rows: document.querySelectorAll('[data-list] .doc-row').length,
        familyHeads: document.querySelectorAll('[data-list] .section-head[id^="std-"]').length,
        chipText,
        statusText: status ? status.textContent.trim() : null,
        missingRefs: targets.filter(t => !document.getElementById(t)),
        lang: document.documentElement.lang,
        title: document.title,
      };
    }, refTargets);

    // Deep links are published in the no-JS prerender for every catalogue entry,
    // including the 13 hidden by the default status filter. Check whether a link
    // to a hidden entry still resolves once the renderer has run.
    let hiddenLink = null;
    if (hiddenProbe) {
      await page.goto(url + '#' + hiddenProbe, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForSelector('[data-list] .doc-row', { timeout: 30000 });
      hiddenLink = await page.evaluate((id) => ({
        target: id,
        resolves: !!document.getElementById(id),
        renderedRows: document.querySelectorAll('[data-list] .doc-row').length,
        activeStatus: (document.querySelector('[data-status][aria-pressed="true"]') || {}).dataset?.status || null,
      }), hiddenProbe);
    }
    return { locale: loc, url: page.url(), dom, hiddenLink, consoleErrors };
  } finally {
    await browser.close();
  }
}

function compareLive(local, live) {
  const errors = [];
  const warns = [];
  const infos = [];
  if (!live || live.error) {
    errors.push({ code: 'LIVE_UNAVAILABLE', msg: `could not render ${ORIGIN[local.locale]}/standards/: ${live && live.error}` });
    return { errors, warns, infos };
  }
  const dom = live.dom;
  const unique = new Set(dom.ids).size;
  infos.push({
    code: 'LIVE_ANCHORS',
    msg: `${live.locale}: ${dom.ids.length} id attributes (${unique} unique) = ${dom.rows} standard rows + ${dom.nonRowIds.length} section ids; status "${dom.statusText}"`,
  });
  infos.push({ code: 'LIVE_SECTIONS', msg: `${live.locale}: non-row anchors — ${dom.nonRowIds.join(', ')}` });
  dom.duplicateIds.forEach(d => errors.push({
    code: 'LIVE_DUPLICATE_ANCHOR',
    msg: `${live.locale}: id "${d.id}" appears ${d.n}x in the live DOM`,
    entry: d.id,
  }));

  // Internal consistency of the live page, independent of the repository snapshot.
  const chips = {};
  dom.chipText.forEach(c => {
    const n = Number((c.text.match(/\((\d+)\)/) || [])[1]);
    if (Number.isFinite(n)) chips[c.status] = n;
  });
  const sum = ['current', 'recent', 'future', 'withdrawn', 'reference'].reduce((n, k) => n + (chips[k] || 0), 0);
  if (chips.all && sum !== chips.all) {
    errors.push({ code: 'LIVE_CHIP_SUM', msg: `${live.locale}: status chips sum to ${sum} but "all" says ${chips.all}` });
  }
  if (Number.isFinite(chips.effective) && Number.isFinite(chips.current) && Number.isFinite(chips.recent) &&
      chips.current + chips.recent !== chips.effective) {
    errors.push({ code: 'LIVE_CHIP_SUM', msg: `${live.locale}: current(${chips.current}) + recent(${chips.recent}) != effective(${chips.effective})` });
  }
  if (Number.isFinite(chips.effective) && dom.rows !== chips.effective) {
    errors.push({ code: 'LIVE_ROWS_VS_CHIP', msg: `${live.locale}: ${dom.rows} rendered rows but the effective chip says ${chips.effective}` });
  }
  const nums = (dom.statusText || '').match(/\d+/g) || [];
  if (nums.length >= 2) {
    if (Number(nums[0]) !== dom.rows) errors.push({ code: 'LIVE_STATUS_TEXT', msg: `${live.locale}: status text says ${nums[0]} shown, DOM has ${dom.rows} rows` });
    if (chips.all && Number(nums[1]) !== chips.all) errors.push({ code: 'LIVE_STATUS_TEXT', msg: `${live.locale}: status text says ${nums[1]} total, "all" chip says ${chips.all}` });
  }
  if (dom.missingRefs.length) {
    errors.push({ code: 'LIVE_DEAD_REF', msg: `${live.locale}: ${dom.missingRefs.length} internal ref target(s) absent from the live DOM`, entry: dom.missingRefs.slice(0, 6).join(', ') });
  }
  if (live.hiddenLink && !live.hiddenLink.resolves) {
    warns.push({
      code: 'HIDDEN_DEEPLINK',
      msg: `${live.locale}: #${live.hiddenLink.target} is prerendered but does not resolve after render ` +
        `(filter "${live.hiddenLink.activeStatus}", ${live.hiddenLink.renderedRows} rows) — deep links to the 13 non-effective entries land on an empty anchor`,
    });
  }

  // Repository snapshot vs live: drift, not a live defect.
  const modelRows = local.anchors.filter(a => a.startsWith('std-row-'));
  const liveRows = dom.ids.filter(a => a.startsWith('std-row-'));
  const missing = modelRows.filter(a => !liveRows.includes(a));
  const extra = [...new Set(liveRows)].filter(a => !modelRows.includes(a));
  if (missing.length) warns.push({ code: 'TREE_STALE', msg: `${live.locale}: ${missing.length} row anchor(s) in the tree are absent from live: ${missing.slice(0, 5).join(', ')}` });
  if (extra.length) warns.push({ code: 'TREE_STALE', msg: `${live.locale}: ${extra.length} live row anchor(s) absent from the tree: ${extra.slice(0, 5).join(', ')}` });
  for (const k of Object.keys(chips)) {
    const expected = k === 'all' ? local.counts.total
      : k === 'effective' ? local.counts.effective
        : (local.counts.by[k] || 0);
    if (chips[k] !== expected) warns.push({ code: 'TREE_STALE_COUNT', msg: `${live.locale}: live chip "${k}" = ${chips[k]}, tree catalogue has ${expected}` });
  }
  return { errors, warns, infos };
}

// ---------------------------------------------------------------- report

function severityTag(e) {
  if (/^LIVE_/.test(e.code) || e.code === 'DEAD_REF' || e.code === 'HIDDEN_REF' || e.code === 'DUPLICATE_ANCHOR' || e.code === 'COUNT_MISMATCH' || e.code === 'ENTRY_INCOMPLETE' || e.code === 'DUPLICATE_CODE') return 'ERROR';
  return 'WARN';
}

async function main() {
  const argv = process.argv.slice(2);
  const live = argv.includes('--live');
  const json = argv.includes('--json');

  const locals = LOCALES.map(auditLocale);
  const report = { generated: new Date().toISOString(), live, locales: locals, liveChecks: [] };

  if (live) {
    for (const loc of LOCALES) {
      const local = locals.find(x => x.locale === loc);
      const l = await liveLocale(loc, [...new Set(local.refs.targets)], local.hiddenProbe);
      const cmp = compareLive(local, l);
      report.liveChecks.push({ locale: loc, ...l, errors: cmp.errors, warns: cmp.warns, infos: cmp.infos });
      local.errors.push(...cmp.errors);
      local.warns.push(...cmp.warns);
      local.infos.push(...cmp.infos);
    }
  }

  // AR/EN parity of the catalogue itself.
  const [en, ar] = locals;
  const enCodes = new Set(en.anchors.filter(a => a.startsWith('std-row-')));
  const arCodes = new Set(ar.anchors.filter(a => a.startsWith('std-row-')));
  const onlyEn = [...enCodes].filter(c => !arCodes.has(c));
  const onlyAr = [...arCodes].filter(c => !enCodes.has(c));
  if (onlyEn.length || onlyAr.length) {
    en.errors.push({
      code: 'LOCALE_PARITY',
      msg: `rendered standards differ between locales: ${onlyEn.length} EN-only, ${onlyAr.length} AR-only`,
      entry: [...onlyEn.slice(0, 3), ...onlyAr.slice(0, 3)].join(', '),
    });
  }
  report.parity = { onlyEn, onlyAr };

  const allErrors = locals.reduce((n, l) => n + l.errors.length, 0);

  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('Standards library integrity — ' + report.generated.slice(0, 10) + (live ? ' (live)' : ' (offline tree)'));
    for (const l of locals) {
      console.log('\n=== ' + l.locale.toUpperCase() + ' — ' + l.counts.total + ' catalogue entries, ' +
        l.counts.effective + ' effective (current+recent), ' + l.counts.future + ' future, ' +
        l.counts.withdrawn + ' withdrawn, ' + l.counts.reference + ' non-binding');
      console.log(`    rendered by default: ${l.visibleRows} rows, ${l.renderedFamilies} family sections, ` +
        `${l.anchors.length} unique anchor ids, ${l.duplicates.length} duplicate ids, ${l.refs.total} internal refs`);
      if (l.refs.dead.length) console.log('    dead refs: ' + l.refs.dead.map(r => r.target + ' (' + r.file + ')').join(', '));
      if (l.refs.hidden.length) console.log('    refs hidden by status filter: ' + l.refs.hidden.map(r => r.target + ' (' + r.file + ')').join(', '));
      for (const i of l.infos) console.log('    INFO ' + i.msg);
      const errs = l.errors;
      for (const e of errs) console.log('    ERROR [' + e.code + '] ' + e.msg);
      for (const w of l.warns) console.log('    WARN  [' + w.code + '] ' + w.msg);
      if (!errs.length) console.log('    OK — no errors');
    }
    console.log('\n' + (allErrors ? allErrors + ' error(s)' : 'No errors'));
  }
  process.exitCode = allErrors ? 1 : 0;
}

module.exports = { parseData, parseOverride, badgeOf, slug, badgeCounts, renderedAnchors, idsOf, splitListContainer, collectRefs, codesInText, auditLocale, extractClaims, checkClaims, LOCALES };

if (require.main === module) {
  main().catch(e => { console.error(e); process.exit(1); });
}
