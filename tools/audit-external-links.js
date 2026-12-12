#!/usr/bin/env node
'use strict';
/*
 * External link health for the live bilingual site.
 *
 *   node tools/audit-external-links.js                       # live, both origins, text report
 *   node tools/audit-external-links.js --json out.json --md out.md
 *   node tools/audit-external-links.js --limit 20            # cheapest possible run
 *   node tools/audit-external-links.js --routes /,/videos/   # skip the sitemap
 *
 * Why this exists
 * ---------------
 * Every previous audit counted external links and stopped: "2409 links point
 * outside the audited origins; they were not fetched". Counting is honest but it
 * is not an answer. A learner clicking a dead reference, a video link that now
 * lands on YouTube's homepage, or a link that silently redirects to a different
 * company has a broken experience that no internal-link check can see.
 *
 * What this tool does
 * -------------------
 *   1. Collects every <a href> the site ships, from the rendered-free HTML of
 *      every route in both sitemaps, plus external URLs embedded in the site's
 *      own JavaScript (video ids, social profiles).
 *   2. Dedupes to distinct targets. A target linked from 40 pages is one target.
 *   3. Probes each target once, with GET only, following redirects manually so
 *      the hop chain is evidence rather than a guess.
 *   4. Classifies: ok, dead, wrong place, redirected, blocked, unverified.
 *
 * What it deliberately does not do
 * --------------------------------
 * It never submits anything: no POST, no PUT, no form fields, no credentials, no
 * cookies, no login. It does not crawl a third-party site beyond the single URL
 * it was given, it does not retry, and it stops reading a response after 20 KB.
 * A 401/403/429/999 is reported as "cannot verify from here", never as dead,
 * because bot protection is not a broken link.
 *
 * Honesty notes
 * -------------
 * A 200 does not prove the target is the *right* page. Where the response body
 * is small enough to sniff, the tool looks for the markers that mean "this URL
 * exists but the thing is gone" — soft-404 text, parked-domain pages, and
 * YouTube's "video unavailable" — and reports those as wrong place, with the
 * page title as evidence.
 */

const fs = require('fs');
const path = require('path');

const { ORIGINS, discoverRoutes } = require('./audit-live');
const model = require('./live/model');

const UA = 'AppJetLinkAudit/1.0 (read-only link health check; GET only, no forms)';
const BODY_SNIFF = 20000;
const DEFAULT_TIMEOUT = 12000;
const MAX_HOPS = 5;
const NON_HTTP = /^(javascript|mailto|tel|sms|data|blob|about|ftp):/i;

/* Status vocabularies. Keeping them apart is the whole point: a 404 is a dead
 * link, a 403 is usually bot protection, and a 503 is usually a challenge page.
 * Collapsing them into "not 200" would produce confident nonsense. */
const DEAD_STATUS = new Set([400, 404, 410, 414, 415]);
const BLOCKED_STATUS = new Set([401, 403, 405, 406, 407, 429, 451, 999]);
const TRANSIENT_STATUS = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

/* ------------------------------------------------------------------ text utils */

