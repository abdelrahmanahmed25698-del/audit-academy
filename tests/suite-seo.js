'use strict';
/*
 * SEO and discoverability metadata.
 *
 * The two locales live on two different origins, so each page has to state its own
 * canonical URL, the alternate for the other locale, and social metadata, and all of
 * it has to agree with the sitemap. Those were maintained by hand and drifted: pages
 * canonicalised to a retired host, og:image was missing everywhere, and the sitemap
 * advertised an origin no page used. tools/seo.js now owns that block.
 *
 * This suite has two halves, and the second half is the important one:
 *   1. the shipped tree satisfies every rule;
 *   2. the checker actually rejects broken input. A checker that only ever says
 *      "fine" proves nothing, so each rule is fed a deliberately broken head.
 */

const path = require('path');
const fs = require('fs');
const { ROOT, section, test, eq, ok } = require('./lib/harness');

const seo = require(path.join(ROOT, 'tools', 'seo.js'));

const LOCALES = ['en', 'ar'];
const ORIGINS = seo.ORIGINS;

function rawPage(loc, route, opts = {}) {
  const title = opts.title || (loc === 'en'
    ? 'Sample page · Audit & Accounting Academy'
    : 'صفحة نموذجية · جرعة مراجعة');
  const desc = opts.desc || (loc === 'en'
    ? 'A sample description long enough to sit inside the recommended length window for search results.'
    : 'وصف نموذجي طويل بما يكفي للبقاء داخل النطاق الموصى به لطول الوصف في نتائج البحث.');
  const dir = loc === 'en' ? 'ltr' : 'rtl';
  return '<!doctype html><html lang="' + loc + '" dir="' + dir + '"><head><meta charset="utf-8">' +
    '<title>' + title + '</title><meta name="description" content="' + desc + '">' +
    '</head><body></body></html>';
}

function pageHtml(loc, route) { return seo.normalisePage(rawPage(loc, route), loc, route); }

function readPage(loc, route) { return fs.readFileSync(seo.pagePath(ROOT, loc, route), 'utf8'); }

function errorsOf(html, loc, route) { return seo.checkPage(html, loc, route).errors; }

function rejects(label, mutate, expected, loc, route) {
  const baseline = pageHtml(loc, route);
  eq(errorsOf(baseline, loc, route).length, 0, 'the unmodified sample must pass first');
  const errors = errorsOf(mutate(baseline), loc, route);
  ok(errors.some(error => error.indexOf(expected) !== -1),
    label + ': expected an error containing "' + expected + '", got [' + errors.join(' | ') + ']');
}

