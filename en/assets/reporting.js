
(() => {
  "use strict";

  const sources = {
    standard: "https://www.ifrs.org/issued-standards/list-of-standards/ifrs-18-presentation-and-disclosure-in-financial-statements/",
    implementation: "https://www.ifrs.org/supporting-implementation/supporting-materials-by-ifrs-standards/ifrs-18/",
    mapping: "https://www.ifrs.org/content/dam/ifrs/project/primary-financial-statements/ifrs-standard/reference-material-for-ifrs18.pdf",
    taxonomy: "https://www.ifrs.org/content/dam/ifrs/publications/amendments/english/2025/iasb-tu-2025-1-ifrs18.pdf",
    soCPA: "https://www.socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf",
    cash: "https://www.ifrs.org/issued-standards/list-of-standards/ias-7-statement-of-cash-flows/",
    interim: "https://www.ifrs.org/issued-standards/list-of-standards/ias-34-interim-financial-reporting/",
    audit: "https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance"
  };

  const categories = {
    operating: "Operating",
    investing: "Investing",
    financing: "Financing",
    tax: "Zakat and income taxes",
    discontinued: "Discontinued operations"
  };

  // Amounts are in SAR millions. Both scenarios use the same recognition and measurement.
  const lines = [
    {id:"development", label:"Revenue from the sale of developed units", amount:180, category:"operating", basis:"Revenue recognised under IFRS 15 from the sale of units held for sale in the ordinary course of business. IFRS 18.52."},
    {id:"cogs", label:"Cost of units sold", amount:-122, category:"operating", basis:"Inventory cost relating to operating revenue. Cost of sales is presented separately if the function-of-expense presentation includes a cost of sales function. IFRS 18.52 and 82(a)."},
    {id:"distribution", label:"Selling and distribution", amount:-7, category:"operating", basis:"Operating selling costs. IFRS 18.52, and presentation of expenses in accordance with 78–83."},
    {id:"admin", label:"General and administrative", amount:-19, restructuring:-5, category:"operating", basis:"Includes 5 million of restructuring expense. The infrequency of the expense does not determine its classification. IFRS 18.52."},
    {id:"equip", label:"Gain on sale of operating equipment", amount:2, category:"operating", basis:"The equipment is used together with other resources in development, and its return does not arise largely independently. IFRS 18.52–54 and B46–B49."},
    {id:"rent", label:"Rental income from investment property", amount:14, category:"property", basis:"Income from property that generates a largely independent return. It moves to operating if investing in such property is a main business activity of the group. IFRS 18.53–55 and 58."},
    {id:"propertyCost", label:"Direct operating costs of investment property", amount:-4, category:"property", basis:"Direct property expenses follow the classification of income and expenses for those assets in accordance with IFRS 18.54 and 58."},
    {id:"fair", label:"Fair value gain on investment property", amount:8, category:"property", basis:"Fair value change under the assumed IAS 40 model; its classification follows the outcome of the assessment of the investing activity. IFRS 18.54 and 58."},
    {id:"associate", label:"Share of profit of an equity-accounted associate", amount:3, category:"investing", basis:"The share of the results of equity-accounted investments is classified as investing, and this treatment remains even where there is a main investing activity. IFRS 18.53(a) and 55(a)."},
    {id:"interestIn", label:"Return on cash and deposits classified as cash equivalents", amount:1, category:"investing", basis:"In this example, the group does not invest in financial assets as a main business activity and does not provide financing to customers as a main business activity. The main investing activity in property does not move this return to operating. IFRS 18.53(b) and 56."},
    {id:"interestOut", label:"Cost of a bank loan recognised as an expense", amount:-9, category:"financing", basis:"The loan arises from a transaction that involves only the raising of finance. The group does not provide financing to customers as a main business activity. IFRS 18.59–60."},
    {id:"lease", label:"Interest on lease liabilities", amount:-1, category:"financing", basis:"Interest identified in applying another Standard, arising from a liability that does not arise only from raising finance, is classified in financing. IFRS 18.59(b), 61 and B53."},
    {id:"zakat", label:"Zakat expense", amount:-2, category:"tax", basis:"The SOCPA amendment to paragraphs 47 and 67 applies, and zakat expense is presented, in accordance with the amended Zakat Standard issued by SOCPA, within the zakat and income taxes category."},
    {id:"tax", label:"Income tax expense for continuing operations", amount:-8, category:"tax", basis:"Tax recognised in the statement of profit or loss in accordance with IAS 12 falls within the income tax category, and the category includes zakat in the version endorsed in Saudi Arabia. IFRS 18.67."},
    {id:"discontinued", label:"Loss from a discontinued operation, net of tax", amount:-3, category:"discontinued", basis:"The example assumes that the discontinued operation represents a separate major line of business that met the definition in IFRS 5. The net result after tax is presented in the discontinued operations category. IFRS 18.68 and IFRS 5.32–33."}
  ];

  const oldRows = [
    ["Revenue from sale of units", ["development"]],
    ["Cost of sales", ["cogs"]],
    ["Gross profit", ["development","cogs"], true],
    ["Selling and distribution", ["distribution"]],
    ["General and administrative", ["admin"]],
    ["Gain on sale of operating equipment", ["equip"]],
    ["Rental income from investment property", ["rent"]],
    ["Investment property operating costs", ["propertyCost"]],
    ["Gain on measurement of investment property", ["fair"]],
    ["Share of results of associates", ["associate"]],
    ["Income from deposits and cash equivalents", ["interestIn"]],
    ["Finance costs", ["interestOut","lease"]],
    ["Profit before zakat and income taxes", ["development","cogs","distribution","admin","equip","rent","propertyCost","fair","associate","interestIn","interestOut","lease"], true],
    ["Zakat expense", ["zakat"]],
    ["Income tax expense", ["tax"]],
    ["Profit from continuing operations after zakat and tax", ["development","cogs","distribution","admin","equip","rent","propertyCost","fair","associate","interestIn","interestOut","lease","zakat","tax"], true],
    ["Net loss from discontinued operations", ["discontinued"]],
    ["Net income", lines.map(line => line.id), true]
  ];

  const road = [
    {role:"Chief Financial Officer", title:"Determine the scope and date of application", proof:"Memorandum on the basis of preparation identifying the Standards endorsed in Saudi Arabia, the comparative year and the relevant interim reports."},
    {role:"Technical team", title:"Document the main business activity at group level", proof:"Judgement memorandum supported by performance and segment reports and investor presentations, covering investing in types of assets and providing financing to customers."},
    {role:"Reporting and systems", title:"Map general ledger accounts to presentation line items", proof:"Chart of accounts mapping covering income and expenses, signs, differences, currencies, contracts, exceptions and review approval."},
    {role:"Investor relations", title:"Inventory the measures used publicly", proof:"Log of public presentations and communications, assessment under IFRS 18.117–120, and reconciliations and support for tax and non-controlling interests effects."},
    {role:"Reporting", title:"Reclassify comparatives, cash flows and notes", proof:"A reconciliation for each line item in the comparative period, relinking of the IAS 7 worksheet, and disclosure of the nature of expenses and management-defined performance measures."},
    {role:"Chief Financial Officer and Audit Committee", title:"Perform a dry-run close and review the results", proof:"Dry-run annual and interim reporting package, log of differences and corrections, and approval of judgements and reporting system outputs."}
  ];

  const audits = [
    ["The choice of main business activity changes operating profit","Review segment reports, performance presentations and management minutes, and compare them with rental income streams from property. Challenge management's documentation at group level and test its consistency across periods.","Evidence of actual operations, reliable performance reports and a decision memorandum","ISA 315, ISA 330, ISA 500"],
    ["Deficiency in converting comparative information","Agree the prior trial balance to the issued IAS 1 statement, trace a sample of accounts to the new classification mappings in both directions, and recalculate the reconciliation and totals. Agree total profit before and after in respect of presentation changes only.","Bridge of previous/restated line items with exceptions cleared","ISA 330, ISA 450, ISA 500, ISA 710"],
    ["Publicly communicated measure omitted from the MPM note, or a biased definition","Inspect results announcements and investor presentations, and trace selected publicly communicated subtotals to the note. Recalculate each adjustment and link it to the statement line item, entity, tax and non-controlling interests.","Log of public sources, agreement of figures and justification of adjustments","ISA 315, ISA 330, ISA 500"],
    ["Opaque expense presentation or inappropriate cash flow classification","Inspect the analyses by nature and by function where any operating function line item is used. Recalculate the starting point for cash flows under the indirect method and separate actual cash from fair value and deferred tax.","Reconciliation of expenses by nature and a detailed cash flow worksheet","ISA 330, ISA 500, ISA 520"],
    ["Omission of local endorsement requirements or the first interim period","Agree the SOCPA requirements checklist to the notes, and test that zakat and tax profits, IAS 34 reconciliations and measures appear in the required package.","Local endorsement checklist and annual and interim transition","ISA 250, ISA 500, ISA 700; ISRE 2410 where a review engagement applies"]
  ];

  function classify(line, isMain) {
    return line.category === "property" ? (isMain ? "operating" : "investing") : line.category;
  }
  function amounts(isMain) {
    const sums = {operating:0, investing:0, financing:0, tax:0, discontinued:0};
    for (const line of lines) sums[classify(line, isMain)] += line.amount;
    const beforeFinance = sums.operating + sums.investing;
    const beforeTax = beforeFinance + sums.financing;
    const continuing = beforeTax + sums.tax;
    return {...sums, beforeFinance, beforeTax, continuing, profit:continuing + sums.discontinued};
  }
  function measure(op, taxRate, nciRate) {
    const restructuring = -byId.admin.restructuring;
    const disposal = -byId.equip.amount;
    const restructureTax = -restructuring * taxRate / 100;
    const disposalTax = -disposal * taxRate / 100;
    return {
      restructuring, disposal, restructureTax, disposalTax,
      restructureNci:(restructuring + restructureTax) * nciRate / 100,
      adjusted:op + restructuring + disposal
    };
  }

  const byId = Object.fromEntries(lines.map(line => [line.id, line]));
  const sumIds = ids => ids.reduce((sum, id) => sum + byId[id].amount, 0);

  function template(api) {
    return `
      <style>
        .i18-navbar{display:flex;flex-wrap:wrap;gap:.55rem;margin-block:0 1rem}
        .i18-navbar a{border:1px solid var(--line,#bbc8d0);border-radius:99px;padding:.3rem .75rem;text-decoration:none}
        .i18-pair{align-items:start}.i18-pair h3{margin:.1rem 0 .4rem}
        .i18-pair table{min-width:0;width:100%}.i18-pair th,.i18-pair td{padding:.42rem .62rem;vertical-align:top}
        .i18-pair .i18-band th{background:var(--soft,transparent);border-block-start:1px solid currentColor;text-align:start}
        .i18-pair .i18-total{font-weight:700}.i18-num{text-align:end;white-space:nowrap;font-variant-numeric:tabular-nums}
        #ifrs18-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}
        .i18-bars{display:grid;gap:.6rem;margin-block:1rem;padding:0;list-style:none}
        .i18-bars li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.25rem .85rem;align-items:center}
        .i18-bars meter{grid-column:1/-1;width:100%;height:.7rem;accent-color:#b17b28}
        .i18-road{padding:0;list-style:none;display:grid;gap:.55rem}
        .i18-road label{display:flex;gap:.7rem;align-items:flex-start}.i18-road input{margin-block-start:.38rem;flex:none}
        .i18-feedback{margin-block-start:.6rem;min-height:2.1em}.i18-controls select,.i18-controls input{min-width:0;width:100%}
        #ifrs18-mpm-demo{min-width:0}
        .i18-wide-table{min-width:42rem}.i18-sources{display:flex;flex-wrap:wrap;gap:.65rem 1rem;padding:0;list-style:none}
        @media(max-width:600px){#ifrs18-kpis{grid-template-columns:minmax(0,1fr)}}
        @media print{.i18-navbar{display:none}#view-ifrs18 section.panel{break-inside:auto}.i18-bars li,.i18-road li{break-inside:avoid}.i18-wide-table{min-width:0}}
      </style>
      <nav class="i18-navbar" aria-label="IFRS 18 lab sections">
        <a href="#ifrs18/ifrs18-compare">Presentation comparison</a>
        <a href="#ifrs18/ifrs18-classify">Classifying items</a>
        <a href="#ifrs18/ifrs18-mpm">Management measures</a>
        <a href="#ifrs18/ifrs18-expenses">Expenses and notes</a>
        <a href="#ifrs18/ifrs18-transition">Transition and audit</a>
      </nav>
      <section id="ifrs18-compare" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">2026 · Comparison before and after adoption</p>
          <h2>How does operating profit change on the same numbers?</h3>
          <p>Madad Real Estate Group, a fictitious Saudi group that sells units it has developed and lets investment property. The model presents the comparative income statement in SAR millions. Mandatory application begins for annual periods starting 1 January 2027, with early application permitted and disclosed.</p>
        </div>
        <label class="i18-controls"><strong>Facts supporting the assessment of the investment property activity</strong>
          <select id="ifrs18-activity">
            <option value="incidental">Secondary investment · Performance reporting focuses on unit sales</option>
            <option value="main">Main business activity · A separate segment whose operating performance management monitors</option>
          </select>
        </label>
        <p class="notice" id="ifrs18-judgment" aria-live="polite"></p>
        <div class="metrics" id="ifrs18-kpis"></div>
        <ul class="i18-bars" id="ifrs18-bars" aria-label="Comparison of operating profit under the two investment property activity scenarios"></ul>
        <p class="swipe-hint" aria-hidden="true">↔ Scroll sideways to see the full table</p>
  <div id="ifrs18-statements" class="grid two i18-pair"></div>
        <details>
          <summary>Bridge of the 2026 comparative items · IFRS 18.C3</summary>
          <p>Retrospective application requires a reconciliation for each line item in the statement of profit or loss for the immediately preceding annual period. The bridge shows how the items separated or combined in this example. For columns with no previously presented counterpart item, we state their source within the earlier item rather than assuming a zero balance.</p>
          <div class="table-wrap" id="ifrs18-bridge"></div>
        </details>
        <details>
          <summary>What changed in the standard?</summary>
          <ul>
            <li>Under IAS 1, an entity could present additional subtotals where relevant. IFRS 18 defines operating profit and profit before financing and income taxes and requires them to be presented alongside profit or loss, per paragraphs 69–74. The subtotal before financing and tax carries a specific exception for entities that provide financing to customers as a main business activity and apply the paragraph 65(a)(ii) option, per paragraph 73.</li>
            <li>The standard requires items to be classified into five categories. The category headings shown here help the reader follow the example. The actual income statement is presented in accordance with the requirements for line items and subtotals and whatever is needed for a useful structured summary.</li>
            <li>In the version endorsed in Saudi Arabia, zakat is added to the income tax category and to the related subtotal captions, and its expense and liability are presented under the local endorsement. In the international text, the income taxes category covers what falls within the scope of IAS 12 and the related differences. The lab example applies the Saudi endorsement and keeps the zakat and income tax amounts separate.</li>
            <li>Fair value is measured under IAS 40 and the relevant measurement standard. Choosing the classification scenario here only rearranges the presentation: net income and the recognised amounts stay the same, and no posting entry is created.</li>
          </ul>
        </details>
      </section>
      <section id="ifrs18-classify" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>Income statement classification exercise</h3>
          <p>Classify each item in light of the group's activity scenario above, then review the basis of the judgement.</p>
        </div>
        <div class="form-grid i18-controls">
          <label>Item<select id="ifrs18-item"></select></label>
          <label>Category<select id="ifrs18-category"><option value="">Choose the category</option>${Object.entries(categories).map(([id,label]) => `<option value="${id}">${label}</option>`).join("")}</select></label>
        </div>
        <div class="i18-navbar">
          <button type="button" class="button primary" id="ifrs18-check">Check the classification</button>
          <button type="button" class="button" id="ifrs18-next">Next item</button>
        </div>
        <p class="i18-feedback notice" id="ifrs18-class-feedback" role="status"></p>
        <p class="muted" id="ifrs18-tried"></p>
        <details>
          <summary>Additional classification decisions for the auditor</summary>
          <ul>
            <li>Start with the scope of zakat, income tax and discontinued operations. Then examine assets, investments, financing liabilities and the exceptions. Operating includes the items that remain after applying the rules of the other categories, including non-recurring operating items.</li>
            <li>Land and units held for sale in the ordinary course of business are usually inventory assets under IAS 2. Property held to earn rentals or for capital appreciation is assessed against the IAS 40 definition. Examine the use of the asset and the nature of the return before reaching the IFRS 18 judgement.</li>
            <li>Providing financing to customers is a specified main business activity, distinct from investment property. Entities with a specified main business activity have specific requirements for income and expenses from cash and cash equivalents and from liabilities, depending on their facts. See IFRS 18.55–58 and 65–66.</li>
            <li>The default for foreign exchange differences is to follow the item that gave rise to them, with undue cost or effort provisions in B65–B68. Applying the derivatives and hedging provisions in B70–B76 requires analysing the risks the entity manages and the instrument's relationship to them.</li>
          </ul>
        </details>
      </section>
      <section id="ifrs18-mpm" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>Assessing and reconciling a management performance measure</h3>
          <p>In a published results presentation, the group presents "operating profit adjusted to exclude the restructuring expense and the gain on disposal of equipment" — a measure for the group as a whole. The test shows the effect of changing the measure and the channel through which it is used.</p>
        </div>
        <div class="form-grid i18-controls">
          <label>The measure
            <select id="ifrs18-measure"><option value="adjusted">Adjusted operating profit for the group</option><option value="gross">Gross profit</option><option value="ratio">Operating margin as a percentage</option><option value="segment">Segment profit that does not describe the group as a whole</option></select>
          </label>
          <label>Channel of use
            <select id="ifrs18-channel"><option value="public">Published results presentation</option><option value="private">Private internal report</option><option value="oral">Earnings call or its transcript</option><option value="social">Social media post only</option></select>
          </label>
        </div>
        <p class="notice" id="ifrs18-mpm-decision" role="status"></p>
        <div id="ifrs18-mpm-demo">
          <div class="form-grid i18-controls">
            <label>Assumed tax rate for both adjustments (%)
              <input id="ifrs18-rate" type="number" min="0" max="100" step="any" value="20" inputmode="decimal">
            </label>
            <label>Non-controlling interest in the subsidiary that recorded the restructuring (%)
              <input id="ifrs18-nci" type="number" min="0" max="100" step="any" value="25" inputmode="decimal">
            </label>
          </div>
          <p class="muted">Teaching percentages. We assume the full restructuring expense is deductible and the gain on the asset is taxable in the parent entity. We calculate the non-controlling interest's share of the subsidiary's adjustment after tax. Zakat does not enter the income tax effect column in this simulation.</p>
          <div class="table-wrap" id="ifrs18-mpm-table" tabindex="0" role="region" aria-label="Reconciliation of operating profit to the adjusted measure"></div>
        </div>
        <details>
          <summary>What goes into the measures note?</summary>
          <p>Present all management performance measures in a single note. Explain management's view, what each measure shows and why it is used and how it was calculated, and state that the measures may not be comparable with measures of other entities that carry similar names. Reconcile the measure to the most directly comparable total or subtotal specified in the standards, document the income tax and non-controlling interest effects of each adjustment, and explain how the tax effect was determined.</p>
          <p>In the teaching case, management describes the performance of the activity excluding two items identified in the name, and the reconciliation starts from operating profit so that it reflects the same scope. The first adjustment appears in administrative expenses and the second in the gain on disposal of equipment. IFRS 18.B141 sets out the available bases for calculating the tax effect, and B142 requires the basis to be stated for each item where more than one basis is used. When a measure is added, discontinued, or its calculation or tax-effect method changes, apply the disclosures in paragraph 124 and the comparative treatment, including where restating the comparative is impracticable.</p>
          <p>Using a total of income and expenses publicly creates a rebuttable presumption that it represents management's view of the performance of the entity as a whole, per paragraphs 119–120 and B124–B129. The segment example assumes there is reasonable, supportable evidence explaining why it was published and that the measure describes the segment alone.</p>
        </details>
      </section>
      <section id="ifrs18-expenses" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>Presenting expenses and aggregating items</h3>
          <p>Choose nature, function, or a mix of both to arrive at the most useful structured summary for operating expenses. If operating includes any expense item presented by function, review the single note on nature required by paragraph 83.</p>
        </div>
        <div class="table-wrap" id="ifrs18-nature-table"></div>
        <p class="muted">The figures present positive expenses within the functional line items; they are parts of those items, not additions to them. The example assumes there are no capitalised amounts or other amounts to disclose under the expense types presented. In practice, examine the basis of the amounts required by the standards referred to in paragraph 83, the amounts related to operating line items, and details of items outside operating where applicable.</p>
        <details>
          <summary>When do we disaggregate an item instead of describing it as "other"?</summary>
          <p>Items with shared characteristics are aggregated, and disaggregated when differing characteristics are material to users' understanding, separating the summary in the primary statements from the material detail in the notes. Name the item with a description of its content. For example, separate a property remeasurement gain from net rental income to distinguish a non-cash change in value from letting performance. Also examine what must be presented and what must be disclosed under IFRS 18.41–43 and B16–B26.</p>
        </details>
      </section>
      <section id="ifrs18-transition" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>Transition to IFRS 18 in the annual and interim close</h3>
          <p>Example of a December year-end company applying the standard for the first time in 2027. The 2026 comparative presentation is restated retrospectively under IAS 8, and the income statement items are reconciled under C2–C3. Identify the effect of the change on the close, the systems and the interim statements.</p>
        </div>
        <div class="grid two">
          <article>
            <h3>IAS 7 · Cash flows</h4>
            <p>Under the indirect method, operating cash flows now start from operating profit or loss under IFRS 18. Separate the non-cash items and the cash changes in working capital, and exclude flows presented in investing or financing.</p>
            <p>Dividends paid are financing. For entities without a specified main business activity, interest paid is classified as financing, and interest and dividends received as investing. Where there is a specified main business activity, examine the IAS 7 rules and the classification of the corresponding income or expense; each of these flow types takes a single classification under the applicable requirements.</p>
            <div class="table-wrap" id="ifrs18-cash-table"></div>
            <p class="muted">The bridge assumes all rentals are collected and all property operating costs are paid. Net rental cash is operating under IAS 7 in both cases, so it is added back where it is absent from the starting point, and the fair value gain is removed where it entered operating profit. The cash flow bridge covers continuing operations in this example only.</p>
          </article>
          <article>
            <h3>IAS 34 · Interim financial statements</h4>
            <p>In the first year, condensed interim statements present each heading expected to be used and the subtotals in IFRS 18.69–74 (C4), and disclose for each P&L line item a reconciliation, for the comparative current and cumulative periods, between amounts restated under IFRS 18 and amounts previously presented under IAS 1 (C5) — e.g., the Q3 2027 report reconciles the Q3 2026 and nine-months-to-September-2026 figures as restated to the same figures as originally presented.</p>
            <p>The interim notes include the disclosures required for management-defined performance measures under the amendments to IAS 34. On early application, review the relevant disclosure requirements and dates.</p>
          </article>
        </div>
        <h3>Implementation follow-up checklist</h4>
        <p class="muted" id="ifrs18-road-count" aria-live="polite"></p>
        <ol class="i18-road">
          ${road.map((step, index) => `<li><label class="panel"><input type="checkbox" data-i18-road="${index}"><span><strong>${step.title}</strong><br><small>${step.role} · ${step.proof}</small></span></label></li>`).join("")}
        </ol>
        <h3>Audit procedures linked to implementation risks</h4>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Implementation risks and audit procedures">
          <table class="i18-wide-table">
            <thead><tr><th scope="col">Risk</th><th scope="col">Training audit procedure</th><th scope="col">Expected evidence</th><th scope="col">Reference</th></tr></thead>
            <tbody>${audits.map(([risk, procedure, evidence, ref]) => `<tr><th scope="row">${risk}</th><td>${procedure}</td><td>${evidence}</td><td dir="ltr">${ref}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <h3>Official sources</h4>
        <ul class="i18-sources">
          ${[["IFRS 18 text and the standard's page", sources.standard], ["Official implementation materials", sources.implementation], ["IAS 1 to IFRS 18 mapping", sources.mapping], ["Presentation examples and illustrative notes", sources.taxonomy], ["Saudi endorsement document", sources.soCPA], ["IAS 7", sources.cash], ["IAS 34", sources.interim], ["Auditing standards · IAASB", sources.audit]].map(([label, url]) => `<li>${api.source(label, url)}</li>`).join("")}
        </ul>
      </section>`;
  }

  function render(root, api) {
    root.innerHTML = template(api);
    const get = id => root.querySelector(`#ifrs18-${id}`);
    const activity = get("activity");
    const item = get("item");
    const category = get("category");
    const measureChoice = get("measure");
    const channel = get("channel");
    const rate = get("rate");
    const nci = get("nci");
    const fmt = (value, digits = 0) => api.format(Math.abs(value) < 0.0000001 ? 0 : value, digits);
    const fmtCell = (value, digits = 0) => `<td class="i18-num"><bdi>${fmt(value, digits)}</bdi></td>`;
    const textCell = value => `<td>${value}</td>`;
    const header = value => `<th scope="row">${value}</th>`;
    const row = (label, value, emph = false) => `<tr${emph ? ' class="i18-total"' : ""}>${header(label)}${fmtCell(value)}</tr>`;
    const band = label => `<tr class="i18-band"><th scope="row" colspan="2">${label}</th></tr>`;
    const table = (columns, rows, kind = "") => `<table${kind ? ` class="${kind}"` : ""}><thead><tr>${columns.map(label => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
    const checklist = root.querySelectorAll("[data-i18-road]");
    const saved = api.get("ifrs18-lab", {}) || {};
    const seen = Object.hasOwn(saved, "seen") && saved.seen && typeof saved.seen === "object" ? saved.seen : {};
    activity.value = saved.scenario === "main" ? "main" : "incidental";
    if (Number.isFinite(saved.rate) && saved.rate >= 0 && saved.rate <= 100) rate.value = saved.rate;
    if (Number.isFinite(saved.nci) && saved.nci >= 0 && saved.nci <= 100) nci.value = saved.nci;
    item.innerHTML = lines.map(line => `<option value="${line.id}">${line.label} · ${fmt(line.amount)}</option>`).join("");
    checklist.forEach((box, index) => { box.checked = Array.isArray(saved.road) && saved.road[index] === true; });
    const isMain = () => activity.value === "main";
    const valid = input => input.value !== "" && Number.isFinite(input.valueAsNumber) && input.checkValidity();

    function save() {
      api.set("ifrs18-lab", {
        scenario:activity.value, rate:valid(rate) ? rate.valueAsNumber : 20, nci:valid(nci) ? nci.valueAsNumber : 25,
        road:Array.from(checklist, box => box.checked), seen
      });
    }

    function renderRoad() {
      const completed = Array.from(checklist).filter(box => box.checked).length;
      get("road-count").textContent = `${fmt(completed)} of ${fmt(road.length)} done. Ticks are saved in this browser where local storage is available.`;
    }

    function renderStatements() {
      const main = isMain();
      const result = amounts(main);
      const old = oldRows.map(([label, ids, emph]) => row(label, sumIds(ids), emph)).join("");
      const rowsByCategory = name => lines.filter(line => classify(line, main) === name).map(line => row(line.label, line.amount)).join("");
      const restated = [
        band("Operating"), rowsByCategory("operating"), row("Operating profit", result.operating, true),
        band("Investing"), rowsByCategory("investing"), row("Profit before financing, zakat and income taxes", result.beforeFinance, true),
        band("Financing"), rowsByCategory("financing"), row("Profit before zakat and income taxes", result.beforeTax, true),
        band("Zakat and income taxes"), rowsByCategory("tax"), row("Profit from continuing operations after zakat and tax", result.continuing, true),
        band("Discontinued operations"), rowsByCategory("discontinued"), row("Net income", result.profit, true)
      ].join("");
      get("judgment").textContent = main
        ? "Case evidence: leasing forms a separate segment, and the group monitors the net leasing return and presents its performance to investors. This supports classifying investment property income, expenses, operating costs and measurement gains in operating."
        : "Case evidence: the small leasing portfolio is a secondary investment, and the group's indicators focus on developing and selling units. Investment property line items appear in investing. The conclusion is based on evidence of the activity at group level.";
      get("kpis").innerHTML = [
        ["Operating profit", result.operating], ["Profit before financing, zakat and income taxes", result.beforeFinance], ["Net income", result.profit]
      ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong><bdi>${fmt(value)}</bdi></strong><small>SAR million</small></div>`).join("");
      const examples = [[false,"Investment property as a secondary activity"], [true,"Investment property as a main business activity"]];
      get("bars").innerHTML = examples.map(([enabled, label]) => {
        const value = amounts(enabled).operating;
        return `<li><span>${label}</span><strong><bdi>${fmt(value)}</bdi></strong><meter max="60" value="${value}" aria-label="${label}"></meter></li>`;
      }).join("");
      get("statements").innerHTML = `
        <div class="table-wrap"><h3>IAS 1 · As published</h3>${table(["Item","SAR million"],old)}</div>
        <div class="table-wrap"><h3>IFRS 18 · Restated</h3>${table(["Item","SAR million"],restated)}</div><p class="notice">Zakat is classified in this category under SOCPA's endorsement of IFRS 18: zakat expense arising under the national Standard of Zakat (Revised) is presented in the zakat and income taxes category (IFRS 18.47(d) and 67, as endorsed in Saudi Arabia). Under IFRS 18 as issued by the IASB, the same charge falls in the operating category, because the international text reserves this category for IAS 12 taxes. In July 2026 the IASB decided to propose amending IFRS 18 so that a charge imposed as a direct substitute for an income tax (zakat is cited) is classified in the income taxes category; an exposure draft is expected in Q4 2026 — check its status before relying on the international position.</p>`;

      const sourceLabel = {interestOut:"Part of finance costs", lease:"Part of finance costs"};
      const sourceAmount = {interestOut:-9, lease:-1};
      const bridge = lines.map(line => {
        const oldLabel = sourceLabel[line.id] || oldRows.find(([, ids, total]) => !total && ids[0] === line.id)?.[0];
        return `<tr>${header(line.label)}${textCell(oldLabel || line.label)}${textCell(categories[classify(line,main)])}${fmtCell(sourceAmount[line.id] ?? line.amount)}${fmtCell(line.amount)}</tr>`;
      }).join("") + [
        ["Operating profit","New subtotal",result.operating,null],
        ["Profit before financing, zakat and income taxes","New subtotal",result.beforeFinance,null],
        ["Profit before zakat and income taxes","Profit before zakat and income taxes",result.beforeTax,result.beforeTax],
        ["Profit from continuing operations after zakat and tax","Profit from continuing operations after zakat and tax",result.continuing,result.continuing],
        ["Net income","Net income",result.profit,result.profit]
      ].map(([label, oldLabel, newAmount, oldAmount]) => `<tr class="i18-total">${header(label)}${textCell(oldLabel)}${textCell("Total")}${oldAmount === null ? textCell("Not presented") : fmtCell(oldAmount)}${fmtCell(newAmount)}</tr>`).join("");
      get("bridge").innerHTML = table(["IFRS 18 · Line item","Line item or source in IAS 1","Category","Amount under IAS 1","Restated"],bridge,"i18-wide-table");
      get("bridge").tabIndex = 0;
      get("bridge").setAttribute("role", "region");
      get("bridge").setAttribute("aria-label", "Reconciliation of statement of profit or loss line items");

      const notes = [
        ["Depreciation",2.6,1.2,.4,0], ["Amortisation",.2,.5,.1,0], ["Employee benefits",13,8,3.2,.8],
        ["Impairment of assets under IAS 36",0,1.5,0,0], ["Write-down of inventories to net realisable value",3,0,0,0]
      ];
      const noteRows = notes.map(([label, cogs, admin, distribution, property]) => {
        const details = [cogs, admin, distribution, ...(main ? [property] : [])];
        return `<tr>${header(label)}${fmtCell(cogs+admin+distribution+property,1)}${details.map(number => fmtCell(number,1)).join("")}${main ? '' : fmtCell(property,1)}</tr>`;
      }).join("");
      get("nature-table").innerHTML = table(
        ["Nature","Total","Cost of sales","General and administrative","Selling and distribution",...(main ? ["Property operations"] : []),"Within a line item outside operating"],
        noteRows, "i18-wide-table");
      get("nature-table").tabIndex = 0;
      get("nature-table").setAttribute("role", "region");
      get("nature-table").setAttribute("aria-label", "Breakdown of expenses by nature and function");
      get("cash-table").tabIndex = 0;
      get("cash-table").setAttribute("role", "region");
      get("cash-table").setAttribute("aria-label", "Bridge to operating cash flows");

      const fairAdjust = main ? -byId.fair.amount : 0;
      const rentalAdjust = main ? 0 : byId.rent.amount + byId.propertyCost.amount;
      const cashRows = [
        ["Operating profit under the current presentation",result.operating,true],
        ["Depreciation and amortisation",5], ["Impairment of assets and write-down of inventories",4.5], ["Elimination of gain on sale of equipment",-2],
        ["Elimination of gain on measurement of property",fairAdjust], ["Net leasing cash not included in the starting point",rentalAdjust],
        ["Change in working capital after eliminating non-cash items",-8], ["Zakat and tax paid",-6]
      ];
      cashRows.push(["Net operating cash flow from continuing operations",cashRows.reduce((sum, [, value]) => sum + value,0),true]);
      get("cash-table").innerHTML = table(["Indirect method adjustment line item","SAR million"],
        cashRows.map(([label, value, emph]) => `<tr${emph ? ' class="i18-total"' : ""}>${header(label)}${fmtCell(value,1)}</tr>`).join(""));
    }

    function renderMpm() {
      const cases = {
        gross:"Gross profit is among the subtotals listed in IFRS 18.118, and therefore falls outside the definition of a management-defined performance measure.",
        ratio:"Operating margin is a ratio, and the definition in IFRS 18.117 applies to a subtotal of income and expenses. Examine separately the subtotal that may be used in the numerator if management publishes it.",
        segment:"Under the assumptions in the example, there is supportable information that the subtotal measures a segment on its own and that the reason for communicating it is to explain that segment's performance. Apply the assessment prescribed in IFRS 18.119–120."
      };
      const channels = {
        private:"A private internal report does not meet the condition of use in public communication outside the financial statements.",
        oral:"For this purpose, the definition of public communication disregards oral communications and transcripts thereof in accordance with IFRS 18.B119.",
        social:"Social media posts are excluded from the definition of public communication for this purpose in accordance with IFRS 18.B119."
      };
      const eligible = measureChoice.value === "adjusted" && channel.value === "public";
      const reason = eligible
        ? "The definition applies in this case. The subtotal is used publicly, describes the group's performance as viewed by management, and is not among the subtotals in IFRS 18.118 or subtotals required by the Standards."
        : [cases[measureChoice.value], channels[channel.value]].filter(Boolean).join(" ");
      get("mpm-decision").textContent = reason;
      get("mpm-demo").hidden = !eligible;
      if (!eligible) return;
      if (!valid(rate) || !valid(nci)) {
        rate.setAttribute("aria-invalid", String(!valid(rate)));
        nci.setAttribute("aria-invalid", String(!valid(nci)));
        get("mpm-table").innerHTML = '<p class="notice" role="alert">Enter a value between 0 and 100 for each ratio.</p>';
        return;
      }
      rate.removeAttribute("aria-invalid");
      nci.removeAttribute("aria-invalid");
      const result = amounts(isMain());
      const mpm = measure(result.operating,rate.valueAsNumber,nci.valueAsNumber);
      const reconciliation = [
        ["Operating profit under IFRS 18","Subtotal",result.operating,null,null],
        ["Add back restructuring expense","General and administrative",mpm.restructuring,mpm.restructureTax,mpm.restructureNci],
        ["Elimination of gain on sale of equipment","Gain on sale of operating equipment",mpm.disposal,mpm.disposalTax,0],
        ["Adjusted operating profit","Management-defined performance measure",mpm.adjusted,null,null]
      ];
      get("mpm-table").innerHTML = table(
        ["Reconciliation","Statement line item","Amount","Income tax effect of each reconciling item","Effect on profit of non-controlling interests"],
        reconciliation.map(([label, account, value, taxEffect, nciEffect]) => `<tr>${header(label)}${textCell(account)}${fmtCell(value,2)}${taxEffect === null ? textCell("—") : fmtCell(taxEffect,2)}${nciEffect === null ? textCell("—") : fmtCell(nciEffect,2)}</tr>`).join(""),"i18-wide-table"
      ) + '<p class="muted">The effect columns are details for each adjustment and do not form part of the aggregation of the pre-tax subtotal. A negative figure in the income tax effect column indicates a decrease in profit after tax as a result of the adjustment.</p>';
    }
    function showQuizProgress() {
      const attempts = lines.filter(line => seen[`${activity.value}:${line.id}`] === true).length;
      get("tried").textContent = `Correct classifications in this scenario: ${fmt(attempts)} of ${fmt(lines.length)}.`;
    }
    function resetItem() {
      category.value = "";
      get("class-feedback").textContent = "Select the category, then check.";
      showQuizProgress();
    }

    activity.addEventListener("change", () => { renderStatements(); resetItem(); renderMpm(); save(); });
    item.addEventListener("change", resetItem);
    get("next").addEventListener("click", () => {
      item.selectedIndex = (item.selectedIndex + 1) % lines.length;
      resetItem();
      item.focus();
    });
    get("check").addEventListener("click", () => {
      if (!category.value) {
        get("class-feedback").textContent = "Select the category first.";
        category.focus();
        return;
      }
      const line = byId[item.value];
      const correct = classify(line, isMain());
      const passed = correct === category.value;
      if (passed) seen[`${activity.value}:${line.id}`] = true;
      const prefix = passed ? "Correct classification." : `The classification in this case: ${categories[correct]}.`;
      get("class-feedback").textContent = `${prefix} ${line.basis}`;
      showQuizProgress();
      save();
    });
    [measureChoice, channel].forEach(select => select.addEventListener("change", renderMpm));
    [rate, nci].forEach(input => input.addEventListener("input", () => { renderMpm(); if (valid(rate) && valid(nci)) save(); }));
    checklist.forEach(box => box.addEventListener("change", () => { renderRoad(); save(); }));

    renderStatements();
    resetItem();
    renderMpm();
    renderRoad();
  }

  Academy.register({
    id:"ifrs18", label:"IFRS 18", title:"IFRS 18 Presentation and Disclosure Lab",
    description:"Restate a real estate group's statement of profit or loss, test classification, and calculate the reconciliation of management-defined performance measures.",
    keywords:"IFRS18 IFRS 18 IAS 1 IAS 7 IAS 34 MPM EBITDA operating profit income statement cash flows zakat tax performance measures operating profit investment property",
    render,
    links:[
      {title:"Comparison of IAS 1 and IFRS 18", text:"Operating profit, the five categories, reconciliation of comparatives and SOCPA endorsement", tag:"IFRS 18", anchor:"ifrs18-compare"},
      {title:"Classification of investment property income", text:"Main business activity, rent and fair value, IAS 40 property, providing financing to customers activities", tag:"Exercise", anchor:"ifrs18-classify"},
      {title:"Management-defined performance measures", text:"MPM adjusted profit, public measure, reconciliation, non-controlling interests and tax", tag:"Note", anchor:"ifrs18-mpm"},
      {title:"Presentation of expenses by function and nature", text:"Cost of sales depreciation amortisation impairment employee benefits breakdown aggregation", tag:"Note", anchor:"ifrs18-expenses"},
      {title:"Transition to IFRS 18", text:"Restatement of comparatives IAS 7 IAS 34 cash flows interim financial statements chart of accounts mapping test", tag:"Implementation plan", anchor:"ifrs18-transition"}
    ],
    questions:[
      {id:"ifrs18-property-main",topic:"IFRS 18",difficulty:2,prompt:"A group develops and sells units and invests in rental property as an evidenced main business activity. Where is the gain on remeasurement of rental property classified?",choices:["Financing","Operating","Other comprehensive income"],answer:1,feedback:"Income and expenses from such property are classified in operating where investing in it is evidenced to be a main business activity. Measurement continues in accordance with IAS 40.",ref:"IFRS 18.53–58 and B30–B41"},
      {id:"ifrs18-equity",topic:"IFRS 18",difficulty:3,prompt:"Where is the share of profit of an equity-accounted investment classified for an entity that has a main investing activity?",choices:["Always operating","Financing","Investing"],answer:2,feedback:"The equity method has an explicit requirement that preserves the investing classification.",ref:"IFRS 18.53(a) and 55(a)"},
      {id:"ifrs18-mpm-gross",topic:"IFRS 18",difficulty:1,prompt:"Which amount may be a management-defined performance measure when used publicly to describe the group as a whole?",choices:["Gross profit","Liquidity ratio","Adjusted operating profit excluding a specific expense"],answer:2,feedback:"Adjusted operating profit is a subtotal of income and expenses that can meet the definition on the facts. Gross profit is listed in 118, and liquidity is a ratio.",ref:"IFRS 18.117–120"},
      {id:"ifrs18-transition-q",topic:"IFRS 18",difficulty:2,prompt:"What document is required for the comparative year directly in the first annual financial statements prepared under IFRS 18?",choices:["A reconciliation for each line item in the statement of profit or loss between the previous and restated presentation","A general memorandum without figures","A reconciliation of net income only"],answer:0,feedback:"A line-item reconciliation of the comparative period directly reveals the effect of the restatement, even when net income is unchanged.",ref:"IFRS 18.C2–C3"},
      {id:"ifrs18-cashflow-q",topic:"IFRS 18",difficulty:1,prompt:"From which subtotal does the operating section start under the indirect method, following the IAS 7 amendments arising from IFRS 18?",choices:["Net income","Operating profit","Free cash flow"],answer:1,feedback:"Operating profit as defined by IFRS 18 is the starting point, followed by adjustments for non-cash items, cash flows outside operating activities, and working capital.",ref:"IAS 7 · Consequential Amendments"}
    ]
  });
})();


