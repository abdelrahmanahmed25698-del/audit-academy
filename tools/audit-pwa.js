#!/usr/bin/env node
/* Live PWA audit — real network outage, not emulation.

   Playwright's context.setOffline() fails navigations before the service worker
   runs, which makes every offline route look broken. This harness instead keeps
   a persistent browser profile, installs the worker online, closes the browser,
   and relaunches the SAME profile with DNS blackholed ("MAP * ~NOTFOUND").
   Caches survive; the network is genuinely gone.

   Phase 1 (online): register, inspect caches/entries/bytes, manifest, installability.
   Phase 2 (outage): navigate every route, then report which served content, which
   fell back to the offline page and which produced a browser error page.
   Mobile pass: iPhone viewport, manifest wiring, install affordance.

   Usage: node tools/audit-pwa.js [--json /tmp/live-pwa.json] [origin ...]
*/
"use strict";
const fs = require("fs");
const { chromium, devices } = require("/opt/appjet/browser/node_modules/playwright");

const ORIGINS = {
  en: "https://auditdose-en.pages.dev",
  ar: "https://auditdose.pages.dev"
};
/* "/" and "/learn/" are visited online on purpose: that proves runtime caching
   works while every other route proves what a fresh learner gets offline. */
const VISIT_ONLINE = ["/", "/learn/"];
const OFFLINE_ROUTES = ["/", "/learn/", "/calculators/", "/standards/", "/videos/",
  "/map/", "/itemexam/", "/reference/", "/progress/", "/library/", "/reviewroom/",
  "/appliedcases/", "/socpaclinic/", "/offline.html", "/no-such-page-xyz/"];
const OFFLINE_ARGS = ["--no-sandbox", "--host-resolver-rules=MAP * ~NOTFOUND"];

const snapshot = () => {
  const h1 = document.querySelector("h1");
  const text = (document.body && document.body.innerText || "").replace(/\s+/g, " ").trim();
  return {
    title: document.title,
    h1: h1 ? h1.textContent.trim().slice(0, 70) : "",
    textLen: text.length,
    sample: text.slice(0, 110),
    hasNav: !!document.querySelector("nav, .site-foot, a[href]")
  };
};

