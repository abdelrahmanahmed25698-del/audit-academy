#!/usr/bin/env node
"use strict";
/* audit-media.js — image and poster weight audit for the academy, both locales.
 *
 *   node tools/audit-media.js                 repo images + <img> markup rules
 *   node tools/audit-media.js --live          per-route weight via a real browser
 *   node tools/audit-media.js --live --mobile same, at a 390 px viewport
 *   node tools/audit-media.js --play          what a click-to-play video really costs
 *   node tools/audit-media.js --optimise      re-encode to display size, measured bytes
 *   node tools/audit-media.js --json          machine-readable output
 *
 * Exit code 1 when an ERROR-level finding is reported.
 *
 * Measurement rules that keep the numbers honest:
 *  - bytes come from the network (transferSize / content-length), never from estimates;
 *  - "oversize" is intrinsic pixels vs CSS pixels x devicePixelRatio at the measured viewport,
 *    so a 624 px image in a 374 px box on a 2x screen is NOT called oversized;
 *  - re-encode savings are produced by actually encoding the file and weighing the result.
 */
const fs = require("fs");
const path = require("path");
const https = require("https");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const ORIGINS = { ar: "https://auditdose.pages.dev", en: "https://auditdose-en.pages.dev" };
const ROUTES = ["/", "/learn/", "/videos/", "/standards/", "/library/", "/reference/",
  "/calculators/", "/itemexam/", "/map/", "/reviewroom/", "/appliedcases/", "/socpaclinic/"];
const IMG_EXT = /\.(webp|png|jpe?g|gif|avif)$/i;

const argv = process.argv.slice(2);
const FLAGS = {
  live: argv.includes("--live"),
  mobile: argv.includes("--mobile"),
  play: argv.includes("--play"),
  optimise: argv.includes("--optimise"),
  json: argv.includes("--json")
};

/* ---------- findings ---------- */
const findings = [];
function add(level, loc, route, code, msg, extra) {
  findings.push(Object.assign({ level, loc, route, code, msg }, extra || {}));
}

