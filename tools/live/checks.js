'use strict';
/*
 * The eleven checks, expressed as pure functions over collected evidence.
 *
 * Two families live here:
 *
 *   DOM checks  (links, controls, counts) run over page snapshots that
 *               tools/audit-live.js collected from the live origins with a real
 *               browser. They are pure so the tests can feed a synthetic
 *               snapshot with a known defect and prove the rule fires, and a
 *               clean snapshot and prove it stays quiet.
 *
 *   Adapters    (contrast, perf, l10n, parity, questions, videos, standards,
 *               glossary) read the JSON the existing single-purpose tools
 *               already emit and translate it into the shared finding shape.
 *               They deliberately accept several shapes per tool: these tools
 *               predate this package, and an adapter that throws on a slightly
 *               different payload would hide findings rather than report them.
 *
 * Nothing here performs I/O.
 */

const { finding, mapSeverity } = require('./model');

/* ------------------------------------------------------------------ helpers */

const INTERNAL_PROTOCOL = /^(mailto:|tel:|javascript:|data:|sms:|blob:)/i;

function hostOf(url) {
  try { return new URL(url).host; } catch (e) { return null; }
}

function pathOf(url) {
  try { return new URL(url).pathname; } catch (e) { return null; }
}

/* The site's router is hash based: `#route/anchor` and `/page/#anchor` are both
 * real links, and a link is dead when the route never renders or the anchor is
 * not in the rendered DOM. Route ids map to paths by appending a slash, with
 * `home` being the root. */
function routeIdToPath(id) {
  if (!id || id === 'home' || id === '/') return '/';
  return '/' + id.replace(/^\/+|\/+$/g, '') + '/';
}

function splitHashTarget(href) {
  const raw = href.slice(1);
  if (!raw) return { routeId: null, anchor: null };
  const cut = raw.indexOf('/');
  if (cut === -1) return { routeId: raw, anchor: null };
  return { routeId: raw.slice(0, cut), anchor: raw.slice(cut + 1) || null };
}

function normalisePath(pathname) {
  if (!pathname) return '/';
  /* A route path is not its query string or its fragment: /learn/?topic=x#y
   * and /learn/ are the same page. Strip both before normalising the trailing
   * slash, otherwise a query string makes a live route look like a distinct
   * target and the anchor comparison pairs the wrong page. */
  let p = String(pathname).split('#')[0].split('?')[0];
  if (!p) return '/';
  if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += '/';
  if (p.endsWith('index.html')) p = p.slice(0, -'index.html'.length);
  return p || '/';
}

/* ------------------------------------------------------------- link integrity */

/*
 * Every internal link on every visited page is resolved against the pages we
 * actually rendered. Three outcomes:
 *
 *   dead route   the target route returns 404/410           -> critical
 *   dead anchor  the route exists, the anchor is not in it  -> major
 *   unmeasured   the route exists but was not visited here  -> info
 *   unverified   not visited, and no status was obtained    -> info
 *
 * A route is only called dead when something proved it: either we rendered the
 * page and the anchor was absent, or a request came back 404. "Not in the list
 * of routes I happened to crawl" is not evidence of absence — treating it as
 * such produced 354 false criticals on the first run of this tool and would have
 * buried the real findings.
 *
 * External links are counted, never fetched: probing a third-party host from an
 * audit is not ours to do, and a HEAD request against someone else's site is a
 * poor way to spend the user's allowance.
 */
