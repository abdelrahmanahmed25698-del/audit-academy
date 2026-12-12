'use strict';
/*
 * Suite for tools/audit-external-links.js — the rules behind the external link
 * report.
 *
 * The command itself talks to the open internet, which makes it useless as a
 * test: the answers change hourly and a failure could be someone else's outage.
 * Everything worth pinning is pure, and the one impure part (the request) takes
 * an injected fetch, so every test below runs against a fake that records what
 * it was asked to do. That recording is also how the "never submits anything"
 * promise is tested rather than asserted in a comment.
 *
 * The cases are chosen from real shapes: bot protection answering 999, a parked
 * domain answering 200, YouTube answering 200 with "Video unavailable" in the
 * body, a deep path redirecting to a site root, and an unparsable Location
 * header. Those are exactly the ones a naive checker reports as healthy.
 */

const path = require('path');
const { section, test, eq, ok, close, doesNotThrow, summary } = require('./lib/harness');

const ext = require('../tools/audit-external-links');
const model = require('../tools/live/model');

const ORIGINS = { ar: 'https://auditdose.pages.dev', en: 'https://auditdose-en.pages.dev' };

/* A fake fetch that records every call. `plan` maps URL → response spec, or is a
 * function for cases that need to vary by URL. An unknown URL throws ENOTFOUND,
 * which is what the real fetch does for a dead host. */
function fakeFetch(plan) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url: String(url), method: init && init.method, body: init && init.body, headers: (init && init.headers) || {} });
    const spec = typeof plan === 'function' ? plan(String(url)) : plan[String(url)];
    if (!spec) {
      const error = new Error('getaddrinfo ENOTFOUND');
      error.cause = { code: 'ENOTFOUND' };
      throw error;
    }
    if (spec.throw) throw spec.throw;
    const headers = new Map(Object.entries(Object.assign({ 'content-type': 'text/html; charset=utf-8' }, spec.headers || {})));
    return {
      status: spec.status == null ? 200 : spec.status,
      url: String(url),
      headers,
      body: null,
      text: async () => spec.body || ''
    };
  };
  fn.calls = calls;
  return fn;
}

function record(url, options) {
  const opts = options || {};
  return {
    url,
    insecure: !!opts.insecure,
    texts: new Set(opts.texts || ['a link']),
    sources: opts.sources || ['ar:/'],
    locales: new Set(opts.locales || ['ar']),
    probe: opts.probe || { url, status: 200, finalUrl: url, chain: [{ url, status: 200, location: null }], sniff: null }
  };
}

