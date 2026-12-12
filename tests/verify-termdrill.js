#!/usr/bin/env node
/* Regression test for the bilingual term drill (en/assets/termdrill.js).
 *
 * Runs the real module file inside a vm sandbox for both the English and
 * Arabic page language, so it exercises the shipped source rather than a
 * copy of its logic. No DOM is needed: the module only touches `document`
 * and `Academy` at load time.
 *
 * Usage: node tests/verify-termdrill.js
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const EN = path.join(ROOT, "en/assets/termdrill.js");
const AR = path.join(ROOT, "ar/assets/termdrill.js");
const DAY = 86400000;

let passed = 0;
const failures = [];

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("  ok   " + name);
  } catch (error) {
    failures.push(name + ": " + error.message);
    console.log("  FAIL " + name + " — " + error.message);
  }
}

function eq(actual, expected, what) {
  if (actual !== expected) {
    throw new Error((what || "value") + " expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
  }
}

function ok(value, what) {
  if (!value) throw new Error(what || "expected truthy");
}

/* Load the shipped module with a given page language. */
function load(lang, glossary) {
  const source = fs.readFileSync(EN, "utf8");
  const registered = [];
  const sandbox = {
    document: {
      documentElement: { lang },
      getElementById: () => null,
      createElement: () => ({ style: {}, append() {} }),
      head: { append() {} }
    },
    window: { confirm: () => true },
    Academy: {
      content: { glossary: glossary || [] },
      register(definition) { registered.push(definition); }
    }
  };
  sandbox.window.Academy = sandbox.Academy;
  vm.runInNewContext(source, sandbox, { filename: "termdrill.js" });
  return { registered, api: sandbox.Academy.termDrill, sandbox };
}

console.log("term drill regression test\n");

/* ---------------------------------------------------------------- drift guard */
console.log("mirror integrity");
check("en/ and ar/ copies are byte-identical", () => {
  const en = fs.readFileSync(EN);
  const ar = fs.readFileSync(AR);
  eq(Buffer.compare(en, ar), 0, "byte comparison");
});

/* --------------------------------------------------------------- registration */
console.log("\nregistration");
const en = load("en");
check("registers a single module with id termdrill", () => {
  eq(en.registered.length, 1, "registrations");
  eq(en.registered[0].id, "termdrill", "id");
});
check("registers a render function", () => {
  eq(typeof en.registered[0].render, "function", "render");
});
check("English page uses English labels", () => {
  eq(en.registered[0].title, "Term drill", "title");
  ok(/English/.test(en.registered[0].description), "description mentions English");
});
check("Arabic page uses Arabic labels", () => {
  const ar = load("ar");
  eq(ar.registered[0].title, "تدريب المصطلحات", "title");
  ok(/العربية/.test(ar.registered[0].description), "description mentions Arabic");
});

/* ------------------------------------------------------- language pair shape */
console.log("\nlanguage-pair extraction (the two trees store it differently)");
check("reads the en/ shape: {title, en, ar}", () => {
  const pair = en.api.pair({ title: "Engagement Terms", en: "Engagement terms", ar: "شروط الارتباط" });
  eq(pair.ar, "شروط الارتباط", "ar");
  eq(pair.en, "Engagement terms", "en");
});
check("reads the ar/ shape: {title(Arabic), en} with no ar field", () => {
  const pair = en.api.pair({ title: "شروط الارتباط", en: "Engagement terms" });
  eq(pair.ar, "شروط الارتباط", "ar");
  eq(pair.en, "Engagement terms", "en");
});
check("returns empty sides when a language is missing", () => {
  const pair = en.api.pair({ title: "Materiality", en: "Materiality" });
  eq(pair.ar, "", "ar");
});
check("English page and Arabic page agree on the same term", () => {
  const a = load("en").api.pair({ title: "Engagement Terms", en: "Engagement terms", ar: "شروط الارتباط" });
  const b = load("ar").api.pair({ title: "شروط الارتباط", en: "Engagement terms" });
  eq(a.ar, b.ar, "arabic side");
  eq(a.en, b.en, "english side");
});

