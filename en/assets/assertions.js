/* assertions.js — Assertions: from risk to procedure.
 * Module for the Audit Academy. Registers route #assertions with Academy.register.
 * Content is educational and based on ISA 315 (Revised 2019) assertion categories.
 * Load order: include this file BEFORE the inline <script>Academy.start()</script>. */
(() => {
  'use strict';

  const id = 'assertions';
  const title = 'Assertions — From Risk to Procedure';

  /* ---------- 1) The 12 assertions (ISA 315 Revised 2019) ---------- */
  // [key, group, name, english, meaning, auditor question, direction, procedures, trap]
  const ASSERTIONS = [
    ['occ', 'tx', 'Occurrence', 'Occurrence',
      'Recorded or disclosed transactions and events have occurred and pertain to the entity.',
      'Did this recorded revenue or expense actually happen, and does it belong to the company?',
      'Overstatement risk: start from the records and move to the source document.',
      ['Agree a sample of sales entries in the ledger to the customer order and the signed delivery note.', 'Inspect expense entries against the invoice, evidence of receipt and approval.'],
      'A sample drawn from delivery documents does not test occurrence — it tests completeness.'],
    ['ctx', 'tx', 'Completeness', 'Completeness',
      'All transactions and events that should have been recorded have been recorded, and all required disclosures have been included.',
      'Did anything happen that was never recorded?',
      'Understatement (omission) risk: start from the document or an independent source and move to the records.',
      ['Trace a sample of delivery notes through to the sales invoices and the ledger entry.', 'Analytical procedures to detect an unexplained drop in expenses.'],
      'Completeness cannot be tested with a sample from the ledger itself — what was never recorded will never appear in the sample.'],
    ['acc', 'tx', 'Accuracy', 'Accuracy',
      'Amounts and other data relating to transactions have been recorded appropriately, and related disclosures have been appropriately measured and described.',
      'Is the recorded amount arithmetically correct and in line with the agreed prices and quantities?',
      'Both directions: recalculation and agreement to the source document.',
      ['Recalculate invoices (quantity × price − discount + tax).', 'Agree a sample of employees’ pay to contracts and attendance records.'],
      'A supporting document does not by itself prove the amount is right — recalculate it.'],
    ['cut', 'tx', 'Cut-off', 'Cut-off',
      'Transactions and events have been recorded in the correct accounting period.',
      'Is a transaction that happened near the year end recorded in the correct year?',
      'Both directions around the period-end date: before it and after it.',
      ['Inspect delivery and goods-received notes for the days before and after the year end and agree them to the period of recording.', 'Inspect credit notes issued after the year end for sales returns that belong to the year under audit.'],
      'A transaction that genuinely happened but sits in the wrong year is a cut-off problem, not an occurrence problem.'],
    ['clt', 'tx', 'Classification', 'Classification',
      'Transactions and events have been recorded in the proper accounts.',
      'Is the expense or revenue recorded in the correct account?',
      'Review the posting of entries to the accounts.',
      ['Scan the repairs and maintenance account for items that should have been capitalised.', 'Review the classification of expenses between cost of revenue and general and administrative expenses.'],
      'A classification error may leave net profit unchanged while still distorting ratios and presentation.'],
    ['ptx', 'tx', 'Presentation', 'Presentation',
      'Transactions and events are appropriately aggregated or disaggregated and clearly described, and related disclosures are relevant and understandable in the context of the applicable framework.',
      'Is the disclosure of transactions clear and sufficient under the framework?',
      'Agree the notes to the ledgers and to a disclosure checklist.',
      ['Agree the revenue disaggregation note to the general ledger.', 'Check related-party transaction disclosures against board minutes and the list of related parties.'],
      'Presentation is no longer a stand-alone category after ISA 315 (Revised 2019) — it now sits within each category.'],

    ['exi', 'bal', 'Existence', 'Existence',
      'Assets, liabilities and equity interests exist.',
      'Does the recorded asset actually exist at the reporting date?',
      'Overstatement risk: start from the record and move to the asset or to external evidence.',
      ['External confirmations of customer and bank balances (ISA 505).', 'Physical inspection of fixed assets selected from the asset register.'],
      'Inspection proves existence only — it proves neither ownership nor value.'],
    ['rno', 'bal', 'Rights and obligations', 'Rights and obligations',
      'The entity holds or controls the rights to assets, and liabilities are the obligations of the entity.',
      'Does the company own the asset? And is the liability really its own?',
      'Inspect title documents and contracts.',
      ['Inspect title deeds for land and property and confirm they are registered in the entity’s name.', 'Review sale and pledge contracts and consignment goods held by the entity or by third parties.'],
      'Goods sitting in the entity’s warehouse may be held on consignment for someone else.'],
    ['cbl', 'bal', 'Completeness', 'Completeness',
      'All assets, liabilities and equity interests that should have been recorded have been recorded, and all required disclosures have been included.',
      'Are there liabilities or assets that were never recorded?',
      'Understatement risk: start from an independent source and move to the record.',
      ['Search for unrecorded liabilities by inspecting payments made after the year end.', 'Reconcile supplier statements to the recorded payables balances.'],
      'Confirming only the recorded payables balances will never reveal the supplier who was never recorded.'],
    ['ava', 'bal', 'Accuracy, valuation and allocation', 'Accuracy, valuation and allocation',
      'Assets, liabilities and equity interests are included at appropriate amounts, any resulting valuation or allocation adjustments are appropriately recorded, and related disclosures are appropriately measured and described.',
      'Is the balance measured at the right amount after allowances, impairment and depreciation?',
      'Recalculation, and evaluation of assumptions and subsequent evidence.',
      ['Test the net realisable value of inventory against subsequent selling prices.', 'Evaluate the adequacy of the expected credit loss allowance using ageing and subsequent receipts.'],
      'A confirmation supports that the balance exists — it does not prove the customer can pay.'],
    ['cla', 'bal', 'Classification', 'Classification',
      'Assets, liabilities and equity interests have been recorded in the proper accounts.',
      'Is the balance classified correctly (current / non-current, inventory / investment property)?',
      'Review contracts, intent and terms at the reporting date.',
      ['Review loan terms and covenants to determine the current portion (IAS 1).', 'Review the purpose of a property: inventory held for sale or investment property.'],
      'A covenant breach at the reporting date can turn the whole loan current.'],
    ['pbl', 'bal', 'Presentation', 'Presentation',
      'Balances are appropriately aggregated or disaggregated and clearly described, and related disclosures are relevant and understandable in the context of the applicable framework.',
      'Is the disclosure of the balance sufficient and clear?',
      'Disclosure checklist and agreement of the notes.',
      ['Check the disclosure of restrictions on cash and pledged balances.', 'Check the disclosure of contingent liabilities against the legal adviser’s response (ISA 501).'],
      'A note that is numerically correct can still mislead if it omits material terms.']
  ];
  const byKey = Object.fromEntries(ASSERTIONS.map(a => [a[0], a]));
  const nameOf = key => byKey[key][2];

  /* ---------- 2) Matrices: balances and transaction classes ---------- */
  // 2 = key (higher risk in many engagements), 1 = usually relevant, 0 = less common
  const BAL_COLS = ['exi', 'rno', 'cbl', 'ava', 'cla', 'pbl'];
  const BAL_ROWS = [
    ['ix-ca-01', 'Cash and cash equivalents', [2, 1, 1, 0, 1, 1], 'Existence, and restrictions on cash (pledged or held).'],
    ['ix-ca-02', 'Trade receivables', [2, 1, 1, 2, 1, 1], 'Existence, and valuation through expected credit losses.'],
    ['ix-ca-04', 'Inventory', [2, 1, 1, 2, 0, 1], 'Existence at the count, and net realisable value.'],
    ['ix-ca-05', 'Real-estate inventory and units under construction', [1, 2, 1, 2, 1, 1], 'Title deeds and sold units; cost to complete and NRV.'],
    ['ix-nca-01', 'Property, plant and equipment', [1, 1, 1, 2, 1, 0], 'Capitalisation, depreciation and impairment.'],
    ['ix-nca-02', 'Investment property', [1, 2, 1, 2, 1, 1], 'Ownership, and fair value or impairment.'],
    ['ix-cl-01', 'Trade payables', [0, 1, 2, 1, 0, 1], 'Completeness and unrecorded liabilities.'],
    ['ix-cl-06', 'Provisions', [1, 1, 2, 2, 0, 2], 'Completeness, measurement, and disclosure of contingent liabilities.'],
    ['ix-ncl-01', 'Loans and facilities', [0, 1, 2, 1, 2, 2], 'Completeness, current / non-current classification, and disclosure.'],
    ['ix-ca-09', 'Related-party balances', [1, 1, 2, 1, 1, 2], 'Identifying all parties, and disclosure under IAS 24.'],
    ['ix-cl-07', 'Zakat and income tax payable', [0, 1, 2, 2, 0, 1], 'Completeness of the base, accuracy of the computation, and assessments.']
  ];
  const TX_COLS = ['occ', 'ctx', 'acc', 'cut', 'clt', 'ptx'];
  const TX_ROWS = [
    ['ix-is-01', 'Revenue', [2, 1, 1, 2, 1, 1], 'The presumed fraud risk in revenue recognition (ISA 240): occurrence and cut-off.'],
    ['ix-is-03', 'Cost of revenue', [1, 2, 2, 2, 2, 0], 'Cost allocation, cut-off and classification.'],
    ['ix-is-05', 'General and administrative expenses', [2, 1, 1, 2, 2, 0], 'Fictitious or personal expenses, and year-end accruals.'],
    ['ix-is-08', 'Finance costs', [1, 2, 2, 1, 2, 1], 'Effective interest, and capitalisation versus expense.']
  ];

  /* ---------- 3) Procedure → assertion (and what it does NOT prove) ---------- */
  const PROCS = [
    ['Customer balance confirmations (ISA 505)', ['exi', 'rno'], 'Collectability (valuation) and completeness of receivables.'],
    ['Receipts after the year end', ['exi', 'ava'], 'They do not cover balances that remain uncollected — those need alternative procedures.'],
    ['Count attendance: from the floor to the count sheets', ['cbl'], 'Ownership (consignment goods) and net realisable value.'],
    ['Count attendance: from the count sheets to the floor', ['exi'], 'Completeness and ownership.'],
    ['Search for unrecorded liabilities (subsequent payments)', ['cbl'], 'The existence of liabilities that are recorded.'],
    ['Reconciliation of supplier statements', ['cbl', 'ava'], 'Suppliers who never sent statements.'],
    ['Cut-off inspection around the year end (delivery and goods-received notes)', ['cut'], 'Whether the transaction itself occurred, or the accuracy of its price.'],
    ['Inspection of title deeds and the property register', ['rno'], 'Fair value or net realisable value.'],
    ['Physical inspection of fixed assets selected from the register', ['exi'], 'Ownership, valuation and completeness.'],
    ['Recalculation of depreciation', ['ava'], 'The existence of the asset, or the appropriateness of its useful life without further evaluation.'],
    ['Bank confirmations (balances, facilities and guarantees)', ['exi', 'rno', 'cbl'], 'Current / non-current classification under the loan terms.'],
    ['Board minutes and the legal adviser’s response (ISA 501)', ['cbl', 'pbl'], 'Reliable measurement of the provision amount.'],
    ['Disclosure checklist and agreement of the notes', ['pbl', 'ptx'], 'The correctness of the underlying figures themselves.']
  ];

  /* ---------- 4) Drill: which assertion? ---------- */
  // [scenario, correct key, [option keys], explanation]
  const QUIZ = [
    ['You selected a sample of sales entries from the general ledger and agreed them to customer orders and signed delivery notes.', 'occ', ['occ', 'ctx', 'cut', 'rno'],
      'Moving from the records to the documents tests whether what was recorded actually happened: occurrence.'],
    ['You selected a sample of delivery notes from the warehouse log and traced them to the sales invoices recorded in the ledger.', 'ctx', ['occ', 'ctx', 'acc', 'clt'],
      'Moving from the documents to the records exposes what was never recorded: completeness.'],
    ['You inspected delivery notes for the last five days before the year end and the first five days after it, and checked the year in which each invoice was recorded.', 'cut', ['cut', 'occ', 'ctx', 'ptx'],
      'The question here is the correct period of recording: cut-off.'],
    ['You sent positive confirmations to a sample of customers for their balances at the year end.', 'exi', ['exi', 'ava', 'cbl', 'cla'],
      'A confirmation is external evidence that the balance exists. It does not prove collectability.'],
    ['You reviewed the receivables ageing and subsequent receipts to evaluate the adequacy of the expected credit loss allowance.', 'ava', ['ava', 'exi', 'rno', 'pbl'],
      'The allowance is a valuation adjustment to the balance: accuracy, valuation and allocation.'],
    ['You inspected the title deeds of land classified as real-estate inventory and confirmed the land is registered in the company’s name and is not pledged.', 'rno', ['rno', 'exi', 'ava', 'cla'],
      'Ownership and pledges are a rights and obligations question. The existence of the land alone is not enough.'],
    ['You inspected payments made in the two months after the year end and checked that amounts relating to the year ended were recorded as liabilities.', 'cbl', ['cbl', 'exi', 'cut', 'ava'],
      'The search for unrecorded liabilities tests the completeness of payables.'],
    ['You reviewed loan agreements for covenant breaches at the reporting date that affect the current portion.', 'cla', ['cla', 'exi', 'cbl', 'acc'],
      'The question is current versus non-current: classification, with an effect on presentation and disclosure.'],
    ['You scanned the repairs and maintenance account for items that should have been capitalised within property, plant and equipment.', 'clt', ['clt', 'occ', 'acc', 'cut'],
      'The transaction happened; the question is the correct account: classification.'],
    ['You compared the related-party note with the list of parties and board minutes, and confirmed the nature of the relationships is clearly described.', 'pbl', ['pbl', 'cbl', 'exi', 'ava'],
      'The sufficiency and clarity of disclosure: presentation. (The completeness of the party list itself is tested by other procedures.)']
  ];

  /* ---------- 5) Drill: direction of testing ---------- */
  // [step, correct direction ('v' vouch | 't' trace), assertion key, explanation]
  const DIRECTION = [
    ['From the fixed asset register to physical inspection of the asset on site.', 'v', 'exi', 'From the record to the asset: does what is recorded exist?'],
    ['From an asset you can see on the factory floor to looking for it in the asset register.', 't', 'cbl', 'From reality to the record: is everything that exists recorded?'],
    ['From purchase entries in the ledger to the supplier invoice and goods-received note.', 'v', 'occ', 'From the records to the documents: did the recorded purchases occur?'],
    ['From goods-received notes before the year end to the payables balances.', 't', 'cbl', 'From the document to the record: were all receipts recorded as liabilities? (Cut-off goes with it.)'],
    ['From the inventory count sheets to a physical count of the items.', 'v', 'exi', 'From the list to the floor: do the listed items exist?'],
    ['From the payroll listing to employee files and attendance records.', 'v', 'occ', 'From the record to the documents: ghost employees (occurrence).']
  ];

  /* ---------- 6) Common mistakes ---------- */
  const MISTAKES = [
    ['A confirmation is not evidence of collection', 'A confirmation supports existence. Collectability (valuation) needs subsequent receipts and an ageing analysis.'],
    ['Completeness is not tested from the ledger', 'A sample from the ledger cannot reveal what was never recorded. Start from an independent source: delivery notes, subsequent payments, supplier statements.'],
    ['The count does not prove ownership', 'Consignment goods held by the entity exist but are not owned. Inspect the contracts and documents.'],
    ['Not every assertion matters for every item', 'ISA 315 requires you to identify the relevant assertions: an assertion is relevant when there is an identified risk of material misstatement in relation to it. Focus your procedures there.'],
    ['Cut-off is not occurrence', 'A genuine transaction recorded in the wrong year is a cut-off problem. A fictitious transaction is an occurrence problem.'],
    ['Presentation is part of every category', 'After ISA 315 (Revised 2019), presentation and disclosure are no longer a separate third category. Example: classifying a loan as current because of covenants (IAS 1).']
  ];

  const DIR_LABEL = { v: 'From the records to the document / asset (Vouching)', t: 'From the document / asset to the records (Tracing)' };
  const DOT = ['<span class="as-dot as-dot-0" title="Less common">·</span>', '<span class="as-dot as-dot-1" title="Usually relevant">○</span>', '<span class="as-dot as-dot-2" title="Higher risk in many engagements">●</span>'];

  Academy.register({
    id,
    title,
    label: 'Assertions',
    description: 'Link every misstatement risk to the assertion it touches, then choose the procedure that actually produces evidence on it. Built on the ISA 315 (Revised 2019) categories, with an item matrix and interactive drills.',
    keywords: 'assertions relevant assertions occurrence completeness accuracy cut-off classification presentation existence rights and obligations accuracy valuation and allocation vouching tracing ISA 315 ISA 330',
    links: [
      { title: 'What are assertions? The two ISA 315 (Revised 2019) categories', anchor: 'as-what', tag: 'risk', text: 'Assertions for classes of transactions and for account balances, presentation within each category, and relevant assertions.' },
      ...ASSERTIONS.map(a => ({ title: 'Assertion: ' + a[2] + ' — ' + a[3], anchor: 'as-' + a[0], tag: 'risk', text: a[4], keywords: a[3] })),
      { title: 'Direction of testing: vouching and tracing', anchor: 'as-direction', tag: 'procedure', text: 'From the records to the documents for occurrence and existence; from the documents to the records for completeness.' },
      { title: 'Assertion matrix for the main items', anchor: 'as-matrix', tag: 'risk', text: 'The assertions that are usually highest-risk for each item, with a link to its item-examination card.' },
      { title: 'Procedure and assertion: what it proves and what it does not', anchor: 'as-procedures', tag: 'procedure', text: 'Confirmations, counts, cut-off, subsequent payments, title deeds and bank confirmations.' },
      { title: 'Drill: which assertion does this procedure test?', anchor: 'as-quiz', tag: 'question', text: 'Ten situations from audit files, with an explanation for every answer.' },
      { title: 'Drill: direction of testing', anchor: 'as-dir-drill', tag: 'question', text: 'Identify the direction and the assertion for six examination steps.' }
    ],
    onAnchor(key) {
      const el = key && document.getElementById(key);
      if (el && el.tagName === 'DETAILS') el.open = true;
    },
    render(root, api) {
      const e = api.escape;
      const jump = (key, label) => `<a href="${api.href(id, key)}">${label}</a>`;
      const ix = (anchor, label) => `<a href="${api.href('itemexam', anchor)}">${e(label)}</a>`;

      const card = a => {
        const [key, , ar, en, meaning, question, direction, procs, trap] = a;
        return `
        <details class="as-card" id="as-${key}">
          <summary><span><strong>${e(ar)}</strong><small lang="en" dir="ltr">${e(en)}</small></span></summary>
          <div class="as-card-body">
            <p>${e(meaning)}</p>
            <p><b>The auditor’s question:</b> ${e(question)}</p>
            <p><b>Direction:</b> ${e(direction)}</p>
            <h4>Typical procedures</h4>
            <ul>${procs.map(p => `<li>${e(p)}</li>`).join('')}</ul>
            <p class="as-trap"><b>Watch out:</b> ${e(trap)}</p>
          </div>
        </details>`;
      };

      const matrix = (cols, rows, caption) => `
        <div class="table-wrap as-table-wrap">
          <table class="as-matrix">
            <caption>${e(caption)}</caption>
            <thead><tr><th scope="col">Item</th>${cols.map(k => `<th scope="col">${e(nameOf(k))}</th>`).join('')}<th scope="col">Focus</th></tr></thead>
            <tbody>${rows.map(([anchor, label, marks, focus]) => `
              <tr><th scope="row">${ix(anchor, label)}</th>${marks.map(m => `<td>${DOT[m]}</td>`).join('')}<td>${e(focus)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>`;

      root.innerHTML = `
        <div class="assertions-module">
          <nav class="as-page-nav" aria-label="Sections of the assertions lesson">
            ${jump('as-what', 'What are assertions?')} ${jump('as-list', 'The twelve assertions')} ${jump('as-direction', 'Direction of testing')} ${jump('as-matrix', 'Item matrix')} ${jump('as-procedures', 'Procedure and assertion')} ${jump('as-quiz', 'Drill')} ${jump('as-mistakes', 'Common mistakes')}
          </nav>

          <section class="as-section" id="as-what">
            <h2>What are assertions?</h2>
            <p>Assertions are what management asserts, explicitly or implicitly, about recognition, measurement, presentation and disclosure when it states that the financial statements are prepared in accordance with the applicable framework. The auditor uses them to identify the kinds of misstatement that could occur, and then designs the procedure that produces evidence on the assertion at risk.</p>
            <div class="as-concepts">
              <article><h3>Assertions for classes of transactions and events</h3><p>For the period: occurrence, completeness, accuracy, cut-off, classification, presentation.</p><p class="as-muted">Examples: revenue, purchases, payroll.</p></article>
              <article><h3>Assertions for period-end account balances</h3><p>Existence, rights and obligations, completeness, accuracy, valuation and allocation, classification, presentation.</p><p class="as-muted">Examples: receivables, inventory, loans.</p></article>
              <article><h3>Relevant assertions</h3><p>An assertion is relevant when there is an identified risk of material misstatement in relation to it. Do not test every assertion to the same depth — link the procedure to the risk.</p></article>
            </div>
            <p class="as-note"><b>Note for students:</b> the previous version of ISA 315 separated “presentation and disclosure” into a third category. In ISA 315 (Revised 2019), presentation and disclosure form part of both categories.</p>
          </section>

          <section class="as-section" id="as-list">
            <h2>The twelve assertions</h2>
            <div class="as-grid">
              <div><h3>Classes of transactions and events</h3>${ASSERTIONS.filter(a => a[1] === 'tx').map(card).join('')}</div>
              <div><h3>Period-end account balances</h3>${ASSERTIONS.filter(a => a[1] === 'bal').map(card).join('')}</div>
            </div>
          </section>

          <section class="as-section" id="as-direction">
            <h2>Direction of testing: where do you draw the sample from?</h2>
            <div class="as-direction">
              <div class="as-dir-box"><h3>From the records to the documents <small lang="en" dir="ltr">Vouching</small></h3><p>You draw the sample from the ledger or the register, and look for the document or the asset.</p><p><b>Tests:</b> occurrence and existence (overstatement risk).</p></div>
              <div class="as-dir-arrow" aria-hidden="true">⇄</div>
              <div class="as-dir-box"><h3>From the documents to the records <small lang="en" dir="ltr">Tracing</small></h3><p>You draw the sample from an independent source (delivery notes, subsequent payments, assets on site), and look for it in the ledger.</p><p><b>Tests:</b> completeness (omission risk).</p></div>
            </div>
            <p class="as-muted">Quick rule: ask “where did the sample start?” before you ask “which assertion?”.</p>
          </section>

          <section class="as-section" id="as-matrix">
            <h2>Assertion matrix for the main items</h2>
            <p class="as-muted">Teaching guidance on what is usually highest-risk. On every engagement, identify the relevant assertions based on your own risk assessment. Click an item name to open its examination card.</p>
            <p class="as-legend">${DOT[2]} Higher risk in many engagements · ${DOT[1]} Usually relevant · ${DOT[0]} Less common</p>
            ${matrix(BAL_COLS, BAL_ROWS, 'Statement of financial position balances')}
            ${matrix(TX_COLS, TX_ROWS, 'Classes of transactions in the income statement')}
          </section>

          <section class="as-section" id="as-procedures">
            <h2>Procedure and assertion: what it proves and what it does not</h2>
            <div class="table-wrap as-table-wrap">
              <table class="as-proc">
                <thead><tr><th scope="col">Procedure</th><th scope="col">Provides evidence on</th><th scope="col">Does not prove on its own</th></tr></thead>
                <tbody>${PROCS.map(([proc, keys, not]) => `<tr><th scope="row">${e(proc)}</th><td>${keys.map(k => `<span class="pill">${e(nameOf(k))}</span>`).join(' ')}</td><td>${e(not)}</td></tr>`).join('')}</tbody>
              </table>
            </div>
          </section>

          <section class="as-section" id="as-quiz">
            <h2>Drill: which assertion does this procedure test?</h2>
            <form class="as-quiz-form">
              ${QUIZ.map(([q, , opts], i) => `
                <fieldset class="as-q">
                  <legend><span class="as-qn">${i + 1}</span> ${e(q)}</legend>
                  <div class="as-opts">${opts.map(k => `<label><input type="radio" name="as-q-${i}" value="${k}" required> ${e(nameOf(k))}</label>`).join('')}</div>
                  <p class="as-fb" id="as-q-fb-${i}" role="status" hidden></p>
                </fieldset>`).join('')}
              <div class="as-actions"><button type="submit" class="button primary">Check my answers</button><button type="reset" class="button">Restart the drill</button></div>
              <p class="as-score" id="as-q-score" role="status" hidden></p>
            </form>
          </section>

          <section class="as-section" id="as-dir-drill">
            <h2>Drill: direction of testing</h2>
            <form class="as-dir-form">
              ${DIRECTION.map(([step], i) => `
                <fieldset class="as-q">
                  <legend><span class="as-qn">${i + 1}</span> ${e(step)}</legend>
                  <div class="as-opts">${Object.entries(DIR_LABEL).map(([k, l]) => `<label><input type="radio" name="as-d-${i}" value="${k}" required> ${e(l)}</label>`).join('')}</div>
                  <p class="as-fb" id="as-d-fb-${i}" role="status" hidden></p>
                </fieldset>`).join('')}
              <div class="as-actions"><button type="submit" class="button primary">Check</button><button type="reset" class="button">Restart</button></div>
              <p class="as-score" id="as-d-score" role="status" hidden></p>
            </form>
          </section>

          <section class="as-section" id="as-mistakes">
            <h2>Common mistakes in working papers and exams</h2>
            <div class="as-mistakes">${MISTAKES.map(([h, t]) => `<article><h3>${e(h)}</h3><p>${e(t)}</p></article>`).join('')}</div>
          </section>

          <section class="as-section" id="as-refs">
            <h2>References</h2>
            <ul class="as-refs">
              <li><bdi>ISA 315 (Revised 2019)</bdi> — the definition of assertions and relevant assertions, and the two assertion categories in the application material.</li>
              <li><bdi>ISA 330</bdi> — designing procedures in response to assessed risks at the assertion level, and substantive procedures for each material class of transactions, balance and disclosure.</li>
              <li><bdi>ISA 500</bdi> — sufficient appropriate audit evidence, <bdi>ISA 505</bdi> external confirmations, and <bdi>ISA 501</bdi> inventory and litigation.</li>
              <li><bdi>ISA 240</bdi> — the presumed fraud risk in revenue recognition.</li>
              <li>ACCA — <a href="https://www.accaglobal.com/us/en/student/exam-support-resources/fundamentals-exams-study-resources/f8/technical-articles/assertions.html" target="_blank" rel="noopener">Assertions article (AA)</a></li>
              <li>Inside the Academy: ${jump('standards', 'The full standards')} · <a href="${api.href('itemexam')}">Item examination</a> · <a href="${api.href('map')}">Risk map</a></li>
            </ul>
          </section>
        </div>`;

      /* ---- interactions ---- */
      const grade = (form, items, prefix, scoreId, check) => {
        const score = root.querySelector('#' + scoreId);
        form.addEventListener('change', () => { score.hidden = true; });
        form.addEventListener('reset', () => {
          root.querySelectorAll(`[id^="${prefix}"]`).forEach(fb => { fb.hidden = true; fb.textContent = ''; });
          score.hidden = true;
        });
        form.addEventListener('submit', ev => {
          ev.preventDefault();
          const data = new FormData(form);
          let ok = 0;
          items.forEach((item, i) => {
            const picked = data.get(form.dataset.name + i);
            const [right, text] = check(item, picked);
            if (right) ok += 1;
            const fb = root.querySelector('#' + prefix + i);
            fb.dataset.result = right ? 'correct' : 'review';
            fb.textContent = (right ? 'Correct. ' : 'Review it. ') + text;
            fb.hidden = false;
          });
          score.dataset.result = ok === items.length ? 'correct' : 'review';
          score.textContent = `Your score: ${ok} of ${items.length}` + (ok === items.length ? ' — excellent.' : ' — read the explanations, then try again.');
          score.hidden = false;
        });
      };

      const quizForm = root.querySelector('.as-quiz-form');
      quizForm.dataset.name = 'as-q-';
      grade(quizForm, QUIZ, 'as-q-fb-', 'as-q-score', ([, answer, , why], picked) =>
        [picked === answer, `The answer: ${nameOf(answer)}. ${why}`]);

      const dirForm = root.querySelector('.as-dir-form');
      dirForm.dataset.name = 'as-d-';
      grade(dirForm, DIRECTION, 'as-d-fb-', 'as-d-score', ([, dir, key, why], picked) =>
        [picked === dir, `${DIR_LABEL[dir]} → ${nameOf(key)}. ${why}`]);
    }
  });
})();
