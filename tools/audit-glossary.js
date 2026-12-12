#!/usr/bin/env node
/* Glossary integrity audit — Arabic and English, repository and live site.
 *
 * What it answers, per locale and across the pair:
 *   1. term count parity between ar/ and en/ (repo) and between the two origins (live)
 *   2. ids present in one language and missing from the other
 *   3. missing or stub definitions (empty text, text far below the median)
 *   4. duplicate terms: repeated id, repeated Arabic term, repeated English term,
 *      and near-duplicate pairs (token similarity >= 0.85)
 *   5. Arabic terms with no usable English counterpart and English terms with no
 *      usable Arabic counterpart (empty, identical, or written in the wrong script)
 *   6. the count the page claims ("عرض N من M" / "Showing N of M") versus the
 *      cards it actually renders
 *   7. the same id carrying different wording in the two trees
 *   8. drift between the repository snapshot and the live pages
 *
 * Usage:
 *   node tools/audit-glossary.js            # repository only
 *   node tools/audit-glossary.js --live     # repository + live origins
 *   node tools/audit-glossary.js --json     # machine-readable report
 *
 * Exit code is 1 when any ERROR is found, 0 otherwise. Warnings never fail.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const ORIGINS = {
  ar: "https://auditdose.pages.dev",
  en: "https://auditdose-en.pages.dev"
};
const ROUTE = "/glossary/";
const MIN_DEFINITION = 40;      // characters; below this a definition is a stub
const NEAR_DUPLICATE = 0.85;    // token similarity that counts as "the same term"
const ARABIC = /[\u0600-\u06FF]/;
const LATIN = /[A-Za-z]/;

/* ---------------------------------------------------------------- helpers */

const normAr = value => String(value || "")
  .replace(/[\u064B-\u0652\u0670\u0640]/g, "")   // harakat, tatweel
  .replace(/[أإآٱ]/g, "ا")
  .replace(/ى/g, "ي")
  .replace(/ة/g, "ه")
  .replace(/[^\u0600-\u06FF0-9a-z ]/gi, " ")
  .replace(/\s+/g, " ")
  .trim();

const normEn = value => String(value || "")
  .toLowerCase()
  .replace(/[^a-z0-9 ]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

const tokens = value => value.split(" ").filter(Boolean);

function similarity(a, b) {
  const ta = tokens(a), tb = tokens(b);
  if (!ta.length || !tb.length) return 0;
  const setB = new Set(tb);
  const shared = ta.filter(token => setB.has(token)).length;
  return shared / Math.max(ta.length, tb.length);
}

const stripTags = html => html.replace(/<[^>]*>/g, " ");
const decode = html => stripTags(html)
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
  .replace(/&#39;/g, "'").replace(/&mdash;/g, "—").replace(/&middot;/g, "·")
  .replace(/\s+/g, " ").trim();

const median = values => {
  const list = values.filter(value => Number.isFinite(value)).sort((a, b) => a - b);
  return list.length ? list[Math.floor(list.length / 2)] : 0;
};

/* --------------------------------------------------- repository glossary */

function readRepoGlossary(locale) {
  const file = path.join(ROOT, locale, "assets", "learning.js");
  const source = fs.readFileSync(file, "utf8");

  /* The Arabic counterparts in the English tree live in a separate map. */
  const arMap = {};
  const mapMarker = source.indexOf("const glossaryAr = {");
  if (mapMarker >= 0) {
    const start = source.indexOf("{", mapMarker);
    let depth = 0, index = start, inString = false, quote = "";
    for (; index < source.length; index += 1) {
      const char = source[index];
      if (inString) {
        if (char === "\\") { index += 1; continue; }
        if (char === quote) inString = false;
        continue;
      }
      if (char === '"' || char === "'") { inString = true; quote = char; continue; }
      if (char === "{") depth += 1;
      else if (char === "}") { depth -= 1; if (!depth) break; }
    }
    Object.assign(arMap, vm.runInNewContext("(" + source.slice(start, index + 1) + ")"));
  }

  const marker = source.indexOf("const glossary = [");
  if (marker < 0) throw new Error("no glossary array in " + locale + "/assets/learning.js");
  const start = source.indexOf("[", marker);
  let depth = 0, index = start, inString = false, quote = "";
  for (; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (char === "\\") { index += 1; continue; }
      if (char === quote) inString = false;
      continue;
    }
    if (char === '"' || char === "'") { inString = true; quote = char; continue; }
    if (char === "[") depth += 1;
    else if (char === "]") { depth -= 1; if (!depth) break; }
  }
  const rows = vm.runInNewContext("(" + source.slice(start, index + 1) + ")");
  return rows.map(row => {
    const [id, title, en, text, ref, page, anchor] = row;
    const rawTitle = String(title || "");
    const rawEn = String(en || "");
    /* ar/ stores the Arabic term in `title`; en/ keeps it in glossaryAr[id]. */
    const ar = ARABIC.test(rawTitle) ? rawTitle : String(arMap[id] || "");
    const english = LATIN.test(rawEn) ? rawEn : LATIN.test(rawTitle) ? rawTitle : "";
    return {
      id: String(id || ""),
      ar,
      en: english,
      text: String(text || ""),
      ref: String(ref || ""),
      page: String(page || ""),
      anchor: String(anchor || ""),
      source: locale + "/assets/learning.js"
    };
  });
}

/* ----------------------------------------------------------- live glossary */

async function fetchText(url) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(url + " -> HTTP " + response.status);
  return response.text();
}

