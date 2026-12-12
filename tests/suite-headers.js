/* Response-header suite.
 *
 * Validates ar/_headers and en/_headers the way Cloudflare Pages applies them:
 * the real header files are parsed, a local server serves each locale tree with
 * exactly those headers, and the real pages are then loaded in Chromium so the
 * browser itself proves the policy neither breaks the site nor gets bypassed.
 *
 * Proves:
 *  - both locale files declare the same policy (no drift between mirrors);
 *  - the CSP's inline-script hashes match every executable inline script in the
 *    tree (a page edit that is not re-generated fails here);
 *  - script-src has no 'unsafe-inline' and names no third-party origin;
 *  - HSTS, nosniff, referrer, frame, permissions and cache rules are served;
 *  - every real route renders, boots the app and raises zero CSP violations;
 *  - the load-bearing exceptions actually work: inline handlers on
 *    /reference.html, inline style attributes, the same-origin iframe on
 *    /library/, self-hosted woff2 fonts, the search palette and the progress
 *    export download.
 */

const fs = require("fs");
const path = require("path");
const http = require("http");
const { chromium } = require("/opt/appjet/browser/node_modules/playwright");
const harness = require("./lib/harness");
const { inlineScriptHashes } = require("./generate-csp");

const ROOT = path.join(__dirname, "..");
const LOCALES = ["en", "ar"];
const ROUTES = ["/", "/learn/", "/calculators/", "/standards/", "/library/", "/progress/", "/reference.html", "/map/", "/itemexam/"];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml"
};

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail === undefined ? "" : String(detail) });
  // Feed the shared runner so a failure here fails `node tests/run-all.js`.
  harness.results.push({ name, pass: !!ok, error: detail === undefined ? "" : String(detail) });
  console.log((ok ? "  PASS  " : "  FAIL  ") + name + (ok || !detail ? "" : "\n        " + detail));
}

/* ------------------------------------------------------- _headers parsing */

/** Parse a Cloudflare `_headers` file into [{pattern, headers:{name:value}}]. */
function parseHeadersFile(text) {
  const blocks = [];
  let current = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, "");
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = { pattern: line.trim(), headers: {} };
      blocks.push(current);
      continue;
    }
    const match = line.match(/^\s+([A-Za-z0-9-]+):\s*(.*)$/);
    if (!match) continue;
    if (!current) throw new Error("header line outside a block: " + line);
    current.headers[match[1]] = match[2];
  }
  return blocks;
}

/** Cloudflare matches patterns in order; a later matching block wins per header. */
function headersFor(blocks, pathname) {
  const merged = {};
  for (const block of blocks) {
    if (!patternToRegExp(block.pattern).test(pathname)) continue;
    Object.assign(merged, block.headers);
  }
  return merged;
}

function patternToRegExp(pattern) {
  // Pages supports `*` (any run of characters) and `:placeholder` segments.
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/:([A-Za-z0-9_]+)/g, "[^/]+")
    .replace(/\*/g, ".*");
  return new RegExp("^" + escaped + "$");
}

/* ------------------------------------------------------------- local serve */

