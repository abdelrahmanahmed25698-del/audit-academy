"use strict";
/* videosgallery.js — معرض الفيديوهات: كل الفيديوهات العربية المنشورة في صفحة واحدة.
 * المشغّلات نفسها تأتي من videos.js عبر فتحات [data-academy-video]؛ هذا الملف يرتّبها فقط.
 *
 * قاعدتان تمنعان التناقض الذي كان في الصفحة:
 *  1) العنوان: core.js يبني <h1 id="title-videos"> من title المسجَّل هنا، ويرسم هذه
 *     الوحدة داخل .view-body — فلا تُصدر الوحدة <h1> ثانيًا (كان هذا سبب العنوانين).
 *  2) العدد: كل عدد معروض مشتق من IDS أو من window.__CHAPTERED_VIDEOS، ولا رقم مكتوب بيد،
 *     فلا يقول الرأس "104" ويقول النص "60 من 104" كأنهما عددان مختلفان.
 */
(function () {
  const IDS = "1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104".split(",");
  const total = IDS.length;
  /* عدد الفيديوهات التي لها فصول: يُشتق من videos.js، ويُهمَل إن كان خارج المدى. */
  const chaptered = (function () {
    const n = Number(window.__CHAPTERED_VIDEOS);
    return Number.isFinite(n) && n > 0 && n <= total ? n : 0;
  })();

  const L = {
    title: "الفيديوهات التعليمية",
    label: "الفيديوهات التعليمية",
    description: total + " فيديو عربي في صفحة واحدة: فيديو قصير لكل موضوع، وكل فيديو مضمَّن أيضًا داخل درسه أو صفحة معياره.",
    introTitle: "كل الفيديوهات في مكان واحد",
    intro: "هذه كل الفيديوهات العربية المنشورة: " + total + " فيديو. الفيديو نفسه مضمَّن أيضًا داخل درسه أو صفحة معياره، وتقدر تروح <a href=\"/learn/\">للدروس</a> لتقرأ وتتدرّب، أو تتصفّح <a href=\"/catalog/\">الدليل</a>.",
    chapterNote: "من أصل " + total + " فيديو، " + chaptered + " فيديو فيه فصول بأقسام واضحة تحت المشغّل: اضغط اسم القسم لتبدأ منه.",
    indexLabel: "فيديو"
  };

  function render(root) {
    const cards = IDS.map(function (id, i) {
      return '<li class="video-card">' +
        '<div class="video-frame" data-academy-video="' + id + '"></div>' +
        '<p class="video-index">' + L.indexLabel + " " + (i + 1) + " / " + total + "</p>" +
        "</li>";
    }).join("");

    root.innerHTML =
      '<section class="panel" aria-labelledby="videos-intro-title">' +
        '<h2 id="videos-intro-title">' + L.introTitle + "</h2>" +
        "<p>" + L.intro + "</p>" +
        (chaptered ? '<p class="video-note">' + L.chapterNote + "</p>" : "") +
      "</section>" +
      '<ul class="video-gallery" role="list">' + cards + "</ul>";

    if (window.AcademyVideos && typeof window.AcademyVideos.scan === "function") {
      window.AcademyVideos.scan(root);
    }
  }

  Academy.register({ id: "videos", title: L.title, label: L.label, description: L.description, render: render });
})();
