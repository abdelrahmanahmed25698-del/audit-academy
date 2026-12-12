#!/usr/bin/env node
/* Regression test for the bilingual term drill (en|ar/assets/termdrill.js).
 *
 * The requirement this file defends: the drill must reuse the site's existing
 * spaced-repetition record and stored progress instead of keeping a private
 * schedule, in both languages.
 *
 * So the assertions are about the shared contract, not about internal details:
 *   - a graded term lands in `practice["term:<id>"]` with exactly the keys the
 *     question queue writes, and on exactly the question interval ladder;
 *   - the ladder is read out of the shipped learning.js, so the two files
 *     cannot drift apart silently;
 *   - question records and unrelated keys are never disturbed, by a grade, a
 *     migration or a reset;
 *   - the prototype's old private map is migrated once and then emptied;
 *   - due terms are counted for /progress/ in both trees.
 *
 * The render test drives the real UI code through a small DOM stub: it clicks
 * the real buttons the module emits, so what passes here is real behaviour.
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
const MINUTE = 60000;
const T0 = 1700000000000;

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

function near(actual, expected, tolerance, what) {
  if (typeof actual !== "number" || Math.abs(actual - expected) > tolerance) {
    throw new Error((what || "value") + " expected ~" + expected + " (±" + tolerance + "), got " + actual);
  }
}

/* ------------------------------------------------------------- DOM stub ---- */

/* Enough of the browser for the module's real render path: element lookup,
   innerHTML assignment, attribute setting and event dispatch. It deliberately
   does not parse HTML — assertions target the stored schedule and the emitted
   markup, both of which the module produces itself. */
function makeDom(lang) {
  const el = extra => Object.assign({
    style: {},
    dataset: {},
    innerHTML: "",
    textContent: "",
    attrs: {},
    setAttribute(name, value) { this.attrs[name] = value; },
    getAttribute(name) { return this.attrs[name]; },
    append() {},
    addEventListener() {},
    focus() {}
  }, extra || {});

  const body = el();
  const stats = el();
  const note = el();
  const dirAr = el({ dataset: { act: "dir-ar" } });
  const dirEn = el({ dataset: { act: "dir-en" } });

  const root = el({
    handlers: {},
    querySelector(selector) {
      if (selector === "#td-body") return body;
      if (selector === "#td-stats") return stats;
      if (selector === "#td-note") return note;
      return null;
    },
    querySelectorAll(selector) {
      return selector === "[data-act^='dir-']" ? [dirAr, dirEn] : [];
    },
    addEventListener(type, fn) {
      (this.handlers[type] = this.handlers[type] || []).push(fn);
    },
    click(act) {
      const event = { target: { closest: sel => (sel === "[data-act]" ? { dataset: { act } } : null) } };
      for (const fn of this.handlers.click || []) fn(event);
    },
    press(key) {
      const event = { key, preventDefault() {}, target: { closest: () => null } };
      for (const fn of this.handlers.keydown || []) fn(event);
    }
  });

  return { root, body, stats, note, dirAr, dirEn, lang };
}

/* ------------------------------------------------------------- api stub ---- */

/* Mirrors the site's api.get/api.set: values round-trip through JSON, so a
   module that mutates a returned object without saving is not accidentally
   persisted here either. */
function makeApi(seed) {
  const store = new Map();
  for (const [key, value] of Object.entries(seed || {})) store.set(key, JSON.stringify(value));
  return {
    get(key, fallback) {
      if (!store.has(key)) return fallback;
      return JSON.parse(store.get(key));
    },
    set(key, value) { store.set(key, JSON.stringify(value)); },
    escape(value) {
      return String(value == null ? "" : value)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    },
    href(id) { return "/" + id; },
    dump() {
      const out = {};
      for (const [key, value] of store) out[key] = JSON.parse(value);
      return out;
    },
    has(key) { return store.has(key); }
  };
}

