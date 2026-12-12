#!/usr/bin/env node
'use strict';
/*
 * audit-videos.js — video library integrity checker.
 *
 * Why this exists: the video library is described in three places that can drift
 * apart silently — the prose/meta claim on /videos/ ("104 videos"), the IDS list
 * in videosgallery.js (how many cards are actually rendered), and the VIDEOS map
 * in videos.js (how many players actually have a file + poster + title). A
 * language can also fall behind the other one, which is exactly what happened:
 * the shipped English tree had 69 videos while Arabic had 104, and the live
 * English origin had already moved to 104.
 *
 * Checks per locale:
 *   CLAIM_MISMATCH       a number claimed in the page prose/meta != rendered count
 *   SLOT_WITHOUT_ENTRY   a gallery slot with no VIDEOS entry (renders an empty frame)
 *   HIDDEN_ENTRY         a VIDEOS entry the gallery never shows
 *   MISSING_FIELD        entry without title (t), duration (d), file (f) or poster (p)
 *   BAD_DURATION         duration not in m:ss form
 *   DUPLICATE_TITLE      two entries with the same title
 *   TITLE_LANGUAGE       Arabic title in the English tree or vice versa
 *   ONLY_IN_ONE_LOCALE   an id that exists in one language but not the other
 *   STALE_VS_LIVE        the tree is behind the live origin (repo mode --live)
 *   MEDIA_UNREACHABLE    a poster/video URL that does not return real bytes of the
 *                        right content type (only with --media)
 *
 * Usage:
 *   node tools/audit-videos.js                 # audit the repository tree
 *   node tools/audit-videos.js --live          # audit live + report tree staleness
 *   node tools/audit-videos.js --live --media  # also fetch every poster and video
 *   node tools/audit-videos.js --json          # machine-readable findings
 *
 * Exit code 1 when any ERROR is found, 0 otherwise. No dependencies.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ORIGINS = { ar: 'https://auditdose.pages.dev', en: 'https://auditdose-en.pages.dev' };
const REQUIRED_FIELDS = ['t', 'd', 'f', 'p'];
const ARABIC = /[\u0600-\u06FF]/;
const LATIN = /[A-Za-z]/;

/* ------------------------------------------------------------------ parsing */

/** Parse the VIDEOS map out of videos.js without executing it. */
function parseVideos(source) {
  const entries = {};
  const block = /"(\d+)"\s*:\s*\{([\s\S]*?)\n\s*\}/g;
  let m;
  while ((m = block.exec(source))) {
    const fields = {};
    const field = /"([a-z])"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
    let f;
    while ((f = field.exec(m[2]))) fields[f[1]] = f[2];
    if (fields.f || fields.t || fields.p) entries[m[1]] = fields;
  }
  return entries;
}

/** Parse the gallery's IDS list — the ids that actually get a card rendered. */
function parseGalleryIds(source) {
  const m = /const\s+IDS\s*=\s*"([^"]+)"/.exec(source);
  return m ? m[1].split(',').map((s) => s.trim()).filter(Boolean) : [];
}

/**
 * Numbers the page claims about itself, from meta/OG/Twitter descriptions, the
 * title, and body prose. Returns [{ number, text }] deduplicated by number.
 *
 * Meta content is read from the attributes first: stripping tags would delete
 * it, and a claim living only in a meta description (as on the Arabic page)
 * would then never be checked.
 */
function extractClaims(html) {
  const source = String(html || '');
  const attributeText = [];
  const meta = /<meta\b[^>]*\bcontent\s*=\s*("([^"]*)"|'([^']*)')/gi;
  let m;
  while ((m = meta.exec(source))) attributeText.push(m[2] !== undefined ? m[2] : m[3]);
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/gi;
  while ((m = title.exec(source))) attributeText.push(m[1]);

  const bodyText = source
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  const text = (attributeText.join(' \u00b7 ') + ' \u00b7 ' + bodyText)
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');

  const patterns = [
    /(\d{1,4})\s*(?:فيديو|فيديوهات)/g,
    /(\d{1,4})\s+(?:published\s+)?videos?\b/gi,
    /(\d{1,4})\s+in\s+(?:English|Arabic)\b/gi,
    /videos?\s*:\s*(\d{1,4})/gi,
    /(?:total|of)\s+(\d{1,4})\s+(?:videos?|فيديو)/gi
  ];

  const seen = new Map();
  for (const re of patterns) {
    let m;
    while ((m = re.exec(text))) {
      const number = Number(m[1]);
      if (!Number.isFinite(number) || number < 1) continue;
      if (!seen.has(number)) seen.set(number, m[0].trim().slice(0, 60));
    }
  }
  return [...seen.entries()].map(([number, text]) => ({ number, text }));
}