/* ===== B4: The report as a document — the full ISA 700 model + ISA 720 + ISA 710 + ISRE 2410 =====
   A teaching summary in the Academy's style with paragraph citations; the standards' text is not reproduced verbatim. */
(() => {
  "use strict";

  const handbook = "https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance";

  // Sections of the independent auditor's report in the official order (ISA 700 (Revised)).
  // must = what the section must contain, in summarised wording prepared by the Academy.
  const sections = [
    {n:1, name:"Title", en:"Title", ref:"ISA 700.21", must:["A title that clearly indicates it is the «Independent Auditor's Report», so that it is not confused with management's reports or any other report on the financial statements."]},
    {n:2, name:"The Addressee", en:"Addressee", ref:"ISA 700.22", must:["The report is addressed to those who appointed the auditor, depending on the circumstances of the engagement — usually the shareholders or those charged with governance — and not, by default, to management, as management may itself be a party to matters in the report."]},
    {n:3, name:"Auditor's Opinion", en:"Opinion", ref:"ISA 700.23–27", must:["The first section in the body of the report, headed «Auditor's Opinion».","Identifying the entity whose financial statements have been audited, stating that the financial statements have been audited, identifying each financial statement and the notes, including material accounting policy information, and the date of, or period covered by, each financial statement.","Identifying the applicable financial reporting framework. Under a fair presentation framework: the financial statements «present fairly, in all material respects» (or «give a true and fair view»). Under a compliance framework: the financial statements have been prepared «in all material respects, in accordance with» the framework.","If the framework is not IFRS Accounting Standards and was not issued by the IASB, the framework's jurisdiction of origin is identified."]},
    {n:4, name:"Basis for Opinion", en:"Basis for Opinion", ref:"ISA 700.28", must:["Follows the Opinion section directly, headed «Basis for Opinion».","A statement that the audit was conducted in accordance with the adopted International Standards on Auditing, with a reference to the Auditor's Responsibilities section.","A statement of independence from the entity in accordance with the relevant ethical requirements, and that the auditor has fulfilled the auditor's other ethical responsibilities.","A statement that the auditor believes the audit evidence obtained is sufficient and appropriate to provide a basis for the opinion.","When the opinion is modified, this is where the «Basis for Qualified/Adverse Opinion / Disclaimer of Opinion» section appears, describing the matter and quantifying it where possible (ISA 705)."]},
    {n:5, name:"Material Uncertainty Related to Going Concern", en:"Material Uncertainty Related to Going Concern", ref:"ISA 700.29 · ISA 570", must:["A separate section under this heading when a material uncertainty exists and is adequately disclosed in the financial statements: it draws attention to the disclosure and states that the opinion is not modified in respect of this matter.","It is not a substitute for modifying the opinion if the disclosure is inadequate, and it is not a general emphasis-of-matter paragraph."]},
    {n:6, name:"Key Audit Matters", en:"Key Audit Matters", ref:"ISA 700.30–31 · ISA 701", must:["A separate section for listed entities (or when required by law or at the auditor's decision): the matters of most significance in the audit of the current period, and how they were addressed in the audit.","No separate opinion is expressed on these matters, and they are not a substitute for a modified opinion or for the material uncertainty section."]},
    {n:7, name:"Other Information", en:"Other Information", ref:"ISA 700.32 · ISA 720", must:["A separate section when the auditor has obtained, or expects to obtain, other information (such as the annual report); it is mandatory in audits of listed entities.","Its five components are set out in the model section below — and the section does not appear at all when the auditor disclaims an opinion."]},
    {n:8, name:"Responsibilities of Management and Those Charged with Governance", en:"Responsibilities of Management and TCWG", ref:"ISA 700.33–36", must:["Management's responsibility for the preparation and fair presentation of the financial statements in accordance with the framework, and for such internal control as management determines is necessary to enable the preparation of financial statements that are free from material misstatement, whether due to fraud or error.","Management's responsibility for assessing the entity's ability to continue as a going concern, disclosing going concern matters, and using the going concern basis of accounting, unless management intends to liquidate the entity or cease operations, or has no realistic alternative but to do so.","Identifying the responsibility of those charged with governance for overseeing the financial reporting process — a responsibility that is stated explicitly and not left implicit."]},
    {n:9, name:"Auditor's Responsibilities", en:"Auditor's Responsibilities", ref:"ISA 700.37–42", must:["The objectives: to obtain reasonable assurance about whether the financial statements as a whole are free from material misstatement (whether due to fraud or error) and to issue a report that includes the opinion. Reasonable assurance is a high level of assurance, but is not a guarantee that an audit will always detect a material misstatement when it exists.","Materiality: misstatements are material if, individually or in aggregate, they could reasonably be expected to influence the economic decisions of users.","Exercising professional judgement and maintaining professional scepticism throughout the audit.","Identifying, assessing and responding to the risks of material misstatement; the risk of not detecting a misstatement resulting from fraud is higher than for one resulting from error, as fraud may involve collusion, forgery or override of controls.","Obtaining an understanding of internal control relevant to the audit in order to design appropriate procedures — not for the purpose of expressing an opinion on the effectiveness of internal control.","Evaluating the appropriateness of accounting policies and the reasonableness of accounting estimates and related disclosures.","Concluding on the appropriateness of management's use of the going concern basis of accounting and, based on the evidence obtained up to the date of the report, whether a material uncertainty exists.","Evaluating the overall presentation, structure and content of the financial statements and whether they represent the underlying transactions and events in a manner that achieves fair presentation.","In a group audit: responsibility for the direction, supervision and performance of the group audit, with the auditor remaining solely responsible for the group audit opinion.","Communicating with those charged with governance regarding the planned scope and timing of the audit, significant findings and significant deficiencies in internal control; and, for listed entities, providing a statement of compliance with independence requirements and determining key audit matters from the matters communicated."]},
    {n:10, name:"Other Reporting Responsibilities", en:"Other Reporting Responsibilities", ref:"ISA 700.43–45", must:["If the auditor has additional reporting duties under law or regulation (a live case under SOCPA adoption), they are presented in a separate section with a distinct subheading within the report, without detracting from the core sections.","A requirement separate from this section: reports prescribed by law or regulation and the minimum elements are governed by ISA 700.50–52, and any assertion of compliance with the ISAs by ISA 700.55–57 — the ISAs may be referred to only if the report complies with them and includes the minimum elements, notwithstanding the prescribed form."]},
    {n:11, name:"Name of the Engagement Partner, Signature, Location and Date", en:"Partner, Signature, Address, Date", ref:"ISA 700.46–49", must:["The name of the engagement partner in reports on listed entities (except in the rare circumstances where disclosure would threaten personal safety).","The auditor's signature — in the name of the firm, the auditor personally, or both, depending on the jurisdiction.","The auditor's address: the location within the jurisdiction where the auditor practises.","The date of the report: no earlier than the date on which the auditor obtained sufficient appropriate evidence, including that those with recognised authority have asserted their responsibility for the financial statements."]}
  ];

  const oiLines = [
    ["1 · Identification of the Other Information", "The section names the other information obtained by the auditor before the date of the report (for example, specified parts of the annual report) and, where applicable, distinguishes it from other information to be obtained after the date of the report."],
    ["2 · Management's Responsibility", "A statement that management is responsible for the other information."],
    ["3 · Scope of the Opinion", "A statement that the auditor's opinion on the financial statements does not cover the other information and that the auditor does not, and will not, express any form of assurance conclusion on it."],
    ["4 · Auditor's Responsibility", "A statement that the auditor's responsibility is to read the other information and, in doing so, consider whether it is materially inconsistent with the financial statements or with the auditor's knowledge obtained in the audit, or otherwise appears to be materially misstated."],
    ["5 · Conclusion", "A statement that the auditor has nothing to report in this regard or — if the auditor has concluded that there is an uncorrected material misstatement in the other information — a statement describing that misstatement."]
  ];

  const oiInteractions = [
    ["Unmodified Opinion", "The section appears in its standard form; the conclusion is «nothing to report» unless there is an uncorrected material misstatement in the other information."],
    ["Qualified or Adverse Opinion", "The section appears. If a misstatement in the other information relates to the same matter as the basis for modification, it is described in the section rather than repeated as if it were a new matter."],
    ["Scope Limitations (Qualified Basis Due to Insufficient Evidence)", "The section appears; insufficient evidence on the financial statements does not relieve the auditor of reading the available other information and reporting any misstatement in it."],
    ["Disclaimer of opinion", "The Other Information section does not appear at all — it is omitted from the report entirely, because describing the reading work alongside a disclaimer could imply assurance that was not provided."]
  ];

  const carryRows = [
    ["A prior-period modification that remains unresolved and affects both the current-period and corresponding figures", "The current-period opinion is modified, and the basis for modification refers to both the current-period figures and the corresponding figures."],
    ["A prior-period modification that remains unresolved and affects comparability only", "The current-period opinion is modified, but the basis for modification refers to the corresponding figures alone — the current-year figures are clean in themselves."],
    ["A prior-period modification that has been resolved, properly accounted for and disclosed", "No carry-forward: the current-period opinion is not modified in respect of that matter."],
    ["A previously clean opinion, a misstatement in the prior period now discovered, and the financial statements have not been amended", "A qualified or adverse opinion is expressed on the corresponding figures (depending on materiality and pervasiveness)."],
    ["A previously clean opinion, and management has amended the prior-period financial statements and the auditor has audited them", "A new report on the amended financial statements, with an Emphasis of Matter paragraph referring to the note explaining the reason for the amendment and to the previous report."],
    ["Prior Period Audited by a Predecessor Auditor", "An «Other Matter» paragraph with three elements: that the prior-period financial statements were audited by a predecessor auditor, the type of opinion expressed and the reasons for any modification, and the date of that report — unless disclosure is prohibited by law or regulation and the auditor decides to refer to it (ISA 710.13)."],
    ["Prior Period Never Audited", "An «Other Matter» paragraph stating that the corresponding figures are unaudited; this does not relieve the auditor of ISA 510 procedures on opening balances, and if sufficient evidence on them cannot be obtained, the opinion is modified in accordance with ISA 705."]
  ];

  const reviewRows = [
    ["Departure from the Applicable Framework (Proven Misstatement)", "Material but not pervasive: a qualified conclusion, «except for the effects of the matter…». Material and pervasive: an adverse conclusion. The wording is a conclusion, not an opinion, and the qualified conclusion remains in negative-assurance form."],
    ["Scope Limitations — by Source", "A management-imposed limitation that has not been removed: no conclusion at all — the review cannot be completed, so the auditor communicates in writing with management and those charged with governance and does not issue a report, regardless of pervasiveness (ISRE 2410.51). A limitation arising from other circumstances: the default is likewise an inability to complete the review (.53), and a qualified conclusion, «except for the possible effects…», is available only in the rare case where the limitation is clearly confined to specific matters that are material but not pervasive (.53, Appendix 6). There is no automatic disclaimer of conclusion as a category in the ISA 705 pattern; the sole exception is where law or regulation requires a report to be issued despite the inability to complete the review, in which case the auditor disclaims a conclusion and states the reason (ISRE 2410.52)."],
    ["Inability to complete the review for other reasons", "No alternative modified conclusion is issued; the reasons are documented, the matter is communicated to management and those charged with governance, and the effect on the annual audit engagement itself is assessed."],
    ["Misuse of the Report", "Documents referring to the information as having been reviewed must include the review report; if management issues preliminary information without the (modified) review report, the auditor considers seeking legal advice and resigning from the annual financial statement audit engagement (ISRE 2410.61–62)."]
  ];

  // ISA 705 decision matrix: nature of the matter × materiality × pervasiveness.
  const matrixRows = [
    ["Misstatement in the Financial Statements (Sufficient Appropriate Evidence Available)", "Material but Not Pervasive (Not Widespread)", "Qualified Opinion — «Except for the Effects of…»"],
    ["Misstatement in the Financial Statements (Sufficient Appropriate Evidence Available)", "Material and Pervasive (Widespread)", "Adverse Opinion"],
    ["Inability to Obtain Sufficient Appropriate Audit Evidence", "Possible Effects Are Material but Not Pervasive", "Qualified Opinion — «Except for the Possible Effects of…»"],
    ["Inability to Obtain Sufficient Appropriate Audit Evidence", "Possible Effects Are Material and Pervasive", "Disclaimer of opinion"]
  ];

  // The four types of opinion with teaching models: the Opinion and Basis paragraphs are complete, and the remaining sections cross-refer to the ISA 700 model above.
  const opinionTypes = [
    {id:"unmodified", name:"The Unmodified Opinion", en:"Unmodified Opinion", ref:"ISA 700.25–26 · ISA 705.6",
     when:"It is issued when the auditor concludes that the financial statements are prepared, in all material respects, in accordance with the applicable financial reporting framework — that is, there are no uncorrected material misstatements, the evidence is sufficient and appropriate, and no matter requires modification. It is the benchmark against which the three modifications are measured.",
     opinion:"«In our opinion, the accompanying financial statements present fairly, in all material respects, the financial position of Madad Real Estate Group as at 31 December 2026, and its financial performance and cash flows for the year then ended, in accordance with IFRS Accounting Standards as endorsed in the Kingdom of Saudi Arabia and other standards and pronouncements endorsed by the Saudi Organization for Chartered and Professional Accountants (SOCPA).»",
     basis:"«We conducted our audit in accordance with the International Standards on Auditing as endorsed in the Kingdom of Saudi Arabia. Our responsibilities under those standards are further described in the «Auditor's Responsibilities for the Audit of the Financial Statements» section of our report. We are independent of the Group in accordance with the code of professional conduct and ethics as endorsed in the Kingdom that is relevant to our audit, and we have fulfilled our other ethical responsibilities in accordance with that code. We believe that the audit evidence we have obtained is sufficient and appropriate to provide a basis for our opinion.»",
     rest:"The remaining sections are as in the full ISA 700 model above, unchanged: going concern where applicable, key audit matters for listed entities, other information, the responsibilities sections, then the signature, date and address."},
    {id:"qualified", name:"The Qualified Opinion", en:"Qualified Opinion", ref:"ISA 705.7 and 16–21",
     when:"It is issued in two cases: (a) the auditor has obtained sufficient appropriate evidence and concludes that misstatements, individually or in aggregate, are material but not pervasive to the financial statements; or (b) the auditor is unable to obtain sufficient appropriate evidence, but the possible effects of undetected misstatements, if any, could be material but not pervasive. The key word is «except for» — the financial statements are fair except for a specific, isolable matter.",
     opinion:"«In our opinion, except for the effects of the matter described in the «Basis for Qualified Opinion» section of our report, the accompanying financial statements present fairly, in all material respects, the financial position of Madad Real Estate Group as at 31 December 2026, and its financial performance and cash flows for the year then ended, in accordance with IFRS Accounting Standards as endorsed in the Kingdom of Saudi Arabia.» — In a case of insufficient evidence, this is replaced with «except for the possible effects of the matter described…», because the effect cannot be measured with certainty.",
     basis:"«Basis for Qualified Opinion — Inventory of units held for sale is carried at SAR 96 million without being written down to net realisable value for certain slow-moving units, contrary to the requirements of IAS 2. Had inventory been written down to its net realisable value, it would have decreased by SAR 7 million, cost of sales would have increased, and net profit and zakat and tax payable would have decreased by the same net effect disclosed in the notes. We conducted our audit in accordance with the International Standards on Auditing as endorsed in the Kingdom, we are independent of the Group in accordance with the code of professional conduct and ethics, and we believe that the audit evidence we have obtained is sufficient and appropriate to provide a basis for our qualified opinion.» — In a case of insufficient evidence, the basis describes the limitation and its cause: «We were unable to observe the physical counting of inventory at one of the Group's warehouses because management restricted access to it, and we were unable to verify the quantities through alternative procedures; accordingly, we were unable to determine whether any adjustments to inventory and cost of sales were necessary.» ISA 705.17 requires the matter to be described and its financial effect quantified where possible.",
     rest:"The basis section remains headed «Basis for Qualified Opinion». The remaining sections are as in the ISA 700 model above, noting that the Other Information section appears, and the description of the auditor's responsibilities remains in full as in ISA 700 (abridgement is required only for a disclaimer)."},
    {id:"adverse", name:"The Adverse Opinion", en:"Adverse Opinion", ref:"ISA 705.8 and 16–21",
     when:"It is issued when the auditor has obtained sufficient appropriate evidence and concludes that misstatements, individually or in aggregate, are both material and pervasive to the financial statements, so that the financial statements can no longer be relied upon as a whole. Pervasiveness means that the misstatement is not confined to specific elements, affects a substantial proportion of the financial statements, or the defective disclosure is fundamental to users' understanding (ISA 705.5(a)).",
     opinion:"«In our opinion, because of the significance of the matter described in the «Basis for Adverse Opinion» section of our report, the accompanying financial statements do not present fairly the financial position of Madad Real Estate Group as at 31 December 2026, or its financial performance or cash flows for the year then ended, in accordance with IFRS Accounting Standards as endorsed in the Kingdom of Saudi Arabia.»",
     basis:"«Basis for Adverse Opinion — As described in the notes to the financial statements, the Group has not consolidated a material subsidiary that it acquired during the year and controls, contrary to the requirements of IFRS 10, and has instead accounted for it as an investment at cost. Had the subsidiary been consolidated, many elements of the consolidated financial statements — revenue, assets, liabilities and net profit — would have been affected by a material and pervasive effect not confined to specific line items. We conducted our audit in accordance with the International Standards on Auditing as endorsed in the Kingdom, we are independent of the Group in accordance with the code of professional conduct and ethics, and we believe that the audit evidence we have obtained is sufficient and appropriate to provide a basis for our adverse opinion.»",
     rest:"The basis section remains headed «Basis for Adverse Opinion», and every other known material misstatement is described in it, even if it was not, on its own, the reason for the adverse opinion. The remaining sections are as in the ISA 700 model above, and the Other Information section appears, describing any misstatement in it that relates to the basis matter without repeating it as a new matter."},
    {id:"disclaimer", name:"Disclaimer of Opinion", en:"Disclaimer of Opinion", ref:"ISA 705.9–10 and 19–21",
     when:"It is issued when the auditor is unable to obtain sufficient appropriate evidence and concludes that the possible effects of undetected misstatements, if any, could be both material and pervasive — so there is no basis for any opinion. It is also issued in extremely rare circumstances involving multiple uncertainties that interact so that forming an opinion is impossible despite sufficient evidence on each uncertainty individually (ISA 705.10).",
     opinion:"«We were engaged to audit the accompanying financial statements of Madad Real Estate Group, which comprise the statement of financial position as at 31 December 2026 and the statements of profit or loss, comprehensive income, changes in equity and cash flows for the year then ended, and the accompanying notes, including material accounting policy information. We do not express an opinion on these financial statements. Because of the significance of the matter described in the «Basis for Disclaimer of Opinion» section of our report, we have not been able to obtain sufficient appropriate audit evidence to provide a basis for an audit opinion.» — Note that the heading of the section itself changes from «Auditor's Opinion» to «Disclaimer of Opinion».",
     basis:"«Basis for Disclaimer of Opinion — Management of the Group imposed a limitation that prevented us from observing the physical counting of inventory and from confirming material balances with other parties, and we were unable to perform alternative procedures that achieved the same purpose. Because of the significance of this matter and the pervasiveness of its possible effects on the financial statements as a whole, we have not been able to obtain sufficient appropriate audit evidence to provide a basis for an audit opinion. We are independent of the Group in accordance with the relevant code of professional conduct and ethics as endorsed in the Kingdom, and we have fulfilled our other ethical responsibilities in accordance with that code.» — If the limitation is imposed by management after acceptance of the engagement, the auditor requests its removal, communicates with those charged with governance, and considers withdrawing, where practically and legally possible, before resorting to a disclaimer (ISA 705.11–14).",
     rest:"On a disclaimer: the Other Information section is omitted entirely (see the ISA 720 section above), no Key Audit Matters section is included unless required by law or regulation (ISA 701), and the Auditor's Responsibilities section is abridged to convey that the responsibility was to conduct an audit, without claiming it was completed. The remaining formal sections — title, addressee, signature, date and address — remain as in the ISA 700 model above."}
  ];

  // Anatomy of the report: each element — what it is, when it appears, its place, its reference.
  const anatomyRows = [
    ["Title", "It clearly identifies the document as the «Independent Auditor's Report», to distinguish it from any other report issued by the entity or by the auditor for other purposes.", "Always — a mandatory element in every report.", "The first element of the report, at its head.", "ISA 700.21"],
    ["The Addressee", "Who the report is addressed to: those who appointed the auditor, depending on the circumstances of the engagement — usually the shareholders or those charged with governance, or whoever is specified by law or by the engagement terms.", "Always.", "Directly after the title and before the body of the opinion.", "ISA 700.22"],
    ["Auditor's Opinion", "A summary of the engagement: identifying the entity, the financial statements, the notes, the period and the financial reporting framework, then the opinion wording (fair presentation or compliance). On a disclaimer, the section heading changes to «Disclaimer of Opinion» and no opinion is expressed at all.", "Always — it is the heart of the report.", "The first section of the body; it precedes everything else.", "ISA 700.23–27 · ISA 705.19–21"],
    ["Basis for Opinion", "It states that the audit was conducted in accordance with the adopted standards, independence and fulfilment of ethical responsibilities, and that the evidence is sufficient and appropriate as a basis for the opinion. On a modification, it becomes the «Basis for Qualified/Adverse Opinion / Disclaimer of Opinion» and carries a description of the matter and its quantified effect.", "Always, in a modified form when the opinion is modified.", "It follows the Opinion section directly — this adjacency is mandatory.", "ISA 700.28 · ISA 705.16–18"],
    ["Material Uncertainty Related to Going Concern", "A separate section that draws attention to the financial statements' disclosure of a material uncertainty regarding going concern, and states that the opinion is not modified in respect of this matter.", "Only when a material uncertainty exists and is adequately disclosed. If the disclosure is inadequate, the route is modification of the opinion under ISA 705, not this section.", "After the Basis for Opinion, in a prominent position before Key Audit Matters in the illustrative report ordering.", "ISA 700.29 · ISA 570.22"],
    ["Key Audit Matters (KAM)", "The matters of most significance in the audit of the current period: selected from the matters communicated to those charged with governance, by identifying those that required significant auditor attention (higher assessed risks, significant judgements, significant events or transactions), and then the most significant among them. Each matter describes: why it was considered key, how it was addressed in the audit, with a reference to the related disclosure.", "Mandatory in audits of listed entities, and when required by law or at the auditor's decision. It is not included on a disclaimer of opinion unless required by law or regulation.", "After the going concern section, if any, and before Other Information.", "ISA 700.30–31 · ISA 701.5 and 9–13"],
    ["Emphasis of Matter Paragraph (EOM)", "A paragraph that draws users' attention to a matter appropriately presented or disclosed in the financial statements that, in the auditor's judgement, is fundamental to users' understanding of the financial statements (such as uncertainty over the outcome of exceptional litigation, or early application of a new standard with a pervasive effect). It is not used as a substitute for a modified opinion, for the going concern section, or for key audit matters.", "When the auditor judges it necessary, provided the matter has not been determined to be communicated as a key audit matter.", "After the opinion and the basis for opinion; and before or after the KAM section, depending on the relative significance of the matter in the auditor's judgement.", "ISA 706.8–9"],
    ["Other Matter Paragraph (OM)", "A paragraph about a matter not presented or disclosed in the financial statements that is relevant to users' understanding of the audit, the auditor's responsibilities or the auditor's report (such as the prior-period financial statements having been audited by a predecessor auditor, or a restriction on the distribution or use of the report).", "When the auditor judges the matter relevant to users' understanding, unless law prohibits communicating it.", "After Emphasis of Matter, if any, and usually near the end of the opinion sections and before the responsibilities sections in the illustrative report ordering.", "ISA 706.10–11 · ISA 710.13"],
    ["Other Information", "The section in which the auditor reports on the reading of the other information (such as the annual report): its identification, management's responsibility for it, that the opinion does not cover it and no assurance is provided on it, and the outcome of the reading.", "When the auditor has obtained, or expects to obtain, other information; mandatory for listed entities.", "After Key Audit Matters and the Emphasis of Matter and Other Matter paragraphs, and before the responsibilities sections.", "ISA 700.32 · ISA 720"],
    ["Responsibilities of Management and Those Charged with Governance", "Management's responsibility for the preparation and fair presentation of the financial statements, the necessary internal control and the going concern assessment, and the responsibility of those charged with governance for overseeing the financial reporting process.", "Always.", "After Other Information, and before Auditor's Responsibilities.", "ISA 700.33–36"],
    ["Auditor's Responsibilities", "The auditor's objectives and the limits of reasonable assurance, professional judgement and scepticism, identifying and responding to the risks of material misstatement, obtaining an understanding of internal control without expressing an opinion on its effectiveness, evaluating policies, estimates, going concern and overall presentation, and communicating with those charged with governance. It may be presented in the body of the report, in an appendix, or by reference to the website of an appropriate authority where permitted by law.", "Always, abridged and amended on a disclaimer of opinion.", "After Management's Responsibilities, and before reporting on other requirements.", "ISA 700.37–42"],
    ["Report on Other Legal and Regulatory Requirements", "A separate section for additional reporting duties imposed by law or regulation (such as the requirements of the Companies Law and local SOCPA adoption), with a distinct subheading separating it from the ISA sections.", "When the auditor has additional legal or regulatory reporting duties.", "After Auditor's Responsibilities, at the end of the body of the report before the signature.", "ISA 700.43–45"],
    ["Signature and Name of the Engagement Partner", "The auditor's signature in the name of the firm, personally, or both, depending on the jurisdiction, with the name of the engagement partner stated explicitly in reports on listed entities (except in the rare circumstances where disclosure would threaten personal safety).", "Always; and the partner's name is mandatory for listed entities.", "At the end of the report.", "ISA 700.46–47"],
    ["Date of the Report", "The date on which the auditor takes responsibility for the opinion; it is no earlier than the date on which the auditor obtained sufficient appropriate evidence, including confirmation from those with recognised authority of their responsibility for, and approval of, the financial statements.", "Always.", "At the end of the report, with the signature.", "ISA 700.49"],
    ["Auditor's Address", "The location within the jurisdiction where the auditor practices, so that users can identify and contact the office responsible.", "Always.", "At the end of the report, with the signature and date.", "ISA 700.48"]
  ];

  // Map of the official order of the report's sections as in the ISA 700 illustrative reports.
  const orderMap = [
    "Title — “Independent Auditor's Report”",
    "The Addressee",
    "Auditor's Opinion (or “Disclaimer of Opinion”)",
    "Basis for Opinion (or Basis for Modified Opinion) — immediately follows the Opinion, as required",
    "Material Uncertainty Related to Going Concern — where it exists",
    "Key Audit Matters (KAM) — for listed entities",
    "Emphasis of Matter (EOM) paragraph — where needed, before or after KAM depending on relative significance",
    "Other Matter (OM) paragraph — where needed",
    "Other Information — where ISA 720 applies, and omitted in the case of a disclaimer",
    "Responsibilities of Management and Those Charged with Governance for the Financial Statements",
    "Auditor's Responsibilities for the Audit of the Financial Statements",
    "Report on Other Legal and Regulatory Requirements — where they exist",
    "Name of the Engagement Partner (for listed entities) and Signature",
    "Auditor's Address and Date of the Report"
  ];

  // Distinction table: KAM vs Emphasis of Matter vs Other Matter.
  const distinctionRows = [
    ["Definition", "Matters that, in the auditor's judgment, were of most significance in the audit of the financial statements of the current period, selected from matters communicated with those charged with governance.", "A matter appropriately presented or disclosed in the financial statements that, in the auditor's judgment, is of such importance that it is fundamental to users' understanding of the financial statements, and to which the auditor draws users' attention.", "A matter not presented or disclosed in the financial statements that is relevant to users' understanding of the audit, the auditor's responsibilities or the auditor's report."],
    ["Subject matter: from within the financial statements or outside them?", "They arose from the audit process itself (significant risks, judgements and transactions) and are often linked to disclosures in the financial statements, to which reference is made.", "From within the financial statements only: the matter is already presented and disclosed in them; the paragraph refers to it and does not add new accounting information.", "From outside the financial statements: the matter is not part of their content or disclosures."],
    ["Who determines them", "The auditor, mandatorily for listed entities (or by the auditor's decision / a legal requirement), through a structured selection from the matters communicated with those charged with governance.", "The auditor, in their professional judgment, when both conditions are met: appropriate presentation/disclosure, and fundamental importance to users' understanding.", "The auditor, in their professional judgment, unless law or regulation prohibits reporting on the matter."],
    ["Effect on the Opinion", "They do not modify the opinion, and no separate opinion is expressed on any matter within them.", "It does not modify the opinion — and the Emphasis of Matter paragraph must state explicitly that the auditor's opinion is not modified in respect of the matter emphasised.", "It does not modify the opinion."],
    ["Governing Limits", "They are not a substitute for a modified opinion or for the going concern section; a matter that requires a modification is reported in the basis section, not here.", "It is not a substitute for a modified opinion, for the material uncertainty section, or for KAM; if the matter is a key audit matter, it is reported there.", "It must not be used to conceal a misstatement in the financial statements; a misstatement follows the ISA 450 route and then ISA 705."]
  ];

  function template(api) {
    return `
      <nav class="rdoc-nav" aria-label="Sections of the report as a document">
        <a href="#reportdoc/reportdoc-model">ISA 700 model</a>
        <a href="#reportdoc/reportdoc-oi">Other Information section</a>
        <a href="#reportdoc/reportdoc-710">Carrying the opinion forward · ISA 710</a>
        <a href="#reportdoc/reportdoc-isre">Review conclusions · ISRE 2410</a>
        <a href="#reportdoc/reportdoc-types">Types of report · ISA 705</a>
        <a href="#reportdoc/reportdoc-anatomy">Anatomy of the report, paragraph by paragraph</a>
      </nav>

      <section id="reportdoc-model" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 700 (Revised) · Reporting</p>
          <h2>The independent auditor's report — the full document in illustrative-report order</h2>
          <p>Choosing the opinion is one step; delivering a complete report is another skill. This model presents the sections of the report in the order used in the standard's illustrative reports, with the Opinion required to come first, followed immediately by the Basis for Opinion (ISA 700.23 and 28) — the standard does not fix the order of the remaining elements — and flags, for each section, what it must contain, in a summary in the Academy's own wording, without reproducing the standard's text verbatim. The example: an audit of the annual statements of a listed Saudi real estate group prepared under IFRS as endorsed in the Kingdom.</p>
        </div>
        <label class="rdoc-wording-label"><strong>Wording of the Opinion section by the nature of the framework</strong>
          <select id="reportdoc-wording">
            <option value="fair">Fair presentation framework — such as endorsed IFRS</option>
            <option value="compliance">Compliance framework — a framework prescribed for specific purposes</option>
          </select>
        </label>
        <p class="notice" id="reportdoc-wording-note" role="status"></p>
        <div class="rdoc-doc" role="document" aria-label="Model independent auditor's report">
          <h3 class="rdoc-doctitle">Independent Auditor's Report</h3>
          ${sections.map(s => `
          <article class="rdoc-sec" id="reportdoc-sec-${s.n}">
            <h3><span class="rdoc-num">${s.n}</span> ${s.name} <span class="muted" dir="ltr">· ${s.en}</span></h3>
            <ul>${s.must.map(item => `<li>${item}</li>`).join("")}</ul>
            <p class="rdoc-ref" dir="ltr">${s.ref}</p>
          </article>`).join("")}
          <p class="rdoc-sign">Signature · Name of the engagement partner (for listed entities) · Address of the practice · Date of the report — in the order of ISA 700.46–49</p>
        </div>
        <details>
          <summary>Common assembly errors this model catches</summary>
          <ul>
            <li>Addressing the report to the entity's management because they are the "day-to-day client" — the addressee is whoever appointed the auditor.</li>
            <li>Including the Other Information section alongside a disclaimer of opinion — the section is omitted entirely on a disclaimer (see the interactions below).</li>
            <li>Writing the auditor's responsibilities in wording that implies a guarantee of detecting every fraud, or an opinion on the effectiveness of internal control — both go beyond what the section says.</li>
            <li>Dating the report before the date the statements were authorised by those with authority — the date cannot precede completion of the evidence and the assumption of responsibility for the statements.</li>
            <li>Claiming compliance with the ISAs in a regulator-prescribed format that deleted mandatory elements — the claim is conditional on the minimum elements surviving.</li>
          </ul>
        </details>
        <p>Official source: ${api.source("IAASB Handbook — texts of ISA 700, ISA 705 and ISA 720", handbook)}</p>
      </section>

      <section id="reportdoc-oi" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 720 (Revised) · Within the report model</p>
          <h2>The "Other Information" section — a model of the section and its interaction with the opinion</h2>
          <p>The seventh section in the report's order, and the highest-value reporting gap: the trainee knows they must "read" the annual report, but cannot write the section that reports on that reading. The model below summarises the section's five contents in the Academy's own wording.</p>
        </div>
        <div class="rdoc-spec" aria-label="Model Other Information section">
          <h3>Other Information</h3>
          ${oiLines.map(([head, body]) => `<p><strong>${head}:</strong> ${body}</p>`).join("")}
        </div>
        <h3>How does the section interact with the type of opinion?</h3>
        <p class="swipe-hint" aria-hidden="true">↔ Scroll sideways to see the full table</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Interaction of the Other Information section with the opinion">
          <table>
            <caption class="sr-only">Interaction of the Other Information section with the opinion</caption>
            <thead><tr><th scope="col">Opinion position</th><th scope="col">What happens to the Other Information section</th></tr></thead>
            <tbody>${oiInteractions.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <details>
          <summary>Limits of the section that must not be forgotten</summary>
          <ul>
            <li>Reading does not create assurance: the section expresses no assurance conclusion on the other information, however careful the reading.</li>
            <li>An uncorrected material misstatement described in the section does not by itself modify the opinion on the statements; if the root of the problem lies in the statements themselves, the route is ISA 450 then ISA 705, and if it lies in the auditor's understanding, the route is revisiting the risk assessment under ISA 315.</li>
            <li>A misstatement discovered after the report date follows a different route: request correction, verify it, inform those charged with governance, and consider amending the report distributed to users — not rewriting this section retrospectively.</li>
          </ul>
        </details>
      </section>

      <section id="reportdoc-710" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 710 · Comparative information</p>
          <h2>Carrying a modified opinion forward into the current period</h2>
          <p>Last year's opinion does not die with its year. When corresponding figures are presented, the opinion covers the current period's statements alone, but an unresolved prior modification forces itself into today's report if its effect remains. The governing question: where does the remaining effect sit — in today's figures, in the comparatives alone, or has it gone altogether?</p>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Scenarios for carrying a modified opinion forward">
          <table>
            <caption class="sr-only">Scenarios for carrying a modified opinion forward</caption>
            <thead><tr><th scope="col">Position</th><th scope="col">Treatment in the current period's report</th></tr></thead>
            <tbody>${carryRows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <p>Try the decision yourself in ${api.link("calculators", "the opinion carry-forward simulator across periods", "calc-opinion-carry")} among the simulators and calculators.</p>
        <details>
          <summary>Caution on the two approaches: corresponding figures vs comparative statements</summary>
          <p>Under the "comparative financial statements" approach, the auditor expresses an opinion on each period presented, so one period's outcome may differ from another's, and an Other Matter paragraph discloses if the conclusion on a prior period differs from what was originally reported. Under the corresponding figures approach adopted in the Kingdom, there is a single opinion on the current period, and the corresponding figures are an integral part of it with no separate opinion on them.</p>
        </details>
      </section>

      <section id="reportdoc-isre" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISRE 2410 · Review of interim financial information</p>
          <h2>The review report and modified conclusions — with review logic, not audit logic</h2>
          <p>Listed Saudi real estate development companies publish interim information under IAS 34 that their auditor reviews under ISRE 2410. The trainee's most common error: importing the ISA 705 map wholesale into the review report. A review produces a <strong>conclusion</strong> in negative form ("nothing has come to our attention that causes us to believe that…"), not an opinion — and its modification map has different joints.</p>
        </div>
        <h3>Elements of the review report</h3>
        <ul>
          <li>A title making clear it is an independent auditor's review report, and an addressee according to the circumstances of the engagement.</li>
          <li>An introduction identifying the interim information reviewed and the period, and stating that management is responsible for preparing and presenting it in accordance with endorsed IAS 34.</li>
          <li>A scope paragraph: the review was performed in accordance with ISRE 2410, consists primarily of enquiry and analytical procedures, is substantially narrower than an audit under the auditing standards, and does not enable the auditor to become aware of everything that might be identified in an audit — accordingly, no audit opinion is expressed.</li>
          <li>The conclusion paragraph in its negative form, then the date, the auditor's address and signature. The report is not dated before the auditor has obtained what they need for the conclusion, including management representations.</li>
        </ul>
        <h3>Modified conclusions in a review</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Modified conclusions in an ISRE 2410 review">
          <table>
            <caption class="sr-only">Modified conclusions in an ISRE 2410 review</caption>
            <thead><tr><th scope="col">Matter</th><th scope="col">Treatment in the review report</th></tr></thead>
            <tbody>${reviewRows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <p class="notice"><strong>The trap to avoid:</strong> in an ISA 705 audit, a widespread evidence shortfall leads to a "disclaimer of opinion". In an ISRE 2410 review there is no automatic disclaimer of conclusion as a cell in an ISA 705-style matrix; the rule is non-issuance, withdrawal and communication, with a single exception: if law or regulation requires a report to be issued despite the review being impossible to complete, the auditor disclaims a conclusion and states the reason (ISRE 2410.52). Try it in ${api.link("calculators", "the modified review conclusion simulator", "calc-review-conclusion")}.</p>
      </section>

      <section id="reportdoc-types" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 705 · Modifications to the opinion</p>
          <h2>Types of report — the four types, the decision matrix and their models</h2>
          <p>The type of opinion is not a rhetorical choice; it is the product of two sequential questions: what is the nature of the matter (a misstatement established in the statements, or an inability to obtain sufficient appropriate evidence)? And what is its extent (material only, or material and pervasive)? "Pervasiveness" under ISA 705.5(a) means the effects are not confined to specific elements or accounts, or — even if confined — represent a substantial proportion of the statements, or the defective disclosure is fundamental to users' understanding. The models below are teaching models prepared by the Academy in the style of the standards' illustrative reports: the Opinion and Basis paragraphs are written in full for each type, and the remaining sections cross-refer to <a href="#reportdoc/reportdoc-model">the full ISA 700 model above</a>, so the unmodified model is not repeated here.</p>
        </div>
        <h3>ISA 705 decision matrix</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="ISA 705 decision matrix for the type of opinion">
          <table>
            <caption class="sr-only">Opinion type decision matrix: nature of the matter and its extent</caption>
            <thead><tr><th scope="col">Nature of the matter</th><th scope="col">Extent</th><th scope="col">Type of opinion</th></tr></thead>
            <tbody>${matrixRows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <p class="muted">Outside the matrix: no material misstatement and no evidence shortfall = an unmodified opinion (ISA 700). And before any modification for a misstatement, misstatements are accumulated and evaluated under ISA 450 and their correction requested; modification is a decision on a misstatement that remains uncorrected after exhausting communication with management and those charged with governance.</p>
        ${opinionTypes.map(t => `
        <article class="stack" id="reportdoc-type-${t.id}">
          <h3>${t.name} <span class="muted" dir="ltr">· ${t.en}</span></h3>
          <p><strong>When is it issued?</strong> ${t.when}</p>
          <div class="rdoc-spec" aria-label="Teaching model report — ${t.name}">
            <p class="rdoc-doctitle">Independent Auditor's Report</p>
            <p><strong>To:</strong> The shareholders of Madad Real Estate Group (a listed Saudi joint stock company) — the addressee as in the ISA 700 model above.</p>
            <p><strong>${t.id === "disclaimer" ? "Disclaimer of Opinion" : "Auditor's Opinion"}:</strong> ${t.opinion}</p>
            <p><strong>${t.id === "unmodified" ? "Basis for Opinion" : t.id === "qualified" ? "Basis for Qualified Opinion" : t.id === "adverse" ? "Basis for Adverse Opinion" : "Basis for Disclaimer of Opinion"}:</strong> ${t.basis}</p>
            <p><strong>Remaining sections:</strong> ${t.rest}</p>
            <p class="rdoc-sign">Signature · Name of the engagement partner · Address of the practice · Date of the report — as in the ISA 700 model</p>
          </div>
          <p class="rdoc-ref" dir="ltr">${t.ref}</p>
        </article>`).join("")}
        <p class="notice"><strong>Do not confuse two reports:</strong> the above concerns an <strong>audit opinion</strong> on annual statements under ISA 705. A review of interim information under ISRE 2410 produces a <strong>conclusion</strong> in negative form with a different modification map — qualified and adverse, with no automatic disclaimer of conclusion — treated in <a href="#reportdoc/reportdoc-isre">the review conclusions section above</a>. The wording "we do not express an opinion" in a disclaimer here is not like "nothing has come to our attention" in a review: the first is the absence of any assurance because evidence could not be obtained; the second is negative assurance after a completed review.</p>
        <p>Official source: ${api.source("IAASB Handbook — texts of ISA 705, ISA 706 and ISA 701", handbook)}</p>
      </section>

      <section id="reportdoc-anatomy" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 700, 701, 706, 720 and 570 · Anatomy of the document</p>
          <h2>Anatomy of the report: paragraph by paragraph</h2>
          <p>Every element of the report has a function, a condition for appearing, and a place. The standard does not fix the order of every element; only two positions are mandatory: the Opinion must head the body of the report, and the Basis for Opinion must follow it immediately (ISA 700.23 and 28). The map below follows the order of the standard's illustrative reports, which is the practice adopted in the Kingdom.</p>
        </div>
        <h3>Order map — the sequence of the report's sections</h3>
        <ol class="rdoc-order">
          ${orderMap.map(item => { const [n,...rest] = item.split(" — "); return `<li><span><strong>${n}</strong>${rest.length ? " — " + rest.join(" — ") : ""}</span></li>`; }).join("")}
        </ol>
        <h3>The elements, element by element</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="Anatomy of the elements of the auditor's report">
          <table class="rdoc-wide-table">
            <caption class="sr-only">Anatomy of the elements of the auditor's report: what they are, when they appear, their place and their reference</caption>
            <thead><tr><th scope="col">Element</th><th scope="col">What it is and when it appears</th><th scope="col">Its place in the order</th><th scope="col">Reference</th></tr></thead>
            <tbody>${anatomyRows.map(([a, b, c, d]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td><td dir="ltr">${d}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <h3>The critical distinction: KAM vs Emphasis of Matter vs Other Matter</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="The distinction between Key Audit Matters, Emphasis of Matter and Other Matter">
          <table class="rdoc-wide-table">
            <caption class="sr-only">The distinction between Key Audit Matters, Emphasis of Matter and Other Matter paragraphs</caption>
            <thead><tr><th scope="col">Point of comparison</th><th scope="col">Key Audit Matters (KAM)</th><th scope="col">Emphasis of Matter (EOM)</th><th scope="col">Other Matter (OM)</th></tr></thead>
            <tbody>${distinctionRows.map(([a, b, c, d]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td><td>${d}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <details>
          <summary>A rule that brings the three together</summary>
          <p>None of the three modifies the opinion by itself: KAM describes what most occupied the audit, Emphasis of Matter points to a disclosure that exists in the statements, and Other Matter is context connected with the audit or the report, not the statements. If you find yourself writing one of them because the statements are misstated or the evidence is short, you have chosen the wrong section: that belongs in the Basis for a modified opinion under ISA 705, and your professional ordering always starts with the modification question before the highlighting question.</p>
        </details>
        <p>Official source: ${api.source("IAASB Handbook — texts of ISA 700, ISA 701 and ISA 706", handbook)}</p>
      </section>`;
  }

  function render(root, api) {
    root.innerHTML = template(api);
    const select = root.querySelector("#reportdoc-wording");
    const note = root.querySelector("#reportdoc-wording-note");
    const notes = {
      fair: "Fair presentation framework: the summary opinion wording — the financial statements have been prepared and “present fairly, in all material respects” the financial position, performance and cash flows in accordance with the specified framework. Whether a framework is a fair presentation framework is explicit or implicit in its wording. ISA 700.25.",
      compliance: "Compliance framework: the summary opinion wording — the financial statements have been prepared “in all material respects, in accordance with” the specified framework, without claiming fair presentation. The choice of wording follows the nature of the framework, not the auditor's preference. ISA 700.26."
    };
    const update = () => { note.textContent = notes[select.value] || notes.fair; };
    select.addEventListener("change", update);
    update();
  }

  Academy.register({
    id:"reportdoc", label:"The Report as a Document", title:"The Auditor's Report as a Document — ISA 700, ISA 720, ISA 710 and ISRE 2410",
    description:"A complete model Independent Auditor's Report with its formal sections, the Other Information section, carry-forward of a modified opinion, and review conclusions on interim financial information.",
    keywords:"ISA 700 ISA 705 ISA 710 ISA 720 ISRE 2410 Independent Auditor's Report Management's Responsibilities Auditor's Responsibilities Other Information Carry-forward of the Opinion Review Conclusion Conclusion Interim Review Report",
    render,
    links:[
      {title:"Complete ISA 700 Model Report", text:"The eleven sections in the order of the illustrative reports, and what each section must include", tag:"ISA 700", anchor:"reportdoc-model"},
      {title:"Other Information Section ISA 720", text:"The five contents of the section and how it interacts with a qualified opinion, an adverse opinion and a disclaimer of opinion", tag:"ISA 720", anchor:"reportdoc-oi"},
      {title:"Carry-forward of a Modified Opinion ISA 710", text:"The effect of a prior modification on the current period figures or on the corresponding figures alone, the predecessor auditor and the unaudited period", tag:"ISA 710", anchor:"reportdoc-710"},
      {title:"Modified Review Conclusions ISRE 2410", text:"A qualified and an adverse conclusion in a review, and why the ISA 705 map is not borrowed", tag:"ISRE 2410", anchor:"reportdoc-isre"},
      {title:"Types of Report ISA 705", text:"Decision matrix: misstatement or insufficient evidence × material or pervasive, and a complete model for each type: unmodified, qualified, adverse and disclaimer", tag:"ISA 705", anchor:"reportdoc-types"},
      {title:"Dissecting the Report, Paragraph by Paragraph", text:"A map of the order of the sections, and each element: what it is, when it appears, where it belongs and its reference, and the distinction between KAM, Emphasis of Matter and Other Matter", tag:"ISA 700 · 706", anchor:"reportdoc-anatomy"}
    ],
    questions:[
      {id:"reportdoc-order",topic:"ISA 700",difficulty:1,prompt:"What is the first section to appear in the body of the Independent Auditor's Report after the title and addressee?",choices:["Basis for Opinion","Auditor's Opinion","Management's Responsibilities"],answer:1,feedback:"The Opinion section heads the body of the report, followed immediately by the Basis for Opinion section.",ref:"ISA 700.23 and 28"},
      {id:"reportdoc-addressee",topic:"ISA 700",difficulty:2,prompt:"To whom is the auditor's report addressed by default?",choices:["To the entity's management, because it prepares the financial statements","To those who appointed the auditor — the shareholders or those charged with governance, depending on the circumstances of the engagement","To the regulator, always"],answer:1,feedback:"The addressee is determined by the circumstances of the engagement and by who made the appointment, and is not assumed to be management.",ref:"ISA 700.22"},
      {id:"reportdoc-responsibilities",topic:"ISA 700",difficulty:2,prompt:"Which statement belongs in the Auditor's Responsibilities section?",choices:["The auditor guarantees the detection of all fraud","Reasonable assurance is a high level of assurance, but it is not a guarantee that every material misstatement will always be detected","The auditor expresses an opinion on the effectiveness of internal control in the report on the financial statements"],answer:1,feedback:"The Auditor's Responsibilities section describes the objectives and the limits of reasonable assurance, and states explicitly that the understanding of internal control is not for the purpose of expressing an opinion on its effectiveness.",ref:"ISA 700.37–40"},
      {id:"reportdoc-oi-disclaimer",topic:"ISA 720",difficulty:3,prompt:"The auditor disclaimed an opinion on the financial statements. What happens to the Other Information section in the report?",choices:["It appears, with a description of misstatements in the other information","It appears in its usual form","The section is omitted from the report entirely"],answer:2,feedback:"When a disclaimer of opinion is expressed, the Other Information section is not included; describing it alongside a disclaimer could imply assurance that was not provided.",ref:"ISA 720 · Other Information Section in the Auditor's Report"},
      {id:"reportdoc-carry",topic:"ISA 710",difficulty:3,prompt:"A modification to the prior year's opinion remains unresolved, and its remaining effect affects both the current period figures and the corresponding figures. To what does the basis for modification of the current period opinion refer?",choices:["To the corresponding figures only","To both the current period figures and the corresponding figures","It refers to no figures, because the matter is old"],answer:1,feedback:"The extent of the reference in the basis for modification follows where the remaining effect lies: both sets of figures here are affected.",ref:"ISA 710 · Corresponding Figures"},
      {id:"reportdoc-isre-scope",topic:"ISRE 2410",difficulty:3,prompt:"In a review of interim financial information, management imposed a pervasive scope limitation that prevents completion of the review. What is the correct treatment?",choices:["Issue a disclaimer of conclusion using the same logic as ISA 705","There is no automatic disclaimer of conclusion; the auditor considers not issuing the report or withdrawing, and communicates with those charged with governance","Issue an adverse conclusion"],answer:1,feedback:"ISRE 2410 does not borrow the ISA 705 map; for a limitation that prevents completion of the review, the decision is not to issue / to withdraw, not merely a conclusion heading — unless law requires a report to be issued, in which case a disclaimer of conclusion is expressed with the reason stated (ISRE 2410.52).",ref:"ISRE 2410 · Modified Conclusions and Scope Limitations"},
      {id:"reportdoc-isa402-noref",topic:"ISA 402",difficulty:2,prompt:"The user auditor relied on a service auditor's report (Type 2) and issued an unmodified opinion. Does their report refer to the work of the service auditor?",choices:["Yes — the report refers to the service auditor's work, because the reference shares responsibility between the user auditor and the service auditor for the relevant controls","No reference is made to the work of the service auditor in a report with an unmodified opinion unless required by law or regulation, with a statement that the reference does not diminish the user auditor's responsibility","Only the service auditor's name and firm are mentioned in the report, without describing the work performed, so that users know another auditor was involved in the engagement"],answer:1,feedback:"ISA 402.21–22: a reference could imply a sharing of responsibility that does not exist; if law or regulation requires it, the report states that it does not diminish responsibility (and the auditor may then need the service auditor's consent before making the reference — ISA 402.A43), and the same applies when a reference is made to explain a modified opinion: the reference is not precluded, the report states that it does not diminish the user auditor's responsibility, and the auditor may need the service auditor's consent before making the reference (ISA 402.22 and A44).",ref:"ISA 402.21–22"}
    ]
  });
})();