/* Live cards carry the page-language term in <h2> and the counterpart in the
   muted paragraph: Arabic pages wrap it in <bdi lang="en">, English pages in
   <span lang="ar">. Read the counterpart, then sort the two sides by script. */
function parseLiveGlossary(html) {
  const terms = [];
  const cardRe = /<article class="panel" id="term-([^"]+)">([\s\S]*?)<\/article>/g;
  let match;
  while ((match = cardRe.exec(html))) {
    const body = match[2];
    const h2 = /<h2[^>]*>([\s\S]*?)<\/h2>/.exec(body);
    const muted = /<p class="muted">([\s\S]*?)<\/p>/.exec(body);
    const small = /<small[^>]*>([\s\S]*?)<\/small>/.exec(body);
    const heading = h2 ? decode(h2[1]) : "";
    const counterpart = muted ? decode(muted[1]) : "";
    const definition = [...body.matchAll(/<p(?![^>]*class="muted")[^>]*>([\s\S]*?)<\/p>/g)]
      .map(item => decode(item[1]))
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)[0] || "";
    const ar = ARABIC.test(heading) ? heading : ARABIC.test(counterpart) ? counterpart : "";
    const en = ARABIC.test(heading) ? counterpart : heading;
    terms.push({
      id: match[1],
      ar,
      en,
      text: definition,
      ref: small ? decode(small[1]) : "",
      source: "live"
    });
  }
  return terms;
}

function claimedCount(html) {
  const text = decode(html);
  const arabic = /عرض\s+(\d+)\s+من\s+(\d+)/.exec(text);
  if (arabic) return { shown: Number(arabic[1]), total: Number(arabic[2]), phrase: arabic[0] };
  const english = /showing\s+(\d+)\s+of\s+(\d+)/i.exec(text);
  if (english) return { shown: Number(english[1]), total: Number(english[2]), phrase: english[0] };
  return null;
}

/* ------------------------------------------------------------- the audit */

