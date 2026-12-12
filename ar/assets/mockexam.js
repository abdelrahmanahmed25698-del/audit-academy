/* mockexam.js — bilingual timed mock exam over the site's own question bank.
 *
 * Why this file exists: the site can grade a single practice question and it
 * explains a standard, but it never puts a learner under time pressure with a
 * mixed paper and a per-topic verdict afterwards. That is the part of exam
 * preparation the practice queue cannot rehearse: pacing, answering under a
 * clock, and finding out which *topic* — not which question — is weak.
 *
 * Contract with the rest of the site
 * ----------------------------------
 *   api.questionBank()  -> [{id,topic,prompt,choices,answer,feedback,ref}]
 *                          (core.js merges authored case questions, module
 *                          questions and legacy quiz rows; rows may arrive as
 *                          arrays, which normalise() below accepts)
 *   api.get/set("mockExams") -> { attempts:[...], active: session|null }
 *                          One new state key, local to this browser only. It is
 *                          whitelisted in core.js sanitisation and in the
 *                          progress-file restore, so a corrupt value is dropped
 *                          instead of breaking the page, and an exported
 *                          progress file brings exam history back.
 *
 * What the exam guarantees
 * ------------------------
 *   - answers stay hidden until submission: during the paper the DOM carries
 *     only prompts and choices — no feedback, no reference, no correctness
 *     marker, and no attribute that encodes the key;
 *   - the clock is real time (Date.now), not a tick counter, so a throttled or
 *     backgrounded tab cannot buy the learner extra minutes; the paper
 *     auto-submits at the deadline;
 *   - an exam in progress survives a reload: the session, its answers and its
 *     deadline are stored, so a refresh resumes the same paper with the time
 *     that is actually left;
 *   - results are per topic as well as overall, because "68%" is not actionable
 *     but "sampling 3/8, revenue 6/6" is.
 *
 * Honesty about the limits: this runs entirely in the learner's browser and the
 * question bank is part of the page bundle, so it is a self-assessment tool, not
 * a proctored exam. The page says so instead of implying otherwise.
 *
 * This exact file is installed byte-identical in ar/assets/ and en/assets/.
 * The active language is detected at runtime from <html lang>, so the two copies
 * cannot drift apart the way hand-maintained mirrors do.
 */