/* ------------------------------------------------------------------- checks */

function isTitleLanguageWrong(locale, title) {
  const stripped = String(title || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(?:ISA|IFRS|ISQM|IESBA|NOCLAR|IAASB|SOC|GAAP)\b/gi, ' ');
  if (locale === 'en') return ARABIC.test(stripped);
  return LATIN.test(stripped) && !ARABIC.test(stripped);
}

function add(findings, severity, code, locale, message, detail) {
  findings.push({ severity, code, locale, message, detail: detail || null });
}

/**
 * Audit one locale from already-parsed pieces. Pure: no IO, no network, so the
 * test suite can drive it with fixtures.
 */
function checkLocale(locale, { entries = {}, ids = [], html = '' } = {}) {
  const findings = [];
  const entryIds = Object.keys(entries);
  const idSet = new Set(ids);
  const renderedCount = idSet.size;

  /* 1. Does the page's own prose agree with what it renders? */
  for (const claim of extractClaims(html)) {
    if (claim.number !== renderedCount) {
      add(findings, 'ERROR', 'CLAIM_MISMATCH', locale,
        `page claims ${claim.number} videos but the gallery renders ${renderedCount}`,
        { claim: claim.text, claimed: claim.number, rendered: renderedCount });
    }
  }

  /* 2. Every rendered slot needs a real entry, or the learner sees an empty frame. */
  const emptySlots = ids.filter((id) => !entries[id]);
  if (emptySlots.length) {
    add(findings, 'ERROR', 'SLOT_WITHOUT_ENTRY', locale,
      `${emptySlots.length} gallery slot(s) have no VIDEOS entry`, { ids: emptySlots });
  }

  /* 3. Entries the gallery never shows are invisible videos. */
  const hidden = entryIds.filter((id) => !idSet.has(id));
  if (hidden.length) {
    add(findings, 'WARN', 'HIDDEN_ENTRY', locale,
      `${hidden.length} VIDEOS entr(y/ies) are never rendered by the gallery`, { ids: hidden });
  }

  /* 4. Required fields — a player with no poster or no file is not a video. */
  const missing = {};
  for (const id of entryIds) {
    const gaps = REQUIRED_FIELDS.filter((field) => !String(entries[id][field] || '').trim());
    if (gaps.length) missing[id] = gaps;
  }
  if (Object.keys(missing).length) {
    add(findings, 'ERROR', 'MISSING_FIELD', locale,
      `${Object.keys(missing).length} entr(y/ies) missing required fields`, { entries: missing });
  }

  /* 5. Duration format, duplicate titles, wrong-language titles. */
  const badDuration = entryIds.filter((id) => entries[id].d && !/^\d{1,3}:\d{2}$/.test(entries[id].d));
  if (badDuration.length) {
    add(findings, 'WARN', 'BAD_DURATION', locale,
      `${badDuration.length} duration(s) not in m:ss form`, { ids: badDuration });
  }

  const titles = entryIds.map((id) => String(entries[id].t || '').trim()).filter(Boolean);
  const duplicates = [...new Set(titles.filter((t, i) => titles.indexOf(t) !== i))];
  if (duplicates.length) {
    add(findings, 'WARN', 'DUPLICATE_TITLE', locale,
      `${duplicates.length} duplicated title(s)`, { titles: duplicates });
  }

  const wrongLanguage = entryIds.filter((id) => isTitleLanguageWrong(locale, entries[id].t));
  if (wrongLanguage.length) {
    add(findings, 'WARN', 'TITLE_LANGUAGE', locale,
      `${wrongLanguage.length} title(s) in the wrong language for this tree`,
      { titles: wrongLanguage.map((id) => entries[id].t) });
  }

  return findings;
}