function load(lang, options) {
  const opts = options || {};
  const source = fs.readFileSync(opts.file || EN, "utf8");
  const registered = [];
  const dom = makeDom(lang);
  const sandbox = {
    document: {
      documentElement: { lang, dir: lang === "ar" ? "rtl" : "ltr" },
      getElementById: () => null,
      createElement: () => ({ style: {}, id: "", textContent: "", append() {} }),
      head: { append() {} }
    },
    console,
    confirm: () => (opts.confirm === undefined ? true : opts.confirm),
    Academy: {
      content: { glossary: opts.glossary || [] },
      register(definition) { registered.push(definition); }
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(source, sandbox, { filename: path.basename(opts.file || EN) });
  return { registered, api: sandbox.Academy.termDrill, sandbox, dom };
}

const terms = [
  { id: "a", ar: "الأهمية النسبية", en: "Materiality" },
  { id: "b", ar: "شروط الارتباط", en: "Engagement terms" },
  { id: "c", ar: "مسار المراجعة", en: "Audit trail" }
];

const glossary = [
  { id: "a", title: "الأهمية النسبية", en: "Materiality", text: "تعريف", ref: "ISA 320" },
  { id: "b", title: "Engagement Terms", en: "Engagement terms", ar: "شروط الارتباط", text: "Definition", ref: "ISA 210" },
  { id: "c", title: "مسار المراجعة", en: "Audit trail", text: "تعريف", ref: "ISA 230" },
  { id: "noPair", title: "Only English", en: "Only English", text: "no arabic", ref: "" }
];

/* Runs the checks and returns a process exit code; also exported so the
   aggregate runner can execute this file as a suite. */
function main() {
console.log("term drill regression test\n");

/* ---------------------------------------------------------------- drift guard */
console.log("mirror integrity");
check("en/ and ar/ copies are byte-identical", () => {
  eq(Buffer.compare(fs.readFileSync(EN), fs.readFileSync(AR)), 0, "byte comparison");
});

/* --------------------------------------------------------------- registration */
console.log("\nregistration");
const en = load("en");
check("registers a single module with id termdrill", () => {
  eq(en.registered.length, 1, "registrations");
  eq(en.registered[0].id, "termdrill", "id");
  eq(typeof en.registered[0].render, "function", "render");
});
check("English page uses English labels", () => {
  eq(en.registered[0].title, "Term drill", "title");
  ok(/Arabic/.test(en.registered[0].description), "description names the language pair");
});
check("Arabic page uses Arabic labels", () => {
  const ar = load("ar");
  eq(ar.registered[0].title, "تدريب المصطلحات", "title");
  ok(/العربية/.test(ar.registered[0].description), "description is Arabic");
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
check("both page languages resolve the same pair for one term", () => {
  const a = load("en").api.pair({ title: "Engagement Terms", en: "Engagement terms", ar: "شروط الارتباط" });
  const b = load("ar").api.pair({ title: "شروط الارتباط", en: "Engagement terms" });
  eq(a.ar, b.ar, "arabic side");
  eq(a.en, b.en, "english side");
});

/* ------------------------------------------------------ shared record shape */
console.log("\nshared practice record");
check("a graded term uses exactly the question record keys", () => {
  const record = en.api.grade(undefined, "good", T0);
  eq(Object.keys(record).sort().join(","), "correct,due,seen,streak,wrong", "keys");
});
check("the drill's keys are the keys learning.js writes for a question", () => {
  const source = fs.readFileSync(path.join(ROOT, "en/assets/learning.js"), "utf8");
  const statement = source.match(/api\.set\("practice",\{[^\n]*\n?[^\n]*\}\)/);
  ok(statement, "saveAnswer() practice write found in learning.js");
  const written = [...new Set(statement[0].match(/\b(correct|streak|wrong|seen|due)\b/g) || [])].sort();
  eq(written.join(","), "correct,due,seen,streak,wrong", "learning.js keys");
  eq(Object.keys(en.api.grade(undefined, "again", T0)).sort().join(","), written.join(","), "drill keys");
});
check("the drill's ladder is the ladder shipped in learning.js", () => {
  for (const locale of ["ar", "en"]) {
    const source = fs.readFileSync(path.join(ROOT, locale, "assets/learning.js"), "utf8");
    const ladder = source.match(/const schedule = \[([\d,\s]+)\]/);
    ok(ladder, locale + ": schedule literal found");
    const days = ladder[1].split(",").map(part => Number(part.trim())).filter(n => n > 0);
    eq(days.join(","), en.api.schedule.join(","), locale + ": day ladder");
    const wrong = source.match(/:\s*10\s*\*\s*60_000/);
    ok(wrong, locale + ": ten-minute wrong interval found");
    eq(en.api.wrongMs, 10 * MINUTE, locale + ": wrong interval");
  }
});

/* ------------------------------------------------------------------ scheduler */
console.log("\nscheduler (shared ladder)");
check("first 'good' schedules one day out", () => {
  const r = en.api.grade(undefined, "good", T0);
  eq(r.streak, 1, "streak");
  eq(r.correct, true, "correct");
  eq(r.seen, 1, "seen");
  eq(r.due, T0 + DAY, "due");
});
check("'good' walks 1, 3, 7, 14 then 30 days", () => {
  let r;
  const seen = [];
  for (let i = 0; i < 5; i += 1) {
    r = en.api.grade(r, "good", T0);
    seen.push(Math.round((r.due - T0) / DAY));
  }
  eq(seen.join(","), "1,3,7,14,30", "interval ladder");
  eq(r.streak, 5, "streak");
});
check("the ladder stops at 30 days instead of growing unbounded", () => {
  let r;
  for (let i = 0; i < 9; i += 1) r = en.api.grade(r, "good", T0);
  eq(r.streak, 5, "streak capped");
  eq(Math.round((r.due - T0) / DAY), 30, "interval capped");
});
check("'again' is a miss: streak resets, wrong increments, back in ten minutes", () => {
  let r = en.api.grade(en.api.grade(undefined, "good", T0), "good", T0);
  const lapsed = en.api.grade(r, "again", T0);
  eq(lapsed.correct, false, "correct");
  eq(lapsed.streak, 0, "streak");
  eq(lapsed.wrong, 1, "wrong");
  eq(lapsed.seen, 3, "seen");
  eq(lapsed.due, T0 + 10 * MINUTE, "due");
});
check("'hard' counts as correct but never advances past one day", () => {
  let r;
  for (let i = 0; i < 4; i += 1) r = en.api.grade(r, "good", T0);
  const hard = en.api.grade(r, "hard", T0);
  eq(hard.correct, true, "correct");
  eq(hard.streak, 1, "streak reset to the first step");
  eq(hard.due, T0 + DAY, "due");
});
check("an out-of-range stored streak cannot overflow the ladder", () => {
  const r = en.api.grade({ correct: true, streak: 9999, wrong: 0, seen: 5, due: 0 }, "good", T0);
  eq(r.streak, 5, "streak");
  eq(r.due, T0 + 30 * DAY, "due");
});

/* ----------------------------------------------------------------- queue order */
console.log("\nqueue order");
check("serves the most overdue term first", () => {
  const state = {
    "term:a": { correct: true, streak: 1, wrong: 0, seen: 1, due: T0 - 1000 },
    "term:b": { correct: true, streak: 1, wrong: 0, seen: 1, due: T0 - 9000 }
  };
  eq(en.api.pick(terms, state, T0).id, "b", "picked");
});
check("due reviews outrank unseen terms", () => {
  const state = { "term:c": { correct: true, streak: 1, wrong: 0, seen: 1, due: T0 - 1 } };
  eq(en.api.pick(terms, state, T0).id, "c", "picked");
});
check("falls back to unseen terms in glossary order", () => {
  eq(en.api.pick(terms, {}, T0).id, "a", "picked");
});
check("question records are not mistaken for a term schedule", () => {
  const state = { a: { correct: true, streak: 5, wrong: 0, seen: 5, due: T0 + DAY } };
  eq(en.api.pick(terms, state, T0).id, "a", "unprefixed key ignored, unseen order kept");
});
check("returns null when nothing is due and nothing is new", () => {
  const state = {};
  for (const term of terms) state["term:" + term.id] = { correct: true, streak: 2, wrong: 0, seen: 2, due: T0 + DAY };
  eq(en.api.pick(terms, state, T0), null, "picked");
});

/* ------------------------------------------------------- migration / hygiene */
console.log("\nlegacy migration and data hygiene");
check("the prototype's private map is migrated into the shared map", () => {
  const legacy = {
    a: { ease: 2.5, interval: 8, due: T0 - 5000, reps: 2, lapses: 1 }
  };
  const { practice, moved } = en.api.migrate({}, legacy, terms);
  eq(moved, 1, "moved");
  eq(practice["term:a"].streak, 2, "streak from reps");
  eq(practice["term:a"].wrong, 1, "wrong from lapses");
  eq(practice["term:a"].seen, 3, "seen from reps+lapses");
  eq(practice["term:a"].due, T0 - 5000, "due preserved so nothing learned is lost");
  eq(practice.a, undefined, "no unprefixed key written");
});
check("an existing shared record always wins over the legacy one", () => {
  const raw = { "term:a": { correct: true, streak: 4, wrong: 0, seen: 4, due: T0 + 14 * DAY } };
  const { practice, moved } = en.api.migrate(raw, { a: { reps: 1, lapses: 0, due: T0 } }, terms);
  eq(moved, 0, "moved");
  eq(practice["term:a"].streak, 4, "kept the shared record");
});
check("migration ignores unknown ids, junk and empty legacy records", () => {
  const legacy = { ghost: { reps: 3, lapses: 0, due: T0 }, a: "garbage", b: { reps: 0, lapses: 0, due: 0 } };
  eq(en.api.migrate({}, legacy, terms).moved, 0, "moved");
  eq(en.api.migrate({}, null, terms).moved, 0, "null legacy");
  eq(en.api.migrate({}, "junk", terms).moved, 0, "string legacy");
});
check("sanitize() drops question records and unknown term ids", () => {
  const clean = en.api.sanitize({
    "term:a": { correct: true, streak: 2, wrong: 0, seen: 2, due: T0 },
    "term:ghost": { correct: true, streak: 1, wrong: 0, seen: 1, due: T0 },
    question: { correct: true, streak: 1, wrong: 0, seen: 1, due: T0 }
  }, terms);
  eq(Object.keys(clean).join(","), "term:a", "kept only known term records");
});
check("sanitize() clamps out-of-range values from an older build", () => {
  const clean = en.api.sanitize({
    "term:a": { correct: "yes", streak: 99, wrong: -4, seen: 1e9, due: "nope" }
  }, terms);
  eq(clean["term:a"].correct, true, "correct coerced");
  eq(clean["term:a"].streak, 5, "streak clamped");
  eq(clean["term:a"].wrong, 0, "wrong clamped");
  eq(clean["term:a"].seen, 10000, "seen clamped");
  eq(clean["term:a"].due, 0, "non-numeric due replaced");
});
check("sanitize() survives junk instead of throwing", () => {
  eq(Object.keys(en.api.sanitize(null, terms)).length, 0, "null");
  eq(Object.keys(en.api.sanitize("garbage", terms)).length, 0, "string");
  eq(Object.keys(en.api.sanitize([1, 2, 3], terms)).length, 0, "array");
});

/* -------------------------------------------------------------------- summary */
console.log("\nsummary (what /progress/ reads)");
check("counts due, new, scheduled and learned terms", () => {
  const state = {
    "term:a": { correct: true, streak: 4, wrong: 0, seen: 4, due: T0 - 1 },
    "term:b": { correct: true, streak: 1, wrong: 0, seen: 1, due: T0 + DAY }
  };
  const s = en.api.summary(state, terms, T0);
  eq(s.due, 1, "due");
  eq(s.fresh, 1, "fresh");
  eq(s.later, 1, "later");
  eq(s.learned, 1, "learned");
  eq(s.total, 3, "total");
});
check("reports how many glossary terms cannot be drilled", () => {
  const loaded = load("en", { glossary });
  const list = loaded.api.collect();
  eq(list.length, 3, "drillable terms");
  eq(loaded.api.summary({}, list, T0).excluded, 1, "excluded");
});

/* ------------------------------------------------------- end-to-end UI drive */
console.log("\nend-to-end (real render, both locales)");
for (const locale of ["en", "ar"]) {
  const label = locale === "en" ? "English" : "Arabic";
  const seeded = {
    practice: {
      "q-1": { correct: true, streak: 2, wrong: 0, seen: 2, due: T0 + DAY }
    },
    termDrill: {
      a: { ease: 2.5, interval: 8, due: T0 - 5000, reps: 2, lapses: 1 }
    }
  };

  check(label + ": render migrates the legacy map and empties it", () => {
    const loaded = load(locale, { glossary });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    const dump = api.dump();
    eq(JSON.stringify(dump.termDrill), "{}", "legacy map emptied");
    eq(dump.practice["term:a"].streak, 2, "migrated streak");
    eq(dump.practice["term:a"].wrong, 1, "migrated wrong count");
    ok(Object.keys(dump.practice).includes("q-1"), "question record kept");
    eq(JSON.stringify(dump.practice["q-1"]), JSON.stringify(seeded.practice["q-1"]), "question record untouched");
  });

  check(label + ": the card shows the migrated term and its stats", () => {
    const loaded = load(locale, { glossary });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    // The prompt language defaults to the page language, so an Arabic page asks
    // in Arabic and an English page asks in English.
    const prompt = locale === "ar" ? "الأهمية النسبية" : "Materiality";
    ok(loaded.dom.body.innerHTML.includes(prompt), "prompt rendered in the page language");
    ok(/td-stat/.test(loaded.dom.stats.innerHTML), "stats rendered");
    ok(loaded.dom.root.innerHTML.includes('id="td-note"'), "note element emitted");
    ok(/practice record/.test(loaded.dom.root.innerHTML) === (locale === "en"), "note is localised");
  });

  check(label + ": answering writes the shared record and advances the schedule", () => {
    const loaded = load(locale, { glossary });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    loaded.dom.root.click("reveal");
    loaded.dom.root.click("g-good");
    const record = api.dump().practice["term:a"];
    eq(record.streak, 3, "streak advanced from the migrated 2");
    eq(record.correct, true, "correct");
    eq(record.seen, 4, "seen incremented");
    near(record.due, Date.now() + 7 * DAY, 5000, "seven days out");
    eq(JSON.stringify(api.dump().practice["q-1"]), JSON.stringify(seeded.practice["q-1"]), "question record untouched");
  });

  check(label + ": a miss returns the term in ten minutes", () => {
    const loaded = load(locale, { glossary });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    loaded.dom.root.click("reveal");
    loaded.dom.root.click("g-again");
    const record = api.dump().practice["term:a"];
    eq(record.correct, false, "correct");
    eq(record.streak, 0, "streak");
    eq(record.wrong, 2, "wrong incremented from the migrated 1");
    near(record.due, Date.now() + 10 * MINUTE, 5000, "ten minutes out");
  });

  check(label + ": keyboard grading follows the same path", () => {
    const loaded = load(locale, { glossary });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    loaded.dom.root.press(" ");
    loaded.dom.root.press("3");
    eq(api.dump().practice["term:a"].streak, 3, "streak advanced by keyboard");
  });

  check(label + ": reset clears only this drill's records", () => {
    const loaded = load(locale, { glossary });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    loaded.dom.root.click("reset");
    const dump = api.dump();
    const termKeys = Object.keys(dump.practice).filter(key => key.startsWith("term:"));
    eq(termKeys.length, 0, "term records cleared");
    eq(JSON.stringify(dump.practice["q-1"]), JSON.stringify(seeded.practice["q-1"]), "question progress kept");
  });

  check(label + ": reset asks before clearing", () => {
    const loaded = load(locale, { glossary, confirm: false });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    loaded.dom.root.click("reset");
    ok(Object.keys(api.dump().practice).some(key => key.startsWith("term:")), "schedule kept when declined");
  });

  check(label + ": switching the prompt language does not touch the schedule", () => {
    const loaded = load(locale, { glossary });
    const api = makeApi(seeded);
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    const before = JSON.stringify(api.dump().practice);
    loaded.dom.root.click("dir-ar");
    loaded.dom.root.click("dir-en");
    eq(JSON.stringify(api.dump().practice), before, "practice map unchanged");
    eq(api.dump().termDrillDir, "en", "preference saved");
  });

  check(label + ": an empty glossary degrades to a plain message", () => {
    const loaded = load(locale, { glossary: [] });
    const api = makeApi({});
    api.__lang = locale;
    loaded.registered[0].render(loaded.dom.root, api);
    ok(loaded.dom.root.innerHTML.includes("td-card"), "message card rendered");
    eq(JSON.stringify(api.dump()), "{}", "nothing written");
  });
}

/* ------------------------------------------------- /progress/ integration guard */
console.log("\n/progress/ integration (both trees)");
for (const locale of ["ar", "en"]) {
  check(locale + ": the review panel counts due terms and links to the drill", () => {
    const source = fs.readFileSync(path.join(ROOT, locale, "assets/learning.js"), "utf8");
    ok(/key\.startsWith\("term:"\)/.test(source), "counts term records in the shared map");
    ok(/api\.href\("termdrill"\)/.test(source), "links to the drill");
    ok(/Number\(record\.due\) <= Date\.now\(\)/.test(source), "counts only due terms");
  });
}

/* --------------------------------------------------------------------- result */
  console.log("");
  if (failures.length) {
    console.log(failures.length + " check(s) failed, " + passed + " passed");
    for (const failure of failures) console.log("  - " + failure);
    return 1;
  }
  console.log("all " + passed + " checks passed");
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = async () => {
  if (main() !== 0) throw new Error("term drill checks failed");
};
