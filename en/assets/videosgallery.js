"use strict";
/* videosgallery.js — Video gallery: every published English video on one page.
 * The players themselves come from videos.js via [data-academy-video] slots; this file only arranges them.
 *
 * Two rules keep the page from contradicting itself:
 *  1) Heading: core.js builds <h1 id="title-videos"> from the registered title and renders this module
 *     inside .view-body — so the module must not emit its own <h1> (that produced two headings).
 *  2) Counts: every number shown is derived from IDS or window.__CHAPTERED_VIDEOS, never typed by hand,
 *     so the header and the body cannot disagree about how many videos exist.
 */
(function () {
  const IDS = "1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,48,49,52,53,54,55,56,57,60,61,63,64,68,70,72,73,74,76,77,78,79,80,81,82".split(",");
  const total = IDS.length;
  /* Chaptered videos come from videos.js; ignored when absent or out of range. */
  const chaptered = (function () {
    const n = Number(window.__CHAPTERED_VIDEOS);
    return Number.isFinite(n) && n > 0 && n <= total ? n : 0;
  })();

  const L = {
    title: "Teaching videos",
    label: "Teaching videos",
    description: total + " published videos on a single page: one short video per topic, each also embedded inside its lesson or its standard's page.",
    introTitle: "Every video in one place",
    intro: "These are all the published English videos: " + total + ". Each one is also embedded inside its lesson or its standard's page. Read and practise in <a href=\"/learn/\">the lessons</a>, or browse <a href=\"/catalog/\">the catalogue</a>.",
    chapterNote: "Of those " + total + " videos, " + chaptered + " have named chapters under the player: click a chapter title to start there.",
    indexLabel: "Video"
  };

  function render(root) {
    const cards = IDS.map(function (id, i) {
      return '<li class="video-card">' +
        '<div class="video-frame" data-academy-video="' + id + '"></div>' +
        '<p class="video-index">' + L.indexLabel + " " + (i + 1) + " of " + total + "</p>" +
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
