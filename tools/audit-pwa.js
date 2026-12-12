#!/usr/bin/env node
/* Live PWA audit — measures what actually happens offline, not what the worker
   claims. For each origin it installs the service worker, enumerates the real
   cache contents (entry counts, byte sizes, empty entries), asks Chrome for its
   installability verdict, then cuts the network and navigates every route.

   Usage: node tools/audit-pwa.js [origin ...] [--json /tmp/live-pwa.json]
*/
"use strict";
const fs = require("fs");
const { chromium } = require("/opt/appjet/browser/node_modules/playwright");

const ORIGINS = {
  en: "https://auditdose-en.pages.dev",
  ar: "https://auditdose.pages.dev"
};
const ROUTES = ["/", "/learn/", "/calculators/", "/standards/", "/videos/",
  "/map/", "/itemexam/", "/reference/", "/progress/", "/library/",
  "/reviewroom/", "/appliedcases/", "/socpaclinic/", "/no-such-page-xyz/"];
const ASSETS = ["/assets/core.js", "/assets/enhance.css", "/media/icon-192.png",
  "/manifest.webmanifest"];

/* Live pages run a boot script that can navigate while we are probing, which
   destroys the execution context mid-evaluate. Retry instead of losing the run. */
async function safeEval(page, fn, arg, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try { return await page.evaluate(fn, arg); }
    catch (e) {
      if (!/context was destroyed|navigat/i.test(e.message) || i === tries - 1) throw e;
      await page.waitForLoadState("domcontentloaded", { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(400);
    }
  }
}

async function measureCaches(page) {
  return safeEval(page, async () => {
    const out = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      const entries = [];
      for (const req of keys) {
        const res = await cache.match(req);
        let bytes = -1;
        try { bytes = (await res.clone().arrayBuffer()).byteLength; } catch (e) {}
        entries.push({ url: req.url.replace(location.origin, ""), bytes, status: res.status });
      }
      out.push({ name, count: entries.length, entries });
    }
    return out;
  });
}

async function audit(origin, label, browser) {
  const result = { label, origin, errors: [], routes: [], assets: [], sw: {} };
  const context = await browser.newContext();
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => consoleErrors.push("pageerror: " + String(e).slice(0, 160)));

  await page.goto(origin + "/", { waitUntil: "domcontentloaded", timeout: 45000 });
  result.sw.registered = await safeEval(page, async () => {
    if (!("serviceWorker" in navigator)) return { supported: false };
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((r) => setTimeout(() => r(null), 10000))
    ]);
    if (!reg) return { supported: true, ready: false };
    return {
      supported: true, ready: true, scope: reg.scope,
      scriptURL: (reg.active && reg.active.scriptURL) || "",
      state: (reg.active && reg.active.state) || ""
    };
  });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
  result.sw.controller = await safeEval(page, () => !!navigator.serviceWorker.controller);

  try { result.caches = await measureCaches(page); } catch (e) { result.errors.push("caches: " + e.message); }

  /* Chrome's own installability verdict + parsed manifest. */
  try {
    const cdp = await context.newCDPSession(page);
    const man = await cdp.send("Page.getAppManifest");
    result.install = {
      manifestUrl: man.url,
      parseErrors: (man.errors || []).map((e) => e.message),
      displayMode: (man.data || "").includes('"display"') ? JSON.parse(man.data).display : null,
      iconCount: ((man.data && JSON.parse(man.data).icons) || []).length
    };
    const inst = await cdp.send("Page.getInstallabilityErrors");
    result.install.errors = (inst.installabilityErrors || []).map((e) => e.errorId);
    try {
      const icons = await cdp.send("Page.getManifestIcons");
      result.install.primaryIconBytes = icons.primaryIcon ? Math.round(icons.primaryIcon.length * 0.75) : 0;
    } catch (e) {}
  } catch (e) { result.errors.push("cdp: " + e.message); }

  /* Real offline navigation. */
  await context.setOffline(true);
  for (const path of ROUTES) {
    const row = { path };
    const before = consoleErrors.length;
    try {
      const res = await page.goto(origin + path, { waitUntil: "domcontentloaded", timeout: 20000 });
      row.httpStatus = res ? res.status() : null;
      await page.waitForTimeout(250);
      const snap = await safeEval(page, () => {
        const h1 = document.querySelector("h1");
        const body = document.body;
        const text = (body && body.innerText || "").replace(/\s+/g, " ").trim();
        return {
          title: document.title,
          h1: h1 ? h1.textContent.trim().slice(0, 80) : "",
          textLen: text.length,
          sample: text.slice(0, 120),
          hasNav: !!document.querySelector("nav, .site-foot"),
          styled: getComputedStyle(document.body).backgroundColor
        };
      });
      Object.assign(row, snap);
      row.blank = snap.textLen < 40;
      row.newConsoleErrors = consoleErrors.slice(before);
    } catch (e) {
      row.failed = String(e.message).split("\n")[0].slice(0, 140);
      row.blank = true;
    }
    result.routes.push(row);
  }

  /* Which assets resolve from cache while offline. */
  result.assets = await safeEval(page, async (list) => {
    const out = [];
    for (const path of list) {
      try {
        const res = await fetch(path, { cache: "no-store" });
        const buf = await res.arrayBuffer();
        out.push({ path, status: res.status, bytes: buf.byteLength });
      } catch (e) { out.push({ path, status: 0, error: String(e).slice(0, 80) }); }
    }
    return out;
  }, ASSETS);

  await context.close();
  return result;
}

