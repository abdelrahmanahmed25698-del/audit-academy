#!/usr/bin/env node
'use strict';
/*
 * Sitemap route discovery for `tools/audit-live.js --sitemap`.
 *
 * The gate used to crawl a hand-written list of fourteen routes. Everything
 * else the site publishes — 60 lessons, 44 SOCPA cases, 45 item-exam pages, 14
 * reference modules, 6 applied cases, 40-odd labs — was never rendered, so no
 * checker ever looked at it. `--sitemap` asks the site what it publishes.
 *
 * That is only an improvement if the discovery is correct, so the failure modes
 * are pinned here:
 *
 *   1. An image or video sitemap nests its own <image:loc>. Those are assets,
 *      not pages; treating them as routes invents pages and then reports them
 *      broken.
 *   2. A sitemap index lists other sitemaps. A .xml loc is not a page.
 *   3. A loc on another origin (the English sitemap listing an Arabic URL, or a
 *      stray absolute URL) is not a route in this origin's crawl.
 *   4. A sitemap outage must not produce an empty crawl: an empty route set
 *      renders an empty report that looks exactly like a clean site.
 *   5. The curated fourteen stay first, so a new report can still be read
 *      against the previous one.
 *
 * No browser, no network: the fetch is injected.
 */

const path = require('path');
const { ROOT, section, test, testAsync, eq, ok } = require('./lib/harness');

const live = require(path.join(ROOT, 'tools', 'audit-live.js'));

const AR = 'https://auditdose.pages.dev';
const EN = 'https://auditdose-en.pages.dev';

/* A fetch stand-in: url -> { status, body } or { error }. Records every call. */
function fakeFetch(table) {
  const calls = [];
  const fn = async (url) => {
    calls.push(url);
    const entry = table[url];
    if (!entry) return { ok: false, status: 404, text: async () => '' };
    if (entry.error) throw new Error(entry.error);
    const status = entry.status || 200;
    return { ok: status < 400, status, text: async () => entry.body || '' };
  };
  fn.calls = calls;
  return fn;
}

const sitemap = (locs) => '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  locs.map(loc => '  <url><loc>' + loc + '</loc><lastmod>2026-12-12</lastmod></url>').join('\n') +
  '\n</urlset>';

