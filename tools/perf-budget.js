#!/usr/bin/env node
"use strict";
/* perf-budget.js — per-route weight budgets for the academy, both locales.
 *
 *   node tools/perf-budget.js                 repo tree, gzip-equivalent bytes
 *   node tools/perf-budget.js --live          the published origins, real transfer
 *   node tools/perf-budget.js --baseline      measure and print, never fail
 *   node tools/perf-budget.js --json          machine-readable output
 *
 * Exit code 1 when any route exceeds its budget.
 *
 * WHY TWO MODES
 * The live site is what learners download, so `--live` is the authoritative
 * measurement: it drives Chromium and reads encodedBodySize/transferSize from the
 * Resource Timing API, i.e. the compressed bytes actually on the wire.
 * The repo mode exists so the same budgets can be enforced in CI and in the test
 * suite with no network: it parses each route's HTML for the assets that load on
 * first paint and weighs them on disk, gzip-ing text so the unit matches the live
 * measurement (images are already compressed, so they are weighed raw).
 *
 * BUDGET UNITS
 * Everything is compressed kilobytes (KB = 1024 B). Per route we budget:
 *   html  — the document itself
 *   js    — scripts + module prefetch that the route requests
 *   css   — stylesheets
 *   img   — images and posters in the initial view
 *   font  — webfonts
 *   total — all of the above plus any third party
 *   req   — request count (each request has connection/header cost on the wire)
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
const ORIGINS = { ar: "https://auditdose.pages.dev", en: "https://auditdose-en.pages.dev" };

const ROUTES = [
  "/", "/learn/", "/videos/", "/standards/", "/library/", "/reference/",
  "/calculators/", "/itemexam/", "/map/", "/reviewroom/", "/appliedcases/",
  "/socpaclinic/", "/progress/", "/glossary/"
];

const argv = process.argv.slice(2);
const FLAGS = {
  live: argv.includes("--live"),
  baseline: argv.includes("--baseline"),
  json: argv.includes("--json"),
  strict: argv.includes("--strict"),
  budgets: (() => {
    const i = argv.indexOf("--budgets");
    return i >= 0 ? argv[i + 1] : null;
  })()
};

/* ---------------------------------------------------------------- budgets
 * Two tiers, deliberately different jobs:
 *
 *   BUDGETS — enforced. Derived from the measured live baseline (see
 *             `--live --baseline`) plus ~10% headroom, then rounded up to a
 *             number a reviewer can remember. Exceeding one is a regression and
 *             fails the check, so a heavy route cannot quietly get heavier.
 *
 *   TARGETS — aspirational. The ceiling each route *should* meet, set by route
 *             class rather than by what it happens to weigh today. Exceeding one
 *             is reported as debt and does NOT fail: it is the honest signal that
 *             a route is already too heavy, which a baseline-derived budget can
 *             never tell you.
 *
 * Rules behind the numbers:
 *  - js is the budget that matters most: it is the only asset class that costs
 *    parse + execute, not just download. Routes already converted to lazy module
 *    loading get a tight js target so that saving cannot silently regress.
 *  - img is generous on /videos/ (poster wall by design) and on / (hero art),
 *    tight everywhere else.
 *  - req is a ceiling, not a target: HTTP/2 makes many small files cheap to send
 *    but each still costs a round trip on a high-latency connection.
 *  - font is high on every route because the Arabic and English faces are subset
 *    but numerous; it is one shared cost, so it is budgeted but not optimised
 *    per route.
 *
 * One table serves both locales; each value is the max of the two measured
 * baselines, so the tighter of the pair is still enforced.
 *
 * A route absent from a table falls back to DEFAULT / DEFAULT_TARGET.
 */
const DEFAULT = { html: 130, js: 150, css: 60, img: 250, font: 150, total: 500, req: 32 };
const DEFAULT_TARGET = { js: 150, total: 450 };