async function auditOrigin(label, origin) {
  const out = { label, origin, offlineRoutes: [], errors: [] };
  const profile = "/tmp/pwa-prof-" + label;
  fs.rmSync(profile, { recursive: true, force: true });

  /* ---------- phase 1: online ---------- */
  let ctx = await chromium.launchPersistentContext(profile, { args: ["--no-sandbox"] });
  let page = await ctx.newPage();
  await page.goto(origin + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate(() => navigator.serviceWorker.ready).catch(() => {});
  await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
  out.sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return {
      controlled: !!navigator.serviceWorker.controller,
      scope: reg && reg.scope,
      active: reg && reg.active && reg.active.scriptURL,
      waiting: !!(reg && reg.waiting)
    };
  });

  for (const p of VISIT_ONLINE.slice(1))
    await page.goto(origin + p, { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});

  /* Worker source, cache policy and the precache list it actually declares. */
  out.swFile = await page.evaluate(async () => {
    const r = await fetch("/sw.js", { cache: "no-store" });
    const body = await r.text();
    const v = /VERSION\s*=\s*"([^"]+)"/.exec(body);
    const shell = /const SHELL\s*=\s*\[([\s\S]*?)\]/.exec(body);
    return {
      status: r.status,
      cacheControl: r.headers.get("cache-control"),
      bytes: body.length,
      version: v ? v[1] : null,
      shell: shell ? shell[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1)) : [],
      hasSkipWaiting: /SKIP_WAITING/.test(body),
      hasOfflineFallback: /offline\.html/.test(body)
    };
  });

  out.offlineDoc = await page.evaluate(async () => {
    const r = await fetch("/offline.html", { cache: "no-store" });
    const t = await r.text();
    return { status: r.status, bytes: t.length, text: t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) };
  });

  out.caches = await page.evaluate(async () => {
    const out = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      const entries = [];
      for (const req of await cache.keys()) {
        const res = await cache.match(req);
        let bytes = -1;
        try { bytes = (await res.clone().arrayBuffer()).byteLength; } catch (e) {}
        entries.push({ url: req.url.replace(location.origin, ""), bytes });
      }
      out.push({ name, count: entries.length, bytes: entries.reduce((s, e) => s + Math.max(0, e.bytes), 0), entries });
    }
    return out;
  });

  /* Does the page load the precached pwa assets with the same ?v= key? */
  out.pwaAssetRequests = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((e) => e.name.replace(location.origin, ""))
      .filter((u) => /pwa\.(css|js)/.test(u)));

  out.install = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const theme = document.querySelector('meta[name="theme-color"]');
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    const cap = document.querySelector('meta[name="apple-mobile-web-app-capable"], meta[name="mobile-web-app-capable"]');
    let manifest = null;
    if (link) { try { manifest = await (await fetch(link.href)).json(); } catch (e) {} }
    return {
      manifestHref: link ? link.getAttribute("href") : null,
      themeColor: theme ? theme.getAttribute("content") : null,
      appleTouchIcon: apple ? apple.getAttribute("href") : null,
      standaloneMeta: cap ? cap.getAttribute("content") : null,
      display: manifest && manifest.display,
      startUrl: manifest && manifest.start_url,
      scope: manifest && manifest.scope,
      lang: manifest && manifest.lang,
      dir: manifest && manifest.dir,
      icons: manifest ? (manifest.icons || []).map((i) => i.sizes + "/" + (i.purpose || "any")) : [],
      shortcuts: manifest ? (manifest.shortcuts || []).length : 0
    };
  });

  const cdp = await ctx.newCDPSession(page);
  try {
    const inst = await cdp.send("Page.getInstallabilityErrors");
    out.install.errors = (inst.installabilityErrors || []).map((e) => e.errorId);
    const man = await cdp.send("Page.getAppManifest");
    out.install.parseErrors = (man.errors || []).map((e) => e.message);
    const icons = await cdp.send("Page.getManifestIcons");
    out.install.primaryIconBytes = icons.primaryIcon ? Math.round(icons.primaryIcon.length * 0.75) : 0;
  } catch (e) { out.errors.push("cdp: " + e.message); }

  await ctx.close();

  /* ---------- phase 2: real outage, same profile ---------- */
  ctx = await chromium.launchPersistentContext(profile, { args: OFFLINE_ARGS });
  page = await ctx.newPage();
  let reachedHome = false;
  try {
    const res = await page.goto(origin + "/", { waitUntil: "domcontentloaded", timeout: 25000 });
    out.offlineHome = { status: res && res.status(), ...(await page.evaluate(snapshot)) };
    reachedHome = true;
  } catch (e) { out.offlineHome = { error: e.message.split("\n")[0].slice(0, 90) }; }

  if (reachedHome) {
    out.cacheDiagnostics = await page.evaluate(async () => {
      const names = await caches.keys();
      const shellName = names.find((n) => n.includes("shell"));
      const runtimeName = names.find((n) => n.includes("runtime"));
      const shell = shellName ? await caches.open(shellName) : null;
      const runtime = runtimeName ? await caches.open(runtimeName) : null;
      const hit = async (c, k) => { if (!c) return null; const r = await c.match(k); return r ? r.status : null; };
      return {
        shellName, runtimeName,
        shellCount: shell ? (await shell.keys()).length : 0,
        offlineString: await hit(shell, "/offline.html"),
        offlineRequest: await hit(shell, new Request("/offline.html")),
        runtimeLearn: await hit(runtime, "/learn/"),
        runtimeCalc: await hit(runtime, "/calculators/")
      };
    });
    out.offlineAssets = await page.evaluate(async () => {
      const out = [];
      for (const p of ["/assets/core.js", "/media/icon-192.png", "/manifest.webmanifest"]) {
        try { const r = await fetch(p); const b = await r.arrayBuffer(); out.push({ path: p, status: r.status, bytes: b.byteLength }); }
        catch (e) { out.push({ path: p, error: e.name }); }
      }
      return out;
    });
  }

  for (const path of OFFLINE_ROUTES) {
    const row = { path };
    try {
      const res = await page.goto(origin + path, { waitUntil: "domcontentloaded", timeout: 20000 });
      row.status = res && res.status();
      Object.assign(row, await page.evaluate(snapshot));
      row.blank = row.textLen < 40;
    } catch (e) {
      row.error = e.message.split("\n")[0].slice(0, 80);
      row.blank = true;
    }
    out.offlineRoutes.push(row);
  }
  await ctx.close();

  /* ---------- mobile install pass ---------- */
  const mobile = await chromium.launch({ args: ["--no-sandbox"] });
  const mctx = await mobile.newContext({ ...devices["iPhone 13"] });
  const mpage = await mctx.newPage();
  try {
    await mpage.goto(origin + "/?pwa=install", { waitUntil: "domcontentloaded", timeout: 45000 });
    await mpage.waitForTimeout(1500);
    out.mobile = await mpage.evaluate(() => {
      const btn = document.querySelector("#pwa-install-btn");
      const hint = document.querySelector("#pwa-hint");
      return {
        installButton: btn ? btn.textContent.trim().slice(0, 60) : null,
        installVisible: btn ? !!(btn.offsetWidth || btn.offsetHeight) : false,
        hintText: hint ? hint.textContent.trim().slice(0, 80) : null,
        viewportMeta: (document.querySelector('meta[name="viewport"]') || {}).content || null,
        appleTouchIcon: !!document.querySelector('link[rel="apple-touch-icon"]'),
        themeColor: (document.querySelector('meta[name="theme-color"]') || {}).content || null,
        standaloneDisplay: matchMedia("(display-mode: standalone)").matches
      };
    });
  } catch (e) { out.errors.push("mobile: " + e.message.slice(0, 90)); }
  await mobile.close();

  return out;
}