function decodeEntities(value) {
  return String(value == null ? '' : value)
    .replace(/&#(\d+);/g, (m, d) => { try { return String.fromCodePoint(Number(d)); } catch (e) { return m; } })
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch (e) { return m; } })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function plainText(html) {
  return decodeEntities(String(html == null ? '' : html).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/* Attribute lookup that tolerates unquoted values, single quotes and extra
 * whitespace — the same shapes a real page can contain. */
function attrValue(attrs, name) {
  const re = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s"\'>=]+))', 'i');
  const m = re.exec(String(attrs || ''));
  if (!m) return null;
  return decodeEntities(m[2] != null ? m[2] : m[3] != null ? m[3] : m[4]);
}

/* --------------------------------------------------------------- extraction */

function extractLinks(html, baseUrl) {
  const out = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  const source = String(html == null ? '' : html);
  let match;
  while ((match = re.exec(source)) !== null) {
    const href = attrValue(match[1], 'href');
    if (href == null) continue;
    const trimmed = href.trim();
    if (!trimmed) continue;
    let url = null;
    if (!NON_HTTP.test(trimmed) && !trimmed.startsWith('#')) {
      try { url = new URL(trimmed, baseUrl).href; } catch (e) { url = null; }
    }
    out.push({ href: trimmed, text: plainText(match[2]).slice(0, 80), url });
  }
  return out;
}

/* External URLs written inside the site's own JavaScript: video ids, social
 * profiles, documentation links. They never appear in the HTML, so a link check
 * that only reads HTML would claim the site has no external targets at all. */
function extractUrlsFromJs(text) {
  const out = [];
  const re = /https?:\/\/[^\s"'`<>)\\]+/g;
  let match;
  const source = String(text == null ? '' : text);
  while ((match = re.exec(source)) !== null) {
    const url = match[0].replace(/[.,;:]+$/, '');
    if (!/^https?:\/\/[^/]+\.[^/]+/i.test(url)) continue;
    out.push(url);
  }
  return out;
}

function targetKey(url) {
  try {
    const u = new URL(url);
    u.hash = '';
    return u.href;
  } catch (e) {
    return String(url);
  }
}

function hostOf(url) {
  try { return new URL(url).host.replace(/^www\./i, '').toLowerCase(); } catch (e) { return ''; }
}

function classifyLink(url, pageLocale, origins) {
  if (!url) return { kind: 'non-http' };
  let u;
  try { u = new URL(url); } catch (e) { return { kind: 'non-http' }; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return { kind: 'non-http' };
  const own = origins[pageLocale] ? new URL(origins[pageLocale]).origin : null;
  const others = Object.keys(origins).filter(l => l !== pageLocale).map(l => new URL(origins[l]).origin);
  const insecure = u.protocol === 'http:';
  if (own && u.origin === own) return { kind: 'internal', locale: pageLocale, insecure };
  if (others.includes(u.origin)) {
    const other = Object.keys(origins).find(l => new URL(origins[l]).origin === u.origin);
    return { kind: 'cross-locale', locale: other, insecure };
  }
  return { kind: 'external', insecure };
}

/* pages: [{locale, route, url, html}] → distinct external targets with sources */
function collectTargets(pages, origins, options) {
  const opts = options || {};
  const targets = new Map();          // key -> { url, texts:Set, sources:[], insecure, locales:Set }
  const internalAbsolute = new Map(); // key -> { url, sources:[] }
  const crossLocale = new Map();      // key -> { url, sources:[], locales:Set }
  let nonHttp = 0;
  let linkInstances = 0;

  const note = (map, key, url, source, text) => {
    if (!map.has(key)) map.set(key, { url, texts: new Set(), sources: [], locales: new Set(), insecure: false });
    const rec = map.get(key);
    if (text && rec.texts.size < 6) rec.texts.add(text);
    rec.locales.add(source.locale);
    // One entry per page, not per link: a page that links the same target twice
    // must not appear twice in the evidence, or the report overstates the spread.
    const label = source.locale + ':' + source.route;
    if (rec.sources.length < 6 && rec.sources.indexOf(label) === -1) rec.sources.push(label);
    if (/^http:/i.test(url)) rec.insecure = true;
  };

  for (const page of pages) {
    const base = page.url || (origins[page.locale] + page.route);
    for (const link of extractLinks(page.html, base)) {
      if (!link.url) { if (!link.href.startsWith('#')) nonHttp += 1; continue; }
      linkInstances += 1;
      const cls = classifyLink(link.url, page.locale, origins);
      const key = targetKey(link.url);
      const source = { locale: page.locale, route: page.route };
      if (cls.kind === 'external') note(targets, key, key, source, link.text);
      else if (cls.kind === 'internal') note(internalAbsolute, key, key, source, link.text);
      else if (cls.kind === 'cross-locale') note(crossLocale, key, key, source, link.text);
      else nonHttp += 1;
    }
  }

  /* External URLs embedded in the site's own scripts. */
  for (const asset of opts.assets || []) {
    const base = origins[asset.locale] || asset.url;
    for (const raw of extractUrlsFromJs(asset.text)) {
      let url;
      try { url = new URL(raw, base).href; } catch (e) { continue; }
      const cls = classifyLink(url, asset.locale, origins);
      if (cls.kind !== 'external') continue;
      const key = targetKey(url);
      note(targets, key, key, { locale: asset.locale, route: asset.url }, '');
    }
  }

  return { targets, internalAbsolute, crossLocale, nonHttp, linkInstances };
}

/* ---------------------------------------------------------------- probing */

function describeError(error) {
  if (!error) return 'unknown error';
  const cause = error.cause && (error.cause.code || error.cause.message);
  if (cause) return String(cause);
  if (error.name === 'TimeoutError' || /timed out|timeout/i.test(error.message || '')) return 'timeout';
  return String(error.code || error.message || error);
}

async function readSniff(res) {
  const type = String(res.headers.get('content-type') || '');
  if (!/text\/html|application\/xhtml/i.test(type)) {
    try { if (res.body) await res.body.cancel(); } catch (e) { /* already consumed */ }
    return null;
  }
  let text = '';
  try {
    const reader = res.body && res.body.getReader ? res.body.getReader() : null;
    if (reader) {
      const decoder = new TextDecoder('utf-8');
      while (text.length < BODY_SNIFF) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
      }
      try { await reader.cancel(); } catch (e) { /* already closed */ }
    } else if (typeof res.text === 'function') {
      text = (await res.text()).slice(0, BODY_SNIFF);
    }
  } catch (e) {
    return { title: '', text: text.toLowerCase() };
  }
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text);
  return {
    title: titleMatch ? plainText(titleMatch[1]).slice(0, 120) : '',
    text: text.toLowerCase()
  };
}

/* One GET per URL, redirects followed by hand so the chain is evidence.
 * opts.fetch is injectable so the suite can prove the classification without
 * touching the network. */
async function probe(url, options) {
  const opts = options || {};
  const fetchImpl = opts.fetch || fetch;
  const timeout = opts.timeout || DEFAULT_TIMEOUT;
  const maxHops = Number.isFinite(opts.maxHops) ? opts.maxHops : MAX_HOPS;
  const chain = [];
  let current = url;
  const started = Date.now();

  for (let hop = 0; hop <= maxHops; hop += 1) {
    let res;
    try {
      res = await fetchImpl(current, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'user-agent': opts.userAgent || UA, accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeout) : undefined
      });
    } catch (error) {
      return { url, chain, status: null, finalUrl: current, error: describeError(error), ms: Date.now() - started };
    }

    const location = res.headers && res.headers.get ? res.headers.get('location') : null;
    chain.push({ url: current, status: res.status, location: location || null });

    if (res.status >= 300 && res.status < 400 && location) {
      let next;
      try { next = new URL(location, current).href; } catch (e) {
        return { url, chain, status: res.status, finalUrl: current, error: 'unparsable Location: ' + location, ms: Date.now() - started };
      }
      if (hop === maxHops) {
        return { url, chain, status: res.status, finalUrl: next, error: 'more than ' + maxHops + ' redirects', ms: Date.now() - started };
      }
      current = next;
      continue;
    }

    /* A 3xx without Location, or any terminal response. */
    const sniff = res.status >= 200 && res.status < 300 ? await readSniff(res) : null;
    if (!sniff) { try { if (res.body) await res.body.cancel(); } catch (e) { /* consumed */ } }
    return {
      url,
      chain,
      status: res.status,
      finalUrl: current,
      contentType: res.headers && res.headers.get ? res.headers.get('content-type') : null,
      sniff,
      ms: Date.now() - started
    };
  }
  return { url, chain, status: null, finalUrl: current, error: 'redirect loop', ms: Date.now() - started };
}

