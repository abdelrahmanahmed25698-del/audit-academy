
(() => {
  'use strict';

  const auditURL = 'https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance';
  const ethicsURL = 'https://www.ethicsboard.org/iesba-code';
  const revenueURL = 'https://www.ifrs.org/news-and-events/updates/ifric/2018/ifric-update-march-2018/';
  const ifrsURL = name => `https://www.ifrs.org/issued-standards/list-of-standards/${name}/`;
  const priorities = [
    ['Client Acceptance', 'ISA 210 · ISQM 1', 'A-01', 'The company is listed and wants the proposal approved before communication with the predecessor auditor is made possible. Management has a specified reporting framework, but the draft engagement letter does not acknowledge the right of access to individuals and records.', 'Complete the assessment of integrity, resources and the terms of the engagement, and follow the applicable communication requirements after obtaining permission. Record the decision in a dated acceptance memorandum.', 'Accept immediately and complete the acceptance decision after testing has begun.', 'Contact the predecessor auditor and request a copy of the file without regard to authorisation or confidentiality.', 'The acceptance decision is deferred until the terms of the engagement and the applicable procedures are complete. Review the reporting framework, management\'s acknowledgement of its responsibilities, and access to information and individuals.'],
    ['Independence', 'IESBA Code · ISA 220', 'A-02', 'A proposed member of the engagement team holds shares directly in the client. The partner was informed before the engagement began.', 'Suspend the staff member\'s assignment until the independence function resolves the matter under the financial interests rules, and document the decision and the independence of the team and the network.', 'Keep them on the team, with a second review of their working papers.', 'Include the matter in the written representation and continue.', 'A direct financial interest held by a member of the audit team is a fundamental restriction. The ethics and independence rules determine the appropriate action. Disclosure or additional review alone does not remove the prohibition.'],
    ['Engagement Strategy and Plan', 'ISA 300 · ISA 600 (Revised)', 'P-01', 'A listed group operates through a development company and a real estate investment company. The outputs of the external engineer and valuer are needed before the file can be closed.', 'Determine the timing of the work, responsibilities, the nature of work on components and valuation resources, and document the team\'s discussion of fraud and subsequent changes.', 'Audit each company separately using the same thresholds, without considering aggregation risks.', 'Separate the audit of revenue from planning for valuation expertise until the end of the engagement.', 'Define the group engagement team, its response to risks, and how work is directed, supervised and reviewed. The allocation of engagement resources changes when risks change or evidence is delayed.'],
    ['Materiality', 'ISA 320 · ISA 450', 'P-02', 'Profit is sensitive to valuation, and an adjustment to project cost also affects a bank covenant. The example assumes overall materiality of 1.00, performance materiality of 0.70 and a clearly trivial threshold (CTT) of 0.05 million.', 'Justify the benchmark and percentages by reference to the client\'s file, and reassess when results change or a significant qualitative effect on the covenant arises.', 'Apply 5% of profit automatically and adjust every difference below that to zero.', 'Use performance materiality as a fixed threshold for the opinion decision.', 'Those thresholds are illustrative. The auditor considers the size and nature of a misstatement and its circumstances, including a change in the classification of debt when a covenant is breached.'],
    ['Understanding the Entity', 'ISA 315 (Revised 2019)', 'P-01', 'The group has units sold on delivery, an off-plan project, and a property held for rental. All of them use the same accounting system.', 'Trace activity flows from the contract to the general ledger and the financial statements, and understand the transfer terms, performance indicators and estimates for each activity.', 'Assume all properties are inventory because the stated activity is real estate development.', 'Rely solely on inquiries of the chief financial officer, without reading contracts and reports.', 'Recognition and measurement risks differ by use model and contract. Link the approved budget, the contract register and the approval system to the entries for each cycle.'],
    ['Risk Identification and Assessment', 'ISA 240 · ISA 315 · ISA 330', 'R-01', 'There is pressure on management to meet a leverage covenant (Leverage Covenant). Progress percentages and manual entries can be influenced, and fair values depend on sensitive inputs.', 'Identify separate assertions and risks for each flow. Assess the presumed fraud risk in revenue and management override of controls, and design a specific response.', 'Treat all accounts as having a uniform risk because testing of the financial statements is general.', 'Exclude revenue risks because the billing system is automated.', 'Link each risk to an assertion and a procedure. Automated billing does not address budget accuracy, the timing of recognition, or override of controls in adjustments.'],
    ['Controls and Walkthroughs', 'ISA 315 · ISA 330', 'C-01', 'The control prevents revenue from being posted before the progress percentage is linked to a budget approved by the programme manager. The system gives the chief financial officer manual override authority.', 'Walk through a project from cost approval to the journal entry, and inspect access logs, the report source and evidence that the control was performed.', 'Inquire of the responsible person only and consider the control effective throughout the year.', 'Test the issued invoice alone to prove the calculation of the progress percentage.', 'Inquiry, together with additional evidence, supports an understanding of design and implementation. A successful individual walkthrough does not prove operating effectiveness throughout the period.'],
    ['Tests of Controls', 'ISA 330 · ISA 530', 'C-01', 'In a sample of budget approval batches, an override case was found. Evidence shows the adjustment was issued in the morning and the approval was recorded two days later.', 'Investigate the cause and nature of the deviation, assess the extent of reliance, and respond by expanding or modifying testing in light of the evidence.', 'Select a new item to replace the deviating item.', 'Treat the deviation automatically as a misstatement for the full transaction amount.', 'A test of a control measures deviation from a control attribute. Examine the pattern of the deviation, and the likelihood of it being bypassed and spreading, before deciding its effect on the testing mix.'],
    ['Substantive Analytical Procedures', 'ISA 520', 'E-01', 'The project margin entered in the draft is 37.5% of recognised revenue. The updated approved expected costs reduce the margin.', 'Develop an expectation using independently documented costs, evaluate the precision of the expectation and the investigation threshold, and examine margin differences against the evidence.', 'Use only the change in margin from the prior year as direct proof.', 'Replace testing of cost of revenue with management\'s schedule, without evaluating its reliability.', 'A substantive analytical procedure requires reliable data and a sufficiently precise expectation. General analysis is useful for exploration and may require complementary tests of details.'],
    ['Tests of Details', 'ISA 330 · ISA 500 · ISA 505', 'E-02', 'December sales invoices and January receipt notices were presented, and some customers do not respond to confirmations.', 'Test delivery and control around the cut-off, maintain the auditor\'s control over confirmations, and examine alternative evidence for non-responses where appropriate.', 'Prove the validity of recognition using the invoice date alone.', 'Classify every non-response as a difference, and treat management\'s reply as an external confirmation.', 'Cut-off is linked to the transfer of control. Alternative procedures vary by objective. Subsequent collection provides different evidence from a unit handover report.'],
    ['Sampling', 'ISA 530 · ISA 450', 'E-03', 'The simulated population of delivery sales invoices is 28 million. A large item of 8 million was selected, leaving 20 million as the sampling population. It is subject to a different test from the control over project budgets.', 'Agree and reconcile the population to the general ledger, separate directed testing, then project sample misstatements onto their population using an appropriate method and evaluate sampling risk.', 'Project sample errors onto the 28 million and then add the errors in items tested in full.', 'Use a single mandatory confidence level for all tests of details and controls.', 'Direct testing of large items avoids double-counting in projection. The nature of the population, the sampling technique and the objective determine whether projection and evaluation are valid.'],
    ['Accounting Estimates', 'ISA 540 (Revised) · ISA 500 · ISA 620', 'V-01', 'The initial valuation of the investment property is 43 million. A market model supported by observable rent and a capitalisation rate supports 41 million. There are also credit losses on receivables.', 'Evaluate the method, inputs, rental data and the expert\'s reservations, look for management bias, and document the basis for the estimated value or range.', 'Rely on the external opinion because the report is signed, without verifying the scope of the work.', 'Use the historical carrying amount instead of fair value, despite the entity\'s policy.', 'First determine the expert\'s role. Evaluating the work of management\'s expert as audit evidence differs from evaluating the work of the auditor\'s expert. Also test the source\'s competence, objectivity and relevance to the objective.'],
    ['Audit Findings', 'ISA 450 · ISA 265', 'D-01', 'The project budget was not updated. The revenue effect is 8.75, fair value 2.00, and the receivables allowance 0.30 million. There is a weak control over budget approval.', 'Separate misstatements from control deficiencies. Accumulate the differences and discuss correction, and communicate significant deficiencies to those charged with governance in writing.', 'Exclude the 0.30 automatically because it is below performance materiality.', 'Inform management of the weak control without recording its financial effect.', 'The 0.30 difference is above the assumed clearly trivial threshold. Evaluate the effect individually and in aggregate, the qualitative aspects, and the risk that the errors indicate a control deficiency.'],
    ['The Adjustments and the Covenant', 'ISA 450 · IFRS 15 · IAS 1', 'D-01', 'The adjustments cause equity to fall, so the Group exceeds the 58% debt-to-equity limit. The covenant was due at period-end. The bank waiver was issued after that date.', 'Tie each entry to the reissued draft financial statements, recalculate the covenant, classify the loan as current in accordance with the facts of the case, and evaluate disclosure of the subsequent waiver.', 'Treat the subsequent bank waiver as evidence of a right to defer settlement that existed at the reporting date.', 'Keep the loan as non-current because its principal balance has not changed.', 'The covenant is measured at the reporting date. In this case, the Group had lost, at that date, the right to defer settlement for 12 months and the debt had become repayable on demand. A subsequent waiver does not restore that right retrospectively.'],
    ['Going Concern Assessment', 'ISA 570 · IAS 1 · IAS 10', 'G-01', 'The subsequent bank waiver is temporary. The base-case scenario forecasts marginally positive liquidity, while the downside scenario faces a shortfall of 7 million in September. Funding to cover the shortfall is not committed.', 'Test the cash flow forecasts, the funder\'s commitments and management\'s plans. Evaluate the appropriateness of the going concern basis, whether a material uncertainty exists, and the adequacy of disclosure.', 'Conclude that going concern is appropriate because of the profit for the year and positive equity.', 'Automatically qualify the opinion for every covenant breach.', 'The evidence in this case supports the going concern basis, together with a material uncertainty that must be adequately disclosed. The forward-looking assumptions, management\'s actions and their feasibility determine the conclusion.'],
    ['Engagement Quality Review', 'ISQM 2 · ISA 220 (Revised)', 'Q-01', 'The company is listed. The valuation, going concern and covenant files were referred to the engagement quality reviewer, and one point on alternative funding remained open.', 'Complete the discussion of significant judgements and resolve the open points, and confirm that the engagement partner has been notified that the review is complete before dating the report.', 'Sign the report, with the quality review to be completed during archiving.', 'Transfer responsibility for the opinion to the quality reviewer.', 'The quality reviewer\'s evaluation of significant judgements does not transfer responsibility for quality or for the report from the engagement partner. Completion of the review is a precondition to dating the report where it is required.'],
    ['Audit Completion', 'ISA 230 · ISA 450 · ISA 560 · ISA 580', 'Q-01', 'The team received an amended draft and the funding disclosure. The file still requires a reconciliation bridge, agreement of balances, and a subsequent events evaluation.', 'Agree the approved financial statements, and complete the evaluation of misstatements and of events up to the date of the report, the written representation, and the conclusion memorandum.', 'Treat the written representation as a substitute for primary evidence on the bank covenant.', 'Close off testing at the year-end date and ignore subsequent evidence.', 'Written representations are necessary evidence where applicable, but they are not sufficient on their own. Document how the financial statements addressed the subsequent event, and the results of completion procedures and their bearing on the opinion.'],
    ['Forming the Opinion', 'ISA 700 · ISA 705 · ISA 570', 'G-01', 'All adjustments have been recorded and adequate disclosures approved. The going concern basis remains appropriate for the Group, and its circumstances involve a material uncertainty.', 'An unmodified opinion with a separate section on the material uncertainty related to going concern, in accordance with the applicable version of the standard.', 'A qualified opinion on the breach, even though the classification and disclosure are correct.', 'An Emphasis of Matter paragraph instead of the material uncertainty section in this case.', 'Modification of the opinion depends on material misstatement, or an inability to obtain sufficient appropriate evidence, and its effect. Here the corrections have been addressed and disclosure is adequate, so the separate section is the appropriate response.'],
    ['Key Audit Matters', 'ISA 701 · ISA 570', 'Q-01', 'This is a listed company engagement. The team reviewed the estimated cost to complete the project and the valuation of the Group\'s property, using additional resources and expertise.', 'From the matters communicated to those charged with governance, select those that required significant attention as the most significant matters, and explain why and how they were addressed. Address the going concern uncertainty in its own section.', 'List everything discussed in the audit committee minutes as a key audit matter.', 'Include the going concern uncertainty within the KAM description instead of the dedicated section.', 'Discuss the selection of the cost to complete the project in light of the estimate, the adjustment and the review of controls. Whether the valuation is a key audit matter depends on its relative significance among the matters in the engagement.'],
    ['Archiving', 'ISA 230 · ISQM 1', 'Q-01', 'The report has been signed and copies need to be indexed and approvals for completion filed. A new document has emerged that may affect an earlier conclusion.', 'Complete the administrative assembly within an appropriate period in accordance with the applicable requirements, and document any subsequent change, its reason and date, the persons involved, and its effect.', 'Backdate the working papers to the date of the report to conceal a later addition.', 'Delete drafts of contradictory evidence so that the file appears clear.', 'Assembly is an administrative process. If exceptional circumstances require a new procedure or a new conclusion after the report, ISA 230 specifies the information to be documented. Apply the retention policy and period in accordance with the applicable local requirements.'],
  ];

  const drafts = Object.freeze({eac:50, gain:5, ecl:0.5});
  const adjusted = Object.freeze({eac:64, gain:3, ecl:0.8});
  const limits = {eac:[25,80], gain:[-38,30], ecl:[0,13]};
  const accounts = {
    cash:['Cash',24], ar:['Gross trade receivables',18], allowance:['Allowance for trade receivables',0], otherca:['Other contract assets',10], ca:['Al Safa contract asset',0], inventory:['Development inventory',42], ip:['Investment property',38], ppe:['Fixed assets, net',12], fvoci:['Equity investment at fair value through other comprehensive income',4], ap:['Trade payables',-19], othercl:['Advances received on units',-8], cl:['Al Safa contract liability',0], debt:['Bank loan',-45], taxpay:['Current tax payable',0], capital:['Share capital',-50], retained:['Opening retained earnings',-25], reserve:['Opening fair value reserve',-1], sales:['Unit sales on handover',0], projectrev:['Al Safa project revenue recognised over time',0], rental:['Rental income',0], cogs:['Cost of units handed over',0], projectcost:['Cost of Al Safa works transferred to the customer',0], general:['Administrative expenses',0], dep:['Depreciation of fixed assets',0], pldelta:['Change in fair value of investment property',0], interest:['Finance costs',0], loss:['Expected credit losses — trade receivables',0], tax:['Current income tax',0], ocigain:['Change in fair value of selected equities within OCI',0], distributions:['Dividends paid',0],
  };
  const round = x => Math.round((x + Number.EPSILON) * 1e6) / 1e6;
  const sum = items => round(items.reduce((value, item) => value + item, 0));

  function model(input) {
    for (const [id, [min,max]] of Object.entries(limits)) {
      if (!Number.isFinite(input[id]) || input[id] < min || input[id] > max) throw new RangeError(`Out of range: ${id}`);
    }
    const b = Object.fromEntries(Object.entries(accounts).map(([id, data]) => [id, data[1]]));
    const j = [];
    function post(label, debit, credit, amount, cashFlow) {
      amount = round(amount);
      if (amount < 0) return post(label, credit, debit, -amount, cashFlow);
      if (!amount) return;
      b[debit] = round(b[debit] + amount);
      b[credit] = round(b[credit] - amount);
      j.push({label, debit, credit, amount, cashFlow, cash:debit === 'cash' ? amount : credit === 'cash' ? -amount : 0});
    }
    const progress = 25 / input.eac;
    const rev = round(80 * progress);
    post('Collection of opening receivables','cash','ar',16,'operating');
    post('Handover of units with new invoices','ar','sales',28);
    post('Handover of units collected in advance in a prior period','othercl','sales',8);
    post('Collection of unit handover invoices','cash','ar',23,'operating');
    post('Cost of units handed over','cogs','inventory',24);
    post('Cash spent on developing inventory units','inventory','cash',27,'operating');
    post('Supplier works on development inventory','inventory','ap',10);
    post('Payments to suppliers','ap','cash',21,'operating');
    post('Recognition over time — Al Safa','ca','projectrev',rev);
    post('Conversion of a conditional right into a receivable — Al Safa invoices','ar','ca',Math.min(33,rev));
    post('Unconditional invoicing before performance is satisfied — Al Safa','ar','cl',Math.max(0,33-rev));
    post('Collection of Al Safa receivables','cash','ar',27,'operating');
    post('Al Safa costs paid in cash','projectcost','cash',17,'operating');
    post('Al Safa costs payable to suppliers','projectcost','ap',8);
    post('Rent collected','cash','rental',3,'operating');
    post('Administrative expenses paid in cash','general','cash',8,'operating');
    post('Purchase of fixed assets','ppe','cash',4,'investing');
    post('Depreciation of fixed assets','dep','ppe',2);
    post('Valuation of investment property','ip','pldelta',input.gain);
    post('Expected credit loss on trade receivables','loss','allowance',input.ecl);
    post('Loan interest paid','interest','cash',4,'operating');
    post('Loan drawdown','cash','debt',10,'financing');
    post('Repayment of loan principal','debt','cash',5,'financing');
    post('Dividends','distributions','cash',3,'financing');
    post('Assumed current income tax','tax','taxpay',2);
    post('Tax paid','taxpay','cash',1,'operating');
    post('Change in value of selected equities within OCI','fvoci','ocigain',1.2);
    const sales = sum([-b.sales,-b.projectrev]);
    const costs = sum([b.cogs,b.projectcost]);
    const gross = round(sales-costs);
    const net = sum([gross,-b.rental,-b.pldelta,-b.general,-b.dep,-b.interest,-b.loss,-b.tax]);
    const oci = -b.ocigain;
    const retained = round(-b.retained+net-b.distributions);
    const reserve = round(-b.reserve+oci);
    const equity = sum([-b.capital,retained,reserve]);
    const covenant = equity > 0 ? -b.debt/equity : Infinity;
    const breach = covenant > 0.58;
    const currentAssets = sum([b.cash,b.ar,b.allowance,b.otherca,b.ca,b.inventory]);
    const longAssets = sum([b.ip,b.ppe,b.fvoci]);
    const assets = sum([currentAssets,longAssets]);
    const currentDebt = breach ? -b.debt : 0;
    const longDebt = breach ? 0 : -b.debt;
    const currentLiabilities = sum([currentDebt,-b.ap,-b.othercl,-b.cl,-b.taxpay]);
    const liabilities = sum([currentLiabilities,longDebt]);
    const cf = Object.fromEntries(['operating','investing','financing'].map(key => [key,sum(j.filter(line => line.cashFlow === key).map(line => line.cash))]));
    const cashMovement = sum(Object.values(cf));
    const flags = { trial:sum(Object.values(b)), position:round(assets-liabilities-equity), cash:round(b.cash-24-cashMovement), debt:round(-b.debt-45-10+5), project:round(b.ca+b.cl-(rev-33)), equity:round(equity-76-net-oci+b.distributions) };
    return {b,j,cf,progress,rev,sales,costs,gross,net,oci,retained,reserve,equity,covenant,breach,currentAssets,longAssets,assets,currentDebt,longDebt,currentLiabilities,liabilities,cashMovement,flags};
  }

  const evidence = [
    ['A-01','Extract from the Acceptance Decision','A new listed client, full IFRS framework for the purposes of the exercise, and the two subsidiaries are within the group scope. The initial version of the terms of engagement still requires a completed acknowledgement of management\'s responsibilities. Communication with the predecessor auditor is pending until the permission requirements are met.'],
    ['A-02','Declaration of Financial Interests','An initial declaration discloses a direct holding of the client\'s shares by one of the proposed team members before appointment. The matter is escalated to the independence partner, and the outcome of the firm and network checks is documented.'],
    ['P-01','Group Structure and Business Model','The development company sells handover units and holds the main Al Safa contract, and the investment company owns the leased property. Simplified case: consolidated financial statements are ready after eliminations, with 100% ownership and no NCI — it does not train consolidation itself, component auditing (ISA 600), or acquisitions. The figures presented are consolidated after eliminations. The exercise assumes 100% ownership and includes no non-controlling interests.'],
    ['P-02','Materiality Memorandum','Training values in SAR millions: overall 1.00, performance materiality 0.70, clearly trivial threshold (CTT) 0.05. In this case PM = 70% of OM by a documented engagement-specific judgement, a judgement that the binary calculator rule (50%/75%) does not permit — the reason was explained in the planning memorandum. Splitting materiality before and after the adjustment is part of the updated planning. The effect on the covenant is an important qualitative indicator.'],
    ['R-01','Extract from the Al Safa Contract','Fixed price 80, unconditional invoices 33, collected 27. The project started this year. The condition that the project is dedicated to the customer and cannot be redirected is assumed. A hypothetical legal opinion supports enforceability of a right covering performance to date plus a reasonable margin on termination for a reason other than the developer\'s failure.'],
    ['C-01','Budget Approval Log','The control: approval of the estimated cost version and digital signature before revenue is approved. Exception evidence: an approved change two days after posting. Store the link between the contract, the budget and the test items in the working paper.'],
    ['E-01','Al Safa Budget — Version Comparison','Price 80. Costs recognised that are eligible for measuring progress 25. The draft expects a further 25, for a total of 50. After reviewing quantities and supplier orders, the remaining cost became 39 and the total 64. There are no costs excluded from measuring progress in this case.'],
    ['E-02','Handover and Collection Log','Handover sales 36 (new invoices 28 and release of prior advances 8). Cash on invoices for these sales 23. Collection of opening receivables 16. Al Safa collections 27. Total closing receivables before allowance 13 = 18 + 28 + 33 − 16 − 23 − 27.'],
    ['E-03','Sampling Working Paper — Training Template','New invoices 28. A directed test of an item of 8 and a sampling population of 20. Independent example: an understatement of sales of 0.02 in a tested book value of 2.00. Ratio projection of 0.20 onto the sample population, provided the method is appropriate. Add the factual misstatement if established from the directed item test, and evaluate sampling risk. The illustrative projection is separate from the D-01 results.'],
    ['V-01','Extract from the Fair Value Report and Credit Matrix','Assumed sustainable annual net income of 2.87 million and a weighted rate of 7%, indicating a value of 41 million. The draft is 43 and the opening asset is 38. Training receivables matrix: 10 at 2% and 3 at 20% = allowance of 0.80 (draft 0.50). The model assumed that ECL on contract assets is immaterial.'],
    ['D-01','Summary of Misstatements and the Covenant','The adjustment to the Al Safa project reduces revenue by 8.75: derecognition of a contract asset of 7.00 and recognition of a liability of 1.75. Write-down of investment property by 2.00. Increase in the allowance by 0.30. Loan classification item of 50.00 reclassified from non-current to current on breach. It does not change profit or total liabilities.'],
    ['B-01','Assessment of IAS 23 and Interest Capitalisation and the IAS 2 Net Realisable Value Test','The exercise assumes that development inventory units are completed and sold within a short operating cycle and do not take a substantial period to become ready for sale, so they are not a qualifying asset under IAS 23; accordingly, loan interest of 4 is charged in full to profit or loss and no part of it is capitalised in inventory. If the period of active construction were substantially prolonged, capitalisation would need to be assessed for the construction period and suspended during extended interruptions. NRV test at the reporting date: the closing inventory balance in the model of 55 (opening 42 − cost of units handed over 24 + development spend 37) was compared with contracted and market selling prices for the units less costs to complete and sell, and net realisable value was not below cost, so no write-down is required under IAS 2.'],
    ['G-01','Extract from the Facility and Liquidity Review','Balance 50. Covenant due 31 December 2026: bank debt ÷ total equity ≤ 58%. On breach, the balance becomes repayable on demand. A temporary waiver from the bank in February 2027, after the reporting date. Illustrative September 2027 forecast: opening cash for the month 9. Base-case net flow −6 (balance 3), downside −16 (shortfall 7). The scenario does not assume accelerated repayment before the waiver expires.'],
    ['J-01','Establishing Completeness of the Journal Entry Population Before Selection — The Site\'s Methodology for Establishing Completeness in Support of ISA 240.33(a) and ISA 500','Before selecting any entry for examination as part of the response to management override, completeness is established in four documented steps: (1) Define and justify the population: all manual and automated entries and adjusting, closing and consolidation entries for the entire period, and those posted after period-end up to the date of the report, with any exclusion (such as purely recurring automated system entries) justified by documentation, not by assumption. (2) Capture what occurred outside the general ledger: agree items in the prepared financial statements to the accounting records to detect adjustments presented in the financial statements that were not posted as entries, or entries posted that were not reflected. (3) Numerical posting bridge (a technique specific to the site\'s methodology): for each account — prior-period closing trial balance total + total debits of extracted entries − total credits = current trial balance total; any unexplained difference means the population is incomplete and must be resolved before selection. (4) Query alternative: if the extraction is a system query, test the reliability of the query itself (its logic and filters) and evaluate the IT controls relevant to the extraction before relying on it. Only after completeness is established are selection criteria built on risk and the characteristics of entries; a size threshold alone is not a sufficient criterion.'],
    ['F-01','Final Analytical Procedures Package at Completion — ISA 520.6–7','On the adjusted financial statements after D-01: revenue 70.25 compared with 60.00 (+17.1%), but December revenue 14.60 compared with 6.10 (+139.3%), and invoices of 8.90 dated 28–31 December whose handover notices are in January, with subsequent collections on December invoices of only 1.10. Profit for the period 7.45 compared with operating cash flow of −9.00 (documented bridge: net non-cash items −0.20 and working capital absorption of 16.25). Inventory 55.00 (410 days) is explained by development spend of 37.00 and the NRV test in B-01, payables fell to 16.00 (130 days) despite purchases of 45.00, and balances aged over 90 days rose from 2.10 to 4.60. Triage and response are in the final analytical procedures scenario.'],
    ['V-02','Retrospective Review Memorandum on the Receivables Allowance — ISA 540.13–14','The allowance at 31 December 2025 was 0.45 on gross receivables of 18.00 (2.5%). During 2026, 16.00 was collected and 2.00 remained uncollected (11.1%), of which 1.80 related to a buyer in dispute, with correspondence dated November 2025 that was available when the estimate was made. The outcome is an indicator of possible bias in the credit estimation process, not an automatic conclusion of a prior-period error; the fair value estimate for the property (38.00) was not contradicted by current evidence. The conclusion and response are in the retrospective review scenario.'],
    ['Q-01','Completion and Reporting Memorandum','Link the revenue, valuation, credit and covenant working papers to the recorded misstatements. The disclosures on the material uncertainty and the subsequent waiver must be verified, and the quality review completed. The training decision assumes sufficient evidence, recording of all adjustments, and adequate disclosure.'],
  ];

  const scenarios = [
    {
      id:'ea-scenario-final-analytics', key:'fa', eyebrow:'Additional Completion Scenario · Not Counted Among the Twenty Decisions',
      title:'Triage of the Results of Final Analytical Procedures at Completion',
      refs:'ISA 520.6–7 · ISA 240 · ISA 315 · ISA 330.25 · ISA 450',
      intro:'After recording the D-01 adjustments and before dating the report, the team prepared the final analytical procedures package on the adjusted financial statements (SAR millions). Its purpose under ISA 520.6 is to assist in forming an overall conclusion as to whether the financial statements are consistent with the auditor\'s understanding of the entity, and any fluctuation or relationship that is inconsistent with other evidence or differs significantly from expected values is investigated under ISA 520.7.',
      table:{caption:'Final Analytical Procedures Package · SAR millions', head:['Indicator','2025','2026','Movement'], rows:[
        ['Total revenue (development + Al Safa + rental)','60.00','70.25','+17.1%'],
        ['Fourth-quarter revenue (its share of the year)','15.60 (26.0%)','23.90 (34.0%)','+53.2%'],
        ['December revenue alone','6.10','14.60','+139.3%'],
        ['Profit for the period','6.20','7.45','+20.2%'],
        ['Net operating cash flow','+5.60','−9.00','Difference from profit of 16.45'],
        ['Gross trade receivables at the reporting date','18.00','13.00','Balances over 90 days: 2.10 ← 4.60'],
        ['Inventory at the reporting date / inventory days on development cost','42.00 / 333 days','55.00 / 410 days','Inventory +31.0% compared with cost +6.5%'],
        ['Trade payables at the reporting date / payable days on purchases','19.00 / 169 days','16.00 / 130 days','Payables −15.8% despite purchases of 45.00'],
      ]},
      facts:[
        'Bridge from profit to operating cash flow: profit 7.45 + depreciation 2.00 + credit losses 0.80 − non-cash fair value gain 3.00 = 7.25, then working capital absorption of 16.25 (inventory −13.00, advances released without cash −8.00, payables −3.00, offset by receivables +5.00, contract liability +1.75 and tax payable +1.00) arriving at −9.00.',
        'Of December revenue of 14.60, invoices of 8.90 dated 28–31 December relate to units whose handover notices were received in January (see evidence E-02), and only 1.10 of all December invoices had been collected by the date of the report.',
        'The increase in inventory is documented by development spend of 37.00 (27.00 in cash and 10.00 on account) on unsold units, and the net realisable value test in evidence B-01 showed no write-down was required.',
      ],
      questions:[
        {key:'fa1', prompt:'What is the correct triage of the three results (the December spike, the divergence between profit and operating cash flow, and the movements in inventory, payables and receivables)?',
         choices:['The increase in inventory is explained and documented by the spend and the NRV test, so it is accepted with follow-up on inventory days, whereas the period-end revenue spike with subsequent handover notices, the rise in aged balances and the divergence between profit and cash are patterns consistent with a fraud risk in revenue recognition that cannot be closed by enquiry alone.','All results are explained by business growth and seasonality, and it is sufficient to document management\'s explanation and close the package.','The results prove that fraud has occurred, so the matter is reported as a confirmed fact and the auditor withdraws immediately without further procedures.'],
         answer:0, feedback:'The triage distinguishes between what was corroborated by independent evidence (inventory) and what remains a concerning pattern: revenue concentrated in the last four days with subsequent handover documents is a classic pattern of early recognition and cut-off manipulation, reinforced by the divergence between profit and operating cash flow together with deteriorating collections. The difference alone does not prove fraud, but it changes the risk assessment and requires investigation under ISA 520.7 through the lens of ISA 240.', ref:'ISA 520.7 · ISA 240'},
        {key:'fa2', prompt:'What documentation and response are required before dating the report?',
         choices:['Document an updated/new risk (occurrence and cut-off of period-end revenue as a significant fraud risk) and update the risk assessment, extend cut-off testing to all December invoices above the clearly trivial threshold, examine January handover notices, collections and credit notes, then re-perform the final analytical procedures after any further adjustments, evaluate any misstatement under ISA 450, and communicate with those charged with governance.','Merely increasing the sample size for invoices for the whole year by a uniform percentage, without focusing on the period-end.','Deferring the investigation to next year\'s audit because the material adjustments have already been recorded in D-01.'],
         answer:0, feedback:'When new or inconsistent information emerges, the risk assessment is revised and the response modified (ISA 330.25), and the final analytical procedures are re-performed on the final figures after any subsequent adjustment, because their initial result was based on figures that have changed. The focus is on the period-end population itself, not on increasing the size of a general sample, and any misstatement identified is evaluated individually, in aggregate and qualitatively under ISA 450, with fraud-related matters communicated to those charged with governance under ISA 240.42–43.', ref:'ISA 330.25 · ISA 520.6–7 · ISA 450 · ISA 240.42–43'},
      ],
    },
    {
      id:'ea-scenario-retro-review', key:'rr', eyebrow:'Additional Estimates Scenario · Not Counted Among the Twenty Decisions',
      title:'Retrospective Review of the Prior-Year Estimate',
      refs:'ISA 540.13–14 · ISA 540.32 · ISA 450',
      intro:'As part of the risk assessment procedures for estimates, the team reviewed the outcome of the prior-year estimate for the trade receivables credit loss allowance against what actually occurred during 2026 (SAR millions). The retrospective review is a risk assessment procedure under ISA 540.14, and its outcome is used in judging the effectiveness of management\'s process and feeds into the examination of indicators of possible bias under ISA 540.32.',
      table:{caption:'Outcome of the Receivables Allowance Estimate at 31 December 2025 · SAR millions', head:['Item','Amount','Ratio'], rows:[
        ['Total receivables at 31 December 2025 (opening balance for 2026)','18.00','—'],
        ['Allowance estimated at that date','0.45','2.5% of the total'],
        ['Actually collected during 2026 from that balance','16.00','88.9%'],
        ['Uncollected at the 2026 close','2.00','11.1% — i.e. 4.4 times the allowance rate'],
        ['Of which: one buyer\'s balance in dispute (dispute correspondence dated November 2025)','1.80','90% of the uncollected amount'],
      ]},
      facts:[
        'By contrast, current evidence does not contradict last year\'s fair value estimate for the investment property (38.00): the observable-inputs model in V-01 supports the current closing value, so no similar indicator arose for that estimate.',
        'The disputed balance of 1.80 now falls within the highest-risk segment in the current-year matrix (3.00 at 20%), and the total current-year allowance of 0.80 = 10.00 at 2% + 3.00 at 20%.',
      ],
      questions:[
        {key:'rr1', prompt:'What is the correct conclusion from the retrospective review?',
         choices:['The difference between the outcome and the estimate alone does not make last year\'s estimate an error, but ignoring dispute information that was available at the estimation date is an indicator of possible management bias and a weakness in the estimation process: the risk for the current credit loss estimate is raised, testing of the highest-risk segment and specifically the disputed balance is expanded, and whether the shortfall in last year\'s allowance is a prior-period misstatement is evaluated.','The difference automatically means a prior-period error that is corrected retrospectively, whatever its cause: any shortfall against the original estimate shows the allowance was misstated when it was made, so the comparative amounts are restated and no further consideration of management bias or of the current-year estimate is required.','It has no effect on the current engagement because last year\'s financial statements have already been reported on and that engagement has ended: the outcome belongs to a closed period, the earlier estimate cannot be revisited, and the current credit loss estimate is assessed only on information arising in the current year.'],
         answer:0, feedback:'The retrospective review informs the current-period risk assessment and does not, by itself, pass judgement on the prior period: an outcome worse than the estimate may arise from legitimate subsequent events, whereas evidence that information available at the time of the estimate (the dispute correspondence) was not reflected is an indicator of possible bias that feeds into the overall bias assessment under ISA 540.32, and requires evaluating its effect on the prior period in accordance with ISA 450 and recalibrating current-year procedures — while the fair value estimate showed no similar indicator, so the conclusion is not generalised to all estimates.', ref:'ISA 540.13–14 · ISA 540.32'},
      ],
    },
  ];

  const choicesFor = (row, index) => {
    const choices = row.slice(4,7);
    const correct = (index * 2 + Math.floor(index / 3)) % choices.length;
    choices.splice(correct,0,choices.shift());
    return {choices, correct};
  };

  Academy.register({
    id:'engagement', title:'Real estate audit engagement', label:'Real estate audit engagement',
    description:'The file of the hypothetical Ufuq Al Saraya Group. 20 professional decisions from client acceptance to archiving, with documents and review points linked to the financial statements, and two practical closing scenarios: sorting the final analytical procedures and the retrospective review of estimates.',
    keywords:'real estate construction engagement audit acceptance independence controls sampling TOD estimates covenant opinion reports quality control undertaking fees final analytical procedures retrospective review ISA 520 ISA 540',
    links:[...priorities.map((row,i) => ({title:row[0], text:`${row[1]} ${row[3]}`, tag:'Engagement decisions', anchor:`ea-phase-${i+1}`})),...scenarios.map(s => ({title:s.title, text:`${s.refs} ${s.intro}`, tag:'Closing scenarios', anchor:s.id})),...evidence.map(row => ({title:row[1],text:row[2],tag:'Training evidence',anchor:`ea-evidence-${row[0]}`}))],
    questions:[...priorities.map((row,i) => {
      const q = choicesFor(row,i);
      return {id:`ea-quiz-${i}`,topic:row[0],difficulty:i>12?'advanced':'intermediate',prompt:row[3],choices:q.choices,answer:q.correct,feedback:row[7],ref:row[1]};
    }),...scenarios.flatMap(s => s.questions.map(q => ({id:`ea-quiz-${q.key}`,topic:s.title,difficulty:'advanced',prompt:q.prompt,choices:q.choices,answer:q.answer,feedback:q.feedback,ref:q.ref})))],
    render(root, api) {
      const answers = {...api.get('ea-answers',{})};
      root.innerHTML = `<div class="stack">
        <section class="panel" aria-labelledby="ea-profile"><div class="eyebrow">Fictitious case · Year ended 31 December 2026</div><h2 id="ea-profile">Ufuq Al Saraya Development Group</h2><p>A fictitious listed Saudi group that combines developing property for sale with holding income-producing investment property. The file links management's draft and its trial balance with the team's tests and the adjustments to the statements. All amounts are in SAR millions, and the international standards in the case are tied to the assumed period.</p><div class="metrics"><div class="metric"><strong>20</strong> professional decisions</div><div class="metric"><strong>${evidence.length}</strong> workpapers</div><div class="metric"><strong id="ea-count" aria-live="polite">0 / 20</strong> decisions completed</div></div><p><button type="button" data-ea-destination="statements" class="button primary">Open the trial balance and statements</button></p></section>
        <section class="panel" aria-labelledby="ea-map"><h2 id="ea-map">Engagement phases</h2><div style="display:flex;gap:.5rem;flex-wrap:wrap" role="group" aria-label="Go to a phase">${priorities.map((row,i) => `<a class="button" href="#engagement/ea-phase-${i+1}" data-ea-stage="${i+1}"><bdi>${i+1}</bdi> ${row[0]}</a>`).join('')}</div></section>
        <div class="stack">${priorities.map((row,i) => {
          const n = i+1;
          const q = choicesFor(row,i);
          return `<details class="panel" id="ea-phase-${n}"><summary><span class="pill"><bdi>${n}/20</bdi></span> ${row[0]} <small class="muted" dir="ltr">${row[1]}</small></summary><p>${row[3]}</p><button type="button" data-ea-document="${row[2]}" class="button">Open evidence <bdi>${row[2]}</bdi></button><fieldset style="border:0;padding:0;margin:1rem 0"><legend><strong>What do you do?</strong></legend>${q.choices.map((choice,v) => `<label style="display:flex;align-items:baseline;gap:.55rem;margin:.65rem 0"><input type="radio" name="ea-answer-${n}" value="${v}" data-ea-answer="${n}" ${answers[n] === v?'checked':''}> <span>${choice}</span></label>`).join('')}</fieldset><div id="ea-feedback-${n}" class="notice" aria-live="polite" hidden></div></details>`;
        }).join('')}</div>
        <div class="stack">${scenarios.map(s => `<details class="panel" id="${s.id}"><summary><span class="eyebrow">${s.eyebrow}</span> ${s.title}</summary><p>${s.intro}</p><div class="table-wrap"><table><caption>${s.table.caption}</caption><thead><tr>${s.table.head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(r => `<tr><th scope="row">${r[0]}</th>${r.slice(1).map(v => /^[\d][\d\s.,+%()\-—]*$/.test(String(v).trim()) ? `<td dir="ltr">${v}</td>` : `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${s.facts.map(f => `<p>${f}</p>`).join('')}${s.questions.map(q => `<fieldset style="border:0;padding:0;margin:1rem 0"><legend><strong>${q.prompt}</strong></legend>${q.choices.map((choice,v) => `<label style="display:flex;align-items:baseline;gap:.55rem;margin:.65rem 0"><input type="radio" name="ea-scen-${q.key}" value="${v}" data-ea-scen="${q.key}" ${answers[q.key] === v?'checked':''}> <span>${choice}</span></label>`).join('')}</fieldset><div id="ea-feedback-${q.key}" class="notice" aria-live="polite" hidden></div>`).join('')}<small dir="ltr">${s.refs}</small></details>`).join('')}</div>
        <section class="panel stack" aria-labelledby="ea-docs"><h2 id="ea-docs">Documents and workpapers</h2>${evidence.map(([id,title,content]) => `<details id="ea-evidence-${id}"><summary><bdi>${id}</bdi> · ${title}</summary><p>${content}</p></details>`).join('')}</section>
        <section class="panel"><h2>Professional sources</h2><ul><li>${api.source('IAASB · Handbook of quality management and auditing standards',auditURL)}</li><li>${api.source('IESBA · Code of Ethics and independence',ethicsURL)}</li><li>${api.source('IFRIC · Revenue recognition on the sale of a real estate unit',revenueURL)}</li><li>${api.source('IFRS Foundation · IAS 1',ifrsURL('ias-1-presentation-of-financial-statements'))}</li></ul><p class="muted">The effective versions and their application are subject to the engagement framework, effective dates and local requirements. The 2026 example follows IAS 1 and a position before the revised ISA 240 and ISA 570 become effective for periods beginning on or after 15 December 2026, per the IAASB.</p></section>
      </div>`;
      const display = n => {
        const box = root.querySelector(`#ea-feedback-${n}`);
        const value = answers[n];
        if (!Number.isInteger(value) || value < 0 || value > 2) return;
        const row = priorities[n-1];
        const {choices,correct} = choicesFor(row,n-1);
        box.hidden = false;
        box.innerHTML = `<strong>${value === correct?'Appropriate decision':'Reconsider the effect of this decision'}</strong><p>${row[7]}</p>${value===correct?'':`<p><strong>The most appropriate response for this case</strong> ${choices[correct]}</p>`}<small dir="ltr">${row[1]}</small>`;
      };
      const updateCount = () => {
        const responded = Object.keys(answers).filter(k => /^\d+$/.test(k) && Number(k) >= 1 && Number(k) <= 20 && Number.isInteger(answers[k]) && answers[k]>=0 && answers[k]<=2);
        root.querySelector('#ea-count').textContent = `${responded.length} / 20`;
      };
      const openAt = id => {
        const target = root.querySelector(`#${id}`);
        if (!target) return;
        target.open = true;
        target.querySelector('summary').focus();
        target.scrollIntoView({block:'start'});
      };
      root.addEventListener('click', event => {
        const action = event.target.closest('[data-ea-stage],[data-ea-document],[data-ea-destination]');
        if (!action) return;
        if (action.dataset.eaDestination) api.navigate(action.dataset.eaDestination);
        else {
          event.preventDefault();
          openAt(action.dataset.eaStage ? `ea-phase-${action.dataset.eaStage}` : `ea-evidence-${action.dataset.eaDocument}`);
        }
      });
      const displayScen = key => {
        const box = root.querySelector(`#ea-feedback-${key}`);
        if (!box) return;
        const value = answers[key];
        if (!Number.isInteger(value) || value < 0 || value > 2) return;
        const q = scenarios.flatMap(s => s.questions).find(item => item.key === key);
        if (!q) return;
        box.hidden = false;
        box.innerHTML = `<strong>${value === q.answer?'Appropriate decision':'Reconsider the effect of this decision'}</strong><p>${q.feedback}</p>${value===q.answer?'':`<p><strong>The most appropriate response for this case</strong> ${q.choices[q.answer]}</p>`}<small dir="ltr">${q.ref}</small>`;
      };
      root.addEventListener('change', event => {
        const scenKey = event.target.dataset.eaScen;
        if (scenKey) {
          answers[scenKey] = Number(event.target.value);
          api.set('ea-answers',answers);
          displayScen(scenKey);
          return;
        }
        const phase = Number(event.target.dataset.eaAnswer);
        if (!phase) return;
        answers[phase] = Number(event.target.value);
        api.set('ea-answers',answers);
        display(phase);
        updateCount();
      });
      priorities.forEach((_,i) => display(i+1));
      scenarios.forEach(s => s.questions.forEach(q => displayScen(q.key)));
      updateCount();
      // Keep the open phase in the URL hash (e.g. #engagement/ea-phase-2) so the language switch carries it.
      const syncPhaseHash = panel => {
        const anchor = location.hash.slice(1).split('/').slice(1).join('/');
        if (panel.open) {
          if (anchor === panel.id) return;
          history.replaceState(null, '', `#engagement/${panel.id}`);
        } else {
          if (anchor !== panel.id) return;
          history.replaceState(null, '', '#engagement');
        }
        const sw = document.getElementById('lang-switch');
        if (sw) sw.href = new URL(sw.href).origin + '/engagement/' + (panel.open ? `#${panel.id}` : '');
      };
      root.querySelectorAll('details[id^="ea-phase-"]').forEach(panel =>
        panel.addEventListener('toggle', () => syncPhaseHash(panel)));
    },
  });

  function sheetTable(api, label, rows) {
    return `<div class="table-wrap"><table><caption>${label} · SAR million</caption><thead><tr><th scope="col">Item</th><th scope="col">2026 · Scenario</th></tr></thead><tbody>${rows.map(([name,value,total])=>`<tr>${total?`<th scope="row"><strong>${name}</strong></th>`:`<th scope="row">${name}</th>`}<td dir="ltr">${total?`<strong>${api.format(value,2)}</strong>`:api.format(value,2)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function renderSheet(node, api, m) {
    const {b} = m;
    const openBalances = Object.values(accounts).map(data=>data[1]);
    const closeBalances = Object.values(b);
    const positive = values=>sum(values.filter(value=>value>0));
    const negative = values=>-sum(values.filter(value=>value<0));
    const sides = value=>`<td dir="ltr">${value>0?api.format(value,2):'—'}</td><td dir="ltr">${value<0?api.format(-value,2):'—'}</td>`;
    const check = Object.values(m.flags).every(flag=>flag===0);
    const operatingFlows = sum(m.j.filter(t=>t.cashFlow==='operating' && t.cash<0 && !['interest','taxpay'].includes(t.debit)).map(t=>t.cash));
    const operatingReceipts = sum(m.j.filter(t=>t.cashFlow==='operating' && t.cash>0).map(t=>t.cash));
    const contractAmount = sum([m.b.ca,m.b.cl]);
    const draft = model(drafts);
    const bridge = [
      ['Al Safa revenue',draft.rev,m.rev],['Al Safa contract asset',draft.b.ca,b.ca],['Al Safa contract liability',-draft.b.cl,-b.cl],
      ['Fair value of the property',draft.b.ip,b.ip],['Allowance for receivables losses',-draft.b.allowance,-b.allowance],
      ['Profit for the period',draft.net,m.net],['Equity',draft.equity,m.equity],['Current loan',draft.currentDebt,m.currentDebt],
      ['Net cash movement',draft.cashMovement,m.cashMovement],
    ];
    node.innerHTML = `<div class="metrics" aria-label="Key indicators"><div class="metric"><span>Profit for the period</span><strong dir="ltr">${api.format(m.net,2)}</strong></div><div class="metric"><span>Al Safa revenue</span><strong dir="ltr">${api.format(m.rev,2)}</strong></div><div class="metric"><span>Net operating cash flows</span><strong dir="ltr">${api.format(m.cf.operating,2)}</strong></div><div class="metric"><span>Debt to equity</span><strong dir="ltr">${Number.isFinite(m.covenant)?`${api.format(m.covenant*100,2)}%`:'—'}</strong></div></div>
      <div class="notice" data-ea-breach="${m.breach}"><strong>${m.breach?'Bank covenant breached · Loan is current':'Covenant met · Loan is non-current'}</strong><p>The assumed covenant is measured at the close against a limit of 58%. The current ratio is <bdi>${api.format(m.currentAssets/m.currentLiabilities,2)}</bdi> times. The net profit margin is <bdi>${api.format(m.net/(m.sales-b.rental)*100,2)}%</bdi> under the teaching definition (profit for the period ÷ total development sales and rental income).</p></div>
      <details class="panel" id="ea-fs-bridge"><summary><strong>Effect of the adjustments compared with the draft</strong></summary><div class="table-wrap"><table><caption>Movement analysis · SAR million</caption><thead><tr><th scope="col">Effect</th><th scope="col">Management draft</th><th scope="col">Scenario</th><th scope="col">Difference</th></tr></thead><tbody>${bridge.map(([label,start,end])=>`<tr${label==='Current loan'&&end!==start?' class="warning"':''}><th scope="row">${label}</th>${[start,end,round(end-start)].map(v=>`<td dir="ltr">${api.format(v,2)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p>Equity moves with revenue, fair value and the allowance. The covenant ratio is measured on adjusted equity to determine the loan's effect on presentation.</p></details>
      <section class="grid two" aria-label="Financial statements">
      <div class="panel" id="ea-fs-bs"><h2>Statement of financial position</h2>${sheetTable(api,'Statement of financial position',[[accounts.cash[0],b.cash],['Trade receivables, net',sum([b.ar,b.allowance])],['Contract assets',sum([b.otherca,b.ca])],[accounts.inventory[0],b.inventory],['Total current assets',m.currentAssets,true],[accounts.ip[0],b.ip],[accounts.ppe[0],b.ppe],[accounts.fvoci[0],b.fvoci],['Total non-current assets',m.longAssets,true],['Total assets',m.assets,true],[accounts.ap[0],-b.ap],['Contract liabilities',sum([-b.cl,-b.othercl])],[accounts.taxpay[0],-b.taxpay],['Current loan',m.currentDebt],['Total current liabilities',m.currentLiabilities,true],['Non-current loan',m.longDebt],['Total liabilities',m.liabilities,true],['Total equity',m.equity,true],['Total liabilities and equity',sum([m.liabilities,m.equity]),true]])}</div>
      <div class="stack"><div class="panel" id="ea-fs-pl"><h2>Profit or loss</h2>${sheetTable(api,'Profit or loss',[[accounts.sales[0],-b.sales],[accounts.projectrev[0],-b.projectrev],['Cost of development sales',-m.costs],['Gross profit on development',m.gross,true],[accounts.rental[0],-b.rental],[accounts.pldelta[0],-b.pldelta],['Administrative expenses and depreciation',sum([-b.general,-b.dep])],[accounts.loss[0],-b.loss],[accounts.interest[0],-b.interest],['Profit before tax',sum([m.net,b.tax]),true],[accounts.tax[0],-b.tax],['Profit for the period',m.net,true]])}</div>
      <div class="panel" id="ea-fs-oci"><h2>Other comprehensive income</h2>${sheetTable(api,'Comprehensive income', [['Profit for the period',m.net],['Change in value of equities designated through OCI — not recycled to profit or loss',m.oci],['Total comprehensive income for the period',sum([m.net,m.oci]),true]])}</div></div></section>
      <section class="grid two" aria-label="Cash flows and equity">
      <div class="panel" id="ea-fs-cash"><h2>Cash flows</h2>${sheetTable(api,'Direct method', [['Receipts from customers and tenants',operatingReceipts],['Payments to suppliers, staff and expenses',operatingFlows],['Interest paid (case policy under IAS 7 as applicable in 2026)',-b.interest],['Tax paid',-1],['Operating activities',m.cf.operating,true],['Purchase of property and equipment',m.cf.investing],['Investing activities',m.cf.investing,true],['Proceeds from loans',10],['Repayment of loan principal',-5],['Dividends paid',-b.distributions],['Financing activities',m.cf.financing,true],['Net movement',m.cashMovement,true],['Cash at the beginning of the period',24],['Cash at the end of the period',b.cash,true]])}</div>
      <div class="panel" id="ea-fs-equity"><h2>Changes in equity</h2><div class="table-wrap"><table><caption>Changes in equity · SAR million</caption><thead><tr><th scope="col">Movement</th><th scope="col">Share capital</th><th scope="col">Retained earnings</th><th scope="col">Fair value reserve</th><th scope="col">Total</th></tr></thead><tbody>${[['Opening',50,25,1,76],['Profit for the period',0,m.net,0,m.net],['Other comprehensive income',0,0,m.oci,m.oci],['Dividends paid',0,-b.distributions,0,-b.distributions],['Closing',50,m.retained,m.reserve,m.equity]].map(([name,...v])=>`<tr><th scope="row">${name}</th>${v.map(x=>`<td dir="ltr">${api.format(x,2)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><h3>Presentation assumptions</h3><p>The period is 2026, and the annual tax charge of 2.00 is held constant to isolate the scenario effects. The example assumes no tax effect on the OCI components. Amounts are consolidated and share capital is 50.00; the simplified case has no non-controlling interests or deferred tax balances.</p></div></section>
      <details class="panel" id="ea-fs-tb"><summary><strong>Opening and closing trial balance before closing entries</strong></summary><div class="table-wrap"><table><caption>Group trial balance · SAR million</caption><thead><tr><th scope="col" rowspan="2">Account</th><th scope="colgroup" colspan="2">Opening</th><th scope="colgroup" colspan="2">Closing</th></tr><tr><th scope="col">Debit</th><th scope="col">Credit</th><th scope="col">Debit</th><th scope="col">Credit</th></tr></thead><tbody>${Object.entries(accounts).map(([id,[name,amount]])=>`<tr><th scope="row">${name}</th>${sides(amount)}${sides(b[id])}</tr>`).join('')}<tr><th scope="row">Total</th>${[positive(openBalances),negative(openBalances),positive(closeBalances),negative(closeBalances)].map(v=>`<td dir="ltr"><strong>${api.format(v,2)}</strong></td>`).join('')}</tr></tbody></table></div></details>
      <details class="panel" id="ea-fs-journals"><summary><strong>General ledger entries</strong></summary><div class="table-wrap"><table><caption>From entry to statements · SAR million</caption><thead><tr><th scope="col">Transaction</th><th scope="col">Debit</th><th scope="col">Credit</th><th scope="col">Amount</th></tr></thead><tbody>${m.j.map(t=>`<tr><th scope="row">${t.label}</th><td>${accounts[t.debit][0]}</td><td>${accounts[t.credit][0]}</td><td dir="ltr">${api.format(t.amount,2)}</td></tr>`).join('')}</tbody></table></div><p>Reclassifying the loan because of the covenant is a presentation treatment that does not change the total ledger balance. The Al Safa revenue difference is posted to the contract asset or contract liability according to the position of the individual contract. Other contract assets remain on their own line.</p></details>
      <section class="panel" id="ea-fs-disclosures"><h2>Disclosures and audit risks</h2><dl><dt><strong>Al Safa revenue · IFRS 15</strong></dt><dd>Recognition at <bdi>${api.format(m.progress*100,2)}%</bdi> = 25 ÷ total cost to complete. The price is 80 and billings are 33. ${contractAmount>=0?'Contract asset':'Contract liability'} <bdi>${api.format(Math.abs(contractAmount),2)}</bdi>. Tie the input to eligible cost, and examine the enforceability of the right to payment and the latest budget.</dd><dt><strong>Borrowing costs and inventories · IAS 23 and IAS 2</strong></dt><dd>Loan interest of 4 is charged to profit or loss: the development inventory in this case is not a qualifying asset (see evidence B-01 for the basis of the judgement and the assumed development period). Closing inventory was tested for net realisable value and no write-down was required.</dd><dt><strong>Fair value and credit · IAS 40, IFRS 13 and IFRS 9</strong></dt><dd>The property is measured under the fair value model, and the effect of changes goes to profit or loss. The equities designated through OCI are a different investment. Review a sample of the valuation assumptions, the independence of the market data, and the sensitivity of the allowance to subsequent events.</dd><dt><strong>Financing and going concern · IAS 1, IAS 10 and IFRS 7</strong></dt><dd>${m.breach?'The loan is current in this scenario because the bank can demand repayment at the closing date. Present the breach and the nature of the subsequent waiver, and assess the disclosure of liquidity risk and the uncertainty.':'The loan is classified as non-current in this scenario on the assumption that the covenant is met and there is a right to defer settlement for 12 months. Assess the disclosure against the terms and liquidity risk.'}</dd></dl></section>
      <p id="ea-fs-check" class="notice" aria-live="polite">${check?'All six checks agree: the trial balance total, the statement of financial position equation, the cash movement, the loan movement, the net Al Safa contract position, and the equity movement.':'The accounts do not reconcile. Reset the assumptions.'}</p>`;
  }

  Academy.register({
    id:'statements', title:'Financial Statements Lab', label:'Financial statements',
    description:'Change the cost to complete, fair value and credit loss. The journal entries, trial balance, financial statements and bank covenant all update together.',
    keywords:'financial statement trial balance TB OCI cash flow SOCIE covenants IFRS 15 IAS 1 IAS 7 IAS 40 IFRS 9 ECL journal entries receivables cash flows equity disclosures',
    links:[{title:'Trial balance',text:'General ledger, opening balances and debit/credit entries',tag:'The Lab',anchor:'ea-fs-tb'},{title:'Cash flows',text:'Operating, investing, financing, direct method',tag:'The Lab',anchor:'ea-fs-cash'},{title:'Journal entries',text:'Journal entry debit credit contract asset allowance',tag:'The Lab',anchor:'ea-fs-journals'},{title:'Statement of financial position',text:'Bank covenant, debt classification, assets and liabilities',tag:'The Lab',anchor:'ea-fs-bs'}],
    render(root, api) {
      const stored = api.get('ea-inputs',drafts);
      const finite = (v,min,max,fb) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : fb; };
      let input = {eac:finite(stored?.eac,25,80,drafts.eac), gain:finite(stored?.gain,-38,30,drafts.gain), ecl:finite(stored?.ecl,0,13,drafts.ecl)};
      root.innerHTML = `<div class="stack"><section class="panel" aria-labelledby="ea-fs-head"><div class="eyebrow">Ufuq Al Saraya Group · Fictitious data</div><h2 id="ea-fs-head">From assumption to entry to statements</h2><p>Choose management's draft or the audit adjustments, or move the three assumptions within the range shown. Every result is rebuilt from the same journal ledger.</p><p><button type="button" class="button primary" data-ea-preset="draft">Management draft</button> <button type="button" class="button" data-ea-preset="audit">Audit adjustments</button> <button type="button" class="button" data-ea-preset="case">Open the case evidence</button></p><form id="ea-fs-form"><div class="form-grid"><label for="ea-eac">Total estimated cost of Al Safa<input id="ea-eac" name="eac" dir="ltr" type="number" step="0.01" min="25" max="80" required value="${input.eac}"> <small>Cost incurred to date is 25. The range keeps the exercise within non-onerous contracts.</small></label><label for="ea-gain">Fair value gain or loss on the property<input id="ea-gain" name="gain" dir="ltr" type="number" step="0.01" min="-38" max="30" required value="${input.gain}"><small>Opening value is 38. Enter a negative value for a loss.</small></label><label for="ea-ecl">ECL allowance on trade receivables<input id="ea-ecl" name="ecl" dir="ltr" type="number" step="0.01" min="0" max="13" required value="${input.ecl}"><small>Gross receivables are 13 before the allowance.</small></label></div><p id="ea-fs-error" role="status" class="notice" hidden>Complete the inputs within the limits shown. The results displayed are based on the last valid values.</p></form></section><div class="stack" id="ea-fs-output"></div><section class="panel"><h2>Presentation and measurement references</h2><ul><li>${api.source('IFRS 15 · Revenue from contracts with customers',ifrsURL('ifrs-15-revenue-from-contracts-with-customers'))}</li><li>${api.source('IAS 40 · Investment property',ifrsURL('ias-40-investment-property'))}</li><li>${api.source('IFRS 9 · Financial instruments',ifrsURL('ifrs-9-financial-instruments'))}</li><li>${api.source('IAS 7 · Statement of cash flows',ifrsURL('ias-7-statement-of-cash-flows'))}</li><li>${api.source('IAS 1 · Presentation of financial statements',ifrsURL('ias-1-presentation-of-financial-statements'))}</li></ul></section></div>`;
      const form = root.querySelector('#ea-fs-form');
      const output = root.querySelector('#ea-fs-output');
      const update = () => {
        const error = root.querySelector('#ea-fs-error');
        error.hidden = form.checkValidity();
        if (!error.hidden) return;
        const data = Object.fromEntries(Object.keys(limits).map(id=>[id,form.elements.namedItem(id).valueAsNumber]));
        let result;
        try { result = model(data); } catch { error.hidden = false; return; }
        const open = [...output.querySelectorAll('details[open]')].map(child=>child.id);
        renderSheet(output,api,result);
        open.forEach(id => { const el = output.querySelector(`#${id}`); if (el) el.open = true; });
        api.set('ea-inputs',data);
      };
      form.addEventListener('input', update);
      form.addEventListener('submit', event=>event.preventDefault());
      root.addEventListener('click', event => {
        const target = event.target.closest('[data-ea-preset]');
        if (!target) return;
        const type = target.dataset.eaPreset;
        if (type === 'case') { api.navigate('engagement','ea-evidence-D-01'); return; }
        const preset = type === 'audit' ? adjusted : drafts;
        Object.entries(preset).forEach(([id,value])=>{form.elements.namedItem(id).value = value;});
        update();
      });
      renderSheet(output,api,model(input));
    },
  });
})();