/* ---------- tiny http client (sequential, bounded retries) ---------- */
function get(url, opts) {
  const options = Object.assign({ headers: { "user-agent": "audit-media/1.0", "accept-encoding": "identity" } }, opts || {});
  return new Promise((resolve, reject) => {
    const req = https.get(url, options, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const next = new URL(res.headers.location, url).toString();
        return resolve(get(next, opts));
      }
      const chunks = [];
      let total = 0;
      res.on("data", c => { chunks.push(c); total += c.length; });
      res.on("end", () => resolve({
        status: res.statusCode,
        headers: res.headers,
        bytes: total,
        body: Buffer.concat(chunks)
      }));
    });
    req.setTimeout(20000, () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}
async function getRetry(url, tries) {
  let last;
  for (let i = 0; i < (tries || 3); i++) {
    try { return await get(url); } catch (e) { last = e; await new Promise(r => setTimeout(r, 400 * (i + 1))); }
  }
  throw last;
}

/* ---------- intrinsic dimensions, parsed from the bytes ---------- */
function dims(buf) {
  if (buf.length > 30 && buf.slice(0, 4).toString("ascii") === "RIFF" && buf.slice(8, 12).toString("ascii") === "WEBP") {
    const kind = buf.slice(12, 16).toString("ascii");
    if (kind === "VP8 ") {
      const i = buf.indexOf(Buffer.from([0x9d, 0x01, 0x2a]));
      if (i > 0 && i + 7 <= buf.length) return { format: "webp", w: buf.readUInt16LE(i + 3) & 0x3fff, h: buf.readUInt16LE(i + 5) & 0x3fff };
    }
    if (kind === "VP8L") {
      const b = buf.readUInt32LE(21);
      return { format: "webp", w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
    }
    if (kind === "VP8X") {
      const w = buf.readUIntLE(24, 3) + 1, h = buf.readUIntLE(27, 3) + 1;
      return { format: "webp", w, h };
    }
    return { format: "webp", w: 0, h: 0 };
  }
  if (buf.length > 24 && buf[0] === 0x89 && buf.slice(1, 4).toString("ascii") === "PNG") {
    return { format: "png", w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { format: "jpeg", h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      const len = buf.readUInt16BE(i + 2);
      if (!len) break;
      i += 2 + len;
    }
    return { format: "jpeg", w: 0, h: 0 };
  }
  if (buf.slice(0, 4).toString("ascii") === "GIF8") {
    return { format: "gif", w: buf.readUInt16LE(6), h: buf.readUInt16LE(8) };
  }
  if (buf.length > 12 && buf.slice(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.slice(8, 12).toString("ascii");
    return { format: brand.startsWith("avif") || brand.startsWith("avis") ? "avif" : "heic", w: 0, h: 0 };
  }
  if (/^\s*<svg|^\s*<\?xml[\s\S]{0,200}<svg/i.test(buf.slice(0, 400).toString("utf8"))) {
    const m = buf.slice(0, 2000).toString("utf8").match(/viewBox\s*=\s*["']([\d.\-]+)[ ,]+([\d.\-]+)[ ,]+([\d.\-]+)[ ,]+([\d.\-]+)/i);
    const wm = buf.slice(0, 2000).toString("utf8").match(/\bwidth\s*=\s*["'](\d+)/i);
    return { format: "svg", w: m ? Math.round(Number(m[3])) : (wm ? Number(wm[1]) : 0), h: m ? Math.round(Number(m[4])) : 0 };
  }
  return { format: "unknown", w: 0, h: 0 };
}

/* ---------- repo mode ---------- */
function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === ".git" || name === "node_modules") continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function repoMode() {
  const files = walk(ROOT, []);
  const media = files.filter(f => /[\\/](ar|en)[\\/](media[\\/]|[^\\/]*\.(png|ico)$)/i.test(f) && IMG_EXT.test(f) || /\.ico$/i.test(f));
  const rows = [];
  for (const f of media) {
    const rel = path.relative(ROOT, f).split(path.sep).join("/");
    const buf = fs.readFileSync(f);
    const d = dims(buf);
    rows.push({ path: rel, bytes: buf.length, format: d.format, w: d.w, h: d.h });
  }
  rows.sort((a, b) => b.bytes - a.bytes);

  const html = files.filter(f => /[\\/](ar|en)[\\/].*\.html$/.test(f));
  let imgCount = 0, noDims = 0, noLazy = 0, noSrcset = 0, noDecoding = 0;
  const offenders = {};
  for (const f of html) {
    const rel = path.relative(ROOT, f).split(path.sep).join("/");
    const src = fs.readFileSync(f, "utf8");
    const tags = src.match(/<img\b[^>]*>/gi) || [];
    for (const tag of tags) {
      imgCount++;
      const srcM = tag.match(/\bsrc\s*=\s*["']([^"']+)/i);
      const url = srcM ? srcM[1] : "(none)";
      const key = rel.split("/")[0] + ":" + url;
      offenders[key] = offenders[key] || { loc: rel.split("/")[0], url, pages: 0, missing: new Set() };
      offenders[key].pages++;
      if (!/\bwidth\s*=/i.test(tag) || !/\bheight\s*=/i.test(tag)) { noDims++; offenders[key].missing.add("width/height"); }
      if (!/\bloading\s*=\s*["']lazy/i.test(tag)) { noLazy++; offenders[key].missing.add("loading=lazy"); }
      if (!/\bsrcset\s*=/i.test(tag)) { noSrcset++; offenders[key].missing.add("srcset"); }
      if (!/\bdecoding\s*=/i.test(tag)) { noDecoding++; offenders[key].missing.add("decoding"); }
    }
  }
  if (noDims) add("WARN", "both", "all", "NO_DIMENSIONS", imgCount + " <img> tags, " + noDims + " without width+height (layout shift risk)");
  if (noLazy) add("WARN", "both", "all", "NO_LAZY", noLazy + " <img> tags without loading=lazy");
  if (noSrcset) add("WARN", "both", "all", "NO_SRCSET", noSrcset + " <img> tags without srcset (one file for every screen)");
  return { mode: "repo", images: rows, markup: { imgCount, noDims, noLazy, noSrcset, noDecoding }, offenders };
}

/* ---------- live mode ---------- */
async function liveMode() {
  const { chromium } = require("/opt/appjet/browser/node_modules/playwright");
  const browser = await chromium.launch();
  const viewport = FLAGS.mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 };
  const dpr = FLAGS.mobile ? 3 : 1;
  const out = [];
  for (const [loc, origin] of Object.entries(ORIGINS)) {
    for (const route of ROUTES) {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr });
      const page = await ctx.newPage();
      try {
        await page.goto(origin + route, { waitUntil: "load", timeout: 45000 });
        await page.waitForTimeout(2200);
        const data = await page.evaluate(() => {
          const rt = performance.getEntriesByType("resource")
            .filter(e => e.initiatorType === "img" || /\.(webp|png|jpe?g|gif|avif|svg)(\?|$)/i.test(e.name))
            .map(e => ({ url: e.name, transfer: e.transferSize, encoded: e.encodedBodySize }));
          const imgs = Array.from(document.images).map(img => {
            const r = img.getBoundingClientRect();
            return {
              url: img.currentSrc || img.src,
              natW: img.naturalWidth, natH: img.naturalHeight,
              dispW: Math.round(r.width), dispH: Math.round(r.height),
              top: Math.round(r.top + window.scrollY),
              loading: img.getAttribute("loading"),
              decoding: img.getAttribute("decoding"),
              srcset: img.getAttribute("srcset"),
              sizes: img.getAttribute("sizes"),
              hasDims: img.hasAttribute("width") && img.hasAttribute("height"),
              cls: String(img.className || "")
            };
          });
          return { rt, imgs, dpr: window.devicePixelRatio, vw: innerWidth, vh: innerHeight };
        });
        const bytes = data.rt.reduce((s, e) => s + (e.transfer || 0), 0);
        const per = data.rt.map(e => {
          const dom = data.imgs.find(i => i.url === e.url) || {};
          const needW = Math.ceil((dom.dispW || 0) * data.dpr);
          const ratio = needW && dom.natW ? +(dom.natW / needW).toFixed(2) : null;
          return {
            url: e.url.replace(origin, ""), bytes: e.transfer, natW: dom.natW || null, natH: dom.natH || null,
            dispW: dom.dispW || null, dispH: dom.dispH || null, needW, oversize: ratio,
            loading: dom.loading, decoding: dom.decoding, srcset: !!dom.srcset, hasDims: !!dom.hasDims,
            aboveFold: dom.top !== undefined ? dom.top < data.vh : null
          };
        });
        out.push({ loc, route, bytes, count: data.rt.length, images: per, dpr: data.dpr, vw: data.vw });
        // findings
        for (const p of per) {
          if (p.oversize && p.oversize >= 3) add("WARN", loc, route, "OVERSIZE",
            p.url + " is " + p.natW + "px wide but needs " + p.needW + "px (" + p.oversize + "x)", { url: p.url });
          if (p.loading !== "lazy" && p.aboveFold === false) add("WARN", loc, route, "EAGER_BELOW_FOLD",
            p.url + " is below the fold but not loading=lazy", { url: p.url });
          if (!p.hasDims) add("WARN", loc, route, "NO_DIMENSIONS", p.url + " has no width/height attributes", { url: p.url });
          if (!p.srcset) add("INFO", loc, route, "NO_SRCSET", p.url + " has no srcset", { url: p.url });
        }
      } catch (e) {
        add("ERROR", loc, route, "LOAD_FAILED", e.message.split("\n")[0]);
      }
      await ctx.close();
    }
  }
  await browser.close();
  return { mode: "live", viewport, dpr, routes: out };
}

/* ---------- play mode: what one video actually costs ---------- */
async function playMode() {
  const { chromium } = require("/opt/appjet/browser/node_modules/playwright");
  const browser = await chromium.launch();
  const out = [];
  for (const [loc, origin] of Object.entries(ORIGINS)) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    try {
      await page.goto(origin + "/videos/", { waitUntil: "load", timeout: 45000 });
      await page.waitForTimeout(2000);
      const before = await page.evaluate(() => performance.getEntriesByType("resource")
        .filter(e => /\.(webp|png|jpe?g|mp4)/i.test(e.name)).reduce((s, e) => s + (e.transferSize || 0), 0));
      // click the first play control in the gallery
      const played = await page.evaluate(async () => {
        const slot = document.querySelector('[data-academy-video]');
        if (!slot) return { error: "no slot" };
        const btn = slot.querySelector("button, [role=button]");
        if (btn) btn.click(); else slot.click();
        await new Promise(r => setTimeout(r, 2500));
        const v = document.querySelector("video[poster]");
        if (!v) return { error: "no video element after click" };
        const r = v.getBoundingClientRect();
        return { poster: v.poster, preload: v.preload, dispW: Math.round(r.width), dispH: Math.round(r.height) };
      });
      const after = await page.evaluate(() => performance.getEntriesByType("resource")
        .filter(e => /\.(webp|png|jpe?g|mp4)/i.test(e.name))
        .map(e => ({ url: e.name, bytes: e.transferSize, type: e.initiatorType })));
      out.push({ loc, before, played, media: after.filter(e => /\.(webp|mp4)$/i.test(e.url)), total: after.reduce((s, e) => s + (e.bytes || 0), 0) });
    } catch (e) {
      add("ERROR", loc, "/videos/", "PLAY_FAILED", e.message.split("\n")[0]);
    }
    await ctx.close();
  }
  await browser.close();
  return { mode: "play", results: out };
}

/* ---------- optimise mode: encode at the size the screen needs ---------- */
function encode(buf, src, widths, format) {
  const results = [];
  const tmpIn = "/tmp/audit-media-in";
  fs.writeFileSync(tmpIn, buf);
  for (const w of widths) {
    const outFile = "/tmp/audit-media-out." + format;
    try {
      execFileSync("convert", [tmpIn, "-resize", w + "x>", "-strip", "-quality", "82",
        "-define", "webp:method=6", outFile], { stdio: "pipe" });
      results.push({ width: w, format, bytes: fs.statSync(outFile).size });
    } catch (e) {
      results.push({ width: w, format, bytes: null, error: e.message.split("\n")[0] });
    }
  }
  try { fs.unlinkSync(tmpIn); } catch (e) { /* ignore */ }
  return results;
}

async function optimiseMode() {
  // assets worth measuring: every distinct image the live pages load, plus a poster sample
  const { chromium } = require("/opt/appjet/browser/node_modules/playwright");
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const seen = new Map();
  for (const [loc, origin] of Object.entries(ORIGINS)) {
    for (const route of ["/", "/reference/", "/reviewroom/"]) {
      await page.goto(origin + route, { waitUntil: "load", timeout: 45000 }).catch(() => {});
      await page.waitForTimeout(1200);
      const imgs = await page.evaluate(() => Array.from(document.images).map(i => {
        const r = i.getBoundingClientRect();
        return { url: i.currentSrc || i.src, dispW: Math.round(r.width), dpr: devicePixelRatio };
      }));
      for (const i of imgs) if (i.dispW > 0 && !seen.has(i.url)) seen.set(i.url, { url: i.url, dispW: i.dispW, dpr: i.dpr, loc });
    }
  }
  await ctx.close();
  await browser.close();

  const rows = [];
  for (const { url, dispW, dpr, loc } of seen.values()) {
    if (/\.svg(\?|$)/i.test(url)) continue;
    let res;
    try { res = await getRetry(url); } catch (e) { add("WARN", loc, "optimise", "FETCH_FAILED", url); continue; }
    if (res.status !== 200 || !res.body.length) continue;
    const d = dims(res.body);
    const need1x = Math.ceil(dispW);
    const need2x = Math.ceil(dispW * 2);
    const targets = [...new Set([need1x, need2x].filter(w => w > 0 && w < (d.w || Infinity)))];
    if (!targets.length) { rows.push({ url, orig: res.bytes, format: d.format, w: d.w, h: d.h, dispW, variants: [], note: "already at or below display size" }); continue; }
    const variants = encode(res.body, url, targets, "webp");
    rows.push({ url: url.replace(/^https:\/\/[^/]+/, ""), orig: res.bytes, format: d.format, w: d.w, h: d.h, dispW, dpr, variants });
  }
  return { mode: "optimise", rows };
}

/* ---------- reporting ---------- */
function printRepo(r) {
  console.log("repo images by weight");
  for (const i of r.images.slice(0, 12)) {
    console.log("  " + String(i.bytes).padStart(7) + " B  " + String(i.w + "x" + i.h).padEnd(11) + String(i.format).padEnd(6) + i.path);
  }
  console.log("\n<img> markup across " + r.markup.imgCount + " tags: no width/height=" + r.markup.noDims +
    ", no loading=lazy=" + r.markup.noLazy + ", no srcset=" + r.markup.noSrcset + ", no decoding=" + r.markup.noDecoding);
  console.log("\nrepeated offenders");
  for (const [k, v] of Object.entries(r.offenders).sort((a, b) => b[1].pages - a[1].pages).slice(0, 8)) {
    console.log("  " + String(v.pages).padStart(4) + " pages  " + v.loc + "  " + v.url + "  missing: " + [...v.missing].join(", "));
  }
}
function printLive(r) {
  console.log("per-route image weight (" + r.viewport.width + "px viewport, dpr " + r.dpr + ")");
  const byLoc = {};
  for (const x of r.routes) (byLoc[x.loc] = byLoc[x.loc] || []).push(x);
  for (const [loc, list] of Object.entries(byLoc)) {
    console.log("\n " + loc);
    for (const x of list.sort((a, b) => b.bytes - a.bytes)) {
      console.log("  " + x.route.padEnd(15) + String(x.bytes).padStart(8) + " B  " + String(x.count).padStart(2) + " img");
      for (const p of x.images.sort((a, b) => b.bytes - a.bytes)) {
        const flag = p.oversize && p.oversize >= 3 ? "  OVERSIZE x" + p.oversize : "";
        console.log("      " + String(p.bytes).padStart(7) + " B  " + String((p.natW || "?") + "x" + (p.natH || "?")).padEnd(10) +
          "-> " + String(p.dispW + "x" + p.dispH).padEnd(9) + " lazy=" + String(p.loading).padEnd(5) +
          " dims=" + (p.hasDims ? "y" : "n") + " srcset=" + (p.srcset ? "y" : "n") + flag + "  " + p.url);
      }
    }
  }
}
function printOptimise(r) {
  console.log("re-encoded at display size (webp q82, strip metadata) — measured bytes");
  let origTotal = 0, bestTotal = 0;
  for (const row of r.rows) {
    const v = row.variants.find(x => x.bytes);
    if (!v) { console.log("  " + row.url + "  " + row.note); continue; }
    origTotal += row.orig; bestTotal += v.bytes;
    const pct = Math.round((1 - v.bytes / row.orig) * 100);
    console.log("  " + String(row.orig).padStart(7) + " B -> " + String(v.bytes).padStart(6) + " B (" + String(pct).padStart(3) + "% smaller, " +
      row.w + "->" + v.width + "px)  " + row.url + (row.variants[1] ? "   [2x: " + row.variants[1].bytes + " B]" : ""));
  }
  if (origTotal) console.log("\ntotal " + origTotal + " B -> " + bestTotal + " B (" + Math.round((1 - bestTotal / origTotal) * 100) + "% smaller)");
}

(async () => {
  const result = {};
  if (FLAGS.live) result.live = await liveMode();
  else if (FLAGS.play) result.play = await playMode();
  else if (FLAGS.optimise) result.optimise = await optimiseMode();
  else result.repo = repoMode();

  result.findings = findings;
  const errors = findings.filter(f => f.level === "ERROR").length;
  const warns = findings.filter(f => f.level === "WARN").length;

  if (FLAGS.json) {
    console.log(JSON.stringify(result, null, 1));
  } else {
    if (result.repo) printRepo(result.repo);
    if (result.live) printLive(result.live);
    if (result.play) {
      for (const p of result.play.results) {
        console.log(p.loc + " /videos/ before click: " + p.before + " B of images");
        console.log("   played: " + JSON.stringify(p.played));
        for (const m of p.media) console.log("   " + String(m.bytes).padStart(8) + " B  " + m.url.replace(/^https:\/\/[^/]+/, ""));
      }
    }
    if (result.optimise) printOptimise(result.optimise);
    if (findings.length) {
      console.log("\nfindings: " + errors + " error(s), " + warns + " warning(s)");
      const seenCodes = new Set();
      for (const f of findings) {
        const k = f.code + f.url;
        if (seenCodes.has(k)) continue;
        seenCodes.add(k);
        console.log("  " + f.level.padEnd(5) + f.code.padEnd(18) + f.loc + " " + f.route + "  " + f.msg);
      }
    }
  }
  process.exit(errors ? 1 : 0);
})();