/* ------------------------------------------------------------ classification */

const SOFT_404 = [
  /page not found/i, /404 not found/i, /this page (?:does not|doesn't) exist/i,
  /sorry,? (?:we )?(?:could not|couldn't|cannot|can't) find/i,
  /الصفحة غير موجودة/, /لم (?:يتم|نتمكن) (?:العثور|من العثور)/
];
const PARKED = [
  /this domain (?:is|may be) for sale/i, /buy this domain/i, /domain (?:is )?parked/i,
  /this domain has expired/i, /hugedomains/i, /sedoparking/i
];
const VIDEO_GONE = [
  /video unavailable/i, /this video (?:isn't|is not) available/i, /private video/i,
  /this video has been removed/i, /playback on other websites has been disabled/i
];

function sniffMarkers(sniff) {
  if (!sniff) return null;
  const text = String(sniff.text || '');
  if (VIDEO_GONE.some(re => re.test(text))) return 'video-gone';
  if (PARKED.some(re => re.test(text))) return 'parked';
  if (SOFT_404.some(re => re.test(text))) return 'soft-404';
  return null;
}

function genericPath(pathname) {
  const p = String(pathname || '/');
  return p === '/' || p === '' || /^\/(index|home|default)\.?[a-z]*$/i.test(p) || /^\/(en|ar)?\/?$/i.test(p);
}

function authPath(pathname) {
  return /(^|\/)(login|log-in|signin|sign-in|auth|authenticate|register|subscribe)(\/|$)/i.test(String(pathname || ''));
}

/* record: { url, insecure, probe } → { verdict, severity, detail, title } */
/* Two hosts belong to one organisation when they share a registrable domain.
 * Two-label suffixes (.gov.sa, .org.sa, .co.uk) need one extra label, or
 * www.socpa.org.sa and cma.org.sa would look like the same organisation. */
const MULTI_PART_SUFFIX = ['gov.sa', 'org.sa', 'com.sa', 'net.sa', 'edu.sa', 'co.uk', 'org.uk', 'com.au', 'co.nz', 'com.br', 'co.in'];
function baseDomain(host) {
  const parts = String(host || '').toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_SUFFIX.indexOf(lastTwo) !== -1) return parts.slice(-3).join('.');
  return lastTwo;
}

function classifyProbe(record) {
  const p = record.probe || {};
  const chain = p.chain || [];
  const finalUrl = p.finalUrl || record.url;
  const status = p.status;
  const moved = targetKey(finalUrl) !== targetKey(record.url);
  const marker = sniffMarkers(p.sniff);
  const pageTitle = p.sniff && p.sniff.title ? p.sniff.title : '';

  if (p.error && status == null) {
    const e = String(p.error);
    if (/ENOTFOUND|EAI_AGAIN|NXDOMAIN/i.test(e)) return { verdict: 'dead', severity: 'major', detail: 'host does not resolve (' + e + ')' };
    if (/CERT|TLS|SSL|UNABLE_TO_VERIFY/i.test(e)) return { verdict: 'dead', severity: 'major', detail: 'TLS/certificate failure (' + e + ')' };
    if (/ECONNREFUSED/i.test(e)) return { verdict: 'dead', severity: 'major', detail: 'connection refused' };
    if (/timeout/i.test(e)) return { verdict: 'unverified', severity: 'info', detail: 'no answer within the check window' };
    return { verdict: 'unverified', severity: 'info', detail: 'request failed (' + e + ')' };
  }

  if (status == null) return { verdict: 'unverified', severity: 'info', detail: 'no HTTP status recorded' };

  if (DEAD_STATUS.has(status)) {
    return { verdict: 'dead', severity: 'major', detail: 'HTTP ' + status + (moved ? ' after redirect to ' + finalUrl : '') };
  }
  if (BLOCKED_STATUS.has(status)) {
    return { verdict: 'blocked', severity: 'info', detail: 'HTTP ' + status + ' — bot protection or a login wall, so this run cannot say whether the target is alive' };
  }
  if (TRANSIENT_STATUS.has(status)) {
    return { verdict: 'unverified', severity: 'info', detail: 'HTTP ' + status + ' — server-side or edge error at check time; not proof of a dead link' };
  }
  if (status >= 500) {
    return { verdict: 'dead', severity: 'major', detail: 'HTTP ' + status + ' — the target failed on its own server' };
  }

  if (marker === 'video-gone') {
    return { verdict: 'wrong-place', severity: 'major', detail: 'HTTP 200 but the page says the video is unavailable' + (pageTitle ? ' (title: "' + pageTitle + '")' : '') };
  }
  if (marker === 'parked') {
    return { verdict: 'wrong-place', severity: 'major', detail: 'HTTP 200 but the domain is parked or expired' + (pageTitle ? ' (title: "' + pageTitle + '")' : '') };
  }
  if (marker === 'soft-404') {
    return { verdict: 'wrong-place', severity: 'major', detail: 'HTTP 200 but the page is a "not found" page' + (pageTitle ? ' (title: "' + pageTitle + '")' : '') };
  }

  if (moved) {
    const from = new URL(record.url);
    const to = new URL(finalUrl);
    const codes = chain.map(h => h.status).filter(s => s >= 300 && s < 400);
    const permanent = codes.includes(301) || codes.includes(308);
    const kind = permanent ? 'permanent' : 'temporary';
    const label = chain.map(h => h.status).join('→');
    if (from.host === to.host && from.protocol === 'http:' && to.protocol === 'https:' && from.pathname === to.pathname) {
      return { verdict: 'redirect', severity: 'info', detail: label + ' ' + kind + ' upgrade to https' };
    }
    if (authPath(to.pathname)) {
      return { verdict: 'wrong-place', severity: 'major', detail: label + ' lands on a login/auth page (' + finalUrl + ')' };
    }
    if (genericPath(to.pathname) && !genericPath(from.pathname)) {
      return { verdict: 'wrong-place', severity: 'major', detail: label + ' ' + kind + ' redirect to the site root (' + finalUrl + ') — the specific resource is gone' };
    }
    // A move between two hosts of one organisation (launch.kpmg.com →
    // assets-launch.kpmg.com) is a CDN or property rename, not a wrong
    // destination: the learner still lands on the document that was named.
    // Only a redirect to a different organisation is reported as wrong place.
    if (baseDomain(hostOf(finalUrl)) !== baseDomain(hostOf(record.url))) {
      return { verdict: 'wrong-place', severity: 'major', detail: label + ' ' + kind + ' redirect to another organisation: ' + hostOf(finalUrl) + ' (' + finalUrl + ')' };
    }
    if (hostOf(finalUrl) !== hostOf(record.url)) {
      return { verdict: 'redirect', severity: 'minor', detail: label + ' ' + kind + ' redirect to another host of the same organisation (' + finalUrl + ')' };
    }
    return { verdict: 'redirect', severity: 'minor', detail: label + ' ' + kind + ' redirect to ' + finalUrl };
  }

  return { verdict: 'ok', severity: null, detail: 'HTTP ' + status + (pageTitle ? ' — "' + pageTitle + '"' : '') };
}

/* ------------------------------------------------------------------ findings */

function sourceLabel(rec) {
  const list = (rec.sources || []).slice(0, 5);
  return list.length ? 'linked from ' + list.join(', ') + ((rec.sources || []).length > list.length ? ', …' : '') : 'linked from the site’s own scripts';
}

function textLabel(rec) {
  const texts = rec.texts ? [...rec.texts].filter(Boolean) : [];
  return texts.length ? ' — link text: "' + texts.slice(0, 3).join('", "') + '"' : '';
}

const IMPACT = {
  dead: 'A learner who follows this link reaches a dead end and has to back out of the page.',
  'wrong-place': 'The link works but goes somewhere other than where it says, so a reference or a video appears broken while looking fine to a link checker.',
  blocked: 'None proven — this run could not see past bot protection or a login wall, so the target is unverified rather than broken.',
  unverified: 'None proven — the target did not answer within the check window.',
  redirect: 'None directly — the target still resolves, but every learner pays the extra hop.',
  insecure: 'A learner on a public network gets the link in clear text before any upgrade, which is where it can be altered.'
};

function findingsFrom(records, options) {
  const opts = options || {};
  const out = [];
  const redirects = new Map();
  const blocked = new Map();
  const unverified = new Map();
  const insecure = new Map();

  for (const rec of records) {
    const cls = classifyProbe(rec);
    const host = hostOf(rec.url);
    if (cls.verdict === 'ok') continue;

    if (cls.verdict === 'dead' || cls.verdict === 'wrong-place') {
      out.push(model.finding({
        area: 'links',
        id: 'links/external-' + cls.verdict,
        severity: cls.severity,
        title: (cls.verdict === 'dead' ? 'Dead external link: ' : 'External link points at the wrong place: ') + rec.url,
        evidence: cls.detail + textLabel(rec) + ' — ' + sourceLabel(rec),
        where: rec.url,
        impact: IMPACT[cls.verdict],
        fix: cls.verdict === 'dead'
          ? 'Replace the target with a live page, or remove the link if the source is gone.'
          : 'Point the link at the resource it names, or drop it if that resource no longer exists.'
      }));
      continue;
    }

    if (cls.verdict === 'redirect') {
      if (!redirects.has(host)) redirects.set(host, { items: [], severity: cls.severity, sources: new Set() });
      const bucket = redirects.get(host);
      bucket.items.push({ url: rec.url, detail: cls.detail, finalUrl: rec.probe.finalUrl });
      if (cls.severity === 'minor') bucket.severity = 'minor';
      for (const s of rec.sources || []) bucket.sources.add(s);
      continue;
    }

    if (cls.verdict === 'blocked' || cls.verdict === 'unverified') {
      const map = cls.verdict === 'blocked' ? blocked : unverified;
      if (!map.has(host)) map.set(host, { items: [], sources: new Set() });
      map.get(host).items.push({ url: rec.url, detail: cls.detail });
      for (const s of rec.sources || []) map.get(host).sources.add(s);
    }
  }

  /* Redirects are aggregated per host: forty "moved to https" lines is noise, one
   * line naming the host and the count is a decision. */
  for (const [host, bucket] of redirects) {
    const examples = bucket.items.slice(0, 3).map(i => i.url + ' → ' + i.finalUrl).join('; ');
    out.push(model.finding({
      area: 'links',
      id: 'links/external-redirect',
      severity: bucket.severity || 'minor',
      title: bucket.items.length + ' external link(s) to ' + host + ' redirect',
      evidence: examples + (bucket.items.length > 3 ? '; …' : '') + ' — linked from ' + [...bucket.sources].slice(0, 4).join(', '),
      where: bucket.items[0].url,
      impact: IMPACT.redirect,
      fix: 'Point the link at the redirect destination so the learner skips the hop.'
    }));
  }

  const summarise = (map, id, title, impact, fix) => {
    for (const [host, bucket] of map) {
      out.push(model.finding({
        area: 'links',
        id,
        severity: 'info',
        title: bucket.items.length + ' external link(s) to ' + host + ' — ' + title,
        evidence: bucket.items.slice(0, 3).map(i => i.url + ': ' + i.detail).join('; ') +
          (bucket.items.length > 3 ? '; …' : '') +
          (bucket.sources.size ? ' — linked from ' + [...bucket.sources].slice(0, 4).join(', ') : ''),
        where: bucket.items[0].url,
        impact,
        fix
      }));
    }
  };

  summarise(blocked, 'links/external-blocked', 'could not be verified (bot protection or login wall)', IMPACT.blocked,
    'Nothing to fix from here; check these by hand in a browser if they matter.');
  summarise(unverified, 'links/external-unverified', 'did not answer within the check window', IMPACT.unverified,
    'Re-check later; a timeout is not evidence of a dead link.');

  for (const rec of records) {
    if (!rec.insecure) continue;
    const host = hostOf(rec.url);
    if (!insecure.has(host)) insecure.set(host, []);
    insecure.get(host).push(rec.url);
  }
  for (const [host, urls] of insecure) {
    out.push(model.finding({
      area: 'links',
      id: 'links/external-insecure',
      severity: 'minor',
      title: urls.length + ' external link(s) to ' + host + ' are http:// and never upgrade',
      evidence: urls.slice(0, 4).join(', ') + (urls.length > 4 ? ', …' : '') + ' — the final URL stayed on http',
      where: urls[0],
      impact: IMPACT.insecure,
      fix: 'Change the href to https:// so the browser never makes the clear-text request.'
    }));
  }

  /* The two trees must send a learner to the same place for the same label. When
   * they do not, one of them is pointing at the wrong place. */
  const byText = new Map();
  for (const rec of records) {
    for (const text of rec.texts || []) {
      const key = String(text).toLowerCase().replace(/\s+/g, ' ').trim();
      if (key.length < 4) continue;
      if (!byText.has(key)) byText.set(key, new Map());
      const perLocale = byText.get(key);
      const locales = rec.locales ? [...rec.locales] : [];
      for (const locale of locales) {
        if (!perLocale.has(locale)) perLocale.set(locale, new Set());
        perLocale.get(locale).add(targetKey(rec.url));
      }
    }
  }
  for (const [text, perLocale] of byText) {
    if (perLocale.size < 2) continue;
    const sets = [...perLocale.values()].map(s => [...s].sort().join('|'));
    if (new Set(sets).size === 1) continue;
    const detail = [...perLocale].map(([locale, set]) => locale + ': ' + [...set].join(', ')).join(' ; ');
    out.push(model.finding({
      area: 'links',
      id: 'links/external-locale-mismatch',
      severity: 'major',
      title: 'Same link label points at different targets in Arabic and English: "' + text.slice(0, 60) + '"',
      evidence: detail,
      where: [...perLocale.values()][0] ? [...[...perLocale.values()][0]][0] : '',
      impact: 'One of the two trees sends the learner to the wrong place for that label, so the same click behaves differently by language.',
      fix: 'Use one target for the label in both trees, or make the labels differ so the difference is intentional.'
    }));
  }

  return out;
}

/* ----------------------------------------------------------------- rendering */

function renderText(report) {
  const lines = [];
  lines.push('external link health — ' + report.generated);
  lines.push('origins: ' + Object.keys(report.origins).map(l => l + '=' + report.origins[l]).join('  '));
  lines.push('routes: ' + report.coverage.routes + ' per locale · link instances: ' + report.counts.linkInstances +
    ' · distinct external targets: ' + report.counts.externalTargets);
  lines.push('probed: ' + report.counts.probed + ' · ok: ' + report.counts.ok + ' · dead: ' + report.counts.dead +
    ' · wrong place: ' + report.counts.wrongPlace + ' · redirect: ' + report.counts.redirect +
    ' · blocked: ' + report.counts.blocked + ' · unverified: ' + report.counts.unverified);
  lines.push('');
  if (!report.findings.length) {
    lines.push('No external link finding.');
    return lines.join('\n') + '\n';
  }
  lines.push('findings: ' + report.findings.length +
    ' (critical ' + report.tally.critical + ', major ' + report.tally.major +
    ', minor ' + report.tally.minor + ', info ' + report.tally.info + ')');
  lines.push('');
  for (const f of report.findings) {
    lines.push('[' + f.severity.toUpperCase() + '] ' + f.title);
    lines.push('  where   : ' + f.where);
    lines.push('  evidence: ' + f.evidence);
    if (f.impact) lines.push('  impact  : ' + f.impact);
    if (f.fix) lines.push('  fix     : ' + f.fix);
    lines.push('');
  }
  return lines.join('\n') + '\n';
}

function renderMarkdown(report) {
  const lines = [];
  lines.push('# External link health — ' + report.generated);
  lines.push('');
  lines.push('| | |');
  lines.push('|---|---|');
  lines.push('| Origins | ' + Object.keys(report.origins).map(l => '`' + report.origins[l] + '`').join(' · ') + ' |');
  lines.push('| Routes crawled | ' + report.coverage.routes + ' per locale |');
  lines.push('| Link instances | ' + report.counts.linkInstances + ' |');
  lines.push('| Distinct external targets | ' + report.counts.externalTargets + ' |');
  lines.push('| Probed | ' + report.counts.probed + ' |');
  lines.push('| OK / dead / wrong place / redirect / blocked / unverified | ' +
    report.counts.ok + ' / ' + report.counts.dead + ' / ' + report.counts.wrongPlace + ' / ' +
    report.counts.redirect + ' / ' + report.counts.blocked + ' / ' + report.counts.unverified + ' |');
  lines.push('');
  if (!report.findings.length) { lines.push('No external link finding.'); return lines.join('\n'); }
  lines.push('Findings: **' + report.findings.length + '** (critical ' + report.tally.critical + ', major ' +
    report.tally.major + ', minor ' + report.tally.minor + ', info ' + report.tally.info + ')');
  lines.push('');
  for (const f of report.findings) {
    lines.push('## [' + f.severity.toUpperCase() + '] ' + f.title);
    lines.push('');
    lines.push('- **where**: ' + f.where);
    lines.push('- **evidence**: ' + f.evidence);
    if (f.impact) lines.push('- **impact**: ' + f.impact);
    if (f.fix) lines.push('- **fix**: ' + f.fix);
    lines.push('');
  }
  return lines.join('\n');
}

/* ---------------------------------------------------------------------- main */

function parseArgs(argv) {
  const opts = {
    json: null, md: null, routes: null, sitemap: true, limit: 0,
    timeout: DEFAULT_TIMEOUT, concurrency: 5, quiet: false, assets: true
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--json') opts.json = next();
    else if (a === '--md') opts.md = next();
    else if (a === '--routes') { opts.routes = String(next() || '').split(',').map(s => s.trim()).filter(Boolean); opts.sitemap = false; }
    else if (a === '--limit') opts.limit = Number(next()) || 0;
    else if (a === '--timeout') opts.timeout = Number(next()) || DEFAULT_TIMEOUT;
    else if (a === '--concurrency') opts.concurrency = Math.max(1, Number(next()) || 5);
    else if (a === '--no-assets') opts.assets = false;
    else if (a === '--quiet') opts.quiet = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else throw new Error('unknown argument: ' + a);
  }
  return opts;
}

async function mapLimit(items, limit, worker) {
  const out = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return out;
}

async function fetchPages(routes, origins, opts, log) {
  const jobs = [];
  for (const locale of Object.keys(origins)) for (const route of routes) jobs.push({ locale, route });
  return mapLimit(jobs, 8, async job => {
    const url = origins[job.locale] + job.route;
    try {
      const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': UA } });
      const html = res.ok ? await res.text() : '';
      if (!res.ok) log('  ! ' + url + ' — HTTP ' + res.status);
      return { locale: job.locale, route: job.route, url, html, status: res.status };
    } catch (error) {
      log('  ! ' + url + ' — ' + describeError(error));
      return { locale: job.locale, route: job.route, url, html: '', status: null };
    }
  });
}

async function fetchAssets(pages, origins, opts, log) {
  if (!opts.assets) return [];
  const seen = new Set();
  const jobs = [];
  for (const page of pages) {
    if (!page.html) continue;
    const re = /<script\b[^>]*\bsrc\s*=\s*("([^"]+)"|'([^']+)')/gi;
    let m;
    while ((m = re.exec(page.html)) !== null) {
      const src = m[2] || m[3];
      if (!src || !src.startsWith('/')) continue;      // never fetch a third-party CDN
      const url = origins[page.locale] + src;
      if (seen.has(url)) continue;
      seen.add(url);
      jobs.push({ locale: page.locale, url });
    }
  }
  const capped = jobs.slice(0, 40);
  return mapLimit(capped, 5, async job => {
    try {
      const res = await fetch(job.url, { redirect: 'follow', headers: { 'user-agent': UA } });
      if (!res.ok) return { locale: job.locale, url: job.url, text: '' };
      return { locale: job.locale, url: job.url, text: await res.text() };
    } catch (error) {
      log('  ! ' + job.url + ' — ' + describeError(error));
      return { locale: job.locale, url: job.url, text: '' };
    }
  });
}

