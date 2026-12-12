/* Response-header suite.
   Validates ar/_headers and en/_headers the way Cloudflare Pages applies them:
   the files are parsed, served by a local server that enforces exactly the
   headers they declare, and the real pages are then loaded in Chromium so the
   browser itself proves the policy does not break the site.

   What this proves:
   - the two locale files declare the same policy (no drift);
   - every declared header is actually emitted, with the expected value;
   - the strict CSP produces zero securitypolicyviolation events on the real
     routes, i.e. nothing the site loads is blocked;
   - the dependencies named in the brief still work under enforcement:
     search palette, self-hosted fonts, the same-origin legacy iframe,
     inline style attributes, inline handler attributes, and the blob download
     used by "save progress".
   It does not prove anything about the deployed edge (no deploy here) and it
   cannot see requests a third party injects at the edge. */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("/opt/appjet/browser/node_modules/playwright");
const harness = require("./lib/harness");

const ROOT = path.join(__dirname, "..");
const LOCALES = ["en", "ar"];
const ROUTES = ["/", "/learn/", "/calculators/", "/standards/", "/library/", "/progress/", "/reference/", "/videos/", "/map/", "/itemexam/"];

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff",
  ".mp4": "video/mp4", ".webm": "video/webm", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
  ".webmanifest": "application/manifest+json", ".pdf": "application/pdf"
};

/* ---------- _headers parsing (Cloudflare Pages syntax) ---------- */

function parseHeadersFile(file) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  const rules = [];
  let current = null;
  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    if (!/^\s/.test(raw)) { current = { pattern: line, headers: [], line: index + 1 }; rules.push(current); return; }
    const at = line.indexOf(":");
    if (at < 1) throw new Error(path.relative(ROOT, file) + ":" + (index + 1) + " malformed header line: " + raw);
    if (!current) throw new Error(path.relative(ROOT, file) + ":" + (index + 1) + " header line before any path pattern");
    current.headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
  });
  if (!rules.length) throw new Error(path.relative(ROOT, file) + " declares no rules");
  return rules;
}

/* `*` matches across path segments, as on Pages. A request for a directory is
   also matched against the file it resolves to (`/learn/` -> `/learn/index.html`)
   because that is how Pages applies `/*.html` to directory indexes. */
function patternToRegExp(pattern) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp("^" + escaped + "$");
}

function headersFor(rules, requestPath, filePath) {
  const out = {};
  const seen = new Set();
  rules.forEach(rule => {
    const re = patternToRegExp(rule.pattern);
    if (!re.test(requestPath) && !(filePath && re.test(filePath))) return;
    rule.headers.forEach(([name, value]) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return;            // first matching rule wins, as on Pages
      seen.add(key);
      out[name] = value;
    });
  });
  return out;
}

/* ---------- local server that enforces the files ---------- */

function resolveFile(rootDir, requestPath) {
  const clean = decodeURIComponent(requestPath.split("?")[0].split("#")[0]);
  let target = path.join(rootDir, clean);
  if (!target.startsWith(rootDir)) return null;
  if (clean.endsWith("/")) target = path.join(target, "index.html");
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return target;
  if (!path.extname(target) && fs.existsSync(target + ".html")) return target + ".html";
  if (!path.extname(target) && fs.existsSync(path.join(target, "index.html"))) return path.join(target, "index.html");
  return null;
}

function startServer(locale) {
  const rootDir = path.join(ROOT, locale);
  const rules = parseHeadersFile(path.join(rootDir, "_headers"));
  const server = http.createServer((req, res) => {
    const requestPath = req.url.split("?")[0];
    const file = resolveFile(rootDir, requestPath);
    const relative = file ? "/" + path.relative(rootDir, file).split(path.sep).join("/") : null;
    const declared = headersFor(rules, requestPath, relative);
    if (!file) {
      res.writeHead(404, Object.assign({ "content-type": "text/html; charset=utf-8" }, declared));
      return res.end("<!doctype html><title>404</title>not found");
    }
    const body = fs.readFileSync(file);
    const headers = Object.assign({ "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream" }, declared);
    res.writeHead(200, headers);
    res.end(body);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port, rules, rootDir })));
}

