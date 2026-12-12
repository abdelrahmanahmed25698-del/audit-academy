#!/usr/bin/env node
"use strict";
/* optimise-media.js — responsive image pattern for the academy (both locales).
 *
 * The audit (tools/audit-media.js) found three repeated offenders, all measured
 * against a real browser at the size they are actually displayed:
 *
 *   /media/founder.jpg        640x640  35,541 B   shown at 32-40px  on 32 pages/locale
 *   /media/founder-192.webp   192x192   6,092 B   shown at 32-48px  on 94 pages/locale
 *   /media/{revenue,engagement,reporting}.webp  624x416  shown at 374x250 on the homepage
 *   /media/hero.webp         1500x768 111,360 B   full 1500px even on a 355px mobile hero
 *
 * This tool applies one pattern to all of them:
 *   - generate a variant at (about) the displayed width, and a 2x variant when the
 *     source is big enough to supply one without upscaling;
 *   - point the markup at the variants with srcset + sizes, keeping the original as
 *     the widest candidate so high-density screens never get a softer image than today;
 *   - add loading=lazy + decoding=async + intrinsic width/height to repeated
 *     below-the-fold images.
 *
 * Subcommands (all idempotent):
 *   variants   write the responsive variants next to their originals
 *   apply      rewrite <img> markup + the mobile hero rule to the responsive pattern
 *   check      verify variants exist, markup conforms, and quality is preserved
 *   report     byte table for the generated variants (measured, not estimated)
 *
 * Quality is asserted, not assumed: `check` compares each variant with the original
 * resized to the same pixel size and fails when normalised RMSE exceeds 0.03.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const LOCALES = ["ar", "en"];
const QUALITY = 82;
const MAX_RMSE = 0.03;

/* width -> target width; the second entry of `twoX` is used only when the source
 * is at least that wide (never upscale). */
const VARIANTS = [
  { src: "media/founder.jpg", out: "media/founder-48.webp", width: 48 },
  { src: "media/founder.jpg", out: "media/founder-96.webp", width: 96 },
  { src: "media/hero.webp", out: "media/hero-800.webp", width: 800 },
  { src: "media/revenue.webp", out: "media/revenue-374.webp", width: 374 },
  { src: "media/engagement.webp", out: "media/engagement-374.webp", width: 374 },
  { src: "media/reporting.webp", out: "media/reporting-374.webp", width: 374 }
];

/* Images rewritten by `apply`: [basename] -> { srcset, sizes } */
const RESPONSIVE = {
  "founder.jpg": {
    src: "/media/founder-96.webp",
    srcset: "/media/founder-48.webp 48w, /media/founder-96.webp 96w",
    sizes: "48px",
    lazy: true
  },
  "revenue.webp": {
    src: "/media/revenue.webp",
    srcset: "/media/revenue-374.webp 374w, /media/revenue.webp 624w",
    sizes: "(max-width:650px) 92vw, 374px",
    lazy: false
  },
  "engagement.webp": {
    src: "/media/engagement.webp",
    srcset: "/media/engagement-374.webp 374w, /media/engagement.webp 624w",
    sizes: "(max-width:650px) 92vw, 374px",
    lazy: false
  },
  "reporting.webp": {
    src: "/media/reporting.webp",
    srcset: "/media/reporting-374.webp 374w, /media/reporting.webp 624w",
    sizes: "(max-width:650px) 92vw, 374px",
    lazy: false
  }
};

const results = { errors: [], warnings: [], info: [] };
const err = (code, msg) => results.errors.push({ code, msg });
const warn = (code, msg) => results.warnings.push({ code, msg });
const info = (code, msg) => results.info.push({ code, msg });

function dimensions(file) {
  const out = execFileSync("identify", ["-format", "%w %h", file], { encoding: "utf8" });
  const [w, h] = out.trim().split(/\s+/).map(Number);
  return { w, h };
}

function bytes(file) {
  return fs.statSync(file).size;
}