function linkFindings(snapshots, options) {
  const opts = options || {};
  const out = [];
  const byPath = new Map();
  for (const snap of snapshots) {
    byPath.set(normalisePath(snap.route), new Set(snap.ids || []));
  }
  const visited = new Set(byPath.keys());
  const status = opts.status || new Map();   // "locale|path" -> HTTP status, supplied by the caller

  const dead = new Map();      // key -> {locale, path, anchor, sources[]}
  const unmeasured = new Map();
  const unverified = new Map();
  let external = 0;
  let checked = 0;

  const statusOf = (locale, p) => status.get(locale + '|' + p) || status.get('*|' + p) || null;
  const remember = (map, key, rec, source) => {
    if (!map.has(key)) map.set(key, rec);
    const stored = map.get(key);
    if (stored.sources.length < 5) stored.sources.push(source);
  };

  for (const snap of snapshots) {
    const ownHost = hostOf(snap.url);
    for (const link of snap.links || []) {
      const href = String(link.href || '').trim();
      if (!href || INTERNAL_PROTOCOL.test(href)) continue;

      let targetPath = null;
      let anchor = null;

      if (href.startsWith('#')) {
        const t = splitHashTarget(href);
        if (!t.routeId) continue;                       // "#" is the current page
        /* `#x` with no slash is either a same-page anchor or a hash route. When
         * the current page renders that id it is an anchor, and a link to an id
         * that is present is not a finding. */
        const ownIds = byPath.get(normalisePath(snap.route)) || new Set();
        if (!t.anchor && ownIds.has(t.routeId)) continue;
        targetPath = routeIdToPath(t.routeId);
        anchor = t.anchor;
      } else if (href.startsWith('/')) {
        const hashAt = href.indexOf('#');
        const rawPath = hashAt === -1 ? href : href.slice(0, hashAt);
        anchor = hashAt === -1 ? null : href.slice(hashAt + 1) || null;
        targetPath = normalisePath(rawPath.split('?')[0]);   // a query string is not part of the route
      } else if (/^https?:\/\//i.test(href)) {
        const host = hostOf(href);
        if (host !== ownHost) { external += 1; continue; }
        const hashAt = href.indexOf('#');
        targetPath = normalisePath(pathOf(href));
        anchor = hashAt === -1 ? null : href.slice(hashAt + 1) || null;
      } else {
        continue;                                        // relative links are not used here
      }

      checked += 1;
      if (!visited.has(targetPath)) {
        const code = statusOf(snap.locale, targetPath);
        const known = !!(opts.knownRoutes && opts.knownRoutes.has(targetPath));
        const key = snap.locale + '|' + targetPath;
        if (code === 404 || code === 410) {
          remember(dead, key + '|' + (anchor || ''), { locale: snap.locale, path: targetPath, anchor, code, sources: [] }, snap.route);
        } else if (known || (code && code < 400)) {
          remember(unmeasured, key, { locale: snap.locale, path: targetPath, sources: [] }, snap.route);
        } else {
          remember(unverified, key, { locale: snap.locale, path: targetPath, sources: [] }, snap.route);
        }
        continue;
      }

      if (!anchor) continue;
      const ids = byPath.get(targetPath);
      if (!ids || !ids.has(anchor)) {
        const key = snap.locale + '|' + targetPath + '|' + anchor;
        /* Anchors are rendered by JS after the hash arrives, so the landing DOM
         * without the hash is not proof a deep link is dead. The caller can
         * (a) collect candidates through onMissingAnchor and (b) exclude the
         * ones that resolve when opened with the hash (resolvedAnchors) or
         * could not be verified (unverifiedAnchors). `hash` is the FULL hash
         * the learner's browser would receive — a hash route such as
         * `#revenuedesk/rev-R03` only renders its target when the route prefix
         * travels with the anchor. */
        const hashTarget = href.startsWith('#') ? href.slice(1) : (anchor || '');
        if (opts.onMissingAnchor) opts.onMissingAnchor({ locale: snap.locale, path: targetPath, anchor, hash: hashTarget });
        if (opts.resolvedAnchors && opts.resolvedAnchors.has(key)) continue;
        if (opts.unverifiedAnchors && opts.unverifiedAnchors.has(key)) continue;
        if (!dead.has(key)) dead.set(key, { locale: snap.locale, path: targetPath, anchor, sources: [] });
        const rec = dead.get(key);
        if (rec.sources.length < 5) rec.sources.push(snap.route);
      }
    }
  }

  /* Hundreds of dead anchors from one generated link list are one defect, not
   * hundreds. They are bucketed per target page so the report names the cause. */
  const anchorBuckets = new Map();
  for (const rec of dead.values()) {
    const origin = (opts.origins && opts.origins[rec.locale]) || '';
    const target = origin + rec.path + (rec.anchor ? '#' + rec.anchor : '');
    const isRoute = !rec.anchor;
    if (!isRoute) {
      const key = rec.locale + '|' + rec.path;
      if (!anchorBuckets.has(key)) {
        anchorBuckets.set(key, { locale: rec.locale, path: rec.path, anchors: [], sources: new Set() });
      }
      const bucket = anchorBuckets.get(key);
      if (bucket.anchors.length < 400 && !bucket.anchors.includes(rec.anchor)) bucket.anchors.push(rec.anchor);
      for (const s of rec.sources) bucket.sources.add(s);
      continue;
    }
    out.push(finding({
      area: 'links',
      id: isRoute ? 'links/dead-route' : 'links/dead-anchor',
      severity: isRoute ? 'critical' : 'major',
      title: isRoute
        ? 'Link points at a route that returns ' + (rec.code || 404) + ' (' + rec.path + ') [' + rec.locale + ']'
        : 'Deep link points at an anchor that is not rendered (' + rec.path + '#' + rec.anchor + ') [' + rec.locale + ']',
      evidence: 'linked from ' + rec.sources.join(', ') + ' — target ' + target + ' has ' +
        (isRoute ? 'no route' : 'no element with id "' + rec.anchor + '"'),
      where: target,
      impact: isRoute
        ? 'A learner following it lands on a dead end instead of a page.'
        : 'A learner following it lands on the page but not at the section, so a search result or cross-reference appears broken.',
      fix: isRoute
        ? 'Point the link at an existing route, or restore the missing page.'
        : 'Point the link at an id the route actually renders (or add that id to the section it means).'
    }));
  }

  for (const bucket of anchorBuckets.values()) {
    const origin = (opts.origins && opts.origins[bucket.locale]) || '';
    const sample = bucket.anchors.slice(0, 6).map(a => '#' + a).join(', ');
    out.push(finding({
      area: 'links',
      id: 'links/dead-anchor',
      severity: 'major',
      title: bucket.anchors.length + ' deep link(s) target anchors that ' + bucket.path + ' does not render [' + bucket.locale + ']',
      evidence: 'examples: ' + sample + (bucket.anchors.length > 6 ? ', …' : '') +
        ' — linked from ' + [...bucket.sources].slice(0, 5).join(', '),
      where: origin + bucket.path,
      impact: 'A learner following these lands on the page but not at the section, so a cross-reference or search result appears broken.',
      fix: 'Point the links at ids the page actually renders, or render the rows so the anchors exist.'
    }));
  }

  /* One finding per locale, not one per target: "94 routes were not rendered in
   * this crawl" is the useful statement, and 94 separate info lines would bury
   * the findings that matter. */
  const summarise = (map, id, label, impact, fix) => {
    const byLocale = new Map();
    for (const rec of map.values()) {
      if (!byLocale.has(rec.locale)) byLocale.set(rec.locale, []);
      byLocale.get(rec.locale).push(rec);
    }
    for (const [locale, recs] of byLocale) {
      const origin = (opts.origins && opts.origins[locale]) || '';
      const sample = recs.slice(0, 8).map(r => r.path).join(', ');
      out.push(finding({
        area: 'links',
        id,
        severity: 'info',
        title: recs.length + ' ' + label + ' [' + locale + ']',
        evidence: 'examples: ' + sample + (recs.length > 8 ? ', …' : ''),
        where: origin,
        impact,
        fix
      }));
    }
  };

  summarise(unmeasured, 'links/route-not-visited', 'linked route(s) exist but were not part of this crawl',
    'Links into these routes were not verified in this run; this is not evidence of a defect.',
    'Add the routes to --routes to have their anchors verified.');

  summarise(unverified, 'links/target-unverified', 'linked target(s) could not be resolved or status-checked',
    'Unknown, not broken. This run cannot say whether these targets exist.',
    'Nothing to fix here; re-run when the targets respond.');

  if (external > 0) {
    out.push(finding({
      area: 'links',
      id: 'links/external-unverified',
      severity: 'info',
      title: external + ' external link(s) were not fetched',
      evidence: external + ' links point outside the audited origins; ' + checked + ' internal links were resolved',
      where: (opts.origins && opts.origins.ar) || '',
      impact: 'None directly — an external target can still be dead, and this audit does not claim otherwise.',
      fix: 'If external link health matters, check them separately and deliberately.'
    }));
  }

  return out;
}

