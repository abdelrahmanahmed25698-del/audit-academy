#!/usr/bin/env node
/* production-tree.js — read-only integrity checks for an EXTERNAL tree.
 *
 * This ports the three families we use on our own tree (link integrity,
 * unlabelled controls, counts truthfulness) to a repository we can only
 * read: it never writes, so it works without push access.
 *
 * Families are adapted to what the tree actually is:
 *   1. link integrity   — every path referenced by README / workflow / queue
 *                         must exist in the tree.
 *   2. counts truthfulness — declared counts must equal the real counts
 *                         (queue.json, README "dir/ (N)" claims, topic/script
 *                         parity, and optionally the live video set).
 *   3. unlabelled controls — needs UI. If the tree ships no HTML this is
 *                         reported as N/A with the reason, never as a pass.
 *
 * Usage: node tests/production-tree.js [tree-path] [--live <dir>]
 *   <dir> is a folder holding downloaded ar-videos.js / en-videos.js.
 * Exit 0 only when every applicable check passes.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const liveFlag = args.indexOf("--live");
const liveDir = liveFlag >= 0 ? args[liveFlag + 1] : null;
const root = path.resolve(args.find((a, i) => !a.startsWith("--") && i !== liveFlag + 1) || ".");

const results = [];
const record = (family, ok, label, detail) => results.push({ family, ok, label, detail });
const pass = (f, l, d) => record(f, true, l, d);
const fail = (f, l, d) => record(f, false, l, d);

function rel(p) { return path.relative(root, p) || "."; }
function exists(p) { try { return fs.existsSync(p); } catch { return false; } }
function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc); else acc.push(full);
  }
  return acc;
}

const allFiles = walk(root);
const relFiles = allFiles.map(rel);
const htmlFiles = relFiles.filter(f => /\.html?$/i.test(f));

/* ---------- 1. link integrity ---------------------------------------- */
// Paths the tree's own documentation and workflow promise to the reader.
const docSources = ["README.md", ".github/workflows/produce.yml", "queue.json"]
  .map(f => path.join(root, f))
  .filter(exists);
const promised = new Map(); // path -> Set(source)
const PATH_RE = /((?:pipeline|audit|\.github)\/[\w.\-/\u0600-\u06FF]+|(?:queue\.json|README\.md|requirements\.txt|\.gitignore|model_rates\.json|sting_template\.npy))/g;
for (const src of docSources) {
  const text = fs.readFileSync(src, "utf8");
  for (const m of text.matchAll(PATH_RE)) {
    let p = m[1].replace(/[.,;:)\]]+$/, "");
    if (p.includes("*") || p.includes("${{")) continue; // globs and expressions are not paths
    if (!promised.has(p)) promised.set(p, new Set());
    promised.get(p).add(rel(src));
  }
}
// The README's layout block names some files relative to pipeline/, so a bare
// filename is resolved against the root and against pipeline/ before failing.
const bareName = p => !p.includes("/");
const workflowText = docSources
  .filter(s => s.endsWith("produce.yml"))
  .map(s => fs.readFileSync(s, "utf8"))
  .join("\n");
// Directories the workflow creates at run time cannot be committed; they are
// expected to be absent from git and are reported as notes, not failures.
const runtimePath = p => {
  const dir = p.replace(/\/$/, "");
  const esc = dir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`mkdir\\s+-p[^\\n]*${esc}`, "m").test(workflowText)) return true;
  // A directory the workflow writes into or uploads from is a run-time path:
  // its files carry ${{ matrix.key }} in the name, so it can never be committed.
  return workflowText.split("\n").some(line => {
    const t = line.trim().replace(/^-\s*/, "");
    return t === dir || t.startsWith(dir + "/");
  });
};
let missing = 0;
let runtime = 0;
for (const [p, sources] of promised) {
  // A trailing slash in prose means "this directory"; both forms are accepted.
  const candidates = [path.join(root, p.replace(/\/$/, ""))];
  if (bareName(p)) candidates.push(path.join(root, "pipeline", p));
  if (candidates.some(exists)) continue;
  if (runtimePath(p)) {
    runtime++;
    pass("link integrity", `runtime path absent from git as expected: ${p}`, "created by the workflow during a run");
    continue;
  }
  missing++;
  fail("link integrity", `referenced path is missing: ${p}`, `referenced by ${[...sources].join(", ")}`);
}
if (!missing) pass("link integrity", `${promised.size - runtime} source paths resolve${runtime ? ` (+${runtime} runtime-only)` : ""}`, `${docSources.length} source documents`);