function auditLocale(label, terms, findings) {
  const seenIds = new Map();
  const seenAr = new Map();
  const seenEn = new Map();
  const floor = median(terms.map(term => term.text.trim().length));

  for (const term of terms) {
    const where = label + " · " + (term.id || "(no id)");
    if (!term.id) findings.push({ severity: "ERROR", code: "no-id", where, detail: "term has no id" });
    if (seenIds.has(term.id)) {
      findings.push({ severity: "ERROR", code: "duplicate-id", where, detail: "id repeated (" + seenIds.get(term.id) + ")" });
    }
    seenIds.set(term.id, where);

    const ar = normAr(term.ar);
    const en = normEn(term.en);

    if (!term.text || term.text.trim().length < MIN_DEFINITION) {
      findings.push({
        severity: "ERROR", code: "missing-definition", where,
        detail: "definition is " + (term.text ? term.text.trim().length + " chars" : "empty") + " (floor " + MIN_DEFINITION + ")"
      });
    } else if (floor && term.text.trim().length < floor * 0.35) {
      findings.push({
        severity: "WARN", code: "thin-definition", where,
        detail: term.text.trim().length + " chars versus a median of " + floor
      });
    }

    if (!ar) findings.push({ severity: "ERROR", code: "no-arabic-term", where, detail: "no Arabic term on either side" });
    if (!en) findings.push({ severity: "ERROR", code: "no-english-term", where, detail: "no English term on either side" });
    if (ar && term.ar && !ARABIC.test(term.ar)) {
      findings.push({ severity: "ERROR", code: "arabic-side-not-arabic", where, detail: "Arabic side holds no Arabic: " + term.ar });
    }
    if (en && term.en && !LATIN.test(term.en)) {
      findings.push({ severity: "ERROR", code: "english-side-not-latin", where, detail: "English side holds no Latin text: " + term.en });
    }
    if (ar && en && normAr(term.ar) === normEn(term.en)) {
      findings.push({ severity: "ERROR", code: "same-on-both-sides", where, detail: "both sides identical: " + term.en });
    }

    if (ar) {
      if (seenAr.has(ar)) findings.push({ severity: "ERROR", code: "duplicate-arabic-term", where, detail: "same Arabic term as " + seenAr.get(ar) + " (" + term.ar + ")" });
      else seenAr.set(ar, where);
    }
    if (en) {
      if (seenEn.has(en)) findings.push({ severity: "ERROR", code: "duplicate-english-term", where, detail: "same English term as " + seenEn.get(en) + " (" + term.en + ")" });
      else seenEn.set(en, where);
    }
  }

  /* near-duplicates: the same concept entered twice under two ids */
  for (let i = 0; i < terms.length; i += 1) {
    for (let j = i + 1; j < terms.length; j += 1) {
      const a = terms[i], b = terms[j];
      const score = Math.max(similarity(normAr(a.ar), normAr(b.ar)), similarity(normEn(a.en), normEn(b.en)));
      if (score >= NEAR_DUPLICATE) {
        findings.push({
          severity: "WARN", code: "near-duplicate", where: label + " · " + a.id + " vs " + b.id,
          detail: "similarity " + score.toFixed(2) + ": «" + a.ar + "» / «" + b.ar + "» · " + a.en + " / " + b.en
        });
      }
    }
  }
}

/* Same id, two trees: the pairing must not drift apart. */
function auditPair(arTerms, enTerms, label, findings) {
  const arIds = new Map(arTerms.map(term => [term.id, term]));
  const enIds = new Map(enTerms.map(term => [term.id, term]));

  if (arTerms.length !== enTerms.length) {
    findings.push({
      severity: "ERROR", code: "count-mismatch", where: label,
      detail: "ar " + arTerms.length + " terms, en " + enTerms.length
    });
  }
  for (const [id, term] of arIds) {
    if (!enIds.has(id)) {
      findings.push({ severity: "ERROR", code: "missing-in-en", where: label + " · " + id, detail: "Arabic-only term: «" + term.ar + "»" });
    }
  }
  for (const [id, term] of enIds) {
    if (!arIds.has(id)) {
      findings.push({ severity: "ERROR", code: "missing-in-ar", where: label + " · " + id, detail: "English-only term: " + term.en });
    }
  }
  for (const [id, term] of arIds) {
    const twin = enIds.get(id);
    if (!twin) continue;
    if (!term.en) {
      findings.push({ severity: "ERROR", code: "ar-term-without-en-equivalent", where: label + " · " + id, detail: "«" + term.ar + "» has no English term" });
    }
    if (!twin.ar) {
      findings.push({ severity: "ERROR", code: "en-term-without-ar-equivalent", where: label + " · " + id, detail: "«" + twin.en + "» has no Arabic term" });
    }
    if (term.en && twin.en && normEn(term.en) !== normEn(twin.en)) {
      findings.push({
        severity: "WARN", code: "english-term-drift", where: label + " · " + id,
        detail: "ar tree: \"" + term.en + "\" vs en tree: \"" + twin.en + "\""
      });
    }
    if (term.ar && twin.ar && normAr(term.ar) !== normAr(twin.ar)) {
      findings.push({
        severity: "WARN", code: "arabic-term-drift", where: label + " · " + id,
        detail: "ar tree: «" + term.ar + "» vs en tree: «" + twin.ar + "»"
      });
    }
  }
}

/* --------------------------------------------------------------- reporting */

const RANK = { ERROR: 0, WARN: 1, INFO: 2 };

