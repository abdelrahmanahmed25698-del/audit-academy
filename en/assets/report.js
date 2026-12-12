/* Learner progress report — computed entirely from this browser's stored practice
 * records. No network, no accounts, no new storage key: it reads the same
 * `practice` map the quiz, the term drill and the review queue write.
 *
 * Every number here is a direct function of that map, so it can be re-derived
 * and checked; the limits paragraph states exactly what the data cannot tell. */
(function () {
  "use strict";

  var TERM_PREFIX = "term:";
  var MIN_ATTEMPTS = 3;   // a topic needs this many answered questions before it is called strong or weak
  var STRONG_RATE = 0.75;
  var WEAK_RATE = 0.5;

  var COPY = {
    lang: "en",
    title: "Your progress report",
    intro: "Computed in this browser from your saved practice records. Nothing is sent anywhere.",
    labels: {
      answered: "Questions answered",
      ofBank: "of {total} in the question bank",
      dueNow: "Due for review now",
      scheduled: "Scheduled ahead",
      streak: "Longest correct streak",
      streakUnit: "consecutive correct answers",
      consolidated: "Consolidated",
      consolidatedNote: "answered correctly twice in a row or more",
      lastCorrect: "Last answer correct",
      misses: "Last answer wrong",
      terms: "Glossary terms practised",
      strength: "Strengths",
      weak: "Weak topics",
      topics: "Topic by topic",
      topic: "Topic",
      rate: "Last answer correct",
      none: "Not enough answers yet to judge a topic — three answered questions in a topic is the minimum.",
      noneWeak: "No topic is below the weakness threshold yet.",
      exportCsv: "Download the report (CSV)",
      exportJson: "Download the report (JSON)",
      exported: "Report downloaded: {name}",
      limitsTitle: "What this report can and cannot tell you",
      limits: [
        "It only sees what this browser has stored: the last answer to each question, the correct streak, the wrong count and the next review date.",
        "It is not a score or a certificate. It does not measure time spent, effort, or how well you would do in an exam.",
        "Questions answered on another device, in a private window, or in the other language version are not included.",
        "If you clear this browser's data, the report starts again from nothing. Use Export on this page to keep a copy."
      ],
      empty: "Answer a question in Lessons & applied cases, or review a term, and the report fills in here.",
      generated: "Computed at",
      termsUnit: "terms",
      topicNames: {
        acceptance: "Acceptance and independence",
        risk: "Risk assessment",
        accounts: "Account balances and assertions",
        materiality: "Materiality and sampling",
        report: "Reporting and conclusions",
        evidence: "Evidence and procedures",
        recognition: "Revenue and recognition",
        reporting: "Financial reporting",
        terms: "Glossary terms"
      }
    }
  };

  function num(value) {
    var n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function count(value) {
    return Math.max(0, Math.trunc(num(value)));
  }

  /* Keep only records the site itself would accept: seen > 0 means answered. */
  function normalize(practice) {
    var out = {};
    if (!practice || typeof practice !== "object" || Array.isArray(practice)) return out;
    Object.keys(practice).forEach(function (id) {
      var rec = practice[id];
      if (!rec || typeof rec !== "object" || Array.isArray(rec)) return;
      var seen = count(rec.seen);
      if (seen <= 0) return;
      out[id] = {
        correct: rec.correct === true,
        streak: count(rec.streak),
        wrong: count(rec.wrong),
        seen: seen,
        due: num(rec.due)
      };
    });
    return out;
  }

  function bankIndex(questions) {
    var index = new Map();
    (Array.isArray(questions) ? questions : []).forEach(function (question) {
      if (!question || question.id === undefined || question.id === null) return;
      var id = String(question.id);
      if (!index.has(id)) index.set(id, question);
    });
    return index;
  }

  function topicOf(id, index) {
    if (id.indexOf(TERM_PREFIX) === 0) return "terms";
    var question = index.get(id);
    var topic = question && question.topic ? String(question.topic) : "other";
    return topic || "other";
  }

  function compute(practice, questions, now) {
    var records = normalize(practice);
    var index = bankIndex(questions);
    var at = num(now) || Date.now();
    var topics = new Map();
    var answered = 0, dueNow = 0, scheduled = 0, longestStreak = 0, consolidated = 0, lastCorrect = 0, misses = 0;

    Object.keys(records).forEach(function (id) {
      var rec = records[id];
      var key = topicOf(id, index);
      if (!topics.has(key)) {
        topics.set(key, { topic: key, answered: 0, lastCorrect: 0, misses: 0, consolidated: 0, dueNow: 0, scheduled: 0, longestStreak: 0 });
      }
      var row = topics.get(key);
      answered += 1;
      row.answered += 1;
      if (rec.correct) { row.lastCorrect += 1; lastCorrect += 1; } else { row.misses += 1; misses += 1; }
      if (rec.streak >= 2) { row.consolidated += 1; consolidated += 1; }
      if (rec.streak > row.longestStreak) row.longestStreak = rec.streak;
      if (rec.streak > longestStreak) longestStreak = rec.streak;
      if (rec.due <= at) { row.dueNow += 1; dueNow += 1; } else { row.scheduled += 1; scheduled += 1; }
    });

    var bankIds = Array.from(index.keys()).filter(function (id) { return id.indexOf(TERM_PREFIX) !== 0; });
    var unseen = bankIds.filter(function (id) { return !records[id]; }).length;

    var rows = Array.from(topics.values()).map(function (row) {
      return Object.assign({}, row, { rate: row.answered ? row.lastCorrect / row.answered : 0 });
    }).sort(function (a, b) {
      return b.answered - a.answered || String(a.topic).localeCompare(String(b.topic));
    });

    var eligible = rows.filter(function (row) { return row.answered >= MIN_ATTEMPTS; });
    var strengths = eligible.filter(function (row) { return row.rate >= STRONG_RATE; })
      .sort(function (a, b) { return b.rate - a.rate || b.answered - a.answered; });
    var weak = eligible.filter(function (row) { return row.rate < WEAK_RATE; })
      .sort(function (a, b) { return a.rate - b.rate || b.misses - a.misses; });

    return {
      generatedAt: at,
      answered: answered,
      unseen: unseen,
      bankSize: bankIds.length,
      dueNow: dueNow,
      scheduled: scheduled,
      longestStreak: longestStreak,
      consolidated: consolidated,
      lastCorrect: lastCorrect,
      misses: misses,
      topics: rows,
      strengths: strengths,
      weak: weak,
      terms: rows.filter(function (row) { return row.topic === "terms"; })[0] || null,
      threshold: { minAttempts: MIN_ATTEMPTS, strongRate: STRONG_RATE, weakRate: WEAK_RATE }
    };
  }

  /* ---- export ------------------------------------------------------------ */

  function csvCell(value) {
    var text = String(value === undefined || value === null ? "" : value);
    var numeric = typeof value === "number" || /^[+-]?\d+(?:\.\d+)?$/.test(text);
    if (!numeric && /^[\s\uFEFF]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function csv(model, copy) {
    var L = (copy || COPY).labels;
    var name = function (topic) { return (L.topicNames && L.topicNames[topic]) || topic; };
    var rows = [
      ["Audit Academy — progress report", ""],
      [L.generated, new Date(model.generatedAt).toISOString()],
      ["", ""],
      [L.answered, model.answered],
      [L.dueNow, model.dueNow],
      [L.scheduled, model.scheduled],
      [L.streak, model.longestStreak],
      [L.consolidated, model.consolidated],
      [L.lastCorrect, model.lastCorrect],
      [L.misses, model.misses],
      ["", ""],
      [L.topic, L.answered, L.lastCorrect, L.misses, L.consolidated, L.dueNow, L.scheduled, L.streak]
    ];
    model.topics.forEach(function (row) {
      rows.push([name(row.topic), row.answered, row.lastCorrect, row.misses, row.consolidated, row.dueNow, row.scheduled, row.longestStreak]);
    });
    return "\ufeff" + rows.map(function (row) { return row.map(csvCell).join(","); }).join("\r\n");
  }

  function json(model, practice, copy) {
    return JSON.stringify({
      type: "audit-academy-progress-report",
      version: 1,
      lang: (copy || COPY).lang,
      generatedAt: new Date(model.generatedAt).toISOString(),
      summary: {
        answered: model.answered,
        unseen: model.unseen,
        dueNow: model.dueNow,
        scheduled: model.scheduled,
        longestStreak: model.longestStreak,
        consolidated: model.consolidated,
        lastAnswerCorrect: model.lastCorrect,
        lastAnswerWrong: model.misses
      },
      topics: model.topics,
      strengths: model.strengths.map(function (row) { return row.topic; }),
      weak: model.weak.map(function (row) { return row.topic; }),
      thresholds: model.threshold,
      records: normalize(practice)
    }, null, 2);
  }

  function saveFile(name, text, mime) {
    var blob = new Blob([text], { type: mime });
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ---- rendering --------------------------------------------------------- */

  function escapeHtml(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function topicName(topic, copy) {
    var L = (copy || COPY).labels;
    return (L.topicNames && L.topicNames[topic]) || String(topic).replace(/[-_]+/g, " ");
  }

  function pct(rate) {
    return Math.round(rate * 100) + "%";
  }

  function html(model, copy) {
    var C = copy || COPY, L = C.labels;
    var stat = function (value, label, note) {
      return '<div class="study-stat"><strong dir="ltr">' + escapeHtml(value) + "</strong><span>" + escapeHtml(label) +
        (note ? ' <small class="muted">' + escapeHtml(note) + "</small>" : "") + "</span></div>";
    };
    var body = model.answered
      ? '<div class="report-stats">' +
          stat(model.answered + (model.bankSize ? " / " + model.bankSize : ""), L.answered, model.bankSize ? L.ofBank.replace("{total}", model.bankSize) : "") +
          stat(model.dueNow, L.dueNow) +
          stat(model.scheduled, L.scheduled) +
          stat(model.longestStreak, L.streak, L.streakUnit) +
          stat(model.consolidated, L.consolidated, L.consolidatedNote) +
        "</div>" +
        '<div class="report-lists">' +
          '<div><h3>' + escapeHtml(L.strength) + "</h3>" +
            (model.strengths.length
              ? "<ul>" + model.strengths.map(function (row) {
                  return "<li>" + escapeHtml(topicName(row.topic, C)) + ' <span dir="ltr" class="muted">' + row.lastCorrect + " / " + row.answered + " · " + pct(row.rate) + "</span></li>";
                }).join("") + "</ul>"
              : '<p class="muted">' + escapeHtml(L.none) + "</p>") +
          "</div>" +
          '<div><h3>' + escapeHtml(L.weak) + "</h3>" +
            (model.weak.length
              ? "<ul>" + model.weak.map(function (row) {
                  return "<li>" + escapeHtml(topicName(row.topic, C)) + ' <span dir="ltr" class="muted">' + row.lastCorrect + " / " + row.answered + " · " + pct(row.rate) + "</span></li>";
                }).join("") + "</ul>"
              : '<p class="muted">' + escapeHtml(L.noneWeak) + "</p>") +
          "</div>" +
        "</div>" +
        '<h3>' + escapeHtml(L.topics) + "</h3>" +
        '<div class="report-table"><table><thead><tr><th scope="col">' + escapeHtml(L.topic) + '</th><th scope="col">' + escapeHtml(L.answered) +
          '</th><th scope="col">' + escapeHtml(L.lastCorrect) + '</th><th scope="col">' + escapeHtml(L.dueNow) + '</th><th scope="col">' + escapeHtml(L.streak) + "</th></tr></thead><tbody>" +
          model.topics.map(function (row) {
            return "<tr><th scope=\"row\">" + escapeHtml(topicName(row.topic, C)) + "</th>" +
              '<td dir="ltr">' + row.answered + "</td>" +
              '<td dir="ltr">' + row.lastCorrect + " / " + row.answered + "</td>" +
              '<td dir="ltr">' + row.dueNow + "</td>" +
              '<td dir="ltr">' + row.longestStreak + "</td></tr>";
          }).join("") +
        "</tbody></table></div>"
      : '<p class="muted">' + escapeHtml(L.empty) + "</p>";

    return '<div class="section-head"><div><h2>' + escapeHtml(C.title) + "</h2><p class=\"muted\">" + escapeHtml(C.intro) + "</p></div>" +
      '<div class="actions"><button type="button" class="button" data-report-csv>' + escapeHtml(L.exportCsv) + "</button>" +
      '<button type="button" class="button" data-report-json>' + escapeHtml(L.exportJson) + "</button></div></div>" +
      body +
      '<p class="muted" id="report-status" role="status"></p>' +
      '<details class="report-limits"><summary>' + escapeHtml(L.limitsTitle) + "</summary><ul>" +
      L.limits.map(function (line) { return "<li>" + escapeHtml(line) + "</li>"; }).join("") + "</ul></details>";
  }

  function mount(root, api) {
    var slot = root.querySelector("[data-progress-report]");
    if (!slot || !api || typeof api.get !== "function") return null;
    if (slot.__progressReport) { slot.__progressReport.redraw(); return slot.__progressReport; }

    var copy = COPY;
    var draw = function () {
      var practice = api.get("practice", {});
      var questions = typeof api.questionBank === "function" ? api.questionBank() : [];
      var model = compute(practice, questions, Date.now());
      slot.innerHTML = html(model, copy);
      var status = slot.querySelector("#report-status");
      var announce = function (name) {
        if (status) status.textContent = copy.labels.exported.replace("{name}", name);
      };
      var csvButton = slot.querySelector("[data-report-csv]");
      if (csvButton) csvButton.addEventListener("click", function () {
        var name = "audit-academy-progress-report.csv";
        saveFile(name, csv(model, copy), "text/csv;charset=utf-8");
        announce(name);
      });
      var jsonButton = slot.querySelector("[data-report-json]");
      if (jsonButton) jsonButton.addEventListener("click", function () {
        var name = "audit-academy-progress-report.json";
        saveFile(name, json(model, practice, copy), "application/json");
        announce(name);
      });
      slot.dataset.reportAnswered = String(model.answered);
      return model;
    };

    var current = draw();
    var listener = function (event) {
      var key = event && event.detail ? event.detail.key : "";
      if (key !== "practice" && key !== "restore" && key !== "role") return;
      if (!slot.isConnected) { document.removeEventListener("academy:update", listener); return; }
      current = draw();
    };
    document.addEventListener("academy:update", listener);
    slot.__progressReport = { model: function () { return current; }, redraw: draw };
    return slot.__progressReport;
  }

  window.ProgressReport = {
    compute: compute,
    normalize: normalize,
    csv: csv,
    json: json,
    html: html,
    mount: mount,
    copy: COPY,
    thresholds: { minAttempts: MIN_ATTEMPTS, strongRate: STRONG_RATE, weakRate: WEAK_RATE }
  };
})();