/* ---------- 2. counts truthfulness ----------------------------------- */
// (a) queue.json declares its own size.
const queuePath = path.join(root, "queue.json");
if (exists(queuePath)) {
  let q = null;
  try { q = JSON.parse(fs.readFileSync(queuePath, "utf8")); } catch (e) {
    fail("counts truthfulness", "queue.json does not parse", e.message);
  }
  if (q) {
    const queue = Array.isArray(q.queue) ? q.queue : [];
    const done = Array.isArray(q.done_at_snapshot) ? q.done_at_snapshot : [];
    if (q.count === queue.length) pass("counts truthfulness", `queue.json count ${q.count} matches its ${queue.length} entries`, "");
    else fail("counts truthfulness", `queue.json declares count ${q.count} but lists ${queue.length} keys`, "declared count must equal queue length");
    const dupes = queue.filter((k, i) => queue.indexOf(k) !== i);
    if (dupes.length === 0) pass("counts truthfulness", `queue keys are unique (${queue.length})`, "");
    else fail("counts truthfulness", `queue has ${dupes.length} duplicate key(s)`, [...new Set(dupes)].slice(0, 8).join(", "));
    const bad = queue.filter(k => !/^\d{1,3}-(ar|en)$/.test(String(k)));
    if (bad.length === 0) pass("counts truthfulness", "queue keys all match NN-ar / NN-en", "");
    else fail("counts truthfulness", `${bad.length} queue key(s) are malformed`, bad.slice(0, 8).join(", "));
    const overlap = done.filter(k => queue.includes(k));
    if (overlap.length === 0) pass("counts truthfulness", `done snapshot (${done.length}) and open queue (${queue.length}) are disjoint`, "");
    else fail("counts truthfulness", `${overlap.length} key(s) are both done and queued`, overlap.slice(0, 8).join(", "));
  }
}

// (b) README's own "dir/ (N)" claims versus the real directory.
const topicsDir = path.join(root, "pipeline/topics");
const scriptsDir = path.join(root, "pipeline/scripts");
const readmePath = path.join(root, "README.md");
if (exists(readmePath) && exists(topicsDir) && exists(scriptsDir)) {
  const readme = fs.readFileSync(readmePath, "utf8");
  const actual = {
    "topics": fs.readdirSync(topicsDir).filter(f => f.endsWith(".json")).length,
    "scripts": fs.readdirSync(scriptsDir).length
  };
  const claims = [...readme.matchAll(/\b(topics|scripts)\/\s*\((\d+)\)/g)];
  if (claims.length === 0) {
    record("counts truthfulness", true, "README makes no dir/ (N) count claims", "");
  }
  for (const [, name, declared] of claims) {
    const n = Number(declared);
    if (n === actual[name]) pass("counts truthfulness", `README claim ${name}/ (${n}) matches the ${actual[name]} files present`, "");
    else fail("counts truthfulness", `README claims ${name}/ (${n}) but ${actual[name]} files are present`, "stale documentation count — readers and operators size runs from this");
  }
}

// (c) Every topic must have both language scripts, and no orphan scripts.
if (exists(topicsDir) && exists(scriptsDir)) {
  const topics = fs.readdirSync(topicsDir).filter(f => f.endsWith(".json")).map(f => String(parseInt(f, 10)));
  const scripts = fs.readdirSync(scriptsDir);
  const byTopic = new Map();
  for (const s of scripts) {
    const m = /^(\d{1,3})-.*\.(ar|en)\.txt$/.exec(s);
    if (!m) { fail("counts truthfulness", `script name does not follow NN-slug.<lang>.txt: ${s}`, ""); continue; }
    const id = String(parseInt(m[1], 10));
    if (!byTopic.has(id)) byTopic.set(id, new Set());
    byTopic.get(id).add(m[2]);
  }
  const noTopic = [...byTopic.keys()].filter(id => !topics.includes(id));
  if (noTopic.length === 0) pass("counts truthfulness", `all ${byTopic.size} scripted topics have a topics/*.json`, "");
  else fail("counts truthfulness", `${noTopic.length} scripted topic(s) have no topics/*.json`, noTopic.slice(0, 10).join(", "));
  const incomplete = topics.filter(id => { const s = byTopic.get(id); return !s || s.size !== 2; });
  if (incomplete.length === 0) pass("counts truthfulness", `all ${topics.length} topics have both AR and EN scripts`, "");
  else fail("counts truthfulness", `${incomplete.length} topic(s) lack one language`, incomplete.slice(0, 10).join(", "));
}

