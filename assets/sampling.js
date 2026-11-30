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
    'صب خرسانة', 'تركيب كهربائي', 'أعمال عزل', 'أعمال معدنية', 'أعمال سباكة',
    'توريد بلاط', 'استئجار معدات', 'تهيئة الموقع', 'أعمال تشطيب'
  ];
  const packages = ['الوحدات الشمالية', 'وحدات الوسط', 'المرافق المشتركة', 'البنية التحتية'];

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
    {id:'AP-101',date:'2026-11-29',project:packages[1],description:'مستخلص أعمال إنشائية',amount:2_800_000,reason:'قيمة تتجاوز TM'},
    {id:'AP-102',date:'2026-09-18',project:packages[3],description:'أعمال بنية تحتية',amount:1_700_000,reason:'قيمة تتجاوز TM'},
    {id:'AP-103',date:'2026-12-31',project:packages[0],description:'قيد يدوي في آخر السنة',amount:600_000,reason:'قيد يدوي مرتفع خطر القطع'}
  ];
  const gl = [...residual,...target];
  const draft = gl.map((row,index)=>index===6?{...row,id:gl[10].id}:row);
  const ordered = shuffle(residual,orderSeed);
  const ipeRows = shuffle(gl,ipeSeed).slice(0,25);
  const books = new Map(gl.map(row=>[row.id,row]));
  const glValue = sum(gl), targetValue = sum(target), residualValue = sum(residual);
  const checks = [
    ['scope','المنشأة والفترة والمرشحات','لقطة المعلمات R02 تثبت دفتر الشركة التجريبية وفترة 1 يناير–31 ديسمبر 2026 وكل قيود حساب تكلفة التنفيذ، مع توثيق نسخة الاستخراج.'],
    ['integrity','سلامة التصدير','طابق ملف النسخة V2 مع مستخرج النظام مباشرة. ثبّت رقم النسخة وطريقة الترتيب في ورقة العمل.'],
    ['precision','الحقول ومستوى التفصيل','كل سطر قيد مستقل ويحمل المعرّف والتاريخ والمشروع والوصف والمبلغ، وهي الحقول المستخدمة هنا.']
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
    [defaultRows[2].row.id,{difference:181_000,note:'المستخلص المعتمد يتضمن أعمالاً سبق إثباتها في مستخلص سابق. طابِق الوحدات والكميات مع الدفتر واطلب حصر الأثر في بقية المجتمع.'}],
    [defaultRows[10].row.id,{difference:128_000,note:'المبلغ المرحّل يتضمن قيمة تخص دفعة مقدمة بلا أعمال منفذة عند الإقفال. اتفق على إعادة التصنيف بعد فحص العقد والمستخلص.'}],
    [defaultRows[17].row.id,{difference:-46_000,note:'محضر إنجاز موقع يثبت أعمالاً في الفترة بقيمة أعلى من القيد. افحص التزام الإقفال ومبرر نقص التسجيل.'}],
    [defaultRows[22].row.id,{difference:89_000,canBeAnomaly:true,note:'أُعيد تحميل هذا المستخلص مرة واحدة عند فشل ترحيل دفعة ترحيل محددة. اطلب سجل إعادة المعالجة ونتيجة فحص المجتمع ذي الصلة قبل الاستبعاد من الإسقاط.'}],
    ['AP-103',{difference:180_000,note:'وثيقة إنجاز الأعمال مؤرخة في يناير 2027. سجل مبلغ الفرق الفعلي لاختبار القطع الموجه خارج إسقاط عينة المجتمع المتبقي.'}]
  ]);

  const testingEvidence = row => flags.get(row.id) || {
    difference:0,note:'المستخلص المعتمد ومحضر قبول الأعمال يدعمان التاريخ والمبلغ المسجلين ضمن نطاق اختبار المثال.'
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
    let state=sanitizeState(api.get(stateKey,null))||initial(); let startError=''; const tod=api.module('calculators')?.models?.find(x=>x.id==='tod'); if(!tod){root.innerHTML='<div class="empty-state"><p>تعذّر تحميل وحدة الحاسبات — أعد تحميل الصفحة.</p></div>';return;} const esc=api.escape, fmt=api.format;
    const save=()=>api.set(stateKey,state); const btn=(action,label,disabled=false)=>`<button class="button" data-action="${action}" ${disabled?'disabled':''}>${label}</button>`;
    function paint(){const openDetails=new Set([...root.querySelectorAll('details[id][open]')].map(d=>d.id)); const focusKey=document.activeElement?.dataset?.test||document.activeElement?.dataset?.check||document.activeElement?.dataset?.setting||'';
      const report=state.corrected?gl:draft, r=reconciliation(report), plan=state.locked?createPlan(state,tod):null, evaluation=plan?evaluate(plan,state):null;
      root.innerHTML=`<section class="panel stack" id="ss-ipe"><h2>01 | صلاحية التقرير IPE</h2><p>شركة افتراضية: تكلفة تنفيذ 30.1 مليون ريال. المجتمع المرجعي 103 قيود. تطابق المجموع والعدد لا يثبت سلامة المعرّفات.</p><div class="actions">${btn('inspect','فحص التصدير V1',state.inspected)} ${btn('correct','استرجاع V2 المصحح',!state.inspected||state.corrected)} ${btn('ipe','اختبار 25 بنداً',!state.corrected||state.ipeRun)}</div>${state.inspected?`<p>عدد القيود: ${r.count} | الإجمالي: ${fmt(r.amount)} | مفقود: <bdi dir="ltr">${r.missing.join(', ')||'لا يوجد'}</bdi> | مكرر: <bdi dir="ltr">${r.duplicates.join(', ')||'لا يوجد'}</bdi></p>`:''}${state.ipeRun?`<p>نتيجة اختبار الحقول الافتراضية: ${computeIpeTests(report).filter(x=>x.matches).length}/25</p>${checks.map(([id,label,desc])=>`<label><input type="checkbox" data-check="${id}" ${state.checks[id]?'checked':''} ${state.locked?'disabled':''}> ${label}</label><p class="muted">${desc}</p>`).join('')}`:''}</section>
      <section class="panel stack" id="ss-plan"><h2>02 | خطة الاختيار</h2><p>TM = 1,500,000؛ المجتمع المتبقي 25 مليون؛ الاستبعاد الموجه 5.1 مليون. جدول TOD تعليمي من النسخة المرفقة.</p><div class="form-grid"><label>الخطر<select data-setting="risk" ${state.locked?'disabled':''}><option value="high" ${state.risk==='high'?'selected':''}>مرتفع</option><option value="medium" ${state.risk==='medium'?'selected':''}>متوسط</option></select></label><label><input type="checkbox" data-setting="relies" ${state.relies?'checked':''} ${state.locked?'disabled':''}> الاعتماد على الرقابة مدعوم</label><label>بداية الفاصل %<input type="number" dir="ltr" data-setting="start" min="0" max="99.9999" step="0.0001" value="${state.start}" aria-invalid="${startError?'true':'false'}" ${state.locked?'disabled':''}>${startError?`<span role="alert" class="calc-error">${startError}</span>`:''}</label></div><div class="actions">${btn('random','بداية عشوائية',state.locked)} ${btn('lock','تثبيت الخطة',!ready(state)||state.locked)} ${btn('demo','تحميل المثال المحلول')} ${btn('reset','إعادة التمرين')}</div>${plan?`<p>حجم العينة: ${plan.selected} | الثقة: ${plan.confidence}% | الفاصل: ${fmt(plan.interval,4)} | نقطة البدء: ${fmt(state.start,4)}%</p>${(state.start!==37||plan.selected!==25)?'<p class="notice calc-warn">تنبيه: استثناءات هذا السيناريو مزروعة على بنود محددة في خطة المثال المحلول (بداية 37% وحجم 25). تغيير الخطة قد لا يُظهر تلك الاستثناءات، فلا تستنتج «لا تحريفات» من خطة مختلفة.</p>':''}`:''}</section>
      ${plan?`<section class="panel stack" id="ss-test"><h2>03 | تنفيذ الاختبار</h2><p>اضغط تفاصيل كل مستند لتسجيل نتيجة الدليل الخيالي. الاختبارات الموجهة لا تدخل في إسقاط العينة.</p>${btn('all','تسجيل نتائج كل المستندات التدريبية')}<div class="table-wrap"><table><caption>المبالغ بالريال السعودي</caption><thead><tr><th scope="col">المعرّف</th><th scope="col">الفئة</th><th scope="col">المبلغ</th><th scope="col">الدليل</th><th scope="col">الفرق</th></tr></thead><tbody>${[...target,...plan.sample.map(x=>x.row)].map(row=>`<tr><td dir="ltr">${row.id}</td><td>${target.includes(row)?'موجه':'عينة'}</td><td dir="ltr">${fmt(row.amount)}</td><td><details id="ss-det-${row.id}"><summary>تفاصيل</summary><p>${esc(testingEvidence(row).note)}</p><button class="button" data-test="${row.id}" ${state.tested[row.id]?'disabled':''}>${state.tested[row.id]?'سُجل':'سجل النتيجة'}</button></details></td><td dir="ltr">${state.tested[row.id]?fmt(testingEvidence(row).difference):'لم يُختبر'}</td></tr>`).join('')}</tbody></table></div></section><section class="panel stack" id="ss-evaluate"><h2>04 | تقييم الفروق</h2><p>اختُبر ${evaluation.knownSample} من ${plan.selected+target.length}. ${evaluation.complete?'اكتمل التمرين':'لا تستنتج قبل اكتمال الاختبارات.'}</p>${evaluation.isolated||evaluation.exceptionRow?`<label><input type="checkbox" data-basis ${state.basis?'checked':''}> عزل البند الشاذ من الإسقاط — لا يُفعّل إلا بدليل إجراءات إضافية يثبت أن التحريف لا يمثل المجتمع (ISA 530.13)</label>`:''}${evaluation.complete?`<div class="metrics"><div class="metric"><span>الإسقاط الصافي الموقّع (أساس الاستنتاج)</span><strong dir="ltr">${fmt(evaluation.netProjected)}</strong></div><div class="metric"><span>البند الشاذ المعزول (معروف)</span><strong dir="ltr">${fmt(evaluation.anomaly)}</strong></div><div class="metric"><span>صافي الفروق الموجهة (معروفة)</span><strong dir="ltr">${fmt(evaluation.targetedNet)}</strong></div><div class="metric"><span>الإجمالي الصافي مقابل TM</span><strong dir="ltr">${fmt(evaluation.netTotal)} / ${fmt(tm)}</strong></div></div><p>تحليل تكميلي إجمالي: إسقاط الزيادة ${fmt(evaluation.estimatedOver)} وإسقاط النقص ${fmt(evaluation.estimatedUnder)}؛ الإجمالي الكلي مع البنود الموجهة (زيادة/نقص): ${fmt(evaluation.overAll)} / ${fmt(evaluation.underAll)}.</p><p>${evaluation.exceeds?'الإجمالي الصافي بلغ أو تجاوز TM؛ وسّع العمل وقيّم الأثر على الرأي.':'الإجمالي الصافي دون TM؛ لا يكفي ذلك وحده — قيّم خطر المعاينة وكفاية الدليل والتحريفات النوعية.'}</p>`:''}${btn('export','تصدير ورقة العمل CSV')}</section>`:''}<section class="panel" id="ss-roll"><h2>05 | استكمال الفترة</h2><p>عند الاختبار المرحلي: طابق حركة الفترة المتبقية مع الدفتر، وقيّم التغير في المخاطر والرقابة، واختبر القطع والتغيرات غير الاعتيادية قبل الاعتماد على نتائج المرحلي.</p></section>`;
      openDetails.forEach(id=>{const d=root.querySelector('#'+CSS.escape(id));if(d) d.open=true;});
      if(focusKey){const f=root.querySelector(`[data-test="${CSS.escape(focusKey)}"],[data-check="${CSS.escape(focusKey)}"],[data-setting="${CSS.escape(focusKey)}"]`);if(f) f.focus({preventScroll:true});}
    }
    root.addEventListener('change',e=>{let t=e.target;if(t.dataset.basis!==undefined&&t.type==='checkbox'){state.basis=t.checked;}else if(t.dataset.check){state.checks[t.dataset.check]=t.checked;}else if(t.dataset.setting){let k=t.dataset.setting;if(k==='start'){let v=Number(t.value);if(!t.value||!Number.isFinite(v)||v<0||v>=100){startError='البداية يجب أن تكون من 0 إلى أقل من 100';save();paint();return;}startError='';state.start=v;state.startMethod='manual';}else state[k]=k==='relies'?t.checked:t.value;}else return;save();paint()});
    root.addEventListener('click',e=>{let t=e.target.closest('button');if(!t)return;if(t.dataset.test){state.tested[t.dataset.test]=true;}else switch(t.dataset.action){case'inspect':state.inspected=true;break;case'correct':if(state.inspected)state.corrected=true;break;case'ipe':if(state.corrected)state.ipeRun=true;break;case'random':state.start=crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*100;state.startMethod='random';break;case'lock':if(ready(state))state.locked=true;break;case'demo':state=fixtureState();break;case'reset':state=initial();break;case'all':for(let row of [...target,...createPlan(state,tod).sample.map(x=>x.row)])state.tested[row.id]=true;break;case'export':{let p=createPlan(state,tod), ev=evaluate(p,state);Practice.download('sampling-workpaper.csv',[['Training only','Population',glValue,'TM',tm,'Start %',state.start,'Order seed',orderSeed,'Sample size',p.selected],['ID','Type','Position','Book amount','Tested','Difference'],...target.map(r=>[r.id,'Targeted','',r.amount,state.tested[r.id]?'نعم':'لا',state.tested[r.id]?testingEvidence(r).difference:'']),...p.sample.map(x=>[x.row.id,'Systematic',x.position,x.row.amount,state.tested[x.row.id]?'نعم':'لا',state.tested[x.row.id]?testingEvidence(x.row).difference:'']),['Evaluation','Complete',ev.complete?'نعم':'لا','Known tested',ev.knownSample,'',''],['Evaluation','Net projected (signed)',ev.complete?ev.netProjected:'','Anomaly (known)',ev.complete?ev.anomaly:'','Anomaly item',ev.isolated?ev.isolated.id:''],['Evaluation','Targeted net (known)',ev.complete?ev.targetedNet:'','Targeted AP-103',state.tested['AP-103']?testingEvidence(books.get('AP-103')).difference:'','',''],['Evaluation','Gross projected over',ev.complete?ev.estimatedOver:'','Gross projected under',ev.complete?ev.estimatedUnder:'','',''],['Evaluation','Gross overall over (incl targeted)',ev.complete?ev.overAll:'','Gross overall under (incl targeted)',ev.complete?ev.underAll:'','',''],['Evaluation','Net total vs TM',ev.complete?ev.netTotal:'','TM',tm,'Conclusion',ev.complete?(ev.exceeds?'Net total >= TM — expand work and evaluate':'Net total < TM — also assess sampling risk and qualitative factors'):'']]);return;}default:return;}save();paint()});paint();
  }
  Academy.register({id:'sampling',title:'استوديو العينات وأدلة المراجعة',label:'استوديو العينات',description:'مطابقة المجتمع، IPE، اختيار منهجي وتقييم التحريفات في حالة خيالية.',keywords:'sampling TOD IPE ISA 530 معاينة عينات',render,backupState:{[stateKey]:sanitizeState},models:{initial,fixtureState,systematic,reconciliation,computeIpeTests,createPlan,evaluate,sanitizeState,gl,draft,ordered,target,testingEvidence}});
})();
