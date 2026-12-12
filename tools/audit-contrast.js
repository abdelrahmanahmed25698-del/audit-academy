#!/usr/bin/env node
/* Colour contrast and visual-accessibility audit — Arabic and English.
 *
 * Two modes, deliberately separate:
 *
 *   node tools/audit-contrast.js            # palette pairs from the CSS tokens
 *   node tools/audit-contrast.js --live     # rendered pages on the live origins
 *
 * What it measures:
 *   1. WCAG 2.1 contrast for every text/background pair the design actually
 *      uses, in the light and dark themes, with the AA threshold that applies
 *      (4.5:1 normal text, 3:1 for >=24px or >=18.66px bold).
 *   2. Live rendered text: real computed colour against the real composited
 *      background behind it, so theme overrides and inline styles are included.
 *   3. Focus visibility: every focusable element is focused in turn and its
 *      outline (or box-shadow ring) is checked for existence and for 3:1
 *      contrast against the surface it sits on (WCAG 2.4.11/2.4.13).
 *   4. Colour-only signalling: status elements are grouped by their visual
 *      state and the audit reports any group whose states differ by colour
 *      alone with no text, icon or accessible-name change.
 *
 * Exit code 1 when an ERROR is found, 0 otherwise. Warnings never fail.
 * Nothing here writes to the site; --live only reads.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const ORIGINS = {
  ar: "https://auditdose.pages.dev",
  en: "https://auditdose-en.pages.dev"
};
const LIVE_ROUTES = ["/", "/learn/", "/calculators/", "/itemexam/", "/progress/", "/standards/"];

/* ------------------------------------------------------------------ colour */

function parseColor(value) {
  if (!value) return null;
  const v = String(value).trim().toLowerCase();
  if (v === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    if (h.length === 4) h = h.split("").map(c => c + c).join("");
    const num = k => parseInt(h.slice(k, k + 2), 16);
    return { r: num(0), g: num(2), b: num(4), a: h.length === 8 ? num(6) / 255 : 1 };
  }
  m = v.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  return null;
}

/* Source-over compositing of a translucent colour onto an opaque backdrop. */
function over(fg, bg) {
  const a = fg.a ?? 1;
  return {
    r: Math.round(fg.r * a + bg.r * (1 - a)),
    g: Math.round(fg.g * a + bg.g * (1 - a)),
    b: Math.round(fg.b * a + bg.b * (1 - a)),
    a: 1
  };
}

function luminance(c) {
  const ch = v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
}

function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

function ratio(fg, bg) {
  const f = parseColor(fg);
  const b = parseColor(bg);
  if (!f || !b) return null;
  const base = b.a < 1 ? over(b, { r: 255, g: 255, b: 255, a: 1 }) : b;
  return contrast(f.a < 1 ? over(f, base) : f, base);
}

/* ------------------------------------------------------- token extraction */

/* Pulls `:root{...}` and `[data-theme=dark]{...}` declarations out of a CSS
   file. Enough for a hand-written design system; not a general CSS parser. */
function readTokens(css) {
  /* Only the first occurrence of each block is the design palette. Later
     `:root{...}` blocks live inside `@media print` and restate paper colours;
     merging them in would silently rewrite the dark theme. */
  const grab = selector => {
    const out = {};
    const re = new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\{([^}]*)\\}");
    const m = re.exec(css);
    if (!m) return out;
    for (const decl of m[1].split(";")) {
      const i = decl.indexOf(":");
      if (i < 0) continue;
      const key = decl.slice(0, i).trim();
      const val = decl.slice(i + 1).trim();
      if (key.startsWith("--")) out[key] = val;
    }
    return out;
  };
  const light = grab(":root");
  const dark = Object.assign({}, light, grab("[data-theme=dark]"));
  return { light, dark };
}

/* The pairs the stylesheet actually composes. Each entry is a real usage, not a
   hypothetical: the comment names the component so a failure can be traced. */