module.exports = function run() {
  section('seo: the shipped tree is self-consistent');

  LOCALES.forEach(loc => {
    const routes = seo.discoverRoutes(ROOT, loc);

    test(loc + ': routes were discovered', () => {
      ok(routes.length > 0, 'no routes found');
      ok(routes.indexOf('/') !== -1, 'the locale root must be the route "/", not "/index"');
    });

    test(loc + ': every page passes every head rule', () => {
      const problems = [];
      routes.forEach(route => {
        const errors = errorsOf(readPage(loc, route), loc, route);
        if (errors.length) problems.push(route + ' -> ' + errors.join('; '));
      });
      eq(problems.length, 0, problems.slice(0, 6).join('\n      '));
    });

    test(loc + ': the homepage canonical is the origin root, not /index', () => {
      const html = readPage(loc, '/');
      const parsed = seo.parseHead(html);
      eq(parsed.canonical.length, 1);
      eq(parsed.canonical[0], ORIGINS[loc] + '/');
      ok(html.indexOf(ORIGINS[loc] + '/index') === -1, 'no tag may point at /index');
    });

    test(loc + ': the og:image the pages advertise really exists', () => {
      const file = path.join(ROOT, loc, seo.OG_IMAGE);
      ok(fs.existsSync(file), 'missing file ' + file);
      const html = readPage(loc, '/');
      eq(seo.parseHead(html).og['og:image'], ORIGINS[loc] + seo.OG_IMAGE);
    });

    test(loc + ': no page still mentions a retired origin', () => {
      const offenders = [];
      routes.forEach(route => {
        const html = readPage(loc, route);
        seo.STALE_ORIGINS.forEach(stale => { if (html.indexOf(stale) !== -1) offenders.push(route + ' -> ' + stale); });
      });
      eq(offenders.length, 0, offenders.slice(0, 6).join(' '));
    });

    test(loc + ': pages are already in the canonical form (write is idempotent)', () => {
      const drifted = [];
      routes.forEach(route => {
        const html = readPage(loc, route);
        if (seo.normalisePage(html, loc, route) !== html) drifted.push(route);
      });
      eq(drifted.length, 0, 'hand-edited head, run node tools/seo.js --write: ' + drifted.join(' '));
    });

    test(loc + ': the sitemap matches the routes that actually exist', () => {
      const xml = fs.readFileSync(path.join(ROOT, loc, 'sitemap.xml'), 'utf8');
      const { errors } = seo.checkSitemap(xml, loc, routes);
      eq(errors.length, 0, errors.slice(0, 6).join('; '));
    });

    test(loc + ': robots.txt points at this origin\'s sitemap', () => {
      const text = fs.readFileSync(path.join(ROOT, loc, 'robots.txt'), 'utf8');
      const { errors } = seo.checkRobots(text, loc);
      eq(errors.length, 0, errors.join('; '));
    });
  });

  section('seo: hreflang is symmetric across the two origins');

  const enRoutes = seo.discoverRoutes(ROOT, 'en');
  const arRoutes = seo.discoverRoutes(ROOT, 'ar');

  test('both trees serve the same route set', () => {
    const onlyEn = enRoutes.filter(route => arRoutes.indexOf(route) === -1);
    const onlyAr = arRoutes.filter(route => enRoutes.indexOf(route) === -1);
    eq(onlyEn.length, 0, 'missing in Arabic: ' + onlyEn.join(' '));
    eq(onlyAr.length, 0, 'missing in English: ' + onlyAr.join(' '));
  });

  test('each page\'s alternate points at the other locale\'s canonical', () => {
    const broken = [];
    enRoutes.forEach(route => {
      const en = seo.parseHead(readPage('en', route));
      const ar = seo.parseHead(readPage('ar', route));
      const enToAr = Object.fromEntries(en.hreflang)['ar'];
      const arToEn = Object.fromEntries(ar.hreflang)['en'];
      if (enToAr !== ar.canonical[0]) broken.push('en' + route + ' -> ' + enToAr + ' but Arabic canonical is ' + ar.canonical[0]);
      if (arToEn !== en.canonical[0]) broken.push('ar' + route + ' -> ' + arToEn + ' but English canonical is ' + en.canonical[0]);
      if (Object.fromEntries(en.hreflang)['en'] !== en.canonical[0]) broken.push('en' + route + ' self-reference is not its canonical');
      if (Object.fromEntries(ar.hreflang)['ar'] !== ar.canonical[0]) broken.push('ar' + route + ' self-reference is not its canonical');
    });
    eq(broken.length, 0, broken.slice(0, 6).join(' | '));
  });

  test('x-default resolves to the Arabic origin on both sides', () => {
    const broken = [];
    LOCALES.forEach(loc => {
      seo.discoverRoutes(ROOT, loc).forEach(route => {
        const hl = Object.fromEntries(seo.parseHead(readPage(loc, route)).hreflang);
        const want = ORIGINS.ar + route;
        if (hl['x-default'] !== want) broken.push(loc + route + ' -> ' + hl['x-default']);
      });
    });
    eq(broken.length, 0, broken.slice(0, 6).join(' '));
  });

  test('no alternate points at a route that does not exist', () => {
    const dangling = [];
    LOCALES.forEach(loc => {
      seo.discoverRoutes(ROOT, loc).forEach(route => {
        seo.parseHead(readPage(loc, route)).hreflang.forEach(([code, href]) => {
          const target = href.replace(ORIGINS.en, '').replace(ORIGINS.ar, '') || '/';
          if (arRoutes.indexOf(target) === -1 && enRoutes.indexOf(target) === -1) dangling.push(loc + route + ' ' + code + ' -> ' + href);
        });
      });
    });
    eq(dangling.length, 0, dangling.slice(0, 6).join(' '));
  });

  test('titles are unique across both trees', () => {
    const seen = new Map();
    const dupes = [];
    LOCALES.forEach(loc => {
      seo.discoverRoutes(ROOT, loc).forEach(route => {
        const title = (seo.parseHead(readPage(loc, route)).title || '').toLowerCase();
        if (!title) { dupes.push(loc + route + ' has no title'); return; }
        if (seen.has(title)) dupes.push('"' + title + '" on ' + seen.get(title) + ' and ' + loc + route);
        else seen.set(title, loc + route);
      });
    });
    eq(dupes.length, 0, dupes.slice(0, 6).join(' | '));
  });

  section('seo: the checker rejects broken heads (it is not vacuous)');

  LOCALES.forEach(loc => {
    const route = '/calculators/';
    const self = ORIGINS[loc] + route;

    test(loc + ': a clean generated page passes', () => {
      eq(errorsOf(pageHtml(loc, route), loc, route).length, 0);
    });

    test(loc + ': missing canonical is an error', () => {
      rejects('missing canonical', html => html.replace(/<link rel="canonical"[^>]*>/, ''), 'missing canonical', loc, route);
    });

    test(loc + ': a canonical on the wrong origin is an error', () => {
      rejects('wrong origin', html => html.replace('href="' + self + '"', 'href="https://audit-academy-en.pages.dev' + route + '"'), 'canonical is', loc, route);
    });

    test(loc + ': a duplicate canonical is an error', () => {
      rejects('duplicate canonical', html => html.replace(/(<link rel="canonical"[^>]*>)/, '$1$1'), '2 canonical tags', loc, route);
    });

    test(loc + ': a retired origin anywhere in the head is an error', () => {
      rejects('retired origin', html => html.replace('</head>', '<meta name="x" content="' + seo.STALE_ORIGINS[0] + '/"></head>'), 'retired origin in head', loc, route);
    });

    test(loc + ': a missing og:image is an error', () => {
      rejects('no og:image', html => html.replace(/<meta property="og:image"[^>]*>/, ''), 'missing og:image', loc, route);
    });

    test(loc + ': og:url disagreeing with the canonical is an error', () => {
      rejects('og:url drift', html => html.replace(/(<meta property="og:url" content=")[^"]*/, '$1https://example.test/'), 'og:url is', loc, route);
    });

    test(loc + ': og:title disagreeing with the title is an error', () => {
      rejects('og:title drift', html => html.replace(/(<meta property="og:title" content=")[^"]*/, '$1ZZZ'), 'og:title differs', loc, route);
    });

    test(loc + ': a cross-origin hreflang is an error', () => {
      rejects('hreflang drift', html => html.replace('hreflang="en" href="' + ORIGINS.en, 'hreflang="en" href="' + ORIGINS.ar), 'hreflang en is', loc, route);
    });

    test(loc + ': a missing x-default is an error', () => {
      rejects('no x-default', html => html.replace(/<link rel="alternate" hreflang="x-default"[^>]*>/, ''), 'missing hreflang x-default', loc, route);
    });

    test(loc + ': unparseable JSON-LD is an error', () => {
      rejects('bad json-ld', html => html.replace('"@context":"https://schema.org"', '"@context":'), 'JSON-LD parse error', loc, route);
    });

    test(loc + ': a JSON-LD graph without the author is an error', () => {
      rejects('graph without Person', html => html.replace('"@type":"Person"', '"@type":"Organization"'), 'JSON-LD missing Person', loc, route);
    });

    test(loc + ': a wrong html lang is an error', () => {
      rejects('wrong lang', html => html.replace('lang="' + loc + '"', 'lang="fr"'), 'html lang is fr', loc, route);
    });

    test(loc + ': a missing description is an error', () => {
      rejects('no description', html => html.replace(/<meta name="description"[^>]*>/, ''), 'missing meta description', loc, route);
    });

    test(loc + ': a wrong twitter card is an error', () => {
      rejects('twitter card', html => html.replace('content="summary_large_image"', 'content="summary"'), 'twitter:card must be summary_large_image', loc, route);
    });
  });

  section('seo: sitemap and robots generation');

  LOCALES.forEach(loc => {
    const routes = seo.discoverRoutes(ROOT, loc);
    const xml = seo.buildSitemap(loc, routes);

    test(loc + ': a generated sitemap lists exactly the real routes, once each', () => {
      const { errors, locs } = seo.checkSitemap(xml, loc, routes);
      eq(errors.length, 0, errors.join('; '));
      eq(locs.length, routes.length, 'one <loc> per route, the root included');
      eq(locs.length, new Set(locs).size, 'no duplicates');
      ok(locs.indexOf(ORIGINS[loc] + '/') !== -1, 'the root must be listed as the origin');
    });

    test(loc + ': every sitemap entry carries all three alternates', () => {
      const entries = xml.split('<url>').slice(1);
      eq(entries.length, routes.length);
      entries.forEach(entry => {
        ['en', 'ar', 'x-default'].forEach(code => {
          ok(entry.indexOf('hreflang="' + code + '"') !== -1, 'entry without ' + code + ': ' + entry.slice(0, 80));
        });
      });
    });

    test(loc + ': a dropped URL is reported', () => {
      const target = ORIGINS[loc] + routes[routes.length - 1];
      const broken = xml.replace(new RegExp('<url><loc>' + target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</loc>[\\s\\S]*?</url>'), '');
      ok(seo.checkSitemap(broken, loc, routes).errors.some(error => error.indexOf('sitemap missing') !== -1));
    });

    test(loc + ': an invented URL is reported', () => {
      const broken = xml.replace('</urlset>', '<url><loc>' + ORIGINS[loc] + '/invented/</loc></url></urlset>');
      ok(seo.checkSitemap(broken, loc, routes).errors.some(error => error.indexOf('non-existent route') !== -1));
    });

    test(loc + ': an entry without alternates is reported', () => {
      const broken = xml.replace(/(<xhtml:link rel="alternate" hreflang="x-default"[^>]*\/>)/, '');
      ok(seo.checkSitemap(broken, loc, routes).errors.some(error => error.indexOf('without hreflang x-default') !== -1));
    });

    test(loc + ': robots.txt is generated with the right sitemap origin', () => {
      const text = seo.buildRobots(loc);
      eq(seo.checkRobots(text, loc).errors.length, 0);
      ok(text.indexOf('Sitemap: ' + ORIGINS[loc] + '/sitemap.xml') !== -1, text);
      ok(seo.checkRobots('User-agent: *\nSitemap: ' + seo.STALE_ORIGINS[0] + '/sitemap.xml\n', loc).errors.length > 0,
        'a retired origin must be rejected');
    });

    test(loc + ': the sitemap on disk is what the generator produces', () => {
      eq(fs.readFileSync(path.join(ROOT, loc, 'sitemap.xml'), 'utf8'), xml, 'run node tools/seo.js --write');
    });
  });
};
