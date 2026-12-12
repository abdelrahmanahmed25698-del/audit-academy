#!/usr/bin/env node
/* Live search audit.
 *
 * Drives the real search palette on the deployed sites and records what a
 * learner actually sees: the result count from #academy-search-status and the
 * first few result titles. No stubs, no reimplementation of the scorer.
 *
 *   node tools/audit-search.js                 # both locales, all query sets
 *   node tools/audit-search.js --json out.json # also write machine-readable results
 *   node tools/audit-search.js --only codes    # one query set
 *
 * Playwright is supplied by the AppJet workspace, not by this repository.
 */
const fs = require("fs");
const path = require("path");

const PLAYWRIGHT = process.env.PLAYWRIGHT_PATH || "/opt/appjet/browser/node_modules/playwright";
const ORIGINS = {
  en: "https://auditdose-en.pages.dev/",
  ar: "https://auditdose.pages.dev/"
};

/* A standard code in the shapes a learner might type. */
const CODES = [
  "ISA 540", "isa 540", "ISA540", "ISA-540", "IAS 2", "ias2", "IFRS 15", "ifrs15",
  "IFRS 9", "IAS 36", "ISA 530", "ISA 315", "IFRS S1", "ISQM 1", "IAS 37",
  "معيار 540", "معيار 15", "٥٤٠", "اي اس ايه 540", "معيار التدقيق 540"
];

/* Abbreviations the site itself uses in lesson text. */
const ABBREVIATIONS = ["ECL", "MPM", "KAM", "NRV", "IPE", "TOD", "TOC", "MUS", "GC", "PPE", "EPS", "VAT", "ZAKAT"];

/* One concept, two wordings. Each wording is run against BOTH origins, which is
   how cross-language findability is measured rather than assumed. */
const CONCEPTS = [
  ["impairment", "انخفاض القيمة"],
  ["inventory", "المخزون"],
  ["going concern", "الاستمرارية"],
  ["materiality", "الأهمية النسبية"],
  ["goodwill", "الشهرة"],
  ["sampling", "العينات"],
  ["fraud", "الغش"],
  ["estimates", "التقديرات"],
  ["confirmation", "المصادقة"],
  ["receivables", "الذمم المدينة"],
  ["revenue", "الإيرادات"],
  ["leases", "الإيجار"],
  ["deferred tax", "الضريبة المؤجلة"],
  ["related parties", "الأطراف ذات العلاقة"],
  ["provisions", "المخصصات"],
  ["cash flow", "التدفقات النقدية"],
  ["assertions", "الإقرارات"],
  ["key audit matters", "أمور التدقيق الرئيسية"],
  ["professional scepticism", "الشك المهني"],
  ["audit evidence", "أدلة التدقيق"],
  ["internal control", "الرقابة الداخلية"],
  ["subsequent events", "الأحداث اللاحقة"]
];

/* Wordings a learner plausibly types that are NOT the site's own heading text. */
const PHRASINGS = {
  en: ["how to test inventory", "five step model", "cut off testing", "audit risk model",
    "detection risk", "engagement quality review", "independence threats", "workpaper",
    "small entity audit", "write off", "bad debt", "cost of sales", "retained earnings",
    "trial balance", "bank reconciliation"],
  ar: ["كيفية اختبار المخزون", "نموذج الخطوات الخمس", "اختبار الاستحقاق الزمني", "نموذج مخاطر التدقيق",
    "مخاطر الاكتشاف", "مراجعة جودة الارتباط", "تهديدات الاستقلالية", "أوراق العمل",
    "تدقيق المنشآت الصغيرة", "شطب", "ديون معدومة", "تكلفة المبيعات", "الأرباح المحتجزة",
    "ميزان المراجعة", "تسوية البنك"]
};

async function run() {
  const argv = process.argv.slice(2);
  const jsonOut = argv.includes("--json") ? argv[argv.indexOf("--json") + 1] : null;
  const only = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null;
  const { chromium } = require(PLAYWRIGHT);

  const sets = [];
  if (!only || only === "codes") sets.push(["codes", CODES]);
  if (!only || only === "abbrev") sets.push(["abbrev", ABBREVIATIONS]);
  if (!only || only === "concepts") sets.push(["concepts", CONCEPTS.flat()]);
  if (!only || only === "phrasings") sets.push(["phrasings", Object.values(PHRASINGS).flat()]);

  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const report = {};

  for (const [locale, origin] of Object.entries(ORIGINS)) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(String(error)));
    await page.goto(origin, { waitUntil: "load", timeout: 45000 });
    /* Two palette shapes exist: this snapshot's #search-dialog (opened from
       #open-search) and the deployed .ad-pal overlay, which has no ids and is
       opened with Ctrl/Cmd+K. Support both rather than pinning to one build. */
    if (await page.$("#open-search")) {
      await page.click("#open-search");
      await page.waitForSelector("#academy-query", { state: "visible", timeout: 20000 });
    } else {
      await page.keyboard.press("Control+k");
      await page.waitForSelector(".ad-pal-overlay.open input", { state: "visible", timeout: 20000 });
    }

    report[locale] = { origin, errors, queries: {} };
    for (const [setName, queries] of sets) {
      for (const query of queries) {
        const result = await page.evaluate(async text => {
          const input = document.querySelector("#academy-query") || document.querySelector(".ad-pal-overlay.open input");
          input.value = text;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          await new Promise(resolve => setTimeout(resolve, 280));
          const list = document.querySelector(".ad-pal-list");
          const live = document.querySelector(".ad-pal-live");
          const status = (document.getElementById("academy-search-status")?.textContent || live?.textContent || "").trim();
          const nodes = list ? [...list.children] : [...document.querySelectorAll("#academy-results .search-result")];
          const rows = nodes.slice(0, 6).map(node => {
            const anchor = node.matches("a") ? node : node.querySelector("a");
            const pill = node.querySelector(".pill, [class*=pill], [class*=tag], small");
            const strong = node.querySelector("strong, b, h3, h4");
            const flat = (node.textContent || "").trim().replace(/\s+/g, " ");
            return {
              title: (strong?.textContent || flat).trim().replace(/\s+/g, " ").slice(0, 110),
              pill: (pill?.textContent || "").trim().slice(0, 30),
              href: anchor?.getAttribute("href") || node.getAttribute("href") || ""
            };
          });
          const empty = /no results|nothing|لا توجد|لا نتائج|لا شيء/i.test(status);
          const digits = status.match(/(\d+)\s*(?:results|result|نتيج)/i);
          const count = empty ? 0 : digits ? Number(digits[1]) : rows.length;
          return { status, count, rows };
        }, query);
        report[locale].queries[query] = { set: setName, ...result };
      }
    }
    await page.close();
  }

  await browser.close();

  for (const [locale, data] of Object.entries(report)) {
    console.log("\n=== " + locale.toUpperCase() + " · " + data.origin + " ===");
    if (data.errors.length) console.log("page errors: " + data.errors.join(" | "));
    let current = null;
    for (const [query, result] of Object.entries(data.queries)) {
      if (result.set !== current) { current = result.set; console.log("\n-- " + current + " --"); }
      const top = result.rows[0] ? result.rows[0].title.slice(0, 62) : "(none)";
      console.log(
        String(result.count).padStart(4) + "  " + query.padEnd(26) +
        "  " + (result.rows[0] ? result.rows[0].pill.padEnd(16) : "".padEnd(16)) + "  " + top
      );
    }
  }

  if (jsonOut) {
    fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(report, null, 2));
    console.log("\nwrote " + jsonOut);
  }
  return report;
}

run().catch(error => { console.error(error); process.exit(1); });
