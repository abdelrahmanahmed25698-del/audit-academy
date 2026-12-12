#!/usr/bin/env node
/*
  tools/seo.js — SEO head normaliser and checker for the bilingual academy.

  Why this exists
  ---------------
  The two locales live on two separate origins, so every page must state three
  things consistently: its own canonical URL, the alternates for the other
  locale, and social metadata. Those were maintained by hand per page and drifted
  (missing og:image, og:url pointing at a retired origin, sitemaps listing a
  different origin than the canonical tags). This tool owns the whole head block
  from one source of truth so a page can no longer disagree with itself.

  Usage
  -----
    node tools/seo.js --check            # validate the tree, exit 1 on errors
    node tools/seo.js --check --json     # machine-readable report
    node tools/seo.js --write            # rewrite heads, sitemaps, robots.txt
    node tools/seo.js --write --dir=/path/to/tree

  `--write` is idempotent: a second run produces byte-identical files. Inline
  JSON-LD changes alter the CSP hashes, so run `node tests/generate-csp.js`
  afterwards.
*/
'use strict';

const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------- source of truth
// The origins the live pages already canonicalise to. Changing a domain means
// changing it here and re-running --write, never editing 64 pages by hand.
const ORIGINS = {
  en: 'https://auditdose-en.pages.dev',
  ar: 'https://auditdose.pages.dev'
};
// Origins that must never appear again. They are the previous deployment targets,
// and each maps to the locale it actually served — an English page linking to the
// Arabic site must land on the Arabic origin, not on its own.
const STALE_ORIGINS = [
  'https://audit-academy-en.pages.dev',
  'https://abdelrahman-audit-academy.pages.dev'
];
const STALE_MAP = {
  'https://audit-academy-en.pages.dev': 'https://auditdose-en.pages.dev',
  'https://abdelrahman-audit-academy.pages.dev': 'https://auditdose.pages.dev'
};
const OG_IMAGE = '/media/og-1200x630.webp';
const SITE_NAME = { en: 'Audit & Accounting Academy', ar: 'جرعة مراجعة' };
const OG_LOCALE = { en: 'en_US', ar: 'ar_SA' };
const OG_IMAGE_ALT = {
  en: 'Audit & Accounting Academy — a platform for learning audit and accounting',
  ar: 'جرعة مراجعة — منصة لتعلّم المراجعة والمحاسبة'
};
const PERSON = {
  en: { name: 'Abdelrahman Ahmed Mahmoud', jobTitle: 'Senior External Auditor' },
  ar: { name: 'عبد الرحمن أحمد محمود', jobTitle: 'مراجع خارجي أول' }
};
const LASTMOD = '2026-12-12'; // bump when page content changes
const DESC_MIN = 70;
const DESC_MAX = 160;
const DESC_HARD_MIN = 40;
const DESC_HARD_MAX = 300;

const LANGS = ['en', 'ar'];
const other = loc => (loc === 'en' ? 'ar' : 'en');
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = text => String(text).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function urlFor(loc, route) { return ORIGINS[loc] + route; }
function ogImageUrl(loc) { return ORIGINS[loc] + OG_IMAGE; }

// ---------------------------------------------------------------- route discovery
// The real routes are whatever the tree actually serves: a directory with an
// index.html, or a top-level .html file (404 is not a route).
function discoverRoutes(root, loc) {
  const dir = path.join(root, loc);
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && fs.existsSync(path.join(dir, entry.name, 'index.html'))) out.push('/' + entry.name + '/');
    // A top-level index.html is the locale root, not a page called "/index".
    else if (entry.isFile() && entry.name === 'index.html') out.push('/');
    // 404.html is the error page and offline.html is the noindex PWA fallback:
    // both are served but neither is a route a search engine should index.
    else if (entry.isFile() && entry.name.endsWith('.html') && entry.name !== '404.html' && entry.name !== 'offline.html') out.push('/' + entry.name.replace(/\.html$/, ''));
  }
  return out.sort();
}

function pagePath(root, loc, route) {
  if (route === '/' || route === '') return path.join(root, loc, 'index.html');
  if (route.endsWith('/')) return path.join(root, loc, route.slice(1), 'index.html');
  return path.join(root, loc, route.slice(1) + '.html');
}