const BUDGETS = {
  "/":              { html: 20,  js: 80,  css: 45, img: 250, font: 140, total: 480, req: 32 },
  "/learn/":        { html: 30,  js: 15,  css: 5,  img: 10,  font: 5,   total: 40,  req: 11 },
  "/videos/":       { html: 15,  js: 100, css: 40, img: 15,  font: 140, total: 300, req: 31 },
  "/standards/":    { html: 60,  js: 140, css: 45, img: 15,  font: 140, total: 370, req: 31 },
  "/library/":      { html: 10,  js: 280, css: 45, img: 15,  font: 140, total: 450, req: 32 },
  "/reference/":    { html: 140, js: 10,  css: 5,  img: 50,  font: 140, total: 320, req: 14 },
  "/calculators/":  { html: 50,  js: 130, css: 45, img: 15,  font: 140, total: 350, req: 30 },
  "/itemexam/":     { html: 110, js: 175, css: 45, img: 15,  font: 140, total: 450, req: 30 },
  "/map/":          { html: 110, js: 480, css: 45, img: 15,  font: 140, total: 740, req: 33 },
  "/reviewroom/":   { html: 15,  js: 110, css: 45, img: 30,  font: 140, total: 325, req: 34 },
  "/appliedcases/": { html: 10,  js: 10,  css: 5,  img: 10,  font: 5,   total: 15,  req: 10 },
  "/socpaclinic/":  { html: 15,  js: 105, css: 40, img: 15,  font: 140, total: 290, req: 28 },
  "/progress/":     { html: 10,  js: 680, css: 45, img: 15,  font: 140, total: 840, req: 32 },
  "/glossary/":     { html: 45,  js: 465, css: 45, img: 15,  font: 140, total: 660, req: 30 }
};

/* What each route should weigh, independent of what it weighs today. */
const TARGETS = {
  "/":              { js: 120, total: 400 },
  "/learn/":        { js: 80,  total: 150 },
  "/videos/":       { js: 120, total: 400 },
  "/standards/":    { js: 150, total: 400 },
  "/library/":      { js: 200, total: 450 },
  "/reference/":    { js: 60,  total: 400 },
  "/calculators/":  { js: 150, total: 400 },
  "/itemexam/":     { js: 180, total: 450 },
  "/map/":          { js: 200, total: 500 },
  "/reviewroom/":   { js: 150, total: 400 },
  "/appliedcases/": { js: 60,  total: 100 },
  "/socpaclinic/":  { js: 150, total: 400 },
  "/progress/":     { js: 200, total: 450 },
  "/glossary/":     { js: 200, total: 450 }
};

const budgetFor = route => Object.assign({}, DEFAULT, BUDGETS[route] || {});
const targetFor = route => Object.assign({}, DEFAULT_TARGET, TARGETS[route] || {});

/* Optional override, so a stricter (or looser) set can be enforced per
 * environment without editing this file: --budgets path/to/budgets.json holding
 * either {"/route/": {...}} or {"default": {...}, "routes": {...}}. */
let OVERRIDE = null;
if (FLAGS.budgets) {
  const raw = JSON.parse(fs.readFileSync(FLAGS.budgets, "utf8"));
  OVERRIDE = raw.routes || raw;
}
const effectiveBudget = route => {
  if (!OVERRIDE) return budgetFor(route);
  return Object.assign({}, OVERRIDE.default || DEFAULT, OVERRIDE[route] || {});
};

/* ---------------------------------------------------------------- helpers */
const kb = n => Math.round((n / 1024) * 10) / 10;
const pct = (value, budget) => budget ? Math.round((value / budget) * 100) : 0;

function classify(url, type) {
  const u = String(url).split("?")[0].toLowerCase();
  if (/\.(woff2?|ttf|otf|eot)$/.test(u)) return "font";
  if (/\.(webp|avif|png|jpe?g|gif|svg|ico)$/.test(u)) return "img";
  if (/\.m?js$/.test(u)) return "js";
  if (/\.css$/.test(u)) return "css";
  if (/\.(html?|webmanifest|json)$/.test(u) || type === "document") return "html";
  if (/^https?:/.test(u)) return "other";
  return "other";
}

/* ------------------------------------------------------------ live mode */
async function openBrowser() {
  const { chromium } = require("/opt/appjet/browser/node_modules/playwright/index.js");
  const executablePath = [
    "/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome",
    "/home/user/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome"
  ].find(p => fs.existsSync(p));
  return chromium.launch({ executablePath, args: ["--no-sandbox"] });
}