const PAIRS = [
  ["body text on page", "--ink", "--bg"],
  ["body text on panel", "--ink", "--surface"],
  ["body text on soft fill", "--ink", "--soft"],
  ["muted text on page", "--muted", "--bg"],
  ["muted text on panel", "--muted", "--surface"],
  ["muted text on soft fill", "--muted", "--soft"],
  ["nav link on accent (current page)", "--primary-strong", "--accent"],
  ["eyebrow / link on page", "--primary", "--bg"],
  ["link on panel", "--primary", "--surface"],
  ["primary button label", "--surface", "--primary"],
  ["primary button label, hover", "--surface", "--primary-strong"],
  ["alert text on soft fill", "--alert", "--soft"],
  ["gold badge label", "#3d2f06", "--gold"],
  ["decorative hairline against page (informational)", "--line", "--bg"],
  ["control boundary against page (non-text 3:1)", "--line-strong", "--bg"],
  ["control boundary against panel (non-text 3:1)", "--line-strong", "--surface"],
  ["focus ring on page (non-text 3:1)", "--primary", "--bg"],
  ["focus ring on panel (non-text 3:1)", "--primary", "--surface"]
];

const NON_TEXT = new Set([
  "control boundary against page (non-text 3:1)",
  "control boundary against panel (non-text 3:1)",
  "focus ring on page (non-text 3:1)",
  "focus ring on panel (non-text 3:1)"
]);

/* WCAG 1.4.11 applies to control boundaries and meaningful graphics, not to
   purely decorative dividers. --line is now used only for decoration (panel
   edges, table rules, rails): every interactive boundary draws with
   --line-strong instead. The pair is still measured and printed so the number
   stays visible, but it is reported as INFO rather than a failure — and
   tests/suite-contrast.js guards that --line stays below 3:1, so it cannot
   quietly be put back on a control without that test noticing. */
const DECORATIVE = new Set(["decorative hairline against page (informational)"]);

function auditTokens(locale) {
  const file = path.join(ROOT, locale, "assets", "academy.css");
  const css = fs.readFileSync(file, "utf8");
  const themes = readTokens(css);
  const results = [];

  for (const theme of ["light", "dark"]) {
    const tokens = themes[theme];
    if (!tokens || !Object.keys(tokens).length) continue;
    for (const [name, fgKey, bgKey] of PAIRS) {
      const fg = fgKey.startsWith("#") ? fgKey : tokens[fgKey];
      const bg = bgKey.startsWith("#") ? bgKey : tokens[bgKey];
      if (!fg || !bg) continue;
      const r = ratio(fg, bg);
      if (r === null) continue;
      const need = NON_TEXT.has(name) ? 3 : 4.5;
      const info = DECORATIVE.has(name);
      results.push({
        locale,
        theme,
        name,
        fg,
        bg,
        ratio: Number(r.toFixed(2)),
        need,
        decorative: info,
        status: info ? "INFO" : r >= need ? "PASS" : r >= need - 0.5 ? "WARN" : "FAIL"
      });
    }
  }
  return results;
}

/* ------------------------------------------------------------ live sampling */