// ---------------------------------------------------------------- head parsing
const TAG_RE = /<(?:meta|link|title)\b[^>]*>/gi;
function attrOf(tag, name) {
  const m = tag.match(new RegExp(name + '\\s*=\\s*"([^"]*)"', 'i')) || tag.match(new RegExp(name + "\\s*=\\s*'([^']*)'", 'i'));
  return m ? m[1] : null;
}

function parseHead(html) {
  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  const head = headMatch ? headMatch[1] : '';
  const out = { title: null, titleRaw: null, desc: null, canonical: [], hreflang: [], og: {}, tw: {}, ld: [], ldRaw: [], htmlLang: null, htmlDir: null, head };
  const htmlTag = html.match(/<html\b([^>]*)>/i);
  if (htmlTag) { out.htmlLang = attrOf(htmlTag[1], 'lang'); out.htmlDir = attrOf(htmlTag[1], 'dir'); }
  const title = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (title) { out.titleRaw = title[1].trim(); out.title = unesc(out.titleRaw); }
  for (const tag of head.match(TAG_RE) || []) {
    if (/^<link/i.test(tag)) {
      const rel = (attrOf(tag, 'rel') || '').toLowerCase();
      if (rel === 'canonical') out.canonical.push(attrOf(tag, 'href'));
      else if (rel === 'alternate' && attrOf(tag, 'hreflang')) out.hreflang.push([attrOf(tag, 'hreflang').toLowerCase(), attrOf(tag, 'href')]);
      continue;
    }
    if (/^<title/i.test(tag)) continue;
    const name = (attrOf(tag, 'name') || '').toLowerCase();
    const prop = (attrOf(tag, 'property') || '').toLowerCase();
    const content = attrOf(tag, 'content');
    if (name === 'description') out.desc = unesc(content || '');
    if (prop.startsWith('og:')) out.og[prop] = unesc(content || '');
    if (name.startsWith('twitter:')) out.tw[name] = unesc(content || '');
  }
  const ldRe = /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = ldRe.exec(head))) {
    out.ldRaw.push(m[1]);
    try { out.ld.push(JSON.parse(m[1].trim())); }
    catch (error) { out.ld.push({ __parse_error: String(error.message).slice(0, 120) }); }
  }
  return out;
}

// ---------------------------------------------------------------- generation
function jsonLd(loc) {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: SITE_NAME[loc], url: urlFor(loc, '/'), inLanguage: loc },
      { '@type': 'Person', name: PERSON[loc].name, alternateName: loc === 'en' ? PERSON.ar.name : PERSON.en.name, jobTitle: PERSON[loc].jobTitle, url: urlFor(loc, '/'), image: ORIGINS[loc] + '/media/founder.jpg', sameAs: ['https://www.linkedin.com/in/abdelrahmanahmedseniorexternalauditor'] }
    ]
  };
  return JSON.stringify(graph);
}

// x-default is the page a search engine shows when it cannot match the user's
// language. The Arabic site is the primary audience, so it is the default from
// both sides; deriving it from "the other locale" made the two trees disagree.
const X_DEFAULT = 'ar';

function headBlock(loc, route, title, desc) {
  const self = urlFor(loc, route);
  const t = esc(title || '');
  const d = esc(desc || '');
  const parts = [
    `<link rel="canonical" href="${self}">`,
    `<link rel="alternate" hreflang="en" href="${urlFor('en', route)}">`,
    `<link rel="alternate" hreflang="ar" href="${urlFor('ar', route)}">`,
    `<link rel="alternate" hreflang="x-default" href="${urlFor(X_DEFAULT, route)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${esc(SITE_NAME[loc])}">`,
    `<meta property="og:locale" content="${OG_LOCALE[loc]}">`,
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${self}">`,
    `<meta property="og:image" content="${ogImageUrl(loc)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(OG_IMAGE_ALT[loc])}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta name="twitter:image" content="${ogImageUrl(loc)}">`
  ];
  return parts.join('');
}