/** Cross-language parity: an id published in one language but not the other. */
function compareLocales(ar, en) {
  const findings = [];
  const arIds = new Set(Object.keys(ar.entries || {}));
  const enIds = new Set(Object.keys(en.entries || {}));
  const onlyAr = [...arIds].filter((id) => !enIds.has(id));
  const onlyEn = [...enIds].filter((id) => !arIds.has(id));

  if (onlyAr.length) {
    add(findings, 'ERROR', 'ONLY_IN_ONE_LOCALE', 'en',
      `${onlyAr.length} video(s) exist in Arabic but not in English`, { ids: onlyAr });
  }
  if (onlyEn.length) {
    add(findings, 'ERROR', 'ONLY_IN_ONE_LOCALE', 'ar',
      `${onlyEn.length} video(s) exist in English but not in Arabic`, { ids: onlyEn });
  }
  if (!onlyAr.length && !onlyEn.length) {
    add(findings, 'INFO', 'PARITY_OK', 'both',
      `both languages publish the same ${arIds.size} video ids`, null);
  }
  return findings;
}

/** The shipped tree is behind the live origin — the failure mode that caused 69 vs 104. */
function compareTreeToLive(tree, live) {
  const findings = [];
  for (const locale of ['ar', 'en']) {
    const t = Object.keys(tree[locale].entries || {});
    const l = Object.keys(live[locale].entries || {});
    const behind = l.filter((id) => !t.includes(id));
    const ahead = t.filter((id) => !l.includes(id));
    if (behind.length) {
      add(findings, 'WARN', 'STALE_VS_LIVE', locale,
        `tree publishes ${t.length} videos but live publishes ${l.length} (${behind.length} missing locally)`,
        { ids: behind });
    }
    if (ahead.length) {
      add(findings, 'INFO', 'AHEAD_OF_LIVE', locale,
        `tree has ${ahead.length} video(s) not yet live`, { ids: ahead });
    }
  }
  return findings;
}

/* ------------------------------------------------------------------- media */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch every poster and video for one locale and assert real bytes of the
 * expected content type. HEAD first (cheap); one retry, because a single
 * transient socket error is not a broken video.
 */
async function probeMedia(locale, entries, options = {}) {
  const origin = options.origin || ORIGINS[locale];
  const fetchImpl = options.fetchImpl || fetch;
  const concurrency = options.concurrency || 8;
  const timeoutMs = options.timeoutMs || 20000;
  const base = origin + '/media/videos/';

  const targets = [];
  for (const [id, entry] of Object.entries(entries)) {
    if (entry.f) targets.push({ id, kind: 'video', url: base + encodeURI(entry.f), want: 'video/' });
    if (entry.p) targets.push({ id, kind: 'poster', url: base + encodeURI(entry.p), want: 'image/' });
  }

  const failures = [];
  const queue = targets.slice();

  const attempt = async (target) => {
    const res = await fetchImpl(target.url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(timeoutMs)
    });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (res.status !== 200 || !type.startsWith(target.want)) {
      return { ok: false, status: res.status, type };
    }
    return { ok: true, status: res.status, type };
  };

  const worker = async () => {
    while (queue.length) {
      const target = queue.shift();
      let result;
      try {
        result = await attempt(target);
      } catch (error) {
        result = { ok: false, status: 'ERR', type: error.name || 'Error' };
      }
      if (!result.ok) {
        await sleep(250);
        try {
          result = await attempt(target);
        } catch (error) {
          result = { ok: false, status: 'ERR', type: error.name || 'Error' };
        }
      }
      if (!result.ok) {
        failures.push({ ...target, status: result.status, type: result.type });
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, worker));

  const findings = [];
  if (failures.length) {
    add(findings, 'ERROR', 'MEDIA_UNREACHABLE', locale,
      `${failures.length} of ${targets.length} media URL(s) did not return real bytes of the right type`,
      { failures: failures.slice(0, 25) });
  } else {
    add(findings, 'INFO', 'MEDIA_OK', locale,
      `all ${targets.length} media URL(s) reachable with the right content type`, null);
  }
  return { checked: targets.length, failures, findings };
}

/* --------------------------------------------------------------------- IO */

