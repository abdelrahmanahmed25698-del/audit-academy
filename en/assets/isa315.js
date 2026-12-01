/* isa315.js — "ISA 315 Summary — Identifying and Assessing the Risks of Material Misstatement". Original content written for the Academy. */
(() => {
  "use strict";
  Academy.register({
    id: "isa315",
    label: "ISA 315 Summary",
    title: "ISA 315 Summary — Identifying and Assessing the Risks of Material Misstatement",
    description: "A concise summary of ISA 315 (Revised 2019): risk assessment procedures, understanding the entity and its internal control, identifying and assessing the risks of material misstatement, significant risks, and how the assessment feeds ISA 330 — with a worked example.",
    keywords: "ISA 315, ISA 315 summary, risk assessment, risks of material misstatement, inherent risk factors, internal control components, significant risks, ISA 330",
    links: [["assertions","Assertions"],["map","Risk Map"],["standards","The Full Standards"]],
    render(root, api) {
      root.innerHTML = `<style>
.i315-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin:14px 0}
.i315-card{border:1px solid var(--line);border-radius:12px;padding:12px 14px;background:var(--surface)}
.i315-card h3{margin:0 0 6px}
.i315-links{margin-top:20px;font-weight:600}
.jd-case{border:1px solid var(--line);border-radius:14px;padding:18px;margin:20px 0;background:var(--surface)}
.jd-tag{font-weight:700;margin:0 0 4px;color:var(--primary-strong)}
.jd-fields{display:grid;gap:10px;margin:12px 0}
.jd-fields label{display:grid;gap:6px;font-weight:600}
.jd-fields textarea{width:100%;box-sizing:border-box;font:inherit}
.jd-model{margin-top:12px}
.jd-model summary{cursor:pointer;font-weight:700}
.jd-model-body{padding-top:8px}
.jd-hint{color:var(--alert);font-weight:600}
</style>` + `<p>ISA 315 (Revised 2019) is the risk-assessment standard. It requires the auditor to identify and assess the risks of material misstatement (RoMM) — whether due to fraud or error — at the financial-statement level and at the assertion level, so that the responses required by ISA 330 can be designed on a sound basis. This page summarises the standard end to end, then works one example.</p>
<h2>1. Risk assessment procedures (ISA 315.13–18)</h2>
<p>The auditor obtains the required understanding through risk assessment procedures:</p>
<ul>
<li><strong>Inquiries</strong> of management, those charged with governance, internal audit and others within the entity who may hold relevant information.</li>
<li><strong>Analytical procedures</strong> — fluctuations and relationships that look unusual are early signals of where misstatements may sit.</li>
<li><strong>Observation and inspection</strong> — of operations, documents, internal control manuals and the entity's premises.</li>
<li><strong>Information from other sources</strong> — client acceptance and continuance work, and experience from other engagements with the entity.</li>
<li><strong>Discussion among the engagement team</strong> — how and where the financial statements may be susceptible to material misstatement, including fraud (ISA 315.17).</li>
</ul>
<p>Risk assessment procedures provide the basis for the assessment; by themselves they do not provide sufficient appropriate audit evidence for the opinion.</p>
<h2>2. Understanding the entity and its environment (ISA 315.19–21)</h2>
<p>The understanding covers the entity's organisational structure, ownership and governance; its business model; industry, regulatory and other external factors; the measures used to review its performance; and the applicable financial reporting framework, its accounting policies and any changes in them.</p>
<p>Central to the revised standard are the <strong>inherent risk factors</strong> — the characteristics that affect the susceptibility of an assertion to misstatement before any controls are considered:</p>
<div class="i315-grid">
<article class="i315-card"><h3>Complexity</h3><p>Difficult-to-apply requirements, multiple components or interdependent estimates.</p></article>
<article class="i315-card"><h3>Uncertainty</h3><p>Limits on the knowledge or data available when an amount is prepared.</p></article>
<article class="i315-card"><h3>Change</h3><p>New systems, products, markets, regulations or personnel affecting the item.</p></article>
<article class="i315-card"><h3>Subjectivity</h3><p>The range of reasonable outcomes or judgements inherent in preparing the amount.</p></article>
<article class="i315-card"><h3>Management bias and other fraud factors</h3><p>Incentives, opportunities or rationalisations that make deliberate misstatement more likely.</p></article>
</div>
<p>Inherent risk is assessed on a <strong>spectrum</strong>: the combination of the likelihood of a misstatement and its potential magnitude places each risk lower or higher on that spectrum, and the higher risks drive the most persuasive responses.</p>
<h2>3. The components of internal control (ISA 315.22–26)</h2>
<p>The auditor understands and evaluates five components:</p>
<div class="table-wrap"><table>
<thead><tr><th scope="col">Component</th><th scope="col">What the auditor understands</th></tr></thead>
<tbody>
<tr><th scope="row">Control environment (315.22)</th><td>Governance oversight, organisational structure, commitment to integrity, ethics and competence — the foundation on which the other components rest.</td></tr>
<tr><th scope="row">The entity's risk assessment process (315.23)</th><td>How management identifies business risks relevant to financial reporting and decides on actions to address them.</td></tr>
<tr><th scope="row">The process to monitor internal control (315.24)</th><td>How the entity monitors controls and remedies deficiencies, including the internal audit function where one exists.</td></tr>
<tr><th scope="row">The information system and communication (315.25)</th><td>How transactions are initiated, recorded, processed and corrected; the financial reporting process; and how information and responsibilities are communicated.</td></tr>
<tr><th scope="row">Control activities (315.26)</th><td>The specific controls that address risks at the assertion level, including controls over journal entries and the IT environment.</td></tr>
</tbody></table></div>
<p>For the controls the auditor needs to understand, the auditor evaluates whether they are designed effectively and determines whether they have been implemented. Deficiencies identified in this work affect the risk assessment and may need to be communicated under ISA 265.</p>
<h2>4. Identifying and assessing the risks (ISA 315.28–31)</h2>
<ul>
<li><strong>At the financial-statement level:</strong> risks that relate pervasively to the statements as a whole — for example a weak control environment, pressure on going concern, or dominant management. These drive <em>overall responses</em>.</li>
<li><strong>At the assertion level:</strong> for each material class of transactions, account balance and disclosure, the auditor identifies what could go wrong, assesses inherent risk (likelihood and magnitude), assesses control risk based on the understanding of controls, and identifies the <strong>relevant assertions</strong>.</li>
</ul>
<h2>5. Significant risks and the stand-back (ISA 315.32–36)</h2>
<ul>
<li><strong>Significant risks (315.32)</strong> sit close to the upper end of the spectrum of inherent risk. They typically include the presumed fraud risk in revenue recognition (ISA 240), complex or unusual transactions, and significant estimates with high estimation uncertainty.</li>
<li><strong>Risks for which substantive procedures alone are not enough (315.33)</strong> — for example highly automated processing with no visible audit trail — require tests of controls.</li>
<li><strong>The stand-back (315.36):</strong> before completing the assessment, the auditor steps back and evaluates whether the understanding obtained is complete and the assessments remain appropriate — in particular, whether every material class of transactions, balance and disclosure has been considered, including any for which no risk was identified.</li>
</ul>
<h2>6. From assessment to response — ISA 330</h2>
<ul>
<li><strong>Overall responses</strong> to financial-statement-level risks (ISA 330.6): emphasising professional scepticism, assigning more experienced staff, closer supervision, and an element of unpredictability.</li>
<li><strong>Further audit procedures</strong> linked to the assessed risks at the assertion level (ISA 330.7), with the nature, timing and extent driven by the assessment.</li>
<li><strong>Substantive procedures for every material class</strong>, balance and disclosure, irrespective of the assessed risk (ISA 330.18).</li>
<li><strong>Procedures specifically responsive to significant risks</strong> (ISA 330.21); where the response consists only of substantive procedures, it must include tests of details.</li>
</ul>
<h2>Worked example — one revenue risk, assessed end to end</h2>
<p><strong>Qamar Trading Company</strong> (a fictional company) is a Jeddah-based distributor of building materials. In November 2026 it launched an online sales channel running on a new warehouse system. The year end is 31 December 2026. The risk under assessment: <strong>revenue occurrence and cut-off for December online orders</strong>, which include two customer requests to be invoiced in December while the goods stay in Qamar's warehouse until January ("bill and hold").</p>
<div class="table-wrap"><table>
<thead><tr><th scope="col">Inherent risk factor</th><th scope="col">How it applies here</th><th scope="col">Effect on susceptibility</th></tr></thead>
<tbody>
<tr><th scope="row">Change</th><td>New sales channel and new warehouse system went live six weeks before the year end; dispatch staff are still learning the cut-off routines.</td><td>Raises the likelihood of December sales being recorded before dispatch.</td></tr>
<tr><th scope="row">Complexity</th><td>Bill-and-hold terms differ between the two customers; whether control has passed depends on the specific conditions agreed.</td><td>Raises the likelihood of a wrong recognition decision on those two sales.</td></tr>
<tr><th scope="row">Management bias / fraud factors</th><td>The sales team's annual bonus is triggered by a revenue target that December trading was close to missing — an incentive to pull January sales into December.</td><td>Raises both likelihood and the need for scepticism about management's explanations.</td></tr>
<tr><th scope="row">Subjectivity and uncertainty</th><td>Standard goods at fixed list prices; no estimation is involved in the amount.</td><td>Low — these factors do not raise this risk.</td></tr>
</tbody></table></div>
<p><strong>Assessed risk.</strong> Inherent risk for the occurrence and cut-off assertions of December online revenue is assessed at the upper end of the spectrum, and the risk is treated as a <strong>significant risk</strong> (consistent with the presumed fraud risk in revenue recognition under ISA 240). Control risk is not reduced: dispatch controls exist in the new system, but bill-and-hold approvals are given by e-mail outside it, so no reliance on controls is planned.</p>
<p><strong>Planned response (ISA 330).</strong></p>
<ul>
<li>Inspect dispatch records and customer acceptance evidence for sales recorded in the last ten days of December and the first ten days of January, testing in both directions (records to dispatch, and dispatch to records).</li>
<li>Examine the two bill-and-hold sales against the conditions in the application guidance to IFRS 15: a substantive reason for the arrangement, the goods identified separately as belonging to the customer, the goods ready for physical transfer, and the entity unable to use the goods or direct them to another customer.</li>
<li>Confirm the two customers' balances and, specifically, the delivery status of the invoiced goods at 31 December.</li>
<li>Test journal entries posting revenue in December that were initiated by the sales administration team rather than by the system interface.</li>
</ul>
<p class="i315-links">Continue with: <a href="/assertions/">Assertions — From Risk to Procedure</a> · <a href="/map/">The Risk Map</a> · <a href="/standards/">The Full Standards index</a></p>`;
    }
  });
})();
