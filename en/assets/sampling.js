(() => {
  'use strict';

  const stateKey = 'samplingStudio';
  const tm = 1_500_000;
  const om = 2_200_000;
  const expectedRate = 5;
  const defaultStart = 37;
  const orderSeed = 74331;
  const ipeSeed = 21947;
  const handbook = 'https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance';
  const descriptions = [
    'Concrete pouring', 'Electrical installation', 'Insulation works', 'Metal works', 'Plumbing works',
    'Tile supply', 'Equipment hire', 'Site preparation', 'Finishing works'
  ];
  const packages = ['Northern units', 'Central units', 'Shared facilities', 'Infrastructure'];

  function shuffle(rows, seed) {
    const result = [...rows];
    let state = seed;
    for (let i = result.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(state / 4294967296 * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  const sum = (rows, field = 'amount') => rows.reduce((total,row) => total + row[field], 0);
  const raw = Array.from({length:100},(_,i)=>165_000 + ((i*7907+30721)%170_000));
  const adjustment = 25_000_000 - raw.reduce((total,amount)=>total+amount,0);
  const adjustmentPerItem = Math.floor(adjustment/raw.length);
  const remainingAdjustment = adjustment-adjustmentPerItem*raw.length;
  const residual = raw.map((amount,index)=>({
    id:'AP-'+String(index+1).padStart(3,'0'),
    date:'2026-'+String(1+Math.floor(index*12/raw.length)).padStart(2,'0')+'-'+String(2+index%24).padStart(2,'0'),
    project:packages[index%4], description:descriptions[index%descriptions.length],
    amount:amount+adjustmentPerItem+(index<remainingAdjustment?1:0)
  }));
  const target = [
    {id:'AP-101',date:'2026-11-29',project:packages[1],description:'Construction works progress claim',amount:2_800_000,reason:'Value exceeds TM'},
    {id:'AP-102',date:'2026-09-18',project:packages[3],description:'Infrastructure works',amount:1_700_000,reason:'Value exceeds TM'},
    {id:'AP-103',date:'2026-12-31',project:packages[0],description:'Manual journal at year end',amount:600_000,reason:'High cut-off risk manual journal'}
  ];
  const gl = [...residual,...target];
  const draft = gl.map((row,index)=>index===6?{...row,id:gl[10].id}:row);
  const ordered = shuffle(residual,orderSeed);
  const ipeRows = shuffle(gl,ipeSeed).slice(0,25);
  const books = new Map(gl.map(row=>[row.id,row]));
  const glValue = sum(gl), targetValue = sum(target), residualValue = sum(residual);
  const checks = [
    ['scope','Entity, period and filters','Parameter snapshot R02 evidences the fictional company ledger, the period 1 January–31 December 2026 and all execution-cost account entries, with the extract version documented.'],
    ['integrity','Export integrity','Agree file version V2 directly to the system extract. Fix the version number and sort method in the working paper.'],
    ['precision','Fields and level of detail','Each journal line is separate and carries the ID, date, project, description and amount — the fields used here.']
  ];

  function reconciliation(rows) {
    const counts = new Map();
    for (const row of rows) counts.set(row.id,(counts.get(row.id)||0)+1);
    return {
      amount:sum(rows), count:rows.length,
      missing:gl.filter(row=>!counts.has(row.id)).map(row=>row.id),
      duplicates:[...counts].filter(([,count])=>count>1).map(([id])=>id)
    };
  }

  function computeIpeTests(rows) {
    const mapping = new Map(rows.map(item=>[item.id,item]));
    const fields = ['id','date','project','description','amount'];
    return ipeRows.map(item=>({item,matches:fields.every(field=>mapping.get(item.id)?.[field]===item[field])}));
  }

  function systematic(rows, size, startPercent) {
    if (!Number.isInteger(size) || size<1 || size>rows.length ||
        !Number.isFinite(startPercent) || startPercent<0 || startPercent>=100) throw new RangeError('Invalid sampling plan');
    const interval = rows.length/size;
    const offset = interval*startPercent/100;
    return Array.from({length:size},(_,index)=>{
      const position=Math.min(rows.length,Math.floor((index+startPercent/100)*interval)+1);
      return {row:rows[position-1],position,index:index+1,offset};
    });
  }

  // Evidence is fixed once for the fictional register and does not depend on a learner's selection.
  const defaultRows = systematic(ordered,25,defaultStart);
  const flags = new Map([
    [defaultRows[2].row.id,{difference:181_000,note:'The approved progress claim includes works already recognised in an earlier claim. Agree the units and quantities to the ledger and ask for the effect to be quantified across the rest of the population.'}],
    [defaultRows[10].row.id,{difference:128_000,note:'The posted amount includes a value relating to an advance payment with no works performed at the close. Agree the reclassification after examining the contract and the progress claim.'}],
    [defaultRows[17].row.id,{difference:-46_000,note:'A signed site completion report evidences works in the period at a value higher than the entry. Examine the close accrual and the reason for the under-recording.'}],
    [defaultRows[22].row.id,{difference:89_000,canBeAnomaly:true,note:'This progress claim was re-uploaded once when a specific posting batch failed. Request the reprocessing log and the result of examining the related population before excluding it from the projection.'}],
    ['AP-103',{difference:180_000,note:'The works completion document is dated January 2027. Record the actual difference amount for the directed cut-off test outside the projection of the remaining population sample.'}]
  ]);

  const testingEvidence = row => flags.get(row.id) || {
    difference:0,note:'The approved progress claim and the works acceptance report support the recorded date and amount within the scope of this example test.'
  };
  const allChecks = Object.fromEntries(checks.map(([id])=>[id,true]));
  const initial = () => ({
    version:1, inspected:false, corrected:false, ipeRun:false, checks:{}, relies:false, risk:'high',
    start:defaultStart, startMethod:'fixture', locked:false, tested:{}, basis:false, followup:'', timing:'even'
  });

  function sanitizeState(value) {
    if (!value || typeof value!=='object' || Array.isArray(value) || value.version!==1) return undefined;
    const next=initial();
    next.inspected=value.inspected===true;
    next.corrected=next.inspected&&value.corrected===true;
    next.ipeRun=next.corrected&&value.ipeRun===true;
    next.checks=Object.fromEntries(checks.filter(([id])=>value.checks?.[id]===true).map(([id])=>[id,true]));
    next.relies=value.relies===true;
    next.risk=value.risk==='medium'?'medium':'high';
    next.start=typeof value.start==='number'&&Number.isFinite(value.start)&&value.start>=0&&value.start<100?value.start:defaultStart;
    next.startMethod=['fixture','manual','random'].includes(value.startMethod)?value.startMethod:'manual';
    next.locked=ready(next)&&value.locked===true;
    if (next.locked) {
      for (const row of gl) if(value.tested?.[row.id]===true) next.tested[row.id]=true;
      next.basis=value.basis===true;
      next.followup=['extend','stand','offset'].includes(value.followup)?value.followup:'';
    }
    next.timing=value.timing==='seasonal'?'seasonal':'even';
    return next;
  }

  function ready(state) {
    return state.inspected&&state.corrected&&state.ipeRun&&checks.every(([id])=>state.checks[id]);
  }

  function createPlan(state, tod) {
    const result=tod.run({population:glValue,target:targetValue,items:ordered.length,tm,risk:state.risk,
      rely:state.relies?'yes':'no',ratio:String(expectedRate),band:'auto'});
    const [,tmRatio,confidence,band,cell,selected]=result.metrics.map(metric=>metric[1]);
    if (!Number.isInteger(selected)) throw new Error('The fictional population no longer matches a published table point');
    const sample=systematic(ordered,selected,state.start);
    const interval=ordered.length/selected;
    return {tmRatio,confidence,band,cell,selected,sample,interval,offset:interval*state.start/100};
  }

  function evaluate(plan,state) {
    const items=plan.sample.map(({row})=>row);
    const exceptionRow=items.find(row=>testingEvidence(row).canBeAnomaly);
    const isolated=state.basis&&exceptionRow&&state.tested[exceptionRow.id]?exceptionRow:null;
    const basis=isolated?items.filter(row=>row.id!==isolated.id):items;
    const denominator=sum(basis);
    const projectedOn=isolated?residualValue-isolated.amount:residualValue;
    const errors=basis.filter(row=>state.tested[row.id]).map(row=>testingEvidence(row).difference);
    const selectedValue=sum(items);
    const positive=errors.reduce((total,amount)=>total+Math.max(0,amount),0);
    const negative=errors.reduce((total,amount)=>total+Math.min(0,amount),0);
    const estimatedOver=denominator?positive/denominator*projectedOn:0;
    const estimatedUnder=denominator?negative/denominator*projectedOn:0;
    const anomaly=isolated?testingEvidence(isolated).difference:0;
    const targetedFindings=target.filter(row=>state.tested[row.id]).map(row=>testingEvidence(row).difference);
    const targetedOver=targetedFindings.reduce((total,amount)=>total+Math.max(0,amount),0);
    const targetedUnder=targetedFindings.reduce((total,amount)=>total+Math.min(0,amount),0);
    const knownSample=[...items,...target].filter(row=>state.tested[row.id]).length;
    const over=estimatedOver+Math.max(0,anomaly);
    const under=estimatedUnder+Math.min(0,anomaly);
    const overAll=over+targetedOver, underAll=under+targetedUnder;
    // ISA 530.14-15 / ISA 450: project the SIGNED net misstatement of the sampled stratum;
    // gross over/under are supplementary analysis only.
    const netProjected=denominator?(positive+negative)/denominator*projectedOn:0;
    const targetedNet=targetedOver+targetedUnder;
    const netTotal=netProjected+anomaly+targetedNet;
    return {knownSample,complete:knownSample===items.length+target.length,isolated,selectedValue,denominator,projectedOn,
      positive,negative,estimatedOver,estimatedUnder,anomaly,targetedOver,targetedUnder,over,under,
      netProjected,targetedNet,netTotal,exceptionRow,
      exceeds:Math.abs(netTotal)>=tm,
      exceedsGross:Math.max(overAll,Math.abs(underAll))>=tm,
      overAll,underAll
    };
  }

  function fixtureState() {
    return {...initial(),inspected:true,corrected:true,ipeRun:true,checks:allChecks,relies:true,locked:true,basis:true};
  }

  function render(root,api){
    let state=sanitizeState(api.get(stateKey,null))||initial(); let startError=''; const tod=api.module('calculators')?.models?.find(x=>x.id==='tod'); if(!tod){root.innerHTML='<div class="empty-state"><p>The calculators module could not be loaded — reload the page.</p></div>';return;} const esc=api.escape, fmt=api.format;
    const save=()=>api.set(stateKey,state); const btn=(action,label,disabled=false)=>`<button class="button" data-action="${action}" ${disabled?'disabled':''}>${label}</button>`;
    function paint(){const openDetails=new Set([...root.querySelectorAll('details[id][open]')].map(d=>d.id)); const focusKey=document.activeElement?.dataset?.test||document.activeElement?.dataset?.check||document.activeElement?.dataset?.setting||'';
      const report=state.corrected?gl:draft, r=reconciliation(report), plan=state.locked?createPlan(state,tod):null, evaluation=plan?evaluate(plan,state):null;
      root.innerHTML=`<section class="panel stack" id="ss-ipe"><h2>01 | IPE report reliability</h2><p>Fictional company: execution cost of SAR 30.1 million. Reference population of 103 entries. Agreement of the total and the count does not prove the integrity of the IDs.</p><div class="actions">${btn('inspect','Inspect export V1',state.inspected)} ${btn('correct','Retrieve corrected V2',!state.inspected||state.corrected)} ${btn('ipe','Test 25 items',!state.corrected||state.ipeRun)}</div>${state.inspected?`<p>Entries: ${r.count} | Total: ${fmt(r.amount)} | Missing: <bdi dir="ltr">${r.missing.join(', ')||'None'}</bdi> | Duplicates: <bdi dir="ltr">${r.duplicates.join(', ')||'None'}</bdi></p>`:''}${state.ipeRun?`<p>Result of the virtual field test: ${computeIpeTests(report).filter(x=>x.matches).length}/25</p>${checks.map(([id,label,desc])=>`<label><input type="checkbox" data-check="${id}" ${state.checks[id]?'checked':''} ${state.locked?'disabled':''}> ${label}</label><p class="muted">${desc}</p>`).join('')}`:''}</section>
      <section class="panel stack" id="ss-plan"><h2>02 | Selection plan</h2><p>TM = 1,500,000; remaining population 25 million; targeted exclusions of 5.1 million. The TOD table is an educational one from the attached version.</p><div class="form-grid"><label>Risk<select data-setting="risk" ${state.locked?'disabled':''}><option value="high" ${state.risk==='high'?'selected':''}>High</option><option value="medium" ${state.risk==='medium'?'selected':''}>Medium</option></select></label><label><input type="checkbox" data-setting="relies" ${state.relies?'checked':''} ${state.locked?'disabled':''}> Control reliance is supported</label><label>Interval start %<input type="number" dir="ltr" data-setting="start" min="0" max="99.9999" step="0.0001" value="${state.start}" aria-invalid="${startError?'true':'false'}" ${state.locked?'disabled':''}>${startError?`<span role="alert" class="calc-error">${startError}</span>`:''}</label></div><div class="actions">${btn('random','Random start',state.locked)} ${btn('lock','Lock the plan',!ready(state)||state.locked)} ${btn('demo','Load the worked example')} ${btn('reset','Reset the exercise')}</div>${plan?`<p>Sample size: ${plan.selected} | Confidence: ${plan.confidence}% | Interval: ${fmt(plan.interval,4)} | Starting point: ${fmt(state.start,4)}%</p>${(state.start!==37||plan.selected!==25)?'<p class="notice calc-warn">Warning: the exceptions in this scenario are planted on specific items in the worked-example plan (start 37% and size 25). Changing the plan may not surface those exceptions, so do not conclude there are no misstatements from a different plan.</p>':''}`:''}</section>
      ${plan?`<section class="panel stack" id="ss-test"><h2>03 | Performing the test</h2><p>Open the details of each document to record the result of the fictional evidence. Directed tests do not enter the sample projection.</p>${btn('all','Record the results of all training documents')}<div class="table-wrap"><table><caption>Amounts in Saudi riyals (SAR)</caption><thead><tr><th scope="col">ID</th><th scope="col">Category</th><th scope="col">Amount</th><th scope="col">Evidence</th><th scope="col">Difference</th></tr></thead><tbody>${[...target,...plan.sample.map(x=>x.row)].map(row=>`<tr><td dir="ltr">${row.id}</td><td>${target.includes(row)?'Directed':'Sample'}</td><td dir="ltr">${fmt(row.amount)}</td><td><details id="ss-det-${row.id}"><summary>Details</summary><p>${esc(testingEvidence(row).note)}</p><button class="button" data-test="${row.id}" ${state.tested[row.id]?'disabled':''}>${state.tested[row.id]?'Recorded':'Record the result'}</button></details></td><td dir="ltr">${state.tested[row.id]?fmt(testingEvidence(row).difference):'Not tested'}</td></tr>`).join('')}</tbody></table></div></section><section class="panel stack" id="ss-evaluate"><h2>04 | Evaluating the differences</h2><p>${evaluation.knownSample} of ${plan.selected+target.length} tested. ${evaluation.complete?'The exercise is complete':'Do not conclude before the tests are complete.'}</p>${evaluation.isolated||evaluation.exceptionRow?`<label><input type="checkbox" data-basis ${state.basis?'checked':''}> Isolate the anomalous item from the projection — activate only with evidence from additional procedures showing the misstatement is not representative of the population (ISA 530.13)</label>`:''}${evaluation.complete?`<div class="metrics"><div class="metric"><span>Net signed projection (basis of the conclusion)</span><strong dir="ltr">${fmt(evaluation.netProjected)}</strong></div><div class="metric"><span>Isolated anomalous item (known)</span><strong dir="ltr">${fmt(evaluation.anomaly)}</strong></div><div class="metric"><span>Net directed differences (known)</span><strong dir="ltr">${fmt(evaluation.targetedNet)}</strong></div><div class="metric"><span>Net total against TM</span><strong dir="ltr">${fmt(evaluation.netTotal)} / ${fmt(tm)}</strong></div></div><p>Supplementary gross analysis: projected overstatement ${fmt(evaluation.estimatedOver)} and projected understatement ${fmt(evaluation.estimatedUnder)}; gross totals including directed items (over/under): ${fmt(evaluation.overAll)} / ${fmt(evaluation.underAll)}.</p><p>${evaluation.exceeds?'The net total reached or exceeded TM; expand the work and evaluate the effect on the opinion.':'The net total is below TM; that alone is not enough — evaluate sampling risk, the sufficiency of the evidence and qualitative misstatements.'}</p>`:''}${btn('export','Export the working paper (CSV)')}</section>`:''}<section class="panel" id="ss-roll"><h2>05 | Completing the period</h2><p>For interim testing: agree the movement in the remaining period to the ledger, evaluate changes in risk and controls, and test cut-off and unusual changes before relying on the interim results.</p></section>`;
      openDetails.forEach(id=>{const d=root.querySelector('#'+CSS.escape(id));if(d) d.open=true;});
      if(focusKey){const f=root.querySelector(`[data-test="${CSS.escape(focusKey)}"],[data-check="${CSS.escape(focusKey)}"],[data-setting="${CSS.escape(focusKey)}"]`);if(f) f.focus({preventScroll:true});}
    }
    root.addEventListener('change',e=>{let t=e.target;if(t.dataset.basis!==undefined&&t.type==='checkbox'){state.basis=t.checked;}else if(t.dataset.check){state.checks[t.dataset.check]=t.checked;}else if(t.dataset.setting){let k=t.dataset.setting;if(k==='start'){let v=Number(t.value);if(!t.value||!Number.isFinite(v)||v<0||v>=100){startError='The start must be from 0 to less than 100';save();paint();return;}startError='';state.start=v;state.startMethod='manual';}else state[k]=k==='relies'?t.checked:t.value;}else return;save();paint()});
    root.addEventListener('click',e=>{let t=e.target.closest('button');if(!t)return;if(t.dataset.test){state.tested[t.dataset.test]=true;}else switch(t.dataset.action){case'inspect':state.inspected=true;break;case'correct':if(state.inspected)state.corrected=true;break;case'ipe':if(state.corrected)state.ipeRun=true;break;case'random':state.start=crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*100;state.startMethod='random';break;case'lock':if(ready(state))state.locked=true;break;case'demo':state=fixtureState();break;case'reset':state=initial();break;case'all':for(let row of [...target,...createPlan(state,tod).sample.map(x=>x.row)])state.tested[row.id]=true;break;case'export':{let p=createPlan(state,tod), ev=evaluate(p,state);Practice.download('sampling-workpaper.csv',[['Training only','Population',glValue,'TM',tm,'Start %',state.start,'Order seed',orderSeed,'Sample size',p.selected],['ID','Type','Position','Book amount','Tested','Difference'],...target.map(r=>[r.id,'Targeted','',r.amount,state.tested[r.id]?'Yes':'No',state.tested[r.id]?testingEvidence(r).difference:'']),...p.sample.map(x=>[x.row.id,'Systematic',x.position,x.row.amount,state.tested[x.row.id]?'Yes':'No',state.tested[x.row.id]?testingEvidence(x.row).difference:'']),['Evaluation','Complete',ev.complete?'Yes':'No','Known tested',ev.knownSample,'',''],['Evaluation','Net projected (signed)',ev.complete?ev.netProjected:'','Anomaly (known)',ev.complete?ev.anomaly:'','Anomaly item',ev.isolated?ev.isolated.id:''],['Evaluation','Targeted net (known)',ev.complete?ev.targetedNet:'','Targeted AP-103',state.tested['AP-103']?testingEvidence(books.get('AP-103')).difference:'','',''],['Evaluation','Gross projected over',ev.complete?ev.estimatedOver:'','Gross projected under',ev.complete?ev.estimatedUnder:'','',''],['Evaluation','Gross overall over (incl targeted)',ev.complete?ev.overAll:'','Gross overall under (incl targeted)',ev.complete?ev.underAll:'','',''],['Evaluation','Net total vs TM',ev.complete?ev.netTotal:'','TM',tm,'Conclusion',ev.complete?(ev.exceeds?'Net total >= TM — expand work and evaluate':'Net total < TM — also assess sampling risk and qualitative factors'):'']]);return;}default:return;}save();paint()});paint();
  }
  Academy.register({id:'sampling',title:'Sampling and Audit Evidence Studio',label:'Sampling Studio',description:'Population reconciliation, IPE, systematic selection and misstatement evaluation in a fictional case.',keywords:'sampling TOD IPE ISA 530 audit sampling',render,backupState:{[stateKey]:sanitizeState},models:{initial,fixtureState,systematic,reconciliation,computeIpeTests,createPlan,evaluate,sanitizeState,gl,draft,ordered,target,testingEvidence}});
})();