// Tags this tool owns. Anything else in the head is left exactly as it was.
const OWNED_TAGS = [
  /<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>/gi,
  /<link\b[^>]*\brel\s*=\s*["']alternate["'][^>]*\bhreflang\s*=\s*["'][^"']*["'][^>]*>/gi,
  /<link\b[^>]*\bhreflang\s*=\s*["'][^"']*["'][^>]*\brel\s*=\s*["']alternate["'][^>]*>/gi,
  /<meta\b[^>]*\bproperty\s*=\s*["']og:[^"']*["'][^>]*>/gi,
  /<meta\b[^>]*\bname\s*=\s*["']twitter:[^"']*["'][^>]*>/gi
];

function normalisePage(html, loc, route) {
  const headMatch = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  if (!headMatch) throw new Error('no <head> in ' + loc + route);
  // Retired origins are corrected across the whole document, not just the head:
  // body links point cross-locale, and a dead host there is just as broken.
  let doc = html;
  for (const stale of STALE_ORIGINS) doc = doc.split(stale).join(STALE_MAP[stale]);
  const corrected = doc.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  if (!corrected) throw new Error('no <head> in ' + loc + route);
  const headMatchNow = corrected;
  let inner = headMatchNow[1];
  for (const re of OWNED_TAGS) inner = inner.replace(re, '');
  inner = inner.replace(/[ \t]+\n/g, '\n');
  const parsed = parseHead(doc);
  const title = parsed.title || '';
  const desc = parsed.desc || '';
  // The graph is inserted *before* the block so a first run and a second run
  // produce the same byte order; otherwise --write would need two passes.
  const hasGraph = parsed.ld.some(node => node && node['@graph']);
  const graph = hasGraph ? '' : `<script type="application/ld+json">${jsonLd(loc)}</script>`;
  const block = graph + headBlock(loc, route, title, desc);
  const newInner = inner.replace(/\s*$/, '') + block;
  return doc.replace(headMatchNow[0], headMatchNow[0].replace(headMatchNow[1], newInner));
}

function buildSitemap(loc, routes) {
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
  const ordered = ['/'].concat(routes.filter(route => route !== '/'));
  for (const route of ordered) {
    lines.push(`  <url><loc>${urlFor(loc, route)}</loc><lastmod>${LASTMOD}</lastmod>` +
      `<xhtml:link rel="alternate" hreflang="en" href="${urlFor('en', route)}"/>` +
      `<xhtml:link rel="alternate" hreflang="ar" href="${urlFor('ar', route)}"/>` +
      `<xhtml:link rel="alternate" hreflang="x-default" href="${urlFor(X_DEFAULT, route)}"/></url>`);
  }
  lines.push('</urlset>');
  return lines.join('\n') + '\n';
}

function buildRobots(loc) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${ORIGINS[loc]}/sitemap.xml\n`;
}

// ---------------------------------------------------------------- checking
function checkPage(html, loc, route) {
  const errors = [];
  const warnings = [];
  const p = parseHead(html);
  const self = urlFor(loc, route);
  const alt = urlFor(other(loc), route);

  if (!p.title) errors.push('missing <title>');
  if (!p.desc) errors.push('missing meta description');
  else if (p.desc.length < DESC_HARD_MIN || p.desc.length > DESC_HARD_MAX) errors.push(`description length ${p.desc.length} outside ${DESC_HARD_MIN}-${DESC_HARD_MAX}`);
  else if (p.desc.length < DESC_MIN || p.desc.length > DESC_MAX) warnings.push(`description length ${p.desc.length} outside ${DESC_MIN}-${DESC_MAX}`);

  if (p.canonical.length === 0) errors.push('missing canonical');
  else if (p.canonical.length > 1) errors.push(`${p.canonical.length} canonical tags`);
  else if (p.canonical[0] !== self) errors.push(`canonical is ${p.canonical[0]}, expected ${self}`);

  for (const stale of STALE_ORIGINS) if (p.head.includes(stale)) errors.push('retired origin in head: ' + stale);

  const codes = p.hreflang.map(pair => pair[0]);
  for (const code of ['en', 'ar', 'x-default']) if (!codes.includes(code)) errors.push('missing hreflang ' + code);
  for (const code of codes) if (!['en', 'ar', 'x-default'].includes(code)) errors.push('unexpected hreflang ' + code);
  if (codes.length !== new Set(codes).size) errors.push('duplicate hreflang codes');
  const hl = Object.fromEntries(p.hreflang);
  if (hl.en && hl.en !== urlFor('en', route)) errors.push(`hreflang en is ${hl.en}, expected ${urlFor('en', route)}`);
  if (hl.ar && hl.ar !== urlFor('ar', route)) errors.push(`hreflang ar is ${hl.ar}, expected ${urlFor('ar', route)}`);
  if (hl['x-default'] && hl['x-default'] !== urlFor(X_DEFAULT, route)) errors.push(`hreflang x-default is ${hl['x-default']}, expected ${urlFor(X_DEFAULT, route)}`);
  // Self-reference: the page's own language must point back at its canonical.
  if (hl[loc] && p.canonical[0] && hl[loc] !== p.canonical[0]) errors.push('hreflang self-reference does not match canonical');

  const ogNeeded = ['og:title', 'og:description', 'og:type', 'og:url', 'og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'og:site_name', 'og:locale'];
  for (const key of ogNeeded) if (!p.og[key]) errors.push('missing ' + key);
  if (p.og['og:url'] && p.og['og:url'] !== self) errors.push(`og:url is ${p.og['og:url']}, expected ${self}`);
  if (p.og['og:title'] && p.title && p.og['og:title'] !== p.title) errors.push('og:title differs from <title>');
  if (p.og['og:description'] && p.desc && p.og['og:description'] !== p.desc) errors.push('og:description differs from meta description');
  if (p.og['og:image'] && p.og['og:image'] !== ogImageUrl(loc)) errors.push(`og:image is ${p.og['og:image']}, expected ${ogImageUrl(loc)}`);
  if (p.og['og:image:width'] && p.og['og:image:width'] !== '1200') errors.push('og:image:width must be 1200');
  if (p.og['og:image:height'] && p.og['og:image:height'] !== '630') errors.push('og:image:height must be 630');

  for (const key of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) if (!p.tw[key]) errors.push('missing ' + key);
  if (p.tw['twitter:card'] && p.tw['twitter:card'] !== 'summary_large_image') errors.push('twitter:card must be summary_large_image');

  if (p.ld.length === 0) errors.push('missing JSON-LD');
  for (const node of p.ld) if (node && node.__parse_error) errors.push('JSON-LD parse error: ' + node.__parse_error);
  const graph = p.ld.find(node => node && node['@graph']);
  if (p.ld.length && !graph) errors.push('JSON-LD has no @graph');
  if (graph) {
    const types = (graph['@graph'] || []).map(node => node && node['@type']);
    for (const need of ['WebSite', 'Person']) if (!types.includes(need)) errors.push('JSON-LD missing ' + need);
  }
  for (const raw of p.ldRaw) for (const stale of STALE_ORIGINS) if (raw.includes(stale)) errors.push('JSON-LD points at retired origin: ' + stale);

  if ((p.htmlLang || '').toLowerCase() !== loc) errors.push('html lang is ' + p.htmlLang);
  if (p.htmlDir !== (loc === 'en' ? 'ltr' : 'rtl')) errors.push('html dir is ' + p.htmlDir);
  return { errors, warnings };
}

function checkSitemap(xml, loc, routes) {
  const errors = [];
  const locs = (xml.match(/<loc>([^<]*)<\/loc>/g) || []).map(tag => tag.replace(/<\/?loc>/g, ''));
  const expected = ['/'].concat(routes.filter(route => route !== '/')).map(route => urlFor(loc, route));
  for (const url of expected) if (!locs.includes(url)) errors.push('sitemap missing ' + url);
  for (const url of locs) if (!expected.includes(url)) errors.push('sitemap lists non-existent route ' + url);
  const dupes = locs.filter((url, i) => locs.indexOf(url) !== i);
  if (dupes.length) errors.push('sitemap duplicates: ' + [...new Set(dupes)].join(', '));
  // Every entry must carry the same three alternates the page head declares.
  const entries = xml.split('<url>').slice(1);
  for (const entry of entries) {
    const self = (entry.match(/<loc>([^<]*)<\/loc>/) || [])[1] || '?';
    for (const code of ['en', 'ar', 'x-default']) {
      const re = new RegExp('hreflang="' + code + '" href="([^"]*)"');
      if (!re.test(entry)) errors.push('sitemap entry without hreflang ' + code + ': ' + self);
    }
    for (const stale of STALE_ORIGINS) if (entry.includes(stale)) errors.push('sitemap entry uses retired origin: ' + self);
  }
  return { errors, locs };
}

function checkRobots(text, loc) {
  const errors = [];
  const want = `Sitemap: ${ORIGINS[loc]}/sitemap.xml`;
  if (!text.includes(want)) errors.push('robots.txt missing "' + want + '"');
  for (const stale of STALE_ORIGINS) if (text.includes(stale)) errors.push('robots.txt points at retired origin: ' + stale);
  return { errors };
}

function audit(root) {
  const report = { errors: [], warnings: [], routes: {}, pages: 0 };
  const titles = new Map();
  const descriptions = new Map();
  for (const loc of LANGS) {
    const routes = discoverRoutes(root, loc);
    report.routes[loc] = routes;
    if (!routes.length) report.errors.push(`no routes found for ${loc} under ${root}`);
    for (const route of routes) {
      const file = pagePath(root, loc, route);
      if (!fs.existsSync(file)) { report.errors.push(`${loc} ${route}: file missing at ${file}`); continue; }
      const html = fs.readFileSync(file, 'utf8');
      const { errors, warnings } = checkPage(html, loc, route);
      report.pages++;
      for (const error of errors) report.errors.push(`${loc} ${route}: ${error}`);
      for (const warning of warnings) report.warnings.push(`${loc} ${route}: ${warning}`);
      const parsed = parseHead(html);
      if (parsed.title) {
        const key = parsed.title.toLowerCase();
        if (titles.has(key)) report.errors.push(`duplicate title "${parsed.title}" on ${titles.get(key)} and ${loc} ${route}`);
        else titles.set(key, `${loc} ${route}`);
      }
      if (parsed.desc) {
        const key = parsed.desc.toLowerCase();
        if (descriptions.has(key)) report.warnings.push(`duplicate description on ${descriptions.get(key)} and ${loc} ${route}`);
        else descriptions.set(key, `${loc} ${route}`);
      }
    }
    const sitemapFile = path.join(root, loc, 'sitemap.xml');
    if (!fs.existsSync(sitemapFile)) report.errors.push(`${loc}: sitemap.xml missing`);
    else {
      const { errors } = checkSitemap(fs.readFileSync(sitemapFile, 'utf8'), loc, routes);
      for (const error of errors) report.errors.push(`${loc} sitemap: ${error}`);
    }
    const robotsFile = path.join(root, loc, 'robots.txt');
    if (!fs.existsSync(robotsFile)) report.errors.push(`${loc}: robots.txt missing`);
    else for (const error of checkRobots(fs.readFileSync(robotsFile, 'utf8'), loc).errors) report.errors.push(`${loc} robots: ${error}`);
  }
  return report;
}

function writeAll(root) {
  const changed = [];
  for (const loc of LANGS) {
    const routes = discoverRoutes(root, loc);
    for (const route of routes) {
      const file = pagePath(root, loc, route);
      if (!fs.existsSync(file)) continue;
      const before = fs.readFileSync(file, 'utf8');
      const after = normalisePage(before, loc, route);
      if (after !== before) { fs.writeFileSync(file, after); changed.push(`${loc}${route}`); }
    }
    const sitemapFile = path.join(root, loc, 'sitemap.xml');
    const sitemap = buildSitemap(loc, routes);
    if (!fs.existsSync(sitemapFile) || fs.readFileSync(sitemapFile, 'utf8') !== sitemap) { fs.writeFileSync(sitemapFile, sitemap); changed.push(`${loc}/sitemap.xml`); }
    const robotsFile = path.join(root, loc, 'robots.txt');
    const robots = buildRobots(loc);
    if (!fs.existsSync(robotsFile) || fs.readFileSync(robotsFile, 'utf8') !== robots) { fs.writeFileSync(robotsFile, robots); changed.push(`${loc}/robots.txt`); }
  }
  return changed;
}

module.exports = { ORIGINS, STALE_ORIGINS, STALE_MAP, OG_IMAGE, LASTMOD, X_DEFAULT, DESC_MIN, DESC_MAX, discoverRoutes, pagePath, parseHead, normalisePage, headBlock, buildSitemap, buildRobots, checkPage, checkSitemap, checkRobots, audit, writeAll, urlFor };

if (require.main === module) {
  const args = process.argv.slice(2);
  const root = (args.find(a => a.startsWith('--dir=')) || '--dir=').slice(6) || path.resolve(__dirname, '..');
  const asJson = args.includes('--json');
  if (args.includes('--write')) {
    const changed = writeAll(root);
    console.log(changed.length ? 'rewrote ' + changed.length + ' files:\n  ' + changed.join('\n  ') : 'nothing to change');
  } else {
    const report = audit(root);
    if (asJson) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`pages checked: ${report.pages}`);
      for (const loc of LANGS) console.log(`  ${loc}: ${report.routes[loc].length} routes`);
      console.log(`errors: ${report.errors.length}`);
      for (const error of report.errors) console.log('  ERROR ' + error);
      console.log(`warnings: ${report.warnings.length}`);
      for (const warning of report.warnings) console.log('  WARN  ' + warning);
    }
    if (report.errors.length) process.exitCode = 1;
  }
}