(async () => {
  const argv = process.argv.slice(2);
  const jsonIdx = argv.indexOf("--json");
  const jsonPath = jsonIdx >= 0 ? argv[jsonIdx + 1] : "/tmp/live-pwa.json";
  const picks = argv.filter((a, i) => !a.startsWith("--") && i !== jsonIdx + 1);
  const targets = picks.length
    ? picks.map((o) => ({ label: o.includes("auditdose-en") ? "en" : "ar", origin: o.replace(/\/$/, "") }))
    : Object.entries(ORIGINS).map(([label, origin]) => ({ label, origin }));

  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const out = [];
  for (const t of targets) {
    process.stderr.write("auditing " + t.origin + " ...\n");
    try { out.push(await audit(t.origin, t.label, browser)); }
    catch (e) { out.push({ label: t.label, origin: t.origin, fatal: String(e).slice(0, 300) }); }
  }
  await browser.close();
  fs.writeFileSync(jsonPath, JSON.stringify(out, null, 1));

  for (const r of out) {
    if (r.fatal) { console.log(r.label + ": FATAL " + r.fatal); continue; }
    console.log("\n=== " + r.label + " " + r.origin + " ===");
    console.log("SW ready=" + (r.sw.ready) + " controller=" + r.sw.controller + " scope=" + r.sw.scope);
    for (const c of r.caches || [])
      console.log("  cache " + c.name + ": " + c.count + " entries" +
        (c.entries.filter((e) => e.bytes === 0).length
          ? " | EMPTY: " + c.entries.filter((e) => e.bytes === 0).map((e) => e.url).join(", ")
          : ""));
    console.log("  installability errors: " + JSON.stringify((r.install && r.install.errors) || []) +
      " manifestErrors=" + JSON.stringify((r.install && r.install.parseErrors) || []));
    console.log("  offline routes:");
    for (const row of r.routes)
      console.log("   " + (row.blank ? "BLANK" : " ok  ") + " " + row.path.padEnd(24) +
        " status=" + (row.httpStatus || row.failed || "-") +
        " textLen=" + (row.textLen || 0) + " h1=" + JSON.stringify(row.h1 || "") +
        (row.newConsoleErrors && row.newConsoleErrors.length ? " errs=" + row.newConsoleErrors.length : ""));
    console.log("  offline assets: " + r.assets.map((a) => a.path + "=" + (a.status || a.error)).join(" "));
  }
  console.log("\nJSON: " + jsonPath);
})();