(async () => {
  const argv = process.argv.slice(2);
  const ji = argv.indexOf("--json");
  const jsonPath = ji >= 0 ? argv[ji + 1] : "/tmp/live-pwa.json";
  const picks = argv.filter((a, i) => !a.startsWith("--") && i !== ji + 1);
  const targets = picks.length
    ? picks.map((o) => ({ label: /auditdose-en/.test(o) ? "en" : "ar", origin: o.replace(/\/$/, "") }))
    : Object.entries(ORIGINS).map(([label, origin]) => ({ label, origin }));

  const out = [];
  for (const t of targets) {
    process.stderr.write("auditing " + t.origin + " (online -> outage) ...\n");
    try { out.push(await auditOrigin(t.label, t.origin)); }
    catch (e) { out.push({ label: t.label, origin: t.origin, fatal: String(e).slice(0, 300) }); }
  }
  fs.writeFileSync(jsonPath, JSON.stringify(out, null, 1));

  for (const r of out) {
    if (r.fatal) { console.log(r.label + ": FATAL " + r.fatal); continue; }
    console.log("\n===== " + r.label + " " + r.origin + " =====");
    console.log("sw: controlled=" + r.sw.controlled + " version=" + r.swFile.version +
      " cache-control=" + r.swFile.cacheControl + " skipWaiting=" + r.swFile.hasSkipWaiting);
    console.log("precache(" + r.swFile.shell.length + "): " + r.swFile.shell.join(" "));
    console.log("offline.html: status=" + r.offlineDoc.status + " bytes=" + r.offlineDoc.bytes +
      " text=" + JSON.stringify(r.offlineDoc.text.slice(0, 80)));
    for (const c of r.caches) console.log("cache " + c.name + ": " + c.count + " entries, " + c.bytes + " bytes");
    console.log("pwa asset requests: " + JSON.stringify(r.pwaAssetRequests));
    console.log("install: " + JSON.stringify({ ...r.install, icons: r.install.icons, shortcuts: r.install.shortcuts }));
    console.log("offline home: " + JSON.stringify(r.offlineHome));
    if (r.cacheDiagnostics) console.log("cache diag: " + JSON.stringify(r.cacheDiagnostics));
    if (r.offlineAssets) console.log("offline assets: " + r.offlineAssets.map((a) => a.path + "=" + (a.status || a.error)).join(" "));
    console.log("offline routes:");
    for (const row of r.offlineRoutes)
      console.log("  " + (row.blank ? "BLANK " : "ok    ") + row.path.padEnd(22) +
        " status=" + (row.status || row.error || "-") + " textLen=" + (row.textLen || 0) +
        " h1=" + JSON.stringify(row.h1 || ""));
    console.log("mobile: " + JSON.stringify(r.mobile));
    if (r.errors.length) console.log("errors: " + JSON.stringify(r.errors));
  }
  console.log("\nJSON: " + jsonPath);
})();