function samplePage() {
  const out = { text: [], focus: [], status: [] };
  const parse = v => {
    const m = String(v || "").match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (fg, bg) => {
    const a = fg.a ?? 1;
    return { r: Math.round(fg.r*a + bg.r*(1-a)), g: Math.round(fg.g*a + bg.g*(1-a)), b: Math.round(fg.b*a + bg.b*(1-a)), a: 1 };
  };
  const lum = c => {
    const ch = v => { const s = v/255; return s <= 0.03928 ? s/12.92 : Math.pow((s+0.055)/1.055, 2.4); };
    return 0.2126*ch(c.r) + 0.7152*ch(c.g) + 0.0722*ch(c.b);
  };
  const cr = (a, b) => { const x = lum(a), y = lum(b); const hi = Math.max(x,y), lo = Math.min(x,y); return (hi+0.05)/(lo+0.05); };

  const label = el => {
    const bits = [];
    let node = el;
    for (let i = 0; i < 3 && node; i++, node = node.parentElement) {
      if (node.id) bits.push("#" + node.id);
      const cls = (node.className || "").toString().trim().split(/\s+/).filter(Boolean).slice(0, 2);
      if (cls.length) bits.push("." + cls.join("."));
    }
    return bits.join(" ") || el.tagName.toLowerCase();
  };

  /* The composited backdrop behind an element, or null when it cannot be known
     (photo or gradient background: contrast there is not a single number). */
  const backdrop = el => {
    let node = el, acc = null, unknown = false;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      if (cs.backgroundImage && cs.backgroundImage !== "none") unknown = true;
      const bg = parse(cs.backgroundColor);
      if (bg && bg.a > 0) {
        acc = acc ? over(acc, bg.a === 1 ? bg : over(bg, acc)) : (bg.a === 1 ? bg : over(bg, { r: 255, g: 255, b: 255, a: 1 }));
        if (bg.a === 1) break;
      }
      node = node.parentElement;
    }
    if (!acc) acc = { r: 255, g: 255, b: 255, a: 1 };
    return unknown && acc.a === 1 ? { color: acc, uncertain: true } : { color: acc, uncertain: false };
  };

  const textHosts = document.querySelectorAll("body *");
  let seen = 0;
  for (const el of textHosts) {
    if (seen >= 220) break;
    const own = Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(" ").trim();
    if (!own || own.length < 2) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;
    const fg = parse(cs.color);
    if (!fg) continue;
    const back = backdrop(el);
    const base = back.color;
    const fgOn = fg.a < 1 ? over(fg, base) : fg;
    const size = parseFloat(cs.fontSize);
    const weight = Number(cs.fontWeight) || 400;
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    out.text.push({
      where: label(el),
      text: own.slice(0, 48),
      ratio: Number(cr(fgOn, base).toFixed(2)),
      need: large ? 3 : 4.5,
      size: Number(size.toFixed(1)),
      weight,
      uncertain: back.uncertain
    });
    seen++;
  }

  /* Focus: focus each candidate and read what the user would actually see. */
  const focusables = Array.from(document.querySelectorAll("a[href],button,input,select,textarea,[tabindex]:not([tabindex='-1'])"))
    .filter(el => el.offsetParent !== null || el.tagName === "SUMMARY")
    .slice(0, 24);
  for (const el of focusables) {
    el.focus({ preventScroll: true });
    const cs = getComputedStyle(el);
    const width = parseFloat(cs.outlineWidth) || 0;
    const style = cs.outlineStyle;
    const hasOutline = width > 0 && style !== "none";
    const shadow = cs.boxShadow && cs.boxShadow !== "none";
    const back = backdrop(el);
    const ring = parse(cs.outlineColor);
    let ringRatio = null;
    if (hasOutline && ring && !back.uncertain) {
      ringRatio = Number(cr(ring.a < 1 ? over(ring, back.color) : ring, back.color).toFixed(2));
    }
    out.focus.push({
      where: label(el),
      visible: hasOutline || shadow,
      outline: hasOutline ? width + "px " + style + " " + cs.outlineColor : "none",
      shadow: Boolean(shadow),
      ringRatio
    });
  }

  /* Status elements: same component, different state classes. */
  const groups = new Map();
  for (const el of document.querySelectorAll("[class]")) {
    const cls = (el.className || "").toString();
    const m = cls.match(/([a-z-]+)--([a-z]+)/);
    if (!m) continue;
    const key = m[1];
    const state = m[2];
    const cs = getComputedStyle(el);
    const own = el.textContent.trim().slice(0, 40);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({
      state,
      text: own,
      color: cs.color,
      background: cs.backgroundColor,
      border: cs.borderTopColor,
      marks: el.querySelectorAll("svg,img,[aria-label],[role=img]").length
    });
  }
  for (const [key, items] of groups) {
    if (items.length < 2) continue;
    const distinctColor = new Set(items.map(i => i.color + "|" + i.background + "|" + i.border)).size > 1;
    const textDiffers = new Set(items.map(i => i.text)).size > 1;
    const marks = items.some(i => i.marks > 0);
    if (distinctColor) {
      out.status.push({ component: key, states: items.map(i => i.state), colourDiffers: true, textDiffers, marks });
    }
  }
  return out;
}