/* Paths that links point at but this run did not render — the caller resolves
 * these with real requests so linkFindings can tell "missing" from "not looked
 * at". Pure: it only reads the snapshots. */
function unknownTargets(snapshots) {
  const visited = new Set(snapshots.map(s => normalisePath(s.route)));
  const paths = new Set();
  for (const snap of snapshots) {
    const ownHost = hostOf(snap.url);
    for (const link of snap.links || []) {
      const href = String(link.href || '').trim();
      if (!href || INTERNAL_PROTOCOL.test(href)) continue;
      let p = null;
      if (href.startsWith('/')) p = normalisePath(href.split('#')[0].split('?')[0]);
      else if (/^https?:\/\//i.test(href)) {
        if (hostOf(href) !== ownHost) continue;
        p = normalisePath(pathOf(href) || '/');
      } else continue;
      if (p && !visited.has(p)) paths.add(p);
    }
  }
  return [...paths];
}

/* -------------------------------------------------------- unlabelled controls */

/*
 * The name computation mirrors tests/suite-a11y.js: aria-label, aria-labelledby,
 * an associated <label for>, an ancestor <label>, title, placeholder, the
 * control's own text (buttons), or its value (submit inputs). The collector does
 * the DOM work; this function decides what counts as a defect.
 *
 * Grouping matters: 123 unlabelled note textareas is one pattern with 123
 * instances, so they are reported once per locale and pattern, with the count
 * and one example. Reporting 123 findings would bury everything else.
 */