(() => {
  "use strict";

  const LANG = document.documentElement.lang === "ar" ? "ar" : "en";
  const KEY = "mockExams";
  const MAX_ATTEMPTS = 25;
  const LENGTHS = [5, 10, 20, 30];
  const SECONDS_PER_QUESTION = 90;   // default pace, 1.5 minutes per question
  const MIN_MINUTES = 1;
  const WARN_SECONDS = 60;

  const S = {
    en: {
      title: "Timed mock exam",
      description: "Sit a timed paper drawn from the academy's own question bank, then see the score broken down by topic.",
      intro: "Choose a topic and a length, and the paper is drawn from the questions already in the academy. Answers stay hidden until you submit, the clock runs on real time, and the results show which topics — not just which questions — need work.",
      limits: "This runs in your browser and the questions are part of the page, so it is a self-assessment tool, not a proctored exam. Nothing is uploaded and no account is needed; only your own device keeps the result.",
      topicLabel: "Topic",
      allTopics: "All topics",
      lengthLabel: "Questions",
      paceNote: count => count + " questions · " + Math.max(MIN_MINUTES, Math.round(count * SECONDS_PER_QUESTION / 60)) + " minutes",
      start: "Start the exam",
      questions: "questions",
      clock: "Time left",
      answered: "Answered",
      of: "of",
      submit: "Submit the paper",
      submitHint: "You can change any answer until you submit.",
      warn: "Less than a minute left.",
      timeUp: "Time is up — the paper was submitted automatically.",
      results: "Result",
      score: "Score",
      correct: "correct",
      breakdown: "By topic",
      topicCol: "Topic",
      askedCol: "Questions",
      correctCol: "Correct",
      pctCol: "Score",
      review: "Question by question",
      yourAnswer: "Your answer",
      correctAnswer: "Correct answer",
      noAnswer: "Not answered",
      feedback: "Why",
      reference: "Reference",
      again: "Sit another paper",
      history: "Earlier papers",
      historyEmpty: "No earlier papers on this device yet.",
      resumed: "Your paper was still running, so it resumed with the time that was left.",
      expired: "That paper's time ran out while the page was closed, so it was graded as it stood.",
      untitled: "General",
      total: "Total",
      minutesShort: "min",
      notAnsweredNote: "Unanswered questions count as incorrect.",
      dateLocale: "en-GB",
      dateOptions: { calendar: "gregory", numberingSystem: "latn" },
      dateCol: "Date"
    },
    ar: {
      title: "اختبار تجريبي مؤقّت",
      description: "اختبار مؤقّت من بنك أسئلة الأكاديمية نفسه، ثم نتيجة مفصّلة بحسب الموضوع.",
      intro: "اختر الموضوع وعدد الأسئلة، فتُسحب الورقة من الأسئلة الموجودة في الأكاديمية. لا تظهر الإجابات قبل التسليم، والوقت يُحسب بالساعة الحقيقية، والنتيجة تُبيّن الموضوعات التي تحتاج عملًا لا الأسئلة وحدها.",
      limits: "الاختبار يعمل داخل متصفحك والأسئلة جزء من الصفحة، فهو أداة تقييم ذاتي لا اختبارًا مراقبًا. لا يُرسل شيء ولا يلزم حساب، ولا يحفظ النتيجة إلا جهازك.",
      topicLabel: "الموضوع",
      allTopics: "كل الموضوعات",
      lengthLabel: "عدد الأسئلة",
      paceNote: count => count + " سؤالًا · " + Math.max(MIN_MINUTES, Math.round(count * SECONDS_PER_QUESTION / 60)) + " دقيقة",
      start: "ابدأ الاختبار",
      questions: "أسئلة",
      clock: "الوقت المتبقي",
      answered: "أُجيب",
      of: "من",
      submit: "سلّم الورقة",
      submitHint: "يمكنك تغيير أي إجابة حتى لحظة التسليم.",
      warn: "بقي أقل من دقيقة.",
      timeUp: "انتهى الوقت — سُلّمت الورقة تلقائيًا.",
      results: "النتيجة",
      score: "الدرجة",
      correct: "صحيحة",
      breakdown: "بحسب الموضوع",
      topicCol: "الموضوع",
      askedCol: "الأسئلة",
      correctCol: "الصحيحة",
      pctCol: "النسبة",
      review: "سؤالًا بسؤال",
      yourAnswer: "إجابتك",
      correctAnswer: "الإجابة الصحيحة",
      noAnswer: "لم تُجب",
      feedback: "السبب",
      reference: "المرجع",
      again: "اختبار آخر",
      history: "اختبارات سابقة",
      historyEmpty: "لا اختبارات سابقة على هذا الجهاز بعد.",
      resumed: "كان اختبارك ما زال جاريًا، فاستُكمل بالوقت المتبقي فعلًا.",
      expired: "انتهى وقت ذلك الاختبار والصفحة مغلقة، فصُحّح كما هو.",
      untitled: "عام",
      total: "الإجمالي",
      minutesShort: "دقيقة",
      notAnsweredNote: "السؤال غير المُجاب يُحسب غير صحيح.",
      dateLocale: "ar-SA",
      dateOptions: { calendar: "gregory", numberingSystem: "latn" },
      dateCol: "التاريخ"
    }
  }[LANG];

  const esc = value => String(value ?? "").replace(/[&<>"']/g, character =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const mmss = seconds => {
    const total = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
  };
  const rng = seed => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---- question normalisation --------------------------------------------
     The bank mixes authored objects with array rows from learning.js, so both
     shapes are accepted and a question that cannot be graded is dropped rather
     than rendered with a silently wrong key.                                */
  function normalise(row) {
    if (Array.isArray(row)) {
      const [id, topic, difficulty, prompt, choices, answer, feedback, ref] = row;
      return { id, topic, difficulty, prompt, choices, answer, feedback, ref };
    }
    return row && typeof row === "object" ? {
      id: row.id, topic: row.topic, difficulty: row.difficulty, prompt: row.prompt,
      choices: row.choices, answer: row.answer, feedback: row.feedback, ref: row.ref
    } : null;
  }
  function answerIndex(question) {
    if (!question) return -1;
    if (Number.isInteger(question.answer)) return question.answer;
    const index = (question.choices || []).indexOf(question.answer);
    return index;
  }
  function usable(question) {
    return !!question && typeof question.id === "string" && typeof question.prompt === "string" &&
      Array.isArray(question.choices) && question.choices.length >= 2 && answerIndex(question) >= 0;
  }
  function pool(api) {
    const seen = new Set();
    const rows = [];
    for (const raw of (api.questionBank ? api.questionBank() : [])) {
      const question = normalise(raw);
      if (!usable(question) || seen.has(question.id)) continue;
      seen.add(question.id);
      rows.push(question);
    }
    return rows;
  }
  function topicTitle(topic) {
    const lessons = (window.Academy && Academy.content && Academy.content.lessons) || [];
    const lesson = lessons.find(item => item.id === topic);
    return lesson ? lesson.title : (topic || S.untitled);
  }

  /* ---- module state -------------------------------------------------------
     One state key holds both the paper in progress and the finished attempts,
     so a reload resumes and the history survives a language hand-off (which
     merges known state keys) without a second source of truth.               */
  function makeModule(api, root) {
    let ticker = null;
    let screen = "setup";     // setup | running | results
    let lastResult = null;
    let session = null;       // the paper in progress

    const store = () => {
      const value = api.get(KEY, null);
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    };
    const attempts = () => Array.isArray(store().attempts) ? store().attempts : [];
    const save = patch => api.set(KEY, Object.assign({ attempts: attempts() }, store(), patch));
    const stopTicker = () => { if (ticker) { clearInterval(ticker); ticker = null; } };

    const host = document.createElement("div");
    host.className = "stack";
    host.id = "exam-root";
    root.innerHTML = "";
    root.append(host);

    /* ---- setup ----------------------------------------------------------- */
    function drawSetup() {
      screen = "setup";
      stopTicker();
      const all = pool(api);
      const topics = [...new Set(all.map(question => question.topic))].filter(Boolean);
      const counts = topics.map(topic => [topic, all.filter(question => question.topic === topic).length]);
      const lengths = LENGTHS.filter(length => length <= all.length);
      if (!lengths.length && all.length) lengths.push(all.length);
      const defaultLength = lengths[0] || 0;
      host.innerHTML =
        '<section class="panel stack" id="exam-setup" aria-labelledby="exam-heading">' +
        '<h2 id="exam-heading">' + esc(S.title) + '</h2>' +
        '<p>' + esc(S.intro) + '</p>' +
        '<div class="filter-row">' +
        '<label>' + esc(S.topicLabel) +
        '<select id="exam-topic"><option value="">' + esc(S.allTopics) + ' (' + all.length + ')</option>' +
        counts.map(([topic, count]) => '<option value="' + esc(topic) + '">' + esc(topicTitle(topic)) + ' (' + count + ')</option>').join("") +
        '</select></label>' +
        '<label>' + esc(S.lengthLabel) +
        '<select id="exam-length">' + lengths.map(length => '<option value="' + length + '"' + (length === defaultLength ? " selected" : "") + '>' + length + '</option>').join("") +
        '</select></label>' +
        '<button type="button" class="button" id="exam-start">' + esc(S.start) + '</button>' +
        '</div>' +
        '<p class="muted" id="exam-time-note">' + esc(S.paceNote(defaultLength)) + '</p>' +
        '<p class="muted">' + esc(S.limits) + '</p>' +
        '<p class="muted">' + esc(S.notAnsweredNote) + '</p>' +
        drawHistory() +
        '</section>';

      const topicSelect = host.querySelector("#exam-topic");
      const lengthSelect = host.querySelector("#exam-length");
      const note = host.querySelector("#exam-time-note");
      const refresh = () => {
        const scope = topicSelect.value;
        const available = scope ? all.filter(question => question.topic === scope).length : all.length;
        const keep = Number(lengthSelect.value);
        const options = LENGTHS.filter(length => length <= available);
        if (!options.length && available) options.push(available);
        lengthSelect.innerHTML = options.map(length => '<option value="' + length + '">' + length + '</option>').join("");
        lengthSelect.value = String(options.includes(keep) ? keep : (options[0] || ""));
        note.textContent = S.paceNote(Number(lengthSelect.value) || 0);
      };
      topicSelect.addEventListener("change", refresh);
      lengthSelect.addEventListener("change", () => { note.textContent = S.paceNote(Number(lengthSelect.value) || 0); });
      host.querySelector("#exam-start").addEventListener("click", () => {
        start({ topic: topicSelect.value || null, count: Number(lengthSelect.value) || 0 });
      });
    }

    function drawHistory() {
      const rows = attempts().slice().reverse();
      if (!rows.length) return '<div id="exam-history"><h3>' + esc(S.history) + '</h3><p class="muted">' + esc(S.historyEmpty) + '</p></div>';
      return '<div id="exam-history"><h3>' + esc(S.history) + '</h3>' +
        '<div class="table-wrap"><table><caption class="sr-only">' + esc(S.history) + '</caption>' +
        '<thead><tr><th scope="col">' + esc(S.dateCol) + '</th><th scope="col">' + esc(S.topicCol) + '</th>' +
        '<th scope="col">' + esc(S.score) + '</th><th scope="col">' + esc(S.clock) + '</th></tr></thead><tbody>' +
        rows.map(row => '<tr data-attempt="' + Number(row.at) + '"><td>' + esc(new Date(Number(row.at) || 0).toLocaleDateString(S.dateLocale, S.dateOptions)) + '</td>' +
          '<td>' + esc(row.topic ? topicTitle(row.topic) : S.allTopics) + '</td>' +
          '<td><bdi dir="ltr">' + Number(row.score) + ' / ' + Number(row.count) + '</bdi></td>' +
          '<td><bdi dir="ltr">' + Number(row.minutes) + ' ' + esc(S.minutesShort) + '</bdi></td></tr>').join("") +
        '</tbody></table></div></div>';
    }

    /* ---- start ----------------------------------------------------------- */
    function start(options) {
      const all = pool(api);
      const scope = options && options.topic ? all.filter(question => question.topic === options.topic) : all;
      const count = Math.max(1, Math.min(Number(options && options.count) || LENGTHS[0], scope.length));
      const seed = options && Number.isFinite(options.seed) ? options.seed : Date.now();
      const random = rng(seed);
      const shuffled = scope.slice();
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const minutes = options && Number.isFinite(options.minutes) && options.minutes > 0
        ? options.minutes
        : Math.max(MIN_MINUTES, Math.round(count * SECONDS_PER_QUESTION / 60));
      const startedAt = Date.now();
      session = {
        v: 1,
        startedAt,
        endsAt: startedAt + Math.round(minutes * 60000),
        minutes,
        topic: (options && options.topic) || null,
        order: shuffled.slice(0, count).map(question => question.id),
        answers: {}
      };
      save({ active: session, seed });
      drawRunning(session);
      return session;
    }

    /* ---- the paper -------------------------------------------------------
       Nothing here may reveal the key: only prompt, choices and the learner's
       own selection. Feedback, reference and correctness exist in the bank but
       are not written to the DOM until grade() runs.                        */
    function drawRunning(current) {
      screen = "running";
      const byId = new Map(pool(api).map(question => [question.id, question]));
      const questions = current.order.map(id => byId.get(id)).filter(Boolean);
      const answers = current.answers || (current.answers = {});
      host.innerHTML =
        '<section class="panel stack" id="exam-running" aria-labelledby="exam-running-heading">' +
        '<div class="filter-row">' +
        '<h2 id="exam-running-heading">' + esc(S.title) + '</h2>' +
        '<p class="pill" id="exam-clock-wrap">' + esc(S.clock) + ' <bdi dir="ltr" id="exam-clock" role="timer" aria-live="off">' + mmss((current.endsAt - Date.now()) / 1000) + '</bdi></p>' +
        '<p class="muted" id="exam-answered">' + esc(S.answered) + ' <bdi dir="ltr"><span id="exam-answered-count">' + Object.keys(answers).length + '</span> / ' + questions.length + '</bdi></p>' +
        '</div>' +
        '<p class="notice" id="exam-alert" role="status" hidden></p>' +
        '<form id="exam-form" class="stack">' +
        questions.map((question, index) =>
          '<fieldset data-q="' + esc(question.id) + '" data-index="' + index + '">' +
          '<legend><span class="pill"><bdi dir="ltr">' + (index + 1) + '</bdi></span> ' + esc(question.prompt) + '</legend>' +
          question.choices.map((choice, value) =>
            '<label><input type="radio" name="q-' + esc(question.id) + '" value="' + value + '"' +
            (answers[question.id] === value ? " checked" : "") + '> <span>' + esc(choice) + '</span></label>').join("") +
          '</fieldset>').join("") +
        '<p class="muted">' + esc(S.submitHint) + '</p>' +
        '<button type="submit" class="button" id="exam-submit">' + esc(S.submit) + '</button>' +
        '</form></section>';

      const clock = host.querySelector("#exam-clock");
      const answeredCount = host.querySelector("#exam-answered-count");
      const alert = host.querySelector("#exam-alert");
      const form = host.querySelector("#exam-form");

      form.addEventListener("change", event => {
        const field = event.target.closest("fieldset[data-q]");
        if (!field) return;
        answers[field.dataset.q] = Number(event.target.value);
        answeredCount.textContent = String(Object.keys(answers).length);
        save({ active: session });
      });
      form.addEventListener("submit", event => {
        event.preventDefault();
        submit();
      });

      stopTicker();
      const paint = () => {
        const left = (session.endsAt - Date.now()) / 1000;
        clock.textContent = mmss(left);
        if (left <= 0) { submit(true); return; }
        if (left <= WARN_SECONDS && alert.hidden) {
          alert.hidden = false;
          alert.textContent = S.warn;
        }
      };
      ticker = setInterval(paint, 500);
      paint();
    }

    /* ---- grading --------------------------------------------------------- */
    function grade(current) {
      const byId = new Map(pool(api).map(question => [question.id, question]));
      const rows = current.order.map(id => byId.get(id)).filter(Boolean).map(question => {
        const picked = current.answers && current.answers[question.id];
        const pickedIndex = Number.isInteger(picked) ? picked : -1;
        return {
          question,
          picked: pickedIndex,
          correct: pickedIndex >= 0 && pickedIndex === answerIndex(question)
        };
      });
      const topics = new Map();
      for (const row of rows) {
        const topic = row.question.topic || "";
        const bucket = topics.get(topic) || { topic, asked: 0, correct: 0 };
        bucket.asked += 1;
        if (row.correct) bucket.correct += 1;
        topics.set(topic, bucket);
      }
      const score = rows.filter(row => row.correct).length;
      const byTopic = [...topics.values()].sort((a, b) => (a.correct / a.asked) - (b.correct / b.asked) || b.asked - a.asked);
      return { rows, score, count: rows.length, byTopic };
    }

    function submit(auto) {
      if (!session || screen !== "running") return null;
      stopTicker();
      const result = grade(session);
      const record = {
        at: Date.now(),
        topic: session.topic,
        count: result.count,
        score: result.score,
        minutes: session.minutes,
        byTopic: result.byTopic.map(bucket => ({ topic: bucket.topic, asked: bucket.asked, correct: bucket.correct }))
      };
      const history = attempts().concat(record).slice(-MAX_ATTEMPTS);
      session = null;
      lastResult = { result, record, auto: !!auto };
      api.set(KEY, { attempts: history, active: null });
      drawResults(lastResult);
      return record;
    }

    function drawResults(state) {
      screen = "results";
      const { result, record, auto, expired } = state;
      const pct = result.count ? Math.round(result.score / result.count * 100) : 0;
      host.innerHTML =
        '<section class="panel stack" id="exam-results" aria-labelledby="exam-results-heading">' +
        '<h2 id="exam-results-heading">' + esc(S.results) + '</h2>' +
        (auto ? '<p class="notice" id="exam-auto-note" role="status">' + esc(expired ? S.expired : S.timeUp) + '</p>' : '') +
        '<p id="exam-score"><strong>' + esc(S.score) + ':</strong> <bdi dir="ltr"><span id="exam-score-value">' + result.score + '</span> / ' + result.count + '</bdi> — <bdi dir="ltr" id="exam-percent">' + pct + '%</bdi></p>' +
        '<h3>' + esc(S.breakdown) + '</h3>' +
        '<div class="table-wrap"><table id="exam-breakdown"><caption class="sr-only">' + esc(S.breakdown) + '</caption><thead><tr>' +
        '<th scope="col">' + esc(S.topicCol) + '</th><th scope="col">' + esc(S.askedCol) + '</th>' +
        '<th scope="col">' + esc(S.correctCol) + '</th><th scope="col">' + esc(S.pctCol) + '</th></tr></thead><tbody>' +
        result.byTopic.map(bucket =>
          '<tr data-topic="' + esc(bucket.topic) + '"><th scope="row">' + esc(topicTitle(bucket.topic)) + '</th>' +
          '<td><bdi dir="ltr">' + bucket.asked + '</bdi></td>' +
          '<td><bdi dir="ltr">' + bucket.correct + '</bdi></td>' +
          '<td><bdi dir="ltr">' + Math.round(bucket.correct / bucket.asked * 100) + '%</bdi></td></tr>').join("") +
        '<tr id="exam-total-row"><th scope="row">' + esc(S.total) + '</th>' +
        '<td><bdi dir="ltr">' + result.count + '</bdi></td>' +
        '<td><bdi dir="ltr">' + result.score + '</bdi></td>' +
        '<td><bdi dir="ltr">' + pct + '%</bdi></td></tr>' +
        '</tbody></table></div>' +
        '<h3>' + esc(S.review) + '</h3>' +
        '<ol id="exam-review" class="stack">' +
        result.rows.map((row, index) => {
          const question = row.question;
          const picked = row.picked >= 0 ? question.choices[row.picked] : S.noAnswer;
          return '<li class="panel" data-q="' + esc(question.id) + '" data-correct="' + (row.correct ? "1" : "0") + '">' +
            '<p><span class="pill"><bdi dir="ltr">' + (index + 1) + '</bdi></span> ' + esc(question.prompt) + '</p>' +
            '<p>' + esc(S.yourAnswer) + ': <strong>' + esc(picked) + '</strong></p>' +
            '<p>' + esc(S.correctAnswer) + ': <strong>' + esc(question.choices[answerIndex(question)]) + '</strong></p>' +
            (question.feedback ? '<p class="muted">' + esc(S.feedback) + ': ' + esc(question.feedback) + '</p>' : '') +
            (question.ref ? '<p class="muted">' + esc(S.reference) + ': <bdi dir="ltr">' + esc(question.ref) + '</bdi></p>' : '') +
            '</li>';
        }).join("") +
        '</ol>' +
        '<button type="button" class="button" id="exam-again">' + esc(S.again) + '</button>' +
        drawHistory() +
        '</section>';

      host.querySelector("#exam-again").addEventListener("click", () => drawSetup());
    }

    /* ---- resume ----------------------------------------------------------
       A stored paper is either still running (resume it with the real time
       left) or already expired (grade it as it stood, and say so).          */
    function restore() {
      const stored = store().active;
      if (!stored || typeof stored !== "object" || !Array.isArray(stored.order)) { drawSetup(); return; }
      const byId = new Set(pool(api).map(question => question.id));
      const valid = stored.order.length > 0 && stored.order.every(id => byId.has(id)) &&
        Number.isFinite(stored.endsAt) && Number.isFinite(stored.minutes);
      if (!valid) { api.set(KEY, { attempts: attempts(), active: null }); drawSetup(); return; }
      session = { v: 1, startedAt: Number(stored.startedAt) || Date.now(), endsAt: stored.endsAt, minutes: stored.minutes,
        topic: stored.topic || null, order: stored.order.slice(), answers: stored.answers && typeof stored.answers === "object" ? stored.answers : {} };
      if (Date.now() >= session.endsAt) {
        const result = grade(session);
        const record = {
          at: Date.now(), topic: session.topic, count: result.count, score: result.score, minutes: session.minutes,
          byTopic: result.byTopic.map(bucket => ({ topic: bucket.topic, asked: bucket.asked, correct: bucket.correct }))
        };
        api.set(KEY, { attempts: attempts().concat(record).slice(-MAX_ATTEMPTS), active: null });
        lastResult = { result, record, auto: true, expired: true };
        session = null;
        drawResults(lastResult);
        return;
      }
      drawRunning(session);
    }

    restore();

    return {
      start,
      submit: () => submit(false),
      state: () => ({ screen, session: session && { ...session, answers: { ...session.answers } }, result: lastResult }),
      bank: () => pool(api)
    };
  }

  let live = null;
  function render(root, api) {
    live = makeModule(api, root);
    return live;
  }

  if (typeof Academy !== "undefined" && Academy.register) {
    Academy.register({
      id: "mockexam",
      title: S.title,
      label: S.title,
      description: S.description,
      keywords: LANG === "ar"
        ? "اختبار تجريبي مؤقت محاكاة امتحان وقت محدد نتيجة بحسب الموضوع بنك الأسئلة"
        : "timed mock exam practice paper countdown results by topic question bank",
      links: [{
        title: S.title,
        text: S.description + " " + S.intro,
        tag: "question"
      }],
      render
    });
  }

  /* Programmatic handle: lets the page's own share/deep-link work later, and
     lets the regression suite drive a short paper without waiting minutes. */
  if (typeof window !== "undefined") {
    window.MockExam = {
      start: options => (live ? live.start(options) : null),
      submit: () => (live ? live.submit() : null),
      state: () => (live ? live.state() : null),
      bank: () => (live ? live.bank() : [])
    };
  }
})();
