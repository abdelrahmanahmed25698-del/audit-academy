(()=>{
"use strict";
const revenueFiles = [
  {
    id:'R01', title:'معدات في الطريق', amount:120000, booked:120000,
    docs:[
      ['INV-41','فاتورة المبيعات','29 ديسمبر 2026','120,000 ريال مقابل دفعة معدات. أُثبت المبلغ كاملًا في إيراد ديسمبر.'],
      ['PO-18','شروط أمر الشراء','12 نوفمبر 2026','تنتقل السيطرة عند استلام المعدات في مخزن العميل. لا توجد خدمة تركيب أو التزامات أداء أخرى.'],
      ['POD-41','إيصال الاستلام','3 يناير 2027','أقرّ أمين مخزن العميل باستلام المعدات كاملة في هذا التاريخ. خرجت الشحنة من مخزن البائع في 30 ديسمبر.']
    ],
    decision:'adjust', delta:-120000, proof:'POD-41', proof2:'PO-18',
    reason:'الإيصال يحدد تاريخ انتقال السيطرة وفق شرط التسليم في PO-18. إيراد العملية المستحق في ديسمبر صفر. يُخفض الإيراد بمبلغ 120,000 ريال، وتُراجع تكلفة المبيعات والمخزون في اختبار منفصل.',
    trap:'الفاتورة تثبت الفوترة. تاريخ استلام العميل هو الواقعة التي اشترطها العقد.',
  },
  {
    id:'R02', title:'توريد سُلّم في ديسمبر وفُوتر في يناير', amount:84000, booked:0,
    docs:[
      ['PO-32','أمر شراء معتمد','8 ديسمبر 2026','السعر الثابت 84,000 ريال. يكتمل التوريد عند تسلم العميل، ويستحق المقابل بعدها دون شرط أداء إضافي.'],
      ['POD-57','محضر العميل','30 ديسمبر 2026','وقّع العميل باستلام جميع الأصناف المطابقة لأمر الشراء PO-32.'],
      ['GL-57','كشف القيد اللاحق','5 يناير 2027','قُيدت الفاتورة بمبلغ 84,000 ريال في إيراد يناير. البحث في دفتر ديسمبر وقيود الاستحقاق لم يظهر قيدًا لنفس التوريد.']
    ],
    decision:'adjust', delta:84000, proof:'POD-57', proof2:'GL-57',
    reason:'محضر 30 ديسمبر يثبت استيفاء شرط التوريد. ويبين كشف الأستاذ غياب قيد ديسمبر. يُزاد إيراد ديسمبر 84,000 ريال، وتُسوّى الفوترة اللاحقة لتجنب تكرار الإيراد.',
    trap:'تتبُّع مستندات تسليم ديسمبر إلى الأستاذ يكشف مبيعات تخص السنة ولم تُسجل فيها.',
  },
  {
    id:'R03', title:'مقدم عقد توريد', amount:60000, booked:60000,
    docs:[
      ['BNK-09','إشعار تحويل','22 ديسمبر 2026','استلمت الشركة 60,000 ريال من العميل. وصف الحوالة «مقدم التوريد».'],
      ['GL-09','قيد البنك','22 ديسمبر 2026','من حـ/ البنك 60,000 إلى حـ/ إيراد التوريد 60,000.'],
      ['CTR-09','العقد وسجل التنفيذ','31 ديسمبر 2026','عقد نافذ بمبلغ 300,000 ريال. المقدم 20%، ويخصم من الفاتورة النهائية. تنتقل السيطرة عند التسليم. سجل التنفيذ حتى الإقفال يؤكد عدم تسليم أي بضاعة أو خدمة.']
    ],
    decision:'adjust', delta:-60000, proof:'CTR-09',
    reason:'التحصيل صحيح، والتزام التوريد ما زال قائمًا بالكامل. القيد المقترح في ديسمبر مدين إيراد 60,000 ودائن التزام عقد 60,000. رصيد البنك صحيح.',
    trap:'تأكيد التحصيل يعالج وجود النقد. شروط العقد وحالة التنفيذ هما أساس الحكم على الإيراد.',
  },
  {
    id:'R04', title:'فاتورة بديلة لنفس التوريد', amount:35000, booked:35000,
    docs:[
      ['INV-76','الفاتورة الأصلية','28 ديسمبر 2026','فاتورة بمبلغ 35,000 ريال. اعترض العميل لاحقًا على رقم أمر الشراء المطبوع.'],
      ['CN-04','إشعار دائن','4 يناير 2027','إلغاء شكلي للفاتورة INV-76 وإحالة إلى الفاتورة البديلة INV-82.'],
      ['REC-76','مطابقة التسليم والقيود','6 يناير 2027','العقد ينقل السيطرة عند الاستلام. وقّع العميل على تسليم 28 ديسمبر. في يناير قُيد الإشعار بمبلغ سالب 35,000 والفاتورة البديلة بمبلغ 35,000 ريال لنفس البضاعة والسعر. أكد العميل عدم وجود مرتجع أو خصم.']
    ],
    decision:'keep', delta:0, proof:'REC-76',
    reason:'تم التسليم في ديسمبر. السالب والموجب في يناير يتقابلان بالكامل، والتغيير يخص مرجع الفوترة فقط. إيراد ديسمبر الصحيح 35,000، وأثر التعديل صفر.',
    trap:'الإشعار الدائن نقطة بداية للفحص. تتبّع الفاتورة البديلة والتسليم والمرتجعات قبل تحديد الأثر.',
  },
  {
    id:'R05', title:'قبول فني معلق', amount:45000, booked:45000,
    docs:[
      ['INV-93','قيد الإيراد','31 ديسمبر 2026','سُجّل مبلغ 45,000 ريال في إيراد ديسمبر. الفاتورة تحمل توقيع البائع فقط.'],
      ['CTR-93','بند القبول','10 ديسمبر 2026','يعتمد انتقال السيطرة على اجتياز اختبار أداء جوهري لدى العميل. لا يستطيع البائع إثبات استيفاء مواصفات الاختبار بصورة مستقلة.'],
      ['LOG-93','سجل متابعة مستندات القبول','7 يناير 2027','محضر الاختبار المؤرخ ونتيجته غير متاحين في الملف. أُرسل طلب للعميل ولم يصل رد حتى تاريخ مراجعة السجل.']
    ],
    decision:'open', delta:null, proof:'LOG-93',
    reason:'غياب النتيجة يترك تاريخ انتقال السيطرة غير محسوم. اطلب محضر اختبار مؤرخًا أو تأكيدًا مباشرًا يدعمه دليل مناسب. مبلغ 45,000 معرض للفحص، ويظل خارج مجموع الفروق المحددة حتى تتضح الوقائع.',
    trap:'القيمة المفتوحة تختلف عن تعديل بمبلغ صفر. الصفر يعبر عن حكم حُسم بالأدلة.',
  },
  {
    id:'R06', title:'عقد إنشاء يُعترف بإيراده على مدى الزمن — مواد غير مركّبة', amount:600000, booked:322500,
    docs:[
      ['CTR-31','شروط العقد','2 ديسمبر 2026','عقد إنشاء بسعر ثابت 600,000 ريال. الأصل يُنشأ في موقع العميل ويتحكم فيه العميل أثناء الإنشاء، فيُعترف بالإيراد على مدى الزمن بطريقة التكلفة إلى التكلفة.'],
      ['CST-31','كشف التكاليف المتكبدة','31 ديسمبر 2026','تكاليف متكبدة 430,000 ريال، منها 30,000 ريال مواد سُلّمت للموقع ولم تُركّب بعد. إجمالي التكلفة المتوقعة 800,000 ريال. سجّلت الشركة إيرادًا بنسبة 430,000 ÷ 800,000.'],
      ['STO-31','محضر جرد الموقع','31 ديسمبر 2026','المواد البالغة 30,000 ريال ما زالت مخزّنة في الموقع ولم تدخل في الأعمال المنفذة حتى الإقفال.']
    ],
    decision:'adjust', delta:-22500, proof:'CST-31',
    reason:'المواد غير المركّبة لا تعكس تقدم الأداء (IFRS 15.B19) فتُستبعد من قياس التقدم، ولا يتاح الاعتراف بإيراد بقدر تكلفتها وفق B19(b): فكون السلعة غير مميزة شرطٌ لانطباق B19(b) بموجب (b)(i) وليس سببًا لعدم انطباقه، وتكلفتها (30,000 ريال = 3.75% من التكلفة المتوقعة) ليست جوهرية — وهو شرط B19(b)(iii) — فلا يُعترف بإيراد مساوٍ للتكلفة؛ تكون النسبة (430,000 − 30,000) ÷ 800,000 = 50%، والإيراد المستحق 300,000 ريال. يُخفّض إيراد ديسمبر بمبلغ 22,500 ريال.',
    trap:'طريقة التكلفة إلى التكلفة تقيس التقدم نحو الإيفاء، لا مجرد الإنفاق؛ المواد المخزّنة في الموقع لم تنقل منفعة بعد.',
  },
  {
    id:'R07', title:'بيع مع حق إرجاع', amount:100000, booked:100000,
    docs:[
      ['CTR-07','شروط البيع','15 ديسمبر 2026','بيع بضاعة بمبلغ 100,000 ريال مع حق إرجاع كامل خلال 30 يومًا من التسليم، وانتقلت السيطرة للمشتري عند التسليم.'],
      ['HST-07','سجل المرتجعات التاريخي','31 ديسمبر 2026','نسبة الإرجاع المستقرة تاريخيًا لهذا المنتج 15%، ولا توجد مؤشرات على تغيّر النمط.'],
      ['GL-07','قيد البيع','20 ديسمبر 2026','أُثبت كامل مبلغ 100,000 ريال إيرادًا دون تقدير مرتجعات.']
    ],
    decision:'adjust', delta:-15000, proof:'HST-07',
    reason:'المقابل المتغير يخضع لقيد التقدير (IFRS 15): يُعترف فقط بالمبلغ الذي يُرجّح بقوة ألا ينعكس جوهريًا. الإيراد المستحق 85,000 ريال، ويُثبت التزام استرداد قدره 15,000 ريال مقابل المرتجعات المتوقعة. يُخفّض إيراد ديسمبر بمبلغ 15,000 ريال.',
    trap:'حق الإرجاع لا يمنع انتقال السيطرة، لكنه يجعل جزءًا من المقابل متغيرًا لا يُعترف به حتى يزول عدم التأكد.',
  },
  {id:'R08',title:'تسليم ديسمبر وفاتورة يناير الإلكترونية',amount:200000,booked:0,
    docs:[['GRN-118','إشعار استلام بضاعة من العميل','28 ديسمبر','وقّع العميل على استلام 200 وحدة من ألواح العزل في مستودعه بالرياض بتاريخ 28 ديسمبر 2026. وينقل عقد التوريد السيطرة على البضاعة عند التسليم وقبول العميل.'],['EINV-2041','فاتورة إلكترونية (فاتورة)','4 يناير','البائع: الشركة (رقم ضريبي افتراضي 300123456700003). المشتري: عميل مواد بناء افتراضي بالرياض (رقم ضريبي افتراضي 310987654300003). 200 وحدة من ألواح العزل × 1,000 ريال = 200,000 ريال؛ ضريبة القيمة المضافة 15% = 30,000 ريال؛ الإجمالي 230,000 ريال. صدرت الفاتورة وأُجيزت عبر منصة فاتورة بتاريخ 4 يناير 2027.'],['GL-118','مستخرج الأستاذ ومطابقة الضريبة','9 يناير','قُيّد البيع بتاريخ 4 يناير 2027: مدين ذمم مدينة 230,000 / دائن إيراد 200,000 / دائن ضريبة مخرجات 30,000. ولا يوجد قيد في ديسمبر لهذا التسليم. يُظهر إقرار ضريبة ديسمبر مخرجات قدرها 486,000 ريال جُمعت من فواتير مؤرخة في ديسمبر؛ بينما ضريبة المخرجات على تسليمات ديسمبر وفق سجل التسليم 516,000 ريال — بفرق 30,000 ريال.']],
    decision:'adjust',delta:200000,proof:'GRN-118',proof2:'GL-118',
    reason:'ثلاثة استنتاجات منفصلة. (1) حدّ الإيراد الزمني: انتقلت السيطرة على الألواح إلى العميل عند التسليم والقبول في 28 ديسمبر 2026، فينتمي مبلغ 200,000 ريال (دون الضريبة) إلى إيراد ديسمبر؛ وكما هو مقيّد، إيراد ديسمبر منقوص بمبلغ 200,000 ريال. (2) الفاتورة الإلكترونية: تاريخها في 4 يناير وإجازتها عبر فاتورة يثبتان أن الشركة فوترت البيع في يناير — ولا ينقلان التوريد ولا الإيراد خارج ديسمبر. (3) فرق الضريبة: فرق 30,000 ريال هو بالضبط ضريبة مخرجات هذا التسليم (200,000 × 15%). جُمع إقرار ديسمبر من تواريخ الفواتير، لكن التوريد وقع في ديسمبر، فضريبة مخرجات ديسمبر منقوصة بمبلغ 30,000 ريال ويحتاج الإقرار إلى تعديل؛ ويجب ألا يطالب إقرار يناير بضريبة المخرجات نفسها مرة ثانية.',
    trap:'الفاتورة الإلكترونية المجازة عبر فاتورة تثبت الفوترة، لا فترة التوريد: تاريخ التسليم يحدد فترة الإيراد وفترة الضريبة معًا.',
  }
];
const stateKey = 'revenueEvidenceDesk';
const choices = {adjust:'اقتراح تعديل', keep:'الرصيد مؤيد', open:'طلب دليل إضافي'};
/* Locale comes from core.js (Academy.l10n) so this tree cannot drift from the
   rest of the site; the fallback keeps the module usable standalone. */
const l10n = (typeof Academy !== 'undefined' && Academy.l10n) ||
  { number: (value, digits = 3) => new Intl.NumberFormat('ar', { maximumFractionDigits: digits, numberingSystem: 'latn' }).format(value) };
const number = n => l10n.number(n, 3);
const signed = n => n === null ? 'غير محسوم' : (n > 0 ? '+' : '') + number(n);
const parseAmount = text => {
  const raw = String(text ?? '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/−/g,'-');
  if (!/^[+-]?(?:\d+|\d{1,3}(?:[,٬]\d{3})+)$/.test(raw)) return null;
  const value = Number(raw.replace(/[,٬]/g,''));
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
  id:'revenuedesk', label:'مختبر أدلة الإيرادات', title:'مختبر أدلة الإيرادات',
  description:'اختبر قطع الإيرادات (Cut-off) والاعتراف على مدى الزمن والمقابل المتغير في ثماني عمليات عند إقفال 31 ديسمبر 2026.',
  keywords:'revenue cut-off working papers contract liability إيراد دفعة مقدمة إشعار دائن مستندات',
  links:revenueFiles.map(f=>({title:f.title,text:f.docs.map(d=>d.slice(0,2).join(' ')).join(' '),tag:'procedure',anchor:'rev-'+f.id})),
  backupState:{[stateKey]:sanitize}, onAnchor:anchor=>jump?.(anchor),
  render(root,api) {
    const state = sanitize(api.get(stateKey,null)) || {active:'R01',items:{}};
    const e = api.escape;
    const save = ()=>api.set(stateKey,state);
    const status = f => {
      const i=state.items[f.id];
      if (!i) return 'لم تبدأ';
      return i.checked ? (assess(f,i).pass ? 'مكتملة' : 'تحتاج مراجعة') : 'مسودة';
    };
    const totals = () => {
      const passed = revenueFiles.filter(f=>status(f)==='مكتملة');
      const sum = passed.reduce((n,f)=>n+(f.delta??0),0);
      const pending = passed.filter(f=>f.delta===null).reduce((n,f)=>n+f.amount,0);
      return {count:passed.length,sum,pending};
    };
    root.innerHTML = `<div class="rd-intro"><div><strong>دفتر فحص الإيرادات</strong><p>شركة توريدات افتراضية · المبالغ بالريال قبل الضريبة. اقرأ مستندات كل عملية، وسجّل أثرها على إيراد ديسمبر.</p></div><a href="#revenuedesk/rev-summary" class="button">ملخص ورقة العمل</a></div><div class="rd-layout"><nav class="rd-list" aria-label="عمليات التوريد"></nav><section class="rd-file" aria-label="ملف العملية"></section></div><section class="panel stack" id="rev-summary" tabindex="-1"><h2>ملخص ورقة العمل</h2><div class="rd-totals"></div><div class="table-scroll rd-register"></div><p class="muted">المجاميع تخص العمليات التي اكتمل فحصها في التدريب. يشمل التصدير أيضًا المسودات وإجاباتك قيد المراجعة.</p><label>ملخص قرارك كمراجع<textarea id="rev-summary-text" rows="3" maxlength="2000" placeholder="لخّص قرارك وأساسه في فقرة قصيرة: الوقائع، مرجع IFRS 15، والأثر على إيراد ديسمبر."></textarea></label><div class="actions"><button class="button" data-export>تنزيل ورقة العمل CSV</button>${api.link('reviewroom','غرفة مراجعة الملف')}</div></section><p class="muted">أساس التدريب · ${api.source('IFRS Foundation — IFRS 15','https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/')}</p>`;
    const list = root.querySelector('.rd-list'), pane = root.querySelector('.rd-file');
    function summaries() {
      list.innerHTML = revenueFiles.map(f=>`<a href="#revenuedesk/rev-${f.id}" ${f.id===state.active?'aria-current="step"':''}><span dir="ltr">${f.id}</span><strong>${f.title}</strong><small>${status(f)}</small></a>`).join('');
      const t=totals();
      root.querySelector('.rd-totals').innerHTML = [[t.count+' / '+revenueFiles.length,'عمليات مكتملة'],[signed(t.sum),'صافي تعديل الإيراد المحدد'],[number(t.pending),'قيمة تحتاج دليلًا إضافيًا']].map(([v,l])=>`<div><b dir="ltr">${v}</b><span>${l}</span></div>`).join('');
      root.querySelector('.rd-register').innerHTML = '<div class="table-scroll" tabindex="0" role="region" aria-label="سجل عمليات الإيرادات"><table><caption>سجل عمليات الإيرادات وحالة التدريب والتعديلات</caption><thead><tr><th scope="col">العملية</th><th scope="col">حالة التدريب</th><th scope="col">التعديل المحدد (ريال)</th></tr></thead><tbody>'+revenueFiles.map(f=>{
        const stage=status(f);
        return `<tr><th scope="row"><a href="#revenuedesk/rev-${f.id}">${f.id} · ${f.title}</a></th><td>${stage}</td><td>${stage==='مكتملة'?signed(f.delta):'—'}</td></tr>`;
      }).join('')+'</tbody></table></div>';
    }
    function feedback(f,i) {
      const target=pane.querySelector('[data-feedback]');
      if (!i.checked) {target.innerHTML='';return}
      const a=assess(f,i), next=revenueFiles[revenueFiles.indexOf(f)+1];
      target.innerHTML = `<div class="rd-response"><h3>${a.pass?'اكتمل فحص العملية':'راجع الحكم على العملية'}</h3><ul><li>القرار · ${a.decision?'صحيح':'راجع شرط انتقال السيطرة.'}</li><li>أثر ديسمبر · ${a.amount?'صحيح':'راجع الفرق بين الإيراد المستحق والمقيد واتجاه الإشارة.'}</li><li>مرجع الإثبات · ${a.proof?'صحيح':'حدد المستند الأساسي'+(f.proof2?' والمستند المؤيّد له':'')+' الذي يحسم الواقعة أو يوضح الدليل الناقص.'}</li></ul><details ${a.pass?'':'open'}><summary>استنتاج المراجع وأساسه</summary><p>${f.reason}</p><p>${f.trap}</p></details><a class="button" href="#revenuedesk/${next?'rev-'+next.id:'rev-summary'}">${next?'العملية التالية ←':'راجع ملخص ورقة العمل'}</a></div>`;
    }
    function draw(f) {
      const i=state.items[f.id] || {};
      pane.innerHTML=`<header id="rev-${f.id}" tabindex="-1"><div class="rd-ref" dir="ltr">${f.id} / FY 2026</div><h2>${f.title}</h2><p>قيمة العملية <b dir="ltr">${number(f.amount)}</b> ريال · إيراد ديسمبر المقيد <b dir="ltr">${number(f.booked)}</b> ريال</p></header><h3>المستندات المتاحة</h3><div class="rd-docs">${f.docs.map(([id,name,date,body])=>`<details><summary><code>${id}</code> ${name}</summary><small>${date}</small><p>${body}</p></details>`).join('')}</div><form class="rd-form"><h3>قرارك كمراجع</h3><div class="form-grid"><label>حالة العملية<select required name="decision"><option value="">اختر القرار</option>${Object.entries(choices).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label><label>المستند الحاسم للواقعة أو النقص<select name="proof" required><option value="">اختر مرجع المستند</option>${f.docs.map(([id,name])=>`<option value="${id}">${id} · ${name}</option>`).join('')}</select></label>${f.proof2?`<label>المستند المؤيّد الإضافي<select name="proof2" required><option value="">اختر مرجع المستند</option>${f.docs.map(([id,name])=>`<option value="${id}">${id} · ${name}</option>`).join('')}</select></label>`:''}</div><label>التعديل على إيراد ديسمبر (ريال)<input name="amount" dir="ltr" maxlength="24" aria-describedby="rd-hint" placeholder="0"></label><small id="rd-hint">اكتب الزيادة بالموجب والتخفيض بالسالب، أو صفرًا إذا كان الرصيد مؤيَّدًا.</small><label>مسودة استنتاجك<textarea name="note" rows="2" maxlength="1800" placeholder="اربط شرط العقد بالواقعة والتاريخ، وحدد الخطوة التالية."></textarea></label><small>تُحفظ المسودة في ورقة العمل. التصحيح الآلي يشمل القرار والمبلغ ومرجع الإثبات.</small><div class="actions"><button type="submit" class="button primary">راجع إجابتي</button><small data-save role="status"></small></div></form><div data-feedback aria-live="polite"></div>`;
      const form=pane.querySelector('form'), fields=form.elements;
      for (const k of ['decision','proof','proof2','amount','note']) if (fields[k]) fields[k].value=i[k]||'';
      function amountMode() {
        const open=fields.decision.value==='open';
        fields.amount.disabled=open; fields.amount.required=!open;
        if(open) fields.amount.value='';
        pane.querySelector('#rd-hint').textContent=open?'المبلغ يظل غير محسوم لحين الحصول على دليل.':'اكتب الزيادة بالموجب والتخفيض بالسالب، أو صفرًا إذا كان الرصيد مؤيَّدًا.';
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
        pane.querySelector('[data-save]').textContent=api.isDurable()?'تم الحفظ':'محفوظ لهذه الجلسة';
      });
      form.onsubmit=ev=>{
        ev.preventDefault();
        if(!fields.amount.disabled && parseAmount(fields.amount.value)===null) {
          fields.amount.setCustomValidity('اكتب عددًا صحيحًا بالريال، مثل ‎-120000 أو 0.');fields.amount.reportValidity();return;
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
      ['ملف تدريبي افتراضي','31 ديسمبر 2026','ريال سعودي'],
      ['المرجع','العملية','قيمة العملية','إيراد ديسمبر المقيد','حالة التدريب','قرار المتدرب','تعديل الإيراد المقترح','مرجع الإثبات','استنتاج المتدرب'],
      ...revenueFiles.map(f=>{
        const i=state.items[f.id]||{};
        return [f.id,f.title,f.amount,f.booked,status(f),choices[i.decision]||'',i.decision==='open'?'غير محسوم':(parseAmount(i.amount)??'غير صالح'),[i.proof,i.proof2].filter(Boolean).join(' + '),i.note];
      }),['','','','','','','','',''],['صافي التعديلات للحالات المكتملة',totals().sum,'','','','','','',''],['قيمة تحتاج دليلًا إضافيًا للحالات المكتملة',totals().pending,'','','','','','',''],['ملخص قرار المتدرب',state.summary||'','','','','','','','']
    ])};
    const summaryBox = root.querySelector('#rev-summary-text');
    summaryBox.value = state.summary || '';
    summaryBox.addEventListener('input', () => { state.summary = summaryBox.value; save(); });
    draw(revenueFiles.find(f=>f.id===state.active));
  }
});
})();