/* ---------- checks ---------- */

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail === undefined ? "" : String(detail) });
  // Feed the shared runner so a failure here fails `node tests/run-all.js`.
  harness.results.push({ name, pass: !!ok, error: detail === undefined ? "" : String(detail) });
  if (!ok) console.log("  FAIL  " + name + (detail ? " — " + detail : ""));
  else console.log("  PASS  " + name);
}

function get(port, urlPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: urlPath, method: "GET" }, res => {
      const chunks = [];
      res.on("data", chunk => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
    req.end();
  });
}

const VIOLATION_PROBE = () => {
  window.__cspViolations = [];
  window.__printCalls = 0;
  window.print = function () { window.__printCalls += 1; };
  document.addEventListener("securitypolicyviolation", event => {
    window.__cspViolations.push({
      directive: event.violatedDirective || event.effectiveDirective,
      blocked: event.blockedURI,
      sample: (event.sample || "").slice(0, 120)
    });
  });
};

async function runLocale(browser, locale) {
  console.log("  --- " + locale + " ---");
  const { server, port, rules } = await startServer(locale);
  const base = "http://127.0.0.1:" + port;

  // 1. declared headers reach the wire
  const home = await get(port, "/");
  const asset = await get(port, "/assets/academy.css");
  const lesson = await get(port, "/learn/");
  const csp = home.headers["content-security-policy"] || "";
  check(locale + ": CSP is served on the document", !!csp, csp ? "" : "missing");
  check(locale + ": HSTS is served with a one-year max-age", /max-age=31536000/.test(home.headers["strict-transport-security"] || ""), home.headers["strict-transport-security"]);
  check(locale + ": nosniff / referrer / frame / permissions headers are still served",
    home.headers["x-content-type-options"] === "nosniff" &&
    /strict-origin-when-cross-origin/.test(home.headers["referrer-policy"] || "") &&
    /SAMEORIGIN/i.test(home.headers["x-frame-options"] || "") &&
    /camera=\(\)/.test(home.headers["permissions-policy"] || ""), "");
  check(locale + ": COOP is served", /same-origin/.test(home.headers["cross-origin-opener-policy"] || ""), home.headers["cross-origin-opener-policy"]);
  check(locale + ": cache rules survive the change (html revalidates, assets cache)", /max-age=0/.test(home.headers["cache-control"] || "") && /max-age=604800/.test(asset.headers["cache-control"] || ""), (home.headers["cache-control"] || "") + " | " + (asset.headers["cache-control"] || ""));
  check(locale + ": the directory index is covered by the global rule", /default-src 'none'/.test(lesson.headers["content-security-policy"] || ""), lesson.headers["content-security-policy"]);

  // 2. policy shape: no blanket inline scripts, no wildcards, no object embedding
  const directives = new Map(csp.split(";").map(part => part.trim()).filter(Boolean).map(part => {
    const [name, ...values] = part.split(/\s+/);
    return [name, values.join(" ")];
  }));
  const scriptSrc = directives.get("script-src") || "";
  check(locale + ": script-src is self only (no 'unsafe-inline', no wildcard)",
    scriptSrc === "'self'", scriptSrc);
  check(locale + ": inline handler attributes are the single explicit exception", directives.get("script-src-attr") === "'unsafe-inline'", directives.get("script-src-attr"));
  check(locale + ": default-src is 'none'", directives.get("default-src") === "'none'", directives.get("default-src"));
  check(locale + ": object-src and base-uri are locked down", directives.get("object-src") === "'none'" && directives.get("base-uri") === "'none'", "");
  check(locale + ": frame-src and frame-ancestors stay same-origin", directives.get("frame-src") === "'self'" && directives.get("frame-ancestors") === "'self'", "");
  check(locale + ": no third-party origin appears anywhere in the policy", !/https?:\/\//.test(csp), (csp.match(/https?:\/\/[^\s;]+/g) || []).join(" "));

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const violations = [];
  const pageErrors = [];
  const consoleErrors = [];
  const responses = [];

  // 3. real routes under the enforced policy
  for (const route of ROUTES) {
    const page = await context.newPage();
    page.on("console", message => {
      const text = message.text();
      if (message.type() === "error") {
        if (/Content Security Policy|Refused to (load|execute|apply|frame|connect)/i.test(text)) violations.push(route + " :: console :: " + text);
        else if (!/Failed to load resource: the server responded with a status of 404/i.test(text)) consoleErrors.push(route + " :: " + text);
      }
    });
    page.on("pageerror", error => pageErrors.push(route + " :: " + error.message));
    page.on("response", response => responses.push({ route, url: response.url(), status: response.status() }));
    await page.addInitScript(VIOLATION_PROBE);
    const response = await page.goto(base + route, { waitUntil: "load", timeout: 20000 });
    await page.waitForTimeout(250);
    const found = await page.evaluate(() => window.__cspViolations || []).catch(() => []);
    found.forEach(item => violations.push(route + " :: " + item.directive + " blocked " + item.blocked + (item.sample ? " sample=" + item.sample : "")));
    const visible = await page.evaluate(() => (document.body ? document.body.innerText.trim().length : 0));
    check(locale + ": " + route + " renders with the policy enforced", response && response.status() === 200 && visible > 200, "status " + (response && response.status()) + ", text " + visible);
    await page.close();
  }
  check(locale + ": zero CSP violations across " + ROUTES.length + " routes", violations.length === 0, violations.slice(0, 4).join(" | "));
  check(locale + ": no page errors under the policy", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
  check(locale + ": no console errors under the policy", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));

  // 4. the dependencies the policy must not break
  const fonts = responses.filter(row => /\.woff2?$/.test(row.url.split("?")[0]));
  check(locale + ": self-hosted fonts load under font-src 'self'", fonts.length > 0 && fonts.every(row => row.status === 200), fonts.map(row => row.status + " " + row.url.split("/").pop()).slice(0, 4).join(", "));

  const reference = await context.newPage();
  reference.on("pageerror", error => pageErrors.push("/reference/ :: " + error.message));
  await reference.addInitScript(VIOLATION_PROBE);
  await reference.goto(base + "/reference/", { waitUntil: "load", timeout: 20000 });
  const handler = reference.locator("button[onclick]").first();
  const handlerCount = await reference.locator("button[onclick]").count();
  let handlerRan = false;
  if (await handler.count()) {
    await handler.scrollIntoViewIfNeeded().catch(() => {});
    await handler.click({ timeout: 5000 }).catch(() => {});
    await reference.waitForTimeout(200);
    handlerRan = (await reference.evaluate(() => window.__printCalls)) > 0;
  }
  check(locale + ": inline handler attributes still run (script-src-attr exception is load-bearing)", handlerCount > 0 && handlerRan, handlerCount + " handler buttons, printCalls=" + (await reference.evaluate(() => window.__printCalls)));
  const referenceViolations = await reference.evaluate(() => window.__cspViolations || []);
  check(locale + ": /reference/ (heaviest inline-handler page) has zero violations", referenceViolations.length === 0, referenceViolations.slice(0, 3).map(item => item.directive + " " + item.blocked).join(" | "));
  await reference.close();

  const learn = await context.newPage();
  await learn.addInitScript(VIOLATION_PROBE);
  await learn.goto(base + "/learn/", { waitUntil: "load", timeout: 20000 });
  const fontsLoaded = await learn.evaluate(() => [...document.fonts].filter(face => face.status === "loaded").length);
  check(locale + ": the document reports loaded font faces", fontsLoaded > 0, fontsLoaded + " faces");
  const inlineStyled = await learn.evaluate(() => {
    const nodes = [...document.querySelectorAll("[style]")].filter(node => /margin-top/.test(node.getAttribute("style") || ""));
    if (!nodes.length) return "no inline style attribute found";
    return getComputedStyle(nodes[0]).marginTop;
  });
  check(locale + ": inline style attributes are applied (style-src exception is load-bearing)", /^\d+px$/.test(inlineStyled) && inlineStyled !== "0px", inlineStyled);
  const palette = await (async () => {
    const trigger = learn.locator("#open-search");
    if (!(await trigger.count())) return "no #open-search trigger";
    await trigger.first().click({ timeout: 5000 }).catch(() => {});
    await learn.waitForTimeout(400);
    const dialog = learn.locator("#term-dialog");
    const open = await dialog.count() ? await dialog.evaluate(node => node.hasAttribute("open") || node.open === true) : false;
    const items = await learn.locator(".search-result").count();
    return open || items > 0 ? "open" : "did not open";
  })();
  check(locale + ": search palette opens with its local index", palette === "open", palette);
  await learn.close();

  const library = await context.newPage();
  await library.addInitScript(VIOLATION_PROBE);
  await library.goto(base + "/library/", { waitUntil: "load", timeout: 25000 });
  await library.waitForTimeout(600);
  const frameText = await library.evaluate(() => {
    const frame = document.getElementById("legacy-frame");
    if (!frame) return -1;
    try { return (frame.contentDocument && frame.contentDocument.body ? frame.contentDocument.body.innerText.trim().length : 0); } catch (error) { return -2; }
  });
  check(locale + ": the same-origin legacy iframe loads under frame-src 'self'", frameText > 200, "frame text " + frameText);
  await library.close();

  const progress = await context.newPage();
  await progress.addInitScript(VIOLATION_PROBE);
  await progress.goto(base + "/progress/", { waitUntil: "load", timeout: 20000 });
  const download = await (async () => {
    const button = progress.locator("#export-progress");
    if (!(await button.count())) return "no #export-progress button";
    const waiting = progress.waitForEvent("download", { timeout: 6000 }).then(event => event.suggestedFilename()).catch(() => null);
    await button.first().click({ timeout: 5000 }).catch(() => {});
    return (await waiting) || "no download event";
  })();
  check(locale + ": progress export still produces its file under the policy", typeof download === "string" && download !== "no download event" && download !== "no #export-progress button", download);
  await progress.close();

  await context.close();
  server.close();
  return { violations: violations.length, pageErrors: pageErrors.length };
}

async function run() {
  console.log("SUITE: response headers (CSP + HSTS) enforced locally, both locales");
  const parsed = {};
  LOCALES.forEach(locale => { parsed[locale] = parseHeadersFile(path.join(ROOT, locale, "_headers")); });
  const strip = rules => rules.map(rule => rule.pattern + "|" + rule.headers.map(([name, value]) => name + ":" + value).join("|")).join("\n");
  check("ar/_headers and en/_headers declare the same policy", strip(parsed.ar) === strip(parsed.en), "the two files have drifted");
  check("every declared value is a single line (Pages cannot parse folded values)", LOCALES.every(locale => parsed[locale].every(rule => rule.headers.every(([, value]) => value.length > 0 && !/[\r\n]/.test(value)))), "");
  check("CSP declares no report-only fallback in place of enforcement", LOCALES.every(locale => parsed[locale].some(rule => rule.headers.some(([name]) => name === "Content-Security-Policy"))), "");

  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    for (const locale of LOCALES) await runLocale(browser, locale);
  } finally {
    await browser.close();
  }

  const failed = results.filter(result => !result.ok);
  console.log("\n" + (results.length - failed.length) + "/" + results.length + " header checks passed");
  if (failed.length) {
    console.log("Failed:");
    failed.forEach(result => console.log("  - " + result.name + (result.detail ? " (" + result.detail + ")" : "")));
    process.exitCode = 1;
  }
  return { passed: results.length - failed.length, total: results.length, failed: failed.length };
}

module.exports = run;
module.exports.run = run;
module.exports.parseHeadersFile = parseHeadersFile;
module.exports.headersFor = headersFor;
module.exports.patternToRegExp = patternToRegExp;

if (require.main === module) {
  run().then(summary => { if (summary.failed) process.exit(1); }).catch(error => { console.error(error); process.exit(1); });
}