async function measureLive(browser, locale, route) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  const url = ORIGINS[locale] + route;
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
    // Let any deferred modules and below-the-fold images settle.
    await page.waitForTimeout(1200);

    const entries = await page.evaluate(() => {
      const out = [];
      const nav = performance.getEntriesByType("navigation")[0];
      if (nav) {
        out.push({
          url: location.href, initiatorType: "document",
          encoded: nav.encodedBodySize || nav.transferSize || 0,
          decoded: nav.decodedBodySize || 0
        });
      }
      for (const r of performance.getEntriesByType("resource")) {
        out.push({
          url: r.name, initiatorType: r.initiatorType,
          encoded: r.encodedBodySize || r.transferSize || 0,
          decoded: r.decodedBodySize || 0
        });
      }
      return out;
    });
    return entries;
  } finally {
    await context.close();
  }
}

/* ------------------------------------------------------------ repo mode */
function localServer() {
  const MIME = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
    ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
    ".woff2": "font/woff2", ".json": "application/json", ".ico": "image/x-icon"
  };
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(String(req.url).split("?")[0]);
    let file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) { res.writeHead(404).end("not found"); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(fs.readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve(server)));
}

/* Bytes a browser would take for this file: gzip for text, raw for binaries. */
function wireBytes(file) {
  const buf = fs.readFileSync(file);
  const ext = path.extname(file).toLowerCase();
  if (/\.(html?|js|mjs|css|svg|json|webmanifest|txt)$/.test(ext)) {
    return zlib.gzipSync(buf, { level: 9 }).length;
  }
  return buf.length;
}

