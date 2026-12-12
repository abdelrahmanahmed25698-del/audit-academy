/* indexnav.js — turns the navigation drawer (#rail > #navigation) into the
   complete site index: every registered Academy route, grouped, one tap away.
 *
 * Why this file exists: core.js builds the drawer nav from its own hardcoded
 * `groups` table, which omits registered routes such as `companies` and
 * `oci` — the drawer was not a full index. The module registry itself
 * is closure-private (Academy exposes only {register, start}), so the route
 * inventory is declared here, with each module's own registered label/title
 * and the same icon language as core.js iconPaths.
 *
 * Markup contract (kept identical to core.js's own render so all existing
 * behaviour keeps working untouched): .nav-group > .nav-heading + a.nav-link
 * [data-page][href="#<id>"]. core.js show() syncs aria-current across every
 * .nav-link on each navigation, toggleMenu() focuses the current link, the
 * focus trap scans #rail links, and show() closes the drawer after a tap.
 *
 * Load order: this script is loaded AFTER the inline Academy.start() call in
 * index.html, so it replaces core's incomplete render before first paint of
 * the drawer (the drawer is display:none until opened). */
(() => {
  'use strict';

  const ICONS = {
    home: 'M3 10 12 3l9 7v10H3z M9 20v-6h6v6',
    catalog: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
    roadmap: 'M5 19V5 M5 5h11l-2 3 2 3H5 M19 19v-6 M19 13H9',
    learn: 'M4 5h7l1 2 1-2h7v14h-7l-1 2-1-2H4z M12 7v14',
    progress: 'M4 20h16 M7 16v-5 M12 16V7 M17 16V4',
    engagement: 'M3 7h7l2 2h9v11H3z M6 13h9 M6 16h6',
    companies: 'M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16 M16 9h3a1 1 0 0 1 1 1v11 M3 21h18 M8 7h2 M8 11h2 M8 15h2',
    statements: 'M5 3h11l3 3v15H5z M8 9h8 M8 13h8 M8 17h5',
    ifrs18: 'M3 5h7v14H3z M14 5h7v14h-7z M5 9h3 M16 9h3 M5 13h3 M16 13h3',
    reportdoc: 'M5 3h11l3 3v15H5z M8 9h8 M8 13h8 M8 17h5',
    calculators: 'M5 3h14v18H5z M8 6h8v3H8z M8 13h1 M12 13h1 M16 13h1 M8 17h1 M12 17h1 M16 17h1',
    map: 'M3 4h6v5H3z M15 15h6v5h-6z M6 9v8h9 M15 4h6v5h-6z M9 6h6',
    itemexam: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13 M15.5 15.5 21 21 M7.5 9h6 M7.5 12.5h4',
    assertions: 'M4 5h16v14H4z M8 11l2.5 2.5L16 8 M8 16h8',
    isa315: 'M3 4h6v5H3z M15 15h6v5h-6z M6 9v8h9 M15 4h6v5h-6z M9 6h6',
    judgement: 'M12 3v18 M5 7l7-4 7 4 M3 13l2-6 2 6a3.5 3.5 0 0 1-4 0 M17 13l2-6 2 6a3.5 3.5 0 0 1-4 0 M8 21h8',
    revenuedesk: 'M3 17c3-1 6-4 7-8l4-5 3 3-5 4c-4 1-7 4-8 6z M3 21h18',
    sampling: 'M4 19V9 M9 19V5 M14 19v-8 M19 19V7 M3 19h18',
    practicehub: 'M12 3l8 4v5c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V7z M9 12l2 2 4-4',
    reviewroom: 'M4 5h16v11H4z M8 20h8 M12 16v4 M8 9l3 3 5-5',
    quality: 'M12 21s-7-4.6-9-10a5.2 5.2 0 0 1 9-3.6A5.2 5.2 0 0 1 21 11c-2 5.4-9 10-9 10z M12 3v18',
    policyregister: 'M5 3h14v18l-7-3-7 3z M9 8h6 M9 12h6',
    standards: 'M6 3h12v18H6z M9 7h6 M9 11h6 M9 15h4',
    oci: 'M12 3a9 9 0 1 0 9 9H12z M14.5 2.5V10H22',
    documents: 'M6 2h9l4 4v16H6z M15 2v4h4 M9 12h6 M9 16h6',
    prolibrary: 'M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M4 19a2 2 0 0 0 2 2h13',
    library: 'M4 4h4v16H4z M10 4h4v16h-4z M16 5l3-1 3 15-3 1z',
    glossary: 'M4 5h16 M4 12h16 M4 19h10',
    sources: 'M10 13l4-4 M8 15l-2 2a3 3 0 0 1-4-4l5-5a3 3 0 0 1 4 0 M16 9l2-2a3 3 0 0 1 4 4l-5 5a3 3 0 0 1-4 0'
  };

  /* Every registered route in the app (26), grouped for the index.
     Labels are the modules' registered label (fallback: title). */
  const GROUPS = [
    ['Learn & Track', [
      ['home', 'Home'],
      ['catalog', 'Academy Catalog'],
      ['roadmap', 'Learning Plan'],
      ['learn', 'Learning Paths'],
      ['progress', 'Progress and Notes']
    ]],
    ['Labs & Cases', [
      ['engagement', 'Real estate audit engagement'],
      ['companies', 'Applying It to Companies'],
      ['statements', 'Financial Statements'],
      ['ifrs18', 'IFRS 18'],
      ['reportdoc', 'The Report as a Document'],
      ['calculators', 'Simulators & Calculators'],
      ['map', 'Risk Map']
    ]],
    ['Professional Practice', [
      ['assertions', 'Assertions'],
      ['itemexam', 'Line-Item Examination'],
      ['estimates', 'Accounting Estimates & Judgements'],
      ['judgement', 'Judgement Assessments'],
      ['revenuedesk', 'Revenue Evidence Lab'],
      ['sampling', 'Sampling Studio'],
      ['practicehub', 'Professional Practice Hub'],
      ['reviewroom', 'File Review Room'],
      ['quality', 'Quality Room'],
      ['policyregister', 'Quality & Independence Policies']
    ]],
    ['Standards & Libraries', [
      ['standards', 'The Full Standards'],
      ['isa315', 'ISA 315 Summary'],
      ['oci', 'Other Comprehensive Income (OCI)'],
      ['documents', 'Open library — 59 free sources'],
      ['prolibrary', 'Selected professional guides'],
      ['library', 'Lessons & applied cases']
    ]],
    ['Quick Reference', [
      ['glossary', 'Glossary'],
      ['termdrill', 'Term drill'],
      ['sources', 'Sources and How to Use']
    ]]
  ];

  const nav = document.getElementById('navigation');
  if (!nav) return;

  const icon = id => '<svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="' + (ICONS[id] || ICONS.engagement) + '"/></svg>';
  const total = GROUPS.reduce((n, [, items]) => n + items.length, 0);

  nav.innerHTML =
    '<p class="nav-intro">Academy index — every section in one place (' + total + ' sections).</p>' +
    GROUPS.map(([heading, items]) =>
      '<div class="nav-group"><div class="nav-heading">' + heading +
      '<span class="nav-count">' + items.length + '</span></div>' +
      items.map(([id, label]) =>
        '<a class="nav-link" data-page="' + id + '" href="#' + id + '">' + icon(id) + label + '</a>'
      ).join('') + '</div>'
    ).join('');

  /* core.js start() already ran show() for the initial route before this
     render replaced the links, so re-apply the current-page marker once.
     Later navigations are re-synced by core.js show() itself. */
  let current = 'home';
  try {
    const seg = decodeURIComponent(location.hash.replace(/^#/, '')).split('/')[0];
    const known = new Set([...nav.querySelectorAll('.nav-link')].map(a => a.dataset.page));
    if (seg && known.has(seg)) current = seg;
  } catch (e) { /* keep home */ }
  nav.querySelectorAll('.nav-link').forEach(a => {
    if (a.dataset.page === current) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
})();
