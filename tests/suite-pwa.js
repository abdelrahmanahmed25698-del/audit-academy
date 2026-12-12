'use strict';
/*
 * PWA suite — offline completeness, cache update behaviour and install contract.
 *
 * The live worker (20261212-pwa2) keeps the home page and already-visited
 * routes available offline, but every uncached route showed the browser's own
 * network-error page instead of the offline document. These tests therefore
 * execute the real worker file in a vm context with stubbed caches/fetch and
 * assert on the response the fetch handler produces, for every network shape
 * that matters: offline, error response, hung request, cached, uncached.
 *
 * A worker that returns `Response.error()` or a 5xx document for a navigation
 * fails here, which is exactly the live defect.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, section, test, testAsync, eq, ok } = require('./lib/harness');

const ORIGIN = 'https://auditdose-en.pages.dev';
const OFFLINE_BODY = '<!DOCTYPE html><title>offline document from cache</title>';
const HOME_BODY = '<!DOCTYPE html><title>home from cache</title>';
const SHELL = 'auditdose-pwa-shell-20261212-pwa3';
const RUNTIME = 'auditdose-pwa-runtime-20261212-pwa3';
const OFFLINE_URL = ORIGIN + '/offline.html';

/* --------------------------------------------------------------- test doubles */

function normalise(target) {
  if (typeof target === 'string') return target.startsWith('/') ? ORIGIN + target : target;
  if (target && typeof target.url === 'string') {
    return target.url.startsWith('/') ? ORIGIN + target.url : target.url;
  }
  return String(target);
}

function makeResponse(body, status) {
  return new Response(body, {
    status: status || 200,
    headers: { 'content-type': 'text/html; charset=utf-8' }
  });
}

/**
 * Minimal CacheStorage: enough of the real semantics (exact match, ignoreSearch,
 * put/delete/keys) for the worker's own code paths to run unmodified.
 */
function makeCaches(seed, options) {
  const opts = options || {};
  const store = new Map();
  const failingAdds = opts.failingAdds || [];

  const entriesFor = (name) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name);
  };
  for (const [name, entries] of Object.entries(seed || {})) {
    const bucket = entriesFor(name);
    for (const [url, entry] of Object.entries(entries)) {
      bucket.set(normalise(url), { status: entry.status || 200, body: entry.body });
    }
  }

  function matchIn(bucket, target, matchOptions) {
    const key = normalise(target);
    if (bucket.has(key)) {
      const entry = bucket.get(key);
      return makeResponse(entry.body, entry.status);
    }
    if (matchOptions && matchOptions.ignoreSearch) {
      const bare = key.split('?')[0];
      for (const [stored, entry] of bucket) {
        if (stored.split('?')[0] === bare) return makeResponse(entry.body, entry.status);
      }
    }
    return undefined;
  }

  const caches = {
    async open(name) {
      const bucket = entriesFor(name);
      return {
        async add(request) {
          const url = normalise(request);
          if (failingAdds.includes(url)) throw new Error('precache add failed for ' + url);
          if (!bucket.has(url)) bucket.set(url, { status: 200, body: 'precached ' + url });
        },
        async put(request, response) {
          const url = normalise(request);
          bucket.set(url, { status: response.status, body: await response.clone().text() });
        },
        async match(request, matchOptions) { return matchIn(bucket, request, matchOptions); },
        async keys() { return [...bucket.keys()].map((url) => ({ url })); },
        async delete(request) { return bucket.delete(normalise(request)); }
      };
    },
    async keys() { return [...store.keys()]; },
    async delete(name) { return store.delete(name); },
    async match(request, matchOptions) {
      for (const bucket of store.values()) {
        const hit = matchIn(bucket, request, matchOptions);
        if (hit) return hit;
      }
      return undefined;
    },
    _entries(name) { return store.has(name) ? [...store.get(name).keys()] : []; }
  };
  return caches;
}

/* In a worker, `new Request("/offline.html")` resolves against the worker's own
 * location. Node's Request rejects relative URLs, so the sandbox mirrors the
 * browser instead of forcing the code under test to change. */