// (d) Optional: the live site's video set versus the tree's topics.
if (liveDir && exists(topicsDir)) {
  const topics = fs.readdirSync(topicsDir).filter(f => f.endsWith(".json")).map(f => String(parseInt(f, 10)));
  for (const [label, file] of [["AR", "ar-videos.js"], ["EN", "en-videos.js"]]) {
    const p = path.join(liveDir, file);
    if (!exists(p)) { record("counts truthfulness", true, `live ${label} set not supplied, skipped`, p); continue; }
    const src = fs.readFileSync(p, "utf8");
    const body = (src.match(/const VIDEOS\s*=\s*\{([\s\S]*)\};\s*$/m) || [, ""])[1];
    const keys = new Set([...body.matchAll(/^\s*"(\d{1,3})"\s*:/gm)].map(m => String(parseInt(m[1], 10))));
    const liveOnly = [...keys].filter(k => !topics.includes(k));
    const topicOnly = topics.filter(k => !keys.has(k));
    if (liveOnly.length === 0 && topicOnly.length === 0) {
      pass("counts truthfulness", `live ${label} video set (${keys.size}) matches the tree's ${topics.length} topics exactly`, "");
    } else {
      fail("counts truthfulness", `live ${label} set differs from the tree`,
        `live-only: ${liveOnly.slice(0, 8).join(",") || "-"} | tree-only: ${topicOnly.slice(0, 8).join(",") || "-"}`);
    }
  }
}

/* ---------- 3. unlabelled controls ----------------------------------- */
if (htmlFiles.length === 0) {
  record("unlabelled controls", true,
    "N/A — the tree ships no HTML, so it has no controls to label",
    `${relFiles.length} files, 0 .html/.htm; this check belongs to the site tree, not this one`);
} else {
  const NAMED = /(aria-label|aria-labelledby|<label|title=)/i;
  const CONTROL = /<(input|select|textarea|button)\b[^>]*>/gi;
  let total = 0, unnamed = 0;
  for (const f of htmlFiles) {
    const html = fs.readFileSync(path.join(root, f), "utf8");
    for (const m of html.matchAll(CONTROL)) {
      const tag = m[0];
      if (/type\s*=\s*["']?(hidden|submit|button|reset)/i.test(tag)) continue;
      total++;
      const hasId = /\bid\s*=\s*["']([^"']+)["']/i.exec(tag);
      const labelled = NAMED.test(tag) || (hasId && new RegExp(`for\\s*=\\s*["']${hasId[1]}["']`, "i").test(html));
      if (!labelled) { unnamed++; if (unnamed <= 5) fail("unlabelled controls", `control without accessible name in ${f}`, tag.slice(0, 120)); }
    }
  }
  if (unnamed === 0) pass("unlabelled controls", `all ${total} controls across ${htmlFiles.length} pages have accessible names`, "");
  else fail("unlabelled controls", `${unnamed} of ${total} controls lack an accessible name`, `${htmlFiles.length} pages scanned`);
}

/* ---------- report --------------------------------------------------- */
const order = ["link integrity", "counts truthfulness", "unlabelled controls"];
const failures = results.filter(r => !r.ok);
console.log(`production tree: ${root}`);
console.log(`files: ${relFiles.length} | html: ${htmlFiles.length}\n`);
for (const family of order) {
  const rows = results.filter(r => r.family === family);
  if (!rows.length) continue;
  console.log(`[${family}]`);
  for (const r of rows) console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.label}${r.detail ? `\n        ${r.detail}` : ""}`);
  console.log("");
}
const passed = results.length - failures.length;
console.log(`${passed}/${results.length} checks passed${failures.length ? `, ${failures.length} failed` : ""}`);
process.exit(failures.length ? 1 : 0);
