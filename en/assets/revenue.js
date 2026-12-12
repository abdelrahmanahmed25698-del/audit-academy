(()=>{
"use strict";
const revenueFiles = [
  {
    id:'R01', title:'Equipment in transit', amount:120000, booked:120000,
    docs:[
      ['INV-41','Sales invoice','29 December 2026','SAR 120,000 for a batch of equipment. The full amount was recorded in December revenue.'],
      ['PO-18','Purchase order terms','12 November 2026','Control transfers when the equipment is received at the customer\'s warehouse. There is no installation service or other performance obligation.'],
      ['POD-41','Delivery receipt','3 January 2027','The customer\'s warehouse keeper confirmed receipt of the equipment in full on this date. The shipment left the seller\'s warehouse on 30 December.']
    ],
    decision:'adjust', delta:-120000, proof:'POD-41', proof2:'PO-18',
    reason:'The receipt fixes the date control transferred under the delivery term in PO-18. Revenue earned on this transaction in December is nil. Reduce revenue by SAR 120,000, and address cost of sales and inventory in a separate test.',
    trap:'The invoice proves billing. The customer\'s receipt date is the event the contract requires.',
  },
  {
    id:'R02', title:'Supply delivered in December, invoiced in January', amount:84000, booked:0,
    docs:[
      ['PO-32','Approved purchase order','8 December 2026','Fixed price of SAR 84,000. Supply is complete when the customer takes delivery, and the consideration is due after that with no additional performance condition.'],
      ['POD-57','Customer delivery note','30 December 2026','The customer signed for receipt of all items matching purchase order PO-32.'],
      ['GL-57','Subsequent entry listing','5 January 2027','The invoice for SAR 84,000 was recorded in January revenue. A search of the December ledger and accrual entries found no entry for the same supply.']
    ],
    decision:'adjust', delta:84000, proof:'POD-57', proof2:'GL-57',
    reason:'The 30 December delivery note proves the supply condition was met, and the ledger listing shows there is no December entry. Increase December revenue by SAR 84,000, and clear the subsequent billing to avoid duplicating the revenue.',
    trap:'Tracing December delivery documents to the ledger uncovers sales that belong to the year but were not recorded in it.',
  },
  {
    id:'R03', title:'Advance on a supply contract', amount:60000, booked:60000,
    docs:[
      ['BNK-09','Transfer notice','22 December 2026','The company received SAR 60,000 from the customer. The transfer description reads "Advance on supply".'],
      ['GL-09','Bank entry','22 December 2026','Dr Bank 60,000 / Cr Supply revenue 60,000.'],
      ['CTR-09','Contract and performance log','31 December 2026','A contract in force for SAR 300,000. The advance is 20% and is deducted from the final invoice. Control transfers on delivery. The performance log up to the close confirms that no goods or services had been delivered.']
    ],
    decision:'adjust', delta:-60000, proof:'CTR-09',
    reason:'The collection is genuine, and the supply obligation remains outstanding in full. The proposed December entry is Dr Revenue 60,000 / Cr Contract liability 60,000. The bank balance is correct.',
    trap:'Confirming the transfer addresses the existence of the cash. The contract terms and the state of performance are the basis for judging the revenue.',
  },
  {
    id:'R04', title:'Replacement invoice for the same supply', amount:35000, booked:35000,
    docs:[
      ['INV-76','Original invoice','28 December 2026','Invoice for SAR 35,000. The customer later objected to the purchase order number printed on it.'],
      ['CN-04','Credit note','4 January 2027','Formal cancellation of invoice INV-76 and cross-reference to the replacement invoice INV-82.'],
      ['REC-76','Delivery and entries reconciliation','6 January 2027','The contract transfers control on receipt. The customer signed for delivery on 28 December. In January the note was recorded as a negative 35,000 and the replacement invoice as SAR 35,000 for the same goods and price. The customer confirmed there was no return or discount.']
    ],
    decision:'keep', delta:0, proof:'REC-76',
    reason:'Delivery took place in December. The January negative and positive entries offset each other in full, and the change relates only to the billing reference. Correct December revenue is 35,000, and the adjustment effect is nil.',
    trap:'A credit note is a starting point for the examination. Trace the replacement invoice, the delivery and any returns before determining the effect.',
  },
  {
    id:'R05', title:'Technical acceptance outstanding', amount:45000, booked:45000,
    docs:[
      ['INV-93','Revenue entry','31 December 2026','SAR 45,000 was recorded in December revenue. The invoice bears the seller\'s signature only.'],
      ['CTR-93','Acceptance clause','10 December 2026','Transfer of control depends on passing a substantive performance test at the customer. The seller cannot independently demonstrate that the test specifications have been met.'],
      ['LOG-93','Acceptance document follow-up log','7 January 2027','The dated test report and its result are not available in the file. A request was sent to the customer and no reply had been received by the date the log was reviewed.']
    ],
    decision:'open', delta:null, proof:'LOG-93',
    reason:'The missing result leaves the date control transferred unresolved. Request a dated test report or direct confirmation supported by appropriate evidence. SAR 45,000 is exposed to examination and stays outside the total of determined differences until the facts are clear.',
    trap:'An open value differs from a nil adjustment. Nil expresses a judgement settled by the evidence.',
  },
  {
    id:'R06', title:'Construction contract recognised over time — uninstalled materials', amount:600000, booked:322500,
    docs:[
      ['CTR-31','Contract terms','2 December 2026','Fixed-price construction contract for SAR 600,000. The asset is created on the customer\'s site and the customer controls it as it is created, so revenue is recognised over time using the cost-to-cost method.'],
      ['CST-31','Schedule of costs incurred','31 December 2026','Costs incurred of SAR 430,000, including SAR 30,000 of materials delivered to site but not yet installed. Total expected cost is SAR 800,000. The company recorded revenue at 430,000 ÷ 800,000.'],
      ['STO-31','Site count record','31 December 2026','The SAR 30,000 of materials were still stored on site and had not entered the works performed by the close.']
    ],
    decision:'adjust', delta:-22500, proof:'CST-31',
    reason:'The materials are stored on site and not yet incorporated into the works, so they do not depict progress (IFRS 15.B19); recognising revenue at cost under B19(b) is also unavailable, because the good being not distinct is a precondition for B19(b) under (b)(i), not a reason it fails, and their cost (SAR 30,000 — 3.75% of total expected cost) is not significant, failing condition (b)(iii). They are excluded from the measure of progress, giving (430,000 − 30,000) ÷ 800,000 = 50%, and revenue earned of SAR 300,000. Reduce December revenue by SAR 22,500.',
    trap:'The cost-to-cost method measures progress towards satisfaction, not mere spending; materials stored on site have not yet transferred a benefit.',
  },
  {
    id:'R07', title:'Sale with a right of return', amount:100000, booked:100000,
    docs:[
      ['CTR-07','Terms of sale','15 December 2026','Sale of goods for SAR 100,000 with a full right of return within 30 days of delivery; control transferred to the buyer on delivery.'],
      ['HST-07','Historical returns record','31 December 2026','The historically stable return rate for this product is 15%, with no indications that the pattern has changed.'],
      ['GL-07','Sale entry','20 December 2026','The full SAR 100,000 was recorded as revenue with no estimate for returns.']
    ],
    decision:'adjust', delta:-15000, proof:'HST-07',
    reason:'Variable consideration is subject to the constraint in IFRS 15: revenue is recognised only for the amount for which it is highly probable that a significant reversal will not occur. Revenue earned is SAR 85,000, and a refund liability of SAR 15,000 is recognised for expected returns. Reduce December revenue by SAR 15,000.',
    trap:'A right of return does not prevent control from transferring, but it makes part of the consideration variable, which is not recognised until the uncertainty is resolved.',
  },
  {id:'R08',title:'December delivery, January e-invoice',amount:200000,booked:0,
    docs:[['GRN-118','Customer goods-received note','28 Dec','The customer signed for 200 units of insulation panels received into its Riyadh warehouse on 28 December 2026. The supply contract transfers control of the goods on delivery and customer acceptance.'],['EINV-2041','Fatoora e-invoice','4 Jan','Seller: the company (fictional VAT number 300123456700003). Buyer: a fictional Riyadh building-materials customer (fictional VAT number 310987654300003). 200 units of insulation panels × SAR 1,000 = SAR 200,000; VAT at 15% = SAR 30,000; total SAR 230,000. The invoice was issued and cleared through Fatoora on 4 January 2027.'],['GL-118','Ledger extract and VAT reconciliation','9 Jan','The sale was entered on 4 January 2027: Dr Receivables 230,000 / Cr Revenue 200,000 / Cr Output VAT 30,000. There is no December entry for this delivery. The December VAT return reports output VAT of SAR 486,000, compiled from invoices dated December; output VAT on December deliveries per the delivery log is SAR 516,000 — a difference of SAR 30,000.']],
    decision:'adjust',delta:200000,proof:'GRN-118',proof2:'GL-118',
    reason:'Three separate conclusions. (1) Revenue cut-off: control of the panels passed to the customer on delivery and acceptance on 28 December 2026, so the SAR 200,000 (excluding VAT) belongs in December revenue; as booked, December revenue is understated by SAR 200,000. (2) The e-invoice: its 4 January date and its Fatoora clearance prove that the company billed the sale in January — they do not move the supply, or the revenue, out of December. (3) The VAT difference: the SAR 30,000 gap is exactly the output VAT on this delivery (SAR 200,000 × 15%). The December return was compiled from invoice dates, but the supply took place in December, so December output VAT is understated by SAR 30,000 and the return needs amendment; the January filing must not claim the same output VAT a second time.',
    trap:'A cleared Fatoora e-invoice proves billing, not the period of supply: the delivery date fixes both the revenue period and the VAT period.',
  }
];
const stateKey = 'revenueEvidenceDesk';
const choices = {adjust:'Propose an adjustment', keep:'Balance is supported', open:'Request further evidence'};
/* Locale comes from core.js (Academy.l10n) so this tree cannot drift from the
   rest of the site; the fallback keeps the module usable standalone. */
const l10n = (typeof Academy !== 'undefined' && Academy.l10n) ||
  { number: (value, digits = 3) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: digits, numberingSystem: 'latn' }).format(value) };