class ScopedRequest extends Request {
  constructor(input, init) {
    super(typeof input === 'string' && input.startsWith('/') ? ORIGIN + input : input, init);
  }
}

/**
 * Execute the real worker file against stubbed globals.
 * `fetch` behaviour is injected per scenario; NAV_TIMEOUT_MS is shortened so the
 * hang case does not slow the suite down.
 */
function loadWorker(file, options) {
  const opts = options || {};
  const source = fs
    .readFileSync(file, 'utf8')
    .replace(/const NAV_TIMEOUT_MS = \d+;/, 'const NAV_TIMEOUT_MS = ' + (opts.timeout || 4000) + ';');
  const listeners = {};
  const calls = { skipWaiting: 0, claim: 0 };
  const cacheStore = makeCaches(opts.caches, opts.cacheOptions);

  const sandbox = {
    console,
    caches: cacheStore,
    fetch: opts.fetch || (async () => { throw new TypeError('Failed to fetch'); }),
    Response,
    Request: ScopedRequest,
    Headers,
    URL,
    AbortController,
    setTimeout,
    clearTimeout
  };
  sandbox.self = {
    location: { origin: ORIGIN },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    skipWaiting() { calls.skipWaiting += 1; },
    clients: { async claim() { calls.claim += 1; } }
  };

  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: path.relative(ROOT, file) });
  return { listeners, calls, caches: cacheStore, sandbox, source };
}

/** Fire an event and resolve with the response the handler produced. */
async function dispatch(worker, type, request, extra) {
  const event = Object.assign({ request }, extra || {});
  const pending = [];
  event.waitUntil = (promise) => { pending.push(promise); };
  event.respondWith = (promise) => { event.response = promise; };
  (worker.listeners[type] || []).forEach((fn) => fn(event));
  if (event.response) event.result = await event.response;
  await Promise.all(pending.map((p) => Promise.resolve(p).catch(() => undefined)));
  return event;
}

function navRequest(url) {
  return {
    url: url.startsWith('/') ? ORIGIN + url : url,
    method: 'GET',
    mode: 'navigate',
    destination: 'document',
    headers: new Headers()
  };
}

function assetRequest(url) {
  return {
    url: url.startsWith('/') ? ORIGIN + url : url,
    method: 'GET',
    mode: 'no-cors',
    destination: 'script',
    headers: new Headers()
  };
}

function seedShell(extra) {
  return {
    [SHELL]: Object.assign(
      { [OFFLINE_URL]: { body: OFFLINE_BODY }, [ORIGIN + '/']: { body: HOME_BODY } },
      extra || {}
    )
  };
}

/* ---------------------------------------------------------------------- suite */

