
(() => {
  'use strict';

  const handbook = 'https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance';
  const ifrs = 'https://www.ifrs.org/issued-standards/list-of-standards/';
  const socpa = 'https://socpa.org.sa/getattachment/Socpa/Professional-standards/Auditing-Standards/2002/';
  const refs = {
    audit: handbook,
    sampling: socpa + '23-ISA-530-2025.pdf.aspx?lang=ar-SA',
    opinion: socpa + '34-ISA-705-2025.pdf.aspx?lang=ar-SA',
    gc: 'https://www.iaasb.org/publications/isa-570-revised-2024-going-concern',
    revenue: ifrs + 'ifrs-15-revenue-from-contracts-with-customers/',
    lease: ifrs + 'ifrs-16-leases/', ecl: ifrs + 'ifrs-9-financial-instruments/',
    nrv: ifrs + 'ias-2-inventories/', borrowing: ifrs + 'ias-23-borrowing-costs/',
    impairment: ifrs + 'ias-36-impairment-of-assets/', provision: ifrs + 'ias-37-provisions-contingent-liabilities-and-contingent-assets/',
    tax: ifrs + 'ias-12-income-taxes/', fair: ifrs + 'ifrs-13-fair-value-measurement/',
    heldforsale: ifrs + 'ifrs-5-non-current-assets-held-for-sale-and-discontinued-operations/',
    consolidation: ifrs + 'ifrs-10-consolidated-financial-statements/',
    covenants: ifrs + 'ias-1-presentation-of-financial-statements/'
  };
  const groups = [['audit', 'التخطيط والأدلة'], ['report', 'التحريفات والتقرير'], ['reporting', 'المحاسبة والقياس'], ['finance', 'التمويل والاستمرارية']];
  const groupMap = Object.fromEntries(groups);
  const limits = [50, 30, 10, 8, 6, 5, 4, 3, 2, 1, 0.5];
  const bands = ['<50%', '30%', '10%', '8%', '6%', '5%', '4%', '3%', '2%', '1%', '≤0.5%'];
  const todTable = {
    0: {90:[5,8,24,29,39,47,58,77,116,231,461],75:[3,5,14,18,24,28,35,47,70,139,278],50:[2,3,7,9,12,14,18,24,35,70,139]},
    5: {90:[5,8,24,31,42,49,62,83,124,250,500],75:[3,5,15,19,25,30,37,50,74,148,297],50:[2,3,8,10,13,15,18,25,37,73,147]},
    10:{90:[5,9,27,34,46,54,68,91,136,274,547],75:[3,5,17,20,27,32,40,53,80,159,319],50:[2,3,8,10,14,16,19,26,39,77,155]},
    20:{90:[7,12,35,43,57,69,86,114,171,341,682],75:[4,7,19,24,32,38,48,64,95,190,380],50:[2,3,9,11,15,18,22,29,44,87,173]},
    40:{90:[12,20,58,72,96,115,143,191,286,572,1144],75:[6,10,29,37,49,58,73,97,145,289,578],50:[3,4,12,15,19,23,29,38,57,114,228]}
  };
  const number = (id,label,value,options={}) => ({id,label,value,type:'number',min:0,max:1e12,step:'any',...options});
  const money = (id,label,value,options={}) => number(id,label + ' (ر.س)',value,options);
  const signed = (id,label,value) => money(id,label,value,{min:-1e12});
  const percent = (id,label,value,options={}) => number(id,label+' (%)',value,{max:100,...options});
  const integer = (id,label,value,max=1e6,min=0) => number(id,label,value,{min,max,step:1});
  const choice = (id,label,value,options) => ({id,label,value,type:'select',options});
  const yesNo = (id,label,value='yes') => choice(id,label,value,[['yes','نعم'],['no','لا']]);
  const triage = (id,label,value='pending') => choice(id,label,value,[['pending','لم يُحسم'],['yes','نعم'],['no','لا']]);
  const m = (label,value) => [label,value,'money'];
  const n = (label,value) => [label,value,'number'];
  const p = (label,value) => [label,value,'percent'];
  const x = (label,value) => [label,value,'multiple'];
  const t = (label,value) => [label,value,'text'];
  const result = (metrics, note='', table=null, warn=false) => ({metrics,note,table,warn});
  const table = (headers,rows) => ({headers,rows});
  const valid = (truth,message) => {if (!truth) throw new RangeError(message);};
  /* Locale comes from core.js (Academy.l10n) so this tree cannot drift from
     the rest of the site; the fallback keeps the module usable standalone. */
  const l10n = (typeof Academy !== 'undefined' && Academy.l10n) ||
    { number: (value, digits = 2) => new Intl.NumberFormat('ar', { maximumFractionDigits: digits, numberingSystem: 'latn' }).format(value) };
  const amount = (value) => l10n.number(value, 2);
  const asMoney = value => amount(value) + ' ر.س';
  const point = (a,b) => (Math.abs(a-b)<1e-9);
  const caseNumber = (i,label,value) => signed('amount'+i,`${label} ${i}`,value);
  const auditStandard = (label) => [label, refs.audit];
  const range = (bench, pie) => ({pbt:[5,pie?7:10],assets:[0.5,pie?2:3],revenue:[0.5,pie?2:3],spend:[0.5,pie?2:3],equity:[1,pie?3:5]})[bench];

  // N9 (ISA 520): deterministic screening fixture — 120 fictional supplier/contractor payments
  // across four projects with deliberately different amount scales (a heterogeneous population).
  // Normal payments run at 97–100% of the certified progress amount. Planted items: two amount
  // spikes whose certified amounts scale with them (PAY-006 ×5, PAY-079 ×4) and three payments
  // exceeding their certified amounts (PAY-022 at 118%, PAY-038 at 112%, PAY-074 at 109%).
  const screenProjects = [
    {name:'الوحدات الشمالية', lo:40000, span:50000},
    {name:'وحدات الوسط', lo:80000, span:80000},
    {name:'المرافق المشتركة', lo:150000, span:150000},
    {name:'البنية التحتية', lo:400000, span:500000}
  ];
  const screenPop = [];
  screenProjects.forEach((project, p) => {
    for (let i = 0; i < 30; i++) {
      let paid = project.lo + ((i * 7919 + p * 104729) % project.span);
      const normalRatio = 97 + ((i * 13 + p * 29) % 4);
      if (p === 0 && i === 5) paid *= 5;
      if (p === 2 && i === 18) paid *= 4;
      let certified = Math.round(paid * 100 / normalRatio);
      if (p === 0 && i === 21) certified = Math.round(paid * 100 / 118);
      if (p === 1 && i === 7) certified = Math.round(paid * 100 / 112);
      if (p === 2 && i === 13) certified = Math.round(paid * 100 / 109);
      screenPop.push({id:'PAY-' + String(p * 30 + i + 1).padStart(3, '0'), projectIndex:p, project:project.name, paid, certified});
    }
  });
  const screenMedian = rows => { const sorted = rows.map(row => row.paid).sort((a, b) => a - b); return (sorted[14] + sorted[15]) / 2; };
  const screenMedians = screenProjects.map((project, p) => screenMedian(screenPop.filter(row => row.projectIndex === p)));
  const screenTotal = screenPop.reduce((total, row) => total + row.paid, 0);

  const tools = [
    {
      id:'materiality', prompt:'فكّر أولًا: ربح هذه السنة منخفض على غير العادة. أي أساس قياس ستستخدم، وما الدليل الذي يدعمه؟', group:'audit', title:'الأهمية النسبية — مثال تعليمي', en:'OM · PM · CTT', tag:'مثال تعليمي',
      description:'اختبر أثر المؤشر، فئة المنشأة وخطر التجميع على مستويات التخطيط.',
      ref:auditStandard('ISA 320.10–13 · ISA 450.5، 10–11'),
      fields:[choice('bench','مؤشر القياس','assets',[['pbt','الربح قبل الضريبة'],['assets','إجمالي الأصول'],['revenue','إجمالي الإيرادات'],['spend','إجمالي المصروفات'],['equity','صافي الأصول / حقوق الملكية']]),yesNo('pie','منشأة مدرجة أو ذات مصلحة عامة؟','no'),number('base','قيمة المؤشر السنوية',250000000,{min:-1e12}),percent('rate','النسبة المختارة',2,{min:0.01}),choice('risk','خطر التجميع','higher',[['higher','مرتفع'],['normal','عادي']])],
      formula:'هذه النسب تعليمية افتراضية لأغراض التدريب فقط وليست متطلبات في ISA 320 أو ISA 450؛ المعياران لا يحددان أي نسبة ويتركانها للحكم المهني. OM = المؤشر × النسبة. PM في هذا المثال = 50% عند ارتفاع خطر التجميع و75% عند الخطر العادي. CTT في هذا المثال = 5% من OM.',
      scope:'اختر المؤشر والنسبة على أساس احتياجات المستخدمين. إذا كان المؤشر خسارة أو قريبًا من التعادل، طبّع الربح (استبعد البنود غير المتكررة) أو استخدم متوسط ثلاث سنوات أو بدّل المؤشر ووثّق الأساس. لا تحدد هذه الأداة الأهمية لعنصر محدد (Specific Materiality)؛ وثّقها في ملف التخطيط عند الحاجة وفق ISA 320. أعد التقييم قبل الحكم على الفروق. الفروق النوعية أو المشكوك في تفاهتها تُجمع حتى دون CTT.',
      run(v) {
        const r=range(v.bench,v.pie==='yes'); valid(r,'اختر قيمة من القائمة «مؤشر القياس».'); const [lo,hi]=r;
        const om=v.base*v.rate/100;
        const warn=v.base<=0||v.rate<lo||v.rate>hi;
        return result([m('الأهمية الكلية OM',om),m('الأهمية النسبية للتنفيذ PM',om*(v.risk==='higher'?0.5:0.75)),m('حد التحريفات التافهة بوضوح (CTT)',om*0.05),t('النطاق التعليمي الاسترشادي للنسبة',`${lo}% – ${hi}%`)],v.rate<lo||v.rate>hi?'النسبة المدخلة خارج النطاق التعليمي المدرج. راجع المؤشر والفئة والحكم المهني الموثق قبل اعتماد أي مبلغ.':v.base<=0?'قيمة المؤشر صفر أو سالبة: لا تعتمد OM المحسوبة؛ طبّع النتيجة أو بدّل المؤشر ووثّق الأساس قبل التخطيط.':'سجّل مبرر المؤشر والنسبة وخطر التجميع. في العمل المرحلي استخدم قيمة متوقعة للسنة كاملة وأعد الحساب عند صدور النتائج.',null,warn);
      }
    },
    {
      id:'audit-risk', group:'audit', title:'نموذج خطر المراجعة', en:'Audit risk · detection risk', tag:'تمرين تعليمي',
      description:'استكشف العلاقة بين الخطر الملازم وخطر الرقابة وخطر عدم الاكتشاف.', ref:auditStandard('ISA 200.17 وA34–A44 · ISA 315 (Revised 2019)'),
      fields:[percent('ar','خطر المراجعة الافتراضي',5,{min:0.01}),percent('ir','الخطر الملازم الافتراضي',80,{min:0.01}),percent('cr','خطر الرقابة الافتراضي',60,{min:0.01}),yesNo('rely','هل يُخطط للاعتماد على الرقابة؟','yes')],
      formula:'RMM = IR × CR. DR = AR ÷ RMM. تستخدم المعادلتان كسورًا عشرية.',
      scope:'النسب مفترضة للتوضيح. قد يُعبّر عن الخطر بمستويات أو وصف نوعي. تُكيّف طبيعة وتوقيت ومدى الإجراءات على مستوى التأكيد، ويحتاج الخطر الأعلى إلى أدلة أكثر إقناعًا.',
      run(v) {const rmm=v.rely==='no'?v.ir:v.ir*v.cr/100, dr=v.ar/rmm*100;return result([p('خطر التحريف الجوهري',rmm),p('خطر عدم الاكتشاف المحسوب',dr)],dr>100?'الناتج الحسابي يتجاوز 100% لهذه الفرضيات، وهو خارج نطاق الاحتمال. لا يدل ذلك على الاستغناء عن إجراءات المراجعة.':'انخفاض خطر عدم الاكتشاف المقبول يزيد الحاجة إلى إجراءات تكشف التحريفات، بحسب مستوى التأكيد. تنبيه: النموذج الضربي توضيحي تعليمي، وليس متطلبًا في ISA 200/315؛ وعند عدم التخطيط للاعتماد على الرقابة يُقيّم خطر التحريف الجوهري عند مستوى التأكيد من الخطر الملازم وحده.');}
    },
    {
      id:'tod', group:'audit', title:'اختبارات التفاصيل — جدول تعليمي', en:'TOD · statistical systematic sampling', tag:'مثال تعليمي',
      description:'احسب المجتمع المتبقي ونسبة TM والثقة، ثم طبّق خلية من جدول TOD التعليمي. جداول تعليمية افتراضية لأغراض التدريب — ليست في ISA 530 / ISA 330؛ الحجم حكم مهني موثق.', ref:auditStandard('ISA 500.10 · ISA 530.6–8، 14–15'),
      fields:[money('population','قيمة المجتمع قبل الاختبارات المستهدفة',28000000,{min:0.01}),money('target','قيمة البنود المستهدفة المستبعدة',3000000),integer('items','عدد وحدات المجتمع المتبقي',250,1e7,1),money('tm','التحريف المقبول TM',1500000,{min:0.01}),choice('risk','الخطر الملازم','high',[['high','مرتفع'],['medium','متوسط / منخفض']]),yesNo('rely','هل يدعم الاختبار الاعتماد على الرقابة؟'),choice('ratio','الخطأ المتوقع كنسبة من TM','5',[0,5,10,20,40].map(k=>[String(k),`${k}%`])),choice('band','عمود TM في الجدول','auto',[['auto','مطابقة القيمة المدرجة حرفيًا'],...bands.map((k,i)=>[String(i),k])])],
      formula:'صافي المجتمع = الإجمالي − البنود المستهدفة. TM% = TM ÷ الصافي × 100. الثقة حسب الخطر والاعتماد. حجم الاختبار من خلية الجدول، مع حصر الاختبار في كل المجتمع إذا كان العدد أقل منها.',
      scope:'وثّق المصالحة ووحدة السحب والفترة والاكتمال. تعيين الأعمدة بين النقاط، والعمود <50% المتداخل، يحتاجان أساسًا معتمدًا. لا تستنتج المعاينة الملائمة من قيمة العينة وحدها، ولا تُسقط بنودًا مستهدفة على باقي المجتمع.',
      run(v) {
        const base=v.population-v.target;
        valid(base>0,'يجب أن تكون قيمة البنود المستهدفة أقل من إجمالي المجتمع.');
        const ratio=v.tm/base*100;
        const confidence=v.risk==='high'?(v.rely==='yes'?75:90):(v.rely==='yes'?50:75);
        const row=todTable[v.ratio][confidence];
        const exact=ratio<=0.5?10:limits.findIndex((value,i)=>i!==0&&point(value,ratio));
        let idx=v.band==='auto'?exact:Number(v.band);
        const warnings=[];
        if (v.ratio==='0') warnings.push('نسبة الخطأ المتوقع 0% تتطلب أساسًا موثقًا للاعتقاد بخلو المجتمع من التحريف.');
        if (ratio<0.5) warnings.push('آخر عمود منشور يجمع نسب ≤0.5%. قيّم مدى كفاية حجم الجدول خصوصًا إذا كانت النسبة أدنى بكثير.');
        if (idx===0 && ratio>=50) {idx=-1; warnings.push('العمود المعنون <50% لا يطابق النسبة المدخلة.');}
        if (point(ratio,50)) warnings.push('نسبة 50% نفسها غير مُعينة في الجدول التعليمي: العمود الأول «<50%» لا يشمل 50%؛ حدّد العمود بحكمك المهني ووثّق الأساس.');
        if (idx>=0 && v.band!=='auto' && idx!==exact) warnings.push('العمود اختير يدويًا. وثّق أساس استخدامه بحكمك المهني قبل تثبيت الحجم.');
        if (idx<0) warnings.push('لتحديد حجم العينة، حدّد عمود TM بحكمك المهني من القيم المنشورة أدناه ووثّق الأساس.');
        const metrics=[m('قيمة المجتمع الخاضع للسحب',base),p('نسبة TM',ratio),p('الثقة',confidence)];
        if(idx<0) metrics.push(t('حالة تعيين العمود',`لا خلية مطابقة حرفيًا — TM% = ${amount(ratio)}%`));
        if(idx>=0) {
          const count=Math.min(v.items,row[idx]);
          metrics.push(t('عمود TM',bands[idx]),n('خلية الجدول',row[idx]),n('عدد وحدات الاختبار',count));
          if(count===v.items) warnings.push('اختبر جميع الوحدات المتبقية بحسب العدد المدخل.');
          else metrics.push(n('فاصل سحب بالعدد',v.items/count));
        }
        const grid=table(['عمود TM المنشور','العدد عند الثقة المختارة'],bands.map((band,i)=>[band,row[i]]));
        return result(metrics,warnings.join(' '),grid);
      }
    },
    {
      id:'systematic', group:'audit', title:'محاكاة السحب المنتظم', en:'Systematic selection · sampling interval', tag:'تمرين اختيار',
      description:'جرّب تغيير حجم العينة ونقطة البدء لترى أرقام الوحدات المختارة من قائمة مرقمة.',ref:auditStandard('ISA 530.8 وAppendix 4'),
      fields:[integer('population','عدد الوحدات في المجتمع بعد المصالحة',257,10000000,1),integer('sample','عدد الوحدات المطلوب اختبارها',25,120,1),percent('start','موضع البدء داخل الفاصل الأول',37,{max:99.999999})],
      formula:'الفاصل = عدد الوحدات ÷ عدد الاختبارات. رقم الوحدة = 1 + الجزء الصحيح من (الفاصل × معامل البدء + الفاصل × ترتيب السحب من صفر).',
      scope:'تمرين على مجتمع وحدات معدودة مرتبة، وليس معاينة وحدات نقدية. اختيار البدء يدويًا هنا للتعلّم. سجّل مصدر بدء عشوائي مناسب للعمل والتغطية، وتحقق من أن ترتيب المجتمع لا يتضمن نمطًا دوريًا يوافق الفاصل.',
      run(v) {
        valid(v.sample>=1&&v.sample<=v.population,'عدد وحدات الاختبار يجب أن يكون بين 1 وعدد وحدات المجتمع.');
        const interval=v.population/v.sample, offset=interval*v.start/100;
        const rows=Array.from({length:v.sample},(_,i)=>[i+1,Math.min(v.population,Math.floor(offset+i*interval)+1)]);
        return result([n('فاصل السحب',interval),n('أول وحدة',rows[0][1]),n('آخر وحدة',rows[rows.length-1][1])],'اربط كل رقم بمعرف العينة الثابت في نسخة المجتمع المحفوظة. عند وجود نمط ذي علاقة بالفاصل، غيّر ترتيب المجتمع على أساس موثق أو اختر طريقة أخرى.',table(['ترتيب السحب','رقم الوحدة في قائمة المجتمع'], rows));
      }
    },
    {
      id:'toc', group:'audit', title:'اختبارات أدوات الرقابة — جدول تعليمي', en:'TOC · control operation', tag:'مثال تعليمي',
      description:'اختبر أثر تكرار الرقابة والإخفاقات على الحد الأدنى والتوسعة. جداول تعليمية افتراضية لأغراض التدريب — ليست في ISA 530 / ISA 330؛ الحجم حكم مهني موثق.',ref:auditStandard('ISA 330.8–17 · ISA 530.12–13، 15'),
      fields:[choice('freq','طبيعة الرقابة وتكرارها','daily',[['daily','يدوية يومية / عدة مرات في اليوم'],['weekly','يدوية أسبوعية'],['monthly','يدوية شهرية'],['quarter','يدوية ربع سنوية'],['annual','يدوية سنوية'],['auto','رقابة تطبيق آلية']]),yesNo('itgc','هل تدعمها رقابات ITGC فعّالة؟'),integer('initial','الوحدات المختبرة في الاختبار الأولي',25,100000),integer('failed','الإخفاقات في الاختبار الأولي',1,100000),integer('extension','عدد الوحدات المختبرة في التوسعة',0,100000),integer('failed2','الإخفاقات في التوسعة',0,100000)],
      formula:'الحدود الأولية لليومي / الأسبوعي / الشهري / ربع السنوي / السنوي هي 25 / 5 / 3 / 2 / 1. تمديد اليومي +15 لإخفاق واحد و+30 لإخفاقين، والأسبوعي +10 لإخفاق واحد.',
      scope:'الحدود الدنيا كما وردت في الجدول. افحص سبب كل انحراف، وحدد نطاق الاختبار وفترة الاعتماد. التوسعة للرقابة الآلية مشروطة بالجدول كاملًا، والحد الأولي لكل رقابة ونوع معاملة. عند تجاوزه أو اختلاف ظروف المجتمع استشر مراجع المنهجية.',
      run(v) {
        const minimum={daily:25,weekly:5,monthly:3,quarter:2,annual:1,auto:1}[v.freq];
        valid(v.failed<=v.initial && v.failed2<=v.extension,'الإخفاقات لا يمكن أن تتجاوز البنود المختبرة في أي مرحلة.');
        if(v.freq==='auto'&&v.itgc!=='yes') return result([t('النتيجة','يُعاد تصميم الاختبار')],'أساس اختبار تطبيق واحد يفترض فعالية ITGC. قيّم أثر عدم كفاية الأدلة على الرقابة والتصميم البديل.');
        let required=0;
        if(v.freq==='daily'&&v.failed<=2) required=v.failed*15;
        if(v.freq==='weekly'&&v.failed===1) required=10;
        if(v.freq==='auto'&&v.failed===1) required=12;
        if(v.initial<minimum) return result([n('الحد الأولي',minimum),n('المختبر أوليًا',v.initial),t('النتيجة','الحد الأولي غير مكتمل')]);
        if(v.freq==='daily'&&v.failed>2) return result([n('الحد الأولي',minimum),n('الإخفاقات الملحوظة',v.failed),t('النتيجة','يتجاوز مسارات التوسعة المدرجة')],'راجع أثر الإخفاقات على خطر الرقابة وعدّل الاستجابة قبل افتراض إمكانية الاعتماد.');
        let outcome='مُرضٍ مبدئيًا في الجدول';
        if(v.failed2>0||v.failed>0&&required===0) outcome='غير مُرضٍ في الجدول';
        else if(v.extension<required) outcome='توسعة مطلوبة قبل الاستنتاج';
        const note=v.freq==='auto'&&required?'وردت توسعة 12 مع إحالة بعلامتي نجمة. راجع شروط تطبيقها ووثّق قرار الاعتماد.':'تحقق من سبب وطبيعة الانحراف والإجراءات البديلة. النتيجة لا تُغني عن الحكم بشأن الاعتماد.';
        return result([n('الحد الأولي',minimum),n('التوسعة الجدولية',required),n('إجمالي البنود المختبرة',v.initial+v.extension),t('النتيجة',outcome)],note);
      }
    },
    {
      id:'ipe', group:'audit', title:'اختبار موثوقية تقرير المنشأة', en:'IPE · completeness and accuracy', tag:'مثال تعليمي',
      description:'حدّد اختبار موثوقية التقرير الذي تعتمد عليه، مثل أعمار الذمم أو سجل تكلفة المشاريع. جداول تعليمية افتراضية لأغراض التدريب — ليست في ISA 530 / ISA 330؛ الحجم حكم مهني موثق.',ref:auditStandard('ISA 500.9 · ISA 265'),
      fields:[integer('rows','بنود التقرير',180,1e9,1),choice('risk','خطر استخدام بيانات التقرير','high',[['low','أقل'],['high','أعلى']]),integer('tested','عدد البنود المختبرة',25,1e9),integer('errors','الفروق غير المفسرة',1,1e9)],
      formula:'المجتمع ≤50: حد أدنى 5 أو 10. من 51 إلى 250: 15 أو 25. أكثر من 250: 25 أو 40. اختبر الكل إذا كان المجتمع أصغر من الحد.',
      scope:'طابق العدد والإجمالي بالمصدر، واختبر الاكتمال من مصدر مستقل إلى التقرير والدقة على مستوى الحقول. عالج أي استثناء بتحقيق السبب والأثر واختبار التصحيح أو البديل.',
      run(v) {
        valid(v.tested<=v.rows&&v.errors<=v.tested,'تحقق من أن المختبر ضمن المجتمع وأن عدد الفروق ضمن المختبر.');
        const lower=v.rows<=50?5:v.rows<=250?15:25, higher=v.rows<=50?10:v.rows<=250?25:40, minimum=Math.min(v.rows,v.risk==='high'?higher:lower);
        return result([n('الحد الأدنى للعدد',minimum),n('الوحدات المختبرة',v.tested),n('الفروق',v.errors)],v.errors?'حقق في جميع الفروق. تعامل مع الخطأ كمنهجي إلى أن يتبين بدليل أنه معزول.':v.tested<minimum?'استكمل العدد المطلوب ووثّق الاختيار والتغطية.':'وثّق الأدلة المتعلقة بصحة الاستخراج واكتمال التقرير ودقته قبل الاعتماد.');
      }
    },
    {
      id:'deficiency-severity', group:'audit', title:'محرك خطورة أوجه القصور في الرقابة الداخلية', en:'Deficiency severity · likelihood × potential magnitude', tag:'منهجية الموقع · ISA 265',
      description:'قيّم خطورة قصور رقابي بضرب الاحتمالية في الحجم المحتمل للتحريف — لا في التحريف الفعلي — مع خطوة تجميع لأوجه القصور المرتبطة وأثر الضوابط التعويضية.',
      ref:auditStandard('ISA 265.6–11 وA5–A30'),
      fields:[choice('likelihood','احتمالية أن يؤدي القصور إلى تحريف مستقبلي','reasonable',[['remote','بعيدة (Remote)'],['reasonable','احتمالية معقولة — أكثر من بعيدة'],['high','مرتفعة']]),money('potential','الحجم المحتمل الأقصى للتحريف من هذا القصور',900000,{min:0}),money('related','حجم محتمل إضافي من أوجه قصور مرتبطة (نفس الحساب/التأكيد/السبب الجذري)',300000),money('materiality','الأهمية النسبية الكلية للقوائم',1000000,{min:0.01}),money('specific','أهمية نسبية خاصة أدنى للعنصر المتأثر (0 = لا تنطبق)',0),choice('central','هل القصور في ضابط مركزي؟ (رقابة بيئة الرقابة/مكافحة الغش/إقفال الفترة/أطراف ذات علاقة)','no',[['yes','نعم'],['no','لا']]),yesNo('fraudSuscept','هل العملية عرضة للخسارة أو الغش بطبيعتها؟','no'),choice('compensating','الضابط التعويضي عن القصور نفسه','none',[['none','لا يوجد ضابط تعويضي'],['design','يوجد بتصميم ملائم لكن لم تُختبر فعالية تشغيله'],['tested','يوجد واختُبرت فعالية تشغيله ويثبت أنه يعالج الهدف نفسه بدقة كافية']])],
      formula:'منهجية تعليمية خاصة بالموقع لتنظيم الحكم الذي يطلبه ISA 265.7–9 — المعيار نفسه لا يفرض مصفوفة ولا نسبًا: الحجم المحتمل الكلي = الحجم المحتمل للقصور + الحجم المحتمل لأوجه القصور المرتبطة به (خطوة التجميع). يُقارن الحجم المحتمل الكلي بالأهمية الأدنى المنطبقة (الأهمية الخاصة إن وُجدت وإلا الكلية). الاحتمالية «المعقولة» تعني أكثر من بعيدة. الضابط التعويضي المختبر الفعّال يخفّض درجة الاحتمالية المستخدمة في هذا التمرين درجة واحدة، ولا يمحو القصور.',
      scope:'القصور المهم (Significant deficiency) هو قصور — أو مجموعة أوجه قصور — مهم بحسب الحكم المهني بدرجة تستحق لفت انتباه المكلفين بالحوكمة (ISA 265.6(ب)). لا يشترط وقوع تحريف فعلي: قصور لم ينتج عنه أي تحريف بعد قد يكون مهمًا إذا كان الحجم المحتمل جوهريًا والاحتمالية أكثر من بعيدة. عوامل الأهمية في ISA 265.A5–A6 تشمل: احتمالية تحريفات مستقبلية، وقابلية الأصول أو الالتزامات المرتبطة للخسارة أو الغش، وذاتية وتعقيد الأحكام، والمبالغ المالية المعرضة، وحجم النشاط الحالي والمتوقع مستقبلًا في الحساب أو فئة المعاملات، وأهمية الضابط لعملية التقرير المالي، وسبب الاستثناءات وتكرارها، وتفاعل القصور مع أوجه قصور أخرى. الضابط التعويضي لا يخفّف الخطورة إلا إذا حقق هدف الضابط القاصر نفسه، وغطى الفترة نفسها، وكان دقيقًا بما يكفي، وقُيّم تصميمه — وفعالية تشغيله عند الاعتماد عليه في التخفيف. الناتج هنا نقطة انطلاق موثقة للحكم، لا بديل عنه: وثّق العوامل والأساس، وناقش القصور مع الإدارة أولًا (إلا عند الشك في نزاهتها)، ثم بلّغ المهم منه كتابةً إلى المكلفين بالحوكمة في الوقت المناسب.',
      run(v) {
        valid(v.potential+v.related>0,'أدخل حجمًا محتملًا أكبر من صفر للقصور أو لأوجه القصور المرتبطة به.');
        const applicable=v.specific>0?Math.min(v.materiality,v.specific):v.materiality;
        const total=v.potential+v.related;
        const ratio=total/applicable*100;
        let like=v.likelihood;
        if(v.compensating==='tested'&&like==='high') like='reasonable';
        else if(v.compensating==='tested'&&like==='reasonable') like='remote';
        const magBand=ratio>=100?'جوهري أو أكبر':ratio>=50?'قريب من الجوهري (≥50% من الأهمية المنطبقة)':'دون نصف الأهمية المنطبقة';
        let verdict='قصور غير مهم — يُبلَّغ للإدارة عند الاقتضاء';
        if(like!=='remote'&&ratio>=100) verdict='قصور مهم — يُبلَّغ كتابةً إلى المكلفين بالحوكمة';
        else if(like!=='remote'&&(ratio>=50||v.central==='yes'||v.fraudSuscept==='yes')) verdict='مرشح قوي للقصور المهم — يلزم حكم موثق قبل الإغلاق';
        const warn=verdict!=='قصور غير مهم — يُبلَّغ للإدارة عند الاقتضاء';
        let note=like==='remote'?'الاحتمالية بعيدة في هذا التمرين: لا يبلغ القصور حد الأهمية مهما كبر الحجم المحتمل وحده، لكن أعد التقييم إذا تغيرت الاحتمالية أو تراكمت أوجه قصور مرتبطة.':'الحجم المحتمل — لا الفعلي — هو أساس الحكم: قصور بلا أي تحريف واقع بعد قد يكون مهمًا.';
        if(v.related>0) note+=' جُمعت أوجه القصور المرتبطة (الحساب أو التأكيد أو المكوّن أو الموقع أو السبب الجذري نفسه) وقُيّمت مجتمعة قبل الاستنتاج، كما يطلب تقييم كل قصور منفردًا ومجتمعًا.';
        if(v.compensating==='design') note+=' الضابط التعويضي مصمم فقط ولم تُختبر فعاليته: لا تخفيف في هذا التمرين حتى يُختبر تشغيله وتثبت دقته وتغطيته للهدف والفترة.';
        if(v.compensating==='tested') note+=' الضابط التعويضي المختبر خفّض درجة الاحتمالية المستخدمة درجة واحدة؛ القصور نفسه قائم ويُوثَّق ويُبلَّغ بحسب نتيجته بعد التخفيف، ولا يُمحى.';
        if(v.central==='yes') note+=' القصور في ضابط مركزي (بيئة رقابة أو مكافحة غش أو إقفال فترة أو أطراف ذات علاقة) يرفع وزنه النوعي حتى لو كان الحجم المحتمل وحده دون الأهمية.';
        const grid=table(['الاحتمالية \\ الحجم المحتمل','دون 50% من الأهمية','50% إلى دون الأهمية','جوهري أو أكبر'],[['بعيدة','غير مهم','غير مهم','غير مهم — أعد التقييم عند تغيّر الاحتمالية'],['أكثر من بعيدة','غير مهم عادة','مرشح قوي للمهم','مهم'],['مرتفعة','مرشح عند عوامل نوعية','مرشح قوي للمهم','مهم']]);
        return result([m('الحجم المحتمل الكلي (بعد التجميع)',total),m('الأهمية المنطبقة للمقارنة',applicable),p('الحجم المحتمل كنسبة من الأهمية المنطبقة',ratio),t('شريط الحجم المحتمل',magBand),t('الاحتمالية المستخدمة بعد الضابط التعويضي',like==='remote'?'بعيدة':like==='reasonable'?'أكثر من بعيدة':'مرتفعة'),t('نتيجة الخطورة (منهجية الموقع)',verdict)],note,grid,warn);
      }
    },
    {
      id:'analytics', group:'audit', title:'دقة التوقع وحد الفرق المقبول في الإجراءات التحليلية', en:'ISA 520 · expectation precision & acceptable difference', tag:'ISA 520 · تمرين تعليمي',
      description:'اربط دقة التوقع المطلوبة وحد الفرق المقبول بالمخاطر المقدّرة وموثوقية البيانات ودرجة التجزئة وقابلية العلاقة للتنبؤ، قبل مقارنة التوقع بالمبلغ المسجل.',
      ref:auditStandard('ISA 520.5–7 وA6–A16'),
      fields:[money('pm','الأهمية النسبية للتنفيذ PM',500000,{min:0.01}),choice('risk','خطر التحريف الجوهري المقدّر للتأكيد','high',[['significant','خطر مهم / خطر غش'],['high','مرتفع'],['moderate','متوسط'],['low','منخفض']]),choice('data','موثوقية بيانات بناء التوقع','independent',[['independent','مستقلة أو مختبرة (مصدر خارجي / IPE مختبر الدقة والاكتمال)'],['controls','داخلية مع ضوابط مختبرة الفعالية'],['untested','داخلية غير مختبرة']]),choice('disagg','درجة تجزئة التوقع','monthly',[['monthly','عالية: شهريًا و/أو بحسب المنتج أو الموقع أو المشروع'],['quarterly','متوسطة: ربع سنوي أو إجمالي بحسب القطاع'],['annual','منخفضة: إجمالي سنوي فقط']]),choice('predict','قابلية العلاقة للتنبؤ','stable',[['stable','مستقرة وقابلة للتنبؤ (عقدية / تشغيلية ثابتة)'],['variable','متغيرة لكن مفهومة العوامل'],['volatile','متقلبة أو جديدة أو خاضعة لتقدير كبير']])],
      formula:'المعاملات أدناه معاملات تدريبية لهذا التمرين فقط — لا يحدد ISA 520 أي نسبة أو معامل. حد الفرق المقبول = PM × معامل الخطر × معامل البيانات × معامل التجزئة × معامل قابلية التنبؤ. معاملات الخطر: مهم/غش 0.40، مرتفع 0.50، متوسط 0.65، منخفض 0.80. البيانات: مستقلة/مختبرة 1.00، داخلية بضوابط مختبرة 0.90، داخلية غير مختبرة 0.75. التجزئة: عالية 1.00، متوسطة 0.90، منخفضة 0.80. التنبؤ: مستقرة 1.00، متغيرة 0.85، متقلبة 0.70. الناتج دائمًا دون PM.',
      scope:'حد الفرق المقبول هو الحد الذي يُحقَّق في أي فرق يتجاوزه بين التوقع والمبلغ المسجل؛ وهو ليس «فرقًا مسموحًا به» يُترك دون نظر، ولا يغني بلوغه عن تقييم الفروق الأصغر إذا أشارت إلى نمط أو تحيز. اشتقاق الحد دون الأهمية النسبية للتنفيذ منهجية تدريبية للموقع: ISA 520.5(د)/A16 يتركان تحديده للحكم المهني في ضوء الأهمية النسبية دون تثبيته دون PM. الدقة هنا هي مدى قرب التوقع المطلوب من المبلغ الصحيح المتوقع: كلما ضاق الحد ازدادت الدقة المطلوبة وازدادت قدرة الإجراء على كشف تحريف جوهري. عند الخطر المهم أو خطر الغش، إذا اقتصرت الاستجابة على الإجراءات الجوهرية وحدها وجب أن تشمل اختبارات تفاصيل (ISA 330.21). اختبار بيانات المنشأة للدقة والاكتمال لا يجعلها مستقلة؛ الاستقلال صفة للمصدر لا نتيجة للاختبار. وثّق التوقع ومصدر بياناته والحد والنتيجة والتحقيق في ورقة عمل الإجراء التحليلي.',
      run(v) {
        const riskF={significant:0.40,high:0.50,moderate:0.65,low:0.80}[v.risk];
        const dataF={independent:1.00,controls:0.90,untested:0.75}[v.data];
        const disF={monthly:1.00,quarterly:0.90,annual:0.80}[v.disagg];
        const predF={stable:1.00,variable:0.85,volatile:0.70}[v.predict];
        valid([riskF,dataF,disF,predF].every(Number.isFinite),'اختر قيمة من كل قائمة.');
        const threshold=v.pm*riskF*dataF*disF*predF;
        const warn=v.risk==='significant'||v.data==='untested';
        const note=v.risk==='significant'
          ? 'خطر مهم أو خطر غش: ضيّق الحد كما هو محسوب؛ فإذا اقتصرت استجابتك على الإجراءات الجوهرية وحدها، وجب أن تشمل اختبارات تفاصيل مصممة خصيصًا لهذا الخطر (ISA 330.21)، واعتبر التحليل إجراءً مكملًا.'
          : v.data==='untested'
          ? 'البيانات الداخلية غير مختبرة: اختبر دقتها واكتمالها قبل الاعتماد على التوقع، أو احصل على بيانات من مصدر أكثر استقلالًا؛ فالحد الضيق لا يعوّض ضعف البيانات.'
          : 'حقّق في كل فرق يتجاوز الحد: طبّق معايير القبول العملية المستخلصة من ISA 520.7 وإرشاداته التطبيقية — تفسير معقول ومتسق مع الأدلة الأخرى ودقيق بما يكفي لتفسير الفرق ومؤيد بأدلة.';
        return result([m('حد الفرق المقبول (يُحقَّق فيما فوقه)',threshold),p('الحد كنسبة من PM',threshold/v.pm*100),m('الأهمية النسبية للتنفيذ PM',v.pm),t('الدقة المطلوبة','± '+asMoney(threshold)+' حول التوقع')],note,null,warn);
      }
    },
    {
      id:'screening', group:'audit', title:'فحص المجتمع بقاعدة فرز: من القاعدة إلى قائمة الشواذ', en:'Population screening · data-analysis analytics', tag:'ISA 520 · تمرين تعليمي',
      description:'طبّق قاعدة فرز (حد مبلغ أو نطاق نسبة) على مجتمع كامل من 120 دفعة لموردين ومقاولين لدى مطوّر عقاري افتراضي، واحصل على قائمة الشواذ الواجب التحقيق فيها — وتدرّب على وضعَي فشل الفرز: عدم تجانس المجتمع، وكثرة الشواذ.',
      ref:auditStandard('ISA 520.5–7 وA4–A16 · ISA 315 · ISA 500'),
      fields:[choice('rule','قاعدة الفرز','amount',[['amount','حد مبلغ: المدفوع يتجاوز حدًا'],['ratio','نطاق نسبة: المدفوع ÷ المعتمد خارج النطاق']]),choice('scope','نطاق تطبيق قاعدة المبلغ','all',[['all','قاعدة واحدة على المجتمع كله'],['project','حد لكل مشروع: مضاعف وسيط مدفوعات المشروع']]),money('threshold','حد المبلغ عند تطبيق قاعدة واحدة',500000,{min:0.01}),number('multiple','مضاعف الوسيط عند التطبيق لكل مشروع',3,{min:0.01}),percent('bandLo','الحد الأدنى لنطاق النسبة',90,{min:0.01}),percent('bandHi','الحد الأعلى لنطاق النسبة',105,{min:0.01,max:200})],
      formula:'الفرز آلي على المجتمع الافتراضي كله (120 دفعة، إجماليها 35,344,660 ريالًا): قاعدة المبلغ تقارن المدفوع بالحد — حدًا واحدًا للمجتمع، أو مضاعفًا لوسيط مدفوعات مشروع البند عند التطبيق لكل مشروع (الوسائط: الشمالية 62,744.5؛ الوسط 120,162؛ المرافق 241,364.5؛ البنية التحتية 781,498.5 ريال) — وقاعدة النسبة تقارن المدفوع ÷ المعتمد بالمستخلص بحدَّي النطاق. المجتمع ثابت ببنوده المزروعة فلا تتغير النتائج بين التشغيلات.',
      scope:'الفرز التحليلي بأدوات تحليل البيانات إجراء مساعد لا دليل بذاته: في تقييم المخاطر يوجّه الانتباه إلى البنود غير الاعتيادية (ISA 315)، وكإجراء جوهري تحليلي لا يقوم دليلًا إلا مبنيًا على توقع مستقل وحدّ فرق مقبول منضبط بالمخاطر كما في أداة دقة التوقع المرافقة (ISA 520.5–7)؛ ومخرجاته قائمة بنود للتحقيق لا قائمة تحريفات. وضعا الفشل المدرَّبان هنا: (1) عدم تجانس المجتمع — مشاريع بمقاسات مختلفة أصلًا لا تصلح لها قاعدة مبلغ واحدة؛ (2) الحجم — شواذ كثيرة تعني قاعدة خاطئة لا مجتمعًا فاسدًا، فأعد بناء التوقع بدل مطاردة القائمة. قبل الاعتماد على بيانات المجتمع اختبر دقتها واكتمالها (IPE) كما في استوديو العينات، ووثّق القاعدة ومصدر البيانات وموثوقيتها والنتيجة ومتابعة كل شاذ.',
      run(v) {
        const ratioOf = row => row.paid / row.certified * 100;
        let outliers, ruleText;
        if (v.rule === 'ratio') {
          valid(v.bandLo > 0 && v.bandHi > 0, 'حدود نطاق النسبة يجب أن تكون موجبة.');
          valid(v.bandLo < v.bandHi, 'الحد الأدنى لنطاق النسبة يجب أن يقل عن الحد الأعلى.');
          outliers = screenPop.filter(row => ratioOf(row) < v.bandLo || ratioOf(row) > v.bandHi);
          ruleText = `نسبة المدفوع إلى المعتمد خارج ${amount(v.bandLo)}% – ${amount(v.bandHi)}%`;
        } else if (v.scope === 'project') {
          valid(v.multiple > 0, 'مضاعف الوسيط يجب أن يكون موجبًا.');
          outliers = screenPop.filter(row => row.paid > v.multiple * screenMedians[row.projectIndex]);
          ruleText = `المدفوع يتجاوز ${amount(v.multiple)} × وسيط مدفوعات مشروع البند`;
        } else {
          valid(v.threshold > 0, 'حد المبلغ يجب أن يكون موجبًا.');
          outliers = screenPop.filter(row => row.paid > v.threshold);
          ruleText = `المدفوع يتجاوز ${asMoney(v.threshold)}`;
        }
        const outValue = outliers.reduce((total, row) => total + row.paid, 0);
        const share = outliers.length / screenPop.length * 100;
        const byProject = screenProjects.map((project, p) => outliers.filter(row => row.projectIndex === p).length);
        const concentration = outliers.length ? Math.max(...byProject) / outliers.length * 100 : 0;
        const warn = share > 15 || concentration >= 70;
        let note;
        if (!outliers.length) note = 'لا شواذ بهذه القاعدة: لا تستنتج سلامة المجتمع؛ فربما كانت القاعدة أوسع من أن تكشف شيئًا. راجع التوقع الذي بُنيت عليه القاعدة وجرّب تضييقها، واعلم أن غياب الشواذ ليس دليل مراجعة بذاته.';
        else if (share > 15) note = `الشواذ ${outliers.length} بندًا (${amount(share)}% من بنود المجتمع) — أكثر من أن تُتابَع بندًا بندًا بكفاءة: عند هذا الحجم تكون القاعدة هي المشكلة لا المجتمع. أعد بناء التوقع — تجزئة بحسب المشروع أو قاعدة نسبة بلا مقاس — بدل مطاردة القائمة كلها.`;
        else if (concentration >= 70) note = `تتركّز الشواذ في مشروع واحد (${amount(concentration)}% منها): علامة عدم تجانس المجتمع؛ فمقاسات المشاريع مختلفة أصلًا والقاعدة الواحدة تظلم المشروع الأكبر. طبّق القاعدة لكل مشروع على حدة أو استخدم قاعدة نسبة.`;
        else note = 'قائمة شواذ قابلة للمتابعة: حقّق في كل بند منها (المستخلص المعتمد، العقد، اعتماد الدفع، اللاحق للإقفال)؛ فالشاذ مؤشر يستوجب التحقيق لا تحريف مثبت، والفرز وحده ليس دليلًا.';
        if (v.rule === 'ratio' && outliers.length) note += ' قاعدة النسبة بلا مقاس: لهذا لا يظلمها اختلاف مقاسات المشاريع كما يحدث مع حد المبلغ الواحد.';
        const rows = outliers.map(row => [row.id, row.project, amount(row.paid), amount(row.certified), amount(ratioOf(row)) + '%']);
        return result([n('بنود المجتمع', screenPop.length), m('إجمالي قيمة المجتمع', screenTotal), n('بنود الشواذ', outliers.length), p('الشواذ من بنود المجتمع', share), m('قيمة الشواذ', outValue), t('القاعدة المطبقة', ruleText)], note, outliers.length ? table(['المعرّف', 'المشروع', 'المدفوع (ر.س)', 'المعتمد بالمستخلص (ر.س)', 'المدفوع ÷ المعتمد'], rows) : null, warn);
      }
    },
    {
      id:'rollforward', group:'audit', title:'ترحيل المخزون بين تاريخ العدّ وتاريخ التقرير', en:'Roll-forward / roll-back · inventory bridging', tag:'ISA 501',
      description:'ابنِ جسرًا كميًا بين كمية عدٍّ أُجري في تاريخ آخر غير تاريخ التقرير وبين قائمة المخزون النهائية، وقارن الناتج بالمسجل.',ref:auditStandard('ISA 501.5'),
      fields:[choice('direction','اتجاه الجسر','forward',[['forward','العدّ قبل تاريخ التقرير — ترحيل للأمام'],['back','العدّ بعد تاريخ التقرير — استرداد للخلف']]),number('counted','الكمية المعدودة في تاريخ العدّ (وحدة)',12400,{min:0}),number('receipts','الكميات الواردة بين التاريخين (وحدة)',3150,{min:0}),number('issues','الكميات الصادرة (مبيعات وصرف) بين التاريخين (وحدة)',2780,{min:0}),number('recorded','الكمية المسجلة في قائمة المخزون النهائية بتاريخ التقرير (وحدة)',12760,{min:0}),integer('gap','عدد الأيام بين تاريخ العدّ وتاريخ التقرير',11,3660,0),choice('controls','الرقابة على حركات المخزون في الفترة الفاصلة','effective',[['effective','رقابة فعالة وسجلات مستمرة مختبرة'],['weak','رقابة ضعيفة أو سجلات مستمرة غير مختبرة'],['periodic','نظام جرد دوري — لا سجلات مستمرة للحركات']])],
      formula:'الترحيل للأمام: الكمية المتوقعة بتاريخ التقرير = المعدودة + الوارد − الصادر في الفترة الفاصلة. الاسترداد للخلف: الكمية المتوقعة بتاريخ التقرير = المعدودة لاحقًا − الوارد في الفترة الفاصلة + الصادر فيها. الفرق = المسجل − المتوقع.',
      scope:'يتطلب ISA 501.5 إجراءات للحصول على أدلة بأن التغيرات في المخزون بين تاريخ العدّ وتاريخ القوائم مسجلة تسجيلًا صحيحًا؛ والحاسبة تبني الجسر الكمي فقط ولا تغني عن اختبار حركات الفترة الفاصلة نفسها (مستندات الاستلام والصرف والقطع الزمني على جانبي التاريخين). عوامل توسيع عمل الجسر: فعالية الرقابة على الحركات، والخطر المقدر للمخزون، وطول الفجوة الزمنية، وحجم وطبيعة النشاط فيها. إرشاد عملي خاص بالموقع (لا نص عليه في ISA 501.5): إرشاد عملي خاص بالموقع (لا نص عليه في ISA 501.5): في نظام الجرد الدوري لا توجد سجلات حركات يُبنى عليها الجسر، فيقتصر القبول على فجوة قصيرة أو توقف مُتحقق منه عن الحركة؛ وخلاف ذلك يُطلب عدٌّ عند تاريخ التقرير أو تُنفذ إجراءات بديلة، مع تقييم أثر تعذر الأدلة وفق ISA 705. عتبة 31 يومًا المستخدمة في قرار هذه الأداة عتبة استرشادية خاصة بالأداة، ولا يحدد ISA 501 أي حدّ بالأيام. اختبر الوارد والصادر بعينة من مستنداتهما، وتأكد أن كل حركة دخلت الجسر مرة واحدة فقط وأن البضاعة بالطريق عولجت باتساق مع شروط انتقال الملكية.',
      run(v) {
        const forward=v.direction==='forward';
        const expected=forward?v.counted+v.receipts-v.issues:v.counted-v.receipts+v.issues;
        const diff=v.recorded-expected;
        const rows=[['الكمية المعدودة في تاريخ العدّ',v.counted],['الكميات الواردة بين التاريخين',forward?v.receipts:-v.receipts],['الكميات الصادرة بين التاريخين',forward?-v.issues:v.issues],['الكمية المتوقعة بتاريخ التقرير',expected],['الكمية المسجلة في قائمة المخزون النهائية',v.recorded],['الفرق (المسجل − المتوقع)',diff]];
        const warn=v.controls!=='effective'||v.gap>31||diff!==0;
        let decision='قبول الجسر مع اختبار حركات الفترة الفاصلة';
        if(v.controls==='periodic') decision='الجسر غير كافٍ وحده في نظام الجرد الدوري';
        else if(v.controls==='weak'||v.gap>31) decision='وسّع عمل الجسر أو اطلب عدًّا عند تاريخ التقرير';
        let note=diff===0?'طابق الجسرُ القائمةَ النهائية كميًا. وثّق اختبار مستندات الوارد والصادر والقطع الزمني قبل الاستنتاج على الوجود والاكتمال.':'يوجد فرق بين الجسر والقائمة النهائية: حقق في سببه (خطأ عدّ، حركة غير مسجلة، قطع زمني، أو تلف/سرقة) وقيّم أثره كتحريف محتمل قبل الاستنتاج.';
        if(v.controls==='periodic') note+=' لا سجلات مستمرة في النظام الدوري: لا يُقبل الترحيل إلا لفجوة قصيرة أو توقف مُتحقق منه عن الحركة، وإلا لزم عدٌّ عند تاريخ التقرير أو إجراءات بديلة.';
        else if(v.controls==='weak') note+=' الرقابة على الحركات ضعيفة أو غير مختبرة: وسّع اختبار مستندات الفترة الفاصلة ولا تعتمد على سجلات الحركات دون إعادة أداء.';
        if(v.gap>31&&v.controls==='effective') note+=' الفجوة تتجاوز شهرًا: حتى مع رقابة فعالة، قيّم ما إذا كان حجم النشاط في الفجوة يستلزم عدًّا أقرب إلى تاريخ التقرير.';
        return result([n('الكمية المتوقعة بتاريخ التقرير',expected),n('الفرق عن المسجل (وحدة)',diff),t('قرار الجسر',decision)],note,table(['البند','الكمية (وحدة)'],rows.map(([label,value])=>[label,amount(value)])),warn);
      }
    },
    {
      id:'projection', group:'report', title:'إسقاط تحريفات عينة اختبارات التفاصيل', en:'Misstatement projection', tag:'طريقة النسبة · مثال',
      description:'افصل التحريف المقاس في العينة عن الاستثناء الشاذ والبنود المختبرة بالكامل.',ref:auditStandard('ISA 530.13–15 وA18–A23 · ISA 450'),
      fields:[money('sub','قيمة مجتمع السحب بعد استبعاد البنود المستهدفة والبند الشاذ',10000000,{min:0.01}),money('sample','قيمة العينة الداخلة في الإسقاط',1000000,{min:0.01}),signed('sampleError','تحريفات العينة الداخلة في الإسقاط',25000),signed('anomaly','تحريف شاذ غير مصحح مستبعد من الإسقاط',25000),signed('targeted','تحريفات البنود المستهدفة غير المصححة',70000),money('tm','TM لمجتمع المعاينة',300000,{min:0.01})],
      formula:'التحريف المسقط = خطأ العينة ÷ قيمة العينة × مجتمعها. اجمع أثر البند الشاذ غير المصحح على المجتمع، واعرض أخطاء البنود المستهدفة في التقييم الإجمالي دون إسقاط.',
      scope:'هذا تمرين لطبقة واحدة وطريقة نسبة مبسطة. استخدم اتجاهًا ثابتًا لكل المبالغ. وجود تعويضات يستلزم تقييم التحريفات كلٌ بحسب طبيعته. استبعاد الشاذ يتطلب درجة عالية من اليقين بعد إجراءات إضافية. الإسقاط نقطة تقدير تخضع لخطر المعاينة.',
      run(v) {
        valid(v.sample<=v.sub,'قيمة العينة يجب ألا تتجاوز قيمة مجتمعها.');
        const projected=v.sampleError/v.sample*v.sub, sampled=projected+v.anomaly;
        const grand=sampled+v.targeted, breach=Math.max(Math.abs(sampled),Math.abs(grand))>=v.tm;
        return result([p('نسبة التحريف الموقعة',v.sampleError/v.sample*100),m('الإسقاط',projected),m('الإسقاط + البند الشاذ',sampled),m('الإجمالي مع الأخطاء المستهدفة',grand)],breach?(Math.abs(sampled)>=v.tm?'بلغ تقدير تحريف مجتمع المعاينة حد TM أو تجاوزه. اطلب التحقيق والتصحيح أو وسّع/عدّل إجراءات المراجعة.':'الإجمالي الشامل للبنود المستهدفة بلغ حد TM أو تجاوزه وإن كان تقدير مجتمع المعاينة وحده دونه؛ قيّم الأثر الكلي قبل الاستنتاج.'):'افحص مدى اقتراب التقدير من TM، وخطر المعاينة، وأي تحريفات نوعية قبل الاستنتاج.',null,breach);
      }
    },
    {
      id:'sum', group:'report', title:'تمرين مصغر (3 بنود) على منطق ملخص التحريفات — ليس أداة تجميع لملف حقيقي', en:'SUM · uncorrected misstatements', tag:'ISA 450 · مثال تعليمي',
      description:'جمّع التحريفات بحسب فئتها وحالة تصحيحها وأثرها النوعي. تمرين مكوّن من 3 بنود فقط — التجميع الحقيقي وفق ISA 450 غير محدود البنود، ويشمل تقييم أثر التحريفات غير المصححة من فترات سابقة.',ref:auditStandard('ISA 450.5–15 وA2–A3'),
      fields:[money('om','الأهمية الكلية النهائية',700000,{min:0.01}),money('pm','الأهمية النسبية للتنفيذ النهائية',350000,{min:0.01}),...[[180000,'factual','open'],[190000,'judgmental','open'],[-40000,'projected','fixed']].flatMap(([value,kind,status],j)=>{const i=j+1;return [caseNumber(i,'قيمة التحريف الموقّعة',value),choice('kind'+i,'فئة التحريف '+i,kind,[['factual','واقعي'],['judgmental','حكمي'],['projected','مسقط']]),choice('status'+i,'حالة التصحيح '+i,status,[['open','غير مصحح'],['fixed','مصحح']]),yesNo('qual'+i,'دلالة نوعية أو شك في التفاهة '+i,'no')];})],
      formula:'CTT في هذا المثال التعليمي = 5% من OM. تعرض الحاسبة القيم المطلقة والمبالغ الموقعة، وتحسب الفروق غير المصححة منفصلة عن المصححة.',
      scope:'إشارة المبلغ حسب اتجاه الأثر الموحد. راجع كل تحريف على حدة وآثار الفترات السابقة والإفصاحات. لا تعتمد صافي الفروق وحده. تجاوز PM مؤشر لمراجعة الإجراءات والنظر في الاستشارة الفنية، والحكم النهائي يراعي الحجم والطبيعة والظروف.',
      run(v) {
        valid(v.pm<v.om,'الأهمية النسبية للتنفيذ يجب أن تقل عن الأهمية الكلية.');
        const ctt=v.om*.05, open=[], types={factual:'واقعي',judgmental:'حكمي',projected:'مسقط'}, rows=[];
        for(let i=1;i<=3;i++) {
          const value=v['amount'+i], qualitative=v['qual'+i]==='yes', uncorrected=v['status'+i]==='open';
          const include=qualitative||Math.abs(value)>=ctt;
          if(include&&uncorrected) open.push({value,qualitative});
          rows.push([i,types[v['kind'+i]],asMoney(value),uncorrected?'غير مصحح':'مصحح',!uncorrected?'مصحح — لا يدخل في غير المصحح':include?'يُجمع':'دون CTT مع افتراض التفاهة الواضحة']);
        }
        const magnitude=open.reduce((a,b)=>a+Math.abs(b.value),0), net=open.reduce((a,b)=>a+b.value,0);
        let note='اطلب التصحيح وقيّم الأثر الكمي والنوعي مع عوامل الفترات السابقة.';
        if(magnitude>=v.om) note='راجع التحريفات فرديًا ومجمعةً وأثر عدم التصحيح على الرأي. الإجمالي المطلق مستوى تحرٍّ في هذا التمرين.';
        else if(magnitude>=v.pm) note='اطلب التصحيح وقيّم الحاجة لإجراءات إضافية أو استشارة فنية عند الحاجة.';
        if(open.some(item=>item.qualitative)) note+=' توجد دلالة نوعية تتطلب تقييمًا مستقلًا مهما كان المبلغ.';
        return result([m('CTT',ctt),m('صافي غير المصحح',net),m('إجمالي غير المصحح دون مقاصة',magnitude),n('بنود غير مصححة مجمّعة',open.length)],note,table(['البند','الفئة','المبلغ','الحالة','المعالجة'],rows));
      }
    },
    {
      id:'opinion', group:'report', title:'مسار الرأي في تقرير المراجع', en:'Opinion decision · ISA 705 & ISA 570', tag:'تمرين قرار',
      description:'اختبر الفرق بين تحريف مثبت وقصور أدلة، ثم قيّم حالة الاستمرارية.',ref:auditStandard('ISA 700 · ISA 705.5–10 · ISA 706 · ISA 570'),
      fields:[choice('kind','طبيعة المسألة','scope',[['none','أدلة كافية ولا تحريف جوهري'],['actual','تحريف مثبت'],['scope','تعذر الحصول على أدلة كافية']]),triage('material','هل الأثر أو الأثر المحتمل جوهري؟','yes'),triage('pervasive','هل الأثر أو المحتمل منتشر؟','no'),choice('gc','الاستمرارية في سيناريو مستقل','normal',[['normal','الأساس مناسب ولا عدم تأكد جوهري'],['disclosed','الأساس مناسب وعدم التأكد الجوهري مفصح عنه كفاية'],['underdisclosed','عدم تأكد جوهري مع إفصاح غير كافٍ'],['wrong','استخدام أساس الاستمرارية غير مناسب']])],
      formula:'تحريف جوهري غير واسع: متحفظ. تحريف جوهري واسع: معاكس. قصور أدلة جوهري غير واسع: متحفظ. قصور أدلة يحتمل آثارًا جوهرية واسعة: امتناع.',
      scope:'تُقيّم الأسباب المتزامنة جماعيًا. منتشر قد يشمل أثرًا غير محصور، أو جزءًا كبيرًا، أو إفصاحًا أساسيًا لفهم القوائم. راجع إصدار ISA 570 النافذ للفترة والولاية ومتطلبات عرض الاستمرارية.',
      run(v) {
        let opinion='غير معدَّل';
        if(v.kind!=='none'&&v.material==='pending') opinion='يُستكمل تقييم الجوهرية';
        if(v.kind!=='none'&&v.material==='yes') opinion=v.pervasive==='pending'?'يُستكمل تقييم الانتشار':v.pervasive==='no'?'متحفظ':v.kind==='actual'?'معاكس':'امتناع عن إبداء الرأي';
        const gc={normal:'لا أثر لهذا السيناريو على تعديل الرأي',disclosed:'قسم مستقل لعدم التأكد الجوهري عند كفاية الإفصاح، مع رأي غير معدَّل لهذه المسألة',underdisclosed:'رأي متحفظ أو معاكس بحسب مدى الانتشار',wrong:'رأي معاكس'}[v.gc];
        const final=v.gc==='wrong'?'معاكس — أساس الاستمرارية غير مناسب':opinion;
        return result([t('الرأي النهائي المجمّع',final),t('تحليل المسألة الأولى',opinion),t('أثر حالة الاستمرارية مستقلة',gc)],'النتيجتان تحليلان مستقلان. حرّر أساس الرأي بعد مراجعة جميع مسائل الإغلاق وتواصل الحوكمة. KAM أو لفت الانتباه لا يحل محل تعديل الرأي أو قسم عدم التأكد الجوهري.');
      }
    },
    {
      id:'opinion-carry', group:'report', title:'ترحيل الرأي المعدَّل عبر الفترات', en:'Comparatives carry-over · ISA 710', tag:'تمرين قرار',
      description:'حدّد حالة الفترة السابقة وموضع أثرها الباقي، واشتق معالجة تقرير الفترة الحالية عند عرض أرقام مقابلة.',ref:auditStandard('ISA 710.6–15 · ISA 510 · ISA 705'),
      fields:[choice('scenario','حالة الفترة السابقة','carry',[['carry','رأي سابق معدَّل ولم تُحسم المسألة'],['cleanfound','رأي سابق غير معدَّل واكتُشف الآن تحريف في الفترة السابقة'],['predecessor','الفترة السابقة راجعها مراجع سابق'],['unaudited','الفترة السابقة لم تُراجع قط']]),choice('reach','موضع الأثر الباقي (لحالتي الترحيل والاكتشاف)','both',[['both','أرقام الفترة الحالية والمقابلة معًا'],['comparability','الأرقام المقابلة / قابلية المقارنة فقط'],['resolved','حُسمت المسألة وعولجت وأُفصح عنها صحيحًا']]),yesNo('amended','هل عدّلت الإدارة القوائم السابقة وراجع المراجع التعديل؟ (لحالة الاكتشاف)','no')],
      formula:'اسأل أين يقع الأثر الباقي: في أرقام اليوم، أو في المقارنة وحدها، أو زال. موضع الأثر يحدد مدى الإشارة في أساس تعديل رأي الفترة الحالية.',
      scope:'يفترض المثال صيغة الأرقام المقابلة: رأي واحد على قوائم الفترة الحالية، والأرقام المقابلة جزء لا يتجزأ منها دون رأي منفصل. في صيغة القوائم المالية المقارنة يُبدى رأي على كل فترة وتختلف المعالجة.',
      run(v) {
        if(v.scenario==='predecessor') return result([t('معالجة التقرير','فقرة «أمر آخر» بعناصر المراجع السابق الثلاثة'),t('العناصر','راجعها مراجع سابق · نوع رأيه وأسباب تعديله إن وُجد · تاريخ تقريره')], 'تُدرج الفقرة ما لم يحظر القانون أو النظام الإفصاح عنها وقرر المراجع الإشارة إلى المراجع السابق (ISA 710.13). لا تُذكر أسماء في متن الفقرة التدريبية هنا؛ اتبع متطلبات ولايتك بشأن التسمية.');
        if(v.scenario==='unaudited') return result([t('معالجة التقرير','فقرة «أمر آخر»: الأرقام المقابلة غير مراجعة'),t('واجب باقٍ','إجراءات ISA 510 على الأرصدة الافتتاحية لا تسقط')], 'عدم مراجعة الفترة السابقة لا يعفي من أدلة الأرصدة الافتتاحية؛ فإن تعذّر الحصول على أدلة كافية بشأنها عُدّل رأي الفترة الحالية وفق ISA 705.');
        if(v.scenario==='cleanfound') {
          if(v.amended==='yes') return result([t('معالجة التقرير','تقرير جديد على القوائم المعدّلة + فقرة لفت انتباه'),t('محتوى لفت الانتباه','إشارة إلى الإيضاح الذي يشرح سبب تعديل القوائم السابقة وإلى التقرير السابق')], 'لفت الانتباه هنا ليس تعديلًا؛ الرأي على القوائم المعدّلة غير معدَّل بشأن التعديل ذاته متى عولج وأُفصح صحيحًا.');
          return result([t('معالجة التقرير','رأي معدَّل بشأن الأرقام المقابلة'),t('النوع','متحفظ أو معاكس بحسب جوهرية التحريف المكتشف وانتشاره')], 'الإدارة لم تعدّل: يبقى التحريف داخل الأرقام المقابلة المعروضة، فيُعدَّل رأي الفترة الحالية بشأنها رغم نظافة أرقام السنة الحالية.');
        }
        if(v.reach==='resolved') return result([t('معالجة التقرير','لا ترحيل — رأي غير معدَّل بشأن المسألة'),t('الأساس','حُسمت المسألة وعولجت محاسبيًا وأُفصح عنها بشكل صحيح')], 'وثّق دليل الحسم والمعالجة؛ مجرد مرور سنة لا يحسم مسألة.');
        if(v.reach==='comparability') return result([t('معالجة التقرير','رأي معدَّل للفترة الحالية'),t('مدى أساس التعديل','يشير إلى الأرقام المقابلة وحدها')], 'أرقام الفترة الحالية نظيفة بذاتها؛ التعديل سببه أثر المسألة القديمة على قابلية المقارنة فقط.');
        return result([t('معالجة التقرير','رأي معدَّل للفترة الحالية'),t('مدى أساس التعديل','يشير إلى أرقام الفترة الحالية والأرقام المقابلة معًا')], 'الأثر الباقي حيّ في مجموعتي الأرقام؛ نوع التعديل (متحفظ/معاكس/امتناع) يُشتق من أداة مسار الرأي وفق ISA 705.');
      }
    },
    {
      id:'review-conclusion', group:'report', title:'الاستنتاج المعدَّل في فحص المعلومات الأولية', en:'Modified review conclusions · ISRE 2410', tag:'تمرين قرار',
      description:'اشتق استنتاج الفحص من طبيعة المسألة — بمنطق ISRE 2410 وحده، لا بمنطق ISA 705.',ref:auditStandard('ISRE 2410 · IAS 34'),
      fields:[choice('issue','طبيعة المسألة','departure',[['none','لا مسألة — الفحص اكتمل دون تحريف جوهري'],['departure','خروج مثبت عن الإطار المطبق (IAS 34)'],['scope','قيود على نطاق الفحص'],['incomplete','تعذّر إكمال الفحص لأسباب أخرى']]),choice('source','مصدر قيد النطاق (لحالة قيود النطاق)','mgmt',[['mgmt','فرضته الإدارة ولم يُزَل'],['other','ظروف أخرى خارجة عن إدارة المنشأة'],['confined','ظروف أخرى، والقيد محصور بوضوح في أمور محددة']]),triage('lawreq','هل يوجب القانون أو النظام إصدار تقرير رغم تعذّر إكمال الفحص؟','no'),triage('material','هل الأثر أو الأثر المحتمل جوهري؟','yes'),triage('pervasive','هل الأثر أو المحتمل واسع الانتشار؟','no')],
      formula:'خروج جوهري غير واسع: استنتاج متحفظ. خروج جوهري واسع: استنتاج معاكس. قيد فرضته الإدارة ولم يُزَل: لا استنتاج إطلاقًا وتعذّر إكمال الفحص (ISRE 2410.51) أيًّا كان الانتشار. قيد من ظروف أخرى: الأصل تعذّر الإكمال، والمتحفظ متاح فقط نادرًا إذا انحصر القيد بوضوح في أمور محددة جوهرية غير واسعة (.53). ولا امتناع عن الاستنتاج إلا إذا أوجب القانون إصدار تقرير رغم التعذر (.52).',
      scope:'الفحص ينتج استنتاجًا سلبي الصيغة لا رأيًا. لا تستعير خريطة ISA 705: لا يوجد امتناع آلي عن الاستنتاج كخانة في مصفوفة؛ القاعدة عند تعذّر إكمال الفحص عدم الإصدار/الانسحاب والتواصل كتابةً، والاستثناء الوحيد أن يوجب القانون أو النظام إصدار تقرير فيُمتنع عن الاستنتاج مع بيان السبب (ISRE 2410.51–52). ويميز المعيار بحسب مصدر القيد: الإداري غير المُزال يمنع أي استنتاج (.51)، وقيد الظروف الأخرى أصله التعذّر (.53) ولا يتيح المتحفظ إلا نادرًا عند انحصاره بوضوح في أمور محددة.',
      run(v) {
        if(v.issue==='none') return result([t('الاستنتاج','غير معدَّل — بصيغة سلبية'),t('الصيغة','لم يلفت انتباهنا ما يجعلنا نعتقد أن المعلومات الأولية غير معدّة، من جميع الجوانب الجوهرية، وفق IAS 34')], 'الاستنتاج السلبي ليس رأيًا مخففًا؛ هو مخرج ارتباط فحص محدود التأكيد.');
        if(v.issue==='incomplete') return result([t('الاستنتاج','لا يُصدر استنتاج'),t('الإجراء','توثيق أسباب التعذر والتواصل مع الإدارة والمكلفين بالحوكمة')], 'قيّم أثر التعذر على ارتباط مراجعة القوائم السنوية نفسه؛ ولا تُصدر تقرير فحص ناقص العمل كأنه مكتمل.',null,true);
        if(v.material==='pending'||v.pervasive==='pending') return result([t('الاستنتاج','يُستكمل التقييم'),t('المطلوب','حسم الجوهرية ثم الانتشار قبل اختيار صيغة الاستنتاج')], 'لا تختر صيغة الاستنتاج قبل اكتمال الحكمين؛ وثّق أساس كل منهما بأدلة الفحص المتاحة.');
        if(v.material==='no') return result([t('الاستنتاج','غير معدَّل'),t('ملاحظة','المسألة دون الجوهرية للمعلومات الأولية')], 'راعِ الأهمية النسبية الخاصة بالفحص: تُقيَّم التحريفات بأثرها على الفترة الأولية وبما قد يعكسه اتجاه النتائج (كتحول ربح إلى خسارة) نوعيًا.');
        if(v.issue==='departure') return result([t('الاستنتاج',v.pervasive==='yes'?'معاكس':'متحفظ'),t('الصيغة',v.pervasive==='yes'?'المعلومات الأولية غير معدّة، من جميع الجوانب الجوهرية، وفق IAS 34 بسبب المسألة الموصوفة':'باستثناء آثار المسألة الموصوفة، لم يلفت انتباهنا ما يجعلنا نعتقد أن المعلومات غير معدّة وفق IAS 34')], 'يُوصف الخروج ويُكمّ أثره حيث أمكن في فقرة أساس الاستنتاج المعدَّل التي تسبق الاستنتاج.');
        if(v.issue==='scope'&&v.source==='confined'&&v.pervasive==='no') return result([t('الاستنتاج','متحفظ — الحالة النادرة المحصورة'),t('الصيغة','باستثناء الآثار المحتملة للمسألة الموصوفة، لم يلفت انتباهنا ما يجعلنا نعتقد أن المعلومات غير معدّة وفق IAS 34')], 'قيد من ظروف أخرى محصور بوضوح في أمور محددة جوهرية غير واسعة الانتشار: الحالة النادرة الوحيدة التي يتاح فيها استنتاج متحفظ لسبب نطاقي (ISRE 2410.53، الملحق 6). يُوصف القيد وأسبابه في فقرة أساس الاستنتاج المعدَّل.');
        if(v.lawreq==='yes') return result([t('الاستنتاج','امتناع عن الاستنتاج — الاستثناء القانوني'),t('الإجراء','إصدار تقرير يمتنع فيه عن الاستنتاج مع بيان سبب تعذّر إكمال الفحص')], 'لا يوجد امتناع آلي عن الاستنتاج على نمط ISA 705؛ لكن إذا أوجب القانون أو النظام إصدار تقرير رغم تعذّر إكمال الفحص، يمتنع المراجع عن الاستنتاج ويبيّن السبب (ISRE 2410.52).',null,true);
        return result([t('الاستنتاج','لا يوجد — الفحص لم يُستكمل'),t('الإجراء','التواصل كتابةً مع الإدارة والمكلفين بالحوكمة، والنظر في عدم إصدار تقرير الفحص أو الانسحاب')], (v.source==='mgmt'?'قيد فرضته الإدارة ولم يُزَل: لا استنتاج إطلاقًا أيًّا كان الانتشار، لأن الفحص لا يمكن إكماله (ISRE 2410.51).':'قيد من ظروف أخرى لم ينحصر بوضوح في أمور محددة: الأصل تعذّر إكمال الفحص وفق ISRE 2410.53.'),null,true);
      }
    },
    {
      id:'assurance-conclusion', group:'report', title:'فرع التأكيد في تقييم التحريفات والاستنتاج', en:'Assurance conclusion · ISAE 3000', tag:'تمرين قرار',
      description:'اشتق شكل استنتاج التأكيد من مستوى الارتباط وسبب المسألة وجوهرية أثرها وانتشاره — بمنطق ISAE 3000، لا بمنطق رأي المراجعة ISA 705.',ref:auditStandard('ISAE 3000.44، 74–76'),
      fields:[choice('level','مستوى التأكيد المتفق عليه','reasonable',[['reasonable','تأكيد معقول — استنتاج إيجابي الصيغة'],['limited','تأكيد محدود — استنتاج سلبي الصيغة']]),choice('cause','طبيعة المسألة','none',[['none','لا تحريف جوهري وأدلة كافية ومناسبة'],['misstatement','تحريف مثبت في معلومات الموضوع مقابل المعايير'],['limitation','تعذّر الحصول على أدلة كافية ومناسبة (قيد نطاق)'],['unquantifiable','تحريف معروف لكن أثره لا يمكن تكميمه']]),triage('material','هل الأثر أو الأثر المحتمل جوهري لمعلومات الموضوع؟','yes'),triage('pervasive','هل الأثر أو المحتمل واسع الانتشار في معلومات الموضوع؟','no')],
      formula:'تحريف جوهري غير واسع: استنتاج متحفظ. تحريف جوهري واسع: استنتاج معاكس. قيد نطاق جوهري غير واسع: متحفظ. قيد نطاق يحتمل آثارًا جوهرية واسعة: امتناع عن الاستنتاج. والتحريف الذي لا يمكن تكميم أثره يُعامل معاملة قيد النطاق. «واسع الانتشار» في التأكيد: أثر غير محصور في عناصر محددة من معلومات الموضوع، أو محصور لكنه يمثل نسبة كبيرة منها، أو يمس إفصاحًا أساسيًا لفهم المستخدمين المستهدفين لها — تعريف الموقع التعليمي قياسًا على مفهوم الانتشار في ISA 705 مطبقًا على معلومات الموضوع.',
      scope:'المخرج «استنتاج» لا «رأي»: في المعقول صيغته إيجابية، وفي المحدود سلبية — إلا الاستنتاج المعاكس فيُصاغ مباشرة في المستويين لأن التحريف مثبت ومنتشر. قبل اختيار الشكل تحقق من الشروط المسبقة (ISAE 3000.24) ومن أن الأهمية قُيّمت بمنظور المستخدمين المستهدفين؛ وإذا لم يُتوقع الحصول على الأدلة اللازمة — الشرط المسبق في ISAE 3000.24(ب)(4) — فلا يُقبل الارتباط أصلًا بدل إصدار امتناع؛ فلا توجد في ISAE 3000 قاعدة «قبول يفرضه القانون» كقاعدة ISA 210. لفت الانتباه وأمر آخر لا يعدّلان الاستنتاج أبدًا.',
      run(v) {
        const limited=v.level==='limited';
        const cause=v.cause==='unquantifiable'?'limitation':v.cause;
        const formWord=limited?'بصيغة سلبية (مستوى محدود)':'بصيغة إيجابية (مستوى معقول)';
        if(v.cause==='none') return result([t('الاستنتاج','غير معدَّل'),t('شكل الصياغة',formWord),t('النص الجوهري',limited?'بناءً على الإجراءات المنفذة والأدلة التي حصلنا عليها، لم يلفت انتباهنا ما يجعلنا نعتقد أن معلومات الموضوع غير معدّة، من جميع الجوانب الجوهرية، وفق المعايير':'في رأينا، معلومات الموضوع معدّة، من جميع الجوانب الجوهرية، وفق المعايير')], 'لا تُضعف الاستنتاج غير المعدَّل بعبارات مثل «مع مراعاة» أو «بشرط أن»؛ وأي لفت انتباه يقف خارج الاستنتاج ولا يعدّله.');
        if(v.material==='pending'||v.pervasive==='pending') return result([t('الاستنتاج','يُستكمل التقييم'),t('المطلوب','حسم الجوهرية بمنظور المستخدمين المستهدفين ثم الانتشار قبل اختيار شكل الاستنتاج')], 'لا تختر شكل الاستنتاج قبل اكتمال الحكمين؛ ووثّق أساس كل حكم بالأدلة المتاحة وبالمناطق المهمة في معلومات الموضوع.');
        if(v.material==='no') return result([t('الاستنتاج','غير معدَّل'),t('شكل الصياغة',formWord),t('ملاحظة','المسألة دون جوهرية معلومات الموضوع')], 'قيّم أيضًا الأثر النوعي والتراكمي: تحريفات صغيرة متجهة لاتجاه واحد أو تمس تعهدًا أو ترخيصًا قد تصبح جوهرية مجتمعة أو نوعيًا.');
        if(cause==='misstatement') {
          const form=v.pervasive==='yes'?'معاكس':'متحفظ';
          const wording=v.pervasive==='yes'
            ?(limited?'بسبب أهمية الأمور الموصوفة في قسم أساس الاستنتاج المعاكس، معلومات الموضوع غير معدّة، من جميع الجوانب الجوهرية، وفق المعايير':'في رأينا، بسبب أهمية الأمور الموصوفة في قسم أساس الاستنتاج المعاكس، معلومات الموضوع غير معدّة، من جميع الجوانب الجوهرية، وفق المعايير')
            :(limited?'باستثناء آثار الأمور الموصوفة في قسم أساس الاستنتاج المتحفظ، لم يلفت انتباهنا ما يجعلنا نعتقد أن معلومات الموضوع غير معدّة، من جميع الجوانب الجوهرية، وفق المعايير':'في رأينا، باستثناء آثار الأمور الموصوفة في قسم أساس الاستنتاج المتحفظ، معلومات الموضوع معدّة، من جميع الجوانب الجوهرية، وفق المعايير');
          return result([t('الاستنتاج',form),t('شكل الصياغة',formWord),t('النص الجوهري',wording)], 'يُوصف التحريف ويُكمّ أثره حيث أمكن في قسم أساس الاستنتاج المعدَّل الذي يسبق الاستنتاج، ويُشار إلى موضعه في معلومات الموضوع.');
        }
        const form=v.pervasive==='yes'?'امتناع عن الاستنتاج':'متحفظ';
        const wording=v.pervasive==='yes'
          ?'لا نعبّر عن استنتاج على معلومات الموضوع، بسبب أهمية الأمور الموصوفة في قسم أساس الامتناع عن الاستنتاج'
          :(limited?'باستثناء الآثار المحتملة للأمور الموصوفة في قسم أساس الاستنتاج المتحفظ، لم يلفت انتباهنا ما يجعلنا نعتقد أن معلومات الموضوع غير معدّة، من جميع الجوانب الجوهرية، وفق المعايير':'في رأينا، باستثناء الآثار المحتملة للأمور الموصوفة في قسم أساس الاستنتاج المتحفظ، معلومات الموضوع معدّة، من جميع الجوانب الجوهرية، وفق المعايير');
        return result([t('الاستنتاج',form),t('شكل الصياغة',formWord),t('النص الجوهري',wording)], (v.cause==='unquantifiable'?'التحريف الذي لا يمكن تكميم أثره عومل معاملة قيد النطاق: فالممارس لا يستطيع تحديد مدى الأثر كما في قصور الأدلة. ':'')+'قبل الامتناع قيّم الانسحاب من الارتباط حيث يجيزه القانون؛ فالامتناع ليس مخرجًا تلقائيًا من قيد فرضه الطرف الطالب قبل القبول.',null,v.pervasive==='yes');
      }
    },
    {
      id:'revenue-gate', group:'reporting', title:'توقيت الاعتراف بإيراد التطوير العقاري', en:'IFRS 15 · over time or point in time', tag:'IFRS 15',
      description:'حدّد كيفية تطبيق معايير الفقرة 35 لكل التزام أداء في عقد يستوفي شروط الاعتراف.',ref:['IFRS 15.9، 22–30، 35–38 وB2–B13',refs.revenue],
      fields:[triage('benefits','يتلقى العميل المنافع ويستهلكها بالتزامن مع الأداء؟','no'),triage('asset','يُنشأ أو يُحسّن أصل يسيطر عليه العميل أثناء الأداء؟','no'),triage('alt','لا يوجد استخدام بديل للأصل للمنشأة؟','yes'),triage('right','حق واجب النفاذ في الدفع عن الأداء حتى تاريخه؟','pending')],
      formula:'على مدى الزمن إذا تحقق أحد المعايير الثلاثة. المعيار الثالث يجمع غياب الاستخدام البديل ووجود حق واجب النفاذ في الدفع عن الأداء المنجز حتى تاريخه.',
      scope:'افحص حقوق كل طرف والولاية القضائية وسوابق الإنفاذ. توقيت الدفعات أو التحصيل لا يحسم وجود الحق. عند الاعتراف في نقطة زمنية، قيّم مؤشرات انتقال السيطرة، ومنها القبول والملكية والحيازة حسب الحالة.',
      run(v) {
        const third=v.alt==='yes'&&v.right==='yes'?'yes':v.alt==='no'||v.right==='no'?'no':'pending';
        const decisions=[v.benefits,v.asset,third];
        const answer=decisions.includes('yes')?'على مدى الزمن':decisions.every(k=>k==='no')?'عند نقطة زمنية':'النتيجة معلقة لحين استكمال الأدلة';
        return result([t('توقيت الاعتراف',answer)],answer==='على مدى الزمن'?'اختر مقياس تقدم يصور انتقال السيطرة وأعد تقديره في كل تاريخ تقرير.':'افحص الأدلة المتعلقة بالسيطرة وحقوق الدفع مع المختصين عند الحاجة.');
      }
    },
    {
      id:'cost-to-cost', group:'reporting', title:'التقدم والإيراد وأرصدة العقود', en:'IFRS 15 · cost-to-cost · contract balances', tag:'IFRS 15',
      description:'غيّر تقدير التكلفة حتى الإتمام، وقارن الإيراد التراكمي بالفوترة والتحصيل.',ref:['IFRS 15.39–45، 47–59، 105–108 وB18–B19',refs.revenue],
      fields:[money('price','سعر المعاملة المخصص مع مراعاة قيد المقابل المتغير',30000000),money('progress','تكاليف تعكس التقدم تكبدت حتى تاريخه',12000000),money('remaining','تكاليف مستقبلية تعكس التقدم',8000000),money('prior','الإيراد المعترف به في فترات سابقة',11000000),money('billed','مقابل غير مشروط مستحق حتى تاريخه',16000000),money('collected','دفعات محصلة على المقابل غير المشروط',14000000)],
      formula:'التقدم = التكاليف المطابقة لمقياس التقدم حتى تاريخه ÷ إجماليها المتوقع. الإيراد الحالي = الإيراد التراكمي − إيراد سابق. صافي العقد = التراكمي − المستحق غير المشروط. الذمم = المستحق − المحصل.',
      scope:'التزام أداء واحد محقق على مدى الزمن. تقدير التقدم قابل للقياس بشكل معقول. المثال يفترض فوترة مقابل غير مشروط ولا يشمل عهدة أو احتجازًا مشروطًا أو دفعات مقدمة غير مفوترة. استبعد المواد المهدرة التي لا تصوّر تقدّم الأداء وقيّم تطبيق B19 على المواد غير المركّبة؛ افحص IAS 37 إذا أصبح العقد مثقلًا.',
      run(v) {
        valid(v.progress+v.remaining>0,'أدخل إجمالي تكاليف تقدم متوقعة أكبر من صفر.');
        valid(v.collected<=v.billed,'في هذا النموذج، التحصيل على الفواتير لا يتجاوز المستحق غير المشروط.');
        const percentDone=v.progress/(v.progress+v.remaining), cumulative=v.price*percentDone, balance=cumulative-v.billed;
        return result([p('التقدم التراكمي',percentDone*100),m('الإيراد التراكمي',cumulative),m('إيراد الفترة / تعديل تراكمي',cumulative-v.prior),m('أصل عقد',Math.max(0,balance)),m('التزام عقد',Math.max(0,-balance)),m('ذمم غير محصلة قبل ECL',v.billed-v.collected)],v.price<v.progress+v.remaining?'مؤشر خسارة في سيناريو التكلفة المؤهلة. افحص عقدًا مثقلًا بموجب IAS 37 وتكلفة الوفاء المباشرة ذات الصلة.':'تحقق من سجل التكلفة والتقدير المتبقي وعقود التغيير ودليل نسبة التقدم.');
      }
    },
    {
      id:'poc-revision', group:'reporting', title:'نسبة الإنجاز ومراجعة التقدير — عقود الإنشاءات', en:'IFRS 15 · cost-to-cost · estimate revision & onerous test', tag:'IFRS 15 · IAS 37',
      description:'أعد حساب نسبة الإنجاز بمدخل التكلفة على الأساس الأصلي ثم بعد مراجعة تقدير «التكلفة حتى الإتمام»، وقِس أثر الفترة التراكمي على الإيراد واختبر العقد المثقل. حالة عقد لشركة «مسطرة البناء للمقاولات» — شركة افتراضية لأغراض التدريب. جميع المبالغ بآلاف الريالات.',ref:['IFRS 15.56، B14، B19 · IAS 37.66–69 · IAS 8.36–38',refs.revenue],
      fields:[number('price','سعر العقد (بآلاف الريالات)',60000,{min:0.01}),number('incurred','التكاليف المنفذة حتى تاريخه (بآلاف الريالات)',27600),number('remainingOrig','التكلفة المقدرة حتى الإتمام — الأساس الأصلي (بآلاف الريالات)',18400),number('remainingRev','التكلفة المقدرة حتى الإتمام — الأساس المراجع (بآلاف الريالات)',21400),number('priorRev','الإيراد التراكمي المعترف به سابقًا (بآلاف الريالات)',36000),number('assets','القيمة الدفترية لأصول مخصصة للوفاء بالعقد (بآلاف الريالات)',0),number('ineligible','تكاليف مهدرة / هدر غير عادي لا يصوّر التقدم — B19 (بآلاف الريالات) — لا تشمل المواد غير المركّبة',0)],
      formula:'نسبة الإنجاز بمدخل المدخلات (IFRS 15.B14) = التكاليف المؤهلة المنفذة حتى تاريخه ÷ إجمالي التكاليف المؤهلة المتوقعة (المنفذة + المقدرة حتى الإتمام). الإيراد التراكمي = النسبة × سعر العقد. أثر الفترة = الإيراد التراكمي بالأساس المراجع − الإيراد التراكمي المعترف به سابقًا. اختبار العقد المثقل (IAS 37.66–69) على إجمالي تكلفة الوفاء بالأساس المراجع (المنفذة فعليًا + المراجعة حتى الإتمام) مقابل سعر العقد: إجمالي الخسارة المتوقعة = الزيادة الموجبة للإجمالي عن السعر؛ والمبلغ الإضافي الواجب إثباته الآن = إجمالي الخسارة − الخسارة المنعكسة أصلًا في النتائج (التكاليف المنفذة − الإيراد المتراكم بالأساس المراجع)، أي خسارة الأداء المتبقي وحدها؛ تُخفَّض أصول الوفاء المخصصة أولًا إلى حد هذا المبلغ الإضافي، ويُعترف بالباقي مخصصًا. تُعرض المبالغ بدقة منزلتين عشريتين.',
      scope:'مدخل المدخلات (التكلفة إلى التكلفة) يصوّر انتقال السيطرة على مدى الزمن عندما تتناسب التكاليف المنفذة مع التقدم نحو الوفاء الكامل بالتزام الأداء (IFRS 15.B14). مراجعة تقدير التكلفة حتى الإتمام تغيّرٌ في التقدير المحاسبي يُعالج بأثر مستقبلي وفق IAS 8، مع تعديل تراكمي (Catch-up) للإيراد في فترة التغيّر ذاتها لأن مقياس التقدم يُحدَّث بتلك الفترة. سعر العقد في هذه الحالة لا يشمل أي مطالبة أو مقابلًا متغيرًا غير معتمد: قيد المقابل المتغير (IFRS 15.56) يمنع إدراج مبلغ يُرجَّح بدرجة عالية أن يخضع جزء جوهري منه لانعكاس لاحق، فلا يدخل المقابل المتغير في السعر إلا بالقدر المحقق لذلك القيد. التكاليف التي لا تصوّر التقدم تُستبعد من بسط أساس النسبة ومقامه معًا (IFRS 15.B19) — كالمواد المهدرة والهدر غير الطبيعي — ولا تُستبعد من تكلفة الوفاء في اختبار العقد المثقل لأنها تكاليف متكبدة فعلًا؛ أما المواد غير المركّبة المسلّمة للموقع فتُستبعد من أساس النسبة، ويُعترف بإيراد مساوٍ لتكلفتها دون هامش فقط عند تحقق شروط B19 (يسيطر العميل عليها قبل الخدمات المرتبطة بها جوهريًا، وتكلفتها جوهرية نسبة إلى إجمالي التكلفة المتوقعة، والمنشأة غير مشاركة جوهريًا في تصميمها أو تصنيعها). تنبيه نطاق الأداة: حقل التكاليف غير المؤهلة في هذه الأداة مخصص للهدر والتكاليف غير العادية فقط، والأداة لا تُطبّق معالجة B19(b) للمواد غير المركّبة (إيراد مساوٍ للتكلفة دون هامش) — فلا تُدخل المواد غير المركّبة في ذلك الحقل، وعند وجودها عالِج أثرها يدويًا وفق B19(b) خارج هذه الأداة. من زاوية المراجعة: قارن التقدير المراجع بالمستندات الداعمة وبالأداء الفعلي اللاحق، وافحص توقيت المراجعة واتجاهها كمؤشر محتمل على تحيّز الإدارة في التقديرات (ISA 540)، وتذكّر أن خطر الاحتيال في الاعتراف بالإيراد خطر مفترض (ISA 240).',
      run(v) {
        valid(v.ineligible<=v.incurred,'التكاليف غير المؤهلة لا يمكن أن تتجاوز التكاليف المنفذة حتى تاريخه.');
        const adjInc=v.incurred-v.ineligible, totOrig=adjInc+v.remainingOrig, totRev=adjInc+v.remainingRev;
        valid(totOrig>0&&totRev>0,'يجب أن يكون إجمالي التكاليف المؤهلة المتوقعة أكبر من صفر على الأساسين.');
        const pocOrig=adjInc/totOrig, cumOrig=pocOrig*v.price;
        const pocRev=adjInc/totRev, cumRev=pocRev*v.price;
        const effect=cumRev-v.priorRev;
        const rawTotRev=v.incurred+v.remainingRev, expectedLoss=Math.max(0,rawTotRev-v.price);
        const alreadyLoss=v.incurred-cumRev, additionalLoss=expectedLoss>0?Math.max(0,expectedLoss-alreadyLoss):0;
        const impair=Math.min(v.assets,additionalLoss), provision=additionalLoss-impair;
        const k=(label,value)=>[label,Math.round(value*100)/100,'number'];
        const rows=[['الأساس الأصلي',amount(adjInc),amount(v.remainingOrig),amount(totOrig),`${amount(pocOrig*100)}%`,amount(cumOrig)],['الأساس المراجع',amount(adjInc),amount(v.remainingRev),amount(totRev),`${amount(pocRev*100)}%`,amount(cumRev)]];
        let note;
        if(expectedLoss>0) note='العقد مثقل بالأساس المراجع: يُستكمل إثبات كامل الخسارة المتوقعة فورًا في فترة تحديدها لا على مدى التنفيذ، بالمبلغ الإضافي المحسوب أعلاه فقط — فجزء من الخسارة منعكس أصلًا في النتائج عبر قياس التقدم — تُخفَّض أصول الوفاء المخصصة أولًا (IAS 37.69) ثم يُعترف بالباقي مخصصًا. تحقق باستقلالية من إجمالي التكلفة المتوقعة (عروض مقاولين باطن حديثة وجداول كميات) قبل قبول التقدير.';
        else if(effect<0) note='مراجعة التقدير خفّضت نسبة الإنجاز فانعكس جزء من الإيراد المعترف به في فترات سابقة: يُثبت أثر الفترة تعديلًا تراكميًا في فترة التغيّر ذاتها، لا تصحيحًا لخطأ ولا بأثر رجعي (IAS 8). افحص المستند الداعم لرفع التكلفة حتى الإتمام وتوقيت اعتماده، وقيّم أثر الانعكاس على أصل العقد أو التزامه.';
        else if(effect>0) note='رفعت مراجعة التقدير الإيراد التراكمي: يُثبت الفرق تعديلًا تراكميًا في فترة التغيّر (IAS 8). تحقق من أن خفض التكلفة حتى الإتمام مدعوم بمستندات لا بمجرد قرار إداري قرب نهاية الفترة.';
        else note='الإيراد التراكمي بالأساس المراجع يساوي المعترف به سابقًا؛ لا أثر للفترة من مراجعة التقدير في هذا السيناريو.';
        return result([p('نسبة الإنجاز — الأساس الأصلي',pocOrig*100),k('الإيراد التراكمي — الأساس الأصلي',cumOrig),p('نسبة الإنجاز — الأساس المراجع',pocRev*100),k('الإيراد التراكمي — الأساس المراجع',cumRev),k('أثر الفترة (تعديل تراكمي على الإيراد)',effect),k('إجمالي الخسارة المتوقعة للعقد المثقل',expectedLoss),k('خسارة منعكسة أصلًا في النتائج حتى اليوم',expectedLoss>0?alreadyLoss:0),k('إثبات إضافي واجب فورًا (أصول + مخصص)',additionalLoss),k('تخفيض أصول الوفاء المخصصة أولًا',impair),k('مخصص العقد المثقل (IAS 37)',provision)],note,table(['الأساس','تكاليف منفذة مؤهلة','حتى الإتمام','الإجمالي المتوقع','نسبة الإنجاز','الإيراد التراكمي'],rows),expectedLoss>0);
      }
    },
    {
      id:'lease', group:'reporting', title:'عقد إيجار المستأجر', en:'IFRS 16 · lease liability and ROU asset', tag:'IFRS 16',
      description:'ولّد حركة سنوية لالتزام الإيجار وأصل حق الاستخدام عند دفعات دورية ثابتة.',ref:['IFRS 16.22–28، 30–36',refs.lease],
      fields:[money('rent','دفعة ثابتة في نهاية السنة',200000,{min:0.01}),integer('years','عدد السنوات',4,40,1),percent('rate','معدل الخصم السنوي',6),money('prepay','دفعات عند أو قبل البدء — IFRS 16.24(b)',6000),money('idc','تكاليف أولية مباشرة — IFRS 16.24(c)',4000),money('restore','القيمة الحالية لإعادة الموقع',20000),money('incentive','حوافز مستلمة عند البدء',0)],
      formula:'الالتزام الأولي = مجموع الدفعات المخصومة. أصل حق الاستخدام = الالتزام + الدفعات المقدمة والتكاليف المؤهلة + مخصص استعادة الموقع − الحوافز المستلمة.',
      scope:'دفعات متساوية في نهاية كل سنة، مع إهلاك خطي على مدة الإيجار. يفترض المثال أن العمر النافع لحق الاستخدام لا يقل عن مدة الإيجار، ولا تنتقل الملكية، ولا يوجد خيار شراء يُتوقع ممارسته. استعمل المعدل الضمني إذا أمكن تحديده بسهولة وإلا معدل الاقتراض الإضافي. لا يتناول هذا النموذج إعادة القياس أو الدفعات المتغيرة أو الإعفاءات. القيمة الحالية لإعادة الموقع تدخل في أصل حق الاستخدام كمخصص IAS 37، ويُفك خصم ذلك المخصص بمرور الزمن كمصروف تمويل (زيادة المخصص) دون إضافته إلى الأصل بعد البدء.',
      run(v) {
        const rate=v.rate/100, payments=Array.from({length:v.years},(_,i)=>v.rent/(1+rate)**(i+1));
        const initial=payments.reduce((a,b)=>a+b,0), asset=initial+v.prepay+v.idc+v.restore-v.incentive;
        valid(asset>=0,'أدخل تكاليف وحوافز تنتج أساسًا غير سالب لأصل حق الاستخدام.');
        let opening=initial;
        const dep=asset/v.years, rows=payments.map((_,i)=>{
          const interest=opening*rate, principal=v.rent-interest, closing=i+1===v.years?0:opening-principal;
          const values=[i+1,asMoney(opening),asMoney(interest),asMoney(v.rent),asMoney(principal),asMoney(closing),asMoney(Math.max(0,asset-dep*(i+1)))];
          opening=closing;
          return values;
        });
        return result([m('التزام الإيجار عند البدء',initial),m('أصل حق الاستخدام عند البدء',asset),m('إهلاك سنوي',dep)],'يسجّل سداد نهاية الفترة كتخفيض للالتزام بعد إضافة فائدة الفترة. قيّم تصنيف الجزء الجاري بحسب مبلغ أصل الالتزام المستحق.',table(['السنة','افتتاحي الالتزام','الفائدة','الدفعة','أصل مسدد','ختامي الالتزام','ختامي حق الاستخدام'],rows));
      }
    },
    {
      id:'ecl', group:'reporting', title:'مصفوفة الخسائر الائتمانية المتوقعة', en:'IFRS 9 · lifetime ECL provision matrix', tag:'IFRS 9',
      description:'قارن معدلات فئات أعمار الذمم قبل وبعد تطبيق معامل افتراضي للتوقعات.',ref:['IFRS 9.5.5.15، 5.5.17 وB5.5.35',refs.ecl],
      fields:[money('current','الذمم غير المتأخرة',1200000),percent('cRate','معدل خسارة غير المتأخرة',1),money('near','الذمم المتأخرة 1–90 يومًا',600000),percent('nRate','معدل خسارة المتأخرة 1–90 يومًا',5),money('late','الذمم المتأخرة أكثر من 90 يومًا',200000),percent('lRate','معدل خسارة المتأخرة أكثر من 90 يومًا',30),number('overlay','معامل توقعات موحد (×)',1.2,{max:10}),money('opening','المخصص القائم قبل التحديث',70000)],
      formula:'خسارة كل فئة = الرصيد × المعدل المكيف، بحد أقصى 100% في المثال. يُجمع المخصص وتُقارن قيمته بالمخصص قبل التحديث.',
      scope:'نموذج تعليمي مبسط فقط: مصفوفة عملية تتطلب فئات أعمار أدق، ومعدلات تاريخية معدلة بمعلومات مستقبلية محددة العوامل (لا معامل موحد)، وفصل الذمم المتعثرة ائتمانيًا، ومراعاة الخصم والضمانات؛ لا يُستخدم ناتجها كمخصص في قوائم حقيقية. قرار المراحل (النموذج العام في IFRS 9): المرحلة 1 خسائر ائتمانية متوقعة لمدة 12 شهرًا؛ المرحلة 2 الخسائر الائتمانية المتوقعة على مدى العمر عند زيادة جوهرية في خطر الائتمان (SICR)؛ المرحلة 3 أصول متعثرة ائتمانيًا وتُحتسب الفائدة على صافي القيمة الدفترية. التأخر أكثر من 30 يومًا قرينة SICR قابلة للدحض. المنهج المبسط إلزامي للذمم التجارية دون مكوّن تمويل جوهري. المصفوفة هنا تعليمية للمنهج المبسط بعمر الأداة. المعدلات المدخلة تتطلب بيانات تاريخية قابلة للدعم، مجموعات مشتركة الخصائص، تقديرًا غير متحيز وموزونًا بالاحتمالات وقيمة زمنية عند الأهمية. معامل واحد افتراض للتمرين.',
      run(v) {
        const sets=[['غير متأخرة',v.current,v.cRate],['1–90 يومًا',v.near,v.nRate],['أكثر من 90 يومًا',v.late,v.lRate]];
        const rows=sets.map(([name,balance,rate])=>[name,balance,Math.min(100,rate*v.overlay),balance*Math.min(100,rate*v.overlay)/100]);
        const total=rows.reduce((sum,row)=>sum+row[3],0);
        return result([m('مخصص ECL المقدر',total),m('زيادة / (عكس) المخصص',total-v.opening)],sets.some(k=>k[2]*v.overlay>100)?'حُد معدل إحدى الفئات عند 100% لأن المعامل رفعه فوق الرصيد المعرض للخسارة.':'اختبر اكتمال الأعمار والتحصيلات اللاحقة والتجزئة وافتراضات التوقعات.',table(['عمر الذمة','التعرض','المعدل المعدّل','الخسارة'],rows.map(row=>[row[0],asMoney(row[1]),`${amount(row[2])}%`,asMoney(row[3])])));
      }
    },
    {
      id:'nrv', group:'reporting', title:'صافي القيمة القابلة للتحقق للمخزون', en:'IAS 2 · net realisable value', tag:'IAS 2',
      description:'قيّم مشروع تطوير محتفظًا به للبيع وفق التكلفة أو صافي القيمة القابلة للتحقق، أيهما أقل.',ref:['IAS 2.6، 9، 28–34',refs.nrv],
      fields:[money('cost','التكلفة الدفترية قبل التخفيض الحالي',24700000),money('sale','سعر البيع المقدر في النشاط المعتاد',28000000),money('complete','التكلفة المتبقية للإكمال',5000000),money('sell','التكاليف اللازمة للبيع',1000000)],
      formula:'NRV = سعر البيع المقدر − تكاليف الإكمال والبيع. التخفيض = المبلغ الموجب عند تجاوز التكلفة NRV، إلى حد رصيد المخزون.',
      scope:'يُعكس تخفيض NRV في فترة لاحقة إذا زادت القيمة القابلة للتحقق (IAS 2.33)، بحد التخفيض الأصلي. لا تُخفّض المواد إذا كانت المنتجات النهائية ستُباع بالتكلفة أو فوقها (IAS 2.32). أساس التقييم بنود منفردة عادةً، مع تجميع مناسب لبنود متشابهة في ظروف محددة. تختلف NRV الخاصة بالمنشأة عن القيمة العادلة السوقية. المبالغ الناتجة عن التزامات أخرى تُقيّم منفصلة وفق المعيار المنطبق.',
      run(v) {
        const nrv=v.sale-v.complete-v.sell, adjusted=Math.min(v.cost,Math.max(0,nrv));
        return result([m('صافي القيمة القابلة للتحقق',nrv),m('رصيد المخزون بعد التخفيض',adjusted),m('خسارة التخفيض',v.cost-adjusted)],nrv<0?'يُخفض المخزون إلى صفر في التمرين. افحص أي التزام تعاقدي منفصل دون افتراض مخصص تلقائيًا.':'افحص دليل الأسعار، معقولية تكلفة الإكمال، تكاليف البيع والمبيعات اللاحقة.');
      }
    },
    {
      id:'overhead-capacity', group:'reporting', title:'معدل تحميل الأعباء والطاقة العادية — IAS 2', en:'IAS 2 · fixed overhead allocation · normal capacity', tag:'IAS 2',
      description:'وزّع الأعباء الصناعية الثابتة على أساس الطاقة العادية لا الإنتاج الفعلي، وقِس حصة الطاقة غير المستغلة الواجب إثباتها مصروف فترة، وأثر الخطأ الشائع (التحميل على الفعلي) على المخزون. حالة مصنع شركة «مرساة الصناعة والتجارة» — شركة افتراضية لأغراض التدريب. الأعباء بآلاف الريالات والطاقة والإنتاج بالوحدات.',ref:['IAS 2.13، 16',refs.nrv],
      fields:[number('overheads','الأعباء الصناعية الثابتة للفترة (بآلاف الريالات)',9600,{min:0.01}),number('normal','الطاقة العادية (وحدة)',1200000,{min:0}),number('actual','الإنتاج الفعلي (وحدة)',800000,{min:0})],
      formula:'معدل الطاقة العادية (ر.س/وحدة) = الأعباء الثابتة (ر.س) ÷ الطاقة العادية (وحدة). المحمّل على المخزون (ألف ر.س) = المعدل × الإنتاج الفعلي ÷ 1,000. الأعباء غير الموزعة = إجمالي الأعباء الثابتة − المحمّل، وتُثبت مصروفًا في فترة حدوثها. الأساس الخاطئ المقارن: معدل الإنتاج الفعلي = الأعباء ÷ الإنتاج الفعلي، فيمتص كامل الأعباء ويضخّم المخزون بمقدار غير الموزع. عند إنتاج مرتفع على نحو غير عادي يُخفَّض المعدل بحيث لا يُقاس المخزون فوق التكلفة، فلا يتجاوز المحمّل إجمالي الأعباء الفعلية. تُعرض المبالغ بآلاف الريالات بدقة منزلتين عشريتين.',
      scope:'الطاقة العادية هي الإنتاج المتوقع تحقيقه في المتوسط على مدى عدد من الفترات أو المواسم في ظل الظروف العادية، مع مراعاة الطاقة المفقودة نتيجة الصيانة المخططة (IAS 2.13). تُوزَّع الأعباء الصناعية الثابتة على وحدات الإنتاج على أساس الطاقة العادية، ولا يزيد مبلغ العبء الثابت المحمّل على كل وحدة نتيجة انخفاض الإنتاج أو توقف المصنع؛ وتُعترف الأعباء الثابتة غير الموزعة مصروفًا في الفترة التي حدثت فيها. وفي فترات الإنتاج المرتفع على نحو غير عادي يُخفَّض مبلغ العبء الثابت المحمّل على كل وحدة بحيث لا تُقاس المخزونات فوق التكلفة. ولا تدخل في تكلفة المخزون العناصر المستبعدة في IAS 2.16 — كالكميات غير العادية من المواد أو العمالة أو تكاليف الإنتاج الأخرى المهدرة، وتكاليف التخزين غير الضرورية لعملية الإنتاج، والأعباء الإدارية العامة التي لا تسهم في إيصال المخزون إلى موقعه وحالته الحاليين، وتكاليف البيع. من زاوية المراجعة: تحدَّ ادعاء الإدارة بشأن الطاقة العادية بعدسة التقدير والتحيّز في ISA 540 — قارنه بمتوسط إنتاج سنوات طبيعية متعددة وبالطاقة التصميمية وخطط الصيانة، وافحص اتجاه أي تعديل فيه وأثره على المخزون والربح — وتأكد من اكتمال إثبات مصروف الفترة عن الحصة غير الموزعة لا ترحيله داخل المخزون إلى فترات لاحقة.',
      run(v) {
        valid(v.normal>0,'يجب أن تكون الطاقة العادية أكبر من صفر وحدة؛ لا يمكن اشتقاق معدل تحميل من طاقة صفرية أو سالبة.');
        valid(v.actual>=0,'الإنتاج الفعلي لا يمكن أن يكون سالبًا.');
        const normalRate=v.overheads*1000/v.normal;
        const high=v.actual>v.normal;
        const rate=high?v.overheads*1000/v.actual:normalRate;
        const absorbed=rate*v.actual/1000;
        const unallocated=v.overheads-absorbed;
        const wrongRate=v.actual>0?v.overheads*1000/v.actual:0;
        const wrongAbsorbed=v.actual>0?v.overheads:0;
        const overstatement=wrongAbsorbed-absorbed;
        const k=(label,value)=>[label,Math.round(value*100)/100,'number'];
        const rows=[['أساس الطاقة العادية (الصحيح)',amount(rate),amount(absorbed),amount(unallocated)],['أساس الإنتاج الفعلي (خطأ شائع)',v.actual>0?amount(wrongRate):'—',amount(wrongAbsorbed),amount(v.overheads-wrongAbsorbed)]];
        let note;
        if(high) note='الإنتاج الفعلي تجاوز الطاقة العادية: خُفّض المعدل وفق IAS 2.13 بحيث لا يُقاس المخزون فوق التكلفة، فاقتصر المحمّل على كامل الأعباء الفعلية ولم يبقَ مبلغ غير موزع. تحقق من أن الارتفاع غير عادي فعلًا لا إعادة تعريف للطاقة العادية تخفي تحيّزًا في التقدير (ISA 540).';
        else if(unallocated>0) note='جزء من الأعباء الثابتة لم يُمتص لأن الإنتاج الفعلي دون الطاقة العادية: يُثبت غير الموزع مصروفًا في فترة حدوثه ولا يدخل تكلفة المخزون. التحميل على الإنتاج الفعلي المنخفض يضخّم المخزون بنفس المبلغ ويؤجّل مصروفًا مستحقًا للفترة.';
        else note='الإنتاج الفعلي يساوي الطاقة العادية: يُمتص كامل الأعباء الثابتة بالمعدل العادي ولا توجد حصة طاقة غير مستغلة في هذا السيناريو.';
        return result([k('معدل التحميل على الطاقة العادية (ر.س/وحدة)',normalRate),k('المعدل المطبق بعد قاعدة الإنتاج المرتفع غير العادي (ر.س/وحدة)',rate),k('المحمّل على المخزون (ألف ر.س)',absorbed),k('أعباء غير موزعة — مصروف فترة (ألف ر.س)',unallocated),k('معدل الإنتاج الفعلي — الأساس الخاطئ (ر.س/وحدة)',wrongRate),k('المحمّل على الأساس الخاطئ (ألف ر.س)',wrongAbsorbed),k('المبالغة في المخزون بالأساس الخاطئ (ألف ر.س)',overstatement)],note,table(['أساس التحميل','المعدل (ر.س/وحدة)','المحمّل على المخزون (ألف ر.س)','مصروف الفترة (ألف ر.س)'],rows),unallocated>0||high);
      }
    },
    {
      id:'borrowing', group:'reporting', title:'رسملة تكاليف الاقتراض', en:'IAS 23 · qualifying development', tag:'IAS 23',
      description:'افصل الاقتراض المحدد والعام وطبّق سقف التكلفة الفعلية.',ref:['IAS 23.5، 8، 12–14، 17–24',refs.borrowing],
      fields:[triage('eligible','هل يوجد أصل مؤهل للرسملة ضمن وقائع الحالة؟','yes'),money('specific','التكلفة الفعلية للتمويل المحدد أثناء الفترة المؤهلة',800000),money('interest','دخل الاستثمار المؤقت لحصيلة التمويل المحدد',120000),money('weighted','الإنفاق المؤهل المرجح زمنيًا الممول من الاقتراض العام',13500000),percent('rate','معدل رسملة الاقتراض العام — باستبعاد الاقتراضات المحددة من المتوسط المرجح (IAS 23.14)',5.2),money('actual','تكاليف الاقتراض العام الفعلية في الفترة',1000000)],
      formula:'المحدد المؤهل = تكلفته أثناء الفترة المؤهلة ناقص دخل الاستثمار المؤقت. العام = المعدل المرجح × الإنفاق المؤهل المغطى بتمويل عام، بسقف تكلفته الفعلية في الفترة.',
      scope:'ابدأ عند تحقق الإنفاق والتكلفة والأنشطة اللازمة، علّق في فترات التوقف الممتدة غير اللازمة للتجهيز، وأوقف عند اكتمال معظم الأنشطة. عند بيع الوحدات على مدى الزمن افحص موقف الأصل المعترف به. قرار جدول أعمال لجنة التفسيرات في مارس 2019 غير مُلزم بذاته ومقيد بوقائعه المحددة: في تلك الوقائع لم تُرسمل تكاليف اقتراض على وحدات جاهزة للبيع بحالتها الراهنة؛ لا تعمّم نتيجته على وقائع مختلفة.',
      run(v) {
        if(v.eligible==='pending') return result([t('النتيجة','حسم أهلية الأصل أولًا')],'حدد ما إذا كان تجهيز الأصل لاستخدامه أو بيعه المقصود يستلزم فترة زمنية كبيرة، وقيّم الحقائق التي تحدد الأصل المعترف به.');
        if(v.eligible==='no') return result([m('إجمالي الرسملة للأصل محل الفحص',0)],'لا رسملة لهذا الأصل في السيناريو. قيّم أي أصول مؤهلة أخرى بصورة منفصلة.');
        const specific=v.specific-v.interest, general=Math.min(v.actual,v.weighted*v.rate/100);
        valid(specific>=0,'دخل الاستثمار يتجاوز التكلفة المؤهلة المقدمة. افحص المطابقة والفترات قبل استخدام هذا النموذج.');
        return result([m('رسملة التمويل المحدد',specific),m('رسملة التمويل العام',general),m('إجمالي الرسملة',specific+general)],'وثّق فترة الرسملة ومصدر التمويل وحساب المتوسط المرجح والتوقفات.');
      }
    },
    {
      id:'impairment', group:'reporting', title:'انخفاض القيمة للأصل أو الوحدة المولدة للنقد', en:'IAS 36 · recoverable amount', tag:'IAS 36',
      description:'حدّد القيمة الممكن استردادها، ثم احسب انخفاض القيمة عند الحاجة.',ref:['IAS 36.18، 30، 59–60، 104–105',refs.impairment],
      fields:[money('carry','القيمة الدفترية للأصل / CGU',26000000),money('fair','القيمة العادلة للأصل / CGU',24000000),money('dispose','تكاليف الاستبعاد',1000000),money('use','قيمة الاستخدام الحالية',21500000)],
      formula:'القيمة الممكن استردادها = الأعلى من قيمة الاستخدام والقيمة العادلة مطروحًا منها تكاليف الاستبعاد. انخفاض القيمة = الزيادة الموجبة للقيمة الدفترية عن القيمة القابلة للاسترداد.',
      scope:'ينطبق على الأصول الواقعة في نطاق IAS 36، بحسب أصغر وحدة بتدفقات مستقلة عند الاقتضاء. توزيع خسارة الوحدة المولدة للنقد: الشهرة أولًا ثم بقية الأصول تناسبيًا، بحد أدنى لكل أصل يساوي الأعلى من قيمته العادلة ناقص تكاليف الاستبعاد وقيمة استخدامه وصفر (IAS 36.104–105). خسارة انخفاض الشهرة لا تُعكس أبدًا (IAS 36.124)؛ وعكس انخفاض الأصول الأخرى مقيد بالقيمة الدفترية التي كانت ستكون لولا الانخفاض (IAS 36.117). هذه الأداة تحسب القيمة الممكن استردادها فقط ولا توزع الخسارة على مكونات الوحدة.',
      run(v) {const fvlcd=v.fair-v.dispose, recover=Math.max(v.use,fvlcd);return result([m('القيمة العادلة ناقص الاستبعاد',fvlcd),m('القيمة الممكن استردادها',recover),m('خسارة انخفاض القيمة',Math.max(0,v.carry-recover))],'راجع مصادر التدفقات والخصم والأساس المحاسبي. بالنسبة للأصل المعاد تقييمه، طبّق أساس معالجة انخفاض إعادة التقييم.');}
    },
    {
      id:'provision', group:'reporting', title:'الاعتراف بالمخصص وخصمه', en:'IAS 37 · provision and contingencies', tag:'IAS 37',
      description:'اربط وجود الالتزام واحتمال التدفق وإمكان القياس بأفضل تقدير للمخصص.',ref:['IAS 37.14، 27–30، 36–47، 59–60، 86',refs.provision],
      fields:[choice('obligation','حالة الالتزام نتيجة حدث سابق','present',[['present','التزام حالي قانوني أو ضمني'],['possible','التزام محتمل'],['none','لا يوجد التزام حالي أو محتمل وفق الأدلة']]),choice('likelihood','احتمال التدفق الخارج','probable',[['probable','مرجح'],['possible','ممكن دون الترجيح'],['remote','بعيد']]),yesNo('measurable','هل يمكن الحصول على تقدير موثوق؟'),money('best','أفضل تقدير نقدي عند التسوية',1000000),integer('years','السنوات إلى دفعة التسوية الواحدة',2,100),percent('rate','خصم سنوي قبل الضريبة إذا كان أثر الزمن جوهريًا',6)],
      formula:'عند تحقق شروط الاعتراف، القيمة الحالية في مثال دفعة واحدة = أفضل تقدير ÷ (1 + معدل الخصم) مرفوعًا لعدد السنوات.',
      scope:'التقدير المدخل ليس احتمالًا مضروبًا آليًا في القيمة. للمجتمع الكبير من البنود يُستخدم الوزن بالاحتمالات، أما الحالة المفردة فتراعي النتيجة الأرجح والنتائج الأخرى. تجنب تكرار أثر المخاطر في الخصم والتدفقات.',
      run(v) {
        if(v.obligation==='none'||v.likelihood==='remote') return result([t('النتيجة','لا مخصص في السيناريو'),m('مخصص معترف به',0)],'أعد التقييم إذا تغيرت الوقائع. في حالة الالتزام المحتمل، تستبعد حالة التدفق البعيد عادةً الإفصاح عنه.');
        if(v.obligation==='possible'||v.likelihood!=='probable'||v.measurable!=='yes') return result([t('النتيجة','التزام محتمل · قيّم الإفصاح'),m('مخصص معترف به',0)]);
        const pv=v.best/(1+v.rate/100)**v.years;
        return result([t('النتيجة','يُعترف بمخصص'),m('القيمة الحالية',pv),m('فك الخصم في السنة الأولى',v.years>0?pv*v.rate/100:0)],'أعد تقييم أفضل تقدير كل فترة. في المثال، الزيادة الناتجة فقط عن مرور الزمن تكلفة اقتراض بموجب IAS 37.60.');
      }
    },
    {
      id:'held-for-sale', group:'reporting', title:'بوابات تصنيف أصل محتفظ به للبيع', en:'IFRS 5 · held-for-sale classification gate', tag:'IFRS 5',
      description:'اختبر بوابات تصنيف IFRS 5 واحدة واحدة، ثم قِس الأصل أو مجموعة الاستبعاد عند استيفائها.',ref:['IFRS 5.6–12، 15–19، 31–33',refs.heldforsale],
      fields:[triage('immediate','متاح للبيع الفوري في حالته الحالية بشروط معتادة؟'),triage('committed','خطة بيع ملتزم بها من المستوى الإداري المناسب مع برنامج نشط للعثور على مشترٍ؟'),triage('price','يُسوَّق بسعر معقول مقارنة بقيمته العادلة الحالية؟'),triage('oneyear','يُتوقع إتمام البيع خلال سنة من التصنيف؟'),triage('withdraw','احتمال سحب الخطة أو تعديلها جوهريًا منخفض؟'),money('carrying','القيمة الدفترية قبل التصنيف مباشرة',1000000),money('fvlcs','القيمة العادلة بعد خصم تكاليف البيع',900000),triage('discontinued','يمثل عملية غير مستمرة؟ (خط عمل أو منطقة جغرافية رئيسية منفصلة، أو جزء من خطة منسقة واحدة للتخلص منها، أو شركة تابعة مقتناة بغرض إعادة البيع حصرًا)','no')],
      formula:'لا تصنيف إلا باستيفاء البوابات الخمس مجتمعة. عند التصنيف: القياس = الأقل من القيمة الدفترية والقيمة العادلة بعد خصم تكاليف البيع، ويتوقف الإهلاك من تاريخ التصنيف.',
      scope:'امتداد السنة مسموح فقط لأحداث خارج سيطرة المنشأة مع بقاء الالتزام بالخطة. قبل التصنيف مباشرة يُقاس الأصل وفق معياره الأصلي (بما فيه اختبار انخفاض القيمة عند وجود مؤشر). المكاسب اللاحقة من ارتفاع القيمة العادلة بعد تكاليف البيع تُثبت بحد أقصى الخسائر المتراكمة المعترف بها سابقًا.',
      run(v) {
        const gates=[v.immediate,v.committed,v.price,v.oneyear,v.withdraw];
        if(gates.includes('no')) return result([t('قرار التصنيف','لا يُصنّف محتفظًا به للبيع')], 'بوابة واحدة غير مستوفاة تكفي لمنع التصنيف: يبقى الأصل في معياره الأصلي ويستمر إهلاكه واختبار انخفاض قيمته وفق ذلك المعيار.');
        if(gates.includes('pending')) return result([t('قرار التصنيف','معلّق لحين حسم البوابات')], 'وثّق الدليل الناقص لكل بوابة غير محسومة — اعتماد الخطة، نشاط التسويق، معقولية السعر، أو توقع الإتمام خلال سنة — قبل أي تصنيف.');
        const measured=Math.min(v.carrying,v.fvlcs), writedown=Math.max(0,v.carrying-v.fvlcs);
        return result([t('قرار التصنيف','يُصنّف محتفظًا به للبيع'),m('القياس عند التصنيف',measured),m('خسارة انخفاض عند التصنيف',writedown),t('الإهلاك بعد التصنيف','متوقف'),t('عرض العملية غير المستمرة',v.discontinued==='yes'?'تُعرض النتائج منفصلة بعد الضريبة في قائمة الربح أو الخسارة':v.discontinued==='pending'?'يُحسم تقييم العملية غير المستمرة قبل الإقفال':'لا ينطبق — يُعرض الأصل منفصلًا فقط')], 'يُعرض الأصل (أو مجموعة الاستبعاد) منفصلًا في قائمة المركز المالي، وتُقاس الالتزامات المرتبطة بمجموعة الاستبعاد وفق معاييرها قبل تطبيق قاعدة الأقل.');
      }
    },
    {
      id:'tax', group:'reporting', title:'الفروق المؤقتة والضريبة المؤجلة', en:'IAS 12 · temporary differences', tag:'IAS 12',
      description:'غيّر القيمة الدفترية والأساس الضريبي ومعدل الانعكاس المفترض.',ref:['IAS 12.5، 15، 24، 47، 51، 61A',refs.tax],
      fields:[choice('side','بند خاضع للتحليل','asset',[['asset','أصل'],['liability','التزام']]),money('book','القيمة الدفترية',9000000),money('taxbase','الأساس الضريبي',7000000),percent('rate','المعدل المُشرَّع أو المُشرَّع فعليًا عند الانعكاس عند الانعكاس',20),triage('profit','هل يرجح توفر أرباح ضريبية لاستخدام الفرق القابل للخصم؟','yes'),yesNo('exception','هل ينطبق استثناء اعتراف بعد مراجعة المعيار؟','no')],
      formula:'للأصل، القيمة الدفترية ناقص الأساس الضريبي تعطي الفرق الخاضع عند الإيجاب. للالتزام تنعكس الإشارة. الضريبة = مقدار الفرق × معدل الانعكاس.',
      scope:'نموذج للضريبة على الدخل، مع عدم نمذجة الزكاة أو المقاصة أو قواعد الركيزة الثانية. افحص مصدر البند في الربح أو الخسارة أو OCI أو حقوق الملكية، والاستثناءات وطريقة الاسترداد، ومنها قرينة البيع لبعض العقارات الاستثمارية المقاسة بالقيمة العادلة.',
      run(v) {
        const diff=(v.book-v.taxbase)*(v.side==='asset'?1:-1), measured=Math.abs(diff)*v.rate/100, blocked=v.exception==='yes';
        return result([m('فرق خاضع / (قابل للخصم)',diff),m('التزام ضريبة مؤجلة',!blocked&&diff>0?measured:0),m('أصل ضريبة مؤجلة معترف به',!blocked&&diff<0&&v.profit==='yes'?measured:0)],blocked?'تم تفعيل استثناء الاعتراف في السيناريو. وثّق أساسه والنطاق.':diff<0&&v.profit!=='yes'?'تقدير الفرق القابل للخصم وحده غير كافٍ للاعتراف. قيّم توفر الأرباح الضريبية القابلة للاستخدام.':'أعد قياس الضريبة في كل تاريخ تقرير وفق الأساس والمعدل وطريقة الانعكاس.');
      }
    },
    {
      id:'fair', group:'reporting', title:'حساسية القيمة العادلة لعقار استثماري', en:'IFRS 13 · capitalisation-rate sensitivity', tag:'IFRS 13',
      description:'حلّل الأثر الثنائي لتغير صافي دخل التشغيل ومعدل الرسملة، وطبّق مثال نطاق المراجع المستقل: قارن نقطة تقدير الإدارة بحدي النطاق لتحديد موضعها والحد الأدنى للتحريف إن وقعت خارجه.',ref:['IFRS 13.9، 61–67، 72–90، 93 · ISA 540.28–29 · ISA 540.A139',refs.fair],
      fields:[money('noi','صافي دخل تشغيل سنوي مستقر',4500000),percent('cap','معدل رسملة سوقي مفترض',7.5,{min:0.01}),percent('noiShock','صدمة صافي الدخل ±',10),number('rateShock','صدمة معدل الرسملة ± (نقطة مئوية)',0.5,{max:30}),money('mgmtPoint','نقطة تقدير الإدارة المسجلة (اختياري)',0),money('rangeLow','الحد الأدنى لنطاق المراجع المستقل (اختياري)',0),money('rangeHigh','الحد الأعلى لنطاق المراجع المستقل (اختياري)',0)],
      formula:'نموذج الرسملة المباشرة = صافي الدخل المستقر ÷ معدل الرسملة ككسر عشري. تُحسب مصفوفة حساسية عند انخفاض وارتفاع كل مدخل.',
      scope:'التسلسل الهرمي للقيمة العادلة (IFRS 13.72–90): المستوى 1 أسعار معلنة في أسواق نشطة لأصول مطابقة (مثال: أسهم متداولة في تداول السعودية)؛ المستوى 2 مدخلات قابلة للملاحظة بخلاف الأسعار المعلنة؛ المستوى 3 مدخلات غير قابلة للملاحظة (مثال: نموذج عقار مقارن بمعدل رسملة غير ملاحظ — حدّ فاصل بين المستويين 2 و3). يُصنف القياس كله بحسب أدنى مدخل جوهري له، وتفصله إفصاحات §93. تمرين دخل مستقر ودائم دون تكاليف إضافية أو خيارات معقدة. التقييم المهني يتطلب افتراضات مشاركي السوق واختيار أسلوب مناسب ومدخلات قابلة للدعم. نموذج واحد لا يحسم المستوى في التسلسل الهرمي للقيمة العادلة. بناء نطاق المراجع المستقل (ISA 540.28–29): يُبنى النطاق من افتراضات وبيانات يطوّرها الفريق ويقيّمها بنفسه — لا من مجرد توسيع نقطة الإدارة بهامش — ويُضيَّق باستبعاد النقاط التي لا تدعمها الأدلة حتى لا تبقى داخله إلا نتائج معقولة؛ ثم تُقارن نقطة الإدارة به وفق قاعدة أقرب حد (ISA 540.A139).',
      run(v) {
        valid(v.cap>v.rateShock,'معدل الرسملة بعد الانخفاض يجب أن يظل موجبًا.');
        const rates=[v.cap-v.rateShock,v.cap,v.cap+v.rateShock];
        const vals=[v.noi*(1-v.noiShock/100),v.noi,v.noi*(1+v.noiShock/100)];
        const rows=vals.map((noi,i)=>[['دخل أقل','دخل أساس','دخل أعلى'][i]+' · '+asMoney(noi),...rates.map(r=>asMoney(noi/(r/100)))]);
        const metrics=[m('قيمة السيناريو الأساس',v.noi/(v.cap/100)),m('انخفاض الدخل + ارتفاع المعدل',vals[0]/(rates[2]/100)),m('ارتفاع الدخل + انخفاض المعدل',vals[2]/(rates[0]/100))];
        let note='راجع عقود الإيجار والشواغر والإيجارات السوقية ومعدلات الرسملة ومصادرها.';
        if (v.rangeLow>0||v.rangeHigh>0) {
          valid(v.rangeLow>0&&v.rangeHigh>=v.rangeLow,'حدّا نطاق المراجع يجب أن يكونا موجبين والأدنى لا يتجاوز الأعلى.');
          valid(v.mgmtPoint>0,'أدخل نقطة تقدير الإدارة المسجلة لمقارنتها بالنطاق.');
          const inside=v.mgmtPoint>=v.rangeLow&&v.mgmtPoint<=v.rangeHigh;
          const gap=v.mgmtPoint>v.rangeHigh?v.mgmtPoint-v.rangeHigh:(v.mgmtPoint<v.rangeLow?v.rangeLow-v.mgmtPoint:0);
          metrics.push(m('عرض نطاق المراجع',v.rangeHigh-v.rangeLow),t('موضع نقطة الإدارة',inside?'داخل النطاق':'خارج النطاق'),m('الحد الأدنى للتحريف مقابل النطاق',gap));
          note+= inside?' نقطة الإدارة داخل النطاق: لا ينشأ تحريف من المقارنة بالنطاق وحده، لكن قيّم موضع النقطة داخل النطاق — قربها المتكرر من أحد الحدين عبر التقديرات مؤشر تحيز يُفحص في المجموع.':' نقطة الإدارة خارج النطاق: التحريف لا يقل عن الفرق بينها وبين أقرب حد، ويُقيَّم بعد ذلك كميًا ونوعيًا وفق ISA 450. لا يصلح النطاق أساسًا لهذا الحكم إلا إذا كان ضيقًا بما يكفي — كل نقطة داخله مدعومة بأدلة ومعقولة — فالنطاق الواسع جدًا لا يميّز بين المعقول وغير المعقول.';
        }
        return result(metrics,note,table(['دخل التشغيل',...rates.map(r=>`${amount(r)}%`)],rows));
      }
    },
    {
      id:'control', group:'reporting', title:'السيطرة والتوحيد', en:'IFRS 10 · control and group eliminations', tag:'IFRS 10',
      description:'قيّم عناصر السيطرة ثم طبّق مثال حذف أرصدة وأرباح داخل المجموعة.',ref:['IFRS 10.7–8 وB86–B87، B94',refs.consolidation],
      fields:[triage('power','سلطة حالية على الأنشطة ذات الصلة؟','yes'),triage('returns','تعرض لعوائد متغيرة أو حقوق فيها؟','yes'),triage('link','قدرة على استخدام السلطة للتأثير في العوائد؟','yes'),percent('interest','حصة الأم في الربح في نموذج حقوق عادية',80),signed('parentProfit','ربح الأم بعد الضريبة قبل الحذف',7000000),signed('subsProfit','ربح التابعة بعد الضريبة قبل الحذف',3000000),money('interco','رصيد متقابل داخل المجموعة',2500000),money('inventoryProfit','ربح غير محقق في مخزون باقٍ داخل المجموعة',400000),choice('seller','بائع المخزون','sub',[['parent','الأم'],['sub','التابعة']])],
      formula:'تتحقق السيطرة عند اجتماع السلطة والعوائد المتغيرة والربط. عند التوحيد يُحذف الرصيد المتقابل، ويخفض الربح الجماعي بقيمة الربح الداخلي غير المحقق. يؤثر حذف ربح التابعة على حصة NCI في المثال. حذف ربح المخزون الداخلي يُنسب بين الأم وNCI بحسب البائع؛ حذف الرصيد المتقابل لا أثر له في الربح؛ النموذج لا يعالج شهرة الاستحواذ ولا قياس NCI عند الاستحواذ ولا فروق الترجمة.',
      scope:'تابعة تم توحيدها طوال الفترة بسياسات متسقة، ومصالح بسيطة، دون ضرائب مؤجلة أو توزيعات داخلية أو عملية استحواذ. تحقّق من الحقوق الجوهرية، علاقة الأصيل والوكيل، واستثناءات التوحيد. نسبة الملكية وحدها لا تحسم السيطرة.',
      run(v) {
        const elements=[v.power,v.returns,v.link];
        if(elements.includes('no')) return result([t('الخلاصة','عناصر السيطرة غير مكتملة')],'حدد المتطلب التالي حسب التصنيف والشروط المنطبقة، مثل IFRS 11 أو IAS 28 أو IFRS 9.');
        if(elements.includes('pending')) return result([t('الخلاصة','تقييم السيطرة قيد الاستكمال')],'حدّد الحقوق الجوهرية والأنشطة ذات الصلة ومن يوجّهها عمليًا.');
        const total=v.parentProfit+v.subsProfit-v.inventoryProfit;
        const nci=(v.subsProfit-(v.seller==='sub'?v.inventoryProfit:0))*(1-v.interest/100);
        return result([t('الخلاصة','توحيد بحسب افتراضات الحالة'),m('أرصدة متقابلة محذوفة',v.interco),m('ربح موحد',total),m('حصة مالكي الأم من الربح',total-nci),m('حصة NCI من الربح',nci)],'احذف الأرصدة والمعاملات الداخلية بالكامل، وقيّم أثر الضريبة المؤجلة وفق IAS 12 عند التطبيق الحقيقي.');
      }
    },
    {
      id:'liquidity', group:'finance', title:'استمرارية التمويل وسيولة 12 شهرًا', en:'Liquidity × downside forecast', tag:'ISA 570 · IAS 1',
      description:'راقب نهاية كل شهر عند تأخر التحصيل، زيادة التكلفة أو تعثر سحب تسهيلات. المرجع: IAS 1.25–26؛ طبّق إصدار ISA 570 النافذ لفترة المراجعة.',ref:['ISA 570 (Revised 2024) · IAASB',refs.gc],
      fields:[money('cash','رصيد النقد المتاح أول الفترة',2000000),money('monthlyIn','تحصيل شهري قبل الصدمة',1200000),money('monthlyOut','دفع شهري قبل الصدمة',1050000),percent('fall','انخفاض التحصيل',20),percent('rise','زيادة المدفوعات',5),money('draw','سحب مؤكد من تسهيل متاح',1500000),integer('drawMonth','شهر سحب التسهيل',5,12,1),money('debt','أصل دين مستحق دفعة واحدة',2500000),integer('debtMonth','شهر استحقاق أصل الدين',8,12,1)],
      formula:'رصيد الشهر = افتتاحي الشهر + التحصيل المتأثر − المدفوعات المتأثرة + سحب التمويل − أصل الدين المستحق. افصل النقد المتاح عن النقد المقيد.',
      scope:'توقع شهري مبسط بخطتي أساس وضغط. اربط تاريخ الانطلاق وأفق التقييم بالإطار والإصدار النافذ. ISA 570 (Revised 2024) نافذ دوليًا للفترات التي تبدأ في أو بعد 15 ديسمبر 2026، ويشمل تقييم المراجع لفترة لا تقل عن 12 شهرًا من تاريخ اعتماد القوائم. لا يحل توقع 12 شهرًا تقويميًا محل ذلك التقييم.',
      run(v) {
        let base=v.cash, stressed=v.cash, minimum=v.cash, first=0;
        const rows=Array.from({length:12},(_,i)=>{
          const month=i+1, funding=(month===v.drawMonth?v.draw:0)-(month===v.debtMonth?v.debt:0);
          base+=v.monthlyIn-v.monthlyOut+funding;
          stressed+=v.monthlyIn*(1-v.fall/100)-v.monthlyOut*(1+v.rise/100)+funding;
          minimum=Math.min(minimum,stressed);
          if(first===0&&stressed<-0.005) first=month;
          return [month,asMoney(funding),asMoney(base),asMoney(stressed)];
        });
        return result([m('نقد نهاية السنة · الأساس',base),m('نقد نهاية السنة · الضغط',stressed),m('أدنى نقد · الضغط',minimum),t('أول شهر بعجز تحت الضغط',first?String(first):'لا عجز شهري في السيناريو')],first?'اطلب تمويلًا قابلًا للإثبات أو تدفقات بديلة، واختبر توقيتها وجدواها. العجز مؤشر يستدعي التقييم ولا يحسم أساس الإعداد.':'راجع القدرة على الوفاء داخل الشهر، وضمانات التمويل، والأحداث اللاحقة والبدائل.',table(['الشهر','صافي التمويل','نهاية الشهر · الأساس','نهاية الشهر · الضغط'],rows));
      }
    },
    {
      id:'covenant', group:'finance', title:'حساسية التعهدات البنكية', en:'Net debt / EBITDA · headroom', tag:'تمرين عقدي',
      description:'قارن هامش تعهد صافي الدين إلى EBITDA قبل الصدمة وبعدها.',ref:['المرجع النافذ قبل 2027: IAS 1.69(d)، 72A–72B، 76ZA فقط. مراجع IFRS 18 لا تُستخدم إلا لفترات تبدأ في أو بعد 1 يناير 2027',refs.covenants],
      fields:[money('debt','دين داخل تعريف الاتفاقية',72000000),money('cash','نقد قابل للخصم وفق الاتفاقية',12000000),money('ebitda','EBITDA معدلة حسب التعهد',20000000,{min:0.01}),number('limit','الحد الأقصى للرافعة (×)',3.5,{min:0.01,max:100}),percent('fall','انخفاض EBITDA',20,{max:99.99}),money('extra','زيادة الدين تحت الضغط',0)],
      formula:'صافي الدين = الدين المتفق عليه − النقد المؤهل. الرافعة = صافي الدين ÷ EBITDA وفق الاتفاقية. هامش الدين = الحد × EBITDA − صافي الدين.',
      scope:'تعريفات وشروط هذا المثال افتراضية. راجع تاريخ الاختبار وحقوق التأجيل القائمة عند تاريخ التقرير، التنازل وتوقيته، والتزامات الإفصاح. التعهدات التي يجب الالتزام بها بعد تاريخ التقرير تعالج وفق شروط المعيار وتختلف عن التعهدات القائمة في ذلك التاريخ.',
      run(v) {
        const nd=v.debt-v.cash, stress=nd+v.extra, earnings=v.ebitda*(1-v.fall/100);
        const basic=nd/v.ebitda, stressed=stress/earnings;
        return result([x('الرافعة · الأساس',basic),x('الرافعة · الضغط',stressed),m('هامش الدين · الأساس',v.limit*v.ebitda-nd),m('هامش الدين · الضغط',v.limit*earnings-stress)],stressed>v.limit+1e-10?'يتجاوز السيناريو الضاغط الحد المفترض. تحقق من التعهد الموقع والآثار التعاقدية والتصنيف والإفصاح.':'السيناريو الضاغط في الحد المفترض أو تحته. افحص مدى قربه من التعهد وقدم حساسية ملائمة.');
      }
    },
    {
      id:'residue', group:'audit', title:'مقيّم المعلومات المالية غير المشمولة بنطاق مراجعة المجموعة', en:'Unscoped residue evaluator · ISA 600 (Revised)', tag:'ISA 600 · تمرين حكم',
      description:'اختبر اختبار الاحتمال المعقول: هل يمكن أن تحتوي المعلومات المالية التي لم يشملها نطاق عمل المكونات على تحريف جوهري للمجموعة؟',ref:auditStandard('ISA 600 (Revised) · تحديد المكونات وأنواع العمل وكفاية أدلة المجموعة'),
      fields:[choice('stage','مرحلة التقييم','planning',[['planning','التخطيط — عند تحديد النطاق'],['completion','الإتمام — إعادة التقييم بالنتائج الفعلية']]),money('groupMat','الأهمية النسبية للمجموعة ككل',1000000,{min:0.01}),money('unscoped','إجمالي المعلومات المالية غير المشمولة بأي عمل على المكونات',2600000,{min:0}),money('largest','أكبر حساب أو إفصاح منفرد داخل البواقي غير المشمولة',450000,{min:0}),triage('priorMis','ظهرت في البواقي تحريفات في فترات سابقة أو في الفترة الحالية؟','no'),triage('fraudRisk','توجد مؤشرات غش أو تجاوز إدارة أو معاملات غير عادية داخل البواقي؟','no'),triage('related','تتركز في البواقي أطراف ذات علاقة أو بنود تقديرية عالية الحكم؟','no'),triage('structural','دخلت البواقي مكونات جديدة أو تغيّرت هياكلها أو أنظمتها خلال الفترة؟','no'),triage('weakCtl','الرقابة على البواقي أو على عملية التوحيد ضعيفة أو غير مختبرة؟','no')],
      formula:'الاختبار نوعي قبل أن يكون كميًا: قارن أكبر بند منفرد في البواقي بالأهمية النسبية للمجموعة، وقارن إجمالي البواقي بها مضاعفاتٍ، ثم زِن خمسة عوامل نوعية. أي بند منفرد قد يبلغ الأهمية بذاته يجعل الاحتمال قائمًا مهما صغُر الإجمالي.',
      scope:'عتبات المضاعفات المستخدمة في قرار هذه الأداة (ضعفان وخمسة أضعاف) عتبات استرشادية تعليمية خاصة بالموقع لتنظيم الحكم، وليست حدودًا في ISA 600 (Revised) — وبنية الاختبار ذاتها (احتمال معقول حسابًا بحساب) بناء تعليمي خاص بالموقع يُفعّل خطر التجميع .14(أ) وتحديد النطاق .37–.44 وتقييم عمل مراجع المكوّن .45–.48 والتقويم الختامي .51–.52 والمواد A144–A156، لا اختبارًا منصوصًا بهذه الصيغة في المعيار؛ فالمعيار يطلب حكمًا على الاحتمال المعقول بأن تحتوي المعلومات غير المشمولة على تحريف جوهري، حسابًا حسابًا وإفصاحًا إفصاحًا، عند التخطيط وعند الإتمام. عند قيام الاحتمال تعمل حلقة تحديد النطاق تكراريًا: أضف حسابات أو إفصاحات إلى النطاق، أو نفّذ إجراءات إضافية على بنود البواقي (وقد تكون دون الأهمية النسبية للتنفيذ للمكوّن)، أو أضف مكونات إلى النطاق، ثم أعد الاختبار حتى يصبح الاحتمال بعيدًا، ووثّق الأساس. البواقي ليست «صفر عمل»: تبقى الإجراءات التحليلية على مستوى المجموعة مطبقة عليها دائمًا.',
      run(v) {
        valid(v.largest<=v.unscoped,'أكبر بند منفرد لا يمكن أن يتجاوز إجمالي البواقي غير المشمولة.');
        const factors=[['تحريفات سابقة أو حالية في البواقي',v.priorMis],['مؤشرات غش أو تجاوز أو معاملات غير عادية',v.fraudRisk],['تركز أطراف ذات علاقة أو تقديرات عالية الحكم',v.related],['مكونات جديدة أو تغيرات هيكلية أو نظامية',v.structural],['ضعف رقابة البواقي أو التوحيد',v.weakCtl]];
        const flags=factors.filter(([,value])=>value==='yes').length, pending=factors.filter(([,value])=>value==='pending').length;
        const agg=v.unscoped/v.groupMat, single=v.largest/v.groupMat;
        let verdict, level;
        if(single>=1) { verdict='احتمال معقول قائم — البواقي غير آمنة'; level=2; }
        else if(flags>=2||agg>=5) { verdict='احتمال معقول قائم — البواقي غير آمنة'; level=2; }
        else if(flags===1||agg>=2||pending>0) { verdict='احتمال لا يمكن استبعاده — إجراءات إضافية موجّهة قبل القبول'; level=1; }
        else { verdict='الاحتمال المعقول منخفض — تُقبل البواقي مع التحليل والتوثيق'; level=0; }
        const rows=factors.map(([label,value])=>[label,value==='yes'?'قائم — يرفع الاحتمال':value==='pending'?'لم يُحسم — يُستكمل التقييم':'غير قائم']);
        rows.push(['أكبر بند منفرد مقابل أهمية المجموعة',amount(single)+'×'+(single>=1?' — قد يكون جوهريًا بذاته':'')]);
        rows.push(['إجمالي البواقي مقابل أهمية المجموعة',amount(agg)+'×']);
        let note;
        if(level===2) note='شغّل حلقة تحديد النطاق: أضف الحساب أو الإفصاح صاحب الاحتمال إلى نطاق عمل مكوّن، أو نفّذ إجراءات إضافية على بنود البواقي ولو دون الأهمية النسبية للتنفيذ للمكوّن، أو أضف المكوّن نفسه إلى النطاق، ثم أعد هذا الاختبار. لا يُقبل الاستنتاج على كفاية أدلة المجموعة قبل أن يصبح الاحتمال بعيدًا.';
        else if(level===1) note='وجّه إجراءات إضافية إلى موضع العامل القائم أو غير المحسوم: إجراءات تحليلية مفصلة على مستوى الحساب، أو اختبارات تفاصيل لبنود مختارة من البواقي، أو توسيع عمل مكوّن قائم؛ ثم أعد التقييم ووثّق لماذا أصبح الاحتمال بعيدًا.';
        else note='وثّق الاختبار حسابًا حسابًا وإفصاحًا إفصاحًا: حجم البواقي ومضاعفاتها، وغياب العوامل النوعية، والإجراءات التحليلية المطبقة عليها على مستوى المجموعة، وأعد الاختبار عند الإتمام بالنتائج الفعلية.';
        if(v.stage==='completion') note+=' هذا تقييم إتمام: قارن النتيجة بما ظهر فعلًا من تحريفات في الأجزاء المشمولة؛ فظهور نمط تحريفات هناك يعيد فتح احتمال البواقي ولو كان اختبار التخطيط مطمئنًا.';
        return result([t('حكم اختبار الاحتمال المعقول',verdict),m('إجمالي البواقي غير المشمولة',v.unscoped),x('الإجمالي كمضاعف لأهمية المجموعة',agg),x('أكبر بند منفرد كمضاعف',single),n('عوامل نوعية قائمة',flags)],note,table(['العامل','الحالة'],rows),level>0);
      }
    },
    {
      id:'ia-gate', group:'audit', title:'بوابات استخدام عمل المراجعة الداخلية والمساعدة المباشرة', en:'ISA 610 gates · function work & direct assistance', tag:'ISA 610 · تمرين قرار',
      description:'اختبر البوابات التي تُغلق استخدام عمل وظيفة المراجعة الداخلية أو المساعدة المباشرة عند فشل أي شرط — دون تعويض بين الشروط.',ref:auditStandard('ISA 610 (Revised 2013).14–24، 30–35'),
      fields:[choice('route','المسار المطلوب اختباره','function',[['function','استخدام عمل وظيفة المراجعة الداخلية'],['direct','المساعدة المباشرة من مراجعين داخليين']]),triage('objectivity','موضوعية الوظيفة كافية: مكانة تنظيمية وسياسات تمنع التضارب ولا قيود غير ملائمة؟ (لمسار العمل)','yes'),triage('competence','كفاءة الوظيفة كافية: تدريب وخبرة وموارد ملائمة لطبيعة العمل؟ (لمسار العمل)','yes'),triage('systematic','نهج الوظيفة منظم ومنضبط بما فيه التخطيط والتوثيق ورقابة الجودة؟ (لمسار العمل)','yes'),choice('lawBar','هل يحظر القانون أو النظام في الولاية استخدام المساعدة المباشرة؟ (لمسار المساعدة)','no',[['no','لا حظر'],['yes','يوجد حظر قانوني أو نظامي']]),triage('indivThreat','تهديدات موضوعية لدى الأفراد المعنيين بالمساعدة: غائبة أو عولجت بضمانات؟ (لمسار المساعدة)','yes'),triage('indivComp','كفاءة الأفراد المعنيين بالمساعدة كافية للعمل المراد إسناده إليهم؟ (لمسار المساعدة)','yes'),choice('workType','طبيعة العمل المراد إسناده كمساعدة مباشرة','routine',[['judgment','إجراءات تنطوي على أحكام جوهرية في المراجعة'],['highrisk','إجراءات تتصل بخطر تحريف مقدّر أعلى ويتطلب حكمًا أكثر من محدود'],['reported','عمل شاركت فيه المراجعة الداخلية أصلًا وسيُبلَّغ للإدارة أو المكلفين بالحوكمة بوصفه عملها'],['decisions','قرارات المراجع الخارجي بشأن استخدام عمل المراجعة الداخلية والمساعدة نفسها'],['routine','إجراءات روتينية محدودة الحكم: مطابقات وتتبع وإعادة حساب بسيطة تحت التوجيه']])],
      formula:'مسار العمل: ثلاث بوابات تراكمية — الموضوعية والكفاءة والنهج المنظم المنضبط؛ فشل أي بوابة يغلق المسار كله ولا يعوّضه نجاح الأخريين. مسار المساعدة: حظر قانوني يغلقه أصلًا، ثم بوابتا تهديدات الأفراد وكفاءة الأفراد (ISA 610.26–28)، ثم حظر مطلق على أربع فئات عمل لا تُسند أبدًا.',
      scope:'الأحكام هنا على وقائع تُدخلها أنت؛ فالمعيار يطلب تقييمًا موثقًا لكل بوابة بأدلة (مكانة الوظيفة وخط إبلاغها وقيودها، ومؤهلات أفرادها وتدريبهم، وأدلة نهجها المنضبط ورقابة جودتها). حتى عند فتح البوابات: يبقى المراجع الخارجي وحده مسؤولًا عن الرأي، ويجب أن ينفذ بنفسه عملًا كافيًا في كل مجال يستخدم فيه عمل الوظيفة، وأن يعيد أداء بعض الأعمال، وأن يقلّ اعتماده كلما ارتفع الحكم المطلوب وخطر التحريف المقدّر. وفي المساعدة المباشرة تلزم اتفاقات مكتوبة مسبقة وتوجيه وإشراف ومراجعة مشددة، ولا يصبح المراجعون الداخليون أعضاء في فريق الارتباط.',
      run(v) {
        if(v.route==='function') {
          const gates=[['الموضوعية',v.objectivity],['الكفاءة',v.competence],['النهج المنظم والمنضبط ورقابة الجودة',v.systematic]];
          const failed=gates.filter(([,value])=>value==='no').map(([label])=>label), open=gates.filter(([,value])=>value==='pending').map(([label])=>label);
          const rows=gates.map(([label,value])=>[label,value==='yes'?'مستوفاة':value==='no'?'فاشلة — تُغلق البوابة':'لم تُحسم بعد']);
          if(failed.length) return result([t('قرار البوابات','ممنوع — لا يجوز استخدام عمل الوظيفة'),t('البوابات الفاشلة',failed.join(' · '))],'فشل بوابة واحدة يكفي للمنع ولا يعوّضه استيفاء البوابات الأخرى: القاعدة كلٌّ أو لا شيء. نفّذ العمل بنفسك أو بفريقك، ووثّق التقييم وسبب الإغلاق، وأبلغ المكلفين بالحوكمة بأثر ذلك على الخطة إن كان جوهريًا.',table(['البوابة','الحالة'],rows),true);
          if(open.length) return result([t('قرار البوابات','معلّق — استكمل تقييم البوابات قبل أي استخدام'),t('بوابات لم تُحسم',open.join(' · '))],'لا يُبنى اعتماد على تقييم ناقص: احصل على أدلة كل بوابة (خط الإبلاغ والقيود، المؤهلات والتدريب، أدلة الانضباط ورقابة الجودة) واحسمها قبل تحديد أي عمل سيُستخدم.',table(['البوابة','الحالة'],rows),true);
          return result([t('قرار البوابات','مفتوحة — يجوز الاستخدام ضمن حدود'),t('المسؤولية عن الرأي','تبقى على المراجع الخارجي وحده')],'فتح البوابات بداية لا نهاية: حدّد أي عمل للوظيفة يتصل بخطتك، واختبر كفايته (تخطيطًا وأداءً وإشرافًا وتوثيقًا واستنتاجات)، وأعد أداء بعض الأعمال بنفسك، وقلّل الاستخدام كلما ارتفع الحكم المطلوب أو خطر التحريف، وأعد تقييم استنتاجات الوظيفة قبل الإتمام.',table(['البوابة','الحالة'],rows));
        }
        const prohibited={judgment:'أحكام جوهرية',highrisk:'خطر أعلى بحكم أكثر من محدود',reported:'عمل الوظيفة المُبلَّغ بوصفه عملها',decisions:'قرارات استخدام المراجعة الداخلية ذاتها'};
        const rows=[['الحظر القانوني أو النظامي',v.lawBar==='yes'?'قائم — يغلق المسار أصلًا':'غير قائم'],['تهديدات موضوعية الأفراد',v.indivThreat==='yes'?'غائبة أو معالجة بضمانات':v.indivThreat==='pending'?'لم تُحسم':'قائمة بلا معالجة كافية — تُغلق للأفراد المعنيين'],['كفاءة الأفراد',v.indivComp==='yes'?'كافية للعمل المسند':v.indivComp==='pending'?'لم تُحسم':'غير كافية — تُغلق للأفراد المعنيين'],['فئة العمل المسند',v.workType==='routine'?'روتيني محدود الحكم — قابل للإسناد':'محظور مطلقًا: '+prohibited[v.workType]]];
        if(v.lawBar==='yes') return result([t('قرار البوابات','ممنوع — المساعدة المباشرة محظورة في هذه الولاية'),t('البديل','استخدام عمل الوظيفة عبر مسار العمل إن فُتحت بواباته')],'حيث يحظر القانون أو النظام المساعدة المباشرة لا يجوز استخدامها مهما بلغت الضمانات؛ وقد يبقى مسار استخدام عمل الوظيفة متاحًا إذا استوفى بواباته الثلاث.',table(['البوابة','الحالة'],rows),true);
        if(v.workType!=='routine') return result([t('قرار البوابات','ممنوع — هذا العمل لا يُسند أبدًا كمساعدة مباشرة'),t('الفئة المحظورة',prohibited[v.workType])],'الحظر هنا على طبيعة العمل ذاته ولا ترفعه الضمانات ولا الإشراف: نفّذه بفريق الارتباط نفسه. الأعمال القابلة للإسناد هي الروتينية محدودة الحكم تحت توجيه الفريق وإشرافه ومراجعته.',table(['البوابة','الحالة'],rows),true);
        if(v.indivComp!=='yes') return result([t('قرار البوابات',v.indivComp==='pending'?'معلّق — احسم كفاءة الأفراد أولًا':'ممنوع للأفراد المعنيين — كفاءة غير كافية'),'الإجراء','قيّم كفاءة كل فرد للعمل المسند إليه تحديدًا (ISA 610.27–28)'],'لا يُسند عمل مساعدة مباشرة لفرد لا يملك كفاءة كافية له مهما سلمت موضوعيته؛ فبوابة الكفاءة الفردية مستقلة عن بوابة الموضوعية.',table(['البوابة','الحالة'],rows),true);
        if(v.indivThreat!=='yes') return result([t('قرار البوابات',v.indivThreat==='pending'?'معلّق — احسم تهديدات الأفراد أولًا':'ممنوع للأفراد المعنيين — تهديد موضوعية غير معالَج'),'الإجراء','استفسار موثق عن المصالح والعلاقات لكل فرد قبل الإسناد'],'قيّم موضوعية كل فرد سيقدم المساعدة على حدة؛ فتهديد لا يمكن تخفيضه إلى مستوى مقبول — كمراجعة الفرد لعمله هو — يمنع إسناده، ولا يكفي تقييم الوظيفة جماعيًا.',table(['البوابة','الحالة'],rows),true);
        return result([t('قرار البوابات','مفتوحة — يجوز الإسناد ضمن حدود'),t('قبل البدء','اتفاقات مكتوبة + توجيه وإشراف ومراجعة مشددة')],'اشترط قبل البدء: اتفاقًا مكتوبًا من المنشأة بعدم التدخل، والتزام المراجعين الداخليين بالسرية وبإبلاغ الفريق بالمصالح والتهديدات، ثم وجّه العمل وأشرف عليه وراجعه بربط كل إجراء بدليله؛ أوراق المساعدة جزء من ملف المراجعة، ويبقى الرأي مسؤولية المراجع الخارجي وحده.',table(['البوابة','الحالة'],rows));
      }
    }
  ];

  function metricValue(value, style) {
    if(style==='money') return asMoney(value);
    if(style==='percent') return `${amount(value)}%`;
    if(style==='multiple') return `${amount(value)}×`;
    return style==='number'?amount(value):value;
  }

  function fieldsMarkup(fields, prefix, escape) {
    return fields.map(field=>{
      const id=`${prefix}-${field.id}`;
      const control=field.type==='select'
        ? `<select name="${field.id}" id="${id}">${field.options.map(([value,label])=>`<option value="${escape(value)}"${field.value===value?' selected':''}>${escape(label)}</option>`).join('')}</select>`
        : `<input dir="ltr" type="number" name="${field.id}" id="${id}" min="${field.min}" max="${field.max}" step="${field.step}" value="${field.value}" required>`;
      const label = String(field.label ?? "").trim() || String(field.id ?? "").replace(/[-_]+/g, " ");
      return `<div class="calc-field"><label for="${id}">${escape(label)}</label>${control}</div>`;
    }).join('');
  }

  function resultMarkup(outcome, escape, title) {
    const data=outcome.metrics.map(([label,value,style],mi)=>`
      <div class="metric${mi===0?' calc-primary':''}"><span>${escape(label)}</span><strong><bdi>${escape(metricValue(value,style))}</bdi></strong></div>`).join('');
    const note=outcome.note?`<p class="notice${outcome.warn?' calc-warn':''}">${escape(outcome.note)}</p>`:'';
    let details='';
    if(outcome.table) {
      const {headers,rows}=outcome.table;
      details=`<div class="table-wrap calc-table" tabindex="0" role="region" aria-label="${escape('جدول نتائج '+title)}"><table><caption class="calc-sr-only">${escape('تفاصيل نتائج '+title)}</caption><thead><tr>${headers.map(heading=>`<th scope="col">${escape(heading)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((cell,i)=>i===0?`<th scope="row"><bdi>${escape(cell)}</bdi></th>`:`<td><bdi>${escape(cell)}</bdi></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }
    return {metrics:`<div class="metrics calc-metrics">${data}</div>${note}`,details};
  }

  function readFields(form, fields) {
    return Object.fromEntries(fields.map(field=>{
      const input=form.elements.namedItem(field.id);
      if(field.type==='select') {
        valid(field.options.some(([value])=>value===input.value),`اختر قيمة من القائمة «${field.label}».`);
        return [field.id,input.value];
      }
      const value=input.valueAsNumber;
      valid(Number.isFinite(value)&&input.validity.valid,`تحقق من «${field.label}». المجال المقبول ${amount(field.min)} إلى ${amount(field.max)}${field.step===1?' ويُدخل كعدد صحيح':''}.`);
      return [field.id,value];
    }));
  }

  // ------------------------------------------------------------- share links
  // حالة الحاسبة تسافر في نص الاستعلام (query string) وليس في الجزء (fragment):
  // core.js يملك location.hash لتوجيه الوحدات (يقسمها إلى وحدة/مرساة)، فكتابة الحالة
  // هناك تتعارض مع الموجّه. المفاتيح مُنَطَّقة لكل أداة بالشكل `c-<toolId>.<fieldId>`
  // حتى يحمل رابط واحد عدة حاسبات، ومفتاح أداة أخرى لا يخص هذه الأداة.
  const SHARE_PREFIX = 'c-';
  const SHARE_MAX_VALUE = 40; // القيمة المشروعة قصيرة؛ الأطول نفايات
  const shareText = {
    button: 'رابط المشاركة',
    copied: 'تم نسخ الرابط. يفتح هذا الرابط الحاسبة بالمدخلات والنتائج نفسها.',
    manual: 'انسخ هذا الرابط لمشاركة المدخلات والنتائج:',
    label: 'رابط قابل للمشاركة لهذه الحاسبة',
    restored: 'تم استرجاع المدخلات والنتائج من رابط تمت مشاركته.',
    rejected: 'تم تجاهل قيم غير صالحة للحقول التالية:'
  };

  const shareOwnKey = tool => SHARE_PREFIX + tool.id + '.';
  const shareAttr = text => String(text).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));

  // تحليل يدوي: URLSearchParams كائن بيئة، وهذه الوحدة تعمل أيضاً في صندوق رمل
  // لا يحتوي إلا على بدائيات اللغة. الترميز المشوّه يُنتج مفتاحاً فارغاً بدل أن يرمي.
  function sharePairs(search) {
    const raw = String(search || '').replace(/^\?/, '');
    const pairs = [];
    raw.split('&').forEach(part => {
      if (!part) return;
      const at = part.indexOf('=');
      const keyPart = at === -1 ? part : part.slice(0, at);
      const valuePart = at === -1 ? '' : part.slice(at + 1);
      // نفك المفتاح والقيمة كلًا على حدة: قيمة مشوّهة (`%ZZ`) يجب أن تُنسَب إلى حقلها
      // حتى يُبلَّغ عنها، بينما مفتاح مشوّه يُهمَل ببساطة.
      let key = null, value = null;
      try { key = decodeURIComponent(keyPart.replace(/\+/g, ' ')); } catch (error) { key = null; }
      try { value = decodeURIComponent(valuePart.replace(/\+/g, ' ')); } catch (error) { value = null; }
      pairs.push([key, value]);
    });
    return pairs;
  }

  // لا تُقبل القيمة المفكوكة إلا إذا كانت صالحة لذلك الحقل تحديداً: القوائم يجب أن
  // تطابق أحد خياراتها، والأرقام يجب أن تكون منتهية وداخل المدى المعلن للخلف وعدداً
  // صحيحاً حيث الخطوة 1. ما عدا ذلك يُرفض ويبقى الحقل على قيمته الافتراضية، فيتحوّل
  // الرابط المشوّه إلى حاسبة تعمل بدل صفحة معطلة.
  function shareAccept(field, raw) {
    if (typeof raw !== 'string' || raw.length === 0 || raw.length > SHARE_MAX_VALUE) return null;
    if (field.type === 'select') {
      return (field.options || []).some(option => option[0] === raw) ? raw : null;
    }
    const text = raw.trim();
    if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d{1,3})?$/.test(text)) return null;
    const value = Number(text);
    if (!Number.isFinite(value)) return null;
    if (Number.isFinite(field.min) && value < field.min) return null;
    if (Number.isFinite(field.max) && value > field.max) return null;
    if (field.step === 1 && !Number.isInteger(value)) return null;
    return value;
  }

  function shareEncode(tool, values) {
    const parts = [];
    (tool.fields || []).forEach(field => {
      const value = values ? values[field.id] : undefined;
      if (value === undefined || value === null || value === '') return;
      parts.push(encodeURIComponent(shareOwnKey(tool) + field.id) + '=' + encodeURIComponent(String(value)));
    });
    return parts.join('&');
  }

  function shareDecode(tool, search) {
    const own = shareOwnKey(tool);
    const fields = new Map((tool.fields || []).map(field => [field.id, field]));
    const values = Object.create(null); // بلا نموذج أولي: مفتاح __proto__ لا يلوّث
    const rejected = [];
    let ignored = 0;
    sharePairs(search).forEach(pair => {
      const [key, raw] = pair;
      if (key === null || !key.startsWith(own)) return;
      const field = fields.get(key.slice(own.length));
      if (!field) { ignored++; return; }
      const accepted = shareAccept(field, raw);
      if (accepted === null) { rejected.push(field.id); return; }
      values[field.id] = accepted;
    });
    return { values, rejected, ignored };
  }

  // كتابة الحالة المفكوكة في نموذج حي حتى تعيد الصفحة إنتاج المدخلات المشتركة،
  // وإرجاع ما طُبِّق وما أُسقط حتى تكون الواجهة صادقة مع رابط صالح جزئياً.
  function shareApply(tool, form, search) {
    const decoded = shareDecode(tool, search);
    let applied = 0;
    (tool.fields || []).forEach(field => {
      if (!(field.id in decoded.values)) return;
      const control = form && form.elements ? form.elements.namedItem(field.id) : null;
      if (!control) return;
      control.value = String(decoded.values[field.id]);
      applied++;
    });
    return { values: decoded.values, rejected: decoded.rejected, ignored: decoded.ignored, applied };
  }

  // رابط المشاركة الكامل: تُستبدل معاملات هذه الأداة وحدها، وتبقى المعاملات الأخرى
  // (كلمة بحث، وسم حملة) كما هي، ويشير الجزء إلى بطاقة هذه الأداة فيفتح الرابط
  // الحاسبة بدل أعلى المكتبة.
  function shareLink(tool, values, base) {
    const source = String(base || (typeof location !== 'undefined' ? location.href : ''));
    const hashAt = source.indexOf('#');
    const head = hashAt === -1 ? source : source.slice(0, hashAt);
    const queryAt = head.indexOf('?');
    const path = queryAt === -1 ? head : head.slice(0, queryAt);
    const kept = sharePairs(queryAt === -1 ? '' : head.slice(queryAt + 1))
      .filter(pair => pair[0] !== null && pair[1] !== null && !pair[0].startsWith(SHARE_PREFIX))
      .map(pair => encodeURIComponent(pair[0]) + '=' + encodeURIComponent(pair[1]));
    const encoded = shareEncode(tool, values);
    const query = kept.concat(encoded ? [encoded] : []).join('&');
    return path + (query ? '?' + query : '') + '#calculators/calc-' + tool.id;
  }

  const share = { encode: shareEncode, decode: shareDecode, apply: shareApply, link: shareLink, prefix: SHARE_PREFIX };

  const calcCss=`
    .calc-library{display:grid;gap:2rem}
    .calc-library :is(h2,h3,p){margin-block-start:0}
    .calc-library .calc-jump{display:flex;gap:.5rem;flex-wrap:wrap}
    .calc-library .calc-group{scroll-margin-top:6rem}
    .calc-library .calc-group h3{margin-block-end:.8rem}
    .calc-library .calc-card{border:1px solid var(--line,rgba(120,130,140,.34));border-radius:1rem;margin-block-end:.55rem;scroll-margin-top:6rem;overflow:hidden;background:var(--surface,transparent)}
    .calc-library .calc-card[open]{border-color:var(--primary,#127669)}
    .calc-library .calc-card summary{padding:1rem;cursor:pointer;line-height:1.55}
    .calc-library .calc-card summary::marker{color:var(--primary,#127669)}
    .calc-library .calc-summary-title{font-size:1rem;font-weight:700;margin-inline:.4rem;display:inline}
    .calc-library .calc-summary-note{font-size:.8rem;display:block;margin-inline:1.3rem;overflow-wrap:anywhere}
    .calc-library .calc-card .pill{white-space:normal;display:inline-block;font-size:.7rem}
    .calc-library .calc-body{padding:1rem;border-block-start:1px solid var(--line,rgba(120,130,140,.30))}
    .calc-library .calc-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:.75rem;align-items:end;margin-block:1rem}
    .calc-library .calc-field{display:grid;gap:.25rem;min-width:0}
    .calc-library .calc-field label{font-size:.86rem;font-weight:600}
    .calc-library .calc-field :is(select,input){width:100%;background:var(--surface,Canvas);color:inherit;border:1px solid var(--line,rgba(120,130,140,.55));border-radius:.55rem;padding:.55rem .65rem;min-height:2.55rem;font:inherit}
    .calc-library .calc-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-block-end:.9rem}
    .calc-library .calc-share{display:grid;gap:.4rem;margin-block-end:.6rem}
    .calc-library .calc-share-url{width:100%;font:inherit;font-size:.86rem;padding:.45rem .6rem;border:1px solid var(--line,rgba(120,130,140,.34));border-radius:.5rem;background:transparent;color:inherit;direction:ltr;text-align:start}
    .calc-library .calc-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:.5rem;margin-block:.7rem}
    .calc-library .calc-metrics .metric{min-width:0;overflow-wrap:anywhere}
    .calc-library .calc-metrics strong{font-size:1.12rem;white-space:normal;display:block}
    .calc-library .calc-table{max-height:23rem;overflow:auto;margin-block:.85rem}
    .calc-library .calc-table table{width:100%;border-collapse:collapse;font-size:.87rem}
    .calc-library .calc-table :is(th,td){padding:.55rem;text-align:start;border-block-end:1px solid var(--line,rgba(120,130,140,.30))}
    .calc-library .calc-table thead th{background:var(--surface,Canvas);position:sticky;top:0;white-space:nowrap;z-index:1}
    .calc-library .calc-assumptions{border-block-start:1px solid var(--line,rgba(120,130,140,.30));padding-block-start:.75rem;margin-block-start:1rem}
    .calc-library .calc-assumptions p{margin:.4rem 0}
    .calc-library .calc-error{border-inline-start:3px solid var(--danger,#b54835)}
    .calc-library .calc-warn{border-inline-start:3px solid var(--danger,#b54835);background:var(--danger-soft,transparent)}
    .calc-library .calc-primary{border:2px solid var(--primary,#127669)}
    .calc-library .calc-stale{opacity:.55}
    .calc-library .calc-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
    @media(max-width:560px){.calc-library .calc-body{padding:.75rem}.calc-library .calc-card summary{padding:.7rem}}
    @media print{.calc-library .calc-jump,.calc-library .calc-actions {display:none!important}.calc-library .calc-card{overflow:visible}.calc-library .calc-table{max-height:none;overflow:visible}.calc-library .calc-table thead th{position:static}.calc-library [open] summary{break-after:avoid}}
  `;

  const questions=[
    {id:'calc-q-tod',topic:'ISA 530',difficulty:'متوسط',prompt:'مجتمع مشتريات بعد الاختبار الموجّه 25 مليون ريال، وTM تبلغ 1.5 مليون. المخاطر الملازمة مرتفعة والاعتماد على الرقابة مدعوم، والخطأ المتوقع 5% من TM. ما خلية الجدول التعليمي عند عمود 6%؟',choices:['25 وحدة عند ثقة 75%','42 وحدة عند ثقة 90%','13 وحدة عند ثقة 50%'],answer:0,feedback:'TM تساوي 6% من صافي المجتمع، والخطر الملازم المرتفع مع الاعتماد يقابل ثقة 75%. الخلية المنشورة عند 6% وخطأ متوقع 5% تساوي 25 وحدة.',ref:'ISA 530 — المعاينة'},
    {id:'calc-q-projection',topic:'ISA 530',difficulty:'متقدم',prompt:'أسفر الاختبار الموجّه لكل البنود الكبيرة عن خطأ معروف. كيف تقيّمه عند إسقاط نتيجة عينة سحبت من الباقي؟',choices:['أضف قيمته المعروفة بعد إسقاط عينة الباقي فقط','اضرب خطأ البنود الكبيرة في نسبة العينة','استبعده من جميع تقييمات التحريف'],answer:0,feedback:'تُسقط عينة الباقي على المجتمع الذي خرجت منه. يُقيّم خطأ البنود المستهدفة كمبلغ معروف ضمن الفروق ذات الصلة.',ref:'ISA 530.14 · ISA 450.11'},
    {id:'calc-q-revenue',topic:'IFRS 15',difficulty:'متوسط',prompt:'لا يسيطر المشتري على الشقة قيد الإنشاء ولا يستهلك منافع الأداء بالتزامن. ثبت غياب الاستخدام البديل، لكن حق الدفع عن الأداء غير قابل للإنفاذ. كيف يحدد توقيت الاعتراف؟',choices:['على مدى الزمن إذا تكررت الفوترة','عند انتقال السيطرة في نقطة زمنية','على مدى الزمن بمجرد غياب الاستخدام البديل'],answer:1,feedback:'لم يتحقق أي معيار من الفقرة 35. غياب الاستخدام البديل وحده غير كافٍ للمعيار الثالث.',ref:'IFRS 15.35–38'},
    {id:'calc-q-covenant',topic:'IAS 1 / IFRS 18',difficulty:'متقدم',prompt:'حق تأجيل سداد القرض قائم عند تاريخ التقرير. التعهد، وفق العقد، لا يجب الالتزام به إلا بعد ذلك التاريخ. ما أثر هذا التعهد على التصنيف عند تاريخ التقرير؟',choices:['يجعل القرض جاريًا تلقائيًا','لا يؤثر على التصنيف في ذلك التاريخ، وتُقيّم متطلبات الإفصاح','يُرحل الالتزام إلى حقوق الملكية'],answer:1,feedback:'التعهدات الواجب الالتزام بها بعد تاريخ التقرير لا تؤثر في حق التأجيل في ذلك التاريخ، مع فحص الإفصاحات وبقية شروط التصنيف.',ref:'IAS 1.72B(b)، 76ZA · IFRS 18.B100(b)، B106'},
    {id:'calc-q-lease',topic:'IFRS 16',difficulty:'أساسي',prompt:'في إيجار عادي بدفعات ثابتة في نهاية كل سنة، كيف يقاس التزام الإيجار عند البدء؟',choices:['مجموع الدفعات قبل الخصم','القيمة العادلة للأصل المؤجر دائمًا','القيمة الحالية لدفعات الإيجار غير المسددة'],answer:2,feedback:'تقاس المدفوعات غير المسددة بالقيمة الحالية. يُستخدم المعدل الضمني إذا أمكن تحديده بسهولة وإلا معدل الاقتراض الإضافي.',ref:'IFRS 16.26–27'},
    {id:'calc-q-rollforward',topic:'ISA 501',difficulty:'متوسط',prompt:'حضر الفريق عدًّا في 20 ديسمبر فكانت الكمية 12,400 وحدة. بين ذلك التاريخ وتاريخ التقرير ورد 3,150 وحدة وصُرف 2,780 وحدة. ما الكمية المتوقعة بتاريخ التقرير بالترحيل للأمام؟',choices:['12,770 وحدة','12,370 وحدة','18,330 وحدة'],answer:0,feedback:'الترحيل للأمام = المعدود + الوارد − الصادر = 12,400 + 3,150 − 2,780 = 12,770 وحدة. يقارن الناتج بقائمة المخزون النهائية ويُحقق في أي فرق، مع اختبار حركات الفترة الفاصلة ذاتها.',ref:'ISA 501.5'},
    {id:'calc-q-analytics',topic:'ISA 520',difficulty:'متقدم',prompt:'PM تبلغ 500,000 ريال، والتأكيد محل التحليل الجوهري خطرُه المقدّر مرتفع، والبيانات داخلية غير مختبرة، والتوقع مجزأ شهريًا لعلاقة مستقرة قابلة للتنبؤ. ما حد الفرق المقبول في تمرين الدقة المرتبطة بالمخاطر؟',choices:['187,500 ريال','250,000 ريال','500,000 ريال'],answer:0,feedback:'500,000 × معامل الخطر المرتفع 0.50 × معامل البيانات غير المختبرة 0.75 × معامل التجزئة العالية 1.00 × معامل الاستقرار 1.00 = 187,500 ريال — دون PM دائمًا، ويلزم معه اختبار البيانات قبل الاعتماد على التوقع.',ref:'ISA 520.5–7'},
    {id:'calc-q-screening',topic:'ISA 520',difficulty:'متقدم',prompt:'فرزتَ مدفوعات مجتمع مختلط المقاسات بحد مبلغ واحد فخرج 25 شاذًا من 120 بندًا (نحو 21%)، تتركّز 24 منها في مشروع البنية التحتية الأكبر مقاسًا. ما القراءة الصحيحة؟',choices:['المجتمع فاسد: حقّق في البنود الخمسة والعشرين كلها بوصفها تحريفات محتملة','القاعدة لا تلائم مجتمعًا غير متجانس: أعد بناء الفرز لكل مشروع أو بقاعدة نسبة، ثم حقّق في القائمة القصيرة الباقية','ارفع الحد حتى تختفي الشواذ كلها ثم وثّق سلامة المجتمع'],answer:1,feedback:'شواذ بهذا الحجم والتركّز تشخّص القاعدة لا المجتمع: حد المبلغ الواحد يظلم المشروع الأكبر مقاسًا. بعد إعادة البناء — لكل مشروع عند 3 × الوسيط، أو نطاق نسبة 90%–105% — تبقى قائمة قصيرة (بندان في فرز المبلغ لكل مشروع، وثلاثة في فرز النسبة) تُحقَّق بندًا بندًا؛ والفرز مؤشر للتحقيق لا دليل بذاته.',ref:'ISA 520.5–7 · ISA 315'},
    {id:'calc-q-assurance-level',topic:'ISAE 3000',difficulty:'متوسط',prompt:'في ارتباط تأكيد محدود، ظهر مؤشر تحليلي قوي على تحريف جوهري في منطقة واحدة من معلومات الموضوع. ما الموقف الصحيح؟',choices:['يُكتفى بتفسير الإدارة لأن المستوى محدود','تُنفذ إجراءات إضافية في تلك المنطقة حتى يُحسم المؤشر أو يتأكد التحريف، دون أن يتحول الارتباط كله إلى تأكيد معقول','يُخفَّض الاستنتاج تلقائيًا إلى امتناع'],answer:1,feedback:'التأكيد المحدود مستوى «ذو معنى» لا مستوى شكلي: المؤشر الجوهري يفرض تعميق العمل موضعيًا حتى الحسم أو التأكد، وقد تقارب الإجراءات الإضافية درجة إقناع المعقول في تلك المنطقة وحدها.',ref:'ISAE 3000.48L'},
    {id:'calc-q-assurance-form',topic:'ISAE 3000',difficulty:'متقدم',prompt:'تأكيد معقول على معلومات امتثال أظهر تحريفًا مثبتًا جوهريًا لكنه محصور في شرط واحد غير منتشر. ما شكل الاستنتاج وصيغته؟',choices:['استنتاج معاكس بصيغة سلبية','استنتاج متحفظ بصيغة إيجابية «باستثناء آثار…»','استنتاج غير معدَّل مع لفت انتباه'],answer:1,feedback:'تحريف جوهري غير واسع الانتشار = استنتاج متحفظ؛ وفي التأكيد المعقول تبقى الصيغة إيجابية حتى عند التعديل. لفت الانتباه لا يحل محل التعديل أبدًا.',ref:'ISAE 3000.74–76'},
    {id:'calc-q-deficiency',topic:'ISA 265',difficulty:'متقدم',prompt:'ضابط اعتماد دفعات معطّل طوال السنة، ولم يُكتشف أي تحريف فعلي في الدفعات. الحجم المحتمل للتحريف يتجاوز الأهمية النسبية والاحتمالية أكثر من بعيدة. ما التقييم الصحيح؟',choices:['غير مهم لأنه لم يقع تحريف فعلي','قصور مهم محتمل: يُحكم بالاحتمالية والحجم المحتمل لا بالتحريف الفعلي','يُنتظر وقوع تحريف فعلي قبل أي تقييم'],answer:1,feedback:'يقيّم ISA 265.7–9 الخطورة باحتمالية حدوث تحريف مستقبلي وحجمه المحتمل؛ فقد يكون القصور مهمًا ويستحق إبلاغ المكلفين بالحوكمة كتابةً رغم عدم وقوع أي تحريف بعد.',ref:'ISA 265.6–9'}
  ];

  function render(root, api) {
    const escape = value => api.escape(String(value));
    const source = ([label,url]) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`;
    const toolMarkup = tool => {
      const prefix=`calc-${tool.id}`;
      const extra=tool.internal?`<p>${escape(tool.internal)}</p>`:'';
      const supplemental = {
        covenant:['IFRS 18 · مطابقة الفقرات','https://www.ifrs.org/content/dam/ifrs/project/primary-financial-statements/ifrs-standard/reference-material-for-ifrs18.pdf'],
        borrowing:['قرار لجنة التفسيرات · نقل السيطرة على مدى الزمن','https://www.ifrs.org/projects/completed-projects/2019/over-time-transfer-of-constructed-good-ias-23/'],
        'revenue-gate':['قرار لجنة التفسيرات · عقود التطوير العقاري','https://www.ifrs.org/news-and-events/updates/ifric/2018/ifric-update-march-2018/'],
        opinion:['ISA 705 · ترجمة الهيئة السعودية للمراجعين والمحاسبين',refs.opinion]
      }[tool.id] || (tool.ref[0].includes('ISA 530')?['ISA 530 · ترجمة الهيئة السعودية للمراجعين والمحاسبين',refs.sampling]:null);
      const altRef=supplemental?` · ${source(supplemental)}`:'';
      return `<details class="calc-card" id="${prefix}" data-calc="${tool.id}"><summary><span class="calc-summary-title">${escape(tool.title)}</span><span class="pill">${escape(tool.tag)}</span><span class="calc-summary-note muted"><bdi dir="ltr">${escape(tool.en)}</bdi></span></summary>
      <div class="calc-body"><p>${escape(tool.description)}</p>${tool.prompt?`<p class="notice calc-prompt">${escape(tool.prompt)}</p>`:``}
      <form novalidate aria-label="${escape(tool.title)}"><div class="calc-fields">${fieldsMarkup(tool.fields,prefix,escape)}</div>
      <div class="calc-actions"><button type="submit" class="button primary">احسب</button><button type="reset" class="button">استعد المثال</button><button type="button" class="button" data-calc-export>تصدير CSV</button><button type="button" class="button" data-calc-share>رابط المشاركة</button></div></form>
      <div class="calc-share" data-calc-share-out role="status" aria-live="polite"></div>
      <div data-calc-result role="status" aria-live="polite"></div><div data-calc-table></div>
      <div class="calc-assumptions"><p><strong>طريقة الاحتساب</strong> ${escape(tool.formula)}</p><p><strong>افتراضات وحدود الاستخدام</strong> ${escape(tool.scope)}</p><p>${source(tool.ref)}${altRef}</p>${extra}</div></div></details>`;
    };
    root.innerHTML=`<style>${calcCss}</style><div class="calc-library" dir="rtl"><div class="panel"><h2>المحاكيات والحاسبات</h2><p>اختر نموذجًا وعدّل الافتراضات لرؤية أثرها. تحمل الأدوات التعليمية وسم «مثال تعليمي» بجوار العنوان.</p><nav class="calc-jump" aria-label="مجموعات المحاكيات">${groups.map(([id,label])=>`<a class="button" href="#calculators/calc-group-${id}" data-calc-group="${id}">${escape(label)}</a>`).join('')}</nav></div>${groups.map(([id,label])=>`<section class="calc-group" id="calc-group-${id}" aria-labelledby="calc-title-${id}"><h3 id="calc-title-${id}">${escape(label)}</h3>${tools.filter(tool=>tool.group===id).map(toolMarkup).join('')}</section>`).join('')}</div>`;
    root.querySelectorAll('[data-calc-group]').forEach(link=>link.addEventListener('click', event=>{
      event.preventDefault();
      root.querySelector(`#calc-group-${link.dataset.calcGroup}`).scrollIntoView({block:'start'});
    }));
    tools.forEach(tool=>{
      const card=root.querySelector(`#calc-${tool.id}`);
      const form=card.querySelector('form');
      const output=card.querySelector('[data-calc-result]');
      const details=card.querySelector('[data-calc-table]');
      let lastGood=null,lastOutcome=null;
      const calculate=()=>{
        let outcome;
        try {
          outcome=tool.run(readFields(form,tool.fields));
        } catch(error) {
          output.innerHTML=`<p class="notice calc-error">${escape(error.message)}</p>`+(lastGood?`<p class="notice">آخر قيم صالحة قبل هذا الإدخال:</p>${lastGood.metrics}`:'');
          if(lastGood) details.classList.add('calc-stale');
          return;
        }
        lastOutcome=outcome;
        const markup=resultMarkup(outcome,escape,tool.title);
        lastGood=markup;
        details.classList.remove('calc-stale');
        output.innerHTML=markup.metrics;
        details.innerHTML=markup.details;
      };
      card.querySelector('[data-calc-export]').addEventListener('click',()=>{
        if(!lastOutcome) calculate();
        if(!lastOutcome) return;
        const rows=[['Training only','محاكاة تدريبية',tool.title],['المؤشر','القيمة'],...lastOutcome.metrics.map(([label,value,style])=>[label,metricValue(value,style)])];
        if(lastOutcome.note) rows.push(['ملاحظة',lastOutcome.note]);
        if(lastOutcome.table) rows.push([],lastOutcome.table.headers,...lastOutcome.table.rows);
        Practice.download(`calc-${tool.id}.csv`,rows);
      });
      const shareOut=card.querySelector('[data-calc-share-out]');
      const shareNotice=markup=>{if(shareOut) shareOut.innerHTML=markup;};
      const shareField=url=>`<input class="calc-share-url" type="text" readonly value="${shareAttr(url)}" aria-label="${shareAttr(shareText.label)}">`;
      const shareCurrent=()=>{
        let url;
        try { url=shareLink(tool,readFields(form,tool.fields),location.href); }
        catch(error) { shareNotice(`<p class="notice calc-error">${escape(error.message)}</p>`); return; }
        try { history.replaceState(null,'',url); } catch(error) {}
        shareNotice(`<p class="notice">${escape(shareText.manual)}</p>${shareField(url)}`);
        if(navigator.clipboard&&navigator.clipboard.writeText){
          Promise.resolve(navigator.clipboard.writeText(url))
            .then(()=>shareNotice(`<p class="notice">${escape(shareText.copied)}</p>${shareField(url)}`))
            .catch(()=>{});
        }
      };
      card.querySelector('[data-calc-share]').addEventListener('click',shareCurrent);
      const shared=shareDecode(tool,location.search);
      if(Object.keys(shared.values).length){
        tool.fields.forEach(field=>{
          if(!(field.id in shared.values)) return;
          const control=form.elements.namedItem(field.id);
          if(control) control.value=String(shared.values[field.id]);
        });
        card.open=true;
        calculate();
        const notes=[shareText.restored];
        if(shared.rejected.length) notes.push(shareText.rejected+' '+shared.rejected.join(', ')+'.');
        if(shared.ignored) notes.push(shareText.rejected+' '+shared.ignored+' معاملاً غير معروف.');
        shareNotice(`<p class="notice">${escape(notes.join(' '))}</p>`);
      }
      card.addEventListener('toggle',()=>{if(card.open&&!output.childElementCount) calculate();});
      form.addEventListener('input',calculate);
      form.addEventListener('submit',event=>{event.preventDefault();calculate();});
      form.addEventListener('reset',()=>setTimeout(calculate,0));
    });
  }

  Academy.register({
    id:'calculators', title:'المحاكيات والحاسبات', label:'المحاكيات والحاسبات', description:'حاسبات مهنية تفاعلية للعينات والأهمية والمحاسبة والتمويل.',
    keywords:'محاكاة حاسبة حساب تمارين audit risk TOC TOD IPE sampling ECL مخصص التوحيد اختبار الرقابة خطر المعاينة تكلفة إلى تكلفة',
    render, onAnchor(anchor){const el=document.getElementById(anchor);if(el&&el.classList.contains('calc-card')) el.open=true;}, links:tools.map(tool=>({title:tool.title,text:`${tool.en} • ${tool.description} ${tool.formula} ${tool.ref[0]}`,tag:groupMap[tool.group],anchor:`calc-${tool.id}`})),questions,
    share,
    models:tools
  });
})();

