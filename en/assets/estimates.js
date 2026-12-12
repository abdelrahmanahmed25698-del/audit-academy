(() => {
  'use strict';

  const id = 'estimates';
  const title = 'Accounting Estimates, Judgements and Management’s Assessments';
  const categories = {
    significant: 'Estimates that may be significant',
    routine: 'Routine estimates',
    judgment: 'Accounting judgements',
    assessment: 'Management’s assessments'
  };

  const inventory = [
    // Each entry connects a decision or measurement to a practical source of evidence.
    ['significant', 'revenue-cost', 'Cost to complete and measuring progress on a development contract', 'IFRS 15',
      'Once you have established that the obligation is satisfied over time, test the method of measuring progress and the estimate of total eligible costs, including the cost to complete.',
      'Agree costs incurred to the general ledger and payment certificates; compare the updated budget with contracts, variation orders and the quantities of work remaining.'],
    ['significant', 'ecl', 'Expected credit losses (ECL)', 'IFRS 9',
      'Evaluate receivables, contract assets and financing or guarantee balances in scope according to their characteristics and terms. Examine forward-looking information and scenario weighting where they apply.',
      'Receivables ageing, subsequent receipts, loan or guarantee terms, and historical default data. Review the consistency of segments and whether forward-looking adjustments are supported.'],
    ['significant', 'nrv', 'Net realisable value of real-estate inventory (NRV)', 'IAS 2',
      'Estimate the selling price in the ordinary course of business less the cost to complete and the costs necessary to make the sale. Compare the result with cost on a basis appropriate to the inventory.',
      'Comparable selling prices, unsold units, completion obligations and necessary selling costs. Examine what subsequent transactions indicate about conditions at the reporting date.'],
    ['significant', 'property-fv', 'Fair value of investment property', 'IAS 40 · IFRS 13',
      'Where fair value measurement applies, examine the valuation technique, the inputs and the comparable market, including property under development and a qualifying right-of-use asset where the conditions apply.',
      'The valuer’s report, lease contracts, comparability of transactions, discount or capitalisation rates, and the appropriateness of management’s expert where one is used.'],
    ['significant', 'impairment', 'Recoverable amount and impairment', 'IAS 36',
      'Where testing is required, examine the higher of value in use and fair value less costs of disposal. The scope includes applicable assets such as operating assets, goodwill and investment property under the cost model.',
      'The approved cash-flow model, actual performance data, the basis of the discount rate, and the sensitivity of the test outcome to the assumptions that drive it.'],
    ['significant', 'equity-impairment', 'Impairment of equity-method investments', 'IAS 28 · IAS 36',
      'After applying the equity method, evaluate impairment evidence under IAS 28. Where testing is required, examine the net investment under the relevant measurement requirements.',
      'The investee’s recent financial statements, indicators of declining performance or value, and cash-flow forecasts or market evidence.'],
    ['significant', 'derivatives', 'Valuation of derivative financial instruments', 'IFRS 9 · IFRS 13',
      'Examine the fair value measurement of interest rate swaps and other derivatives. Whether hedge accounting requirements are met is studied separately where it is applied.',
      'The instrument’s terms, counterparty confirmation and market data at the measurement date. Test the model and inputs, and the hedge relationship documentation file where it applies.'],
    ['significant', 'provisions', 'Provisions and claims subject to uncertainty', 'IAS 37',
      'After evaluating the recognition conditions, examine the best estimate of the amount required to settle the obligation. Examples include disputes, defects, warranties and onerous contracts.',
      'Correspondence from the legal or technical adviser, claims history, contracts, and the basis for estimating the range and timing.'],
    ['significant', 'restoration', 'Decommissioning and site restoration', 'IAS 16 · IAS 37 · IFRIC 1',
      'Examine the applicable obligation, the timing and cost of the cash flows and discounting where required. Review the effect of a change in the estimated obligation on the asset and the provision under the applicable treatment.',
      'Lease or licence terms, the engineering scope of work, price quotations, and the expected timing of execution.'],
    ['significant', 'sale-measurement', 'Measurement of an asset or disposal group held for sale', 'IFRS 5',
      'After the classification conditions are met, apply the measurement rules within the scope of the standard, including measurement at the lower of carrying amount and fair value less costs to sell where applicable.',
      'Offers supporting value, eligible costs to sell, and agreement of the carrying amount after the measurement required immediately before classification.'],
    ['significant', 'benefits', 'Defined benefit obligation for employees', 'IAS 19',
      'Evaluate the appropriate actuarial assumptions, including the discount rate, salary growth, staff turnover and mortality, according to the nature of the plan.',
      'Employee data, benefit terms, the actuary’s report, and agreement of the key inputs to their sources.'],

    ['routine', 'depreciation', 'Useful lives and depreciation methods', 'IAS 16 · IFRS 16 · IAS 40',
      'Examine the life, method and residual value under the requirements for the asset. Review operating assets, right-of-use assets and cost-model investment property as applicable.',
      'The asset register, actual usage, replacement plans and contracts. Reconsider when the pattern of use or the life assessment changes.'],
    ['routine', 'amortization', 'Amortisation of finite-life intangible assets', 'IAS 38',
      'Examine the finite life, the amortisation method and the date the asset became available for use.',
      'Licence contracts, the contractual or economic life, the asset register and a recalculation of the amortisation.'],
    ['routine', 'materials', 'Write-down of construction materials and spare parts', 'IAS 2',
      'Examine the appropriateness of the write-down for slow-moving or obsolete materials within inventory.',
      'Movement and ageing reports, physical condition, use of the materials after the date, and evidence of selling prices or expected use.'],
    ['routine', 'short-ecl', 'Credit losses on homogeneous short-term receivables', 'IFRS 9',
      'Application can be simpler where characteristics are homogeneous and uncertainty is limited. Reassess when collections deteriorate or sector conditions change.',
      'Payment and default history, completeness of the ageing data, subsequent collection results, and the basis of any forward-looking adjustment.'],
    ['routine', 'warranty', 'Warranty and maintenance based on stable experience', 'IAS 37',
      'Test the validity of the claims pattern and its cost where historical experience is used. A change in project type or defects can raise the uncertainty.',
      'Contracts, the claims log and repair work, with a comparison of the earlier provision against actual settlements.'],
    ['routine', 'lease-rate', 'Incremental borrowing rate for leases', 'IFRS 16',
      'Where the implicit rate cannot be readily determined, examine an incremental borrowing rate that fits the currency, term, security and borrowing environment.',
      'Comparable market financing and the methodology for adjusting for currency, term and security differences.'],
    ['routine', 'zakat-tax', 'Routine zakat and tax accruals', 'Per the applicable framework and regulations',
      'Identify the nature of the accrual, the applicable framework and the source of measurement uncertainty. Evaluate non-routine matters on their own facts.',
      'Reconciliation of the zakat base or tax base to the books, returns and correspondence, and the basis for estimating open matters.'],

    ['judgment', 'revenue-timing', 'Timing of revenue recognition', 'IFRS 15',
      'Determine whether the obligation is satisfied over time or at a point in time. Where you rely on 35(c), test that there is no alternative use and an enforceable right to payment for performance completed to date.',
      'The contract, amendments, termination and customisation terms, and the legal basis for enforceability where needed.'],
    ['judgment', 'property-use', 'Property classification and transfers on a change in use', 'IAS 2 · IAS 16 · IAS 40',
      'Examine the nature of the use to determine inventory, investment property or an operating asset. When studying a transfer, look for evidence of a change in use and that its conditions are met.',
      'Occupancy or leasing records, the development plan, evidence of the existing use and the date it changed.'],
    ['judgment', 'allocation-capitalization', 'Allocation of shared costs and capitalisation of borrowing costs', 'IAS 2 · IAS 23',
      'Document the basis for allocating infrastructure costs between projects, phases and units. Identify the qualifying asset and the periods for starting, suspending and stopping capitalisation where applicable.',
      'Allocation schedules and their criteria, monitoring of development activity, the link between financing and the project, and records of stoppage and completion periods.'],
    ['judgment', 'cgu', 'Impairment indicators and identifying cash-generating units (CGUs)', 'IAS 36',
      'Evaluate impairment indicators and identify the smallest group of assets that generates largely independent cash inflows. Keep in mind the annual tests required for some assets regardless of whether indicators appear.',
      'Budgets by unit, how management monitors performance, actual cash flows, and market or vacancy data.'],
    ['judgment', 'control-funds', 'Control, joint arrangements and real-estate funds', 'IFRS 3 · IFRS 10 · IFRS 11 · IFRS 12 · IAS 28',
      'Evaluate control, joint control or significant influence, then classify the arrangement and treat intra-group profits, or profits with the investee, according to the type of relationship and transaction.',
      'Fund regulations, contracts, the parties’ rights and records of decisions over relevant activities. Examine substantive rights and the principal-versus-agent relationship where applicable.'],
    ['judgment', 'leases', 'Lease term, classification and modifications', 'IFRS 16',
      'Evaluate extension and termination options when determining the term, and the purchase option under the applicable treatment. Review the separation of components, lessor classification, modifications and sale-and-leaseback on their facts.',
      'The contract, option terms and economic incentives, modifications, and evidence that a sale occurred when evaluating a sale and leaseback.'],
    ['judgment', 'recognition-sale', 'Recognising a provision or classifying an asset as held for sale', 'IAS 37 · IFRS 5',
      'For a provision, examine the present obligation, the probability of an outflow and the ability to estimate reliably. For a sale, test availability for immediate sale and high probability, and evaluate the definition of a discontinued operation separately.',
      'The dispute file and legal opinion, or the sale decision, marketing and expected timing, according to the matter.'],
    ['judgment', 'fair-value-inputs', 'Highest and best use and the fair value hierarchy level', 'IFRS 13',
      'Evaluate the highest and best use of a non-financial asset and the appropriateness of the valuation technique. Determine the level according to the lowest significant input to the measurement as a whole.',
      'Permitted-use terms, market evidence and market-participant assumptions, with identification of the unobservable inputs.'],
    ['judgment', 'reporting-scope', 'Related parties, segments and subsequent events', 'IAS 24 · IFRS 8 · IAS 10',
      'Identify related parties and the nature of the transaction, and the segments that meet the aggregation or disclosure criteria where IFRS 8 applies. Classify a subsequent event according to whether it evidences conditions that existed at the reporting date.',
      'The ownership and management structure, the chief operating decision maker’s reporting pack, and minutes and facts arising after the reporting date.'],

    ['assessment', 'going-concern', 'Going-concern basis and material uncertainty', 'IAS 1 / IAS 8 · ISA 570',
      'Evaluate the appropriateness of the going-concern basis, the matters that may cast significant doubt, the effect of management’s available actions and whether disclosure of a material uncertainty is needed.',
      'An updated cash forecast, stress tests, lender correspondence, and evidence of the feasibility of mitigating actions.'],
    ['assessment', 'liquidity', 'Liquidity and funding completion of projects', 'Management’s assessment · input to going concern',
      'Compare expected cash flows with contractor payments, debt and working-capital needs. Test delays in collections or increases in the cost to complete.',
      'A cash forecast linked to project budgets, repayment schedules, subsequent collections, and details of available financing and its uses.'],
    ['assessment', 'covenants', 'Covenants, refinancing and support', 'Management’s assessment · financing terms',
      'Recalculate compliance with covenants according to the contract and its dates. Identify how enforceable refinancing or support is, and what the facts mean for presentation and disclosure.',
      'Financing contracts, measurement dates, lender approvals and waivers, and evidence of the supporter’s ability and commitment where management relies on it.'],
    ['assessment', 'market', 'Market, demand, prices and occupancy', 'Input to estimates · depends on the item',
      'Use market data as an input to challenge management’s expectations about sales, occupancy and growth. Review the consistency of a single input across several models, or the justification for it differing.',
      'Comparable sector reports, sales and rental data, vacancy periods, and the performance of similar projects.']
  ];

  const caseData = Object.freeze({ price: 36, incurred: 9.6, previousCost: 24, revisedCost: 28.8 });

  const sourceLinks = [
    ['ISA 540 (Revised) · IAASB', 'https://www.iaasb.org/publications/isa-540-revised-auditing-accounting-estimates-and-related-disclosures-9'],
    ['Auditing standards adoption document · SOCPA', 'https://socpa.org.sa/getattachment/Socpa/Professional-standards/International-Standards/2024/Adaption-audit-2022.pdf.aspx?lang=ar-SA'],
    ['IAS 1 · Application judgements and uncertainty', 'https://www.ifrs.org/issued-standards/list-of-standards/ias-1-presentation-of-financial-statements/'],
    ['IAS 8 · Basis of preparation of financial statements', 'https://www.ifrs.org/issued-standards/list-of-standards/ias-8-basis-of-preparation-of-financial-statements/'],
    ['IFRS 18 · Effective date and transition', 'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-18-presentation-and-disclosure-in-financial-statements/'],
    ['IFRS 15 · Revenue from contracts with customers', 'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/']
  ];

  const normalize = value => value.toLowerCase().normalize('NFKC')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, digit => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) % 10))
    .replace(/\b(ifrs|ias|isa|ifric)[\s-]*(?=\d)/g, '$1 ');
  const standardCodes = /\b(?:ifrs|ias|isa|ifric) \d+\b/g;

  const estimatedRevenue = cost => caseData.price * caseData.incurred / cost;
  /* Locale comes from core.js (Academy.l10n) so this tree cannot drift from
     the rest of the site; the fallback keeps the module usable standalone. */
  const l10n = (typeof Academy !== 'undefined' && Academy.l10n) ||
    { number: (value, digits = 2) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: digits, numberingSystem: 'latn' }).format(value) };
  const number = value => l10n.number(value, 2);
  const signed = value => Math.abs(value) < 0.005 ? '0' : (value < 0 ? '−' : '+') + number(Math.abs(value));
  const anchor = key => 'est-' + key;
  let revealFilteredCard;

  Academy.register({
    id,
    title,
    label: 'Estimates and accounting judgements',
    description: 'Identify what management measures, what it judges when applying a policy, and what it needs to assess when preparing the statements. Apply that to a real-estate development file.',
    keywords: 'ISA 540 estimates accounting estimate professional judgements estimation uncertainty management bias going concern ECL NRV cost to complete expected credit losses judgement judgment management assessment',
    links: [
      ...inventory.map(([group, key, name, ref, focus]) => ({ title: name, anchor: anchor(key), tag: group === 'assessment' ? 'risk' : 'account', text: focus, keywords: ref })),
      { title: 'Auditing accounting estimates under ISA 540', anchor: 'est-audit', tag: 'procedure', text: 'Methods, assumptions and data; estimation uncertainty, bias and management’s disclosures.' },
      { title: 'Workshop: cost to complete and revenue on a real-estate development contract', anchor: 'est-practice', tag: 'scenario', text: 'A hypothetical case measuring the effect of a change in total cost on the percentage of completion and cumulative revenue.' },
      { title: 'Classify the matter: estimate, judgement or management assessment?', anchor: 'est-distinguish', tag: 'scenario', text: 'The rule for telling an accounting estimate from an accounting judgement and a management assessment, with a classification drill from the real-estate development file.' }
    ],
    onAnchor(key) {
      revealFilteredCard?.(key);
    },
    render(root, api) {
      const jump = (key, label) => `<a href="${api.href(id, key)}">${label}</a>`;
      const card = ([group, key, name, ref, focus, evidence]) => `
        <details class="est-card" id="${anchor(key)}" data-est-category="${group}">
          <summary><span><strong>${api.escape(name)}</strong><small><bdi dir="auto">${api.escape(ref)}</bdi></small></span></summary>
          <div class="est-card-body"><p>${api.escape(focus)}</p><h4>What evidence do I ask for?</h4><p>${api.escape(evidence)}</p></div>
        </details>`;
      const classifyTypes = [['estimate', 'Accounting estimate'], ['judgment', 'Accounting judgement'], ['assessment', 'Management’s assessment']];
      const classifyItems = [
        ['Measuring the net realisable value of completed units that have not yet been sold', 'estimate', 'The output is a number in the financial statements (net realisable value), and the source of uncertainty is the future selling price and costs to sell — so it is an estimate.'],
        ['Determining whether the conditions for recognising revenue over time apply to an off-plan sale contract', 'judgment', 'The decision is an interpretation of the IFRS 15 requirements and their application to the contract’s facts — a judgement made in applying a policy, and it comes before any numerical measurement.'],
        ['Analysing the company’s ability to complete its projects and pay its contractors over the next twelve months', 'assessment', 'A broader analysis of liquidity and going concern that supports a decision about the basis of preparation and feeds other assumptions — a management assessment.'],
        ['Measuring expected credit losses on customers’ instalments receivable', 'estimate', 'The output is a number (the loss allowance) subject to uncertainty over timing and collection — an estimate, however many judgements its model needs inside it.'],
        ['Identifying cash-generating units when testing assets for impairment', 'judgment', 'Identifying the units applies the IAS 36 definition to the company’s structure and cash flows — a decision made in applying a policy; measuring the recoverable amount (the estimate) comes after it.']
      ];

      root.innerHTML = `
        <div class="estimates-module">
          <nav class="est-page-nav" aria-label="Sections of the estimates lesson">
            ${jump('est-distinguish', 'How do you tell them apart?')} ${jump('est-catalog', 'Examples and evidence guide')} ${jump('est-audit', 'Audit steps')} ${jump('est-practice', 'Cost-to-complete case')} ${jump('est-disclosure', 'Disclosure and references')}
          </nav>
          <div class="est-concepts" aria-label="The difference between the types of matter">
            <article><h2>Accounting estimate</h2><p>A monetary amount that is subject to measurement uncertainty.</p><p>Such as measuring development revenue using the estimated cost to complete.</p><p class="est-disc">In the disclosures: sources of estimation uncertainty — <bdi>IAS 1.125</bdi></p></article>
            <article><h2>Accounting judgement</h2><p>A decision made when applying a policy to the facts.</p><p>Such as evaluating the conditions for recognising revenue over time.</p><p class="est-disc">In the disclosures: the judgements with the most significant effect on the amounts recognised — <bdi>IAS 1.122</bdi></p></article>
            <article><h2>Management’s assessment</h2><p>A broader analysis that supports a decision about the statements or supplies inputs to estimates.</p><p>Such as assessing liquidity and the factors affecting going concern.</p><p class="est-disc">In the disclosures: supports the going-concern assessment and disclosure of any material uncertainty, where one exists.</p></article>
          </div>

          <section class="est-section est-distinguish" id="est-distinguish" aria-labelledby="est-distinguish-title">
            <h2 id="est-distinguish-title">How do you tell them apart?</h2>
            <ol class="est-rule-list">
              <li>Is it a <strong>monetary amount</strong> in the financial statements that is subject to <strong>measurement uncertainty</strong>? → <strong>Accounting estimate</strong>.</li>
              <li>Is the decision a <strong>choice or an interpretation</strong> made when applying a policy to facts? → <strong>Accounting judgement</strong>.</li>
              <li>Is it an <strong>analysis</strong> that supports a decision about the statements or supplies an estimate with inputs? → <strong>Management’s assessment</strong>.</li>
            </ol>
            <p class="muted">A single matter can combine all three: the judgement to recognise revenue over time opens the estimate of the percentage of completion, and that estimate is fed by management’s assessment of the cost to complete and of liquidity.</p>
            <p class="muted">Distinguish the estimate's inputs (e.g. useful life) from the estimated amount itself (e.g. the depreciation charge).</p>
            <form class="est-quiz est-classify" aria-labelledby="est-classify-title">
              <h3 id="est-classify-title">Classify the matter</h3>
              <p class="muted">For each matter, choose its type, then review your classification.</p>
              ${classifyItems.map(([text], i) => `<fieldset><legend>${i + 1}. ${api.escape(text)}</legend>${classifyTypes.map(([value, label]) => `<label><input type="radio" name="est-class-${i}" value="${value}" required> ${label}</label>`).join('')}<p class="est-feedback est-class-fb" id="est-class-fb-${i}" role="status" hidden></p></fieldset>`).join('')}
              <button class="button primary" type="submit">Review my classification</button>
              <p id="est-classify-score" class="est-feedback" role="status" hidden></p>
            </form>
          </section>

          <section class="est-section" id="est-catalog" aria-labelledby="est-catalog-title">
            <h2 id="est-catalog-title">Examples from real-estate development</h2>
            <p>Start with the matter, then open its card to identify the first piece of evidence you would ask for. The degree of uncertainty and complexity can differ from one company and period to another.</p>
            <div class="est-filters">
              <label for="est-query">Search within the examples<input type="search" id="est-query" dir="auto" placeholder="Cost to complete or liquidity" autocomplete="off"></label>
              <label for="est-category">Type of matter<select id="est-category"><option value="all">All types</option>${Object.entries(categories).map(([key, text]) => `<option value="${key}">${text}</option>`).join('')}</select></label>
            </div>
            <p class="est-count muted" id="est-result-count" role="status"></p>
            <p id="est-no-results" class="notice" hidden>No results. Try a standard or a shorter word.</p>
            ${Object.entries(categories).map(([group, label]) => `<section class="est-card-group" data-est-group="${group}"><h3>${label}</h3><div class="est-card-grid">${inventory.filter(item => item[0] === group).map(card).join('')}</div></section>`).join('')}
          </section>

          <section class="est-section" id="est-audit" aria-labelledby="est-audit-title">
            <h2 id="est-audit-title">From risk to the audit conclusion</h2>
            <p>Link the <bdi>ISA 540</bdi> procedures to your assessment of the risk of material misstatement. Evaluate estimation uncertainty, complexity and subjectivity alongside the other relevant risk factors, and determine, as applicable, whether the risk is a significant risk.</p>
            <ol class="est-steps">
              <li><strong>Understand the estimate.</strong> Identify the item, the framework and how management made the estimate. Review the outcomes or re-estimation of prior periods as appropriate to assessing current risk.</li>
              <li><strong>Design the response.</strong> Draw on evidence from events up to the date of the auditor’s report, test how management made the estimate, or develop the auditor’s own point estimate or range. You may need to combine more than one approach.</li>
              <li><strong>Test what drives the outcome.</strong> Examine the method, the significant assumptions and the data. Evaluate supporting and contradictory evidence and indicators of management bias, and use specialist expertise where needed.</li>
              <li><strong>Document the conclusion and the disclosure.</strong> Evaluate the reasonableness of the estimate and the related disclosures under the applicable framework, and link the outcome to the risks, the evidence and any matters still open.</li>
            </ol>
          </section>

          <section class="est-section est-case" id="est-practice" aria-labelledby="est-practice-title">
            <h2 id="est-practice-title">A hypothetical project cost-to-complete case</h2>
            <p>Assume the contract meets the <bdi>IFRS 15.35(c)</bdi> condition, that progress measured by eligible costs depicts performance, and that the transaction price does not change. The contract price is <bdi>36</bdi> SAR million and the eligible costs incurred are <bdi>9.6</bdi> million. The project team has raised the expected total cost from <bdi>24</bdi> to <bdi>28.8</bdi> million.</p>
            <div class="est-range">
              <label for="est-cost">Move the expected total cost <span class="muted">(SAR million)</span></label>
              <output for="est-cost" id="est-cost-value" dir="ltr"></output>
              <input id="est-cost" type="range" min="21" max="34" step="0.1" value="${caseData.revisedCost}" dir="ltr">
            </div>
            <div class="est-metrics" aria-label="Effect of the change in total cost">
              <div><span>Updated percentage of completion</span><strong id="est-progress-value" dir="ltr"></strong></div>
              <div><span>Updated cumulative revenue</span><strong id="est-revenue-value" dir="ltr"></strong><small>SAR million</small></div>
              <div><span>Difference from the previous estimate</span><strong id="est-difference-value" dir="ltr"></strong><small>cumulative SAR million</small></div>
            </div>
            <p class="est-base muted">On the previous basis, completion was <bdi>9.6 ÷ 24 = 40%</bdi> and cumulative revenue was <bdi>14.4</bdi> SAR million. To compute the period’s revenue, deduct the cumulative revenue recognised up to the start of the period from the updated cumulative revenue.</p>
            <form class="est-quiz" aria-labelledby="est-question">
              <fieldset><legend id="est-question">What is the most appropriate step before accepting the updated cost to complete?</legend>
                <label><input type="radio" name="est-answer" value="budget" required> Accept the figure because management has approved the new budget</label>
                <label><input type="radio" name="est-answer" value="evidence"> Tie the updated budget to the remaining work and contracts, then recalculate progress</label>
                <label><input type="radio" name="est-answer" value="billed"> Rely on the invoices issued by the project to determine the percentage of progress</label>
              </fieldset>
              <button class="button primary" type="submit">Check my answer</button>
              <p id="est-case-feedback" class="est-feedback" role="status" hidden></p>
            </form>
          </section>

          <section class="est-section" id="est-disclosure" aria-labelledby="est-disclosure-title">
            <h2 id="est-disclosure-title">What shows up in the financial statements?</h2>
            <div class="est-disclosure-grid">
              <div><h3>Judgements in applying policies</h3><p>Evaluate the disclosure of the judgements that had the most significant effect on the amounts recognised, such as the revenue-timing judgement where the standard applies.</p></div>
              <div><h3>Sources of estimation uncertainty</h3><p>Evaluate the disclosure of the assumptions and other major sources of estimation uncertainty that carry a significant risk of a material adjustment to the carrying amounts of assets or liabilities within the next financial year. State the nature of the assets or liabilities and their carrying amounts in the cases that meet the requirements.</p></div>
            </div>
            <p>Before <bdi>IFRS 18</bdi> is applied, review <bdi>IAS 1.122</bdi> and <bdi>IAS 1.125–133</bdi>. Once it is applied, review <bdi>IAS 8.27G</bdi> and <bdi>IAS 8.31A–31I</bdi>. International mandatory application of <bdi>IFRS 18</bdi> begins for annual periods starting on or after 1 January 2027, with early application permitted.</p>
            <p>Item-specific standards may add further disclosures. Also examine whether updating an estimate because of new information is accounted for in the current period and affected future periods, or whether the matter involves a prior-period error under <bdi>IAS 8</bdi>.</p>
            <h3>Official references</h3>
            <ul class="est-sources">${sourceLinks.map(([label, url]) => `<li>${api.source(label, url)}</li>`).join('')}</ul>
          </section>

          <nav class="est-related" aria-label="Related workshops">
            <h2>Related workshops</h2>
            <div>${api.link('learn', 'Estimates audit lesson', 'lesson-estimates')} ${api.link('engagement', 'Real-estate engagement file')} ${api.link('itemexam', 'Item examination guide')}</div>
          </nav>
        </div>`;

      const query = root.querySelector('#est-query');
      const category = root.querySelector('#est-category');
      const cards = [...root.querySelectorAll('[data-est-category]')];
      const groups = [...root.querySelectorAll('[data-est-group]')];
      const cardSearch = new Map(inventory.map(record => [anchor(record[1]), normalize(record.slice(2).join(' '))]));

      function filterCards() {
        const search = normalize(query.value);
        const standards = search.match(standardCodes) || [];
        const terms = search.replace(standardCodes, ' ').split(/\s+/).filter(Boolean);
        let count = 0;
        for (const element of cards) {
          const text = cardSearch.get(element.id);
          const codes = text.match(standardCodes) || [];
          const matchesType = category.value === 'all' || element.dataset.estCategory === category.value;
          element.hidden = !matchesType || !standards.every(code => codes.includes(code)) || !terms.every(term => text.includes(term));
          if (!element.hidden) count += 1;
        }
        for (const group of groups) group.hidden = !group.querySelector('[data-est-category]:not([hidden])');
        root.querySelector('#est-result-count').textContent = `Showing ${count} of ${cards.length}`;
        root.querySelector('#est-no-results').hidden = count !== 0;
      }

      query.addEventListener('input', filterCards);
      category.addEventListener('change', filterCards);
      revealFilteredCard = key => {
        const element = cards.find(candidate => candidate.id === key);
        if (!root.isConnected || !element?.hidden) return;
        query.value = '';
        category.value = 'all';
        filterCards();
      };
      filterCards();

      const range = root.querySelector('#est-cost');
      function updateCase() {
        const cost = range.valueAsNumber;
        root.querySelector('#est-cost-value').textContent = number(cost);
        root.querySelector('#est-progress-value').textContent = number(caseData.incurred / cost * 100) + '%';
        const revenue = estimatedRevenue(cost);
        root.querySelector('#est-revenue-value').textContent = number(revenue);
        root.querySelector('#est-difference-value').textContent = signed(revenue - estimatedRevenue(caseData.previousCost));
      }
      range.addEventListener('input', updateCase);
      updateCase();

      const quiz = root.querySelector('.est-quiz');
      const feedback = root.querySelector('#est-case-feedback');
      const explanations = {
        budget: 'Approving the budget proves it was approved internally. Ask for the breakdown of the remaining work and costs and examine its evidence before recalculating progress.',
        evidence: 'Correct. Test what changed in the completion estimate against the project documents, examine the costs incurred and included in the measure, then recalculate and evaluate the disclosure.',
        billed: 'Invoices show billing, which can differ from the pattern of performance. Review the evidence of eligible costs and the progress-measurement method that fits the facts.'
      };
      quiz.addEventListener('change', () => { feedback.hidden = true; });
      quiz.addEventListener('submit', event => {
        event.preventDefault();
        const selection = new FormData(quiz).get('est-answer');
        if (!Object.hasOwn(explanations, selection)) return;
        feedback.dataset.result = selection === 'evidence' ? 'correct' : 'review';
        feedback.hidden = false;
        feedback.textContent = explanations[selection];
      });

      const classify = root.querySelector('.est-classify');
      const classifyScore = root.querySelector('#est-classify-score');
      classify.addEventListener('change', () => { classifyScore.hidden = true; });
      classify.addEventListener('submit', event => {
        event.preventDefault();
        const answers = new FormData(classify);
        let score = 0;
        classifyItems.forEach(([, answer, why], i) => {
          const fb = root.querySelector('#est-class-fb-' + i);
          const ok = answers.get('est-class-' + i) === answer;
          if (ok) score += 1;
          fb.dataset.result = ok ? 'correct' : 'review';
          fb.textContent = (ok ? 'Correct. ' : 'Not quite. ') + why;
          fb.hidden = false;
        });
        classifyScore.dataset.result = score === classifyItems.length ? 'correct' : 'review';
        classifyScore.textContent = `Your score: ${score} of ${classifyItems.length}` + (score === classifyItems.length ? ' — a sound distinction between the three types.' : ' — review the explanations, then try again.');
        classifyScore.hidden = false;
      });
    }
  });
})();
