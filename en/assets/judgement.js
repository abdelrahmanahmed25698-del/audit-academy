/* judgement.js — "Senior Judgement Assessments". Original content written for the Academy. */
(() => {
  "use strict";
  Academy.register({
    id: "judgement",
    label: "Judgement Assessments",
    title: "Senior Judgement Assessments",
    description: "Three senior-level audit judgement cases — revenue evidence, an estimates case with management bias indicators, and a file review — each with a model answer and marking guide revealed after your attempt.",
    keywords: "audit judgement, professional judgement cases, senior auditor assessments, revenue evidence case, ECL estimate case, file review case, model answers",
    links: [["learn","Learning Paths"],["revenuedesk","Revenue Evidence Lab"],["reviewroom","File Review Room"]],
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
</style>` + `<p>These three assessments are built for experienced auditors. Each case gives you evidence that does not all point the same way. For every case, commit to four things <em>before</em> you open the model answer: <strong>(1)</strong> your conclusion, <strong>(2)</strong> the decisive evidence, <strong>(3)</strong> the contrary evidence you had to weigh, and <strong>(4)</strong> what additional evidence would change your decision. The model answer unlocks once you have written your conclusion. All companies and figures are fictional.</p>
<article class="jd-case" id="jd-case-1">
<p class="jd-tag">Case 1 · Revenue evidence</p>
<h3>The December invoice and the January delivery</h3>
<p><strong>Ufuq Distribution Company</strong> (fictional), a Riyadh distributor of home appliances, recorded a sale of SAR 480,000 to a retail chain on 29 December 2026. The evidence on the file:</p>
<ul>
<li>The sales invoice is dated 29 December 2026; the amount recorded is SAR 480,000 plus VAT, and the customer's account was debited the same day.</li>
<li>The delivery note, signed by the customer's warehouse, is dated <strong>2 January 2027</strong>.</li>
<li>Ufuq's own dispatch log shows the goods left its warehouse on 2 January 2027.</li>
<li>The contract states that control of the goods passes to the customer <strong>on delivery to the customer's warehouse</strong>.</li>
<li>The customer paid SAR 552,000 (the invoice total including VAT) on 20 January 2027, without deduction or complaint.</li>
</ul>
<h4>Your task</h4>
<div class="jd-fields">
<label>1 · Your conclusion<textarea data-jd-conclusion="1" rows="3" placeholder="Does the SAR 480,000 belong in 2026 revenue? State your conclusion and the adjustment, if any."></textarea></label>
<label>2 · The decisive evidence<textarea data-jd="1" rows="3" placeholder="Which evidence settles the question, and why?"></textarea></label>
<label>3 · The contrary evidence<textarea data-jd="1" rows="3" placeholder="Which evidence points the other way, and how much weight does it carry?"></textarea></label>
<label>4 · What would change your decision<textarea data-jd="1" rows="3" placeholder="What additional evidence, if it existed, would make you conclude differently?"></textarea></label>
</div>
<details class="jd-model" data-jd-model="1"><summary>Model answer and marking guide — reveal after your attempt</summary>
<div class="jd-model-body">
<p><strong>Model conclusion.</strong> The sale does not belong in 2026. Control passed on delivery, and delivery happened on 2 January 2027, so the SAR 480,000 (and the related receivable and output VAT timing) must be reversed out of 2026: an occurrence and cut-off misstatement.</p>
<p><strong>Decisive evidence.</strong> The contract term (control passes on delivery) read together with two independent records of the delivery date — the customer-signed delivery note and Ufuq's own dispatch log, both 2 January. The invoice date cannot override the contract's transfer term.</p>
<p><strong>Contrary evidence.</strong> The invoice was issued in December and the customer paid in full without complaint. That evidence proves a genuine sale existed and was settled — but it speaks to the existence of the transaction, not to the period in which control transferred. Payment in January is fully consistent with a January sale.</p>
<p><strong>What would change the decision.</strong> Evidence that control passed in December despite physical delivery in January — for example a signed December goods-received note, or a contract amendment transferring risk and control on invoicing together with proof the goods were identified and set aside for this customer in December. Note that such evidence would also have to explain away the dispatch log.</p>
<p><strong>Marking guide.</strong> Full credit: conclusion to reverse, decisive evidence identified as the contract term plus the two delivery records, payment treated as neutral on timing. Partial credit: correct conclusion but reasoning rests on the invoice date alone, or the payment is treated as evidence for 2026. Not yet: concluding the sale stands in 2026 because it was invoiced and paid.</p>
</div></details>
<p class="jd-hint" data-jd-hint="1" hidden>Write your conclusion first — the model answer unlocks once you have committed to a decision.</p>
</article>
<article class="jd-case" id="jd-case-2">
<p class="jd-tag">Case 2 · Estimates and management bias</p>
<h3>The flat two per cent</h3>
<p><strong>Rakaez Supply Company</strong> (fictional), a Saudi supplier to contractors, has trade receivables of SAR 12.4 million at 31 December 2026. Management measures expected credit losses with a single flat rate of 2% on all balances — an allowance of SAR 248,000 — explaining that "no customer has ever defaulted". The evidence on the file:</p>
<ul>
<li>One contractor customer owes SAR 3.1 million, all of it more than 180 days past due, and has formally disputed the balance, alleging defective materials.</li>
<li>The flat 2% is applied to that balance as well; no individual assessment has been performed.</li>
<li>Management's annual bonus is linked to reported profit. Last year, a specific allowance raised against a different customer was released two weeks before the year end; that customer later paid only part of the balance.</li>
<li>After the year end, the disputing customer stopped paying altogether and instructed lawyers.</li>
<li>During 2026 the customer had made regular part-payments until October.</li>
</ul>
<h4>Your task</h4>
<div class="jd-fields">
<label>1 · Your conclusion<textarea data-jd-conclusion="2" rows="3" placeholder="Is the SAR 248,000 allowance supportable? State your conclusion and the direction and rough size of any adjustment."></textarea></label>
<label>2 · The decisive evidence<textarea data-jd="2" rows="3" placeholder="Which evidence settles the question, and why?"></textarea></label>
<label>3 · The contrary evidence<textarea data-jd="2" rows="3" placeholder="Which evidence supports management's position, and how much weight does it carry?"></textarea></label>
<label>4 · What would change your decision<textarea data-jd="2" rows="3" placeholder="What additional evidence, if it existed, would make you accept the allowance?"></textarea></label>
</div>
<details class="jd-model" data-jd-model="2"><summary>Model answer and marking guide — reveal after your attempt</summary>
<div class="jd-model-body">
<p><strong>Model conclusion.</strong> The allowance is materially understated. A balance that is disputed, 180+ days past due and now the subject of legal action cannot be carried at a portfolio rate of 2%; it requires individual assessment. If recovery of about 40% is realistic, the allowance on this one balance alone is about SAR 1.86 million (SAR 3.1m × 60%) — against SAR 62,000 provided on it at 2% — before considering the rest of the portfolio. The pattern of the prior-year release, next to a profit-linked bonus, is an indicator of possible management bias that raises the assessed risk for the estimate as a whole.</p>
<p><strong>Decisive evidence.</strong> The dispute correspondence and the post-year-end cessation of payment and instruction of lawyers: objective evidence, specific to this balance, that credit risk has increased significantly and that a flat portfolio rate cannot capture it.</p>
<p><strong>Contrary evidence.</strong> The absence of historical defaults and the part-payments made until October support management's general optimism about the portfolio. They carry little weight for this balance: a clean history does not answer a live dispute, and payments stopped precisely when the dispute escalated.</p>
<p><strong>What would change the decision.</strong> A signed settlement agreement with a payment schedule the customer is actually meeting after the year end; an enforceable bank guarantee or collateral covering the balance; or legal advice that the defect claim is without merit combined with resumed payments. Any of these would support a lower individual allowance — though the flat-rate method would still need to go.</p>
<p><strong>Marking guide.</strong> Full credit: rejects the flat rate for the disputed balance, quantifies an individual allowance in a sensible range, and identifies the bias indicators. Partial credit: concludes the allowance is understated but without quantification, or quantifies but misses the bias pattern. Not yet: accepts the 2% because "no customer has ever defaulted".</p>
</div></details>
<p class="jd-hint" data-jd-hint="2" hidden>Write your conclusion first — the model answer unlocks once you have committed to a decision.</p>
</article>
<article class="jd-case" id="jd-case-3">
<p class="jd-tag">Case 3 · File review</p>
<h3>The conclusion the file does not carry</h3>
<p>You are reviewing the inventory workpaper of <strong>a fictional Saudi manufacturer</strong> with warehouses in Riyadh and Jeddah. The workpaper concludes: <em>"We attended the inventory count on 31 December 2026. Count sheets were agreed to the final inventory listing without exception. Existence of inventory is confirmed."</em> The file contains:</p>
<ul>
<li>A count attendance memo — for the <strong>Riyadh</strong> warehouse only, signed by the audit senior.</li>
<li>A note that the Jeddah count was attended by the client's internal audit team; their summary report is on file. No evaluation of internal audit's competence, objectivity or work is documented.</li>
<li>Count sheets in the file cover raw materials. Finished goods — about a third of the inventory balance — have no count sheets on file.</li>
<li>No record of two-way testing (from the floor to the sheets, or from the sheets to the floor) at either location.</li>
<li>The final inventory listing is agreed, in the workpaper, to the count sheets that are on file, with no exceptions noted.</li>
</ul>
<h4>Your task</h4>
<div class="jd-fields">
<label>1 · Your conclusion<textarea data-jd-conclusion="3" rows="3" placeholder="As reviewer: does the conclusion stand? State your review decision and what must happen next."></textarea></label>
<label>2 · The decisive evidence<textarea data-jd="3" rows="3" placeholder="Which gap in the file is decisive, and why?"></textarea></label>
<label>3 · The contrary evidence<textarea data-jd="3" rows="3" placeholder="What in the file does support the work, and how far does it go?"></textarea></label>
<label>4 · What would change your decision<textarea data-jd="3" rows="3" placeholder="What additional evidence in the file would let the conclusion stand?"></textarea></label>
</div>
<details class="jd-model" data-jd-model="3"><summary>Model answer and marking guide — reveal after your attempt</summary>
<div class="jd-model-body">
<p><strong>Model conclusion.</strong> The conclusion does not stand and the workpaper goes back with review notes. As written, it claims attendance and agreement for inventory as a whole; the file supports that claim for, at most, raw materials in Riyadh. Existence is not yet evidenced for Jeddah or for finished goods.</p>
<p><strong>Decisive evidence.</strong> The attendance memo covers Riyadh only, while the conclusion is unqualified. A conclusion wider than the evidence is the defect itself — everything else (missing finished-goods sheets, no two-way testing) widens the same gap.</p>
<p><strong>Contrary evidence.</strong> The listing was agreed to the count sheets on file without exception, and an internal audit summary for Jeddah exists. That work is real but narrow: agreement of a listing to sheets tests neither the existence of what was counted nor the completeness of the count, and internal audit's work cannot be used without the evaluation ISA 610 requires (competence, objectivity, systematic approach) and the auditor's own procedures on the areas covered.</p>
<p><strong>What would change the decision.</strong> An attendance memo (or equivalent direct evidence) for Jeddah; count sheets and two-way test records for finished goods; and, if internal audit's Jeddah work is to be used, a documented ISA 610 evaluation plus reperformance of a sample of their counts. With those on file, the conclusion could be re-drafted — scoped to what the evidence covers.</p>
<p><strong>Marking guide.</strong> Full credit: sends the workpaper back, identifies the scope gap between conclusion and evidence as the core defect, and addresses the internal audit reliance. Partial credit: identifies missing procedures but would let the conclusion stand once they are "noted". Not yet: clears the workpaper because the listing agreed without exception.</p>
</div></details>
<p class="jd-hint" data-jd-hint="3" hidden>Write your conclusion first — the model answer unlocks once you have committed to a decision.</p>
</article>
<p>When you have worked all three: the same discipline — conclusion first, decisive evidence named, contrary evidence weighed, and a stated condition for changing your mind — is what a reviewer looks for in every significant judgement on a live file.</p>`;
      root.querySelectorAll("details[data-jd-model]").forEach(d => {
        d.addEventListener("toggle", () => {
          if (!d.open) return;
          const n = d.getAttribute("data-jd-model");
          const ta = root.querySelector('textarea[data-jd-conclusion="' + n + '"]');
          const hint = root.querySelector('[data-jd-hint="' + n + '"]');
          if (ta && !ta.value.trim()) { d.open = false; if (hint) hint.hidden = false; ta.focus(); }
          else if (hint) hint.hidden = true;
        });
      });
    }
  });
})();
