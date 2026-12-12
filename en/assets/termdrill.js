/* termdrill.js — bilingual AR/EN terminology drill on the site's shared schedule.
 *
 * Why this file exists: the glossary already carries every term in both
 * English and Arabic, but nothing lets a learner *practise* the pairing.
 * An Arabic-speaking auditor studies English IFRS/ISA material while
 * reasoning in Arabic, so recall of the term-to-term mapping — not of the
 * definition — is the real bottleneck.
 *
 * Storage contract (shared with the question queue in learning.js):
 *   api.get("practice")  ->  { "<questionId>": {correct,streak,wrong,seen,due}, "term:<termId>": {...} }
 * Term records are the question records under a "term:" prefix, so:
 *   - one schedule, one place to look, no second source of truth;
 *   - the Arabic/English progress handoff already merges `practice`, so a
 *     learner's term schedule survives a language switch;
 *   - /progress/ can count due terms next to due questions.
 * Intervals are the ones learning.js uses for questions: a correct answer
 * moves 1, 3, 7, 14 then 30 days out, a wrong one returns in 10 minutes.
 * The prototype's own `termDrill` key is migrated once and then emptied.
 *
 * Self-contained otherwise: the stylesheet is injected once and all content is
 * read from Academy.content.glossary.
 *
 * This exact file is installed byte-identical in en/assets/ and ar/assets/.
 * The active language is detected at runtime from <html lang>, so the two
 * copies cannot drift apart the way hand-maintained mirrors do.
 */