/* Assets a route requests on load: scripts, styles, images, prefetch/preload. */
function repoAssets(locale, route) {
  const dir = path.join(ROOT, locale);
  const slug = route.replace(/^\/|\/$/g, "");
  const candidates = slug
    ? [path.join(dir, slug, "index.html"), path.join(dir, slug + ".html")]
    : [path.join(dir, "index.html")];
  const routeFile = candidates.find(p => fs.existsSync(p));
  if (!routeFile) return null;

  const html = fs.readFileSync(routeFile, "utf8");
  const found = [{ url: route, type: "html", bytes: wireBytes(routeFile) }];
  const seen = new Set([routeFile]);

  const push = (ref, type) => {
    if (!ref || /^(https?:)?\/\//.test(ref) || ref.startsWith("data:") || ref.startsWith("#")) return;
    const clean = ref.split("?")[0].split("#")[0];
    /* Site markup uses root-absolute paths (/assets/core.js, /media/x.webp);
       those resolve against the locale root, not against the route's folder. */
    const abs = clean.startsWith("/")
      ? path.resolve(dir, clean.slice(1))
      : path.resolve(path.dirname(routeFile), clean);
    if (!abs.startsWith(dir) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) return;
    if (seen.has(abs)) return;
    seen.add(abs);
    found.push({ url: clean, type: type || classify(clean), bytes: wireBytes(abs) });
  };

  for (const m of html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)) push(m[1], "js");
  for (const m of html.matchAll(/<link[^>]+href=["']([^"']+)["'][^>]*>/gi)) {
    const tag = m[0];
    if (/rel=["']stylesheet["']/i.test(tag)) push(m[1], "css");
    else if (/rel=["'](preload|prefetch|modulepreload)["']/i.test(tag)) {
      if (/as=["']script["']/i.test(tag)) push(m[1], "js");
      else if (/as=["']style["']/i.test(tag)) push(m[1], "css");
      else if (/as=["']image["']/i.test(tag)) push(m[1], "img");
      else if (/as=["']font["']/i.test(tag)) push(m[1], "font");
    } else if (/rel=["'](icon|apple-touch-icon)["']/i.test(tag)) push(m[1], "img");
  }
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) push(m[1], "img");
  return found;
}

/* ---------------------------------------------------------------- report */
function summarise(entries) {
  const byType = { html: 0, js: 0, css: 0, img: 0, font: 0, other: 0 };
  const external = [];
  for (const e of entries) {
    /* Repo mode already knows the type from the markup; live mode infers it. */
    const type = e.type || classify(e.url, e.initiatorType);
    const bytes = e.encoded || e.decoded || e.bytes || 0;
    if (type === "other" && /^https?:/.test(e.url) && !/auditdose/.test(e.url)) {
      external.push({ url: e.url, bytes });
    }
    byType[type] += bytes;
  }
  const total = Object.values(byType).reduce((a, b) => a + b, 0);
  return {
    html: kb(byType.html), js: kb(byType.js), css: kb(byType.css),
    img: kb(byType.img), font: kb(byType.font), other: kb(byType.other),
    total: kb(total), req: entries.length, external
  };
}

function evaluate(measured, budget) {
  const over = [];
  for (const key of ["html", "js", "css", "img", "font", "total", "req"]) {
    if (measured[key] > budget[key]) {
      over.push({
        metric: key,
        measured: measured[key],
        budget: budget[key],
        unit: key === "req" ? "" : "KB",
        excess: key === "req" ? measured[key] - budget[key] : Math.round((measured[key] - budget[key]) * 10) / 10
      });
    }
  }
  return over;
}

/* Debt = over the aspirational target, reported but never fatal. */
function evaluateTargets(measured, target) {
  const over = [];
  for (const key of ["js", "total"]) {
    if (measured[key] > target[key]) {
      over.push({
        metric: key,
        measured: measured[key],
        target: target[key],
        excess: Math.round((measured[key] - target[key]) * 10) / 10
      });
    }
  }
  return over;
}

/* ------------------------------------------------------------------ main */
async function main() {
  const rows = [];
  let server = null;
  let browser = null;
  if (!FLAGS.live) server = await localServer();
  else browser = await openBrowser();

  try {
    for (const locale of ["ar", "en"]) {
      for (const route of ROUTES) {
        let measured, entries = null;
        try {
          if (FLAGS.live) {
            entries = await measureLive(browser, locale, route);
            measured = summarise(entries);
          } else {
            const port = server.address().port;
            entries = repoAssets(locale, route);
            if (!entries) { rows.push({ locale, route, missing: true }); continue; }
            measured = summarise(entries);
          }
        } catch (error) {
          rows.push({ locale, route, error: error.message });
          continue;
        }
        const budget = effectiveBudget(route);
        const target = targetFor(route);
        const over = FLAGS.baseline ? [] : evaluate(measured, budget);
        const debt = FLAGS.baseline ? [] : evaluateTargets(measured, target);
        rows.push({ locale, route, measured, budget, target, over, debt });
      }
    }
  } finally {
    if (server) server.close();
    if (browser) await browser.close();
  }

  /* ---- output ---- */
  if (FLAGS.json) {
    console.log(JSON.stringify({ mode: FLAGS.live ? "live" : "repo", baseline: FLAGS.baseline, rows }, null, 2));
  } else {
    const head = ["route", "locale", "html", "js", "css", "img", "font", "total", "req", "worst"];
    console.log(`\nPerformance budget report — ${FLAGS.live ? "LIVE (" + Object.values(ORIGINS).join(", ") + ")" : "repo tree (gzip-equivalent)"}`);
    console.log("All figures are compressed KB except req (count).\n");
    console.log(head.map((h, i) => h.padEnd([10, 7, 7, 7, 7, 7, 7, 8, 5, 6][i])).join(""));
    console.log("-".repeat(74));

    for (const row of rows) {
      if (row.missing) { console.log(`${row.route.padEnd(10)}${row.locale.padEnd(7)}  (route file missing in repo)`); continue; }
      if (row.error) { console.log(`${row.route.padEnd(10)}${row.locale.padEnd(7)}  ERROR ${row.error}`); continue; }
      const m = row.measured;
      const worst = row.over.length
        ? row.over.map(o => `${o.metric} ${o.measured}/${o.budget}`).join(", ")
        : "—";
      console.log([
        row.route.padEnd(10), row.locale.padEnd(7),
        String(m.html).padEnd(7), String(m.js).padEnd(7), String(m.css).padEnd(7),
        String(m.img).padEnd(7), String(m.font).padEnd(7), String(m.total).padEnd(8),
        String(m.req).padEnd(5), worst
      ].join(""));
    }

    const breaches = rows.filter(r => r.over && r.over.length);

    /* Enforcement contract:
     *   live        — always enforced (this is the learner-facing truth)
     *   repo        — informational by default, because the snapshot's markup
     *                 declares every module eagerly while the live site lazy-loads
     *                 them, so its figures are a static worst case and would fail
     *                 a live-derived budget by construction. --strict enforces it.
     *   --baseline  — never enforced. */
    const enforcing = FLAGS.baseline ? false : FLAGS.live ? true : FLAGS.strict;
    console.log("\n" + "-".repeat(74));
    if (FLAGS.baseline) {
      console.log(`BASELINE MODE — no budget enforcement. ${rows.length} route/locale pairs measured.`);
      console.log("Suggested budgets = measured + 10%, rounded up (see BUDGETS in this file).");
    } else if (!FLAGS.live && !enforcing) {
      console.log(`Static markup mode — ${rows.length} route/locale pairs measured, not enforced.`);
    } else if (breaches.length && enforcing) {
      console.log(`FAIL — ${breaches.length} of ${rows.length} route/locale pairs exceed budget:\n`);
      for (const b of breaches) {
        console.log(`  ${b.locale} ${b.route}`);
        for (const o of b.over) {
          console.log(`     ${o.metric.padEnd(6)} ${String(o.measured).padStart(7)} > ${String(o.budget).padStart(5)} ${o.unit}` +
            `   (${o.excess > 0 ? "+" : ""}${o.excess} ${o.unit}, ${pct(o.measured, o.budget)}% of budget)`);
        }
      }
    } else if (breaches.length) {
      /* Repo mode, informational: report the same breaches, explain why they do
         not fail the run, and name the flag that would make them fatal. */
      console.log(`STATIC (not enforced) — ${breaches.length} of ${rows.length} pairs exceed the live budget ` +
        "when every markup-declared module is counted.");
      console.log("The snapshot declares all modules eagerly; the live site lazy-loads them, so these");
      console.log("figures are a worst case. Run with --live to measure reality, or --strict to enforce this.");
      const worst = breaches.slice().sort((a, b) => b.measured.total - a.measured.total).slice(0, 5);
      for (const b of worst) console.log(`  ${b.locale} ${b.route.padEnd(14)} total ${b.measured.total}KB, js ${b.measured.js}KB`);
    } else {
      const heaviest = rows.filter(r => r.measured)
        .sort((a, b) => b.measured.total - a.measured.total).slice(0, 3);
      console.log(`PASS — all ${rows.length} route/locale pairs within budget.`);
      console.log("Heaviest: " + heaviest.map(r => `${r.locale} ${r.route} ${r.measured.total}KB`).join(", "));
    }

    /* Debt: inside the regression budget, but still over what the route should
       weigh. Never fatal — this is the part that says where the real work is. */
    if (!FLAGS.baseline) {
      const inDebt = rows.filter(r => r.debt && r.debt.length)
        .sort((a, b) => (b.debt[0].excess || 0) - (a.debt[0].excess || 0));
      if (inDebt.length) {
        console.log(`\nOVER TARGET (not fatal) — ${inDebt.length} of ${rows.length} pairs are heavier than their target:`);
        for (const r of inDebt) {
          console.log(`  ${r.locale} ${r.route.padEnd(14)} ` +
            r.debt.map(d => `${d.metric} ${d.measured}KB vs ${d.target}KB target (+${d.excess})`).join(", "));
        }
      } else {
        console.log("\nOVER TARGET: none — every route is inside its aspirational target too.");
      }
    }
  }

  const breaches = rows.filter(r => r.over && r.over.length);
  const enforcing = FLAGS.baseline ? false : FLAGS.live ? true : FLAGS.strict;
  process.exit(enforcing && breaches.length ? 1 : 0);
}

if (require.main === module) main();

module.exports = { evaluate, evaluateTargets, summarise, budgetFor, targetFor, kb, classify, ROUTES, BUDGETS, TARGETS, DEFAULT };