function readTree() {
  const read = (locale) => {
    const dir = path.join(ROOT, locale);
    return {
      entries: parseVideos(fs.readFileSync(path.join(dir, 'assets/videos.js'), 'utf8')),
      ids: parseGalleryIds(fs.readFileSync(path.join(dir, 'assets/videosgallery.js'), 'utf8')),
      html: fs.readFileSync(path.join(dir, 'videos/index.html'), 'utf8')
    };
  };
  return { ar: read('ar'), en: read('en') };
}

async function fetchLive() {
  const get = async (url) => {
    const res = await fetch(url, { headers: { 'user-agent': 'auditdose-integrity-audit' } });
    if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
    return res.text();
  };
  const out = {};
  for (const locale of ['ar', 'en']) {
    const origin = ORIGINS[locale];
    out[locale] = {
      entries: parseVideos(await get(origin + '/assets/videos.js')),
      ids: parseGalleryIds(await get(origin + '/assets/videosgallery.js')),
      html: await get(origin + '/videos/')
    };
    await sleep(300);
  }
  return out;
}

/* ------------------------------------------------------------------- report */

function format(findings) {
  const order = { ERROR: 0, WARN: 1, INFO: 2 };
  const sorted = findings.slice().sort((a, b) => order[a.severity] - order[b.severity]);
  return sorted.map((f) => {
    const detail = f.detail && f.detail.ids && f.detail.ids.length
      ? ` [ids: ${f.detail.ids.slice(0, 12).join(',')}${f.detail.ids.length > 12 ? ',…' : ''}]`
      : '';
    return `${f.severity.padEnd(5)} ${f.locale.padEnd(4)} ${f.code.padEnd(18)} ${f.message}${detail}`;
  });
}

function summarizeSets(label, set) {
  const ids = Object.keys(set.entries || {}).length;
  return `${label}: entries=${ids} gallerySlots=${(set.ids || []).length}`;
}

/* --------------------------------------------------------------------- main */

async function main(argv) {
  const live = argv.includes('--live');
  const media = argv.includes('--media');
  const json = argv.includes('--json');

  const tree = readTree();
  let findings = [];
  const sets = live ? await fetchLive() : tree;

  for (const locale of ['ar', 'en']) {
    findings = findings.concat(checkLocale(locale, sets[locale]));
  }
  findings = findings.concat(compareLocales(sets.ar, sets.en));

  if (live) findings = findings.concat(compareTreeToLive(tree, sets));

  let mediaResults = null;
  if (media) {
    mediaResults = {};
    for (const locale of ['ar', 'en']) {
      const result = await probeMedia(locale, sets[locale].entries, { origin: ORIGINS[locale] });
      mediaResults[locale] = { checked: result.checked, failures: result.failures };
      findings = findings.concat(result.findings);
      await sleep(300);
    }
  }

  if (json) {
    console.log(JSON.stringify({
      source: live ? 'live' : 'tree',
      sets: {
        ar: summarizeSets('ar', sets.ar),
        en: summarizeSets('en', sets.en)
      },
      media: mediaResults,
      findings
    }, null, 2));
  } else {
    console.log(`source: ${live ? 'live origins' : 'repository tree'}`);
    console.log('  ' + summarizeSets('ar', sets.ar));
    console.log('  ' + summarizeSets('en', sets.en));
    if (mediaResults) {
      for (const locale of ['ar', 'en']) {
        console.log(`  media ${locale}: checked=${mediaResults[locale].checked} failed=${mediaResults[locale].failures.length}`);
      }
    }
    console.log('');
    for (const line of format(findings)) console.log(line);
    const errors = findings.filter((f) => f.severity === 'ERROR').length;
    const warns = findings.filter((f) => f.severity === 'WARN').length;
    console.log(`\n${errors} error(s), ${warns} warning(s)`);
  }

  return findings.some((f) => f.severity === 'ERROR') ? 1 : 0;
}

if (require.main === module) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error('audit-videos failed:', error && error.message ? error.message : error);
      process.exit(2);
    });
}

module.exports = {
  parseVideos,
  parseGalleryIds,
  extractClaims,
  checkLocale,
  compareLocales,
  compareTreeToLive,
  probeMedia,
  isTitleLanguageWrong,
  readTree,
  ORIGINS,
  REQUIRED_FIELDS
};