function controlFindings(snapshots) {
  const out = [];
  const groups = new Map();

  for (const snap of snapshots) {
    for (const c of snap.controls || []) {
      if (c.hasName) continue;
      const pattern = [c.tag, c.type || '', c.cls || ''].join('|');
      const key = snap.locale + '|' + pattern;
      if (!groups.has(key)) {
        groups.set(key, { locale: snap.locale, pattern, tag: c.tag, type: c.type || '', cls: c.cls || '', count: 0, routes: new Set(), example: c });
      }
      const g = groups.get(key);
      g.count += 1;
      g.routes.add(snap.route);
    }
  }

  for (const g of groups.values()) {
    const where = ((g.routes.size > 1 ? [...g.routes].slice(0, 4).join(', ') : [...g.routes][0]) || '');
    const origin = (g.routes.size ? '' : '');
    out.push(finding({
      area: 'controls',
      id: 'controls/unlabelled-' + g.tag + (g.type ? '-' + g.type : ''),
      severity: g.count >= 10 ? 'major' : 'minor',
      title: g.count + ' <' + g.tag + (g.type ? ' type="' + g.type + '"' : '') + '> control(s) have no accessible name (' + g.locale + ')',
      evidence: 'pattern ' + g.pattern + ' — example: ' + describeControl(g.example) +
        ' — on ' + [...g.routes].length + ' route(s): ' + [...g.routes].slice(0, 4).join(', '),
      where: origin + where,
      impact: 'A screen-reader user hears "edit text, blank" and cannot tell what the field is for, so the feature is effectively unusable without sight.',
      fix: 'Give each control an accessible name — a visible <label for>, aria-label, or aria-labelledby pointing at nearby text.'
    }));
  }

  return out;
}

function describeControl(c) {
  if (!c) return 'n/a';
  const bits = [];
  if (c.id) bits.push('#' + c.id);
  if (c.name) bits.push('name="' + c.name + '"');
  if (c.cls) bits.push('.' + c.cls.split(/\s+/).filter(Boolean).slice(0, 2).join('.'));
  if (c.text) bits.push('text="' + String(c.text).slice(0, 40) + '"');
  return bits.join(' ') || '(anonymous)';
}

/* ------------------------------------------------------- counts truthfulness */

/*
 * A displayed count is a promise. The check compares each numeric claim on a
 * page with the number of things the page actually rendered, and refuses to
 * guess: a claim whose counterpart cannot be counted in the DOM is reported as
 * unverifiable rather than passed.
 */
/* A number near a unit word is not automatically a claim about that unit.
 * "IAS 39", "ISRS 4400", "2026–2029" and "IAASB 2026" all sit next to unit
 * words and none of them is a count. This predicate is the single place that
 * decides, so the rule is testable instead of buried in a browser closure. */
function isPlausibleClaim(claim) {
  const value = claim && claim.value;
  if (!Number.isFinite(value) || value <= 0 || value > 5000) return false;
  const raw = String((claim && claim.raw) || '');
  if (/(?:IAS|IFRS|ISA|ISRS|ISQM|ISAE|IFRIC|SIC|IFR)\s*\d{1,4}/i.test(raw)) return false;
  if (/\d{4}\s*[–—-]\s*\d{4}/.test(raw)) return false;
  if (value >= 1990 && value <= 2100) return false;   // a year is not an inventory count
  return true;
}