(() => {
  "use strict";

  const KEY = "practice";        // shared with the question spaced-repetition queue
  const PREFIX = "term:";        // ids inside that shared map
  const LEGACY_KEY = "termDrill"; // the prototype's own map; migrated then emptied
  const DIR_KEY = "termDrillDir"; // chosen prompt language (drill-only preference)
  const DAY = 86400000;
  const SCHEDULE = [1, 3, 7, 14, 30]; // days, same ladder as learning.js saveAnswer()
  const WRONG_MS = 600000;            // 10 minutes, same as learning.js
  const MAX_DAYS = 36500;             // 100 years; also the clamp used by sanitize()
  const MAX_COUNT = 10000;
  const ARABIC = /[\u0600-\u06FF]/;
  const hasArabic = value => ARABIC.test(String(value ?? ""));
  const LANG = document.documentElement.lang === "ar" ? "ar" : "en";

  const STRINGS = {
    en: {
      title: "Term drill",
      description: "Practise the English–Arabic term pairings from the glossary, ordered by what you are about to forget.",
      intro: "Each card shows one term. Recall its counterpart in the other language, then grade how it went.",
      askEnFromAr: "Which English term matches this Arabic term?",
      askArFromEn: "Which Arabic term matches this English term?",
      reveal: "Show the answer",
      answerLabel: "Answer",
      again: "Again",
      hard: "Hard",
      good: "Good",
      gradeHint: "Your grade sets when this term comes back.",
      due: "due",
      fresh: "new",
      later: "scheduled",
      learned: "learned",
      total: "terms",
      reset: "Reset this drill",
      resetConfirm: "Clear the schedule of every term in this drill? Question progress is kept.",
      clear: "Nothing is due right now.",
      clearHint: "Come back later, or reset to study every term again.",
      empty: "No term currently has both an English and an Arabic form.",
      direction: "Prompt language",
      shared: "Grades are saved in your practice record, so they appear with your question reviews on the progress page.",
      excludedOne: "1 glossary term is not drilled because it has no counterpart in the other language.",
      excludedMany: "{n} glossary terms are not drilled because they have no counterpart in the other language.",
      keyboard: "Space or Enter shows the answer; 1, 2 and 3 grade it."
    },
    ar: {
      title: "تدريب المصطلحات",
      description: "تدرّب على مطابقة المصطلحات بين العربية والإنجليزية من المعجم، بترتيب يعتمد على ما أوشكت على نسيانه.",
      intro: "تعرض كل بطاقة مصطلحًا واحدًا. استحضر مقابله في اللغة الأخرى ثم قيّم إجابتك.",
      askEnFromAr: "أي مصطلح إنجليزي يقابل هذا المصطلح العربي؟",
      askArFromEn: "أي مصطلح عربي يقابل هذا المصطلح الإنجليزي؟",
      reveal: "اعرض الإجابة",
      answerLabel: "الإجابة",
      again: "أعد",
      hard: "صعب",
      good: "جيد",
      gradeHint: "تقييمك يحدد موعد عودة هذا المصطلح.",
      due: "مستحق",
      fresh: "جديد",
      later: "مجدول",
      learned: "متقن",
      total: "الإجمالي",
      reset: "إعادة ضبط التدريب",
      resetConfirm: "هل تريد مسح جدولة كل مصطلحات هذا التدريب؟ سجل تقدم الأسئلة يبقى محفوظًا.",
      clear: "لا يوجد ما يستحق المراجعة الآن.",
      clearHint: "عد لاحقًا، أو أعد الضبط لدراسة كل المصطلحات من جديد.",
      empty: "لا يوجد مصطلح يحمل صيغة عربية وإنجليزية معًا حاليًا.",
      direction: "لغة السؤال",
      shared: "تُحفظ تقييماتك في سجل التدريب نفسه، فتظهر مع مراجعة الأسئلة في صفحة التقدم.",
      excludedOne: "مصطلح واحد في المعجم لا يُدرَّب لعدم وجود مقابل له في اللغة الأخرى.",
      excludedMany: "{n} مصطلحًا في المعجم لا تُدرَّب لعدم وجود مقابل لها في اللغة الأخرى.",
      keyboard: "مسافة أو Enter لعرض الإجابة، و1 و2 و3 للتقييم."
    }
  };
  const S = STRINGS[LANG];

  /* The en/ and ar/ trees store the same language pair in different fields:
     en/ has {title:"Engagement Terms", en:"Engagement terms", ar:"شروط الارتباط"}
     ar/ has {title:"شروط الارتباط", en:"Engagement terms"}  (no `ar` field).
     Derive the pair from whichever field actually holds Arabic instead of
     trusting one tree's shape. */
  function pair(item) {
    const ar = hasArabic(item.ar) ? String(item.ar)
             : hasArabic(item.title) ? String(item.title)
             : "";
    const en = item.en && !hasArabic(item.en) ? String(item.en)
             : !hasArabic(item.title) ? String(item.title)
             : "";
    return { ar: ar.trim(), en: en.trim() };
  }

  const num = (value, fallback, low, high) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : fallback;
  };

  function blank() { return { correct: false, streak: 0, wrong: 0, seen: 0, due: 0 }; }

  /* Same ladder as the question queue: streak 1..5 -> 1,3,7,14,30 days.
     "hard" counts as correct but never advances past the first interval;
     "again" is a miss and returns in ten minutes. */
  function grade(record, result, now) {
    const r = Object.assign(blank(), record || {});
    r.seen += 1;
    if (result === "again") {
      r.correct = false;
      r.streak = 0;
      r.wrong += 1;
      r.due = now + WRONG_MS;
      return r;
    }
    r.correct = true;
    r.streak = result === "hard" ? 1 : Math.min(SCHEDULE.length, (r.streak || 0) + 1);
    r.due = now + Math.min(MAX_DAYS, SCHEDULE[Math.max(0, r.streak - 1)]) * DAY;
    return r;
  }

  const dueOf = record => (record && Number.isFinite(Number(record.due)) ? Number(record.due) : 0);

  /* Overdue reviews first (most overdue first), then unseen terms in glossary
     order. Terms still scheduled for later are deliberately not shown, so the
     card can honestly say nothing is due. */
  function pick(terms, state, now) {
    let best = null;
    let bestScore = -Infinity;
    terms.forEach((term, index) => {
      const record = state[PREFIX + term.id];
      let score;
      if (!record) score = 1e11 - index;
      else if (dueOf(record) <= now) score = 1e12 + (now - dueOf(record));
      else return;
      if (score > bestScore) { bestScore = score; best = term; }
    });
    return best;
  }

  function glossary() {
    return (typeof Academy !== "undefined" && Academy.content && Academy.content.glossary) || [];
  }

  function collect() {
    const out = [];
    const seen = new Set();
    for (const item of glossary()) {
      if (!item || !item.id || seen.has(item.id)) continue;
      const p = pair(item);
      if (!p.ar || !p.en || p.ar === p.en) continue; // need both sides to drill
      seen.add(item.id);
      out.push({ id: item.id, ar: p.ar, en: p.en, text: String(item.text || ""), ref: String(item.ref || "") });
    }
    return out;
  }

  /* Glossary entries that cannot be drilled because one side is missing —
     the reason the drill covers fewer terms than the glossary shows. */
  function excludedCount(terms) {
    const drillable = new Set(terms.map(term => term.id));
    const ids = new Set();
    for (const item of glossary()) {
      if (item && item.id && !drillable.has(item.id)) ids.add(item.id);
    }
    return ids.size;
  }

  /* Reads only `term:` records that still match a drillable term. Question
     records and any other stored key are left untouched. */
  function sanitize(raw, terms) {
    const ids = new Set(terms.map(term => term.id));
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    for (const [key, record] of Object.entries(raw)) {
      if (!key.startsWith(PREFIX) || !record || typeof record !== "object") continue;
      const id = key.slice(PREFIX.length);
      if (!ids.has(id)) continue;
      out[key] = {
        correct: Boolean(record.correct),
        streak: num(record.streak, 0, 0, SCHEDULE.length),
        wrong: num(record.wrong, 0, 0, MAX_COUNT),
        seen: num(record.seen, 0, 0, MAX_COUNT),
        due: num(record.due, 0, 0, Number.MAX_SAFE_INTEGER)
      };
    }
    return out;
  }

  /* One-time migration of the prototype's own schedule into the shared map.
     The legacy record keeps its due date so nothing already learned is lost;
     existing shared records always win. */
  function migrate(raw, legacy, terms) {
    const next = Object.assign({}, raw && typeof raw === "object" ? raw : {});
    const ids = new Set(terms.map(term => term.id));
    let moved = 0;
    if (legacy && typeof legacy === "object" && !Array.isArray(legacy)) {
      for (const [id, old] of Object.entries(legacy)) {
        if (!ids.has(id) || !old || typeof old !== "object") continue;
        const key = PREFIX + id;
        if (next[key]) continue;
        const reps = num(old.reps, 0, 0, MAX_COUNT);
        const lapses = num(old.lapses, 0, 0, MAX_COUNT);
        if (!reps && !lapses && !dueOf(old)) continue;
        next[key] = {
          correct: reps > 0,
          streak: Math.min(SCHEDULE.length, reps),
          wrong: lapses,
          seen: reps + lapses,
          due: num(old.due, 0, 0, Number.MAX_SAFE_INTEGER)
        };
        moved += 1;
      }
    }
    return { practice: next, moved };
  }

  /* Shared with /progress/ and the regression test. */
  function summary(raw, terms, now) {
    const state = sanitize(raw, terms);
    let due = 0, fresh = 0, later = 0, learned = 0;
    for (const term of terms) {
      const record = state[PREFIX + term.id];
      if (!record) { fresh += 1; continue; }
      if (dueOf(record) <= now) due += 1;
      else later += 1;
      if (record.streak >= 3) learned += 1;
    }
    return { due, fresh, later, learned, total: terms.length, excluded: excludedCount(terms) };
  }

  const CSS = [
    ".td-wrap{display:grid;gap:14px;max-width:760px}",
    ".td-intro{margin:0;color:var(--muted,#5d6b66)}",
    ".td-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}",
    ".td-bar-right{display:flex;flex-wrap:wrap;gap:8px;align-items:center}",
    ".td-dir-label{font-size:.8rem;color:var(--muted,#5d6b66)}",
    ".td-stats{display:flex;flex-wrap:wrap;gap:6px}",
    ".td-stat{font-size:.78rem;padding:3px 10px;border:1px solid var(--line,#d8dcd9);border-radius:999px;color:var(--muted,#5d6b66);background:var(--surface,#fff);white-space:nowrap}",
    ".td-stat b{color:var(--ink,#12201c);font-variant-numeric:tabular-nums;margin-inline-start:2px}",
    ".td-seg{display:inline-flex;border:1px solid var(--line,#d8dcd9);border-radius:999px;overflow:hidden;background:var(--surface,#fff)}",
    ".td-seg-btn{border:0;background:transparent;padding:5px 12px;font:inherit;font-size:.82rem;color:var(--muted,#5d6b66);cursor:pointer;line-height:1.6}",
    ".td-seg-btn[aria-pressed='true']{background:var(--primary,#103e36);color:#fff}",
    ".td-seg-btn:focus-visible{outline:2px solid var(--primary,#103e36);outline-offset:-2px}",
    ".td-card{background:var(--surface,#fff);border:1px solid var(--line,#d8dcd9);border-radius:var(--radius,14px);padding:22px;display:grid;gap:14px;min-height:180px;align-content:start}",
    ".td-card:focus-visible{outline:2px solid var(--primary,#103e36);outline-offset:2px}",
    ".td-prompt{margin:0;font-size:.8rem;color:var(--muted,#5d6b66)}",
    ".td-term{margin:0;font-size:1.5rem;font-weight:650;line-height:1.55;color:var(--ink,#12201c)}",
    ".td-term[lang='ar']{font-size:1.6rem}",
    ".td-answer{border-top:1px dashed var(--line,#d8dcd9);padding-top:14px;display:grid;gap:8px}",
    ".td-def{margin:0;line-height:1.75;color:var(--ink,#12201c);font-size:.95rem}",
    ".td-ref{margin:0;font-size:.78rem;color:var(--muted,#5d6b66);font-variant-numeric:tabular-nums}",
    ".td-grades{display:flex;flex-wrap:wrap;gap:8px}",
    ".td-btn{font:inherit;font-size:.86rem;padding:8px 16px;border-radius:999px;border:1px solid var(--line,#d8dcd9);background:var(--surface,#fff);color:var(--ink,#12201c);cursor:pointer;line-height:1.5}",
    ".td-btn:hover{border-color:var(--primary,#103e36)}",
    ".td-btn:focus-visible{outline:2px solid var(--primary,#103e36);outline-offset:2px}",
    ".td-btn-primary{background:var(--primary,#103e36);border-color:var(--primary,#103e36);color:#fff}",
    ".td-btn-quiet{font-size:.78rem;padding:5px 12px;color:var(--muted,#5d6b66)}",
    ".td-again{border-color:var(--danger,#a33);color:var(--danger,#a33)}",
    ".td-hard{border-color:var(--gold-strong,#8a6d1f);color:var(--gold-strong,#8a6d1f)}",
    ".td-good{border-color:var(--primary,#103e36);color:var(--primary,#103e36)}",
    ".td-hint{margin:0;font-size:.78rem;color:var(--muted,#5d6b66)}",
    ".td-note{margin:0;font-size:.78rem;color:var(--muted,#5d6b66)}"
  ].join("");

  function injectStyle() {
    if (document.getElementById("td-style")) return;
    const style = document.createElement("style");
    style.id = "td-style";
    style.textContent = CSS;
    document.head.append(style);
  }

  function render(root, api) {
    injectStyle();
    const esc = api.escape;
    const terms = collect();
    let dir = api.get(DIR_KEY, LANG) === "ar" ? "ar" : "en";
    let revealed = false;
    let current = null;

    /* Migrate the prototype's own schedule once, then drop it so there is a
       single source of truth. */
    const legacy = api.get(LEGACY_KEY, null);
    let state;
    if (legacy && typeof legacy === "object" && Object.keys(legacy).length) {
      const merged = migrate(api.get(KEY, {}), legacy, terms);
      api.set(KEY, merged.practice);
      api.set(LEGACY_KEY, {});
      state = sanitize(merged.practice, terms);
    } else {
      state = sanitize(api.get(KEY, {}), terms);
    }

    if (!terms.length) {
      root.innerHTML = '<div class="td-card"><p class="td-def">' + esc(S.empty) + "</p></div>";
      return;
    }

    const excluded = excludedCount(terms);

    root.innerHTML =
      '<div class="td-wrap">' +
        '<p class="td-intro">' + esc(S.intro) + "</p>" +
        '<div class="td-bar">' +
          '<div class="td-stats" id="td-stats" role="status" aria-live="polite"></div>' +
          '<div class="td-bar-right">' +
            '<span class="td-dir-label">' + esc(S.direction) + "</span>" +
            '<div class="td-seg" role="group" aria-label="' + esc(S.direction) + '">' +
              '<button type="button" class="td-seg-btn" data-act="dir-ar" dir="ltr" lang="ar">العربية</button>' +
              '<button type="button" class="td-seg-btn" data-act="dir-en" dir="ltr" lang="en">English</button>' +
            "</div>" +
            '<button type="button" class="td-btn td-btn-quiet" data-act="reset">' + esc(S.reset) + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="td-card" tabindex="0">' +
          '<div id="td-body"></div>' +
        "</div>" +
        '<p class="td-hint">' + esc(S.keyboard) + "</p>" +
        '<p class="td-note" id="td-note">' + esc(S.shared) +
          (excluded ? " " + esc((excluded === 1 ? S.excludedOne : S.excludedMany).replace("{n}", String(excluded))) : "") +
        "</p>" +
      "</div>";

    const body = root.querySelector("#td-body");
    const stats = root.querySelector("#td-stats");

    /* Writes only the shared map, merging so question records survive. */
    function save() {
      const practice = api.get(KEY, {});
      const next = Object.assign({}, practice && typeof practice === "object" ? practice : {});
      for (const [key, record] of Object.entries(state)) next[key] = record;
      api.set(KEY, next);
      api.set(DIR_KEY, dir);
    }

    function paintChrome() {
      const c = summary(api.get(KEY, {}), terms, Date.now());
      stats.innerHTML =
        '<span class="td-stat">' + esc(S.due) + " <b>" + c.due + "</b></span>" +
        '<span class="td-stat">' + esc(S.fresh) + " <b>" + c.fresh + "</b></span>" +
        '<span class="td-stat">' + esc(S.later) + " <b>" + c.later + "</b></span>" +
        '<span class="td-stat">' + esc(S.learned) + " <b>" + c.learned + "</b></span>" +
        '<span class="td-stat">' + esc(S.total) + " <b>" + c.total + "</b></span>";
      root.querySelectorAll("[data-act^='dir-']").forEach(button => {
        button.setAttribute("aria-pressed", String(button.dataset.act === "dir-" + dir));
      });
    }

    function paintCard() {
      paintChrome();
      if (!current) {
        body.innerHTML =
          '<p class="td-term" style="font-size:1.15rem">' + esc(S.clear) + "</p>" +
          '<p class="td-prompt">' + esc(S.clearHint) + "</p>";
        return;
      }
      const promptLang = dir;
      const answerLang = dir === "ar" ? "en" : "ar";
      const promptText = dir === "ar" ? current.ar : current.en;
      const answerText = dir === "ar" ? current.en : current.ar;
      const question = dir === "ar" ? S.askEnFromAr : S.askArFromEn;
      const attr = lang => ' dir="' + (lang === "ar" ? "rtl" : "ltr") + '" lang="' + lang + '"';

      let html =
        '<p class="td-prompt">' + esc(question) + "</p>" +
        '<p class="td-term"' + attr(promptLang) + ">" + esc(promptText) + "</p>";

      if (!revealed) {
        html += '<div class="td-grades"><button type="button" class="td-btn td-btn-primary" data-act="reveal">' +
          esc(S.reveal) + "</button></div>";
      } else {
        /* The definition and source are authored in the page's own language,
           so they carry the page language, not the answer language. */
        html +=
          '<div class="td-answer">' +
            '<p class="td-prompt">' + esc(S.answerLabel) + "</p>" +
            '<p class="td-term"' + attr(answerLang) + ">" + esc(answerText) + "</p>" +
            (current.text ? '<p class="td-def"' + attr(LANG) + ">" + esc(current.text) + "</p>" : "") +
            (current.ref ? '<p class="td-ref" dir="ltr" lang="en">' + esc(current.ref) + "</p>" : "") +
          "</div>" +
          '<div class="td-grades" role="group" aria-label="' + esc(S.gradeHint) + '">' +
            '<button type="button" class="td-btn td-again" data-act="g-again">1 · ' + esc(S.again) + "</button>" +
            '<button type="button" class="td-btn td-hard" data-act="g-hard">2 · ' + esc(S.hard) + "</button>" +
            '<button type="button" class="td-btn td-good" data-act="g-good">3 · ' + esc(S.good) + "</button>" +
          "</div>";
      }
      body.innerHTML = html;
    }

    function next() {
      current = pick(terms, state, Date.now());
      revealed = false;
      paintCard();
    }

    function apply(result) {
      if (!current) return;
      const key = PREFIX + current.id;
      state[key] = grade(state[key], result, Date.now());
      save();
      next();
    }

    root.addEventListener("click", event => {
      const button = event.target.closest("[data-act]");
      if (!button) return;
      const act = button.dataset.act;
      if (act === "reveal") { revealed = true; paintCard(); return; }
      if (act === "reset") {
        if (!window.confirm(S.resetConfirm)) return;
        state = {};
        /* Clear only this drill's records; question progress stays. */
        const practice = api.get(KEY, {});
        const next = Object.assign({}, practice && typeof practice === "object" ? practice : {});
        for (const key of Object.keys(next)) if (key.startsWith(PREFIX)) delete next[key];
        api.set(KEY, next);
        api.set(DIR_KEY, dir);
        next2();
        return;
      }
      if (act === "dir-ar" || act === "dir-en") {
        dir = act === "dir-ar" ? "ar" : "en";
        api.set(DIR_KEY, dir);
        next2();
        return;
      }
      if (act === "g-again") apply("again");
      else if (act === "g-hard") apply("hard");
      else if (act === "g-good") apply("good");
    });

    /* Re-pick without writing the schedule (used by reset and language switch). */
    function next2() {
      current = pick(terms, state, Date.now());
      revealed = false;
      paintCard();
    }

    root.addEventListener("keydown", event => {
      if (event.target.closest("input,select,textarea")) return;
      if (event.key === " " || event.key === "Enter") {
        if (!revealed && current) { event.preventDefault(); revealed = true; paintCard(); }
        return;
      }
      if (revealed && current) {
        const map = { 1: "again", 2: "hard", 3: "good" };
        if (map[event.key]) { event.preventDefault(); apply(map[event.key]); }
      }
    });

    next();
  }

  if (typeof Academy !== "undefined" && Academy.register) {
    Academy.register({
      id: "termdrill",
      title: S.title,
      label: S.title,
      description: S.description,
      render
    });
    /* Exposed for /progress/ and the regression test; the drill UI uses these
       same functions, so a test that passes here describes real behaviour. */
    Academy.termDrill = {
      pair, grade, pick, collect, sanitize, migrate, summary,
      key: KEY, prefix: PREFIX, legacyKey: LEGACY_KEY, schedule: SCHEDULE, wrongMs: WRONG_MS
    };
  }
})();