function resolveFile(root, pathname) {
  const clean = decodeURIComponent(pathname.split("?")[0]);
  const relative = clean.replace(/^\/+/, "");
  const candidates = [];
  if (clean.endsWith("/") || clean === "/") candidates.push(path.join(root, relative, "index.html"));
  else candidates.push(path.join(root, relative), path.join(root, relative + ".html"), path.join(root, relative, "index.html"));
  for (const candidate of candidates) {
    if (!candidate.startsWith(root)) continue;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function startServer(locale) {
  const root = path.join(ROOT, locale);
  const blocks = parseHeadersFile(fs.readFileSync(path.join(root, "_headers"), "utf8"));
  const server = http.createServer((request, response) => {
    const pathname = request.url || "/";
    const headers = headersFor(blocks, pathname.split("?")[0]);
    const file = resolveFile(root, pathname);
    const notFound = path.join(root, "404.html");
    if (!file) {
      const body = fs.existsSync(notFound) ? fs.readFileSync(notFound) : Buffer.from("Not found");
      response.writeHead(404, { "Content-Type": MIME[".html"], ...headers });
      response.end(body);
      return;
    }
    const body = fs.readFileSync(file);
    response.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", ...headers });
    response.end(body);
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({ server, base: "http://127.0.0.1:" + server.address().port })));
}

/* -------------------------------------------------------------- page probe */

const VIOLATION_HOOK = () => {
  window.__csp = [];
  document.addEventListener("securitypolicyviolation", event => {
    window.__csp.push({
      directive: event.violatedDirective || "",
      blocked: event.blockedURI || "",
      sample: (event.sample || "").slice(0, 80)
    });
  });
};

async function openRoute(page, base, route) {
  const violations = [];
  const errors = [];
  const consoleErrors = [];
  const fonts = [];
  const onViolation = page.evaluate.bind(page);
  const handler = message => {
    const text = message.text();
    if (/Content Security Policy/i.test(text)) consoleErrors.push(text.slice(0, 160));
  };
  page.on("console", handler);
  page.on("pageerror", error => errors.push(String(error && error.message || error).slice(0, 160)));
  page.on("response", response => {
    const url = response.url();
    if (/\.woff2?(\?|$)/.test(url)) fonts.push({ url, status: response.status() });
  });
  const response = await page.goto(base + route, { waitUntil: "load", timeout: 30000 });
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => ({
    violations: window.__csp || [],
    text: (document.body && document.body.innerText || "").trim().length,
    title: document.title,
    modules: (() => { try { return typeof Academy !== "undefined" && Academy.modules ? Academy.modules().length : -1; } catch (error) { return -1; } })(),
    nav: !!document.querySelector("a[href], #open-search")
  }));
  page.off("console", handler);
  void onViolation;
  return { status: response ? response.status() : 0, violations: info.violations, text: info.text, title: info.title, modules: info.modules, nav: info.nav, errors, consoleErrors, fonts };
}

/* ------------------------------------------------------------------- suite */

async function run() {
  const treeHashes = inlineScriptHashes();

  /* 1. The configuration itself, read straight from the committed files. */
  for (const locale of LOCALES) {
    const text = fs.readFileSync(path.join(ROOT, locale, "_headers"), "utf8");
    const blocks = parseHeadersFile(text);
    const global = headersFor(blocks, "/");
    const html = headersFor(blocks, "/learn/index.html");
    const asset = headersFor(blocks, "/assets/core.js");
    const csp = global["Content-Security-Policy"] || "";
    const directives = {};
    for (const part of csp.split(";")) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const [name, ...values] = trimmed.split(/\s+/);
      directives[name] = values;
    }
    const scriptSrc = directives["script-src"] || [];
    const hashes = scriptSrc.filter(value => value.startsWith("'sha256-")).map(value => value.replace(/^'sha256-|'$/g, ""));

    check(locale + ": CSP is declared for every path", !!csp, "no Content-Security-Policy in " + locale + "/_headers");
    check(locale + ": default-src is 'none'", (directives["default-src"] || []).join(" ") === "'none'", JSON.stringify(directives["default-src"]));
    check(locale + ": script-src allows 'self'", scriptSrc.includes("'self'"), JSON.stringify(scriptSrc));
    check(locale + ": script-src has no 'unsafe-inline'", !scriptSrc.includes("'unsafe-inline'"), JSON.stringify(scriptSrc));
    check(locale + ": script-src names no third-party origin", !scriptSrc.some(value => /^(https?:|\*)/.test(value) || value === "'unsafe-eval'"), JSON.stringify(scriptSrc));
    check(locale + ": inline handler exception is scoped to script-src-attr",
      (directives["script-src-attr"] || []).join(" ") === "'unsafe-inline'" && !scriptSrc.includes("'unsafe-inline'"));
    check(locale + ": inline script hashes match the tree exactly",
      hashes.length === treeHashes.length && treeHashes.every(hash => hashes.includes(hash)),
      "policy has " + hashes.length + ", tree has " + treeHashes.length);
    check(locale + ": object-src and base-uri are locked down",
      (directives["object-src"] || []).join(" ") === "'none'" && (directives["base-uri"] || []).join(" ") === "'none'");
    check(locale + ": frame-src and frame-ancestors stay same-origin",
      (directives["frame-src"] || []).join(" ") === "'self'" && (directives["frame-ancestors"] || []).join(" ") === "'self'");
    check(locale + ": connect-src, img-src and font-src are self-scoped",
      (directives["connect-src"] || []).join(" ") === "'self'" &&
      (directives["img-src"] || []).join(" ") === "'self' data:" &&
      (directives["font-src"] || []).join(" ") === "'self'",
      JSON.stringify([directives["connect-src"], directives["img-src"], directives["font-src"]]));
    check(locale + ": no directive names an external origin",
      !Object.values(directives).flat().some(value => /^https?:\/\//.test(value)),
      "policy must stay origin-free; add the origin deliberately if a dependency is added");

    const hsts = global["Strict-Transport-Security"] || "";
    check(locale + ": HSTS is served for one year with includeSubDomains",
      /max-age=31536000/.test(hsts) && /includeSubDomains/.test(hsts), hsts);
    check(locale + ": HSTS omits preload (pages.dev is a public suffix)", !/preload/.test(hsts), hsts);
    check(locale + ": existing protections survive (nosniff, referrer, frame, permissions)",
      global["X-Content-Type-Options"] === "nosniff" &&
      /strict-origin-when-cross-origin/.test(global["Referrer-Policy"] || "") &&
      /SAMEORIGIN/.test(global["X-Frame-Options"] || "") &&
      /camera=\(\)/.test(global["Permissions-Policy"] || ""));
    check(locale + ": Permissions-Policy adds payment, usb and interest-cohort",
      /payment=\(\)/.test(global["Permissions-Policy"] || "") &&
      /usb=\(\)/.test(global["Permissions-Policy"] || "") &&
      /interest-cohort=\(\)/.test(global["Permissions-Policy"] || ""));
    check(locale + ": cache rules survive the change",
      /max-age=0/.test(html["Cache-Control"] || "") && /max-age=604800/.test(asset["Cache-Control"] || ""),
      JSON.stringify([html["Cache-Control"], asset["Cache-Control"]]));
    check(locale + ": the directory index is covered by the global rule", !!headersFor(blocks, "/learn/")["Content-Security-Policy"]);
  }

  const arCsp = headersFor(parseHeadersFile(fs.readFileSync(path.join(ROOT, "ar", "_headers"), "utf8")), "/")["Content-Security-Policy"];
  const enCsp = headersFor(parseHeadersFile(fs.readFileSync(path.join(ROOT, "en", "_headers"), "utf8")), "/")["Content-Security-Policy"];
  check("the two locales serve an identical policy", arCsp === enCsp, "ar and en policies differ");

  /* 2. Enforce it in a browser on the real pages. */
  let browser = null;
  try {
    browser = await chromium.launch();
  } catch (error) {
    browser = await chromium.launch({ executablePath: "/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome" });
  }

  try {
    for (const locale of LOCALES) {
      const { server, base } = await startServer(locale);
      const context = await browser.newContext({ acceptDownloads: true });
      const page = await context.newPage();
      await page.addInitScript(VIOLATION_HOOK);

      const seen = [];
      for (const route of ROUTES) {
        const result = await openRoute(page, base, route);
        seen.push({ route, ...result });
      }

      const broken = seen.filter(item => item.status !== 200);
      check(locale + ": every audited route is served", broken.length === 0, broken.map(item => item.route + " -> " + item.status).join(", "));

      const unrendered = seen.filter(item => item.text < 200 || !item.title);
      check(locale + ": every route renders content under the policy", unrendered.length === 0,
        unrendered.map(item => item.route + " text=" + item.text).join(", "));

      // /reference.html is a standalone prerendered page (no core.js), so it has
      // no Academy modules to report; it is covered by the render and inline-handler checks.
      const unbooted = seen.filter(item => item.route !== "/reference.html" && item.modules < 1);
      check(locale + ": the app boots (inline Academy.start() runs under its hash)", unbooted.length === 0,
        unbooted.map(item => item.route + " modules=" + item.modules).join(", "));

      const violations = seen.flatMap(item => item.violations.map(violation => item.route + " :: " + violation.directive + " :: " + violation.blocked + " :: " + violation.sample));
      check(locale + ": zero CSP violations across " + ROUTES.length + " routes", violations.length === 0, violations.slice(0, 6).join(" | "));

      const cspConsole = seen.flatMap(item => item.consoleErrors);
      check(locale + ": no CSP console errors", cspConsole.length === 0, cspConsole.slice(0, 3).join(" | "));

      const pageErrors = seen.flatMap(item => item.errors.map(error => item.route + " :: " + error));
      check(locale + ": no page errors under the policy", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));

      const fonts = seen.flatMap(item => item.fonts);
      check(locale + ": self-hosted fonts load under font-src 'self'",
        fonts.length > 0 && fonts.every(font => font.status === 200),
        JSON.stringify(fonts.slice(0, 3)));

      /* Inline handler attributes: the exception in script-src-attr is load-bearing. */
      await page.goto(base + "/reference.html", { waitUntil: "load" });
      await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed += 1; }; });
      const handlerButton = await page.$('button[onclick*="print"]');
      let printed = 0;
      if (handlerButton) {
        await handlerButton.click();
        printed = await page.evaluate(() => window.__printed);
      }
      check(locale + ": inline handler attributes still run (script-src-attr exception is load-bearing)",
        !!handlerButton && printed > 0, handlerButton ? "printCalls=" + printed : "no button[onclick*=print] on /reference.html");

      /* Inline style attributes: style-src 'unsafe-inline' is load-bearing. */
      await page.goto(base + "/", { waitUntil: "load" });
      const inlineStyle = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.setAttribute("style", "margin-left:7px");
        document.body.appendChild(probe);
        const applied = getComputedStyle(probe).marginLeft;
        probe.remove();
        return applied;
      });
      check(locale + ": inline style attributes are applied (style-src exception is load-bearing)",
        inlineStyle === "7px", "computed margin-left=" + inlineStyle);

      /* Self-hosted fonts are actually used by the document. */
      const fontFaces = await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].filter(face => face.status === "loaded").length;
      });
      check(locale + ": the document reports loaded font faces", fontFaces > 0, "loaded faces=" + fontFaces);

      /* Search palette: a local index, so no external origin is needed. */
      await page.goto(base + "/", { waitUntil: "load" });
      let palette = { open: false, results: 0 };
      try {
        await page.waitForSelector("#open-search", { state: "visible", timeout: 20000 });
        await page.click("#open-search");
        await page.waitForFunction(() => {
          const dialog = document.getElementById("search-dialog");
          return !!(dialog && dialog.open);
        }, { timeout: 20000 });
        await page.fill("#academy-query", "ISA");
        await page.waitForFunction(() => document.querySelectorAll(".search-result").length > 0, { timeout: 25000 });
        palette = await page.evaluate(() => ({
          open: !!document.getElementById("search-dialog").open,
          results: document.querySelectorAll(".search-result").length
        }));
      } catch (error) {
        palette = { open: false, results: 0, error: String(error && error.message || error).slice(0, 120) };
      }
      check(locale + ": search palette opens and returns local results under connect-src 'self'",
        palette.open && palette.results > 0, JSON.stringify(palette));

      /* Same-origin iframe on /library/ under frame-src 'self'. */
      await page.goto(base + "/library/", { waitUntil: "load" });
      let frameInfo = { found: false };
      try {
        await page.waitForSelector("#legacy-frame", { timeout: 15000 });
        await page.waitForTimeout(1200);
        frameInfo = await page.evaluate(() => {
          const frame = document.getElementById("legacy-frame");
          if (!frame) return { found: false };
          const inner = frame.contentDocument;
          return {
            found: true,
            src: frame.getAttribute("src"),
            sameOrigin: !!inner,
            innerText: inner && inner.body ? inner.body.innerText.trim().length : 0
          };
        });
      } catch (error) {
        frameInfo = { found: false };
      }
      check(locale + ": the same-origin legacy iframe loads under frame-src 'self'",
        frameInfo.found && frameInfo.sameOrigin && frameInfo.innerText > 100,
        JSON.stringify(frameInfo).slice(0, 200));

      /* Progress export: a blob download is not blocked by default-src 'none'. */
      await page.goto(base + "/progress/", { waitUntil: "load" });
      let downloaded = false;
      try {
        await page.waitForSelector("#export-progress", { timeout: 20000 });
        const [download] = await Promise.all([
          page.waitForEvent("download", { timeout: 20000 }),
          page.click("#export-progress")
        ]);
        downloaded = !!download && !!(download.suggestedFilename() || "").length;
      } catch (error) {
        downloaded = false;
      }
      check(locale + ": progress export still produces its file under the policy", downloaded);

      await context.close();
      server.close();
    }
  } finally {
    if (browser) await browser.close();
  }

  const passed = results.filter(item => item.ok).length;
  console.log("\n" + passed + "/" + results.length + " header checks passed");
  if (passed !== results.length) {
    console.log("Failed:");
    results.filter(item => !item.ok).forEach(item => console.log("  - " + item.name + (item.detail ? " (" + item.detail + ")" : "")));
  }
  return passed === results.length;
}

module.exports = run;
module.exports.run = run;
module.exports.parseHeadersFile = parseHeadersFile;
module.exports.headersFor = headersFor;
module.exports.patternToRegExp = patternToRegExp;

if (require.main === module) {
  run().then(ok => process.exit(ok ? 0 : 1)).catch(error => { console.error(error); process.exit(1); });
}