const number = n => l10n.number(n, 3);
const signed = n => n === null ? 'Unresolved' : (n > 0 ? '+' : '') + number(n);
const parseAmount = text => {
  const raw = String(text ?? '').trim().replace(/[\u0660-\u0669]/g, d => '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)).replace(/−/g,'-');
  if (!/^[+-]?(?:\d+|\d{1,3}(?:[,\u066c]\d{3})+)$/.test(raw)) return null;
  const value = Number(raw.replace(/[,\u066c]/g,''));
  return Number.isSafeInteger(value) ? value : null;
};
function assess(file, item) {
  const decision = item.decision === file.decision;
  const amount = file.delta === null ? item.decision === 'open' && !item.amount : item.decision !== 'open' && parseAmount(item.amount) === file.delta;
  const proof = item.proof === file.proof && (!file.proof2 || item.proof2 === file.proof2);
  return {decision, amount, proof, pass:decision && amount && proof};
}
function sanitize(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const items = {};
  for (const file of revenueFiles) {
    const raw = value.items?.[file.id];
    if (!raw || typeof raw !== 'object') continue;
    const decision = Object.hasOwn(choices,raw.decision) ? raw.decision : '';
    items[file.id] = {decision, proof:file.docs.some(([id])=>id===raw.proof) ? raw.proof : '', proof2:file.proof2 && file.docs.some(([id])=>id===raw.proof2) ? raw.proof2 : '',
      amount:decision !== 'open' && typeof raw.amount==='string' ? raw.amount.slice(0,24) : '',
      note:typeof raw.note==='string' ? raw.note.slice(0,1800) : '', checked:raw.checked===true};
  }
  return {active:revenueFiles.some(f=>f.id===value.active) ? value.active : revenueFiles[0].id, items, summary:typeof value.summary==='string' ? value.summary.slice(0,2000) : '', exported:value.exported===true};
}
let jump;
Academy.register({
  id:'revenuedesk', label:'Revenue Evidence Lab', title:'Revenue Evidence Lab',
  description:'Test revenue cut-off, recognition over time and variable consideration across eight transactions at the 31 December 2026 close.',
  keywords:'revenue cut-off working papers contract liability advance payment credit note documents',
  links:revenueFiles.map(f=>({title:f.title,text:f.docs.map(d=>d.slice(0,2).join(' ')).join(' '),tag:'procedure',anchor:'rev-'+f.id})),
  backupState:{[stateKey]:sanitize}, onAnchor:anchor=>jump?.(anchor),
  render(root,api) {
    const state = sanitize(api.get(stateKey,null)) || {active:'R01',items:{}};
    const e = api.escape;
    const save = ()=>api.set(stateKey,state);
    const status = f => {
      const i=state.items[f.id];
      if (!i) return 'Not started';
      return i.checked ? (assess(f,i).pass ? 'Complete' : 'Needs review') : 'Draft';
    };
    const totals = () => {
      const passed = revenueFiles.filter(f=>status(f)==='Complete');
      const sum = passed.reduce((n,f)=>n+(f.delta??0),0);
      const pending = passed.filter(f=>f.delta===null).reduce((n,f)=>n+f.amount,0);
      return {count:passed.length,sum,pending};
    };
    root.innerHTML = `<div class="rd-intro"><div><strong>Revenue Examination Workbook</strong><p>A fictional supply company · Amounts in SAR before tax. Read the documents for each transaction and record its effect on December revenue.</p></div><a href="#revenuedesk/rev-summary" class="button">Working paper summary</a></div><div class="rd-layout"><nav class="rd-list" aria-label="Supply transactions"></nav><section class="rd-file" aria-label="Transaction file"></section></div><section class="panel stack" id="rev-summary" tabindex="-1"><h2>Working paper summary</h2><div class="rd-totals"></div><div class="table-scroll rd-register"></div><p class="muted">The totals cover the transactions whose examination is complete in this exercise. The export also includes drafts and answers under review.</p><label>Your summary as reviewer<textarea id="rev-summary-text" rows="3" maxlength="2000" placeholder="Summarise your decision and its basis in a short paragraph: the facts, the IFRS 15 reference, and the effect on December revenue."></textarea></label><div class="actions"><button class="button" data-export>Download the working paper (CSV)</button>${api.link('reviewroom','File Review Room')}</div></section><p class="muted">Exercise basis · ${api.source('IFRS Foundation — IFRS 15','https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/')}</p>`;
    const list = root.querySelector('.rd-list'), pane = root.querySelector('.rd-file');
    function summaries() {
      list.innerHTML = revenueFiles.map(f=>`<a href="#revenuedesk/rev-${f.id}" ${f.id===state.active?'aria-current="step"':''}><span dir="ltr">${f.id}</span><strong>${f.title}</strong><small>${status(f)}</small></a>`).join('');
      const t=totals();
      root.querySelector('.rd-totals').innerHTML = [[t.count+' / '+revenueFiles.length,'Transactions complete'],[signed(t.sum),'Net determined revenue adjustment'],[number(t.pending),'Value needing further evidence']].map(([v,l])=>`<div><b dir="ltr">${v}</b><span>${l}</span></div>`).join('');
      root.querySelector('.rd-register').innerHTML = '<div class="table-scroll" tabindex="0" role="region" aria-label="Revenue transaction register"><table><caption>Register of revenue transactions, exercise status and adjustments</caption><thead><tr><th scope="col">Transaction</th><th scope="col">Exercise status</th><th scope="col">Determined adjustment (SAR)</th></tr></thead><tbody>'+revenueFiles.map(f=>{
        const stage=status(f);
        return `<tr><th scope="row"><a href="#revenuedesk/rev-${f.id}">${f.id} · ${f.title}</a></th><td>${stage}</td><td>${stage==='Complete'?signed(f.delta):'—'}</td></tr>`;
      }).join('')+'</tbody></table></div>';
    }
    function feedback(f,i) {
      const target=pane.querySelector('[data-feedback]');
      if (!i.checked) {target.innerHTML='';return}
      const a=assess(f,i), next=revenueFiles[revenueFiles.indexOf(f)+1];
      target.innerHTML = `<div class="rd-response"><h3>${a.pass?'Examination of the transaction is complete':'Revisit the judgement on the transaction'}</h3><ul><li>Decision · ${a.decision?'Correct':'Revisit the control-transfer condition.'}</li><li>December effect · ${a.amount?'Correct':'Revisit the difference between revenue earned and revenue recorded, and the direction of the sign.'}</li><li>Evidence reference · ${a.proof?'Correct':'Identify the primary document'+(f.proof2?' and its corroborating document':'')+' that settles the fact or shows the missing evidence.'}</li></ul><details ${a.pass?'':'open'}><summary>Reviewer's conclusion and its basis</summary><p>${f.reason}</p><p>${f.trap}</p></details><a class="button" href="#revenuedesk/${next?'rev-'+next.id:'rev-summary'}">${next?'Next transaction →':'Review the working paper summary'}</a></div>`;
    }
    function draw(f) {
      const i=state.items[f.id] || {};
      pane.innerHTML=`<header id="rev-${f.id}" tabindex="-1"><div class="rd-ref" dir="ltr">${f.id} / FY 2026</div><h2>${f.title}</h2><p>Transaction value <b dir="ltr">${number(f.amount)}</b> SAR · December revenue recorded <b dir="ltr">${number(f.booked)}</b> SAR</p></header><h3>Available documents</h3><div class="rd-docs">${f.docs.map(([id,name,date,body])=>`<details><summary><code>${id}</code> ${name}</summary><small>${date}</small><p>${body}</p></details>`).join('')}</div><form class="rd-form"><h3>Your decision as reviewer</h3><div class="form-grid"><label>Transaction status<select required name="decision"><option value="">Select the decision</option>${Object.entries(choices).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label>Document that settles the fact or the gap<select name="proof" required><option value="">Select the document reference</option>${f.docs.map(([id,name])=>`<option value="${id}">${id} · ${name}</option>`).join('')}</select></label>${f.proof2?`<label>Additional corroborating document<select name="proof2" required><option value="">Select the document reference</option>${f.docs.map(([id,name])=>`<option value="${id}">${id} · ${name}</option>`).join('')}</select></label>`:''}</div><label>Adjustment to December revenue (SAR)<input name="amount" dir="ltr" maxlength="24" aria-describedby="rd-hint" placeholder="0"></label><small id="rd-hint">Enter an increase as a positive and a reduction as a negative, or zero if the balance is supported.</small><label>Draft your conclusion<textarea name="note" rows="2" maxlength="1800" placeholder="Link the contract term to the fact and the date, and state the next step."></textarea></label><small>The draft is saved in the working paper. Automatic marking covers the decision, the amount and the evidence reference.</small><div class="actions"><button type="submit" class="button primary">Check my answer</button><small data-save role="status"></small></div></form><div data-feedback aria-live="polite"></div>`;
      const form=pane.querySelector('form'), fields=form.elements;
      for (const k of ['decision','proof','proof2','amount','note']) if (fields[k]) fields[k].value=i[k]||'';
      function amountMode() {
        const open=fields.decision.value==='open';
        fields.amount.disabled=open; fields.amount.required=!open;
        if(open) fields.amount.value='';
        pane.querySelector('#rd-hint').textContent=open?'The amount remains unresolved until evidence is obtained.':'Enter an increase as a positive and a reduction as a negative, or zero if the balance is supported.';
      }
      amountMode();
      const record = checked => {
        const row={decision:fields.decision.value,proof:fields.proof.value,proof2:fields.proof2?fields.proof2.value:'',amount:fields.amount.value.trim(),note:fields.note.value,checked};
        state.items[f.id]=row;save();summaries();return row;
      };
      form.addEventListener('input',ev=>{
        fields.amount.setCustomValidity('');
        amountMode();
        const row=record(ev.target.name==='note' && state.items[f.id]?.checked===true);
        if(!row.checked) feedback(f,row);
        pane.querySelector('[data-save]').textContent=api.isDurable()?'Saved':'Saved for this session';
      });
      form.onsubmit=ev=>{
        ev.preventDefault();
        if(!fields.amount.disabled && parseAmount(fields.amount.value)===null) {
          fields.amount.setCustomValidity('Enter a whole number in SAR, e.g. -120000 or 0.');fields.amount.reportValidity();return;
        }
        const row=record(true); feedback(f,row);
        pane.querySelector('[data-feedback]').scrollIntoView({block:'nearest'});
      };
      feedback(f,i);summaries();
    }
    jump=anchor=>{
      const f=revenueFiles.find(f=>anchor==='rev-'+f.id);
      if(f && f.id!==state.active){state.active=f.id;save();draw(f)}
    };
    root.querySelector('[data-export]').onclick=()=>{state.exported=true;save();Practice.download('revenue-working-paper.csv',[
      ['Fictional training file','31 December 2026','SAR'],
      ['Reference','Transaction','Transaction value','December revenue recorded','Exercise status','Trainee\'s decision','Proposed revenue adjustment','Evidence reference','Trainee\'s conclusion'],
      ...revenueFiles.map(f=>{
        const i=state.items[f.id]||{};
        return [f.id,f.title,f.amount,f.booked,status(f),choices[i.decision]||'',i.decision==='open'?'Unresolved':(parseAmount(i.amount)??'Invalid'),[i.proof,i.proof2].filter(Boolean).join(' + '),i.note];
      }),['','','','','','','','',''],['Net adjustments for completed cases',totals().sum,'','','','','','',''],['Value needing further evidence for completed cases',totals().pending,'','','','','','',''],['Trainee\'s decision summary',state.summary||'','','','','','','','']
    ])};
    const summaryBox = root.querySelector('#rev-summary-text');
    summaryBox.value = state.summary || '';
    summaryBox.addEventListener('input', () => { state.summary = summaryBox.value; save(); });
    draw(revenueFiles.find(f=>f.id===state.active));
  }
});
})();
