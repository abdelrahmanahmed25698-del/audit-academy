(() => {
  'use strict';
  // Selected professional guides — official links verified by opening them when this edition was built (30 November 2026).
  // Access varies by source: every card carries an explicit access badge (Free / Free registration / Paid).
  // No standard text is republished here; the links take the reader to the official source only.
  const groups = [
    ['pl-standards', 'Official Texts and Their Issuing Bodies', 'The official text from the issuing or adopting body — the authoritative reference whenever there is any difference.'],
    ['pl-books', 'Open Textbook', 'A university textbook under an open licence, free to read and download — for building foundations or filling a gap quickly.'],
    ['pl-guides', 'Implementation Guides and Model Financial Statements', 'Implementation guidance and illustrative financial statements from global firms and regulators — explanation and application, not binding text.'],
    ['pl-cpd', 'Professional Development', 'Technical articles and free knowledge portals that keep you current between engagements and support your CPD hours.']
  ];
  // [groupId, publisher, title, version/note, benefit (one line), url, linkLabel]
  const resources = [
    ['pl-standards', 'IAASB · IFAC', 'IAASB Standards and Pronouncements Index', 'Updated continuously', 'One gateway to every pronouncement in effect or newly issued: search by standard number to reach its text, support material and effective date.', 'https://www.iaasb.org/standards-pronouncements', 'Open the index', 'Free'],
    ['pl-standards', 'SOCPA', 'Auditing Standards Adopted in Saudi Arabia', 'Arabic edition 2026 · April 2026 (translation of the IAASB 2025 edition)', 'The Saudi Organization for Chartered and Professional Accountants (SOCPA): the adopted Arabic text of the ISA, ISQM, ISRE, ISAE, ISSA and ISRS standards, with the adoption decision for each standard — your first reference for application inside the Kingdom.', 'https://socpa.org.sa/Socpa/Professional-standards/Auditing-Standards/2002.aspx', 'Open the SOCPA index', 'Free'],
    ['pl-standards', 'SOCPA', 'Accounting Standards Adopted in Saudi Arabia', 'Official adoption document from SOCPA · PDF', 'The adopted Arabic texts of the financial reporting standards, with the local amendments to each standard as adopted by SOCPA.', 'https://www.socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf', 'Open the adoption document', 'Free — official PDF published publicly'],
    ['pl-standards', 'IFRS Foundation', 'Official List of IFRS Standards', 'Free registration for basic access', 'The Foundation\'s official list of every issued standard, with each standard\'s page and amendments — the starting point before reading any standard\'s text.', 'https://www.ifrs.org/issued-standards/list-of-standards/', 'Open the list', 'Free registration'],
    ['pl-standards', 'IESBA · IFAC', 'International Code of Ethics — Official Code Page', 'The official page for the Code and its editions', 'The free starting point from IESBA: an introduction to the Code, its parts and its current editions, before buying the complete Handbook.', 'https://www.ethicsboard.org/iesba-code', 'Open the Code page', 'Free'],
    ['pl-books', 'OpenStax · Rice University', 'Principles of Accounting — Volume 1: Financial Accounting', 'Open licence CC BY-NC-SA · Free PDF', 'A complete university textbook on financial accounting, from double entry to the financial statements — a quick reference when reviewing an accounting foundation.', 'https://openstax.org/details/books/principles-financial-accounting', 'Open the book', 'Free'],
    ['pl-guides', 'IAASB · IFAC', 'IAASB Implementation Support Material — First-Time Implementation Guides', 'Official guides and support material from the issuing body', 'First-time implementation guides for ISQM 1, ISQM 2 and ISA 220 (Revised), and implementation support for the ISAs and ISSA — free practical guidance from IAASB itself; it does not replace the text of the standard.', 'https://www.iaasb.org/support-resources?keyword=&language=399&media_type=All&page=4', 'Open the support material', 'Free'],
    ['pl-guides', 'IFRS Foundation', 'IFRS 18 — Presentation and Disclosure in Financial Statements', 'Effective for periods beginning on or after 1 January 2027', 'The official standard page and its implementation material: the new subtotals, management-defined performance measures, and the principles of aggregation and disaggregation.', 'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-18-presentation-and-disclosure-in-financial-statements/', 'Open the standard page', 'Free'],
    ['pl-guides', 'Deloitte · IAS Plus', 'IAS Plus — The Global IFRS Portal', 'Daily news and updates', 'The fastest way to follow the Interpretations Committee\'s decisions and IASB and ISSB projects, with a structured summary of every standard and interpretation and the illustrative iGAAP statements.', 'https://www.iasplus.com/en', 'Open the portal', 'Free — some content with registration'],
    ['pl-guides', 'Deloitte · IAS Plus', 'Illustrative IFRS Financial Statements — First-Time Application of IFRS 18', 'Fictitious company statements · Direct PDF', 'The illustrative International GAAP Holdings statements showing the first-time application of IFRS 18: the new subtotals and the structure of the statement of profit or loss — a practical model when reviewing a client\'s first application.', 'https://iasplus.com/content/bbd2d28a-52b6-4dd4-b118-d91b32d6543b', 'Open the illustrative statements (PDF)', 'Free'],
    ['pl-guides', 'PwC', 'PwC — IFRS Reporting and the Viewpoint Platform', 'Guides and an updated accounting manual', 'PwC\'s official IFRS resources page: the Illustrative IFRS Financial Statements and IFRS Talks episodes are free; the complete accounting manual (Manual of Accounting) is via Viewpoint by subscription.', 'https://www.pwc.com/gx/en/services/audit-assurance/ifrs-reporting.html', 'Open the resources page', 'Free registration in part — full guides by paid subscription'],
    ['pl-guides', 'EY', 'EY — IFRS Technical Resources', 'Includes International GAAP and disclosure checklists', 'EY\'s technical guidance classified by topic (revenue, leases, financial instruments, presentation), with accounting checklists and the annual Good Group (International) illustrative statements.', 'https://www.ey.com/en_gl/technical/ifrs-technical-resources', 'Open the resources page', 'Free — some guides with registration'],
    ['pl-guides', 'KPMG', 'KPMG — Global Corporate Reporting Institute', 'The official kpmg.com/ifrs portal', 'KPMG\'s financial reporting and sustainability resources: the IFRS News bulletin and the illustrative annual statements guides are free; the complete Insights into IFRS guide is by subscription.', 'https://kpmg.com/ifrs', 'Open the portal', 'Free registration in part — full guides by paid subscription'],
    ['pl-guides', 'PwC', 'Illustrative IFRS Consolidated Financial Statements — VALUE IFRS Plc', 'Illustrative annual statements · Direct PDF', 'The complete illustrative consolidated statements of VALUE IFRS Plc, with PwC commentary on the disclosures — a practical model for the structure of the statements and notes.', 'https://www.pwc.ch/en/publications/2020/Illustrative%20IFRS%20consolidated%20financial%20statements%20for%202020%20year%20ends.pdf', 'Open the illustrative statements (PDF)', 'Free'],
    ['pl-guides', 'EY', 'Good Group (International) Illustrative Statements — IFRS 18', 'Illustrative statements for a year ending 31 December 2026 — check the version\'s publication date on EY\'s website before relying on it; the link is dated 9 December 2026', 'The Good Group (International) Limited illustrative statements under IFRS 18, from EY\'s International GAAP — a direct reference for the new presentation of the statement of profit or loss.', 'https://www.ey.com/content/dam/ey-unified-site/ey-com/en-gl/technical/ifrs-technical-resources/documents/ey-gl-good-group-ifrs-18-december-09-2026.pdf', 'Open the illustrative statements (PDF)', 'Free'],
    ['pl-guides', 'KPMG', 'Illustrative Disclosures — First-Time Application of IFRS 18', 'Guide to annual financial statements · October 2026 · Direct PDF', 'KPMG\'s illustrative disclosures guide for the first-time application of IFRS 18: statements of a fictitious multinational group applying the standard early.', 'https://assets.kpmg.com/content/dam/kpmgsites/xx/pdf/ifrg/2026/isg-2026-ifs-ifrs18.pdf', 'Open the illustrative disclosures (PDF)', 'Free'],
    ['pl-guides', 'Capital Market Authority (CMA)', 'Capital Market Authority (CMA) — Official Website and Regulations', 'Saudi regulator · Updated continuously', 'The official reference for the governance regulations of listed companies, offering rules and continuing obligations — the basis for checking a listed client\'s compliance with disclosure and governance requirements.', 'https://cma.gov.sa', 'Open the CMA website', 'Free'],
    ['pl-guides', 'Saudi Central Bank (SAMA)', 'Saudi Central Bank (SAMA) — Official Website', 'Saudi regulator · Updated continuously', 'The official reference for the laws and instructions governing banks and finance companies — essential when auditing financial-sector clients.', 'https://www.sama.gov.sa', 'Open the Central Bank website', 'Free'],
    ['pl-guides', 'Saudi Insurance Authority', 'Saudi Insurance Authority — Official Website', 'Saudi regulator · Updated continuously', 'The authorised regulator for the insurance sector since 23 November 2023 — the official reference for the laws and instructions governing insurers, essential when auditing insurance clients.', 'https://www.ia.gov.sa', 'Open the Insurance Authority website', 'Free'],
    ['pl-guides', 'ZATCA', 'Zakat, Tax and Customs Authority (ZATCA) — E-Invoicing (Fatoora)', 'Phase One and Phase Two requirements and technical specifications', 'Saudi regulator — the official reference for e-invoicing requirements and specifications — the basis for your check of the client\'s compliance and of its accounting system controls.', 'https://zatca.gov.sa/ar/E-Invoicing/Pages/default.aspx', 'Open the Fatoora page', 'Free'],
    ['pl-cpd', 'ACCA', 'ACCA — Technical Resources Search for Members and Practitioners', 'Free search of ACCA\'s technical library', 'Search the technical guidance and practical factsheets on standards, ethics and professional practice.', 'https://www.accaglobal.com/gb/en/technical-activities/technical-resources-search.html', 'Open the technical search', 'Free'],
    ['pl-cpd', 'IFAC', 'IFAC — Knowledge Gateway', 'Free articles and resources', 'Resources from the International Federation of Accountants on audit and assurance, ethics, support for small and medium practices (SMPs) and quality management implementation.', 'https://www.ifac.org/knowledge-gateway', 'Open the gateway', 'Free'],
  ];
  Academy.register({
    id: 'prolibrary',
    title: 'Selected professional guides',
    label: 'Selected professional guides',
    description: 'Selected official sources for the external auditor: standards texts from their issuing bodies, open textbooks, implementation guides and professional development resources — most are free or free with registration, and any paid content is marked with a clear access badge on its card.',
    keywords: 'Professional library official sources IAASB IFRS Foundation SOCPA OpenStax Deloitte IAS Plus iGAAP PwC Viewpoint EY KPMG ACCA IFAC ZATCA Fatoora IESBA external links',
    links: [...groups.map(([anchor, title, text]) => ({ title, text, anchor, tag: 'reference' })), ...resources.map((r, i) => ({ title: r[2], text: r[1] + ' · ' + r[4], anchor: 'pl-res-' + i, tag: 'reference' }))],
    render(root, api) {
      const e = api.escape;
      let active = 'all';
      const norm=s=>String(s||'').normalize('NFKC').toLowerCase().trim();
      let query='', access='all';
      const card = (r) => { const [g, pub, t, v, d, u, b, a] = r; return `<article class="ref-card" id="pl-res-${resources.indexOf(r)}" data-pl-group="${g}"><small><bdi dir="ltr" lang="en">${e(pub)}</bdi> · ${e(v)}${a ? ` · <span class="pill">Access: ${e(a)}</span>` : ''}</small><h3 dir="auto" lang="en">${e(t)}</h3><p>${e(d)}</p><div class="actions">${api.source(b, u)}</div></article>`; };
      function draw() {
        root.querySelectorAll('[data-pl-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plFilter === active)));
        root.querySelectorAll('[data-pl-access]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plAccess === access)));
        const terms = norm(query).split(/\s+/).filter(Boolean);
        const accOk = a => access === 'all' || (access === 'free' && /^Free(?! registration)/.test(a || '')) || (access === 'reg' && /registration/.test(a || '')) || (access === 'paid' && /[Pp]aid|subscription/.test(a || ''));
        let visible = 0;
        for (const c of root.querySelectorAll('.ref-card')) {
          const r = resources.find(x => x[2] === c.querySelector('h3').textContent);
          const ok = r && accOk(r[7]) && terms.every(t => norm(r[1] + ' ' + r[2] + ' ' + r[4]).includes(t));
          c.hidden = !ok; if (ok) visible++;
        }
        for (const sec of root.querySelectorAll('[data-pl-section]')) {
          const anyVisible = [...sec.querySelectorAll('.ref-card')].some(c => !c.hidden);
          sec.hidden = !(active === 'all' || sec.dataset.plSection === active) || !anyVisible;
        }
        const n = visible;
        root.querySelector('[data-pl-status]').textContent = (n === 1 ? '1 source' : n + ' sources') + ' · Access varies by the badge on each card (Free / Free registration / Paid) · Links last verified when this edition was built: 30 November 2026';
      }
      root.innerHTML = `
        <div class="stack">
          <section class="panel stack">
            <div class="section-head"><h2>How to Use This Library</h2></div>
            <p>Always start from the <strong>official text</strong>: the SOCPA Arabic edition for work inside the Kingdom, and the original IAASB or IFRS Foundation text when you need the English original. The global firms' guides and summaries explain and apply the standards, but they do not replace the text of a standard, and no binding text should be copied from them into a working paper.</p>
            <div class="filter-row" role="group" aria-label="Filter the library by section">
              <label>Search the library<input type="search" data-pl-q placeholder="Example: OpenStax, ZATCA Fatoora, IFRS 18"></label><button type="button" class="filter-chip" data-pl-filter="all">All <bdi>(${resources.length})</bdi></button>
              ${groups.map(([id, name]) => `<button type="button" class="filter-chip" data-pl-filter="${id}">${e(name)} <bdi>(${resources.filter(r => r[0] === id).length})</bdi></button>`).join('')}
            </div>
            <div class="filter-row" role="group" aria-label="Filter the library by access type"><button type="button" class="filter-chip" data-pl-access="all">All access types</button><button type="button" class="filter-chip" data-pl-access="free">Free</button><button type="button" class="filter-chip" data-pl-access="reg">Free registration</button><button type="button" class="filter-chip" data-pl-access="paid">Includes paid</button></div>
            <p class="muted" role="status" data-pl-status></p>
          </section>
          ${groups.map(([id, name, intro]) => `
          <section class="stack" data-pl-section="${id}">
            <div class="section-head" id="${id}" tabindex="-1"><h2>${e(name)} <bdi>(${resources.filter(r => r[0] === id).length})</bdi></h2></div>
            <p class="muted">${e(intro)}</p>
            ${id === 'pl-guides' ? `<h3>Big Four Guides and Models</h3><div class="ref-grid">${resources.filter(r => r[0] === id && /Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div><h3>Official and Regulatory Bodies</h3><div class="ref-grid">${resources.filter(r => r[0] === id && !/Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div>` : `${id === 'pl-guides' ? `<h3>Big Four Guides and Models</h3><div class="ref-grid">${resources.filter(r => r[0] === id && /Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div><h3>Official and Regulatory Bodies</h3><div class="ref-grid">${resources.filter(r => r[0] === id && !/Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div>` : `<div class="ref-grid">${resources.filter(r => r[0] === id).map(card).join('')}</div>`}`}
          </section>`).join('')}
          <section class="panel stack">
            <h2>Limits of Use</h2>
            <p class="muted">Access is not entirely free for every source: some complete guides (such as PwC's Manual of Accounting and KPMG's Insights into IFRS) are paid-subscription publications, some sources (the IFRS Foundation, SOCPA and PwC's Viewpoint platform) offer basic access after free registration, and SOCPA's portal may ask you to sign in. The 'Access' badge on each card is the reference. The full texts of the standards are copyrighted by their issuing bodies; this page only links to them and does not republish them. If any summary or guide differs from the adopted text, the adopted text prevails.</p>
            <div class="actions">${api.link('standards', 'Complete Standards Index')} ${api.link('documents', 'Open library — 59 free sources')} ${api.link('sources', 'Sources and How to Use')}</div>
          </section>
        </div>`;
      root.querySelectorAll('.filter-row').forEach(row => row.addEventListener('click', ev => {
        const b = ev.target.closest('[data-pl-filter]');
        if (b) { active = b.dataset.plFilter; draw(); return; }
        const a2 = ev.target.closest('[data-pl-access]');
        if (a2) { access = a2.dataset.plAccess; draw(); }
      }));
      root.querySelector('[data-pl-q]').addEventListener('input', ev => { query = ev.target.value; draw(); });
      draw();
    }
  });
})();