module.exports = async function run() {
  /* -------------------------------------------------------- install contract */

  section('pwa: install and manifest contract');

  for (const lang of ['en', 'ar']) {
    test(lang + ': the manifest is valid and describes an installable app', () => {
      const file = path.join(ROOT, lang, 'manifest.webmanifest');
      ok(fs.existsSync(file), lang + '/manifest.webmanifest is missing');
      const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));

      eq(manifest.start_url, '/', 'start_url');
      eq(manifest.scope, '/', 'scope');
      eq(manifest.id, '/', 'id');
      eq(manifest.display, 'standalone', 'display');
      eq(manifest.lang, lang === 'ar' ? 'ar' : 'en', 'lang');
      eq(manifest.dir, lang === 'ar' ? 'rtl' : 'ltr', 'dir');
      ok(typeof manifest.name === 'string' && manifest.name.length > 3, 'name');
      ok(typeof manifest.short_name === 'string' && manifest.short_name.length > 0, 'short_name');
      ok(/^#/.test(manifest.theme_color), 'theme_color must be a hex colour');
      ok(/^#/.test(manifest.background_color), 'background_color must be a hex colour');

      const purposes = manifest.icons.map((icon) => icon.purpose || 'any');
      ok(purposes.includes('any'), 'a 192/512 "any" icon is required');
      ok(purposes.includes('maskable'), 'a maskable icon is required for Android');
      const sizes = manifest.icons.map((icon) => icon.sizes);
      ok(sizes.includes('192x192'), 'a 192x192 icon is required');
      ok(sizes.includes('512x512'), 'a 512x512 icon is required');

      manifest.icons.forEach((icon) => {
        const onDisk = path.join(ROOT, lang, icon.src.replace(/^\//, ''));
        ok(fs.existsSync(onDisk), 'declared icon is missing on disk: ' + icon.src);
        ok(fs.statSync(onDisk).size > 1000, 'icon looks empty: ' + icon.src);
      });

      (manifest.shortcuts || []).forEach((shortcut) => {
        ok(shortcut.url.startsWith('/'), 'shortcut url must be same-origin: ' + shortcut.url);
        ok(typeof shortcut.name === 'string' && shortcut.name.length > 0, 'shortcut name');
      });
    });
  }

  test('the two trees ship byte-identical workers (no locale drift)', () => {
    const en = fs.readFileSync(path.join(ROOT, 'en/sw.js'), 'utf8');
    const ar = fs.readFileSync(path.join(ROOT, 'ar/sw.js'), 'utf8');
    ok(en === ar, 'en/sw.js and ar/sw.js have drifted apart');
    ok(en.length > 2000, 'the worker looks truncated');
  });

  for (const lang of ['en', 'ar']) {
    test(lang + ': the offline page is self-contained and usable with no network', () => {
      const file = path.join(ROOT, lang, 'offline.html');
      ok(fs.existsSync(file), lang + '/offline.html is missing');
      const html = fs.readFileSync(file, 'utf8');

      eq(/<html[^>]*lang="(ar|en)"/.exec(html)[1], lang, 'html lang');
      eq(/<html[^>]*dir="(rtl|ltr)"/.exec(html)[1], lang === 'ar' ? 'rtl' : 'ltr', 'html dir');
      ok(!/<link[^>]+rel="stylesheet"/i.test(html), 'offline page must not load an external stylesheet');
      ok(!/<script[^>]+src=/i.test(html), 'offline page must not load a script');
      ok(!/https?:\/\/(?!www\.w3\.org)/i.test(html), 'offline page must not reference a remote origin');
      ok(/name="robots"[^>]*noindex/.test(html), 'offline page should be noindex');
      ok(/href="\/learn\/"/.test(html) && /href="\/calculators\/"/.test(html),
        'offline page should link to cached routes');

      // Exactly one h1, and the page explains the state rather than pretending.
      eq((html.match(/<h1[\s>]/g) || []).length, 1, 'offline page h1 count');
      ok(/offline|اتصال/i.test(html), 'offline page must say what happened');
    });
  }

  /* ------------------------------------------------------------ registration */

  section('pwa: registration and update wiring');

  for (const lang of ['en', 'ar']) {
    test(lang + ': core.js registers the worker, injects the manifest and offers updates', () => {
      const source = fs.readFileSync(path.join(ROOT, lang, 'assets/core.js'), 'utf8');
      ok(source.includes('navigator.serviceWorker.register("/sw.js"'), 'no worker registration');
      ok(source.includes('{ scope: "/" }'), 'registration must claim the whole origin scope');
      ok(source.includes('/manifest.webmanifest'), 'manifest link is not injected');
      ok(source.includes('SKIP_WAITING'), 'update flow must message the waiting worker');
      ok(source.includes('controllerchange'), 'update flow must reload on controller change');
      ok(source.includes('navigator.serviceWorker.controller'), 'update must not reload a first install');
    });
  }

  test('the registration blocks differ only in their two UI strings', () => {
    const block = (lang) => {
      const source = fs.readFileSync(path.join(ROOT, lang, 'assets/core.js'), 'utf8');
      const start = source.indexOf('/* PWA: register');
      ok(start > -1, lang + ': the PWA block is missing');
      return source
        .slice(start)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .filter((line) => !/const UPDATE_(TEXT|ACTION) =/.test(line))
        .join('\n');
    };
    ok(block('en') === block('ar'), 'en/ar registration blocks have drifted apart');
  });

  /* ------------------------------------------------ worker: navigation paths */

  section('pwa: navigation while offline (the live defect)');

  await testAsync('an uncached route offline returns the offline document, not an error', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), { caches: seedShell() });
    const event = await dispatch(worker, 'fetch', navRequest('/calculators/'));
    ok(event.result, 'the worker did not respond to a navigation');
    eq(event.result.status, 200, 'status');
    eq(event.result.type, 'default', 'response type');
    ok((await event.result.text()).includes('offline document'), 'body should be the offline page');
  });

  await testAsync('an error response from the network is never shown as a page', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: seedShell(),
      fetch: async () => makeResponse('<title>503</title>', 503)
    });
    const event = await dispatch(worker, 'fetch', navRequest('/learn/'));
    eq(event.result.status, 200, 'a 503 must not be handed to the browser');
    ok((await event.result.text()).includes('offline document'), 'body should be the offline page');
  });

  await testAsync('a hung request times out into the offline document', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: seedShell(),
      timeout: 60,
      fetch: (request, init) => new Promise((resolve, reject) => {
        const signal = init && init.signal;
        if (signal) signal.addEventListener('abort', () => reject(new Error('aborted')));
      })
    });
    const started = Date.now();
    const event = await dispatch(worker, 'fetch', navRequest('/standards/'));
    eq(event.result.status, 200, 'status after timeout');
    ok(Date.now() - started < 2000, 'the navigation should not hang');
    ok((await event.result.text()).includes('offline document'), 'body should be the offline page');
  });

  await testAsync('with no cached shell at all the worker still returns a usable document', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), { caches: {} });
    const event = await dispatch(worker, 'fetch', navRequest('/map/'));
    eq(event.result.status, 200, 'status');
    eq(event.result.type, 'default', 'response type');
    const body = await event.result.text();
    ok(/offline/i.test(body), 'the inline fallback must state that the device is offline');
    ok(body.includes('href="/"'), 'the inline fallback must offer a way home');
  });

  await testAsync('a visited route offline comes from cache', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: { [RUNTIME]: { [ORIGIN + '/learn/']: { body: '<title>lesson from cache</title>' } } }
    });
    const event = await dispatch(worker, 'fetch', navRequest('/learn/'));
    eq(event.result.status, 200, 'status');
    ok((await event.result.text()).includes('lesson from cache'), 'cached lesson body');
  });

  await testAsync('the trailing-slash variant of a cached route is found', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: { [RUNTIME]: { [ORIGIN + '/learn/']: { body: '<title>lesson from cache</title>' } } }
    });
    const event = await dispatch(worker, 'fetch', navRequest('/learn'));
    ok((await event.result.text()).includes('lesson from cache'),
      '/learn should resolve to the cached /learn/ document');
  });

  await testAsync('a query string does not defeat the cache', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: { [RUNTIME]: { [ORIGIN + '/standards/']: { body: '<title>standards from cache</title>' } } }
    });
    const event = await dispatch(worker, 'fetch', navRequest('/standards/?ref=share'));
    ok((await event.result.text()).includes('standards from cache'), 'ignoreSearch should apply');
  });

  await testAsync('a healthy network response is returned and cached', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: seedShell(),
      fetch: async () => makeResponse('<title>fresh lesson</title>')
    });
    const event = await dispatch(worker, 'fetch', navRequest('/learn/'));
    ok((await event.result.text()).includes('fresh lesson'), 'network body');
    ok(worker.caches._entries(RUNTIME).includes(ORIGIN + '/learn/'),
      'a successful navigation should be remembered for offline use');
  });

  await testAsync('every navigation outcome is a 200 document (no Response.error anywhere)', async () => {
    const scenarios = [
      { name: 'offline', fetch: async () => { throw new TypeError('Failed to fetch'); } },
      { name: '404', fetch: async () => makeResponse('not found', 404) },
      { name: '500', fetch: async () => makeResponse('boom', 500) }
    ];
    for (const scenario of scenarios) {
      const worker = loadWorker(path.join(ROOT, 'en/sw.js'), { caches: seedShell(), fetch: scenario.fetch });
      const event = await dispatch(worker, 'fetch', navRequest('/itemexam/'));
      eq(event.result.status, 200, scenario.name + ': status');
      eq(event.result.type, 'default', scenario.name + ': type');
    }
    const code = fs.readFileSync(path.join(ROOT, 'en/sw.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    ok(!/Response\.error\s*\(/.test(code), 'the worker must never answer with Response.error()');
  });

  /* --------------------------------------------------- worker: scope of work */

  section('pwa: what the worker does and does not intercept');

  await testAsync('cross-origin requests are left to the network', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), { caches: seedShell() });
    const event = await dispatch(worker, 'fetch', navRequest('https://fonts.example.com/x.woff2'));
    eq(event.response, undefined, 'a cross-origin request must not be intercepted');
  });

  await testAsync('non-GET and range requests are left to the network', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), { caches: seedShell() });
    const post = Object.assign(navRequest('/learn/'), { method: 'POST' });
    eq((await dispatch(worker, 'fetch', post)).response, undefined, 'POST must not be intercepted');

    const rangeHeaders = new Headers();
    rangeHeaders.set('range', 'bytes=0-100');
    const range = Object.assign(assetRequest('/media/hero.webp'), { headers: rangeHeaders });
    eq((await dispatch(worker, 'fetch', range)).response, undefined, 'range requests must not be intercepted');
  });

  await testAsync('a missing asset offline answers 504 instead of throwing', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), { caches: seedShell() });
    const event = await dispatch(worker, 'fetch', assetRequest('/assets/nope.js'));
    ok(event.result, 'the worker should answer asset requests');
    eq(event.result.status, 504, 'status');
  });

  await testAsync('a cached asset is served offline', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: seedShell({ [ORIGIN + '/assets/core.js']: { body: 'cached core' } })
    });
    const event = await dispatch(worker, 'fetch', assetRequest('/assets/core.js'));
    eq(event.result.status, 200, 'status');
    ok((await event.result.text()).includes('cached core'), 'cached asset body');
  });

  /* ------------------------------------------------ worker: lifecycle/updates */

  section('pwa: install, activate and update lifecycle');

  await testAsync('one failing precache URL does not abort the install', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: {},
      cacheOptions: { failingAdds: [ORIGIN + '/'] }
    });
    const event = await dispatch(worker, 'install');
    eq(event.error, undefined, 'install must not reject because one URL failed');
    ok(worker.caches._entries(SHELL).includes(OFFLINE_URL),
      'the offline document must still be precached');
  });

  await testAsync('a new version purges the old caches and claims open pages', async () => {
    const worker = loadWorker(path.join(ROOT, 'en/sw.js'), {
      caches: {
        'auditdose-pwa-shell-20261212-pwa2': { [OFFLINE_URL]: { body: 'old shell' } },
        'auditdose-pwa-runtime-20261212-pwa2': { [ORIGIN + '/learn/']: { body: 'old runtime' } },
        'unrelated-cache': { [ORIGIN + '/x']: { body: 'leave me' } }
      }
    });
    const event = await dispatch(worker, 'activate');
    eq(event.error, undefined, 'activate must not reject');
    const names = await worker.caches.keys();
    ok(!names.includes('auditdose-pwa-shell-20261212-pwa2'), 'the old shell cache must be deleted');
    ok(!names.includes('auditdose-pwa-runtime-20261212-pwa2'), 'the old runtime cache must be deleted');
    ok(names.includes('unrelated-cache'), 'caches outside this app must be left alone');
    eq(worker.calls.claim, 1, 'clients.claim');
  });

  test('the worker only takes over when the user asks it to', () => {
    const source = fs.readFileSync(path.join(ROOT, 'en/sw.js'), 'utf8');
    ok(/message/.test(source), 'the worker must listen for messages');
    ok(!/self\.skipWaiting\(\)\s*;?\s*\}\)\(\)/.test(source), 'skipWaiting must not run at install');
    ok(/data\.type === "SKIP_WAITING"/.test(source), 'SKIP_WAITING handling');
    ok(/\.ok\b/.test(source), 'the worker must check response.ok before using a response');
  });

  return true;
};

if (require.main === module) {
  module.exports()
    .then(() => process.exit(require('./lib/harness').summary()))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