module.exports = async function run() {
  /* ------------------------------------------------------------- parsing */

  section('sitemap parsing');

  test('a plain urlset yields one loc per url', () => {
    const locs = live.parseSitemapLocs(sitemap([
      'https://auditdose.pages.dev/',
      'https://auditdose.pages.dev/learn/',
      'https://auditdose.pages.dev/socpaclinic/case-44/'
    ]));
    eq(locs.length, 3, 'three locs');
    eq(locs[0], 'https://auditdose.pages.dev/', 'first loc kept verbatim');
  });

  test('whitespace and newlines around a loc are trimmed', () => {
    const xml = '<urlset><url><loc>\n  https://auditdose.pages.dev/map/  \n</loc></url></urlset>';
    eq(live.parseSitemapLocs(xml)[0], 'https://auditdose.pages.dev/map/', 'trimmed');
  });

  test('CDATA and XML entities are decoded', () => {
    const xml = '<urlset><url><loc><![CDATA[https://auditdose.pages.dev/a/]]></loc></url>' +
      '<url><loc>https://auditdose-en.pages.dev/q/?x=1&amp;y=2</loc></url></urlset>';
    const locs = live.parseSitemapLocs(xml);
    eq(locs[0], 'https://auditdose.pages.dev/a/', 'CDATA unwrapped');
    eq(locs[1], 'https://auditdose-en.pages.dev/q/?x=1&y=2', '&amp; decoded');
  });

  test('a namespaced <sm:loc> still counts', () => {
    const xml = '<sm:urlset xmlns:sm="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      '<sm:url><sm:loc>https://auditdose.pages.dev/glossary/</sm:loc></sm:url></sm:urlset>';
    eq(live.parseSitemapLocs(xml).length, 1, 'namespaced loc parsed');
  });

  test('an image or video sitemap does not contribute routes', () => {
    const xml = '<urlset><url>' +
      '<loc>https://auditdose.pages.dev/videos/</loc>' +
      '<image:loc>https://auditdose.pages.dev/media/poster.jpg</image:loc>' +
      '<video:loc>https://auditdose.pages.dev/media/clip.mp4</video:loc>' +
      '</url></urlset>';
    const locs = live.parseSitemapLocs(xml);
    eq(locs.length, 1, 'only the page loc survives');
    eq(locs[0], 'https://auditdose.pages.dev/videos/', 'the page, not the asset');
  });

  test('empty or malformed input yields no locs rather than throwing', () => {
    eq(live.parseSitemapLocs('').length, 0, 'empty string');
    eq(live.parseSitemapLocs(null).length, 0, 'null');
    eq(live.parseSitemapLocs('<html><body>not a sitemap</body></html>').length, 0, 'not a sitemap');
  });

  /* ---------------------------------------------------------- route set */

  section('route normalisation');

  test('routes are same-origin, trailing-slashed, query-free and deduped', () => {
    const routes = live.sitemapRoutesFor([
      AR + '/',
      AR + '/learn/',
      AR + '/learn',
      AR + '/reference?tab=notes#m3',
      AR + '/standards/'
    ], AR);
    ok(routes.includes('/'), 'root present');
    ok(routes.includes('/learn/'), 'trailing slash normalised');
    ok(routes.includes('/reference/'), 'query and fragment stripped');
    eq(routes.filter(r => r === '/learn/').length, 1, 'no duplicate route');
  });

  test('a loc on the other origin is not this origin\u2019s route', () => {
    const routes = live.sitemapRoutesFor([EN + '/learn/', AR + '/learn/'], AR);
    eq(routes.length, 1, 'only the Arabic route');
    eq(routes[0], '/learn/', 'kept the Arabic one');
  });

  test('a sitemap index (.xml loc) contributes no routes', () => {
    const routes = live.sitemapRoutesFor([
      AR + '/sitemap-lessons.xml',
      AR + '/sitemap-pages.xml.gz',
      AR + '/map/'
    ], AR);
    eq(routes.length, 1, 'only the real page');
    eq(routes[0], '/map/', 'page kept');
  });

  test('the route list is sorted and unique', () => {
    const routes = live.sitemapRoutesFor([
      AR + '/videos/', AR + '/calculators/', AR + '/calculators/', AR + '/'
    ], AR);
    eq(routes.join(','), '/,/calculators/,/videos/', 'sorted, unique, root first');
  });

  /* --------------------------------------------------------- discovery */

  section('discovery across both origins');

  const arSitemap = sitemap([
    AR + '/', AR + '/learn/', AR + '/learn/quiz/', AR + '/socpaclinic/case-1/'
  ]);
  const enSitemap = sitemap([
    EN + '/', EN + '/learn/', EN + '/learn/quiz/', EN + '/reference/m1/'
  ]);

  await testAsync('both sitemaps are fetched and merged', async () => {
    const fetchImpl = fakeFetch({
      [AR + '/sitemap.xml']: { body: arSitemap },
      [EN + '/sitemap.xml']: { body: enSitemap }
    });
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    ok(fetchImpl.calls.includes(AR + '/sitemap.xml'), 'Arabic sitemap requested');
    ok(fetchImpl.calls.includes(EN + '/sitemap.xml'), 'English sitemap requested');
    eq(found.perLocale.ar.length, 4, 'Arabic routes');
    eq(found.perLocale.en.length, 4, 'English routes');
    eq(found.discovered, 5, 'union: /, /learn/, /learn/quiz/, case-1, reference/m1');
    ok(found.routes.includes('/reference/m1/'), 'English-only route included');
    ok(found.routes.includes('/socpaclinic/case-1/'), 'Arabic-only route included');
    eq(found.errors.length, 0, 'no errors');
  });

  await testAsync('a route published in both languages appears once', async () => {
    const fetchImpl = fakeFetch({
      [AR + '/sitemap.xml']: { body: arSitemap },
      [EN + '/sitemap.xml']: { body: enSitemap }
    });
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    eq(found.routes.filter(r => r === '/learn/').length, 1, 'merged, not duplicated');
  });

  await testAsync('the curated fourteen stay first, sitemap-only routes follow', async () => {
    const fetchImpl = fakeFetch({
      [AR + '/sitemap.xml']: { body: arSitemap },
      [EN + '/sitemap.xml']: { body: enSitemap }
    });
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    eq(found.routes.slice(0, live.ROUTES.length).join(','), live.ROUTES.join(','),
      'curated order preserved so reports stay comparable');
    const tail = found.routes.slice(live.ROUTES.length);
    eq(tail.join(','), tail.slice().sort().join(','), 'the rest is sorted');
    ok(found.routes.length > live.ROUTES.length, 'the crawl grew');
  });

  await testAsync('an HTTP failure is reported, and the other origin still contributes', async () => {
    const fetchImpl = fakeFetch({
      [AR + '/sitemap.xml']: { status: 503, body: '' },
      [EN + '/sitemap.xml']: { body: enSitemap }
    });
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    eq(found.errors.length, 1, 'one error recorded');
    eq(found.errors[0].locale, 'ar', 'the failing origin is named');
    eq(found.errors[0].status, 503, 'with its status');
    ok(found.routes.includes('/reference/m1/'), 'the healthy origin still contributes');
  });

  await testAsync('a sitemap with no locs is an error, not a clean empty site', async () => {
    const fetchImpl = fakeFetch({
      [AR + '/sitemap.xml']: { body: '<urlset></urlset>' },
      [EN + '/sitemap.xml']: { body: '<urlset></urlset>' }
    });
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    eq(found.errors.length, 2, 'both reported');
    ok(/no <loc>/.test(found.errors[0].reason), 'the reason says why');
    eq(found.routes.length, live.ROUTES.length, 'falls back to the curated list, never empty');
  });

  await testAsync('a thrown fetch (DNS, TLS, timeout) is reported, not swallowed', async () => {
    const fetchImpl = fakeFetch({
      [AR + '/sitemap.xml']: { error: 'getaddrinfo ENOTFOUND' },
      [EN + '/sitemap.xml']: { body: enSitemap }
    });
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    eq(found.errors.length, 1, 'the throw became an error record');
    ok(/ENOTFOUND/.test(found.errors[0].reason), 'message preserved for the report');
    ok(found.routes.length > live.ROUTES.length, 'still a usable crawl');
  });

  await testAsync('the discovery is never vacuous', async () => {
    const fetchImpl = fakeFetch({});
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    eq(found.routes.length, live.ROUTES.length, 'every curated route survives total failure');
    eq(found.discovered, 0, 'and it is honest that nothing was discovered');
  });

  /* ------------------------------------------------------------ contract */

  section('contract with the rest of the gate');

  await testAsync('every discovered route is already in the shape checks.normalisePath produces', async () => {
    const checks = require(path.join(ROOT, 'tools', 'live', 'checks.js'));
    const fetchImpl = fakeFetch({
      [AR + '/sitemap.xml']: { body: arSitemap },
      [EN + '/sitemap.xml']: { body: enSitemap }
    });
    const found = await live.discoverRoutes({ ar: AR, en: EN }, { fetch: fetchImpl });
    for (const route of found.routes) {
      eq(checks.normalisePath(route), route, 'already normalised: ' + route);
    }
  });

  test('the curated list is unchanged, so the fourteen-route report still reproduces', () => {
    eq(live.ROUTES.length, 14, 'fourteen curated routes');
    ok(live.ROUTES.includes('/learn/') && live.ROUTES.includes('/itemexam/'), 'the heavy ones are there');
    eq(live.SITEMAP_PATH, '/sitemap.xml', 'the documented discovery path');
  });
};