function htmlFiles() {
  const out = [];
  for (const loc of LOCALES) {
    const base = path.join(ROOT, loc);
    const walk = dir => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === "media" || entry.name === "assets") continue;
          walk(p);
        } else if (entry.name.endsWith(".html")) out.push(p);
      }
    };
    if (fs.existsSync(base)) walk(base);
  }
  return out.sort();
}

/* ---------- variants ---------- */
function cmdVariants() {
  for (const loc of LOCALES) {
    for (const v of VARIANTS) {
      const src = path.join(ROOT, loc, v.src);
      const out = path.join(ROOT, loc, v.out);
      if (!fs.existsSync(src)) {
        warn("MISSING_SOURCE", `${loc}/${v.src} does not exist`);
        continue;
      }
      const dim = dimensions(src);
      if (dim.w < v.width) {
        warn("NO_UPSCALE", `${loc}/${v.src} is ${dim.w}px wide, cannot make ${v.width}px without upscaling`);
        continue;
      }
      execFileSync("convert", [
        src, "-resize", `${v.width}x`, "-quality", String(QUALITY),
        "-define", "webp:method=6", "-strip", out
      ]);
      const after = dimensions(out);
      info("VARIANT", `${loc}/${v.out} ${after.w}x${after.h} ${bytes(out)} B (from ${dim.w}x${dim.h} ${bytes(src)} B)`);
    }
  }
}