async function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (error) { console.error(error.message); return 2; }
  if (opts.help) {
    console.log('node tools/audit-external-links.js [--json f] [--md f] [--routes a,b] [--limit n] [--timeout ms] [--concurrency n] [--no-assets]');
    console.log('\nCollects every external target the live site ships and probes each once with GET. Never submits anything.');
    return 0;
  }

  const log = opts.quiet ? () => {} : msg => console.error(msg);
  const started = Date.now();

  let routes = opts.routes;
  let coverage = { mode: 'list', routes: (opts.routes || []).length };
  if (opts.sitemap) {
    log('discovering routes from both live sitemaps…');
    const found = await discoverRoutes(ORIGINS, { log });
    routes = found.routes;
    coverage = { mode: 'sitemap', routes: routes.length, fromSitemap: found.discovered, errors: found.errors };
    for (const error of found.errors) log('  ! sitemap ' + error.locale + ': ' + error.reason);
  }
  if (!routes.length) { console.error('no routes to crawl'); return 2; }

  log('fetching ' + routes.length + ' route(s) x ' + Object.keys(ORIGINS).length + ' locales…');
  const pages = await fetchPages(routes, ORIGINS, opts, log);
  const assets = await fetchAssets(pages, ORIGINS, opts, log);

  const collected = collectTargets(pages, ORIGINS, { assets });
  let targets = [...collected.targets.values()];
  log('collected ' + collected.linkInstances + ' link instance(s) → ' + targets.length + ' distinct external target(s)');
  if (opts.limit > 0) targets = targets.slice(0, opts.limit);

  log('probing ' + targets.length + ' target(s) with GET, ' + opts.concurrency + ' at a time…');
  const records = await mapLimit(targets, opts.concurrency, async target => {
    const result = await probe(target.url, { timeout: opts.timeout });
    return Object.assign({}, target, { probe: result, insecure: target.insecure || /^http:/i.test(result.finalUrl || '') });
  });

  const counts = {
    linkInstances: collected.linkInstances,
    externalTargets: targets.length,
    internalAbsolute: collected.internalAbsolute.size,
    crossLocale: collected.crossLocale.size,
    nonHttp: collected.nonHttp,
    probed: records.length,
    ok: 0, dead: 0, wrongPlace: 0, redirect: 0, blocked: 0, unverified: 0
  };
  for (const rec of records) {
    const verdict = classifyProbe(rec).verdict;
    if (verdict === 'ok') counts.ok += 1;
    else if (verdict === 'dead') counts.dead += 1;
    else if (verdict === 'wrong-place') counts.wrongPlace += 1;
    else if (verdict === 'redirect') counts.redirect += 1;
    else if (verdict === 'blocked') counts.blocked += 1;
    else counts.unverified += 1;
  }

  const findings = model.rank(findingsFrom(records));
  const report = {
    generated: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
    origins: ORIGINS,
    coverage,
    counts,
    tally: model.tally(findings),
    findings,
    records: records.map(r => ({
      url: r.url,
      insecure: r.insecure,
      sources: r.sources,
      locales: [...(r.locales || [])],
      verdict: classifyProbe(r).verdict,
      detail: classifyProbe(r).detail,
      finalUrl: r.probe.finalUrl,
      status: r.probe.status,
      chain: r.probe.chain
    })),
    durationMs: Date.now() - started
  };

  if (opts.json) {
    fs.mkdirSync(path.dirname(path.resolve(opts.json)), { recursive: true });
    fs.writeFileSync(opts.json, JSON.stringify(report, null, 2));
  }
  if (opts.md) {
    fs.mkdirSync(path.dirname(path.resolve(opts.md)), { recursive: true });
    fs.writeFileSync(opts.md, renderMarkdown(report) + '\n');
  }

  process.stdout.write(renderText(report));
  return 0;
}

if (require.main === module) {
  main()
    .then(code => process.exit(code))
    .catch(error => { console.error('audit-external-links failed: ' + (error && error.stack ? error.stack : error)); process.exit(2); });
}

module.exports = {
  decodeEntities, plainText, attrValue, extractLinks, extractUrlsFromJs,
  targetKey, hostOf, baseDomain, classifyLink, collectTargets,
  describeError, probe, classifyProbe, sniffMarkers, findingsFrom,
  renderText, renderMarkdown, parseArgs, mapLimit, main, UA, DEFAULT_TIMEOUT
};
