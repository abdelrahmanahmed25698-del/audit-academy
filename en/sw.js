/* Audit Dose service worker — prototype v3 (appjet branch).
 *
 * Why this exists: the worker currently deployed (20261212-pwa2) keeps the home
 * page and already-visited routes available offline, but every uncached route
 * showed the browser's own network-error page instead of the offline document.
 * Measured on both live origins under a real DNS outage: /offline.html was in
 * the cache and matchable (status 200), yet navigating to /calculators/ gave
 * net::ERR_FAILED. The defect is in the navigation path, not the cache:
 *
 *   1. `return fresh` ran without checking `fresh.ok`, so any error response
 *      was handed to the browser as if it were a page;
 *   2. the offline fallback lived only inside `catch`, and the chain ended in
 *      `Response.error()` — which the browser renders as its own error page;
 *   3. `fetch()` had no timeout, so a stalled connection could hang a
 *      navigation with no way out;
 *   4. `cache.addAll()` in install aborted the whole precache if one URL
 *      failed, leaving an installed app with no shell at all.
 *
 * Every navigation here ends in a usable 200 document: network, then cache,
 * then the offline page, then a built-in inline fallback. Never Response.error().
 */
const VERSION = "20261212-pwa3";
const CACHE_PREFIX = "auditdose-pwa-";
const SHELL_CACHE = CACHE_PREFIX + "shell-" + VERSION;
const RUNTIME_CACHE = CACHE_PREFIX + "runtime-" + VERSION;
const OFFLINE_URL = "/offline.html";
const NAV_TIMEOUT_MS = 4000;
const MAX_RUNTIME_ENTRIES = 160;

/* Precache the shell. The offline document is the one asset that must never be
 * missing, so it is first in the list and failures are per-item. */
const PRECACHE = [
  OFFLINE_URL,
  "/",
  "/manifest.webmanifest",
  "/media/icon-192.png",
  "/media/icon-512.png",
  "/media/icon-maskable-512.png"
];

const ASSET_RE = /^\/(assets|media)\//;

/* Last-resort document, used only if the cached offline page cannot be read.
 * Bilingual and dependency-free so it renders with no network and no CSS. */
const FALLBACK_HTML = [
  '<!DOCTYPE html><html lang="en" dir="ltr"><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>Offline</title><style>',
  'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f7f8fb;color:#0a1a36;',
  'font:16px/1.7 system-ui,-apple-system,"Segoe UI",Tahoma,Arial,sans-serif}',
  'main{max-width:30rem;padding:28px;background:#fff;border:1px solid #dbe1ea;border-radius:16px;text-align:center}',
  'h1{font-size:1.3rem;margin:0 0 .6rem}p{color:#4a5568;margin:0 0 .9rem}a{color:#0f62fe;font-weight:600}',
  '</style><main><h1>You&rsquo;re offline</h1>',
  '<p>This page isn&rsquo;t saved on this device.</p>',
  '<p dir="rtl" lang="ar">لا يوجد اتصال — هذه الصفحة غير محفوظة على جهازك.</p>',
  '<p><a href="/">Home &middot; الرئيسية</a></p></main></html>'
].join("");

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(PRECACHE.map((url) =>
      cache.add(new Request(url, { cache: "reload" })).catch(() => {})
    ));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== SHELL_CACHE && key !== RUNTIME_CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

/* The page offers "reload" only after the user asks for it, so an update never
 * swaps the app underneath someone mid-lesson. */
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.headers.has("range")) return;

  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate" || req.destination === "document") {
    event.respondWith(handleNavigation(req));
    return;
  }
  if (ASSET_RE.test(url.pathname)) {
    event.respondWith(handleAsset(req, event));
  }
});

/* ---------------------------------------------------------------- navigation */

async function handleNavigation(req) {
  const fresh = await fromNetwork(req);
  if (fresh) return fresh;

  const hit = await fromCache(req);
  if (hit) return hit;

  return offlineDocument();
}

/* Network first, so a lesson is never stale. Returns null instead of throwing
 * or handing back an error page: the caller then falls through to the cache. */
async function fromNetwork(req) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NAV_TIMEOUT_MS);
  try {
    const res = await fetch(req, { signal: controller.signal });
    if (!res || !res.ok) return null;
    /* Await the write: a navigation cached after the response is delivered can
     * be lost if the worker is torn down first, which is how a visited lesson
     * silently stops being available offline. */
    await remember(req, res.clone());
    return res;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* Runtime cache, then shell, and for each the exact URL and the
 * trailing-slash variant, with and without the query string. */
async function fromCache(req) {
  const variants = urlVariants(req.url);
  for (const name of [RUNTIME_CACHE, SHELL_CACHE]) {
    const cache = await caches.open(name);
    for (const candidate of variants) {
      const hit = (await cache.match(candidate)) || (await cache.match(candidate, { ignoreSearch: true }));
      if (hit) return hit;
    }
  }
  return null;
}

function urlVariants(raw) {
  const out = [raw];
  try {
    const url = new URL(raw);
    const path = url.pathname;
    const alt = path.endsWith("/") ? path.replace(/\/+$/, "") : path + "/";
    if (alt && alt !== path) {
      const clone = new URL(raw);
      clone.pathname = alt;
      out.push(clone.href);
    }
  } catch (_) { /* keep the raw URL only */ }
  return out;
}

async function offlineDocument() {
  try {
    for (const name of [SHELL_CACHE, RUNTIME_CACHE]) {
      const cache = await caches.open(name);
      const hit = await cache.match(OFFLINE_URL);
      if (hit) return hit;
    }
  } catch (_) { /* fall through to the inline document */ }
  return new Response(FALLBACK_HTML, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" }
  });
}

/* -------------------------------------------------------------------- assets */

async function handleAsset(req, event) {
  const runtime = await caches.open(RUNTIME_CACHE);
  /* Precached shell assets (the icons, the offline page) live in the shell
   * cache, so a miss in the runtime cache is not a real miss. Search ignores the
   * cache-busting query, so /assets/core.js?v=123 still answers a bare request. */
  const cached = (await runtime.match(req, { ignoreSearch: true })) ||
    (await caches.match(req, { ignoreSearch: true }));

  /* One fetch, reused for both paths: the old version fetched twice on a miss,
   * so a slow network paid for the asset twice and a transient failure could
   * throw away a response it had already received. */
  const refresh = fetch(req)
    .then(async (res) => {
      if (!res || !res.ok) return null;
      await remember(req, res.clone());
      return res;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }
  const fresh = await refresh;
  if (fresh && fresh.ok) return fresh;
  return new Response("", { status: 504, statusText: "Offline" });
}

/* ---------------------------------------------------------------- runtime DB */

async function remember(req, res) {
  try {
    const cache = await caches.open(RUNTIME_CACHE);
    await cache.put(req, res);
    const keys = await cache.keys();
    if (keys.length > MAX_RUNTIME_ENTRIES) {
      await Promise.all(keys.slice(0, keys.length - MAX_RUNTIME_ENTRIES).map((key) => cache.delete(key)));
    }
  } catch (_) { /* quota or opaque response: caching is best-effort */ }
}