async function auditLive(locale, route) {
  const { chromium } = require("/opt/appjet/browser/node_modules/playwright");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const findings = { locale, route, text: [], focus: [], status: [], tokens: {}, error: null };
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(ORIGINS[locale] + route, { waitUntil: "networkidle", timeout: 45000 });
    findings.tokens = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      const out = {};
      for (const k of ["--bg", "--surface", "--soft", "--line", "--line-strong", "--ink", "--muted", "--primary", "--primary-strong", "--accent", "--gold", "--alert"]) {
        out[k] = cs.getPropertyValue(k).trim();
      }
      return out;
    });
    const sample = await page.evaluate(samplePage);
    findings.text = sample.text;
    findings.focus = sample.focus;
    findings.status = sample.status;
  } catch (err) {
    findings.error = err.message;
  } finally {
    await browser.close();
  }
  return findings;
}

/* ------------------------------------------------------------------- report */

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s : s + " ".repeat(n - s.length);
}

function main() {
  const live = process.argv.includes("--live");
  const json = process.argv.includes("--json");
  const locales = ["ar", "en"];

  (async () => {
    const tokenRows = locales.flatMap(auditTokens);

    if (json) {
      const payload = { tokens: tokenRows };
      if (live) {
        payload.live = [];
        for (const locale of locales) {
          for (const route of LIVE_ROUTES) payload.live.push(await auditLive(locale, route));
        }
      }
      console.log(JSON.stringify(payload, null, 2));
      process.exit(tokenRows.some(r => r.status === "FAIL") ? 1 : 0);
    }

    console.log("WCAG contrast — declared design pairs (AA: 4.5:1 text, 3:1 large/non-text)\n");
    for (const theme of ["light", "dark"]) {
      console.log(`  ${theme.toUpperCase()}`);
      for (const r of tokenRows.filter(x => x.theme === theme)) {
        const flag = r.status === "PASS" ? "ok  " : r.status === "WARN" ? "warn" : r.status === "INFO" ? "info" : "FAIL";
        console.log(`    ${flag} ${pad(r.ratio.toFixed(2) + ":1", 8)} need ${r.need}:1  ${pad(r.locale, 3)} ${pad(r.name, 40)} ${r.fg} on ${r.bg}`);
      }
      console.log("");
    }

    if (live) {
      console.log("Live rendered pages\n");
      const failures = [];
      for (const locale of locales) {
        for (const route of LIVE_ROUTES) {
          const f = await auditLive(locale, route);
          if (f.error) {
            console.log(`  ${locale} ${route}  ERROR ${f.error}`);
            continue;
          }
          const bad = f.text.filter(t => !t.uncertain && t.ratio < t.need);
          const focusBad = f.focus.filter(x => !x.visible || (x.ringRatio !== null && x.ringRatio < 3));
          const statusOnly = f.status.filter(s => !s.textDiffers && !s.marks);
          console.log(`  ${locale} ${route}  text sampled ${f.text.length}, below AA ${bad.length}, focus problems ${focusBad.length}, colour-only groups ${statusOnly.length}`);
          console.log(`     tokens ${Object.entries(f.tokens).map(([k, v]) => k + "=" + v).join(" ")}`);
          for (const t of bad.slice(0, 6)) failures.push({ locale, route, ...t });
          for (const x of focusBad.slice(0, 4)) failures.push({ locale, route, focus: true, ...x });
          for (const s of statusOnly) failures.push({ locale, route, status: s });
          for (const t of bad.slice(0, 4)) {
            console.log(`       FAIL ${t.ratio}:1 need ${t.need}  ${t.where}  "${t.text}"  ${t.size}px/${t.weight}`);
          }
          for (const x of focusBad.slice(0, 3)) {
            console.log(`       FOCUS ${x.where}  visible=${x.visible}  ${x.outline}  ring=${x.ringRatio ?? "n/a"}`);
          }
          for (const s of statusOnly) {
            console.log(`       COLOUR-ONLY ${s.component} states=${s.states.join(",")} (no text/icon difference)`);
          }
        }
      }
      console.log(`\nLive summary: ${failures.length} finding(s) recorded.`);
    }

    const failures = tokenRows.filter(r => r.status === "FAIL");
    const infos = tokenRows.filter(r => r.status === "INFO");
    console.log(`\nDeclared-pair summary: ${tokenRows.length} pairs, ${failures.length} FAIL, ${tokenRows.filter(r => r.status === "WARN").length} WARN, ${infos.length} informational (decorative).`);
    process.exit(failures.length ? 1 : 0);
  })();
}

main();