/* ------------------------------------------------------------------ scheduler */
console.log("\nscheduler");
const T0 = 1700000000000;
check("first 'good' schedules one day out", () => {
  const r = en.api.grade(undefined, "good", T0);
  eq(r.reps, 1, "reps");
  eq(r.interval, 1, "interval");
  eq(r.due, T0 + DAY, "due");
});
check("second 'good' schedules three days out", () => {
  const r = en.api.grade(en.api.grade(undefined, "good", T0), "good", T0);
  eq(r.reps, 2, "reps");
  eq(r.interval, 3, "interval");
});
check("third 'good' multiplies interval by ease", () => {
  let r = en.api.grade(undefined, "good", T0);
  r = en.api.grade(r, "good", T0);
  r = en.api.grade(r, "good", T0);
  eq(r.reps, 3, "reps");
  eq(r.interval, 8, "interval 3*2.5");
});
check("'again' resets the streak and returns the card now", () => {
  let r = en.api.grade(undefined, "good", T0);
  r = en.api.grade(r, "good", T0);
  const lapsed = en.api.grade(r, "again", T0);
  eq(lapsed.reps, 0, "reps");
  eq(lapsed.interval, 0, "interval");
  eq(lapsed.due, T0, "due now");
  eq(lapsed.lapses, 1, "lapses");
});
check("'hard' never schedules below one day", () => {
  const r = en.api.grade(undefined, "hard", T0);
  eq(r.interval, 1, "interval");
  eq(r.due, T0 + DAY, "due");
});
check("ease never falls below the 1.3 floor", () => {
  let r = {};
  for (let i = 0; i < 40; i += 1) r = en.api.grade(r, "again", T0);
  eq(r.ease, 1.3, "ease floor");
});
check("interval is capped so a corrupt record cannot overflow", () => {
  const r = en.api.grade({ ease: 3, interval: 999999, due: 0, reps: 50, lapses: 0 }, "good", T0);
  ok(r.interval <= 36500, "interval stays bounded, got " + r.interval);
});

/* --------------------------------------------------------------- queue order */
console.log("\nqueue order");
const terms = [
  { id: "a", ar: "أ", en: "A" },
  { id: "b", ar: "ب", en: "B" },
  { id: "c", ar: "ت", en: "C" }
];
check("serves the most overdue review first", () => {
  const state = {
    a: { ease: 2.5, interval: 1, due: T0 - 1000, reps: 1, lapses: 0 },
    b: { ease: 2.5, interval: 1, due: T0 - 9000, reps: 1, lapses: 0 }
  };
  eq(en.api.pick(terms, state, T0).id, "b", "picked");
});
check("reviews outrank unseen terms", () => {
  const state = { c: { ease: 2.5, interval: 1, due: T0 - 1, reps: 1, lapses: 0 } };
  eq(en.api.pick(terms, state, T0).id, "c", "picked");
});
check("falls back to unseen terms in glossary order", () => {
  eq(en.api.pick(terms, {}, T0).id, "a", "picked");
});
check("returns null when nothing is due and nothing is new", () => {
  const state = {};
  for (const term of terms) state[term.id] = { ease: 2.5, interval: 5, due: T0 + DAY, reps: 2, lapses: 0 };
  eq(en.api.pick(terms, state, T0), null, "picked");
});

/* ------------------------------------------------------- data hygiene / safety */
console.log("\ndata handling");
check("collect() keeps only terms with both languages", () => {
  const loaded = load("en", [
    { id: "ok1", title: "Materiality", en: "Materiality", ar: "الأهمية النسبية", text: "def", ref: "ISA 320" },
    { id: "onlyEn", title: "Cutoff", en: "Cutoff", ar: "" },
    { id: "same", title: "ISA", en: "ISA", ar: "ISA" },
    null
  ]);
  const list = loaded.api.collect();
  eq(list.length, 1, "drillable terms");
  eq(list[0].id, "ok1", "kept id");
  eq(list[0].ar, "الأهمية النسبية", "arabic kept");
});
check("sanitize() drops unknown ids and clamps out-of-range values", () => {
  const clean = en.api.sanitize({
    a: { ease: 99, interval: -5, due: "nope", reps: 99999, lapses: -3 },
    ghost: { ease: 2.5, interval: 1, due: 1, reps: 1, lapses: 0 }
  }, terms);
  eq(Object.keys(clean).length, 1, "kept only known ids");
  eq(clean.a.ease, 3, "ease clamped");
  eq(clean.a.interval, 0, "interval clamped");
  eq(clean.a.due, 0, "non-numeric due replaced");
  eq(clean.a.lapses, 0, "lapses clamped");
});
check("sanitize() survives junk stored by an older build", () => {
  eq(Object.keys(en.api.sanitize(null, terms)).length, 0, "null");
  eq(Object.keys(en.api.sanitize("garbage", terms)).length, 0, "string");
  eq(Object.keys(en.api.sanitize([1, 2, 3], terms)).length, 0, "array");
});

/* --------------------------------------------------------------------- result */
console.log("");
if (failures.length) {
  console.log(failures.length + " check(s) failed, " + passed + " passed");
  for (const failure of failures) console.log("  - " + failure);
  process.exit(1);
}
console.log("all " + passed + " checks passed");
