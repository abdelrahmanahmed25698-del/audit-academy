const Academy = (() => {
  "use strict";
  const modules = new Map();
  const mounted = new Map();
  const byId = id => document.getElementById(id);
  const storeKey = "audit-accounting-academy-ultimate-v1";
  const legacyData = typeof referenceIndex !== "undefined" && referenceIndex ? referenceIndex : { records: [], quiz: [], synthetic: [] };
  let state = {};
  let durable = true;
  let storageState = "ok"; // ok | corrupt | corrupt-salvaged | full | blocked
  let unreadable = "";
  let current = "";
  let libraryFrame, legacyTarget = "", legacyReady = false;
  let searchRecords, searchTimer;
  const recoveryKey = storeKey + "-unreadable";
  const probeKey = storeKey + "-probe";
  const isQuota = error => !!error && (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED" || error.code === 22 || error.code === 1014);
  /* A half-written payload is far more common than a wholly bad one: interrupted
     writes, a full disk and syncing extensions all leave a truncated prefix.
     Rebuild the longest prefix that parses by closing whatever it left open, so
     a damaged store costs the learner the last write rather than everything. */
  function salvageJson(raw) {
    if (typeof raw !== "string" || !raw.trim()) return null;
    const cuts = [];
    for (let index = raw.length; index > 0 && cuts.length < 240; index -= 1) {
      const character = raw[index - 1];
      if (character === "," || character === "{" || character === "[") cuts.push(index);
    }
    for (const cut of cuts) {
      const head = raw.slice(0, cut).replace(/[\s,:]+$/, "");
      let braces = 0, brackets = 0;
      for (const character of head) {
        if (character === "{") braces += 1;
        else if (character === "}") braces -= 1;
        else if (character === "[") brackets += 1;
        else if (character === "]") brackets -= 1;
      }
      if (braces < 0 || brackets < 0) continue;
      try {
        const value = JSON.parse(head + "]".repeat(brackets) + "}".repeat(braces));
        if (value && typeof value === "object" && !Array.isArray(value)) return value;
      } catch {}
    }
    return null;
  }
  try {
    const raw = localStorage.getItem(storeKey);
    const saved = JSON.parse(raw || "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) state = saved;
  } catch {
    durable = false;
    storageState = "corrupt";
    try {
      const rawBad = localStorage.getItem(storeKey) || "";
      unreadable = rawBad;
      if (rawBad && !localStorage.getItem(recoveryKey)) {
        // One stable copy plus one timestamped copy per episode, never one per load.
        localStorage.setItem(recoveryKey, rawBad);
        localStorage.setItem(storeKey + "-corrupt-" + Date.now(), rawBad);
      }
      const salvaged = salvageJson(rawBad);
      if (salvaged) { state = salvaged; storageState = "corrupt-salvaged"; }
    } catch {}
  }
  { // probe once at load, so a learner hears about it before saving anything
    try {
      localStorage.setItem(probeKey, "1");
      localStorage.removeItem(probeKey);
    } catch (error) {
      if (storageState === "ok") storageState = isQuota(error) ? "full" : "blocked";
      durable = false;
    }
  }
  { // load-time sanitisation: drop corrupt per-key types before any consumer reads them
    const plain = v => v !== null && typeof v === "object" && !Array.isArray(v);
    if (state.theme !== undefined && !["light","dark"].includes(state.theme)) delete state.theme;
    if (state.mode !== undefined && !["quick","deep","practice"].includes(state.mode)) delete state.mode;
    if (state.role !== undefined && !["junior","experienced","senior","assistant","manager","partner"].includes(state.role)) delete state.role;
    if (state.personalNote !== undefined && typeof state.personalNote !== "string") delete state.personalNote;
    if (state.lesson !== undefined && typeof state.lesson !== "string") delete state.lesson;
    if (state.bookmarks !== undefined && !(Array.isArray(state.bookmarks) && state.bookmarks.every(v => typeof v === "string"))) delete state.bookmarks;
    for (const k of ["practice","ea-answers","ea-inputs","ifrs18-lab","studioRoadmap","mockExams"]) if (state[k] !== undefined && !plain(state[k])) delete state[k];
  }

  /* ---- language hand-off -------------------------------------------------
     Arabic and English are separate origins, so each keeps its own
     localStorage and a language switch used to leave the learner's progress
     behind. The switch now carries that progress in the URL fragment (browsers
     never send a fragment to a server), merges it with whatever is already
     stored on the other side, and states plainly what it did. No backend, no
     account, no network request, and nothing already saved is deleted.
  ------------------------------------------------------------------------ */
  const handoffLang = "en";
  const handoffKey = "carry";
  const handoffMax = 60000;
  let handoffNotice = "";
  const handoffCopy = {
    carried: (practice, bookmarks) => `Progress carried over from the Arabic version: ${practice} practice record${practice === 1 ? "" : "s"} and ${bookmarks} bookmark${bookmarks === 1 ? "" : "s"} merged in. Settings already saved on this side were kept.`,
    noteKept: " Your note in this language was kept, so the other language's note was not copied.",
    limits: "This happens only when you use the language switch in this browser. Opening the other site directly does not carry progress.",
    unreadable: "A progress hand-off link was found but could not be read, so nothing was changed.",
    tooLarge: kilobytes => `Your saved progress is too large to carry automatically (${kilobytes} KB). Open the Progress page, use Export, then Import after switching language.`
  };
  function bytesOf(text) {
    const bytes = [];
    for (const character of text) {
      const point = character.codePointAt(0);
      if (point < 0x80) bytes.push(point);
      else if (point < 0x800) bytes.push(0xC0 | point >> 6, 0x80 | point & 63);
      else if (point < 0x10000) bytes.push(0xE0 | point >> 12, 0x80 | point >> 6 & 63, 0x80 | point & 63);
      else bytes.push(0xF0 | point >> 18, 0x80 | point >> 12 & 63, 0x80 | point >> 6 & 63, 0x80 | point & 63);
    }
    return bytes;
  }
  function textOf(bytes) {
    let text = "";
    for (let index = 0; index < bytes.length;) {
      const lead = bytes[index++];
      const point = lead < 0x80 ? lead
        : lead < 0xE0 ? (lead & 31) << 6 | bytes[index++] & 63
        : lead < 0xF0 ? (lead & 15) << 12 | (bytes[index++] & 63) << 6 | bytes[index++] & 63
        : (lead & 7) << 18 | (bytes[index++] & 63) << 12 | (bytes[index++] & 63) << 6 | bytes[index++] & 63;
      text += String.fromCodePoint(point);
    }
    return text;
  }
  function packHandoff(route, progress) {
    let binary = "";
    for (const byte of bytesOf(JSON.stringify({ v: 1, from: handoffLang, route, progress }))) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unpackHandoff(value) {
    let binary = String(value).replace(/-/g, "+").replace(/_/g, "/");
    while (binary.length % 4) binary += "=";
    const payload = JSON.parse(textOf([...atob(binary)].map(character => character.charCodeAt(0))));
    if (!payload || payload.v !== 1 || !payload.progress || typeof payload.progress !== "object") throw new Error("unreadable hand-off");
    return payload;
  }
  // Merge rules: collections are unioned, practice keeps the more advanced
  // record, and anything already saved on this origin wins over a conflicting
  // value arriving from the other one. Nothing is deleted, so an existing
  // learner cannot lose work by switching.
  function mergeProgress(localState, incoming) {
    const merged = Object.assign({}, localState);
    const report = { practice: 0, bookmarks: 0, lessons: 0, exams: 0, noteKept: false };
    const plain = value => value !== null && typeof value === "object" && !Array.isArray(value);
    for (const key of ["bookmarks", "lessonDone"]) {
      const local = Array.isArray(localState[key]) ? localState[key] : [];
      const extra = (Array.isArray(incoming[key]) ? incoming[key] : []).filter(value => typeof value === "string");
      const union = local.concat(extra.filter(value => !local.includes(value)));
      if (union.length) merged[key] = union;
      report[key === "bookmarks" ? "bookmarks" : "lessons"] = union.length - local.length;
    }
    if (plain(incoming.practice)) {
      const practice = Object.assign({}, plain(localState.practice) ? localState.practice : {});
      for (const [id, item] of Object.entries(incoming.practice)) {
        if (!plain(item)) continue;
        const existing = practice[id];
        if (!plain(existing)) { practice[id] = item; report.practice += 1; continue; }
        const seen = Number(item.seen) || 0, localSeen = Number(existing.seen) || 0;
        if (seen > localSeen || (seen === localSeen && (Number(item.streak) || 0) > (Number(existing.streak) || 0))) practice[id] = item;
      }
      merged.practice = practice;
    }
    /* Exam history is a log, so the merge keeps every attempt from both sides
       and only drops duplicates of the same paper. */
    if (plain(incoming.mockExams) && Array.isArray(incoming.mockExams.attempts)) {
      const localAttempts = plain(localState.mockExams) && Array.isArray(localState.mockExams.attempts) ? localState.mockExams.attempts : [];
      const identity = row => [Number(row.at) || 0, row.topic ?? "", Number(row.count) || 0, Number(row.score) || 0, Number(row.minutes) || 0].join("|");
      const known = new Set(localAttempts.map(identity));
      const extra = incoming.mockExams.attempts.filter(row => plain(row) && !known.has(identity(row)));
      if (extra.length) merged.mockExams = { attempts: localAttempts.concat(extra).sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0)).slice(-25) };
      report.exams = extra.length;
    }
    if (plain(incoming["ea-answers"])) {
      const answers = Object.assign({}, plain(localState["ea-answers"]) ? localState["ea-answers"] : {});
      for (const [phase, value] of Object.entries(incoming["ea-answers"])) if (!Object.hasOwn(answers, phase)) answers[phase] = value;
      merged["ea-answers"] = answers;
    }
    for (const key of ["ea-inputs", "ifrs18-lab", "studioRoadmap"]) {
      if (plain(incoming[key])) merged[key] = Object.assign({}, incoming[key], plain(localState[key]) ? localState[key] : {});
    }
    if (typeof incoming.personalNote === "string" && incoming.personalNote.trim()) {
      const localNote = typeof localState.personalNote === "string" ? localState.personalNote.trim() : "";
      if (!localNote) merged.personalNote = incoming.personalNote;
      else if (localNote !== incoming.personalNote.trim()) report.noteKept = true;
    }
    for (const key of ["theme", "mode", "role", "lesson", "lastActivity"]) {
      if (merged[key] === undefined && typeof incoming[key] === "string" && incoming[key].length <= 120) merged[key] = incoming[key];
    }
    return { state: merged, report };
  }
  /* ---- portable restore code --------------------------------------------
     A code carries the same progress fields as the exported file except the
     free-text note: it is private and potentially long, and a code is meant to
     be pasted into a chat or read over a phone. The payload is LZW-compressed
     over UTF-8 bytes and written in Crockford base32 (no I, L, O or U), so a
     code survives being retyped, and a 32-bit checksum is verified before any
     decoding, so a truncated or edited code is rejected without touching the
     saved progress. */
  const codePrefix = "ACA1";
  const codeAlphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const codeMaxLength = 24000;
  function lzwEncode(bytes) {
    const dictionary = new Map();
    const codes = [];
    let next = 256;
    if (!bytes.length) return codes;
    let current = String.fromCharCode(bytes[0]);
    for (let index = 1; index < bytes.length; index++) {
      const character = String.fromCharCode(bytes[index]);
      const candidate = current + character;
      if (dictionary.has(candidate)) { current = candidate; continue; }
      codes.push(current.length === 1 ? current.charCodeAt(0) : dictionary.get(current));
      if (next < 65536) dictionary.set(candidate, next++);
      current = character;
    }
    codes.push(current.length === 1 ? current.charCodeAt(0) : dictionary.get(current));
    return codes;
  }
  function lzwDecode(codes) {
    const dictionary = [];
    const bytes = [];
    let next = 256, previous = null;
    for (const code of codes) {
      if (!Number.isInteger(code) || code < 0 || code > 65535) throw new Error("bad code");
      let entry;
      if (code < 256) entry = String.fromCharCode(code);
      else if (dictionary[code - 256] !== undefined) entry = dictionary[code - 256];
      else if (previous !== null) entry = previous + previous[0];
      else throw new Error("bad code");
      for (let index = 0; index < entry.length; index++) bytes.push(entry.charCodeAt(index));
      if (previous !== null && next < 65536) { dictionary[next - 256] = previous + entry[0]; next++; }
      previous = entry;
    }
    return bytes;
  }
  function base32Encode(bytes) {
    let text = "", buffer = 0, bits = 0;
    for (const byte of bytes) {
      buffer = buffer << 8 | byte;
      bits += 8;
      while (bits >= 5) { text += codeAlphabet[buffer >>> bits - 5 & 31]; bits -= 5; }
      buffer &= (1 << bits) - 1;
    }
    if (bits > 0) text += codeAlphabet[buffer << 5 - bits & 31];
    return text;
  }
  function base32Decode(text) {
    const bytes = [];
    let buffer = 0, bits = 0;
    for (const raw of String(text)) {
      let character = raw.toUpperCase();
      if (character === "I" || character === "L") character = "1";
      else if (character === "O") character = "0";
      const value = codeAlphabet.indexOf(character);
      if (value < 0) throw new Error("bad alphabet");
      buffer = buffer << 5 | value;
      bits += 5;
      if (bits >= 8) { bytes.push(buffer >>> bits - 8 & 255); bits -= 8; buffer &= (1 << bits) - 1; }
    }
    return bytes;
  }
  function codeChecksum(bytes) {
    let hash = 0x811c9dc5;
    for (const byte of bytes) { hash ^= byte; hash = Math.imul(hash, 0x01000193) >>> 0; }
    return hash >>> 0;
  }
  /* Exactly the fields the progress file carries, minus the note. */
  function carriedProgress() {
    const carried = {};
    for (const key of ["bookmarks","lessonDone","practice","ea-answers","ea-inputs","ifrs18-lab","studioRoadmap","theme","mode","role","lesson","lastActivity"])
      if (state[key] !== undefined) carried[key] = state[key];
    if (isObject(state.mockExams) && Array.isArray(state.mockExams.attempts)) carried.mockExams = { attempts: state.mockExams.attempts.slice(-25) };
    return carried;
  }
  function packCode() {
    const text = JSON.stringify({ type:"audit-academy-code", version:1, progress:carriedProgress() });
    const packed = [];
    for (const code of lzwEncode(bytesOf(text))) packed.push(code >> 8, code & 255);
    const sum = codeChecksum(packed);
    const sumText = base32Encode([sum >>> 24 & 255, sum >>> 16 & 255, sum >>> 8 & 255, sum & 255]);
    return codePrefix + "-" + sumText + "-" + base32Encode(packed).replace(/(.{6})(?=.)/g, "$1-");
  }
  function unpackCode(value) {
    const invalid = () => { throw new Error("That restore code is not valid — check that you copied all of it."); };
    /* Crockford-style tolerance before the prefix test: a learner who retypes
       1 as I/L or 0 as O still restores, because those letters never appear in
       the alphabet this code is written in. */
    const raw = String(value ?? "").replace(/[\s\u200e\u200f\u2066-\u2069_-]+/g, "").toUpperCase().replace(/[IL]/g, "1").replace(/O/g, "0");
    if (!raw) throw new Error("Paste a restore code first.");
    if (raw.length > codeMaxLength) throw new Error("This code is longer than any code this Academy issues.");
    if (!raw.startsWith(codePrefix)) invalid();
    const rest = raw.slice(codePrefix.length);
    if (rest.length < 9) invalid();
    let packed = [], sumBytes = [];
    try { sumBytes = base32Decode(rest.slice(0, 7)); packed = base32Decode(rest.slice(7)); } catch { invalid(); }
    if (sumBytes.length !== 4 || packed.length % 2) invalid();
    const sum = (sumBytes[0] << 24 | sumBytes[1] << 16 | sumBytes[2] << 8 | sumBytes[3]) >>> 0;
    if (sum !== codeChecksum(packed)) invalid();
    const codes = [];
    for (let index = 0; index < packed.length; index += 2) codes.push(packed[index] << 8 | packed[index + 1]);
    let payload;
    try { payload = JSON.parse(textOf(lzwDecode(codes))); } catch { invalid(); }
    if (!payload || payload.type !== "audit-academy-code" || payload.version !== 1 || !isObject(payload.progress)) invalid();
    return payload.progress;
  }
  /* Merge, never replace: the code adds what is missing here and keeps what is
     already saved on this device, so restoring cannot overwrite newer work. */
  function applyCode(value) {
    const incoming = sanitizeProgress(unpackCode(value));
    const merged = mergeProgress(state, incoming);
    state = merged.state;
    persist();
    theme(get("theme","light"));
    document.dispatchEvent(new CustomEvent("academy:update", { detail:{ key:"restore-code" } }));
    return merged.report;
  }
  (function receiveHandoff() {
    const hash = location.hash.slice(1);
    if (!hash.startsWith(handoffKey + "=")) return;
    let payload = null;
    try { payload = unpackHandoff(hash.slice(handoffKey.length + 1)); } catch { payload = null; }
    if (payload) {
      const { state: merged, report } = mergeProgress(state, payload.progress);
      state = merged;
      persist();
      handoffNotice = handoffCopy.carried(report.practice, report.bookmarks) + (report.noteKept ? handoffCopy.noteKept : "") + " " + handoffCopy.limits;
    } else {
      handoffNotice = handoffCopy.unreadable;
    }
    // The fragment is a SPA route, so strip the payload before the router runs.
    const clean = payload && typeof payload.route === "string" && payload.route ? "#" + payload.route : "";
    try { history.replaceState(null, "", location.pathname + location.search + clean); } catch { /* history unavailable */ }
  })();
  function showHandoffNotice(message) {
    const host = byId("main");
    if (!host || byId("handoff-notice")) return;
    const banner = document.createElement("p");
    banner.id = "handoff-notice";
    banner.className = "notice";
    banner.setAttribute("role", "status");
    banner.textContent = message;
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = "button";
    dismiss.textContent = "Dismiss";
    dismiss.addEventListener("click", () => banner.remove());
    banner.append(" ", dismiss);
    host.prepend(banner);
  }
  function wireHandoffSwitch() {
    const switcher = byId("lang-switch");
    if (!switcher || switcher.dataset.handoff === "on") return;
    switcher.dataset.handoff = "on";
    switcher.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const base = String(switcher.href || "").split("#")[0];
      if (!base) return;
      let payload;
      try { payload = packHandoff(location.hash.slice(1), state); } catch { return; }
      event.preventDefault();
      if (payload.length > handoffMax) { showHandoffNotice(handoffCopy.tooLarge(Math.round(payload.length / 1024))); return; }
      location.href = base + "#" + handoffKey + "=" + payload;
    });
  }
  const escape = value => String(value ?? "").replace(/[&<>"']/g, character =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  /* One place decides how numbers and dates are rendered for this tree.
     Dates pin the Gregorian calendar explicitly so the English tree can never
     drift to a locale that defaults to another calendar, and numbers declare
     their numbering system rather than inheriting one from the host machine. */
  const L10N = {
    locale: "en-GB",
    number: (value, digits = 2) => Number.isFinite(value)
      ? new Intl.NumberFormat(L10N.locale, { maximumFractionDigits: digits, numberingSystem: "latn" }).format(value)
      : "—",
    date: (value, options) => {
      const date = value instanceof Date ? value : new Date(Number(value) || 0);
      return new Intl.DateTimeFormat(L10N.locale, Object.assign({
        calendar: "gregory", numberingSystem: "latn", year: "numeric", month: "2-digit", day: "2-digit"
      }, options)).format(date);
    }
  };
  const format = (value, digits = 2) => L10N.number(value, digits);
  const get = (key, fallback) => Object.hasOwn(state, key) ? state[key] : fallback;
  const storageMessage = kind => ({
    "corrupt": "Your saved progress in this browser was unreadable, so it could not be loaded. A copy is kept on this device and anything recoverable was restored — export a progress file now to keep a safe copy.",
    "corrupt-salvaged": "Part of your saved progress was unreadable. Everything recoverable has been restored — export a progress file to keep a safe copy.",
    "full": "This browser is out of space for this site, so your last change was not saved. Export your progress file, free some space, then try again.",
    "blocked": "This browser is not letting this site save anything, so progress is lost when the tab closes. Export your progress file from the Progress page."
  })[kind] || "";
  function warnStorage(kind) {
    storageState = kind;
    if (kind === "corrupt" || kind === "full" || kind === "blocked") durable = false;
    const text = storageMessage(kind);
    if (!text) return;
    const existing = document.getElementById("durable-warning");
    if (existing) { existing.textContent = text; return; }
    const banner = document.createElement("p");
    banner.id = "durable-warning";
    banner.className = "notice warning";
    banner.setAttribute("role", "alert");
    banner.textContent = text;
    document.body?.prepend(banner);
  }
  function announceStorage() { if (storageState !== "ok") warnStorage(storageState); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", announceStorage, { once: true });
  else announceStorage();
  function persist() {
    try {
      localStorage.setItem(storeKey, JSON.stringify(state));
      durable = true;
      if (storageState === "full" || storageState === "blocked") storageState = "ok";
      return true;
    } catch (error) {
      durable = false;
      warnStorage(isQuota(error) ? "full" : "blocked");
      return false;
    }
  }
  function set(key, value) {
    state[key] = value;
    persist();
    document.dispatchEvent(new CustomEvent("academy:update", { detail: { key } }));
  }
  const href = (id, anchor = "") => "#" + encodeURIComponent(id) + (anchor ? "/" + encodeURIComponent(anchor) : "");
  const source = (label, url) => '<a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' + escape(label) + '</a>';
  const term = (id, label) => '<button type="button" class="term-link" data-term="' + escape(id) + '">' + escape(label) + '</button>';
  const link = (id, label, anchor) => '<a class="button" href="' + href(id, anchor) + '">' + escape(label) + '</a>';
  const moduleTopics = {
    "ISA 530":"evidence", "IFRS 15":"recognition", "IFRS 16":"recognition",
    "IAS 1 / IFRS 18":"reporting", "IFRS 18":"reporting"
  };
  const caseTopics = { 1:"acceptance", 5:"risk", 8:"accounts", 13:"materiality", 14:"report", 17:"report", 18:"report" };
  const questionBank = () => [
    ...(Academy.content?.questions ?? []),
    ...[...modules.values()].flatMap(item => (item.questions || []).map(question => ({
      ...question,
      topic:moduleTopics[question.topic] || caseTopics[Number(String(question.id ?? "").match(/^ea-quiz-(\d+)$/)?.[1])] || question.topic,
      difficulty:({ 1:"core",2:"applied",3:"advanced","أساسي":"core","متوسط":"applied","متقدم":"advanced",intermediate:"applied",basic:"core",Basic:"core",Medium:"applied",Advanced:"advanced" })[question.difficulty] || question.difficulty
    }))),
    ...legacyData.quiz
  ];
  const api = { format, escape, get, set, source, term, link, href, questionBank, navigate, backup, restore, packCode, unpackCode, applyCode, isDurable: () => durable,
    storage: () => storageState, unreadable: () => unreadable, salvage: salvageJson, recoveryKey };
const activityPages = ["learn","engagement","statements","ifrs18","calculators","practicehub","quality","sampling","reviewroom","revenuedesk"];
  const groups = [
    ["Learn", ["home","catalog","roadmap","videos","learn","progress"]],
    ["Labs & Cases", ["engagement", "statements", "ifrs18", "reportdoc", "calculators", "map"]],
    ["Professional Practice", ["practicehub", "quality", "sampling", "revenuedesk", "reviewroom", "policyregister", "itemexam", "mockexam", "judgement"]],
    ["References", ["documents", "standards", "isa315", "prolibrary", "library", "glossary", "termdrill", "sources"]]
  ];
  const iconPaths = {
    videos:"M4 6h16v12H4z M10 9l5 3-5 3z",
    home:"M3 10 12 3l9 7v10H3z M9 20v-6h6v6", learn:"M4 5h7l1 2 1-2h7v14h-7l-1 2-1-2H4z M12 7v14",
    progress:"M4 20h16 M7 16v-5 M12 16V7 M17 16V4", engagement:"M3 7h7l2 2h9v11H3z M6 13h9 M6 16h6",
    statements:"M5 3h11l3 3v15H5z M8 9h8 M8 13h8 M8 17h5", ifrs18:"M3 5h7v14H3z M14 5h7v14h-7z M5 9h3 M16 9h3 M5 13h3 M16 13h3",
    calculators:"M5 3h14v18H5z M8 6h8v3H8z M8 13h1 M12 13h1 M16 13h1 M8 17h1 M12 17h1 M16 17h1",
    map:"M3 4h6v5H3z M15 15h6v5h-6z M6 9v8h9 M15 4h6v5h-6z M9 6h6",
    library:"M4 4h4v16H4z M10 4h4v16h-4z M16 5l3-1 3 15-3 1z", glossary:"M4 5h16 M4 12h16 M4 19h10", sources:"M10 13l4-4 M8 15l-2 2a3 3 0 0 1-4-4l5-5a3 3 0 0 1 4 0 M16 9l2-2a3 3 0 0 1 4 4l-5 5a3 3 0 0 1-4 0",
    standards:"M6 3h12v18H6z M9 7h6 M9 11h6 M9 15h4", prolibrary:"M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M4 19a2 2 0 0 0 2 2h13"
  };
  Object.assign(iconPaths, {
    catalog:"M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z", roadmap:"M5 19V5 M5 5h11l-2 3 2 3H5 M19 19v-6 M19 13H9",
    documents:"M6 2h9l4 4v16H6z M15 2v4h4 M9 12h6 M9 16h6", practicehub:"M12 3l8 4v5c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7z M9 12l2 2 4-4",
    quality:"M12 21s-7-4.6-9-10a5.2 5.2 0 0 1 9-3.6A5.2 5.2 0 0 1 21 11c-2 5.4-9 10-9 10z M12 3v18",
    sampling:"M4 19V9 M9 19V5 M14 19v-8 M19 19V7 M3 19h18", revenuedesk:"M3 17c3-1 6-4 7-8l4-5 3 3-5 4c-4 1-7 4-8 6z M3 21h18",
    reviewroom:"M4 5h16v11H4z M8 20h8 M12 16v4 M8 9l3 3 5-5", policyregister:"M5 3h14v18l-7-3-7 3z M9 8h6 M9 12h6", itemexam:"M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13 M15.5 15.5 21 21 M7.5 9h6 M7.5 12.5h4", mockexam:"M12 4v2 M9 2h6 M12 21a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M12 10v4l3 2"
  });
  const icon = id => '<svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' + (iconPaths[id] || iconPaths.engagement) + '"/></svg>';
  api.icon = icon;
  api.module = id => modules.get(id);
  api.legacy = legacyData;

  // Route boot only waits for the modules a page can render. Every other module
  // is fetched after the first render and then fills the navigation list and the
  // search index, so the same links and the same search results exist — just not
  // on the critical path. Keys are module ids; values are [file, cache version].
  const manifest = {
    standards:["standards.js","20261202-3"], itemexam:["itemexam.js","20261202-6"], mockexam:["mockexam.js","20261212-2"], oci:["oci.js","20261202-6"],
    prolibrary:["prolibrary.js","20261202-3"], learn:["learning.js","20261213-1"], progress:["learning.js","20261213-1"],
    map:["learning.js","20261213-1"], glossary:["learning.js","20261213-1"], sources:["learning.js","20261213-1"],
    engagement:["engagement.js","20261202-6"], statements:["engagement.js","20261202-6"],
    ifrs18:["reporting.js","20261202-3"], reportdoc:["reporting.js","20261202-3"],
    calculators:["calculators.js","20261202-2"], sampling:["sampling.js","20261202-6"], quality:["quality.js","20261202-6"],
    reviewroom:["review.js","20261201-2"], policyregister:["policies.js","20261130-3"], practicehub:["policies.js","20261130-3"],
    revenuedesk:["revenue.js","20261202-3"], companies:["companies.js","20261202-3"], documents:["file-library.js","20261202-2"],
    estimates:["estimates.js","20261130-3"], assertions:["assertions.js","20261130-1"], isa315:["isa315.js","20261202-2"],
    judgement:["judgement.js","20261202-2"], home:["portal.js","20261202-3"], catalog:["portal.js","20261202-3"],
    roadmap:["portal.js","20261202-3"], videos:["videosgallery.js","20261212-1"]
  };
  const fileLoads = new Map();
  const loadedFiles = new Set();
  let booted = false;
  function loadFile(file, version) {
    if (loadedFiles.has(file)) return Promise.resolve();
    if (fileLoads.has(file)) return fileLoads.get(file);
    const promise = new Promise(resolve => {
      const script = document.createElement("script");
      script.src = "/assets/" + file + "?v=" + version;
      script.async = true;
      script.onload = script.onerror = () => { loadedFiles.add(file); resolve(); };
      document.head.append(script);
    });
    fileLoads.set(file, promise);
    return promise;
  }
  function ensure(id) {
    if (modules.has(id) || !manifest[id]) return Promise.resolve();
    return loadFile(manifest[id][0], manifest[id][1]);
  }
  // Deduplicated by file: several ids share one file and a second evaluation would
  // re-register its modules, so each file is fetched at most once.
  function ensureAll() {
    const files = new Map();
    Object.keys(manifest).forEach(id => { if (!modules.has(id)) files.set(manifest[id][0], manifest[id][1]); });
    return Promise.all([...files].map(([file, version]) => loadFile(file, version)));
  }
  function paintNav() {
    const navigation = byId("navigation");
    if (!navigation) return;
    navigation.innerHTML = groups.map(([heading, ids]) => '<div class="nav-group"><div class="nav-heading">' + escape(heading) + '</div>' +
      ids.filter(id => modules.has(id)).map(id => '<a class="nav-link" data-page="' + id + '" href="' + href(id) + '">' + icon(id) + escape(modules.get(id).label || modules.get(id).title) + '</a>').join("") + "</div>").join("");
  }
  function register(definition) {
    if (modules.has(definition.id)) throw new Error("Duplicate academy module " + definition.id);
    modules.set(definition.id, definition);
    anchorOwnerMap = null;
    // A module that arrives after the first render still has to appear in the
    // navigation and contribute its anchors to the search index.
    if (booted) { searchRecords = null; paintNav(); }
  }

  const backupType = "audit-academy-ultimate";
  function backup() {
    const blob = new Blob([JSON.stringify({ type:backupType, version:1, progress:state },null,2)],{type:"application/json"});
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(blob);
    anchor.href = url;
    anchor.download = "audit-academy-progress.json";
    anchor.style.display = "none";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
  /* Both sanitizeProgress() and mergeProgress() ask "is this a plain object?".
     The helper lives at module scope so neither nested function can lose it —
     a missing `plain` here broke every restore that carried exam history. */
  const plain = isObject;
  /* One schema gate for every way progress arrives — the progress file and the
     restore code — so a code can never carry a field the file import rejects. */
  function sanitizeProgress(progress) {
    const finite = (value,min,max) => Number.isFinite(value) && value>=min && value<=max;
    const allowed = {
      role:["junior","experienced","senior","assistant","manager","partner"], mode:["quick","deep","practice"],
      theme:["light","dark"], lastActivity:activityPages
    };
    const topics = Academy.content?.topics ?? [];
    const next = {};
    for (const [key,choices] of Object.entries(allowed)) {
      if (choices.includes(progress[key])) next[key] = progress[key];
    }
    if (topics.includes(progress.lesson)) next.lesson = progress.lesson;
    if (typeof progress.personalNote === "string") next.personalNote = progress.personalNote.slice(0,12000);
    if (Array.isArray(progress.bookmarks)) next.bookmarks = topics.filter(topic => progress.bookmarks.includes(topic));
    if (Array.isArray(progress.lessonDone)) next.lessonDone = topics.filter(topic => progress.lessonDone.includes(topic));
    /* Exam history travels with an exported progress file; a paper that was in
       progress on another device does not — its deadline is meaningless here. */
    if (plain(progress.mockExams) && Array.isArray(progress.mockExams.attempts)) {
      next.mockExams = { attempts: progress.mockExams.attempts.slice(-25).filter(row => plain(row) && Number.isFinite(Number(row.count)) && Number.isFinite(Number(row.score))).map(row => ({
        at: Number(row.at) || 0,
        topic: typeof row.topic === "string" ? row.topic.slice(0, 60) : null,
        count: Number(row.count),
        score: Number(row.score),
        minutes: Number(row.minutes) || 0,
        byTopic: Array.isArray(row.byTopic) ? row.byTopic.filter(entry => plain(entry)).slice(0, 40).map(entry => ({ topic: String(entry.topic ?? "").slice(0, 60), asked: Number(entry.asked) || 0, correct: Number(entry.correct) || 0 })) : []
      })) };
    }
    if (isObject(progress.practice)) {
      next.practice = {};
      const known = new Set(questionBank().map(item => item.id));
      for (const [id, item] of Object.entries(progress.practice)) {
        /* The term drill keeps its schedule in this same map under a "term:"
           prefix, so those records must survive a restore as well — otherwise
           moving progress silently empties the learner's glossary schedule. */
        if (!known.has(id) && !/^term:[A-Za-z0-9._:-]{1,80}$/.test(id)) continue;
        if (!isObject(item) || typeof item.correct !== "boolean" ||
            ![item.streak,item.wrong,item.seen].every(value => Number.isInteger(value) && finite(value,0,1_000_000)) || !finite(item.due,0,8.64e15)) continue;
        next.practice[id] = {correct:item.correct, streak:item.streak, wrong:item.wrong, seen:item.seen, due:item.due};
      }
    }
    if (isObject(progress["ea-answers"])) {
      next["ea-answers"] = {};
      for (let phase = 1; phase <= 20; phase++) {
        const answer = progress["ea-answers"][phase];
        if (Number.isInteger(answer) && finite(answer,0,2)) next["ea-answers"][phase] = answer;
      }
    }
    const inputs = progress["ea-inputs"];
    if (isObject(inputs) && finite(inputs.eac,25,80) && finite(inputs.gain,-38,30) && finite(inputs.ecl,0,13))
      next["ea-inputs"] = {eac:inputs.eac,gain:inputs.gain,ecl:inputs.ecl};
    const lab = progress["ifrs18-lab"];
    if (isObject(lab)) {
      next["ifrs18-lab"] = {
        scenario:lab.scenario === "main" ? "main" : "incidental",
        rate:finite(lab.rate,0,100) ? lab.rate : 20, nci:finite(lab.nci,0,100) ? lab.nci : 25,
        road:Array.isArray(lab.road) ? lab.road.slice(0,30).map(value => value===true) : [],
        seen:Object.fromEntries(Object.entries(isObject(lab.seen) ? lab.seen : {})
          .filter(([key,value]) => /^(?:main|incidental):[a-zA-Z]+$/.test(key) && typeof value === "boolean"))
      };
    }
    for (const mod of modules.values()) for (const [key, sanitize] of Object.entries(mod.backupState || {})) {
      const value = sanitize(progress[key]); if (value !== undefined) next[key] = value;
    }
    return next;
  }
  async function restore(file) {
    if (!file || file.size > 5_000_000) throw new Error("The progress file size is not valid.");
    const invalid = () => { throw new Error("Choose a JSON progress file saved from this Academy."); };
    let payload;
    try { payload = JSON.parse(await file.text()); } catch { invalid(); }
    if (payload?.type !== backupType || payload.version !== 1 || !isObject(payload.progress)) invalid();
    state = sanitizeProgress(payload.progress);
    persist();
    theme(get("theme","light"));
    for (const id of [...mounted.keys()]) {
      mounted.get(id)?.remove();
      mounted.delete(id);
    }
    libraryFrame = null;
    legacyTarget = "";
    legacyReady = false;
    show(...route());
    document.dispatchEvent(new CustomEvent("academy:update", { detail:{ key:"restore" } }));
  }

  let pendingNotice = "";
  function route() {
    const parts = location.hash.slice(1).split("/");
    const decode = part => { try { return decodeURIComponent(part ?? ""); } catch { return part ?? ""; } };
    const id = decode(parts[0]);
    const anchor = decode(parts.slice(1).join("/"));
    if (!id) return ["home", ""];
    /* A lesson anchor is a lesson of the learn module, not a section of its own. */
    if (id.startsWith("lesson-") && modules.has("learn")) return ["learn", id];
    if (modules.has(id)) return [id, anchor || ""];
    pendingNotice = "The section \"" + id + "\" does not exist — check the link.";
    return [current || "home", ""];
  }
  const moduleForRoute = id => (id && id.startsWith("lesson-") ? "learn" : id);
  function routeId() {
    const raw = location.hash.slice(1).split("/")[0] || "";
    try { return moduleForRoute(decodeURIComponent(raw)); } catch { return moduleForRoute(raw); }
  }
  // A route whose module has not arrived yet is loaded first, then rendered, so
  // a deep link to a deferred section behaves exactly like a direct page load.
  function renderRoute() {
    const id = routeId();
    if (id && !modules.has(id) && manifest[id]) { ensure(id).then(() => show(...route())); return; }
    show(...route());
  }
  function navigate(id, anchor = "") {
    const target = href(id, anchor);
    if (location.hash === target) show(id, anchor);
    else location.hash = target;
  }
  const scrollPositions = {};
  function show(id, anchor) {
    const definition = modules.get(id);
    const firstView = !current;
    const changed = id !== current;
    if (changed && current) scrollPositions[current] = lockedScrollY ?? window.scrollY;
    current = id;
    if (!mounted.has(id)) {
      const view = document.createElement("section");
      view.id = "view-" + id;
      view.className = "view";
      const head = id === "home" ? "" :
        '<header class="view-head"><div><h1 id="title-' + id + '" tabindex="-1">' + escape(definition.title) +
        '</h1><p>' + escape(definition.description) + '</p></div></header>';
      view.innerHTML = head + '<div class="view-body"></div>';
      view.setAttribute("aria-labelledby", "title-" + id);
      byId("main").append(view);
      mounted.set(id, view);
      try {
        definition.render(view.querySelector(".view-body"), api);
      } catch (error) {
        console.error("Module render failed:", id, error);
        view.querySelector(".view-body").innerHTML = '<div class="panel"><h2>This section could not be loaded</h2><p>Something went wrong while preparing the section. Try again; your saved progress is unaffected.</p><button type="button" class="button" data-retry-view>Try again</button></div>';
        view.querySelector("[data-retry-view]").addEventListener("click", () => {
          view.remove();
          mounted.delete(id);
          show(id, anchor);
          if (!anchor) (byId("title-" + id) || byId("main")).focus({ preventScroll: true });
        });
      }
    }
    if (pendingNotice) {
      let notice = byId("route-notice");
      if (!notice) { notice = document.createElement("p"); notice.id = "route-notice"; notice.className = "notice warning"; notice.setAttribute("role", "alert"); byId("main").prepend(notice); }
      notice.textContent = pendingNotice;
      pendingNotice = "";
    }
    else { byId("route-notice")?.remove(); }
    mounted.forEach((view, viewId) => view.hidden = viewId !== id);
    document.querySelectorAll(".nav-link").forEach(item => {
      if (item.dataset.page === id) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    document.body.dataset.page=id;
    const topFor={home:"home",catalog:"catalog",roadmap:"roadmap",documents:"documents",standards:"standards",progress:"progress",sources:"documents"}[id]||null;document.querySelectorAll("[data-top]").forEach(a=>{if(topFor&&a.dataset.top===topFor)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
    const crumb=document.getElementById("page-crumb"); if(crumb){const linkTitle=(definition.links||[]).find(l=>l.anchor===anchor)?.title;crumb.textContent=(definition.label||definition.title)+(anchor&&linkTitle?" — "+linkTitle:"");crumb.setAttribute("aria-current","page");}
    document.title=(id==="home"?"Audit & Accounting Academy · Abdelrahman Ahmed":definition.title+" | Audit Academy");
    closeMenu(!changed && !anchor);
    if (changed || anchor) window.scrollTo({ top: anchor ? 0 : (scrollPositions[id] ?? 0), behavior: "instant" });
    if (!firstView && changed) (byId("title-" + id) || byId("main")).focus({ preventScroll: true });
    if (id === "library") goLegacy(anchor);
    if (anchor && id !== "library") requestAnimationFrame(() => {
      if (current !== id) return;
      definition.onAnchor?.(anchor);
      const element = byId(anchor);
      if (!element || !mounted.get(id).contains(element)) return;
      let details = element.closest("details");
      while (details) {
        details.open = true;
        details = details.parentElement.closest("details");
      }
      element.scrollIntoView({ block:"start" });
      if (!element.matches("a,button,input,summary,select,textarea")) element.tabIndex = -1;
      element.focus({ preventScroll:true });
    });
    if (activityPages.includes(id) && changed)
      set("lastActivity", id);
  }

  let lockedScrollY = null;
  function setDrawerBackgroundInert(inert) {
    for (const area of document.querySelectorAll(".mast, .site-shell, .site-foot, a.skip")) area.inert = inert;
  }
  function unlockScroll() {
    if (lockedScrollY === null) return;
    const y = lockedScrollY; lockedScrollY = null;
    document.body.style.position = ""; document.body.style.top = ""; document.body.style.insetInline = "";
    window.scrollTo({ top: y, behavior: "instant" });
  }
  function closeMenu(restore) {
    if (!byId("rail").classList.contains("open")) return;
    byId("rail").classList.remove("open");
    document.body.classList.remove("drawer-open");
    setDrawerBackgroundInert(false);
    unlockScroll();
    byId("menu").setAttribute("aria-expanded", "false");
    byId("menu").setAttribute("aria-label", "Sections");
    if (restore) {
      const menuButton = byId("menu");
      menuButton.focus({ preventScroll: true });
      // Clearing `inert` on the shell can hand focus back to a node focused before
      // it was set, which is how the drawer used to lose its focus return: Escape
      // closed it and focus landed on a link behind it. Re-assert once settled.
      requestAnimationFrame(() => {
        if (document.activeElement !== menuButton && !byId("rail").classList.contains("open")) menuButton.focus({ preventScroll: true });
      });
    }
  }
  function toggleMenu() {
    if (byId("rail").classList.contains("open")) { closeMenu(true); return; }
    byId("rail").classList.add("open");
    document.body.classList.add("drawer-open");
    lockedScrollY = window.scrollY;
    document.body.style.position = "fixed";
    document.body.style.top = "-" + lockedScrollY + "px";
    document.body.style.insetInline = "0";
    byId("menu").setAttribute("aria-expanded", "true");
    byId("menu").setAttribute("aria-label", "Sections");
    // The current-page link lives in the mast, which is made inert while the drawer is
    // open, so focusing it there dropped focus on the floor. Make the background inert
    // first, then focus a target inside the drawer itself.
    setDrawerBackgroundInert(true);
    (byId("rail").querySelector("[aria-current=page]") || byId("rail").querySelector(".drawer-head button"))?.focus();
  }

  function buildLibrary(root) {
    root.innerHTML = '<div class="panel"><div class="section-head"><div><h2>Lessons & applied cases 2026–2029</h2><p class="muted">Auditing and accounting standards, quality and independence, questions, calculators and the comprehensive case.</p></div>' +
      '<button type="button" class="button no-print" id="legacy-print">Print the reference</button></div>' +
      '<p class="notice warning">Original training material prepared for learning: worked examples, chapter summaries and public references. It does not set policies for any engagement — on live work, follow the standards as adopted and your own firm\'s methodology.</p>' + '<p id="legacy-status" role="status">Loading the reference…</p>' +
      '<p class="print-only">Use "Print the reference" from its full page to print the chapters.</p></div>' +
      '<iframe class="legacy-frame" id="legacy-frame" title="The original Lessons & applied cases 2026–2029"></iframe>';
    const frameElement = byId("legacy-frame");
    libraryFrame = frameElement;
    frameElement.classList.add("frame-loading");
    byId("legacy-print").disabled = true;
    frameElement.setAttribute("aria-busy", "true");
    frameElement.addEventListener("error", () => {
      if (libraryFrame !== frameElement) return;
      frameElement.classList.remove("frame-loading");
      frameElement.removeAttribute("aria-busy");
      const status = byId("legacy-status");
      if (status) status.innerHTML = 'The reference could not be loaded. <a href="/reference" target="_blank" rel="noopener">Open the reference directly</a> or reload the page.';
    });
    frameElement.addEventListener("load", () => {
      if (libraryFrame !== frameElement) return;
      frameElement.classList.remove("frame-loading");
      frameElement.removeAttribute("aria-busy");
      const frame = frameElement.contentDocument;
      if (frame) frame.documentElement.dataset.theme = document.documentElement.dataset.theme;
      if (!frame?.querySelector("#intro")) {
        const status = byId("legacy-status");
        if (status) status.innerHTML = 'The reference could not be loaded in full. <a href="/reference" target="_blank" rel="noopener">Open the reference directly</a> or reload the page.';
        return;
      }
      byId("legacy-status")?.remove();
      byId("legacy-print").disabled = false;
      for (const [anchor, top, index, selector = "details"] of legacyData.synthetic) {
        const element = frame.getElementById(top)?.querySelectorAll(selector)[index];
        if (element && !element.id) element.id = anchor;
      }
      for (const external of frame.querySelectorAll('a[href^="https://"],a[href^="http://"]')) {
        external.target = "_blank";
        external.rel = "noopener noreferrer";
      }
      frame.addEventListener("keydown", event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          openSearch();
        }
      });
      legacyReady = true;
      if (current === "library") goLegacy(legacyTarget);
    });
    byId("legacy-print").addEventListener("click", print);
    frameElement.loading = "lazy";
    frameElement.src = "/reference";
  }
  function goLegacy(anchor) {
    legacyTarget = anchor;
    if (!legacyReady || !anchor) return;
    const el = libraryFrame.contentDocument.getElementById(anchor);
    if (!el) return;
    const doc = libraryFrame.contentDocument;
    const search = doc.getElementById("search");
    if (search && el.closest(".lesson.hidden")) {
      search.value = "";
      search.dispatchEvent(new libraryFrame.contentWindow.Event("input"));
    }
    let details = el.closest("details");
    while (details) {
      details.open = true;
      details = details.parentElement.closest("details");
    }
    libraryFrame.scrollIntoView({ block: "start" });
    el.scrollIntoView({ block: "start" });
    (el.matches("details") ? el.firstElementChild : el).setAttribute("tabindex", "-1");
    (el.matches("details") ? el.firstElementChild : el).focus({ preventScroll: true });
  }
  function print() {
    if (current === "library") {
      if (!legacyReady) { byId("legacy-status")?.scrollIntoView({ block: "center" }); return; }
      const frameWindow = libraryFrame.contentWindow;
      const frame = libraryFrame.contentDocument;
      const target = legacyTarget ? frame.getElementById(legacyTarget) : null;
      const lesson = target?.closest(".lesson") || target;
      let style = null;
      if (lesson) {
        lesson.classList.add("print-target");
        style = frame.createElement("style");
        style.textContent = "@media print{.lesson{display:none!important}.lesson.print-target{display:block!important}}";
        frame.head.append(style);
      }
      const cleanup = () => { style?.remove(); lesson?.classList.remove("print-target"); };
      frameWindow.addEventListener("afterprint", cleanup, { once: true });
      setTimeout(cleanup, 60000);
      frameWindow.print();
      return;
    }
    const view = mounted.get(current);
    const details = view ? [...view.querySelectorAll("details")] : [];
    const wasOpen = details.map(d => d.open);
    details.forEach(d => { d.open = true; });
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      details.forEach((d, i) => { d.open = wasOpen[i]; });
    };
    window.addEventListener("afterprint", restore, { once: true });
    setTimeout(restore, 60000);
    window.print();
  }

  const normalize = value => String(value ?? "").toLowerCase().normalize("NFKC")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي")
    .replace(/ة/g, "ه").replace(/[٠-٩۰-۹]/g, digit => String("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹".indexOf(digit) % 10))
    .replace(/\b(ifrs|ias|isa|isqm|isre)\s*[-–]?\s*(?=\d)/g, "$1 ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const categories = {
    all:"All", standard:"Standards", account:"Accounts", risk:"Risks & Assertions",
    procedure:"Procedures & Evidence", policy:"Quality & Independence", entry:"Entries & Treatments",
    scenario:"Cases & Labs", term:"Terms", question:"Questions", reference:"Reference"
  };
  /* One bilingual concept table drives both mirrors.

     A concept is one row of surface forms, English and Arabic together. Same-
     language synonym expansion and the cross-language bridge are both read from
     this single table, so the two mirrors cannot drift apart: a term added for
     English is a term added for Arabic, and an Arabic query expands to the
     English forms of the same concept (and the reverse).

     The previous build had 45 English-only groups in the English mirror and 23
     Arabic-only groups in the Arabic mirror, plus 24 pairs shared by both. That
     asymmetry is why "goodwill" found nothing on the Arabic site while
     "impairment" found two rows (it appears in Latin script in Arabic content),
     and why every Arabic concept returned nothing on the English site. */
  const concepts = [
    ["ecl", "expected credit losses", "credit losses", "loss allowance", "الخسائر الائتمانية المتوقعة", "خسائر الائتمان", "مخصص الائتمان"],
    ["mpm", "mpms", "management defined performance measures", "management performance measures", "مقاييس الأداء المحددة من الإدارة", "مقياس أداء الإدارة"],
    ["nrv", "net realisable value", "net realizable value", "صافي القيمة القابلة للتحقق"],
    ["ipe", "information produced by the entity", "management reports", "entity reports", "معلومات تنتجها المنشأة", "تقارير الإدارة"],
    ["tod", "tests of details", "test of details", "substantive tests of details", "اختبارات التفاصيل", "اختبار التفاصيل"],
    ["toc", "tests of controls", "test of controls", "control testing", "اختبارات الرقابة", "اختبار الرقابة"],
    ["sampling", "mus", "monetary unit sampling", "audit sampling", "sample", "المعاينة", "العينات", "عينة"],
    ["revenue", "sales", "income from contracts", "revenue recognition", "الإيراد", "الإيرادات", "المبيعات", "الاعتراف بالإيراد"],
    ["inventory", "stock", "inventories", "units under development", "المخزون", "البضاعة", "وحدات تحت التطوير"],
    ["cutoff", "cut off", "cut-off", "period end", "الفصل الزمني", "القطع", "الاستحقاق الزمني", "إقفال الفترة"],
    ["going concern", "gc", "continuity", "الاستمرارية", "استمرارية المنشأة", "فرض الاستمرارية"],
    ["impairment", "write down", "write-down", "recoverable amount", "الهبوط", "انخفاض القيمة", "الانخفاض في القيمة", "خفض القيمة"],
    ["assertions", "management assertions", "financial statement assertions", "تأكيدات", "إقرارات الإدارة", "الإقرارات"],
    ["materiality", "pm", "performance materiality", "الأهمية النسبية", "الأهمية للتنفيذ", "الأهمية النسبية للأداء"],
    ["investment property", "العقار الاستثماري", "العقارات الاستثمارية"],
    ["contract asset", "contract liability", "contract assets", "contract liabilities", "أصل عقد", "أصول العقود", "التزام عقد", "التزامات العقود"],
    ["audit opinion", "opinion", "auditor's report", "auditors report", "الرأي", "تقرير المراجع", "رأي المراجع"],
    ["kam", "key audit matters", "أمور المراجعة الرئيسية", "الأمور الرئيسية للمراجعة"],
    ["fair value", "fair value measurement", "القيمة العادلة", "قياس القيمة العادلة"],
    ["cash flow", "cash flows", "cashflow", "التدفقات النقدية", "التدفق النقدي"],
    ["leases", "lease", "right of use", "right-of-use asset", "الإيجار", "الإيجارات", "عقود الإيجار", "حق الاستخدام"],
    ["journal", "debit", "credit", "journal entry", "double entry", "قيد", "مدين", "دائن", "القيد المزدوج"],
    ["fraud", "fraud risk", "misappropriation", "الغش", "الاحتيال", "الاختلاس"],
    ["estimates", "accounting estimates", "estimation uncertainty", "التقديرات", "التقديرات المحاسبية", "عدم التأكد في التقديرات"],
    ["provisions", "provision", "contingent liabilities", "contingent assets", "المخصصات", "مخصص", "الالتزامات المحتملة", "الأصول المحتملة"],
    ["related parties", "related party", "الأطراف ذات العلاقة", "الأطراف المرتبطة", "المعاملات مع الأطراف ذات العلاقة"],
    ["subsequent events", "events after the reporting period", "الأحداث اللاحقة", "أحداث بعد فترة التقرير"],
    ["confirmations", "external confirmations", "confirmation", "المصادقة", "المصادقات الخارجية", "التأكيدات الخارجية"],
    ["analytical procedures", "analytics", "الإجراءات التحليلية", "التحليلات"],
    ["internal control", "controls", "control environment", "الرقابة الداخلية", "الضوابط", "بيئة الرقابة"],
    ["group audit", "component auditor", "components", "مراجعة المجموعة", "مراجع المكونات", "المكونات"],
    ["ppe", "property plant and equipment", "fixed assets", "الممتلكات والآلات والمعدات", "الأصول الثابتة"],
    ["intangibles", "intangible assets", "الأصول غير الملموسة"],
    ["borrowing costs", "capitalised interest", "capitalized interest", "تكاليف الاقتراض", "الفوائد المرسملة"],
    ["deferred tax", "income taxes", "current tax", "الضريبة المؤجلة", "ضريبة الدخل", "الضريبة الجارية"],
    ["eps", "earnings per share", "ربحية السهم"],
    ["segments", "operating segments", "segment reporting", "القطاعات", "القطاعات التشغيلية", "التقارير القطاعية"],
    ["hedge accounting", "hedging", "derivatives", "financial instruments", "المحاسبة عن التحوط", "التحوط", "المشتقات", "الأدوات المالية"],
    ["business combinations", "goodwill", "acquisitions", "اندماج الأعمال", "الشهرة", "الاستحواذات"],
    ["share based payment", "share-based payment", "stock compensation", "المدفوعات على أساس الأسهم", "تعويضات الأسهم"],
    ["employee benefits", "defined benefit", "pension", "منافع الموظفين", "مكافأة نهاية الخدمة", "المعاشات"],
    ["hyperinflation", "hyperinflationary", "التضخم المفرط", "الاقتصاد شديد التضخم"],
    ["foreign currency", "exchange rates", "translation differences", "العملات الأجنبية", "فروق العملة", "أسعار الصرف"],
    ["sustainability", "climate", "esg", "الاستدامة", "المناخ", "المعايير الدولية للاستدامة"],
    ["trial balance", "ميزان المراجعة"],
    ["bad debts", "bad debt", "doubtful debts", "allowance for receivables", "write off", "debts written off", "ديون معدومة", "ديون مشكوك في تحصيلها", "مخصص الديون", "شطب"],
    ["small entity", "small entities", "sme", "smes", "منشأة صغيرة", "منشآت صغيرة", "الشركات الصغيرة", "المنشآت الصغيرة"],
    ["audit evidence", "evidence", "أدلة التدقيق", "قرائن التدقيق", "الأدلة"],
    ["professional scepticism", "professional skepticism", "scepticism", "skepticism", "الشك المهني", "التشكك المهني"],
    ["audit risk", "risk model", "audit risk model", "inherent risk", "detection risk", "مخاطر التدقيق", "نموذج مخاطر التدقيق", "المخاطر الكامنة", "مخاطر الاكتشاف"],
    ["zakat", "زكاة"],
    ["vat", "ضريبة القيمة المضافة"],
    ["receivables", "accounts receivable", "debtors", "الذمم المدينة", "المدينون", "حسابات القبض"],
    ["payables", "accounts payable", "creditors", "الذمم الدائنة", "الدائنون", "حسابات الدفع"],
    ["cash", "cash equivalents", "النقد", "النقدية", "النقد وما في حكمه"]
  ].map(group => group.map(normalize));
  /* Arabic learners name standards with words rather than codes: "معيار التدقيق
     540", "اي اس ايه 540", "معيار المحاسبة الدولية 2". Map those words onto the
     code the records actually carry, then drop a bare "معيار" that only repeats
     what the number already says. Lookbehind rather than \b because \b is
     ASCII-only and never fires next to an Arabic letter. */
  const codeWords = [
    [/(?<=^| )((?:معايير|معيار) التدقيق|اي اس ايه|ايسا)/g, "isa"],
    [/(?<=^| )((?:معايير|معيار) المحاسبه الدوليه|اي اس)/g, "ias"],
    [/(?<=^| )((?:المعيار|معيار) الدولي للتقرير المالي|اي اف ار اس|ايفرس)/g, "ifrs"],
    [/(?<=^| )ايزوم/g, "isqm"],
    [/(?<=^| )ايزر/g, "isre"]
  ];
  const normalizeQuery = value => {
    let text = normalize(value);
    for (const [pattern, replacement] of codeWords) text = text.replace(pattern, replacement);
    return text.replace(/(?<=^| )(?:معيار|معايير) (?=\d)/g, "").replace(/\s+/g, " ").trim();
  };
  /* Words that carry no signal. Stripped only from the tokens used for matching,
     never from the query itself, so "how to test inventory" still looks for the
     phrase before falling back to its meaningful words. */
  const STOP = new Set(("a an the of for in on at to is are was were be been being do does did how what why when which who whom whose i my me we our you your it its this that these those and or but with without from by as can could should would may might must if then than about into over under between explain difference tell show give find").split(" ")
    .concat("كيف كيفيه ما ماذا هل في من على عن الى لماذا متى اشرح شرح الفرق بين و او مع هذا هذه ذلك التي الذي يجب ان لا ايه ازاي".split(" ")));
  const phrase = (haystack, needle) => (" " + haystack + " ").includes(" " + needle + " ");
  /* Every internal link is a hash route: #route/anchor. The destination used to
     be inferred from whichever module happened to register the record, so an
     anchor could be published under a route that never renders it — a standard's
     std-row-* anchor shipped under "library", which only embeds the reference
     document in an iframe, so the fragment resolved to nothing. The anchor's real
     owner now decides the route. A link is never emitted for a route that does
     not exist, and an anchor no route owns is dropped rather than shipping a
     dead fragment. */
  let anchorOwnerMap = null;
  function anchorOwners() {
    if (anchorOwnerMap) return anchorOwnerMap;
    const owners = new Map();
    for (const [id, module] of modules) {
      const declared = typeof module.anchors === "function" ? module.anchors() : (module.anchors || []);
      for (const anchor of declared) if (anchor && !owners.has(anchor)) owners.set(anchor, id);
      for (const item of module.links || []) if (item && item.anchor && !owners.has(item.anchor)) owners.set(item.anchor, id);
    }
    anchorOwnerMap = owners;
    return owners;
  }
  function linkTarget(item, fallbackRoute) {
    const anchor = String(item?.anchor ?? "");
    const declared = String(item?.page || fallbackRoute || "");
    let page = declared;
    let target = anchor;
    if (anchor) {
      const owner = anchorOwners().get(anchor);
      if (owner) page = owner;
      else target = "";
    }
    if (!page || !modules.has(page)) return null;
    return { page, anchor: target };
  }
  function buildSearch() {
    const records = legacyData.records.map(item => ({ ...item, page:item.page || "library" }));
    for (const module of modules.values()) {
      records.push({ title:module.title, text:module.description, keywords:module.keywords, tag:module.id === "ifrs18" ? "standard" : "scenario", page:module.id });
      for (const item of module.links || []) {
        const anchor = item.anchor || "";
        const tag = item.tag === "Standards" ? "standard" : Object.hasOwn(categories,item.tag) ? item.tag :
          /^(calc-materiality|calc-(?:tod|toc|ipe))$/.test(anchor) ? "policy" :
          /^ea-evidence-/.test(anchor) ? "procedure" :
          /^(ea-fs-journals|calc-(?:nrv|lease|ecl|borrowing|impairment|provision|tax|cost-to-cost|revenue-gate|control))$/.test(anchor) ? "entry" :
          module.id === "ifrs18" ? "standard" : "scenario";
        records.push({ ...item, page:module.id, tag });
      }
    }
    records.push(...(Academy.content?.search ?? []));
    const authored = new Set((Academy.content?.questions ?? []).map(item => item.id));
    records.push(...questionBank().filter(item => !item.legacyAnchor && !authored.has(item.id)).map(item =>
      ({ title:item.prompt, text:item.ref + " · " + item.feedback, tag:"question", page:"learn", anchor:"q-anchor-" + item.id })));
    searchRecords = records.map(item => {
      const target = linkTarget(item, item.page);
      if (!target) return null;
      return { ...item, page:target.page, anchor:target.anchor, titleKey:normalize(item.title), textKey:normalize(item.text + " " + (item.keywords || "")) };
    }).filter(Boolean);
  }
  function highlights(value, terms) {
    const original = String(value);
    const parts = original.match(/[\p{L}\p{N}\p{M}ـ]+|[^\p{L}\p{N}\p{M}ـ]+/gu) || [];
    return parts.map(part => {
      const key = normalize(part);
      return key && terms.some(term => term === key || term.split(" ").includes(key) || (key.length > 2 && term.includes(key))) ?
        "<mark>" + escape(part) + "</mark>" : escape(part);
    }).join("");
  }
  function renderSearch() {
    const target = byId("academy-results");
    const status = byId("academy-search-status");
    const search = normalizeQuery(byId("academy-query").value).split(" ").filter(token => !["عربي","arabic","نص","النص","text"].includes(token)).join(" ");
    const selected = document.querySelector('input[name="academy-category"]:checked')?.value || "all";
    if (!search) {
      status.textContent = "Start with a standard number, an account name, or a term.";
      target.innerHTML = '<div class="tokens">' + ["IFRS 18", "Inventory", "ECL", "Materiality", "ISA 530"].map(key => '<button type="button" class="button" data-query="' + escape(key) + '">' + escape(key) + "</button>").join("") + "</div>";
      return;
    }
    if (search.length < 2) { status.textContent = "Type at least two characters."; target.replaceChildren(); return; }
    if (!searchRecords) buildSearch();
    const tokens = search.split(" ");
    const searchIsArabic = /[\u0600-\u06ff]/.test(search);
    const anchorTokens = tokens.filter(token => token.length > 2 && !STOP.has(token));
    /* A standard code is already a precise key. Splitting "isa 540" into "isa" plus
       "540" matched 375 records and ranked a Reference row first, so a query that
       carries a code or a number is never expanded into loose tokens. */
    const hasCode = /\d/.test(search) || /(?:^| )(?:isa|ias|ifrs|isqm|isre)(?: |$)/.test(search);
    const phraseMatched = concepts.filter(group => group.some(key => phrase(search, key) || key === search));
    if (!phraseMatched.length && !anchorTokens.length && !hasCode) {
      status.textContent = "Type a topic, an account name or a standard number.";
      target.replaceChildren();
      return;
    }
    const useAnchors = !phraseMatched.length && !hasCode && anchorTokens.length > 0;
    const matchedConcepts = phraseMatched.length || hasCode ? phraseMatched
      : concepts.filter(group => group.some(key => anchorTokens.some(token => key === token || phrase(key, token))));
    const related = [...new Set(matchedConcepts.flat())];
    const counterparts = related.filter(term => /[\u0600-\u06ff]/.test(term) !== searchIsArabic);
    const queries = [...new Set([search, ...(useAnchors ? anchorTokens : []), ...counterparts])];
    const terms = [...new Set([search, ...tokens, ...related, ...counterparts.flatMap(q => [q, ...q.split(" ")])])];
    const results = [];
    for (const item of searchRecords) {
      if (selected !== "all" && item.tag !== selected) continue;
      if (item.page === "library" && selected === "all" && item.tag === "question" && !item.titleKey.includes(search)) continue;
      const joint = item.titleKey + " " + item.textKey;
      const numericToken = value => /^\d+$/.test(value);
      let score = null;
      for (const q of queries) {
        const qTokens = q.split(" ");
        const qRelated = q === search ? related : [...new Set(concepts.filter(group => group.some(key => phrase(q, key) || key === q)).flat())];
        const allTokens = qTokens.every(value => numericToken(value) ? phrase(joint, value) : joint.includes(value));
        const exact = qTokens.some(numericToken) ? phrase(joint, q) : joint.includes(q);
        const equivalent = qRelated.some(value => phrase(joint, value));
        if (!exact && !allTokens && !equivalent) continue;
        const qScore = (item.titleKey === q ? 100 : 0) + (item.titleKey.startsWith(q) ? 40 : 0) + (item.titleKey.includes(q) ? 34 : 0) +
          (item.textKey.includes(q) ? 14 : 0) + (allTokens ? 9 : 0) + (equivalent ? 5 : 0) + (item.page !== "library" ? 2 : 0) +
          /* A learner typing a standard code wants the standard itself, not a note about
             it. "ISA 540" tied at 99 with a Reference stub and the shorter title won the
             tie-break, so a code query now lifts the matching standard above the rest. */
          (hasCode && item.tag === "standard" && item.titleKey.includes(q) ? 120 : 0) +
          (item.titleKey.includes("consequential") && !q.includes("consequential") ? -60 : 0);
        if (score === null || qScore > score) score = qScore;
      }
      if (score === null) continue;
      results.push({ item, score });
    }
    results.sort((a,b) => b.score - a.score || a.item.titleKey.length - b.item.titleKey.length);
    const seen = new Set();
    const unique = results.filter(({item}) => {
      const key = [item.page,item.anchor,item.title,item.tag].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const plural = n => n === 1 ? "1 result" : n + " results";
    status.textContent = unique.length ? (unique.length > 45 ? "Showing the top 45 of " + plural(unique.length) : plural(unique.length)) : "No results in this wording, or within the selected category.";
    target.innerHTML = unique.slice(0,45).map(({item}) => '<a class="search-result" href="' + href(item.page, item.anchor) + '"><span class="pill">' + escape(categories[item.tag] || "Academy") +
      '</span> <strong dir="auto">' + highlights(item.title, terms) + '</strong><p dir="auto">' + highlights(item.text, terms) + "</p></a>").join("");
  }
  let searchOpener = null;
  function openSearch() {
    closeMenu(true);
    const dialog = byId("search-dialog");
    if (!dialog.open) {
      // showModal() restores focus to whatever was focused before it opened, which is
      // <body> when the palette was opened with Ctrl+K. Remember the trigger instead.
      searchOpener = document.activeElement && document.activeElement !== document.body ? document.activeElement : byId("open-search");
      dialog.addEventListener("close", () => {
        const back = searchOpener && document.contains(searchOpener) ? searchOpener : byId("open-search");
        searchOpener = null;
        back?.focus({ preventScroll: true });
        requestAnimationFrame(() => { if (document.activeElement === document.body && back) back.focus({ preventScroll: true }); });
      });
      dialog.showModal();
    }
    byId("academy-query").focus();
    byId("academy-query").select();
    // Search spans every section, so it waits for the deferred modules instead of
    // silently answering from a partial index.
    if (Object.keys(manifest).some(id => !modules.has(id))) {
      const status = byId("academy-search-status");
      if (status) status.textContent = "Loading the search index…";
      ensureAll().then(renderSearch);
      return;
    }
    renderSearch();
  }
  function showTerm(id) {
    const record = Academy.content?.glossary.find(item => item.id === id);
    if (!record) return;
    byId("term-heading").textContent = record.title;
    byId("term-definition").innerHTML = '<p dir="ltr" lang="en" class="ltr"><strong>' + escape(record.en) + '</strong></p><p>' +
      escape(record.text) + '</p><p class="muted">' + escape(record.ref) + '</p>' + link(record.page, "Open the related application", record.anchor);
    byId("term-dialog").showModal();
  }
  function theme(value) {
    const dark = value === "dark";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    if (libraryFrame?.contentDocument) libraryFrame.contentDocument.documentElement.dataset.theme = dark ? "dark" : "light";
    byId("theme").setAttribute("aria-pressed", String(dark));
  }
  function start() {
    // The hash router restores each view's position after it makes that view visible.
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    register({ id:"library", title:"Lessons & applied cases", label:"Lessons & applied cases", description:"Browse the Academy’s own chapters and updates inside the Academy.",
      keywords:"standards updates methodology original reference", render:buildLibrary,
      // This route serves the reference document's own anchors by forwarding them
      // into the embedded frame (goLegacy), so it genuinely owns them.
      anchors:() => [...legacyData.records.map(item => item.anchor), ...legacyData.synthetic.map(entry => entry[0])].filter(Boolean) });
    paintNav();
    const queryInput = byId("academy-query");
    // /404, /reference and /offline carry no mast and no skip link, so an unguarded
    // lookup here threw and aborted every listener registered after it.
    document.querySelector("a.skip")?.addEventListener("click", event => {
      event.preventDefault();
      const main = byId("main");
      main.scrollIntoView({ block:"start" });
      main.focus({ preventScroll:true });
    });
    byId("open-search").addEventListener("click", openSearch);
    // Keyboard entry to the palette from any page that has one: Ctrl/Cmd+K always,
    // and "/" only while nothing is being typed into.
    document.addEventListener("keydown", event => {
      const target = event.target;
      const editing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      const combo = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k";
      const slash = event.key === "/" && !editing && !event.ctrlKey && !event.metaKey && !event.altKey;
      if ((!combo && !slash) || !byId("search-dialog")) return;
      event.preventDefault();
      openSearch();
    });
    // The 404 page submits its search box to /?q=…, so a search started there
    // opens the palette with the query already applied instead of doing nothing.
    const bootQuery = new URLSearchParams(location.search).get("q");
    if (bootQuery) {
      openSearch();
      const field = byId("academy-query");
      if (field) { field.value = bootQuery; renderSearch(); }
      try { history.replaceState(null, "", location.pathname + location.hash); } catch { /* history unavailable */ }
    }
    byId("menu").addEventListener("click", toggleMenu);
    for(const el of document.querySelectorAll("[data-dismiss-menu]")) el.addEventListener("click",()=>closeMenu(true));
    byId("theme").addEventListener("click", () => {
      const value = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      theme(value);
      set("theme", value);
    });
    byId("print-view").addEventListener("click", print);
    wireHandoffSwitch();
    theme(get("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
    const categorySlot = byId("search-categories");
    if (!categorySlot.dataset.built) {
      categorySlot.insertAdjacentHTML("beforeend", Object.entries(categories).map(([key, label]) => '<label><input type="radio" name="academy-category" value="' +
        key + '"' + (key === "all" ? " checked" : "") + "> " + label + "</label>").join(""));
      categorySlot.dataset.built = "1";
      categorySlot.addEventListener("change", renderSearch);
    }
    queryInput.addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(renderSearch, 80); });
    queryInput.addEventListener("keydown", event => {
      if (event.key === "Escape") { event.preventDefault(); byId("search-dialog").close(); return; }
      if (event.isComposing || !["ArrowDown", "Enter"].includes(event.key)) return;
      event.preventDefault();
      clearTimeout(searchTimer);
      renderSearch();
      const firstResult = byId("academy-results").querySelector(event.key === "Enter" ? "a" : "a,button");
      if (event.key === "Enter") firstResult?.click();
      else firstResult?.focus();
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Tab" && byId("rail").classList.contains("open")) {
        // The trap must cover every focusable kind the drawer actually contains
        // (summary, select, inputs), otherwise one Tab walks straight out of the modal.
        const rail = byId("rail");
        const focusables = [...rail.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])')].filter(el => el.offsetParent !== null || el.getClientRects().length);
        if (focusables.length) {
          const first = focusables[0], last = focusables[focusables.length - 1];
          const index = focusables.indexOf(document.activeElement);
          if (index === -1) { event.preventDefault(); first.focus(); }
          else if (event.shiftKey && index === 0) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && index === focusables.length - 1) { event.preventDefault(); first.focus(); }
        }
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!byId("term-dialog").open) openSearch();
      }
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) closeMenu(true);
    });
    document.addEventListener("click", event => {
      const close = event.target.closest("[data-close]");
      if (close) close.closest("dialog")?.close();
      const termButton = event.target.closest("[data-term]");
      if (termButton) showTerm(termButton.dataset.term);
      const query = event.target.closest("[data-query]");
      if (query) {
        byId("academy-query").value = query.dataset.query;
        if (Object.keys(manifest).every(id => modules.has(id))) renderSearch();
        else ensureAll().then(renderSearch);
      }
      const address = event.target.closest('a[href^="#"]');
      if (event.defaultPrevented || !address || address.hash === "#main" || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const dialog = address.closest("dialog");
      if (dialog) dialog.close();
      if (address.hash === location.hash) {
        event.preventDefault();
        renderRoute();
      }
    });
    window.addEventListener("hashchange", () => renderRoute());
    const firstRoute = () => {
      renderRoute();
      if (handoffNotice) showHandoffNotice(handoffNotice);
      document.querySelector("[data-home-placeholder]")?.remove();
    };
    booted = true;
    const wanted = routeId();
    if (wanted && !modules.has(wanted) && manifest[wanted]) ensure(wanted).then(firstRoute);
    else firstRoute();
    setTimeout(() => ensureAll(), 120);
  }
  return { register, start, ensure, modules: () => [...modules.keys()], manifest: Object.keys(manifest), code: { pack: packCode, unpack: unpackCode, apply: applyCode }, handoff: { merge: mergeProgress, pack: packHandoff, unpack: unpackHandoff, key: handoffKey, max: handoffMax, lang: handoffLang },
    links: { owners: anchorOwners, target: linkTarget, records: () => searchRecords || (buildSearch(), searchRecords) || [] },
    storage: () => storageState, unreadable: () => unreadable, isDurable: () => durable, l10n: L10N };
})();

/* PWA: register the worker, inject the manifest, and offer updates.
   Progressive enhancement only — if service workers are unavailable, or
   registration fails (private mode, first visit offline), nothing changes. */
(() => {
  if (!("serviceWorker" in navigator) || !navigator.serviceWorker) return;
  const UPDATE_TEXT = "A new version is ready.";
  const UPDATE_ACTION = "Reload";

  function head() {
    const h = document.head;
    if (!h) return;
    const add = (el, selector) => { if (!h.querySelector(selector)) h.appendChild(el); };
    const manifest = document.createElement("link");
    manifest.rel = "manifest";
    manifest.href = "/manifest.webmanifest";
    add(manifest, 'link[rel="manifest"]');
    const theme = document.createElement("meta");
    theme.name = "theme-color";
    theme.content = "#0a1a36";
    add(theme, 'meta[name="theme-color"]');
    const icon = document.createElement("link");
    icon.rel = "apple-touch-icon";
    icon.href = "/media/icon-192.png";
    add(icon, 'link[rel="apple-touch-icon"]');
  }

  function offerUpdate(registration) {
    if (!document.body || document.getElementById("pwa-update")) return;
    const bar = document.createElement("div");
    bar.id = "pwa-update";
    bar.setAttribute("role", "status");
    bar.style.cssText = "position:fixed;inset-inline:0;bottom:1rem;margin:0 auto;width:max-content;max-width:calc(100% - 2rem);z-index:9999;display:flex;gap:.6rem;align-items:center;background:#0a1a36;color:#fff;padding:.6rem .8rem;border-radius:12px;font:600 14px/1.4 system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif;box-shadow:0 6px 20px rgba(10,26,54,.28)";
    const label = document.createElement("span");
    label.textContent = UPDATE_TEXT;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = UPDATE_ACTION;
    button.style.cssText = "border:0;border-radius:8px;background:#fff;color:#0a1a36;font:700 14px/1 inherit;padding:.45rem .7rem;cursor:pointer";
    button.addEventListener("click", () => {
      ready = true;
      button.disabled = true;
      if (registration.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
      else window.location.reload();
    });
    bar.append(label, button);
    document.body.appendChild(bar);
  }

  const hadController = !!navigator.serviceWorker.controller;
  let ready = false;
  let reloading = false;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || !ready || reloading) return;
    reloading = true;
    window.location.reload();
  });

  function register() {
    head();
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((registration) => {
      if (registration.waiting && hadController) offerUpdate(registration);
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) offerUpdate(registration);
        });
      });
    }).catch(() => { /* offline first visit or unsupported context: ignore */ });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", register, { once: true });
  else register();
})();