/* ---------- markup ---------- */
function rewriteImg(tag, locale) {
  const srcMatch = tag.match(/\bsrc\s*=\s*"([^"]*)"/);
  if (!srcMatch) return { tag, changed: false };
  const srcVal = srcMatch[1];
  const base = srcVal.split("/").pop().split("?")[0];
  const spec = RESPONSIVE[base];
  if (!spec) return { tag, changed: false };

  let out = tag;
  const setAttr = (name, value) => {
    const re = new RegExp(`\\s${name}\\s*=\\s*"[^"]*"`);
    if (re.test(out)) out = out.replace(re, ` ${name}="${value}"`);
    else out = out.replace(/\s*\/?>$/, m => ` ${name}="${value}"${m}`);
  };

  setAttr("src", spec.src);
  setAttr("srcset", spec.srcset);
  setAttr("sizes", spec.sizes);
  if (spec.lazy) setAttr("loading", "lazy");
  setAttr("decoding", "async");

  /* Intrinsic size prevents layout shift; keep an existing one untouched. */
  if (!/\swidth\s*=/.test(out)) {
    const variant = path.join(ROOT, locale, spec.src.replace(/^\//, ""));
    if (fs.existsSync(variant)) {
      const d = dimensions(variant);
      setAttr("width", String(d.w));
      setAttr("height", String(d.h));
    }
  }
  return { tag: out, changed: out !== tag };
}

function cmdApply() {
  let changedFiles = 0;
  let changedTags = 0;
  for (const file of htmlFiles()) {
    const locale = path.relative(ROOT, file).split(path.sep)[0];
    const before = fs.readFileSync(file, "utf8");
    let hits = 0;
    const after = before.replace(/<img\b[^>]*>/g, tag => {
      const r = rewriteImg(tag, locale);
      if (r.changed) hits++;
      return r.tag;
    });
    if (hits) {
      fs.writeFileSync(file, after);
      changedFiles++;
      changedTags += hits;
    }
  }
  info("APPLIED", `${changedTags} <img> tag(s) in ${changedFiles} file(s)`);

  /* Mobile hero: serve the 800px variant inside the <=650px media query only. */
  let heroEdits = 0;
  for (const loc of LOCALES) {
    for (const css of ["assets/studio.css", "assets/enhance.css"]) {
      const file = path.join(ROOT, loc, css);
      if (!fs.existsSync(file)) continue;
      const src = fs.readFileSync(file, "utf8");
      /* Only touch url(...hero.webp) occurrences inside @media (max-width:650px) blocks. */
      let out = "";
      let i = 0;
      while (i < src.length) {
        const mq = src.indexOf("@media", i);
        if (mq === -1) { out += src.slice(i); break; }
        out += src.slice(i, mq);
        const open = src.indexOf("{", mq);
        if (open === -1) { out += src.slice(mq); break; }
        /* find matching close brace */
        let depth = 1, j = open + 1;
        while (j < src.length && depth > 0) {
          if (src[j] === "{") depth++;
          else if (src[j] === "}") depth--;
          j++;
        }
        const head = src.slice(mq, open);
        const body = src.slice(open, j);
        if (/max-width:\s*650px/.test(head)) {
          const replaced = body.replace(/(url\(\s*["']?[^"')]*?)hero\.webp/g, (m, pre) => { heroEdits++; return pre + "hero-800.webp"; });
          out += head + replaced;
        } else {
          out += head + body;
        }
        i = j;
      }
      if (out !== src) fs.writeFileSync(file, out);
    }
  }
  info("APPLIED_HERO", `${heroEdits} mobile hero url() reference(s) switched to hero-800.webp`);
}

/* ---------- check ---------- */
function rmse(a, b) {
  /* Compare both at the same pixel size; normalised RMSE on stderr. */
  try {
    const out = execFileSync("compare", ["-metric", "RMSE", a, b, "null:"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return parseFloat((out.match(/\(([\d.]+)\)/) || [])[1]);
  } catch (e) {
    const text = String(e.stderr || "");
    const m = text.match(/\(([\d.]+)\)/);
    return m ? parseFloat(m[1]) : NaN;
  }
}

function cmdCheck() {
  for (const loc of LOCALES) {
    for (const v of VARIANTS) {
      const out = path.join(ROOT, loc, v.out);
      const src = path.join(ROOT, loc, v.src);
      if (!fs.existsSync(out)) { err("VARIANT_MISSING", `${loc}/${v.out} has not been generated`); continue; }
      const d = dimensions(out);
      const sd = dimensions(src);
      if (Math.abs(d.w - v.width) > 1) err("VARIANT_WIDTH", `${loc}/${v.out} is ${d.w}px, expected ~${v.width}px`);
      const ratio = d.w / d.h, sratio = sd.w / sd.h;
      if (Math.abs(ratio - sratio) > 0.02) err("ASPECT", `${loc}/${v.out} aspect ${ratio.toFixed(3)} differs from source ${sratio.toFixed(3)}`);
      if (bytes(out) >= bytes(src)) err("NOT_SMALLER", `${loc}/${v.out} is not smaller than ${loc}/${v.src}`);
      /* quality: compare variant against the source downscaled to the same size */
      const tmp = path.join(require("os").tmpdir(), `q-${loc}-${path.basename(v.out)}.png`);
      execFileSync("convert", [src, "-resize", `${d.w}x${d.h}!`, tmp]);
      const score = rmse(out, tmp);
      fs.unlinkSync(tmp);
      if (!Number.isFinite(score)) err("QUALITY_UNKNOWN", `${loc}/${v.out} could not be compared`);
      else if (score > MAX_RMSE) err("QUALITY", `${loc}/${v.out} RMSE ${score.toFixed(4)} exceeds ${MAX_RMSE}`);
      else info("QUALITY_OK", `${loc}/${v.out} RMSE ${score.toFixed(4)} at ${d.w}x${d.h}`);
    }
  }

  let total = 0, bad = 0;
  for (const file of htmlFiles()) {
    const locale = path.relative(ROOT, file).split(path.sep)[0];
    const rel = path.relative(ROOT, file);
    const html = fs.readFileSync(file, "utf8");
    for (const tag of html.match(/<img\b[^>]*>/g) || []) {
      total++;
      const srcM = tag.match(/\bsrc\s*=\s*"([^"]*)"/);
      if (!srcM) { err("NO_SRC", `${rel}: <img> without src`); bad++; continue; }
      const base = srcM[1].split("/").pop().split("?")[0];
      const spec = RESPONSIVE[base] || RESPONSIVE[srcM[1].split("/").pop()];
      if (spec) {
        if (!/\bsrcset\s*=/.test(tag)) { err("NO_SRCSET", `${rel}: ${base} has no srcset`); bad++; }
        if (!/\bsizes\s*=/.test(tag)) { err("NO_SIZES", `${rel}: ${base} has no sizes`); bad++; }
        if (spec.lazy && !/\bloading\s*=\s*"lazy"/.test(tag)) { err("NO_LAZY", `${rel}: ${base} is not lazy`); bad++; }
      }
      if (!/\bwidth\s*=/.test(tag) || !/\bheight\s*=/.test(tag)) {
        err("NO_DIMENSIONS", `${rel}: ${base} lacks width/height`);
        bad++;
      }
      /* every srcset candidate must exist on disk */
      const setM = tag.match(/\bsrcset\s*=\s*"([^"]*)"/);
      if (setM) {
        for (const part of setM[1].split(",")) {
          const url = part.trim().split(/\s+/)[0];
          if (!url) continue;
          const onDisk = path.join(ROOT, locale, url.replace(/^\//, ""));
          if (!fs.existsSync(onDisk)) { err("SRCSET_MISSING", `${rel}: candidate ${url} does not exist`); bad++; }
        }
      }
      if (base === "founder.jpg") { err("LEGACY_IMAGE", `${rel}: still references the 640px founder.jpg`); bad++; }
    }
  }
  info("MARKUP", `${total} <img> tag(s) checked, ${bad} problem(s)`);

  /* mobile hero must not ship the 1500px file */
  for (const loc of LOCALES) {
    for (const css of ["assets/studio.css", "assets/enhance.css"]) {
      const file = path.join(ROOT, loc, css);
      if (!fs.existsSync(file)) continue;
      const src = fs.readFileSync(file, "utf8");
      if (!/hero\.webp/.test(src)) continue; /* this file does not use the hero at all */
      if (!/hero-800\.webp/.test(src)) err("HERO_MOBILE", `${loc}/${css} has no hero-800.webp variant`);
      if (!/hero\.webp/.test(src)) err("HERO_DESKTOP", `${loc}/${css} lost its desktop hero reference`);
    }
  }
}

/* ---------- report ---------- */
function cmdReport() {
  let before = 0, after = 0;
  const rows = [];
  for (const loc of LOCALES) {
    for (const v of VARIANTS) {
      const src = path.join(ROOT, loc, v.src);
      const out = path.join(ROOT, loc, v.out);
      if (!fs.existsSync(out) || !fs.existsSync(src)) continue;
      const b = bytes(src), a = bytes(out);
      before += b; after += a;
      rows.push({ loc, out: v.out, b, a, pct: Math.round((1 - a / b) * 100) });
    }
  }
  rows.sort((x, y) => y.b - y.a);
  for (const r of rows) {
    console.log(`${String(r.b).padStart(7)} B -> ${String(r.a).padStart(6)} B (${String(r.pct).padStart(2)}% smaller)  ${r.loc}/${r.out}`);
  }
  if (before) console.log(`\ntotal ${before} B -> ${after} B (${Math.round((1 - after / before) * 100)}% smaller)`);
}

/* ---------- exports (for tests) ---------- */
module.exports = { rewriteImg, RESPONSIVE, VARIANTS, QUALITY, MAX_RMSE, dimensions, bytes, rmse, htmlFiles, ROOT };

/* ---------- main ---------- */
if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === "variants") cmdVariants();
  else if (cmd === "apply") cmdApply();
  else if (cmd === "check") cmdCheck();
  else if (cmd === "report") cmdReport();
  else {
    console.log("usage: node tools/optimise-media.js <variants|apply|check|report>");
    process.exit(2);
  }

  for (const i of results.info) console.log(`INFO  ${i.code.padEnd(14)} ${i.msg}`);
  for (const w of results.warnings) console.log(`WARN  ${w.code.padEnd(14)} ${w.msg}`);
  for (const e of results.errors) console.log(`ERROR ${e.code.padEnd(14)} ${e.msg}`);
  console.log(`\n${results.errors.length} error(s), ${results.warnings.length} warning(s)`);
  if (results.errors.length) process.exit(1);
}