function countFindings(snapshots) {
  const out = [];
  const mismatches = new Map();
  const unverifiable = new Map();

  for (const snap of snapshots) {
    const measured = snap.measured || {};
    for (const claim of snap.claims || []) {
      if (!isPlausibleClaim(claim)) continue;
      const unit = claim.unit;
      if (!unit) continue;
      const actual = measured[unit];
      if (actual == null) {
        const key = snap.locale + '|' + unit;
        if (!unverifiable.has(key)) unverifiable.set(key, { locale: snap.locale, unit, count: 0, routes: new Set(), raw: claim.raw });
        const u = unverifiable.get(key);
        u.count += 1;
        u.routes.add(snap.route);
        continue;
      }
      /* actual === 0 almost always means this page exposes no countable element
       * for this unit, not that the page renders nothing. Calling that a false
       * claim would be a lie about the site. */
      if (actual === 0) {
        const key = snap.locale + '|' + unit + '|zero';
        if (!unverifiable.has(key)) unverifiable.set(key, { locale: snap.locale, unit, count: 0, routes: new Set(), raw: claim.raw });
        const u = unverifiable.get(key);
        u.count += 1;
        u.routes.add(snap.route);
        continue;
      }
      if (claim.value !== actual) {
        const key = snap.locale + '|' + unit + '|' + claim.value + '|' + actual;
        if (!mismatches.has(key)) {
          mismatches.set(key, { locale: snap.locale, unit, claimed: claim.value, actual, routes: new Set(), raw: claim.raw });
        }
        mismatches.get(key).routes.add(snap.route);
      }
    }
  }

  for (const m of mismatches.values()) {
    out.push(finding({
      area: 'counts',
      id: 'counts/claim-mismatch-' + m.unit,
      severity: 'major',
      title: 'Page claims ' + m.claimed + ' ' + m.unit + ' but renders ' + m.actual + ' (' + m.locale + ')',
      evidence: '"' + m.raw + '" on ' + [...m.routes].join(', ') + ' — the DOM contains ' + m.actual + ' countable ' + m.unit,
      where: [...m.routes][0] || '',
      impact: 'A learner who trusts the number finds the library smaller than advertised, and every future count on the site becomes suspect.',
      fix: 'Derive the figure from the same list the page renders, so the header and the body cannot disagree.'
    }));
  }

  for (const u of unverifiable.values()) {
    out.push(finding({
      area: 'counts',
      id: 'counts/unverifiable-' + u.unit,
      severity: 'info',
      title: 'Claim about ' + u.unit + ' could not be verified from the rendered DOM (' + u.locale + ')',
      evidence: u.count + ' claim(s), e.g. "' + u.raw + '", on ' + [...u.routes].slice(0, 3).join(', ') + ' — no countable element for ' + u.unit,
      where: [...u.routes][0] || '',
      impact: 'None proven; this is a gap in the check, not evidence that the number is wrong.',
      fix: 'Expose the rendered items with a stable selector so the count can be measured.'
    }));
  }

  return out;
}

/* ------------------------------------------------------------- localisation */

/*
 * The live l10n rule, stated narrowly so it is worth believing:
 *
 *   - an Arabic page must not format with an English locale
 *   - an English page must not format with an Arabic locale
 *   - an Arabic page pinning ar-* must pin numberingSystem:'latn', because the
 *     site's own contract is Western digits in both trees
 *
 * Prose parity is a different problem and belongs to the parity check; this one
 * only looks at formatter calls, which is exactly the defect class that was
 * still live in revenue.js.
 */
