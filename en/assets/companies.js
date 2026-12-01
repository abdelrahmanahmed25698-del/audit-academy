(() => {
  'use strict';

  /* "Application to Companies" section — Phases A + B: the construction company and the industry & trading company, complete.
     All amounts are in thousands of Saudi Riyals (SAR) unless otherwise stated. Both companies are entirely fictional. */

  const fmt = (api, v, d = 0) => api.format(v, d);

  const docs = [
    {
      id: 'CON-D01', anchor: 'con-doc-1', title: 'Summary of the Main Contract — Residential Tower',
      party: 'Contract between "Mistara Building Contracting" and the customer (both parties fictional)',
      date: '1 March 2025', ref: 'Contract No. C-2025-014', status: 'Approved and in force · The text shown is an extract',
      body: `<p>A fixed-price construction contract to build a residential tower on the customer's land; the customer controls the asset as it is created, so revenue is recognised over time under IFRS 15 ¶35(b), and progress is measured using the cost-to-cost method (cost input method).</p>
      <div class="table-wrap"><table><caption>Contract price terms and key conditions · SAR thousands</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount / Condition</th></tr></thead><tbody>
      <tr><th scope="row">Original construction works</th><td dir="ltr">58,000</td></tr>
      <tr><th scope="row">Approved variation order VO-03 (additional façade works)</th><td dir="ltr">2,000</td></tr>
      <tr><th scope="row"><strong>Total contract price</strong></th><td dir="ltr"><strong>60,000</strong></td></tr>
      <tr><th scope="row">Retention</th><td>10% of each interim certificate until provisional handover, then 5% until final handover</td></tr>
      <tr><th scope="row">Cumulative billings to 31 December 2026</th><td dir="ltr">26,000</td></tr>
      <tr><th scope="row">Claim for additional works submitted to the customer</th><td>3,200 — not approved in writing as at the reporting date</td></tr>
      </tbody></table></div>`
    },
    {
      id: 'CON-D02', anchor: 'con-doc-2', title: 'Cost Report for the Main Contract to the Reporting Date',
      party: 'Project management and the company cost control unit (fictional party)',
      date: '31 December 2026', ref: 'COST-C-2026-12', status: 'Management draft · Under review by the external auditor',
      body: `<p>The report presents the costs incurred and management's estimate of the cost to complete, as stated in management's draft at the reporting date. The "cost to complete" estimate is the subject of the first decision card on this page.</p>
      <div class="table-wrap"><table><caption>Costs incurred by type and measurement of progress · SAR thousands</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
      <tr><th scope="row">Subcontractors (about 55% of costs incurred)</th><td dir="ltr">15,200</td></tr>
      <tr><th scope="row">Materials installed in the works</th><td dir="ltr">8,100</td></tr>
      <tr><th scope="row">Direct labour and equipment</th><td dir="ltr">3,400</td></tr>
      <tr><th scope="row">Eligible direct site set-up costs (not uninstalled materials)</th><td dir="ltr">900</td></tr>
      <tr><th scope="row"><strong>Total costs incurred to date</strong></th><td dir="ltr"><strong>27,600</strong></td></tr>
      <tr><th scope="row">Cost to complete (management estimate)</th><td dir="ltr">18,400</td></tr>
      <tr><th scope="row"><strong>Total expected cost</strong></th><td dir="ltr"><strong>46,000</strong></td></tr>
      <tr><th scope="row">Percentage of completion (27,600 ÷ 46,000)</th><td dir="ltr">60.00%</td></tr>
      <tr><th scope="row">Cumulative revenue (60% × 60,000)</th><td dir="ltr">36,000</td></tr>
      <tr><th scope="row">Cumulative billings</th><td dir="ltr">26,000</td></tr>
      <tr><th scope="row"><strong>Contract asset (36,000 − 26,000)</strong></th><td dir="ltr"><strong>10,000</strong></td></tr>
      </tbody></table></div>`
    },
    {
      id: 'CON-D03', anchor: 'con-doc-3', title: 'Schedule of Retentions Held by Customers',
      party: 'Company finance department (fictional party)',
      date: '31 December 2026', ref: 'RET-2026-12', status: 'Prepared by management · Customer confirmations not yet received',
      body: `<p>Retentions are a conditional right — conditional on provisional or final handover being achieved, or on the defects inspection being resolved — that is, conditional on something other than the mere passage of time. They are therefore presented within contract assets, not trade receivables (IFRS 15 ¶105 and ¶108), and remain subject to expected credit loss measurement. An amount of 1,400 of the main contract retentions relates to a dispute over execution defects that was unresolved at the reporting date.</p>
      <div class="table-wrap"><table><caption>Retentions by contract · SAR thousands</caption><thead><tr><th scope="col">Contract</th><th scope="col">Retention</th><th scope="col">Release condition / status</th></tr></thead><tbody>
      <tr><th scope="row">Residential tower (main contract C-2025-014)</th><td dir="ltr">5,900</td><td>of which 1,400 is disputed — execution defects under technical inspection</td></tr>
      <tr><th scope="row">Warehouses contract</th><td dir="ltr">2,300</td><td>Released at provisional handover</td></tr>
      <tr><th scope="row">Infrastructure works contract</th><td dir="ltr">1,400</td><td>Released at final handover</td></tr>
      <tr><th scope="row"><strong>Total (within contract assets — conditional rights)</strong></th><td dir="ltr"><strong>9,600</strong></td><td></td></tr>
      </tbody></table></div>`
    }
  ];

  const risks = [
    ['Contract revenue — percentage of completion', 'Occurrence / Accuracy', 'Overstatement of the percentage of completion by inflating the costs charged to the contract or understating the "cost to complete" estimate; the cost to complete estimate is the heart of the risk, and any bias in it flows immediately into revenue for the period.', 'Significant risk + presumed fraud risk (ISA 240)', 'Recompute the percentage using the cost input method from independent documents; agree the consulting engineer\'s completion certificates to actual progress and inspect the site; perform a retrospective review of estimates for completed contracts to detect a pattern of bias (ISA 540); analyse the margin contract by contract (ISA 520).'],
    ['Contract costs', 'Occurrence / Classification / Cut-off', 'Including ineligible costs in the cost-to-cost base — general administrative costs, abnormal waste, or materials delivered to site but not yet installed — which raises measured progress without any actual progress (IFRS 15 ¶B14 and B19).', 'High', 'Sample costs to supporting documents (subcontractor invoices and materials receipt records); exclude uninstalled materials from the measure of progress and treat them as a separate asset where appropriate; test year-end cut-off against execution records.'],
    ['Contract assets / liabilities', 'Presentation / Valuation', 'Unlawful offsetting between different contract positions, or an old contract asset that can no longer be billed remaining without write-down; each contract position is determined contract by contract (IFRS 15 ¶105).', 'Normal', 'Recompute each contract position individually (costs incurred + profits recognised − billings); inspect subsequent billing and approval for the oldest contract assets.'],
    ['Retentions (within contract assets — conditional rights)', 'Presentation / Valuation / Rights', 'Retentions of 9,600, of which 1,400 on the main contract relates to an execution defects dispute; the disputed portion may not be released, or its release may be delayed, requiring an expected credit loss assessment and classification of the long-term portion.', 'High', 'Customer confirmations covering retention terms and release dates; inspect the dispute correspondence, technical inspection reports and provisional and final handover certificates; assess the adequacy of the expected credit loss allowance for the disputed portion.'],
    ['Unapproved claims and variation orders', 'Occurrence / Accuracy', 'Recognising revenue for a claim of 3,200 that is still with the customer and unapproved; variable consideration is constrained so that revenue is recognised only to the extent it is highly probable that a significant reversal will not occur when the uncertainty is resolved (IFRS 15 ¶56).', 'High', 'Inspect any written approval from the customer or the engineer; assess the constraint factors in ¶57 (susceptibility to external factors and the length of the uncertainty period); do not recognise where approval is absent, with appropriate disclosure.'],
    ['Onerous contract (IAS 37)', 'Completeness / Valuation', 'Failure to recognise, or understating, the loss on a contract whose total expected cost exceeds its revenue; warehouses contract: price 22,000 and total expected cost 23,850, and the loss to be recognised immediately is 1,850.', 'Significant risk', 'Independently re-estimate total expected cost from the latest subcontractor quotations and awards; verify that the full loss is recognised immediately rather than spread over the contract term, after first writing down assets dedicated to the contract (IAS 37 ¶68–69).'],
    ['Subcontractor costs', 'Completeness / Cut-off', 'Under-accrual of subcontractor work performed in December but not yet invoiced; this understates costs incurred and distorts both the percentage of completion and liabilities.', 'High', 'Search for unrecorded liabilities by inspecting subsequent January payments and invoices; obtain approved subcontractor work certificates up to the reporting date; confirm balances with major subcontractors.']
  ];

  const cards = [
    {
      id: 1, anchor: 'con-card-1', title: 'Decision Card 1 — Reviewing the Cost to Complete Estimate',
      facts: 'In management\'s draft (document CON-D02) the cost to complete is 18,400, giving a total expected cost of 46,000, a percentage of completion of 60% and cumulative revenue of 36,000. However, the contract budget approved at award showed 21,400, and the latest subcontractor awards and quotations for the remaining works support 21,400; the finance director reduced the figure to 18,400 in the last week of the year with no supporting document, so revenue for the period and the contract margin rose immediately before the reporting date.',
      options: [
        'Accept management\'s estimate of 18,400 as it stands; the estimate is management\'s responsibility alone.',
        'Do not accept it: request the supporting evidence, treat the unsupported reduction as an indicator of management bias and a significant risk, and recompute on the basis of a total cost of 49,000 with an immediate cumulative catch-up in revenue for the period.',
        'Adjust the financial statements directly to 49,000 without discussing it with management or documenting the basis for the adjustment.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. A change in the cost to complete estimate is a change in accounting estimate, accounted for with immediate effect in the current period (IAS 8 ¶36–38), and when progress is measured by an input method, cumulative revenue is adjusted by a cumulative catch-up in the period of change. On a total cost of 49,000: percentage of completion = 27,600 ÷ 49,000 = 56.33%, and cumulative revenue earned = 56.33% × 60,000 = 33,795.92, so 36,000 − 33,795.92 = 2,204.08 of previously recognised revenue is reversed in the review period. Accepting the estimate without evidence ignores indicators of management bias, and adjusting directly without discussion and documentation breaches proper professional process.',
      cite: 'References: IFRS 15 ¶35 and B14 (measuring progress using the cost-to-cost method) · IAS 8 ¶36–38 (changes in estimates) · ISA 540 (auditing accounting estimates — evaluating indicators of management bias) · ISA 240 (the presumed fraud risk in revenue recognition).',
      response: 'Auditor\'s response: obtain the recent subcontractor awards and quotations for the remaining works and compare them, line by line, with the items in the reduced estimate; make documented enquiries of the finance director and the project manager as to the basis and timing of the reduction; escalate the matter to the engagement partner and those charged with governance as a significant risk; recompute the percentage and cumulative revenue, propose the reversal entry of 2,204.08, and evaluate the effect on the opinion if management refuses to adjust.',
      figures: [['Total expected cost after review', '49,000'], ['Revised percentage of completion', '56.33%'], ['Cumulative revenue earned', '33,795.92'], ['Cumulative reversal against revenue for the period', '(2,204.08)']]
    },
    {
      id: 2, anchor: 'con-card-2', title: 'Decision Card 2 — Onerous Contract: Recognise the Full Loss Immediately',
      facts: 'A variant scenario on the same main contract: subcontractor award prices for the remaining works have escalated until the cost to complete reached 34,400, so total expected cost is 62,000 against a fixed contract price of 60,000. There is no approved variation order covering the overrun, and the company cannot withdraw from the contract without penalties that make performance the least-cost option. Costs incurred to date remain 27,600.',
      options: [
        'Spread the expected loss over the remaining contract term in proportion to progress.',
        'Recognise the full expected loss of 2,000 immediately: first write down the assets dedicated to the contract, then recognise a provision for the remainder as a present obligation under an onerous contract.',
        'Wait until the costs are actually incurred, then recognise the loss as it arises.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. When the unavoidable costs of meeting the obligations exceed the economic benefits expected to be received, there is a present obligation under an onerous contract, which is recognised and measured as a provision (IAS 37 ¶66–68), and before a separate provision is recognised, any assets dedicated to that contract are written down (¶69). The computation: percentage of completion = 27,600 ÷ 62,000 = 44.52%, and cumulative revenue = 44.52% × 60,000 = 26,709.68; the loss already reflected in results to date = 27,600 − 26,709.68 = 890.32; so recognition is completed with an additional provision of 1,109.68, bringing total recognised loss to the full expected loss of 2,000 immediately — not spread and not deferred.',
      cite: 'References: IAS 37 ¶66–69 (onerous contracts and writing down dedicated assets first) · IFRS 15 ¶35 and B14 (measuring progress) · ISA 540 (auditing the total cost estimate) · ISA 330 (responses to assessed risks).',
      response: 'Auditor\'s response: independently re-estimate total cost from the latest subcontractor awards, quotations and existing contractual commitments; inspect the withdrawal penalties and termination clauses to confirm that performance is the least net-cost alternative; verify that the dedicated contract asset is written down before the provision is created and that the remainder of 1,109.68 is recognised as a liability; review the disclosure of the nature of the obligation, its timing and the surrounding uncertainty.',
      figures: [['Total expected cost (variant scenario)', '62,000'], ['Percentage of completion', '44.52%'], ['Cumulative revenue', '26,709.68'], ['Loss already reflected in results to date', '(890.32)'], ['Additional provision to be recognised immediately', '(1,109.68)'], ['Total expected loss recognised', '(2,000)']]
    },
    {
      id: 3, anchor: 'con-card-3', title: 'Decision Card 3 — Disputed Retention of 1,400: Classification and Measurement',
      facts: 'In the retentions schedule (document CON-D03), an amount of 1,400 of the main contract retentions relates to a dispute over execution defects that was unresolved at the reporting date, and its release is conditional on the technical inspection being resolved and the dispute settled — that is, on something other than the mere passage of time. Management nevertheless presented this amount within "trade receivables" as an ordinary receivable due, and recognised no expected credit loss allowance for it despite the dispute.',
      options: [
        'Leave the amount as an ordinary receivable, as management presented it; the retention will be released sooner or later once the handover procedures are complete.',
        'Reclassify it as a contract asset (a conditional right), not a receivable, subject it to an expected credit loss assessment in light of the dispute, the technical inspection evidence and the correspondence, and disclose the nature of the condition and the uncertainty surrounding release.',
        'Write the amount off in full immediately as a confirmed loss, since it is disputed.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. A right to consideration that is not yet unconditional — because it depends on the defects inspection being resolved and the dispute settled, not on the passage of time alone — is a contract asset, not a receivable (IFRS 15 ¶105 and ¶108). Classification alone is not enough: the existence of the dispute is an indicator of increased credit risk, so the amount remains subject to expected credit loss measurement under IFRS 9, reflecting the probabilities of full or partial settlement and the release scenarios. Leaving it as an ordinary receivable conceals the conditional nature of the right, while an immediate full write-off assumes a confirmed loss without sufficient evidence that collection is impossible.',
      cite: 'References: IFRS 15 ¶105 and ¶108 (contract asset versus receivable — conditional and unconditional rights) · IFRS 9 (the expected credit loss model) · ISA 540 (auditing the credit loss estimate) · ISA 501 ¶9–12 (litigation and claims).',
      response: 'Auditor\'s response: inspect the contract clauses on retention and release conditions and link them to the status of this amount; inspect the provisional handover certificates and the technical inspection reports on the defects in dispute; inspect the dispute correspondence between the company and the customer and any available legal advice; request a confirmation from the customer covering the retention amount, its release condition and the status of the dispute; assess the adequacy of the expected credit loss allowance using probability-weighted scenarios, and verify disclosure of the conditional portion and the nature of the uncertainty.',
      figures: [['Disputed amount under consideration', '1,400'], ['Presentation as recorded by management', 'Trade receivables — 1,400'], ['Correct presentation', 'Contract assets (conditional right) — 1,400'], ['Effect of reclassification on total assets and revenue', 'No effect'], ['Measurement after reclassification', 'Subject to expected credit loss assessment (IFRS 9)']]
    },
    {
      id: 4, anchor: 'con-card-4', title: 'Decision Card 4 — Materials of 900 Delivered to Site but Not Yet Installed',
      facts: 'A variant scenario on the facts of the main contract — this is not the "eligible direct site set-up costs 900" line in document CON-D02, which is a different, inherently eligible item: in this scenario, materials costing 900 were delivered to the main contract site but had not been installed by the reporting date, and management included them in costs incurred, giving recorded costs incurred of 27,600, a percentage of completion of 60% and cumulative revenue of 36,000, as in document CON-D02. The materials were bought from a third party as they stand, with no significant design or manufacture by the company, and the customer obtained control of them when they were delivered to site, a significant period before the related installation services are provided.',
      options: [
        'Keep the materials inside the measure of progress base; they were delivered to site and left the company\'s stores, so they are part of the contract costs incurred.',
        'Exclude the cost of the uninstalled materials from the measure of progress — from both costs incurred and total expected cost — and recognise revenue equal to their cost (at zero margin), because the conditions in IFRS 15 ¶B19(b) are met on these facts, while keeping their effect outside the percentage of completion.',
        'Exclude the materials from both the measure of progress and revenue until they are installed, even if the conditions in ¶B19(b) are met.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. When progress is measured by an input method, the cost of uninstalled goods is excluded from the measure of progress because it does not depict the entity\'s performance in transferring control (IFRS 15 ¶B19), and revenue equal to the cost of those goods — with no margin — is recognised when the conditions in ¶B19(b) are met. They are met here: the materials are not distinct within the performance, the customer obtained control of them before the related services, their cost is significant relative to the contract, and they were bought from a third party with no significant involvement in their design or manufacture. The computation: adjusted costs incurred = 27,600 − 900 = 26,700; adjusted total cost = 46,000 − 900 = 45,100; adjusted percentage of completion = 26,700 ÷ 45,100 = 59.20%; cumulative revenue from the remaining performance = 59.20% × (60,000 − 900) = 34,988.25; add revenue for the materials at cost of 900, giving correct cumulative revenue of 35,888.25, and the overstatement in recorded revenue is 36,000 − 35,888.25 = 111.75 (the same effect flows through to cumulative gross profit, because the cost of the materials is matched by equal revenue at zero margin).',
      cite: 'References: IFRS 15 ¶B19 (adjusting the input method for uninstalled goods and the conditions for recognising revenue equal to cost) · IFRS 15 ¶B14 (measuring progress using the cost-to-cost method) · ISA 330 (responses to assessed risks) · ISA 501 (specific considerations — attending and inspecting items at site).',
      response: 'Auditor\'s response: inspect the site, or examine the materials receipt records and their condition, to verify they were delivered but not installed at the reporting date; inspect the third-party purchase invoices for the materials and agree their value of 900; verify, condition by condition, that the ¶B19(b) conditions are met (early customer control, significance of cost, no significant design/manufacture); recompute the percentage and revenue after the exclusion and propose a correction entry for the overstatement of 111.75; confirm the materials remain recognised as an asset until installation and that their cost is not counted twice.',
      figures: [['Costs incurred as recorded (including the materials)', '27,600'], ['Adjusted costs incurred (27,600 − 900)', '26,700'], ['Adjusted total cost (46,000 − 900)', '45,100'], ['Adjusted percentage of completion', '59.20%'], ['Cumulative revenue from the remaining performance', '34,988.25'], ['Revenue for the materials at cost (zero margin)', '900'], ['Correct cumulative revenue', '35,888.25'], ['Cumulative revenue as recorded', '36,000'], ['Overstatement of cumulative revenue', '111.75']]
    }
  ];

  const indDocs = [
    {
      id: 'IND-D01', anchor: 'ind-doc-1', title: 'Production Report and Fixed Manufacturing Overhead Analysis',
      party: 'Factory cost department — "Mirsat Industry and Trading" (fictional party)',
      date: '31 December 2026', ref: 'PROD-2026-12', status: 'Prepared by management · Under review by the external auditor',
      body: `<p>Factory output in the case year fell to 800,000 units against normal capacity of 1,200,000 units (average output over several normal years, after allowing for planned maintenance and normal downtime). Management absorbed all fixed manufacturing overhead into actual output, giving an absorption rate of SAR 12 per unit.</p>
      <div class="table-wrap"><table><caption>Fixed overhead, capacity and absorption as prepared by management · Overhead in SAR thousands</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
      <tr><th scope="row">Fixed manufacturing overhead for the period</th><td dir="ltr">9,600</td></tr>
      <tr><th scope="row">Normal capacity (units)</th><td dir="ltr">1,200,000</td></tr>
      <tr><th scope="row">Actual output (units)</th><td dir="ltr">800,000</td></tr>
      <tr><th scope="row">Absorption rate used by management (9,600 ÷ 800,000 units — on actual output)</th><td dir="ltr">SAR 12/unit</td></tr>
      <tr><th scope="row">Total absorbed into output in units of the period</th><td dir="ltr">9,600</td></tr>
      </tbody></table></div>`
    },
    {
      id: 'IND-D02', anchor: 'ind-doc-2', title: 'Inventory Schedule and Net Realisable Value Test Data',
      party: 'Company finance department (fictional party)',
      date: '31 December 2026', ref: 'INV-2026-12', status: 'Prepared by management · The audit team attended the physical count in part',
      body: `<p>Total recorded inventory is 19,800, of which consignment goods of 640 are held by an external distributor; those goods were not included in the company's count and no confirmation was requested for them. Management recognised no write-down to net realisable value, even though post-reporting-date selling prices are available for three items.</p>
      <div class="table-wrap"><table><caption>Composition of inventory at the reporting date · SAR thousands</caption><thead><tr><th scope="col">Category</th><th scope="col">Amount</th></tr></thead><tbody>
      <tr><th scope="row">Raw materials</th><td dir="ltr">6,100</td></tr>
      <tr><th scope="row">Work in progress</th><td dir="ltr">3,400</td></tr>
      <tr><th scope="row">Finished goods (of which consignment goods held by an external distributor 640)</th><td dir="ltr">7,900</td></tr>
      <tr><th scope="row">Imported merchandise</th><td dir="ltr">2,400</td></tr>
      <tr><th scope="row"><strong>Total</strong></th><td dir="ltr"><strong>19,800</strong></td></tr>
      </tbody></table></div>
      <div class="table-wrap"><table><caption>Data for three items for the NRV test · SAR thousands</caption><thead><tr><th scope="col">Item</th><th scope="col">Cost</th><th scope="col">Subsequent selling price</th><th scope="col">Costs to complete</th><th scope="col">Costs to sell</th><th scope="col">Recorded carrying amount</th></tr></thead><tbody>
      <tr><th scope="row">Sanitary ware line whose production has been discontinued</th><td dir="ltr">1,150</td><td dir="ltr">820</td><td dir="ltr">0</td><td dir="ltr">40</td><td dir="ltr">1,150</td></tr>
      <tr><th scope="row">Ceramic tiles — continuing line</th><td dir="ltr">2,400</td><td dir="ltr">2,750</td><td dir="ltr">0</td><td dir="ltr">150</td><td dir="ltr">2,400</td></tr>
      <tr><th scope="row">Mixers and metal fittings (require finishing)</th><td dir="ltr">960</td><td dir="ltr">1,020</td><td dir="ltr">180</td><td dir="ltr">60</td><td dir="ltr">960</td></tr>
      </tbody></table></div>`
    },
    {
      id: 'IND-D03', anchor: 'ind-doc-3', title: 'Bill of Lading for an Import Shipment — Goods in Transit',
      party: 'External supplier and shipping company (both parties fictional)',
      date: '28 December 2026', ref: 'BL-2026-1187', status: 'Original bill of lading · The text shown is an extract · Goods in transit at the reporting date',
      body: `<p>A shipment of imported merchandise was shipped on 28 December 2026 on FOB shipping point terms, so the risks of the goods and control over them passed to the company on shipment, and it arrives on 9 January 2027. At the reporting date the company had not recorded the shipment: no goods in transit and no corresponding liability to the supplier.</p>
      <div class="table-wrap"><table><caption>Key shipment data · SAR thousands</caption><thead><tr><th scope="col">Item</th><th scope="col">Detail</th></tr></thead><tbody>
      <tr><th scope="row">Description of the goods</th><td>Imported merchandise for the distribution line</td></tr>
      <tr><th scope="row">Shipping terms</th><td>FOB shipping point</td></tr>
      <tr><th scope="row">Shipment date (on board)</th><td>28 December 2026</td></tr>
      <tr><th scope="row">Expected arrival at the port of destination</th><td>9 January 2027</td></tr>
      <tr><th scope="row">Shipment value</th><td dir="ltr">1,680</td></tr>
      <tr><th scope="row">Accounting status at the reporting date</th><td>Not recorded — no inventory and no liability</td></tr>
      </tbody></table></div>`
    }
  ];

  const indRisks = [
    ['Inventory cost and fixed overhead absorption (IAS 2)', 'Valuation / Accuracy', 'Absorbing fixed manufacturing overhead of 9,600 at a rate based on low actual output (800,000 units) instead of normal capacity (1,200,000 units), which inflates inventory and defers the cost of unutilised capacity to later periods.', 'Significant risk', 'Recompute the absorption rate on normal capacity (SAR 8/unit); verify that the unutilised capacity share of 3,200 is recognised as an expense of the period; examine the cost elements excluded from inventory cost (unnecessary storage, general administrative costs) under IAS 2 ¶16.'],
    ['Net realisable value (NRV)', 'Valuation', 'Slow-moving items, or items whose production has been discontinued, are subsequently sold below cost, and management has recognised no write-down; the risk is that inventory is tested in aggregate, so profitable items conceal the losses on others.', 'High', 'Obtain post-reporting-date selling prices and costs to complete and sell; test the write-down item by item, not in aggregate (IAS 2 ¶28–30); analyse inventory ageing and slow movement and the minutes recording line closures.'],
    ['Existence of inventory and consignment goods (ISA 501)', 'Existence / Completeness', 'Inventory is spread across the factory and two warehouses, and consignment goods of 640 are held by an external distributor outside the company\'s count; there is a risk of recording inventory that does not exist, or of consignment goods being sold without being recorded.', 'High', 'Attend the physical count, observe movement during the count and perform two-way test counts; confirm the consignment goods of 640 with the external distributor and inspect the consignment agreement and its subsequent sales (ISA 501 ¶8); test receipts and shipments cut-off around the reporting date.'],
    ['Purchases cut-off and goods in transit (FOB)', 'Completeness / Cut-off', 'An import shipment under a bill of lading dated 28 December 2026 on FOB shipping point terms, valued at 1,680, is unrecorded at the reporting date even though its risks and control passed to the company on shipment; there is a risk of a matching understatement of inventory and liabilities.', 'High', 'Inspect bills of lading and receiving documents around 31 December in both directions and agree them to the contractual delivery terms; trace the shipment\'s arrival in January and agree it to the recording; search for unrecorded liabilities in post-reporting-date invoices and payments.'],
    ['Distribution line — principal or agent (IFRS 15)', 'Presentation / Occurrence', 'Presenting sales of the imported products distribution line gross at 35,000 even though the company bears no inventory risk and has no pricing discretion; the risk is inflating revenue and cost of sales by equal amounts with no effect on profit, misleading users about the true scale of the activity.', 'High', 'Analyse the control indicators in IFRS 15 ¶B37 (primary responsibility for fulfilment, inventory risk, pricing discretion) from the actual distribution contracts; re-present the line net of commission at 2,800 if agency is established; verify the consistency of the disclosure.'],
    ['Imports and letters of credit', 'Completeness / Existence', 'Goods in transit may be recorded twice (on shipment and on arrival) or not recorded at all, and liabilities under documentary letters of credit open at the reporting date may go undisclosed.', 'Normal', 'Inspect bank statements and the list of letters of credit open at the reporting date and confirm them; agree recorded shipments to bills of lading and warehouses; review the disclosure of liabilities and commitments.'],
    ['Foreign currencies (IAS 21)', 'Accuracy / Valuation', 'US dollar import payables equivalent to 4,300 may be retranslated at a rate other than the closing rate, or exchange differences that may not be capitalised may be capitalised, distorting liabilities and the result for the period.', 'Normal', 'Retranslate the dollar monetary items at the closing rate from an independent source (IAS 21 ¶23); examine the recognition of translation differences in profit or loss and that they are not capitalised; agree foreign supplier balances to their confirmations.']
  ];

  const indCards = [
    {
      id: 5, anchor: 'ind-card-1', title: 'Decision Card (A) — Absorbing Fixed Overhead into Low Actual Output',
      facts: 'Per document IND-D01: fixed manufacturing overhead is 9,600, normal capacity is 1,200,000 units, and actual output is only 800,000 units. Management absorbed all the overhead into actual output at SAR 12 per unit, so the whole overhead entered inventory cost and no unutilised capacity expense appeared in the income statement.',
      options: [
        'Accept management\'s rate of SAR 12 per unit; all the overhead was actually incurred, and it is fair to charge it to what was actually produced.',
        'Re-absorb on the basis of normal capacity: a rate of SAR 8/unit, so only 6,400 is absorbed into output, and the unutilised capacity share of 3,200 is recognised as an expense in the period in which it was incurred.',
        'Defer the unabsorbed overhead as a deferred asset to be amortised when output returns to its normal level.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. Fixed manufacturing overhead is allocated on the basis of normal production capacity, and the amount allocated to each unit is not increased by low output or plant idle time; unallocated fixed overhead is recognised as an expense in the period in which it is incurred (IAS 2 ¶13), and items such as general administrative expenses that do not contribute to bringing inventories to their present condition are excluded from inventory cost (¶16). The computation: normal capacity rate = SAR 9,600,000 ÷ 1,200,000 units = SAR 8/unit; correct absorption = 800,000 × 8 = SAR 6,400 thousand; unutilised = 9,600 − 6,400 = SAR 3,200 thousand, an expense of the period. Management\'s absorption on actual output inflated inventory by the same 3,200 and deferred an expense that belongs to the period.',
      cite: 'References: IAS 2 ¶13 (allocating fixed overhead on normal capacity and expensing the unallocated portion) · IAS 2 ¶16 (items excluded from inventory cost) · ISA 540 (auditing the normal capacity estimate) · ISA 330 (responses to assessed risks).',
      response: 'Auditor\'s response: verify the basis of normal capacity from production data for normal years, maintenance plans and design capacity, and assess any bias in its estimation; recompute the rate, the absorption and the unutilised capacity share; examine the overhead elements item by item to exclude anything that does not enter inventory cost; propose an entry transferring 3,200 from inventory to an expense of the period and evaluate the effect of refusal on the opinion.',
      figures: [['Management\'s rate (on actual output)', 'SAR 12/unit'], ['Correct normal capacity rate', 'SAR 8/unit'], ['Correct absorption into output', '6,400'], ['Unutilised capacity share — expense of the period', '3,200'], ['Overstatement of inventory under management\'s treatment', '3,200']]
    },
    {
      id: 6, anchor: 'ind-card-2', title: 'Decision Card (B) — Consignment Goods of 640 Neither Counted nor Confirmed',
      facts: 'Within finished goods there are consignment goods of 640 held by an external distributor under a consignment arrangement: ownership remains with the company until the distributor sells them to its customer. The goods were not included in the company\'s count at the inventory count, no confirmation was requested from the distributor, and management relied on an internal movement record evidencing their dispatch from the warehouse — and asked the auditor to accept the balance on the basis of that record alone.',
      options: [
        'Accept the internal movement record as sufficient evidence; it is the company\'s official document for warehouse movements.',
        'Keep the goods within the company\'s inventory, and obtain external evidence of their existence and condition: a confirmation from the distributor of the quantities held, inspection of the consignment agreement and the distributor\'s subsequent sales, and an assessment of the need to attend a count at the third party.',
        'Exclude the goods from inventory because they are not in the company\'s physical possession at the reporting date.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. Control over consignment goods has not passed to the distributor, so they remain within the company\'s inventory, but their existence is not established by an internal record alone: when inventory is held by a third party and is material to the financial statements, the auditor obtains confirmation from the third party about the quantities and condition, or performs an inspection or other appropriate audit procedures (ISA 501 ¶8). Excluding them from inventory merely because they have physically left is the opposite error: it confuses possession with control and drops an existing asset and rights of the company.',
      cite: 'References: ISA 501 ¶8 (inventory held by third parties — confirmation and/or inspection) · ISA 501 ¶4–7 (attendance at physical counting) · ISA 330 (sufficiency and appropriateness of evidence) · IFRS 15 (transfer of control as the basis for the economic transfer of ownership).',
      response: 'Auditor\'s response: send a confirmation request directly to the distributor for the quantities, items and condition at the reporting date and follow up the reply personally; inspect the consignment agreement (ownership, insurance, right of return, distributor\'s commission); agree the consignment quantities to the distributor\'s post-reporting-date sales and periodic reports; assess whether materiality requires attending a physical count at the distributor or appointing another auditor; test consignment movement cut-off around the reporting date in both directions.',
      figures: [['Consignment goods at the distributor', '640'], ['Proportion of total inventory of 19,800', '3.23%'], ['Numerical effect of the correct decision on the statements', 'No effect — they remain in inventory, supported by confirmation evidence'], ['Effect of wrongful exclusion', 'Inventory and assets understated by 640']]
    },
    {
      id: 7, anchor: 'ind-card-3', title: 'Decision Card (C) — FOB Import Shipment under a Bill of Lading Dated 28 December, Unrecorded',
      facts: 'Per document IND-D03: a shipment of merchandise valued at 1,680 was shipped on 28 December 2026 on FOB shipping point terms and arrives on 9 January 2027. At the 31 December reporting date the company had recorded nothing for it. Management says: "We record it when it arrives at our warehouses in January; it is not with us yet."',
      options: [
        'Accept management\'s position: record it on actual arrival in January; the goods have not yet entered the company\'s warehouses.',
        'Recognise the goods in transit within inventory and the corresponding liability to the supplier at the reporting date; on FOB shipping point terms, the risks of the goods and control over them passed to the company on shipment on 28 December, before the year end.',
        'Recognise the shipment as a purchases expense in December without recognising inventory, because it has not been sold yet.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. On FOB shipping point terms, the risks and rewards of the goods and control over them pass to the buyer once they are placed on board the vessel at the port of shipment — 28 December, before the reporting date — so they are goods in transit within the company\'s inventory at 31 December, with a corresponding liability to the supplier for the shipment value of 1,680; this is purchases cut-off and does not wait for physical arrival. Recording on arrival drops an equal asset and liability from the statement of financial position, and recognising it as an expense distorts both inventory and cost of sales.',
      cite: 'References: The contractual shipping terms (FOB shipping point — risks and control transfer on shipment) · IAS 2 ¶10–11 (cost of purchase of inventories) · ISA 501 (specific considerations for selected items and cut-off procedures) · ISA 330 (responses to completeness and cut-off risks).',
      response: 'Auditor\'s response: inspect the bill of lading, the delivery terms in the purchase order and the supplier\'s invoice to confirm that control passed on shipment; trace the shipment\'s arrival on 9 January and agree the receiving document to the bill of lading and the value of 1,680; perform a comprehensive search for other shipments in transit at the reporting date from the shipment schedule and open letters of credit; propose the entry recognising goods in transit and the liability, and verify the shipment is not recorded a second time on arrival.',
      figures: [['Value of the shipment in transit', '1,680'], ['Goods in transit to be recognised at the reporting date', '1,680'], ['Liability to the supplier to be recognised at the reporting date', '1,680'], ['Effect on profit for the period of correct recognition', 'No effect'], ['Understatement of assets and liabilities under management\'s treatment', '1,680 in each']]
    },
    {
      id: 8, anchor: 'ind-card-4', title: 'Decision Card (D) — Gross Presentation of a Distribution Line of 35,000 in Which the Company Is an Agent',
      facts: 'The company presents sales of the imported products distribution line gross at 35,000, with corresponding cost of sales of 32,200, within its total sales of 96,000. On inspecting the distribution contracts: final prices are set by the principal supplier, unsold goods are returned to it so the company bears no inventory risk, and the company\'s responsibility is to arrange supply to distributors in return for a fixed commission of 8% of the distribution value.',
      options: [
        'Keep the gross presentation of 35,000; the company invoices the distributors in its own name and bears their credit risk.',
        'Re-present on a net commission basis: revenue is the commission of 2,800 only, so both revenue and cost of sales fall by 32,200 with no effect on gross profit.',
        'Keep revenue gross and remove the corresponding cost of sales because the company is an agent that does not buy the goods.'
      ],
      correct: 1,
      decision: 'The correct decision is the second option. Whether the company is a principal or an agent is assessed by who controls the goods before they are transferred to the customer, using the indicators in IFRS 15 ¶B37: primary responsibility for fulfilment, inventory risk, and pricing discretion. Here there is no inventory risk (full return to the principal), no pricing discretion (the principal\'s prices), and the company\'s responsibility is arrangement, so it is an agent and its revenue is the net consideration it retains — the commission. The computation: commission = 8% × 35,000 = 2,800; presentation effect = reduce both revenue and cost of sales by 35,000 − 2,800 = 32,200; gross profit is unchanged, and total company sales after correction = 61,000 + 2,800 = 63,800. Invoicing in the company\'s name and credit risk are not, on their own, sufficient to establish control over the goods.',
      cite: 'References: IFRS 15 ¶B34–B38 (principal versus agent and the control indicators) · ISA 330 (responses to presentation and occurrence risks) · ISA 520 (analytical procedures on margins by line of business).',
      response: 'Auditor\'s response: inspect the distribution contracts with the principal and the distributors clause by clause against the ¶B37 indicators and document the professional judgement; verify the arrangements for returning unsold goods and who bears obsolescence and damage losses; recompute the commission from the actual distribution statements; propose the net re-presentation entry and verify disclosure of the significant judgements relating to agency; compare the distribution line margin before and after the correction analytically.',
      figures: [['Distribution line sales as presented (gross)', '35,000'], ['Correct commission (8% × 35,000)', '2,800'], ['Reduction in both revenue and cost of sales', '32,200'], ['Effect on gross profit', 'No effect'], ['Total company sales after correction', '63,800']]
    }
  ];

  const nrvCard = {
    id: 9, anchor: 'ind-nrv', title: 'NRV Card — Testing the Write-Down Item by Item',
    facts: 'The data in document IND-D02 for three items: a discontinued sanitary ware line (cost 1,150, subsequent selling price 820, costs to sell 40), continuing ceramic tiles (cost 2,400, subsequent selling price 2,750, costs to sell 150), and mixers requiring finishing (cost 960, subsequent selling price 1,020, costs to complete 180 and costs to sell 60). Management recognised no write-down. What is the total write-down to net realisable value that must be recognised? Try the items yourself as well in the IAS 2 calculator in the Simulators and Calculators section instead of repeating them here.',
    options: [
      'A write-down of 350 only, by comparing the total cost of the three items (4,510) with their total net realisable value (4,160) in one go.',
      'A write-down of 550 computed item by item: a write-down for the sanitary ware and the mixers, and none for the tiles.',
      'No write-down; subsequent selling prices are mere estimates on which no write-down is based until the sale actually takes place.'
    ],
    correct: 1,
    decision: 'The correct decision is the second option. Inventories are measured at the lower of cost and net realisable value, and the test is applied to each item individually, not to total inventory (IAS 2 ¶28–30). The computation, item by item: sanitary ware: NRV = 820 − 40 = 780, write-down = 1,150 − 780 = 370. Tiles: NRV = 2,750 − 150 = 2,600, which is above cost of 2,400, so no write-down. Mixers: NRV = 1,020 − 180 − 60 = 780, write-down = 960 − 780 = 180. Total write-down = 370 + 0 + 180 = 550, recognised as an expense in the period, and reversed later only if realisable value increases and only up to the amount of the original write-down (¶33).',
    cite: 'References: IAS 2 ¶28–30 (measurement at net realisable value and testing item by item) · IAS 2 ¶33 (reversing the write-down when the reasons for it cease) · ISA 540 (auditing estimates of selling prices and costs to complete) · ISA 501 (inventory evidence).',
    response: 'Auditor\'s response: verify subsequent selling prices against actual post-reporting-date invoices and sales, not published price lists alone; inspect the estimates of costs to complete for the mixers against finishing plans and actual subsequent costs; confirm the test was applied item by item to the whole of inventory, not to the sample alone; recompute the write-down of 550 and propose its entry, and follow up any later reversal within its limits.',
    figures: [['Sanitary ware — NRV (820 − 40)', '780'], ['Sanitary ware — write-down', '370'], ['Tiles — NRV (2,750 − 150)', '2,600'], ['Tiles — write-down', '0'], ['Mixers — NRV (1,020 − 180 − 60)', '780'], ['Mixers — write-down', '180'], ['Total write-down to be recognised', '550']]
  };

  const allCards = [...cards, ...indCards, nrvCard];

  let switchTab;
  Academy.register({
    id: 'companies', title: 'Application to Companies', label: 'Application to Companies',
    description: 'Two complete fictional company files — construction, and industry & trading: documents, risk matrices, decision cards and calculators with figures computed from the standards.',
    keywords: 'companies construction percentage of completion construction contracts IFRS 15 IAS 37 retentions contract assets onerous contract claims uninstalled materials industry trading inventory normal capacity IAS 2 net realisable value NRV consignment goods principal agent IAS 21 goods in transit',
    links: [
      { title: 'Mistara Building Contracting — a fictional construction company', text: 'percentage of completion construction contracts retentions onerous contract claims IFRS 15 IAS 37', tag: 'Company case', anchor: 'construction' },
      ...docs.map(d => ({ title: d.title, text: d.id + ' ' + d.ref + ' ' + d.title, tag: 'Company document', anchor: d.anchor })),
      ...cards.map(c => ({ title: c.title, text: c.facts, tag: 'Decision card', anchor: c.anchor })),
      { title: 'Mirsat Industry and Trading — a fictional industrial and trading company', text: 'inventory normal capacity overhead absorption IAS 2 NRV consignment goods principal agent imports IAS 21', tag: 'Company case', anchor: 'industry' },
      ...indDocs.map(d => ({ title: d.title, text: d.id + ' ' + d.ref + ' ' + d.title, tag: 'Company document', anchor: d.anchor })),
      ...indCards.map(c => ({ title: c.title, text: c.facts, tag: 'Decision card', anchor: c.anchor })),
      { title: nrvCard.title, text: nrvCard.facts, tag: 'Decision card', anchor: nrvCard.anchor }
    ],
    questions: [
      { id: 'co-q-con-revision', topic: 'IFRS 15', difficulty: 'intermediate', prompt: 'At "Mistara Building Contracting" (a fictional company), the cost to complete estimate for the main contract was revised, raising total expected cost from 46,000 to 49,000 thousand SAR; costs incurred are 27,600, the contract price is 60,000, and cumulative revenue recognised was 36,000. What is the cumulative revenue earned after the revision, and what is its effect on revenue for the period?', choices: ['It stays at 36,000; a change in estimate is accounted for retrospectively in prior periods', '33,795.92, and 2,204.08 is reversed from revenue for the period by a cumulative catch-up in the period of change', '33,795.92, and the reversal of 2,204.08 is spread over the remaining contract term'], answer: 1, feedback: 'Because a change in the cost to complete estimate is a change in accounting estimate, accounted for in the period of change — not retrospectively and not spread (IAS 8 ¶36–38): revised percentage of completion = 27,600 ÷ 49,000 = 56.33%, and cumulative revenue = 56.33% × 60,000 = 33,795.92, so 36,000 − 33,795.92 = 2,204.08 is reversed in revenue for the period.', ref: 'IFRS 15 ¶B14 · IAS 8 ¶36–38' },
      { id: 'co-q-con-onerous', topic: 'IAS 37', difficulty: 'advanced', prompt: 'In the onerous contract scenario at "Mistara Building Contracting" (a fictional company): total expected cost is 62,000 against a contract price of 60,000 thousand SAR, costs incurred are 27,600 and cumulative revenue is 26,709.68. How is the expected loss of 2,000 recognised, and how much additional amount must be recognised immediately?', choices: ['The loss of 2,000 is spread over the remaining contract term, and no provision is recognised now', 'A full provision of 2,000 is recognised immediately, in addition to the loss already reflected in results', 'The loss is completed immediately by recognising an additional 1,109.68 — after first writing down the assets dedicated to the contract — bringing the amount recognised to the full 2,000'], answer: 2, feedback: 'Because an onerous contract is a present obligation whose full loss is recognised immediately, not spread and not deferred (IAS 37 ¶66–68), and before any separate provision, the assets dedicated to that contract are written down (¶69). The loss already reflected in results of 890.32 is part of the 2,000, not an addition to it; the additional amount = 2,000 − 890.32 = 1,109.68, and recognising a full 2,000 on top of it would double-count.', ref: 'IAS 37 ¶66–69' },
      { id: 'co-q-con-retention', topic: 'IFRS 15', difficulty: 'intermediate', prompt: 'Retentions at "Mistara Building Contracting" (a fictional company) include 1,400 thousand SAR on the main contract, whose release is conditional on a defects inspection being resolved and an existing dispute settled — not on the mere passage of time. What are the correct classification and measurement of this amount?', choices: ['An ordinary receivable; the right is established and collection is only a matter of time', 'A contract asset (a conditional right) that remains subject to expected credit loss measurement in light of the dispute', 'It is written off immediately because it is disputed'], answer: 1, feedback: 'Because the right to consideration is not yet unconditional — it depends on the defects inspection being resolved and the dispute settled, not on the passage of time alone — it is a contract asset, not a receivable (IFRS 15 ¶105 and ¶108), and classification does not exempt it from measurement: the amount remains subject to expected credit loss measurement under IFRS 9 reflecting the dispute, without a write-off that assumes a confirmed loss without evidence.', ref: 'IFRS 15 ¶105 and ¶108 · IFRS 9' },
      { id: 'co-q-con-claim', topic: 'IFRS 15', difficulty: 'intermediate', prompt: '"Mistara Building Contracting" (a fictional company) has a claim for additional works of 3,200 thousand SAR with the customer that had not been approved in writing by the reporting date. What is the correct treatment of this claim in revenue for the period?', choices: ['No part of it is recognised; variable consideration enters the transaction price only to the extent it is highly probable that a significant reversal will not occur, and an unapproved claim does not pass that constraint', 'It is recognised in full; the works were actually performed and approval is a later formality', 'Half of it, 1,600, is recognised as a precaution until approval is issued'], answer: 0, feedback: 'Because variable consideration is constrained: it is included in the transaction price only to the extent it is highly probable that a significant reversal will not occur when the uncertainty is resolved (IFRS 15 ¶56), and the ¶57 factors — such as the amount\'s susceptibility to the decision of an external party and the length of the uncertainty period — are all present in an unapproved claim; so there is no recognition, in whole or in part, without a reliable measurement basis, with appropriate disclosure.', ref: 'IFRS 15 ¶56–57' },
      { id: 'co-q-con-materials', topic: 'IFRS 15', difficulty: 'advanced', prompt: 'In a variant scenario on a "Mistara Building Contracting" contract (a fictional company): materials of 900 thousand SAR were delivered to site but not installed, and were included in recorded costs incurred of 27,600, giving recorded cumulative revenue of 36,000 at a 60% percentage of completion, and the conditions in IFRS 15 ¶B19(b) are met. What is the correct cumulative revenue, and how large is the overstatement in the recorded amount?', choices: ['36,000; the materials left the company\'s stores, so they are costs incurred', '35,100; the materials are excluded from both revenue and cost until they are installed', '35,888.25; and the overstatement is 111.75'], answer: 2, feedback: 'Because uninstalled materials do not depict progress in performance, their cost is excluded from the measure of progress from both the numerator and the denominator, and revenue equal to their cost is recognised at zero margin when the ¶B19(b) conditions are met: adjusted costs 26,700 ÷ adjusted total 45,100 = 59.20%, revenue from the remaining performance = (26,700 ÷ 45,100) × 59,100 = 34,988.25, add materials revenue of 900 giving the correct 35,888.25, and the overstatement = 36,000 − 35,888.25 = 111.75.', ref: 'IFRS 15 ¶B19' },
      { id: 'co-q-con-fraud', topic: 'ISA 240', difficulty: 'advanced', prompt: 'The finance director at "Mistara Building Contracting" (a fictional company) reduced the cost to complete estimate from 21,400 to 18,400 thousand SAR in the last week of the year with no supporting document, so revenue for the period rose. What is the auditor\'s correct response?', choices: ['Accept the estimate; estimates are management\'s responsibility and the auditor does not intervene in its figures', 'Treat the unsupported reduction as an indicator of management bias within the presumed fraud risk in revenue recognition: request the supporting evidence, perform a retrospective review of earlier estimates, recompute, and escalate it as a significant risk', 'Adjust the financial statements directly to the higher estimate without discussing it with management or documenting it'], answer: 1, feedback: 'Because revenue recognition carries a presumed fraud risk (ISA 240 ¶26), and an unsupported reduction in a significant estimate, at a time that raises revenue for the period, is precisely the indicator of management bias that ISA 540 requires the auditor to examine — by requesting independent evidence, a retrospective review of estimates for earlier contracts, and recomputation — together with escalating the significant risk; accepting it without evidence breaches professional scepticism, and adjusting directly without discussion and documentation breaches proper professional process.', ref: 'ISA 240 ¶26 · ISA 540' },
      { id: 'co-q-ind-capacity', topic: 'IAS 2', difficulty: 'basic', prompt: 'At "Mirsat Industry and Trading" (a fictional company): fixed manufacturing overhead is 9,600 thousand SAR, normal capacity is 1,200,000 units, and actual output is 800,000 units. What are the correct absorption rate, the amount absorbed into inventory, and the unutilised capacity share?', choices: ['The rate is SAR 12/unit, the amount absorbed is 9,600, and there is no unutilised capacity expense', 'The rate is SAR 8/unit, the amount absorbed is 6,400, and the unallocated 3,200 is an expense of the period', 'The rate is SAR 8/unit, the amount absorbed is 6,400, and the unallocated 3,200 is a deferred asset amortised when output returns'], answer: 1, feedback: 'Because fixed manufacturing overhead is allocated on the basis of normal capacity, not actual output, and the amount allocated to each unit is not increased by low output or plant idle time (IAS 2 ¶13): the rate = 9,600,000 ÷ 1,200,000 = SAR 8/unit, the amount absorbed = 800,000 × 8 = 6,400, and the unallocated 3,200 is recognised as an expense in the period in which it was incurred, not as a deferred asset.', ref: 'IAS 2 ¶13 and ¶16' },
      { id: 'co-q-ind-actual-rate', topic: 'IAS 2', difficulty: 'intermediate', prompt: 'Management at "Mirsat Industry and Trading" (a fictional company) absorbed fixed overhead of 9,600 thousand SAR into actual output of 800,000 units at a rate of SAR 12/unit instead of normal capacity. What is the effect of this error on inventory and profit for the period?', choices: ['No effect; total overhead is the same either way', 'It reduces inventory by 3,200 because part of the overhead produced no units', 'It inflates inventory by 3,200 and defers an expense of the period by the same amount, overstating profit for the period'], answer: 2, feedback: 'Because absorbing on actual output brings into inventory cost a share of capacity that was never utilised: incorrect absorption of 9,600 against the correct 6,400 (800,000 × SAR 8/unit), and the difference of 3,200 stays inside inventory instead of being recognised as an expense of the period, so inventory and profit for the period both rise by the same amount — which is the essence of the inventory valuation risk addressed by IAS 2 ¶13.', ref: 'IAS 2 ¶13' },
      { id: 'co-q-ind-nrv', topic: 'IAS 2', difficulty: 'intermediate', prompt: 'Three inventory items at "Mirsat Industry and Trading" (a fictional company): discontinued sanitary ware (cost 1,150 and net realisable value 780), ceramic tiles (cost 2,400 and net realisable value 2,600), and mixers (cost 960 and net realisable value 780) — all in thousands of SAR. What is the total write-down to net realisable value that must be recognised?', choices: ['550, computed item by item: 370 for the sanitary ware + nil for the tiles + 180 for the mixers', '350, by comparing total cost of 4,510 with total net realisable value of 4,160', 'No write-down; subsequent selling prices are estimates on which nothing is based until the sale actually takes place'], answer: 0, feedback: 'Because the lower-of-cost-and-net-realisable-value test is applied to each item individually, not to total inventory (IAS 2 ¶29), the increase on the tiles — whose net realisable value is above cost — does not offset the losses on the other items: the write-down = (1,150 − 780) + nil + (960 − 780) = 370 + 180 = 550, whereas the aggregate comparison conceals 200 of the loss.', ref: 'IAS 2 ¶28–30' },
      { id: 'co-q-ind-consignment', topic: 'ISA 501', difficulty: 'intermediate', prompt: 'Within the inventory of "Mirsat Industry and Trading" (a fictional company) there are consignment goods of 640 thousand SAR held by an external distributor; they were not included in the company\'s count, no confirmation was requested for them, and management relied on an internal movement record. What is the correct response regarding the existence of this balance?', choices: ['Accept the internal movement record; it is the official document for warehouse movements', 'Exclude the 640 from inventory because it is not in the company\'s possession at the reporting date', 'Keep it within inventory — control has not passed to the distributor — with a third-party confirmation of the quantities and condition, or an inspection or other appropriate audit procedures in accordance with ISA 501'], answer: 2, feedback: 'Because consignment goods remain the company\'s inventory — the distributor\'s possession does not transfer control to it — but their existence is not established by an internal record alone: when inventory is held by a third party and is material to the financial statements, the auditor obtains confirmation from that party about the quantities and condition, or performs an inspection or other appropriate audit procedures (ISA 501 ¶8).', ref: 'ISA 501 ¶8' },
      { id: 'co-q-ind-fob', topic: 'IAS 2', difficulty: 'intermediate', prompt: 'An import shipment for "Mirsat Industry and Trading" (a fictional company) valued at 1,680 thousand SAR, under a bill of lading dated 28 December 2026 on FOB shipping point terms, arriving on 9 January 2027, and unrecorded at the reporting date. What is the correct treatment at 31 December 2026?', choices: ['Recognise goods in transit of 1,680 and a corresponding liability to the supplier of 1,680 at the reporting date', 'No recognition until arrival in January; the goods are not yet in the company\'s warehouses', 'Recognise it as a purchases expense in December without inventory, because it has not been sold yet'], answer: 0, feedback: 'Because FOB shipping point terms transfer the risks of the goods and control over them to the buyer once they are placed on board the vessel — 28 December, before the reporting date — so they are goods in transit within the company\'s inventory at 31 December, with a corresponding liability to the supplier for their value of 1,680; waiting until arrival drops an equal asset and liability from the statement of financial position.', ref: 'IAS 2 ¶10–11 · ISA 501' },
      { id: 'co-q-ind-agent', topic: 'IFRS 15', difficulty: 'advanced', prompt: '"Mirsat Industry and Trading" (a fictional company) presents sales of a distribution line of 35,000 thousand SAR gross, even though it bears no inventory risk and has no pricing discretion in this line, and receives a fixed commission of 8%. What is the correct revenue, and what is the effect of re-presentation?', choices: ['35,000; the company invoices the distributors in its own name and bears their credit risk', 'Net commission of 2,800 only; and both revenue and cost of sales fall by 32,200 with no effect on gross profit', 'Revenue of 35,000 with the corresponding cost of sales removed because the company is an agent'], answer: 1, feedback: 'Because principal-versus-agent is determined by who controls the goods before they are transferred to the customer and by the indicators in IFRS 15 ¶B37 — and here there is no inventory risk (full return to the principal), no pricing discretion, and the company\'s responsibility is arrangement — the company is an agent and its revenue is the net consideration it retains: commission = 8% × 35,000 = 2,800, and the presentation effect = reducing both revenue and cost of sales by 35,000 − 2,800 = 32,200, with gross profit unchanged.', ref: 'IFRS 15 ¶B34–B38' }
    ],
    onAnchor: anchor => switchTab?.(anchor === 'industry' || String(anchor).startsWith('ind-') ? 'industry' : 'construction', false),
    render(root, api) {
      const docMeta = d => `<dl class="co-doc-meta"><div><dt>Permanent ID</dt><dd dir="ltr">${d.id}</dd></div><div><dt>Party</dt><dd>${d.party}</dd></div><div><dt>Date</dt><dd>${d.date}</dd></div><div><dt>Reference</dt><dd>${d.ref}</dd></div><div><dt>Status</dt><dd>${d.status}</dd></div></dl>`;
      const cardHtml = c => `<article class="panel stack" id="${c.anchor}"><h2>${c.title}</h2><p>${c.facts}</p>
            <fieldset><legend><strong>What is your decision as auditor?</strong></legend>
            <div class="quiz-choices">${c.options.map((o, i) => `<label><input type="radio" name="co-card-${c.id}" value="${i}" data-co-answer="${c.id}"> <span>${o}</span></label>`).join('')}</div>
            </fieldset><div class="feedback-box" data-co-feedback="${c.id}" aria-live="polite" hidden></div></article>`;
      root.innerHTML = `<div class="stack">
      <nav class="tabs" aria-label="Companies in this section"><a class="button" data-co-tab="construction" href="#companies/construction">Construction — Mistara Building Contracting <span class="pill">Fictional company</span></a><a class="button" data-co-tab="industry" href="#companies/industry">Industry & Trading — Mirsat Industry and Trading <span class="pill">Fictional company</span></a></nav>

      <section class="co-pane" id="construction" tabindex="-1"><div class="stack">
        <section class="panel" aria-labelledby="co-profile">
          <div class="eyebrow">Construction sector · Long-term construction contracts</div>
          <h2 id="co-profile">Mistara Building Contracting <span class="pill">Fictional company</span></h2>
          <p><strong>Mistara Building Contracting | A fictional construction company</strong> for training purposes only — it is not a real client and is not linked to any commercial register, address or person. A Saudi general contractor (within the case context) performing three contracts in progress: a residential tower (the main contract in this case), warehouses, and infrastructure works. The contracts are performed over time and their revenue is recognised by percentage of completion; subcontractors account for about 55% of contract costs, and retention is 10% of interim certificates until provisional handover, then 5% until final handover.</p>
          <p><strong>Why is this company risky?</strong> Almost all of its revenue is an estimate: the percentage of completion is built on the "cost to complete" that management estimates, so any small bias in it moves revenue for the period immediately. On top of the contracts there is an unapproved claim and a disputed retention — two items that tempt recognition of what has not yet been settled.</p>
          <div class="metrics"><div class="metric"><strong dir="ltr">148,000</strong> Contract revenue for the year (SAR thousands)</div><div class="metric"><strong dir="ltr">3</strong> Contracts in progress</div><div class="metric"><strong dir="ltr">60%</strong> Percentage of completion of the main contract per management's estimate</div><div class="metric"><strong dir="ltr">9,600</strong> Retentions held by customers (SAR thousands)</div></div>
        </section>

        <section class="panel stack" aria-labelledby="co-snap"><h2 id="co-snap">Financial Snapshot · SAR Thousands</h2>
          <div class="grid two">
            <div class="table-wrap"><table><caption>Abridged income statement — case year</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
            <tr><th scope="row">Contract revenue</th><td dir="ltr">148,000</td></tr>
            <tr><th scope="row">Contract costs</th><td dir="ltr">(126,500)</td></tr>
            <tr><th scope="row"><strong>Gross profit</strong></th><td dir="ltr"><strong>21,500</strong></td></tr></tbody></table></div>
            <div class="table-wrap"><table><caption>Selected statement of financial position items at the reporting date</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
            <tr><th scope="row">Contract assets (including conditional retentions of 9,600)</th><td dir="ltr">28,000</td></tr>
            <tr><th scope="row">Trade receivables (unconditional rights only)</th><td dir="ltr">15,200</td></tr>
            <tr><th scope="row">Materials inventory at site</th><td dir="ltr">7,300</td></tr>
            <tr><th scope="row">Contract liabilities</th><td dir="ltr">6,200</td></tr>
            <tr><th scope="row">Payables and subcontractors</th><td dir="ltr">21,900</td></tr>
            <tr><th scope="row">Provision for onerous contracts</th><td dir="ltr">1,850</td></tr></tbody></table></div>
          </div>
          <div class="table-wrap"><table><caption>Main contract (residential tower) — basis of the case · SAR thousands</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
          <tr><th scope="row">Contract price (58,000 + approved variation order 2,000)</th><td dir="ltr">60,000</td></tr>
          <tr><th scope="row">Costs incurred to date</th><td dir="ltr">27,600</td></tr>
          <tr><th scope="row">Total expected cost (per management's estimate)</th><td dir="ltr">46,000</td></tr>
          <tr><th scope="row">Percentage of completion on the cost input basis</th><td dir="ltr">60.00%</td></tr>
          <tr><th scope="row">Cumulative revenue recognised</th><td dir="ltr">36,000</td></tr>
          <tr><th scope="row">Cumulative billings</th><td dir="ltr">26,000</td></tr>
          <tr><th scope="row">Contract asset</th><td dir="ltr">10,000</td></tr>
          <tr><th scope="row">Company retentions held by customers (of which 1,400 disputed)</th><td dir="ltr">9,600</td></tr>
          <tr><th scope="row">Unapproved claim with the customer</th><td dir="ltr">3,200</td></tr></tbody></table></div>
        </section>

        <section class="panel stack" aria-labelledby="co-docs"><h2 id="co-docs">Document File</h2>
          <p class="muted">The case documents are texts within the site and are the primary and only version; each document has a permanent ID, a party, a date, a reference and a status, the tables carrying the evidence are complete tables, and any abbreviated text is marked "extract".</p>
          <div class="rd-docs">${docs.map(d => `<details id="${d.anchor}"><summary><bdi dir="ltr">${d.id}</bdi> · ${d.title}</summary>${docMeta(d)}${d.body}</details>`).join('')}</div>
        </section>

        <section class="panel stack" aria-labelledby="co-risk"><h2 id="co-risk">Risk × Assertions Matrix</h2>
          <div class="table-wrap"><table class="co-risk-table"><caption>Risks of material misstatement and the auditor's response — Mistara Building Contracting (fictional company)</caption><thead><tr><th scope="col">Item / Account</th><th scope="col">Assertion</th><th scope="col">Risk</th><th scope="col">Risk classification</th><th scope="col">Auditor's response</th></tr></thead><tbody>
          ${risks.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3].replace('Significant risk', '<span class="pill">Significant risk</span>')}</td><td>${r[4]}</td></tr>`).join('')}
          </tbody></table></div>
        </section>

        <section class="stack" aria-label="Decision cards">
          ${cards.map(c => `<article class="panel stack" id="${c.anchor}"><h2>${c.title}</h2><p>${c.facts}</p>
            <fieldset><legend><strong>What is your decision as auditor?</strong></legend>
            <div class="quiz-choices">${c.options.map((o, i) => `<label><input type="radio" name="co-card-${c.id}" value="${i}" data-co-answer="${c.id}"> <span>${o}</span></label>`).join('')}</div>
            </fieldset><div class="feedback-box" data-co-feedback="${c.id}" aria-live="polite" hidden></div></article>`).join('')}
        </section>

        <section class="panel"><h2>Where to Continue from Here?</h2><div class="actions">${api.link('revenuedesk', 'Revenue Evidence Lab')} ${api.link('calculators', 'Calculators and Simulators Library')} ${api.link('map', 'Risk Map')} ${api.link('library', 'Lessons & applied cases')}</div>
        <p class="muted">Basis of the content: the texts of IFRS 15, IAS 37, IAS 8, ISA 240, ISA 330 and ISA 540 as adopted by SOCPA, written in the site's own style — not copied from any firm's methodology manual.</p></section>
      </div></section>

      <section class="co-pane" id="industry" tabindex="-1" hidden><div class="stack">
        <section class="panel" aria-labelledby="ind-profile">
          <div class="eyebrow">Industry and trading sector · Manufacture of building materials, importing and distribution</div>
          <h2 id="ind-profile">Mirsat Industry and Trading <span class="pill">Fictional company</span></h2>
          <p><strong>Mirsat Industry and Trading | A fictional industrial and trading company</strong> for training purposes only — it is not a real client and is not linked to any commercial register, address or person. A building materials factory (tiles and sanitary ware) operating at a normal capacity of 1,200,000 units a year, and a trading arm that imports products under US dollar letters of credit and distributes them to local distributors; one of its distribution lines is an arrangement closer to agency than to buying and selling.</p>
          <p><strong>Why is this company risky?</strong> Output falling below normal capacity tempts charging all fixed overhead to fewer units, inflating inventory; the inventory itself is spread across multiple locations and some of it is held by third parties; around the reporting date there are shipments in transit that are decided by the shipping terms, not by physical arrival; and a distribution line that may be an agency is presented as if it were principal sales.</p>
          <div class="metrics"><div class="metric"><strong dir="ltr">96,000</strong> Sales for the year as presented (SAR thousands)</div><div class="metric"><strong dir="ltr">19,800</strong> Inventory at the reporting date (SAR thousands)</div><div class="metric"><strong dir="ltr">1,200,000</strong> Units — annual normal capacity</div><div class="metric"><strong dir="ltr">640</strong> Consignment goods at a distributor (SAR thousands)</div></div>
        </section>

        <section class="panel stack" aria-labelledby="ind-snap"><h2 id="ind-snap">Financial Snapshot · SAR Thousands</h2>
          <div class="grid two">
            <div class="table-wrap"><table><caption>Abridged income statement — case year (as prepared by management)</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
            <tr><th scope="row">Manufacturing sales</th><td dir="ltr">61,000</td></tr>
            <tr><th scope="row">Trading and distribution sales (presented gross)</th><td dir="ltr">35,000</td></tr>
            <tr><th scope="row"><strong>Total sales</strong></th><td dir="ltr"><strong>96,000</strong></td></tr>
            <tr><th scope="row">Cost of sales</th><td dir="ltr">(71,500)</td></tr>
            <tr><th scope="row"><strong>Gross profit</strong></th><td dir="ltr"><strong>24,500</strong></td></tr></tbody></table></div>
            <div class="table-wrap"><table><caption>Selected statement of financial position items at the reporting date</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
            <tr><th scope="row">Inventory (of which consignment goods at a distributor 640)</th><td dir="ltr">19,800</td></tr>
            <tr><th scope="row">Receivables from customers and distributors</th><td dir="ltr">14,600</td></tr>
            <tr><th scope="row">Trade payables (of which US dollar import payables equivalent to 4,300)</th><td dir="ltr">11,900</td></tr></tbody></table></div>
          </div>
          <div class="table-wrap"><table><caption>Key operating data for the case</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>
          <tr><th scope="row">Fixed manufacturing overhead for the period</th><td dir="ltr">9,600</td></tr>
          <tr><th scope="row">Normal capacity (units)</th><td dir="ltr">1,200,000</td></tr>
          <tr><th scope="row">Actual output (units)</th><td dir="ltr">800,000</td></tr>
          <tr><th scope="row">Overhead absorption rate on normal capacity</th><td dir="ltr">SAR 8/unit</td></tr>
          <tr><th scope="row">Distribution line presented gross (possible agency arrangement)</th><td dir="ltr">35,000</td></tr>
          <tr><th scope="row">Unrecorded import shipment in transit (bill of lading 28 December — FOB)</th><td dir="ltr">1,680</td></tr></tbody></table></div>
        </section>

        <section class="panel stack" aria-labelledby="ind-docs"><h2 id="ind-docs">Document File</h2>
          <p class="muted">The case documents are texts within the site and are the primary and only version; each document has a permanent ID, a party, a date, a reference and a status, the tables carrying the evidence are complete tables, and any abbreviated text is marked "extract".</p>
          <div class="rd-docs">${indDocs.map(d => `<details id="${d.anchor}"><summary><bdi dir="ltr">${d.id}</bdi> · ${d.title}</summary>${docMeta(d)}${d.body}</details>`).join('')}</div>
        </section>

        <section class="panel stack" aria-labelledby="ind-risk"><h2 id="ind-risk">Risk × Assertions Matrix</h2>
          <div class="table-wrap"><table class="co-risk-table"><caption>Risks of material misstatement and the auditor's response — Mirsat Industry and Trading (fictional company)</caption><thead><tr><th scope="col">Item / Account</th><th scope="col">Assertion</th><th scope="col">Risk</th><th scope="col">Risk classification</th><th scope="col">Auditor's response</th></tr></thead><tbody>
          ${indRisks.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3].replace('Significant risk', '<span class="pill">Significant risk</span>')}</td><td>${r[4]}</td></tr>`).join('')}
          </tbody></table></div>
        </section>

        <section class="stack" aria-label="Decision cards">
          ${indCards.map(cardHtml).join('')}
          ${cardHtml(nrvCard)}
        </section>

        <section class="panel"><h2>Where to Continue from Here?</h2><div class="actions">${api.link('calculators', 'Inventory Net Realisable Value Calculator (IAS 2)', 'calc-nrv')} ${api.link('calculators', 'Calculators and Simulators Library')} ${api.link('map', 'Risk Map')} ${api.link('library', 'Lessons & applied cases')}</div>
        <p class="muted">Basis of the content: the texts of IAS 2, IAS 21, IFRS 15, ISA 330, ISA 501 and ISA 540 as adopted by SOCPA, written in the site's own style — not copied from any firm's methodology manual.</p></section>
      </div></section>
      </div>`;

      switchTab = (id, focusPane = true) => {
        if (!['construction', 'industry'].includes(id)) id = 'construction';
        for (const el of root.querySelectorAll('.co-pane')) el.hidden = el.id !== id;
        for (const a of root.querySelectorAll('[data-co-tab]')) {
          if (a.dataset.coTab === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        }
        if (focusPane) root.querySelector('#' + id)?.focus({ preventScroll: true });
      };
      const parts = location.hash.slice(1).split('/');
      switchTab(parts[1] === 'industry' ? 'industry' : 'construction', false);

      root.addEventListener('change', event => {
        const cardId = Number(event.target.dataset?.coAnswer);
        if (!cardId) return;
        const card = allCards.find(c => c.id === cardId);
        const box = root.querySelector(`[data-co-feedback="${cardId}"]`);
        const chosen = Number(event.target.value);
        box.hidden = false;
        box.dataset.correct = chosen === card.correct ? 'true' : 'false';
        box.innerHTML = `<strong>${chosen === card.correct ? 'Sound decision' : 'Reconsider your decision'}</strong><p>${card.decision}</p><p>${card.cite}</p><p><strong>Auditor's response:</strong> ${card.response}</p><div class="table-wrap"><table><caption>Quantified effect · SAR thousands</caption><thead><tr><th scope="col">Item</th><th scope="col">Amount</th></tr></thead><tbody>${card.figures.map(([k, v]) => `<tr><th scope="row">${k}</th><td dir="ltr">${v}</td></tr>`).join('')}</tbody></table></div>`;
      });
    }
  });
})();