function printReport(report) {
  const lines = [];
  lines.push("Glossary integrity audit");
  lines.push("========================");
  for (const locale of ["ar", "en"]) {
    const counts = report.counts[locale];
    lines.push(locale + ": repo " + counts.repo + " terms" + (counts.live == null ? "" : ", live " + counts.live + " rendered cards"));
    if (counts.claim) {
      const verdict = counts.claim.total === counts.live ? "matches rendered count" : "MISMATCH with " + counts.live + " cards";
      lines.push("   claim: \"" + counts.claim.phrase + "\" -> " + verdict);
    }
    if (counts.median) lines.push("   median definition length: " + counts.median + " chars");
  }
  lines.push("");
  const sorted = [...report.findings].sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  if (!sorted.length) {
    lines.push("No findings: counts, definitions and language pairing are consistent.");
  } else {
    for (const severity of ["ERROR", "WARN", "INFO"]) {
      const group = sorted.filter(item => item.severity === severity);
      if (!group.length) continue;
      lines.push(severity + " (" + group.length + ")");
      for (const item of group) lines.push("  [" + item.code + "] " + item.where + " — " + item.detail);
      lines.push("");
    }
  }
  const errors = sorted.filter(item => item.severity === "ERROR").length;
  const warns = sorted.filter(item => item.severity === "WARN").length;
  lines.push("Result: " + errors + " error(s), " + warns + " warning(s).");
  return lines.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const live = args.includes("--live");
  const json = args.includes("--json");

  const repo = { ar: readRepoGlossary("ar"), en: readRepoGlossary("en") };
  const findings = [];
  const counts = {};

  for (const locale of ["ar", "en"]) {
    counts[locale] = {
      repo: repo[locale].length,
      live: null,
      claim: null,
      median: median(repo[locale].map(term => term.text.trim().length))
    };
    auditLocale("repo " + locale, repo[locale], findings);
  }
  auditPair(repo.ar, repo.en, "repo ar/en", findings);

  if (live) {
    const liveTerms = { ar: [], en: [] };
    for (const locale of ["ar", "en"]) {
      const url = ORIGINS[locale] + ROUTE;
      try {
        const html = await fetchText(url);
        const terms = parseLiveGlossary(html);
        liveTerms[locale] = terms;
        counts[locale].live = terms.length;
        counts[locale].claim = claimedCount(html);
        counts[locale].liveMedian = median(terms.map(term => term.text.trim().length));
        if (counts[locale].claim && counts[locale].claim.total !== terms.length) {
          findings.push({
            severity: "ERROR", code: "claim-mismatch", where: "live " + locale,
            detail: "page claims \"" + counts[locale].claim.phrase + "\" but renders " + terms.length + " cards"
          });
        }
        if (!terms.length) {
          findings.push({ severity: "ERROR", code: "no-cards", where: "live " + locale, detail: "no term cards parsed from " + url });
        }
        auditLocale("live " + locale, terms, findings);
      } catch (error) {
        findings.push({ severity: "ERROR", code: "live-unreachable", where: "live " + locale, detail: error.message });
      }
    }
    auditPair(liveTerms.ar, liveTerms.en, "live ar/en", findings);

    /* snapshot drift: the repository tree against what is actually published */
    for (const locale of ["ar", "en"]) {
      if (!liveTerms[locale].length) continue;
      const repoIds = new Set(repo[locale].map(term => term.id));
      const liveIds = new Set(liveTerms[locale].map(term => term.id));
      const behind = [...liveIds].filter(id => !repoIds.has(id));
      const ahead = [...repoIds].filter(id => !liveIds.has(id));
      if (behind.length) {
        findings.push({
          severity: "WARN", code: "repo-behind", where: "repo " + locale,
          detail: behind.length + " live term(s) absent from the snapshot, e.g. " + behind.slice(0, 8).join(", ")
        });
      }
      if (ahead.length) {
        findings.push({
          severity: "WARN", code: "repo-ahead", where: "repo " + locale,
          detail: ahead.length + " snapshot term(s) not published, e.g. " + ahead.slice(0, 8).join(", ")
        });
      }
    }
  }

  const report = { generated: new Date().toISOString(), live, counts, findings };
  if (json) console.log(JSON.stringify(report, null, 2));
  else console.log(printReport(report));
  process.exit(findings.some(item => item.severity === "ERROR") ? 1 : 0);
}

main().catch(error => {
  console.error("audit-glossary failed: " + error.message);
  process.exit(2);
});