const FORMATTER_RE = /(?:Intl\s*\.\s*(?:NumberFormat|DateTimeFormat|ListFormat|RelativeTimeFormat|Collator)|toLocale(?:String|DateString|TimeString))\s*\(\s*(?:\[\s*)?['"]([A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*)['"]/g;

function l10nFindings(assets) {
  const out = [];
  const seen = new Map();

  for (const asset of assets || []) {
    const text = String(asset.text || '');
    const locale = asset.locale;
    FORMATTER_RE.lastIndex = 0;
    let m;
    while ((m = FORMATTER_RE.exec(text)) !== null) {
      const pinned = m[1];
      const lower = pinned.toLowerCase();
      const isArabicLocale = /^ar(-|$)/.test(lower);
      const isEnglishLocale = /^en(-|$)/.test(lower);
      let severity = null;
      let problem = null;

      if (locale === 'ar' && isEnglishLocale) {
        severity = 'major';
        problem = 'Arabic page formats with the English locale "' + pinned + '"';
      } else if (locale === 'en' && isArabicLocale) {
        severity = 'major';
        problem = 'English page formats with the Arabic locale "' + pinned + '"';
      } else if (locale === 'ar' && isArabicLocale) {
        const tail = text.slice(m.index, m.index + 220);
        if (!/numberingSystem\s*:\s*['"]latn['"]/.test(tail)) {
          severity = 'minor';
          problem = 'Arabic page pins "' + pinned + '" without numberingSystem:"latn"';
        }
      }
      if (!severity) continue;

      const line = text.slice(0, m.index).split('\n').length;
      const key = asset.url + '|' + pinned + '|' + severity;
      if (seen.has(key)) continue;
      seen.set(key, true);
      out.push(finding({
        area: 'l10n',
        id: 'l10n/locale-blind-format',
        severity,
        title: problem,
        evidence: 'formatter call at line ' + line + ': ' + text.slice(m.index, m.index + 80).replace(/\s+/g, ' '),
        where: asset.url + ':' + line,
        impact: 'Numbers and dates render in the wrong convention for the reader — Latin digits and en-US separators in Arabic, or Arabic-Indic digits in English.',
        fix: 'Route the value through the tree\'s own L10N helper instead of pinning a host locale.'
      }));
    }
  }

  return out;
}

/* ------------------------------------------------------------------ adapters */

/* Walk any JSON payload and yield objects that look like findings. Tools in this
 * repository use {severity|level|status, code, message|msg}, so one walker
 * covers the shapes we have while tolerating new fields. */
function walkFindingLike(node, out, depth) {
  if (!node || depth > 6) return out;
  if (Array.isArray(node)) {
    for (const item of node) walkFindingLike(item, out, depth + 1);
    return out;
  }
  if (typeof node !== 'object') return out;
  const hasLevel = node.severity != null || node.level != null || node.status != null;
  const hasText = node.message != null || node.msg != null || node.title != null || node.label != null;
  if (hasLevel && hasText) out.push(node);
  for (const key of Object.keys(node)) {
    if (key === 'options') continue;
    const value = node[key];
    if (value && typeof value === 'object') walkFindingLike(value, out, depth + 1);
  }
  return out;
}

function pickText(node) {
  return node.message || node.msg || node.title || node.label || '';
}

function adapterFindings(area, payload, meta) {
  const info = meta || {};
  const out = [];
  const walked = walkFindingLike(payload, [], 0);

  for (const node of walked) {
    const level = node.severity != null ? node.severity : (node.level != null ? node.level : node.status);
    const severity = mapSeverity(level, 'minor');
    const code = node.code || node.id || 'unspecified';
    const where = node.where || node.file || node.url || node.route || info.where || '';
    out.push(finding({
      area,
      id: area + '/' + String(code).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
      severity,
      title: pickText(node),
      evidence: node.evidence || node.detail || node.entry || (node.line != null ? 'line ' + node.line : '') || pickText(node),
      where,
      impact: node.impact || info.impact || '',
      fix: node.fix || info.fix || ''
    }));
  }

  return out;
}

/* --- tool-specific adapters, for the payloads we have actually inspected --- */

function fromVideos(json, origins) {
  const out = [];
  const origin = (origins && origins.ar) || '';
  for (const f of (json && json.findings) || []) {
    const severity = mapSeverity(f.severity, 'minor');
    const ids = (f.detail && f.detail.ids) || [];
    out.push(finding({
      area: 'videos',
      id: 'videos/' + String(f.code || 'finding').toLowerCase().replace(/_/g, '-'),
      severity,
      title: f.message || f.code,
      evidence: ids.length ? ids.length + ' id(s), first: ' + ids.slice(0, 8).join(', ') : 'see tool output',
      where: origin + '/videos/ (' + (f.locale || 'both') + ')',
      impact: 'The video library promises the same catalogue in both languages; a learner in one language sees fewer videos than advertised.',
      fix: 'Either publish the missing language versions or make the count and the language claim reflect what exists.'
    }));
  }
  return out;
}

function fromStandards(json, origins) {
  const out = [];
  for (const loc of (json && json.locales) || []) {
    const origin = (origins && origins[loc.locale]) || '';
    for (const e of (loc.errors || [])) {
      out.push(finding({
        area: 'standards',
        id: 'standards/' + String(e.code || 'error').toLowerCase().replace(/_/g, '-'),
        severity: 'major',
        title: e.msg || e.code,
        evidence: e.entry ? 'entry: ' + e.entry : 'see tool output',
        where: origin + '/standards/',
        impact: 'A standards library that miscounts or misclassifies entries sends a learner to the wrong standard.',
        fix: 'Derive counts and anchors from the catalogue data rather than from status prose.'
      }));
    }
    for (const w of (loc.warns || [])) {
      out.push(finding({
        area: 'standards',
        id: 'standards/' + String(w.code || 'warn').toLowerCase().replace(/_/g, '-'),
        severity: 'minor',
        title: w.msg || w.code,
        evidence: w.entry ? 'entry: ' + w.entry : 'see tool output',
        where: origin + '/standards/',
        impact: 'Minor inconsistency; a careful learner may notice the library disagreeing with itself.',
        fix: 'Regenerate the prerendered markup from the same data the renderer uses.'
      }));
    }
  }
  const parity = (json && json.parity) || {};
  for (const [key, list] of [['onlyEn', parity.onlyEn], ['onlyAr', parity.onlyAr]]) {
    if (!list || !list.length) continue;
    out.push(finding({
      area: 'standards',
      id: 'standards/locale-parity',
      severity: 'major',
      title: list.length + ' standard row(s) render in only one language (' + key + ')',
      evidence: list.slice(0, 8).join(', ') + (list.length > 8 ? ' …' : ''),
      where: ((origins && origins.ar) || '') + '/standards/',
      impact: 'The two libraries are not the same library; a learner switching language loses entries.',
      fix: 'Render the same catalogue in both trees and classify by a shared status field.'
    }));
  }
  return out;
}

function fromGlossary(json, origins) {
  const out = [];
  for (const f of (json && json.findings) || []) {
    out.push(finding({
      area: 'glossary',
      id: 'glossary/' + String(f.code || f.id || 'finding').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      severity: mapSeverity(f.severity, 'minor'),
      title: f.message || f.msg || f.code,
      evidence: f.detail ? JSON.stringify(f.detail).slice(0, 240) : 'see tool output',
      where: ((origins && origins.ar) || '') + '/glossary/',
      impact: 'A glossary with missing or drifted definitions teaches the wrong term.',
      fix: 'Fix the entry in learning.js and let both trees read the same row.'
    }));
  }
  return out;
}

function fromPerf(json, origins) {
  const out = [];
  for (const row of (json && json.rows) || []) {
    if (!row || !row.over || !row.over.length) continue;
    const over = row.over.map(o => o.metric + ' ' + o.measured + '/' + o.budget).join(', ');
    out.push(finding({
      area: 'perf',
      id: 'perf/over-budget',
      severity: 'major',
      title: row.route + ' exceeds its performance budget (' + row.locale + ')',
      evidence: over,
      where: ((origins && origins[row.locale]) || '') + row.route,
      impact: 'A heavier route costs a learner on a slow connection seconds of waiting before anything is readable.',
      fix: 'Load the route\'s non-critical modules on demand instead of in the first bundle.'
    }));
  }
  return out;
}

function fromParity(json, origins) {
  const out = [];
  const list = (json && (json.findings || json.failures)) || [];
  for (const f of list) {
    const severity = mapSeverity(f.severity || f.level || 'major', 'major');
    out.push(finding({
      area: 'parity',
      id: 'parity/' + String(f.code || 'thin').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      severity,
      title: f.message || f.title || ('Arabic content is thinner on ' + (f.route || 'a route')),
      evidence: f.evidence || (f.ratio != null ? 'ratio ' + f.ratio : 'see tool output'),
      where: ((origins && origins.ar) || '') + (f.route || ''),
      impact: 'An Arabic learner reads materially less than an English learner on the same page.',
      fix: 'Translate the missing sections, or mark them as intentionally English-only.'
    }));
  }
  return out;
}

module.exports = {
  linkFindings,
  controlFindings,
  countFindings,
  isPlausibleClaim,
  l10nFindings,
  adapterFindings,
  fromVideos,
  fromStandards,
  fromGlossary,
  fromPerf,
  fromParity,
  routeIdToPath,
  normalisePath,
  unknownTargets,
  splitHashTarget,
  describeControl
};