module.exports = async function run() {
  /* ---------------------------------------------------------------- extraction */

  section('link extraction');

  const html = '<a href="https://www.ifac.org/about">IFAC</a>'
    + '<a class="x" href=\'/learn/\'>Learn</a>'
    + '<a href="#top">Top</a>'
    + '<a href="mailto:a@b.c">Mail</a>'
    + '<a href=javascript:void(0)>No</a>'
    + '<a href="https://example.org/a?b=1&amp;c=2">Q &amp; A</a>';

  const links = ext.extractLinks(html, 'https://auditdose.pages.dev/');
  test('every anchor is returned, including ones that are not http links', () => eq(links.length, 6));
  test('an absolute external href keeps its URL', () => eq(links[0].url, 'https://www.ifac.org/about'));
  test('link text is extracted without markup', () => eq(links[0].text, 'IFAC'));
  test('a root-relative href resolves against the page', () => eq(links[1].url, 'https://auditdose.pages.dev/learn/'));
  test('a same-page #anchor has no URL of its own', () => eq(links[2].url, null));
  test('mailto: is not turned into an http URL', () => eq(links[3].url, null));
  test('javascript: is not turned into an http URL', () => eq(links[4].url, null));
  test('entities are decoded in the href and the text', () => {
    eq(links[5].url, 'https://example.org/a?b=1&c=2');
    eq(links[5].text, 'Q & A');
  });
  test('an unquoted href attribute is still read', () => eq(links[4].href, 'javascript:void(0)'));
  test('an empty or malformed page yields no links', () => eq(ext.extractLinks('', 'https://a.b/').length, 0));

  section('URLs written inside the site\'s own JavaScript');

  const js = "const v='https://www.youtube.com/watch?v=abc123';"
    + "const p=\"https://www.linkedin.com/in/someone\";"
    + 'const local="/assets/x.js";';
  const jsUrls = ext.extractUrlsFromJs(js);
  test('an external URL in a script string is found', () => ok(jsUrls.includes('https://www.youtube.com/watch?v=abc123')));
  test('single and double quoted URLs are both found', () => eq(jsUrls.length, 2));
  test('a site-relative path is not mistaken for an external URL', () => ok(!jsUrls.some(u => u.startsWith('/'))));
  test('trailing punctuation is not kept as part of the URL', () => {
    const urls = ext.extractUrlsFromJs('see https://example.org/x).');
    eq(urls[0], 'https://example.org/x');
  });

  /* ------------------------------------------------------------ link kinds */

  section('classifying a link against the two origins');

  test('own origin is internal', () => eq(ext.classifyLink('https://auditdose.pages.dev/learn/', 'ar', ORIGINS).kind, 'internal'));
  test('the other language origin is cross-locale, and names that locale', () => {
    const cls = ext.classifyLink('https://auditdose-en.pages.dev/learn/', 'ar', ORIGINS);
    eq(cls.kind, 'cross-locale');
    eq(cls.locale, 'en');
  });
  test('a third-party host is external', () => eq(ext.classifyLink('https://www.ifac.org/', 'ar', ORIGINS).kind, 'external'));
  test('an http third-party link is flagged insecure', () => eq(ext.classifyLink('http://example.org/', 'ar', ORIGINS).insecure, true));
  test('an https third-party link is not flagged insecure', () => eq(ext.classifyLink('https://example.org/', 'ar', ORIGINS).insecure, false));

  /* ------------------------------------------------------------ collection */

  section('collecting distinct targets');

  const pages = [
    { locale: 'ar', route: '/', url: 'https://auditdose.pages.dev/', html: '<a href="https://www.ifac.org/">IFAC</a><a href="https://www.ifac.org/">IFAC</a>' },
    { locale: 'ar', route: '/learn/', url: 'https://auditdose.pages.dev/learn/', html: '<a href="https://www.ifac.org/#about">IFAC about</a><a href="/standards/">S</a>' },
    { locale: 'en', route: '/', url: 'https://auditdose-en.pages.dev/', html: '<a href="https://www.ifac.org/">IFAC</a><a href="https://auditdose.pages.dev/">AR</a>' }
  ];
  const collected = ext.collectTargets(pages, ORIGINS, { assets: [] });

  test('the same target linked twice is one target', () => eq(collected.targets.size, 1));
  test('a fragment does not create a second target', () => ok(collected.targets.has('https://www.ifac.org/')));
  test('both locales are recorded as sources of that target', () => {
    const rec = [...collected.targets.values()][0];
    eq([...rec.locales].sort().join(','), 'ar,en');
  });
  test('every linking route is remembered', () => {
    const rec = [...collected.targets.values()][0];
    eq(rec.sources.length, 3);
  });
  test('link text is kept as evidence', () => {
    const rec = [...collected.targets.values()][0];
    ok([...rec.texts].some(t => t === 'IFAC'));
  });
  test('an absolute link to the site\'s own origin is not counted as external', () => eq(collected.internalAbsolute.size, 1));
  test('a link to the other language origin is cross-locale, not external', () => eq(collected.crossLocale.size, 1));
  test('link instances are counted, not deduped', () => eq(collected.linkInstances, 6));
  test('an http and an https target stay distinct', () => {
    const mixed = ext.collectTargets([
      { locale: 'ar', route: '/', url: 'https://auditdose.pages.dev/', html: '<a href="http://example.org/">x</a><a href="https://example.org/">x</a>' }
    ], ORIGINS, { assets: [] });
    eq(mixed.targets.size, 2);
  });
  test('external URLs found in scripts join the target set', () => {
    const withAssets = ext.collectTargets([], ORIGINS, {
      assets: [{ locale: 'ar', url: 'https://auditdose.pages.dev/assets/videos.js', text: 'const u="https://www.youtube.com/watch?v=abc";' }]
    });
    eq(withAssets.targets.size, 1);
  });

  /* ---------------------------------------------------------------- probing */

  section('probing — method, redirects and failures');

  const okFetch = fakeFetch({ 'https://example.org/': { status: 200, body: '<title>Example</title>' } });
  const okProbe = await ext.probe('https://example.org/', { fetch: okFetch });
  test('a reachable target reports its status', () => eq(okProbe.status, 200));
  test('the probe uses GET, never a submission method', () => eq(okFetch.calls[0].method, 'GET'));
  test('the probe sends no request body', () => eq(okFetch.calls[0].body, undefined));
  test('the probe identifies itself honestly', () => ok(/AppJetLinkAudit/.test(okFetch.calls[0].headers['user-agent'] || '')));
  test('the page title is captured as evidence', () => eq(okProbe.sniff.title, 'Example'));

  const chainFetch = fakeFetch({
    'https://old.example.org/x': { status: 301, headers: { location: 'https://new.example.org/x' } },
    'https://new.example.org/x': { status: 200, body: '<title>Moved</title>' }
  });
  const chainProbe = await ext.probe('https://old.example.org/x', { fetch: chainFetch });
  test('a redirect is followed and its chain recorded', () => eq(chainProbe.chain.length, 2));
  test('the chain records the original status and Location', () => {
    eq(chainProbe.chain[0].status, 301);
    eq(chainProbe.chain[0].location, 'https://new.example.org/x');
  });
  test('the final URL is the end of the chain', () => eq(chainProbe.finalUrl, 'https://new.example.org/x'));
  test('every hop is fetched with GET', () => ok(chainFetch.calls.every(c => c.method === 'GET')));

  const loopFetch = fakeFetch(url => ({ status: 302, headers: { location: 'https://loop.example.org/' + (Number(url.split('/').pop()) || 0 + 1) } }));
  const loopProbe = await ext.probe('https://loop.example.org/0', { fetch: loopFetch, maxHops: 3 });
  test('an endless redirect stops at the hop limit instead of hanging', () => ok(/more than 3 redirects/.test(loopProbe.error || '')));

  const badLocation = fakeFetch({ 'https://bad.example.org/': { status: 302, headers: { location: 'http://[::1' } } });
  const badProbe = await ext.probe('https://bad.example.org/', { fetch: badLocation });
  test('an unparsable Location header is reported, not thrown', () => ok(/unparsable Location/.test(badProbe.error || '')));

  const deadHost = fakeFetch({});
  const deadProbe = await ext.probe('https://gone.example.org/', { fetch: deadHost });
  test('a host that does not resolve is captured as an error', () => ok(/ENOTFOUND/.test(deadProbe.error || '')));

  /* ---------------------------------------------------------- classification */

  section('classifying the probe result');

  const classify = (url, spec) => ext.classifyProbe(record(url, {
    probe: {
      url,
      status: spec.status,
      finalUrl: spec.finalUrl || url,
      chain: spec.chain || [{ url, status: spec.status, location: null }],
      sniff: spec.sniff || null,
      error: spec.error || null
    }
  }));

  test('a 200 with an ordinary page is ok', () => eq(classify('https://e.org/', { status: 200, sniff: { title: 'Home', text: '<title>home</title>' } }).verdict, 'ok'));
  test('a 404 is dead and major', () => {
    const cls = classify('https://e.org/x', { status: 404 });
    eq(cls.verdict, 'dead');
    eq(cls.severity, 'major');
  });
  test('a 410 is dead', () => eq(classify('https://e.org/x', { status: 410 }).verdict, 'dead'));
  test('a 500 is dead, because the target failed on its own server', () => eq(classify('https://e.org/x', { status: 500 }).verdict, 'dead'));
  test('a 403 is blocked, not dead', () => eq(classify('https://e.org/x', { status: 403 }).verdict, 'blocked'));
  test('LinkedIn\'s 999 is blocked, not dead', () => eq(classify('https://www.linkedin.com/in/x', { status: 999 }).verdict, 'blocked'));
  test('a 429 is blocked, not dead', () => eq(classify('https://e.org/x', { status: 429 }).verdict, 'blocked'));
  test('a 503 is unverified, because it is usually a challenge page', () => eq(classify('https://e.org/x', { status: 503 }).verdict, 'unverified'));
  test('a DNS failure is dead', () => eq(classify('https://gone.example.org/', { status: null, error: 'ENOTFOUND' }).verdict, 'dead'));
  test('a TLS failure is dead', () => eq(classify('https://e.org/', { status: null, error: 'CERT_HAS_EXPIRED' }).verdict, 'dead'));
  test('a timeout is unverified, not dead', () => eq(classify('https://slow.example.org/', { status: null, error: 'timeout' }).verdict, 'unverified'));

  const httpsUpgrade = classify('http://example.org/page', {
    status: 200,
    finalUrl: 'https://example.org/page',
    chain: [{ url: 'http://example.org/page', status: 301, location: 'https://example.org/page' }, { url: 'https://example.org/page', status: 200, location: null }]
  });
  test('an http→https upgrade on the same path is a redirect, not a defect', () => {
    eq(httpsUpgrade.verdict, 'redirect');
    eq(httpsUpgrade.severity, 'info');
  });

  const sameHostMove = classify('https://e.org/old/page', {
    status: 200,
    finalUrl: 'https://e.org/new/page',
    chain: [{ url: 'https://e.org/old/page', status: 301, location: 'https://e.org/new/page' }, { url: 'https://e.org/new/page', status: 200, location: null }]
  });
  test('a same-host move to another page is a minor redirect', () => {
    eq(sameHostMove.verdict, 'redirect');
    eq(sameHostMove.severity, 'minor');
  });

  const crossDomain = classify('https://e.org/x', {
    status: 200,
    finalUrl: 'https://other.example/x',
    chain: [{ url: 'https://e.org/x', status: 301, location: 'https://other.example/x' }, { url: 'https://other.example/x', status: 200, location: null }]
  });
  test('a cross-domain redirect is wrong place, not a healthy link', () => {
    eq(crossDomain.verdict, 'wrong-place');
    eq(crossDomain.severity, 'major');
  });

  // Found by the first full live run: launch.kpmg.com → assets-launch.kpmg.com is
  // the same PDF on a CDN host. Calling that "wrong place" would have been a
  // false major, so the rule compares the organisation, not the hostname.
  const cdnMove = classify('https://launch.kpmg.com/doc.pdf', {
    status: 200,
    finalUrl: 'https://assets-launch.kpmg.com/doc.pdf',
    chain: [{ url: 'https://launch.kpmg.com/doc.pdf', status: 301, location: 'https://assets-launch.kpmg.com/doc.pdf' }, { url: 'https://assets-launch.kpmg.com/doc.pdf', status: 200, location: null }]
  });
  test('a move to another host of the same organisation is a minor redirect', () => {
    eq(cdnMove.verdict, 'redirect');
    eq(cdnMove.severity, 'minor');
  });
  test('a two-part public suffix does not make two organisations one', () => eq(ext.baseDomain('www.socpa.org.sa'), 'socpa.org.sa'));
  test('two different .org.sa bodies stay distinct', () => ok(ext.baseDomain('www.socpa.org.sa') !== ext.baseDomain('cma.org.sa')));
  test('www is not treated as part of the organisation', () => eq(ext.baseDomain('www.ifac.org'), ext.baseDomain('ifac.org')));

  const toRoot = classify('https://www.youtube.com/watch?v=abc', {
    status: 200,
    finalUrl: 'https://www.youtube.com/',
    chain: [{ url: 'https://www.youtube.com/watch?v=abc', status: 302, location: 'https://www.youtube.com/' }, { url: 'https://www.youtube.com/', status: 200, location: null }]
  });
  test('a deep link that lands on the site root is wrong place', () => eq(toRoot.verdict, 'wrong-place'));

  const toLogin = classify('https://portal.example.org/doc/1', {
    status: 200,
    finalUrl: 'https://portal.example.org/login?next=/doc/1',
    chain: [{ url: 'https://portal.example.org/doc/1', status: 302, location: 'https://portal.example.org/login?next=/doc/1' }, { url: 'https://portal.example.org/login?next=/doc/1', status: 200, location: null }]
  });
  test('a redirect into a login wall is wrong place', () => eq(toLogin.verdict, 'wrong-place'));

  const soft404 = classify('https://e.org/gone', { status: 200, sniff: { title: 'Page not found', text: '<title>page not found</title> sorry, we could not find that page' } });
  test('a 200 that is really a not-found page is wrong place', () => eq(soft404.verdict, 'wrong-place'));

  const parked = classify('https://expired.example/', { status: 200, sniff: { title: 'Domain for sale', text: 'this domain is for sale' } });
  test('a parked or expired domain answering 200 is wrong place', () => eq(parked.verdict, 'wrong-place'));

  const videoGone = classify('https://www.youtube.com/watch?v=abc', { status: 200, sniff: { title: 'YouTube', text: 'video unavailable' } });
  test('a YouTube link whose video is gone is wrong place, even though it answers 200', () => {
    eq(videoGone.verdict, 'wrong-place');
    eq(videoGone.severity, 'major');
  });
  test('an Arabic not-found page is recognised too', () => eq(
    classify('https://e.org/x', { status: 200, sniff: { title: 'خطأ', text: 'الصفحة غير موجودة' } }).verdict, 'wrong-place'));

  /* --------------------------------------------------------------- findings */

  section('findings');

  const deadFindings = ext.findingsFrom([
    record('https://e.org/dead', { probe: { url: 'https://e.org/dead', status: 404, finalUrl: 'https://e.org/dead', chain: [{ url: 'https://e.org/dead', status: 404, location: null }] } })
  ]);
  test('a dead target produces exactly one finding', () => eq(deadFindings.length, 1));
  test('that finding is filed under the links area with its own id', () => {
    eq(deadFindings[0].area, 'links');
    eq(deadFindings[0].id, 'links/external-dead');
  });
  test('the finding names the target URL', () => ok(deadFindings[0].title.includes('https://e.org/dead')));
  test('the evidence names the HTTP status', () => ok(/HTTP 404/.test(deadFindings[0].evidence)));

  const sharedTarget = ext.findingsFrom([
    record('https://e.org/dead', {
      sources: ['ar:/', 'ar:/learn/', 'en:/', 'en:/learn/', 'ar:/map/', 'ar:/glossary/', 'en:/map/'],
      probe: { url: 'https://e.org/dead', status: 404, finalUrl: 'https://e.org/dead', chain: [{ url: 'https://e.org/dead', status: 404, location: null }] }
    })
  ]);
  test('a target linked from seven pages is still one finding', () => eq(sharedTarget.length, 1));
  test('the evidence lists the pages that link it', () => ok(/linked from ar:\//.test(sharedTarget[0].evidence)));

  const okRecord = ext.findingsFrom([record('https://e.org/', { probe: { url: 'https://e.org/', status: 200, finalUrl: 'https://e.org/', chain: [{ url: 'https://e.org/', status: 200, location: null }], sniff: { title: 'Home', text: 'home' } } })]);
  test('a healthy target produces no finding at all', () => eq(okRecord.length, 0));

  const redirectFindings = ext.findingsFrom([
    record('https://e.org/a', {
      probe: { url: 'https://e.org/a', status: 200, finalUrl: 'https://e.org/b', chain: [{ url: 'https://e.org/a', status: 301, location: 'https://e.org/b' }, { url: 'https://e.org/b', status: 200, location: null }] }
    }),
    record('https://e.org/c', {
      probe: { url: 'https://e.org/c', status: 200, finalUrl: 'https://e.org/d', chain: [{ url: 'https://e.org/c', status: 301, location: 'https://e.org/d' }, { url: 'https://e.org/d', status: 200, location: null }] }
    })
  ]);
  test('redirects to one host collapse into a single finding', () => eq(redirectFindings.length, 1));
  test('that finding counts both links', () => ok(/^2 external link/.test(redirectFindings[0].title)));
  test('the redirect finding keeps a minor severity', () => eq(redirectFindings[0].severity, 'minor'));

  const blockedFindings = ext.findingsFrom([
    record('https://www.linkedin.com/in/x', { probe: { url: 'https://www.linkedin.com/in/x', status: 999, finalUrl: 'https://www.linkedin.com/in/x', chain: [{ url: 'https://www.linkedin.com/in/x', status: 999, location: null }] } })
  ]);
  test('a blocked target is reported as info, never as dead', () => {
    eq(blockedFindings.length, 1);
    eq(blockedFindings[0].severity, 'info');
    eq(blockedFindings[0].id, 'links/external-blocked');
  });
  test('the blocked evidence says the run could not verify it', () => ok(/bot protection|login wall/i.test(blockedFindings[0].evidence)));

  const insecureFindings = ext.findingsFrom([
    record('http://e.org/x', { insecure: true, probe: { url: 'http://e.org/x', status: 200, finalUrl: 'http://e.org/x', chain: [{ url: 'http://e.org/x', status: 200, location: null }], sniff: { title: 'X', text: 'x' } } })
  ]);
  test('an http link that never upgrades is a minor finding', () => {
    const found = insecureFindings.find(f => f.id === 'links/external-insecure');
    ok(found);
    eq(found.severity, 'minor');
  });

  section('cross-language consistency of a label');

  const mismatch = ext.findingsFrom([
    record('https://www.ifac.org/who-we-are', { locales: ['ar'], texts: ['IFAC'], probe: { url: 'https://www.ifac.org/who-we-are', status: 200, finalUrl: 'https://www.ifac.org/who-we-are', chain: [], sniff: { title: 'IFAC', text: 'ifac' } } }),
    record('https://www.ifac.org/', { locales: ['en'], texts: ['IFAC'], probe: { url: 'https://www.ifac.org/', status: 200, finalUrl: 'https://www.ifac.org/', chain: [], sniff: { title: 'IFAC', text: 'ifac' } } })
  ]);
  test('the same label pointing at two targets across languages is a major finding', () => {
    const found = mismatch.find(f => f.id === 'links/external-locale-mismatch');
    ok(found);
    eq(found.severity, 'major');
  });
  test('the evidence names both targets', () => ok(/who-we-are/.test(mismatch[0].evidence) && /ifac\.org\/;?/.test(mismatch[0].evidence)));

  const aligned = ext.findingsFrom([
    record('https://www.ifac.org/', { locales: ['ar'], texts: ['IFAC'], probe: { url: 'https://www.ifac.org/', status: 200, finalUrl: 'https://www.ifac.org/', chain: [], sniff: { title: 'IFAC', text: 'ifac' } } }),
    record('https://www.ifac.org/', { locales: ['en'], texts: ['IFAC'], probe: { url: 'https://www.ifac.org/', status: 200, finalUrl: 'https://www.ifac.org/', chain: [], sniff: { title: 'IFAC', text: 'ifac' } } })
  ]);
  test('the same label pointing at the same target produces no finding', () => eq(aligned.length, 0));

  section('finding shape and severity vocabulary');

  const sample = ext.findingsFrom([
    record('https://e.org/dead', { probe: { url: 'https://e.org/dead', status: 404, finalUrl: 'https://e.org/dead', chain: [] } }),
    record('https://www.linkedin.com/in/x', { probe: { url: 'https://www.linkedin.com/in/x', status: 999, finalUrl: 'https://www.linkedin.com/in/x', chain: [] } })
  ]);
  test('every finding carries the canonical fields', () => {
    for (const f of sample) {
      ok(typeof f.area === 'string' && f.area);
      ok(typeof f.id === 'string' && f.id.includes('/'));
      ok(typeof f.title === 'string' && f.title);
      ok(typeof f.evidence === 'string' && f.evidence);
      ok(typeof f.where === 'string' && f.where);
      ok(typeof f.impact === 'string' && f.impact);
      ok(typeof f.fix === 'string' && f.fix);
    }
  });
  test('every severity is one the report understands', () => ok(sample.every(f => model.isSeverity(f.severity))));
  test('ranking puts a major ahead of an info finding', () => {
    const ranked = model.rank(sample);
    eq(ranked[0].severity, 'major');
  });

  section('argument handling');

  const args = ext.parseArgs(['--json', 'a.json', '--limit', '5', '--timeout', '3000', '--routes', '/,/learn/']);
  test('--routes turns the sitemap off, so a list run is reproducible', () => eq(args.sitemap, false));
  test('--routes is split into separate routes', () => eq(args.routes.join(','), '/,/learn/'));
  test('--limit and --timeout are numbers', () => {
    eq(args.limit, 5);
    eq(args.timeout, 3000);
  });
  test('an unknown argument fails loudly instead of being ignored', () => {
    let threw = false;
    try { ext.parseArgs(['--nonsense']); } catch (e) { threw = true; }
    ok(threw);
  });

  return summary();
};
