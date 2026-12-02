
(() => {
  "use strict";

  const sources = {
    standard: "https://www.ifrs.org/issued-standards/list-of-standards/ifrs-18-presentation-and-disclosure-in-financial-statements/",
    implementation: "https://www.ifrs.org/supporting-implementation/supporting-materials-by-ifrs-standards/ifrs-18/",
    mapping: "https://www.ifrs.org/content/dam/ifrs/project/primary-financial-statements/ifrs-standard/reference-material-for-ifrs18.pdf",
    taxonomy: "https://www.ifrs.org/content/dam/ifrs/publications/amendments/english/2025/iasb-tu-2025-1-ifrs18.pdf",
    soCPA: "https://www.socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf",
    cash: "https://www.ifrs.org/issued-standards/list-of-standards/ias-7-statement-of-cash-flows/",
    interim: "https://www.ifrs.org/issued-standards/list-of-standards/ias-34-interim-financial-reporting/",
    audit: "https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance"
  };

  const categories = {
    operating: "تشغيلي",
    investing: "استثماري",
    financing: "تمويلي",
    tax: "الزكاة وضرائب الدخل",
    discontinued: "العمليات غير المستمرة"
  };

  // Amounts are in SAR millions. Both scenarios use the same recognition and measurement.
  const lines = [
    {id:"development", label:"إيراد بيع الوحدات المطورة", amount:180, category:"operating", basis:"الإيراد المعترف به وفق IFRS 15 من بيع وحدات محتفظ بها للبيع في النشاط المعتاد. IFRS 18.52."},
    {id:"cogs", label:"تكلفة الوحدات المبيعة", amount:-122, category:"operating", basis:"تكلفة المخزون المرتبطة بالإيراد التشغيلي. تُدرج تكلفة المبيعات منفصلة إذا اشتمل العرض الوظيفي على وظيفة تكلفة مبيعات. IFRS 18.52 و82(a)."},
    {id:"distribution", label:"بيع وتوزيع", amount:-7, category:"operating", basis:"تكاليف بيع تشغيلية. IFRS 18.52، وعرض المصروفات وفق 78–83."},
    {id:"admin", label:"عمومية وإدارية", amount:-19, restructuring:-5, category:"operating", basis:"تشمل 5 ملايين مصروف إعادة هيكلة. ندرة المصروف لا تحدد تصنيفه. IFRS 18.52."},
    {id:"equip", label:"مكسب بيع معدات تشغيلية", amount:2, category:"operating", basis:"المعدات تُستخدم مع موارد أخرى في التطوير، وعائدها لا ينشأ بشكل مستقل إلى حد كبير. IFRS 18.52–54 وB46–B49."},
    {id:"rent", label:"إيراد إيجار عقارات استثمارية", amount:14, category:"property", basis:"دخل عقار يولّد عائدًا مستقلًا إلى حد كبير. ينتقل إلى التشغيل إذا كان الاستثمار في هذه العقارات نشاطًا رئيسيًا للمجموعة. IFRS 18.53–55 و58."},
    {id:"propertyCost", label:"تكاليف مباشرة لتشغيل العقارات الاستثمارية", amount:-4, category:"property", basis:"المصاريف المباشرة للعقارات تتبع تصنيف الدخل والمصاريف لهذه الأصول وفق IFRS 18.54 و58."},
    {id:"fair", label:"مكسب القيمة العادلة للعقارات الاستثمارية", amount:8, category:"property", basis:"تغيّر القيمة العادلة وفق نموذج IAS 40 المفترض؛ تصنيفه يتبع نتيجة تقييم نشاط الاستثمار. IFRS 18.54 و58."},
    {id:"associate", label:"حصة الربح في شركة زميلة بطريقة حقوق الملكية", amount:3, category:"investing", basis:"الحصة في نتائج الاستثمارات المحاسَب عنها بطريقة حقوق الملكية تُصنّف استثمارية، مع بقاء هذا الحكم حتى عند وجود نشاط استثماري رئيسي. IFRS 18.53(a) و55(a)."},
    {id:"interestIn", label:"عائد نقد وودائع مصنفة معادلات نقدية", amount:1, category:"investing", basis:"في هذا المثال لا تستثمر المجموعة في أصول مالية كنشاط رئيسي ولا تقدم التمويل للعملاء كنشاط رئيسي. الاستثمار الرئيسي في العقارات لا ينقل هذا العائد إلى التشغيل. IFRS 18.53(b) و56."},
    {id:"interestOut", label:"تكلفة قرض مصرفي معترف بها كمصروف", amount:-9, category:"financing", basis:"القرض ناتج عن معاملة تنطوي على جمع التمويل فقط. المجموعة لا تمارس تمويل العملاء كنشاط رئيسي. IFRS 18.59–60."},
    {id:"lease", label:"فائدة التزامات الإيجار", amount:-1, category:"financing", basis:"تُصنَّف الفائدة المحددة عند تطبيق معيار آخر من التزام لا ينشأ عن جمع التمويل فقط ضمن التمويل. IFRS 18.59(b) و61 وB53."},
    {id:"zakat", label:"مصروف الزكاة", amount:-2, category:"tax", basis:"يُطبّق تعديل SOCPA للفقرتين 47 و67 ويعرض مصروف الزكاة وفق معيار الزكاة المعدل الصادر عن الهيئة ضمن صنف الزكاة وضرائب الدخل."},
    {id:"tax", label:"مصروف ضريبة الدخل للعمليات المستمرة", amount:-8, category:"tax", basis:"الضريبة المعترف بها في قائمة الدخل وفق IAS 12 تقع ضمن صنف ضريبة الدخل، ويضم الصنف الزكاة في النسخة المعتمدة في السعودية. IFRS 18.67."},
    {id:"discontinued", label:"خسارة نشاط متوقف بعد الضريبة", amount:-3, category:"discontinued", basis:"يفترض المثال أن النشاط المتوقف يمثل خط أعمال رئيسيًا منفصلًا استوفى تعريف IFRS 5. يعرض صافي النتيجة بعد الضريبة في صنف العمليات غير المستمرة. IFRS 18.68 وIFRS 5.32–33."}
  ];

  const oldRows = [
    ["إيراد بيع الوحدات", ["development"]],
    ["تكلفة المبيعات", ["cogs"]],
    ["مجمل الربح", ["development","cogs"], true],
    ["بيع وتوزيع", ["distribution"]],
    ["عمومية وإدارية", ["admin"]],
    ["مكسب بيع معدات تشغيلية", ["equip"]],
    ["إيراد إيجار عقارات استثمارية", ["rent"]],
    ["تكاليف تشغيل العقارات الاستثمارية", ["propertyCost"]],
    ["مكسب قياس العقارات الاستثمارية", ["fair"]],
    ["حصة نتائج الشركات الزميلة", ["associate"]],
    ["إيراد ودائع ومعادلات النقد", ["interestIn"]],
    ["تكاليف التمويل", ["interestOut","lease"]],
    ["الربح قبل الزكاة وضرائب الدخل", ["development","cogs","distribution","admin","equip","rent","propertyCost","fair","associate","interestIn","interestOut","lease"], true],
    ["مصروف الزكاة", ["zakat"]],
    ["مصروف ضريبة الدخل", ["tax"]],
    ["ربح العمليات المستمرة بعد الزكاة والضريبة", ["development","cogs","distribution","admin","equip","rent","propertyCost","fair","associate","interestIn","interestOut","lease","zakat","tax"], true],
    ["صافي خسارة العمليات غير المستمرة", ["discontinued"]],
    ["صافي الدخل", lines.map(line => line.id), true]
  ];

  const road = [
    {role:"المدير المالي", title:"حدد النطاق وتاريخ التطبيق", proof:"مذكرة أساس الإعداد وتحديد المعايير المعتمدة في السعودية، وسنة المقارنة والتقارير الأولية ذات الصلة."},
    {role:"الفريق الفني", title:"وثّق النشاط الرئيسي على مستوى المجموعة", proof:"مذكرة حكم مدعومة بتقارير الأداء والقطاعات وعروض المستثمرين، وتغطي الاستثمار في أنواع الأصول وتمويل العملاء."},
    {role:"التقارير والنظم", title:"اربط حسابات الأستاذ ببنود العرض", proof:"خريطة حسابات تتضمن الدخل والمصروف والإشارات والفروق والعملات والعقود والاستثناءات واعتماد المراجعة."},
    {role:"علاقات المستثمرين", title:"احصر المقاييس المستخدمة علنًا", proof:"سجل العروض والبيانات العامة، وتقييم IFRS 18.117–120، وتسويات ودعم آثار الضريبة والحقوق غير المسيطرة."},
    {role:"التقارير", title:"أعد تصنيف المقارنة والتدفقات والإيضاحات", proof:"تسوية لكل بند من الفترة المقارنة، وإعادة ربط ورقة IAS 7، وإيضاح طبيعة المصروفات ومقاييس الإدارة."},
    {role:"المدير المالي ولجنة المراجعة", title:"نفّذ إقفالًا تجريبيًا وراجع النتائج", proof:"حزمة سنوية وأولية تجريبية، وسجل اختلافات وتصحيحات، وموافقة على الأحكام ومخرجات نظم التقارير."}
  ];

  const audits = [
    ["اختيار النشاط الرئيسي يغيّر الربح التشغيلي","استعرض تقارير القطاعات وعروض الأداء ومحاضر الإدارة، وقارنها بتدفقات العقارات المدرّة للإيجار. تحدَّ توثيق الإدارة على مستوى المجموعة واختبر اتساقه عبر الفترات.","دليل تشغيل فعلي وتقارير أداء موثوقة ومذكرة قرار","ISA 315، ISA 330، ISA 500"],
    ["قصور في تحويل بيانات المقارنة","اربط ميزان المراجعة السابق بقائمة IAS 1 الصادرة، وعينة من الحسابات بخرائط التصنيف الجديدة في الاتجاهين، وأعد احتساب التسوية والمجاميع. طابق مجموع الربح قبل وبعد فيما يتعلق بتغييرات العرض وحدها.","جسر بنود سابق/معدل مع استثناءات معالَجة","ISA 330، ISA 450، ISA 500، ISA 710"],
    ["مقياس معلن غير محصور أو تعريف متحيّز","افحص بيانات النتائج وعروض المستثمرين، وتتبع المجاميع المعلنة المختارة إلى الإيضاح. أعد حساب كل تعديل واربطه ببند القائمة والكيان والضريبة والحقوق غير المسيطرة.","سجل مصادر علنية ومطابقة الأرقام وتبرير التعديلات","ISA 315، ISA 330، ISA 500"],
    ["عرض مصروفات مبهم أو تصنيف تدفقات غير ملائم","افحص تحليلات الطبيعة والوظيفة عند استخدام أي بند وظيفي تشغيلي. أعد حساب نقطة بدء التدفقات بالطريقة غير المباشرة وافصل النقد الفعلي عن القيمة العادلة والضريبة المؤجلة.","مصالحة طبيعة المصروفات وورقة تدفقات مفصّلة","ISA 330، ISA 500، ISA 520"],
    ["إغفال متطلبات الاعتماد المحلي أو أول فترة مرحلية","طابق قائمة متطلبات SOCPA مع الإيضاحات، واختبر أن أرباح الزكاة والضريبة وتسويات IAS 34 والمقاييس تظهر بالحزمة المطلوبة.","قائمة فحص اعتماد محلي وانتقال سنوي وأولي","ISA 250، ISA 500، ISA 700؛ ISRE 2410 عند ارتباط الفحص"]
  ];

  function classify(line, isMain) {
    return line.category === "property" ? (isMain ? "operating" : "investing") : line.category;
  }
  function amounts(isMain) {
    const sums = {operating:0, investing:0, financing:0, tax:0, discontinued:0};
    for (const line of lines) sums[classify(line, isMain)] += line.amount;
    const beforeFinance = sums.operating + sums.investing;
    const beforeTax = beforeFinance + sums.financing;
    const continuing = beforeTax + sums.tax;
    return {...sums, beforeFinance, beforeTax, continuing, profit:continuing + sums.discontinued};
  }
  function measure(op, taxRate, nciRate) {
    const restructuring = -byId.admin.restructuring;
    const disposal = -byId.equip.amount;
    const restructureTax = -restructuring * taxRate / 100;
    const disposalTax = -disposal * taxRate / 100;
    return {
      restructuring, disposal, restructureTax, disposalTax,
      restructureNci:(restructuring + restructureTax) * nciRate / 100,
      adjusted:op + restructuring + disposal
    };
  }

  const byId = Object.fromEntries(lines.map(line => [line.id, line]));
  const sumIds = ids => ids.reduce((sum, id) => sum + byId[id].amount, 0);

  function template(api) {
    return `
      <style>
        .i18-navbar{display:flex;flex-wrap:wrap;gap:.55rem;margin-block:0 1rem}
        .i18-navbar a{border:1px solid var(--line,#bbc8d0);border-radius:99px;padding:.3rem .75rem;text-decoration:none}
        .i18-pair{align-items:start}.i18-pair h3{margin:.1rem 0 .4rem}
        .i18-pair table{min-width:0;width:100%}.i18-pair th,.i18-pair td{padding:.42rem .62rem;vertical-align:top}
        .i18-pair .i18-band th{background:var(--soft,transparent);border-block-start:1px solid currentColor;text-align:start}
        .i18-pair .i18-total{font-weight:700}.i18-num{text-align:end;white-space:nowrap;font-variant-numeric:tabular-nums}
        #ifrs18-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}
        .i18-bars{display:grid;gap:.6rem;margin-block:1rem;padding:0;list-style:none}
        .i18-bars li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.25rem .85rem;align-items:center}
        .i18-bars meter{grid-column:1/-1;width:100%;height:.7rem;accent-color:#b17b28}
        .i18-road{padding:0;list-style:none;display:grid;gap:.55rem}
        .i18-road label{display:flex;gap:.7rem;align-items:flex-start}.i18-road input{margin-block-start:.38rem;flex:none}
        .i18-feedback{margin-block-start:.6rem;min-height:2.1em}.i18-controls select,.i18-controls input{min-width:0;width:100%}
        #ifrs18-mpm-demo{min-width:0}
        .i18-wide-table{min-width:42rem}.i18-sources{display:flex;flex-wrap:wrap;gap:.65rem 1rem;padding:0;list-style:none}
        @media(max-width:600px){#ifrs18-kpis{grid-template-columns:minmax(0,1fr)}}
        @media print{.i18-navbar{display:none}#view-ifrs18 section.panel{break-inside:auto}.i18-bars li,.i18-road li{break-inside:avoid}.i18-wide-table{min-width:0}}
      </style>
      <nav class="i18-navbar" aria-label="أقسام مختبر IFRS 18">
        <a href="#ifrs18/ifrs18-compare">مقارنة العرض</a>
        <a href="#ifrs18/ifrs18-classify">تصنيف البنود</a>
        <a href="#ifrs18/ifrs18-mpm">مقاييس الإدارة</a>
        <a href="#ifrs18/ifrs18-expenses">المصروفات والإيضاحات</a>
        <a href="#ifrs18/ifrs18-transition">الانتقال والمراجعة</a>
      </nav>
      <section id="ifrs18-compare" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">2026 · المقارنة قبل التطبيق وبعده</p>
          <h2>كيف يتغير الربح التشغيلي لنفس الأرقام؟</h3>
          <p>مجموعة مداد العقارية، مجموعة سعودية افتراضية تبيع وحدات طورتها وتؤجّر عقارات استثمارية. يعرض النموذج قائمة دخل المقارنة بالمليون ريال. يبدأ التطبيق الإلزامي للفترات السنوية من 1 يناير 2027، مع السماح بالتطبيق المبكر والإفصاح عنه.</p>
        </div>
        <label class="i18-controls"><strong>الحقائق الداعمة لتقييم نشاط العقارات الاستثمارية</strong>
          <select id="ifrs18-activity">
            <option value="incidental">استثمار ثانوي · تقارير الأداء تركز على بيع الوحدات</option>
            <option value="main">نشاط رئيسي · قطاع مستقل تراقب الإدارة أداءه التشغيلي</option>
          </select>
        </label>
        <p class="notice" id="ifrs18-judgment" aria-live="polite"></p>
        <div class="metrics" id="ifrs18-kpis"></div>
        <ul class="i18-bars" id="ifrs18-bars" aria-label="مقارنة الربح التشغيلي في سيناريوهي نشاط الاستثمار العقاري"></ul>
        <p class="swipe-hint" aria-hidden="true">↔ مرّر أفقيًا لعرض الجدول كاملًا</p>
  <div id="ifrs18-statements" class="grid two i18-pair"></div>
        <details>
          <summary>جسر بنود المقارنة 2026 · IFRS 18.C3</summary>
          <p>تطبيق الأثر الرجعي يتطلب تسوية لكل بند في قائمة الربح أو الخسارة للفترة السنوية المقارنة مباشرة. يبين الجسر كيف انفصلت أو تجمعت البنود في هذا المثال. للأعمدة التي لا يقابلها بند معروض سابقًا، نذكر مصدرها في البند السابق بدلًا من افتراض رصيد صفري.</p>
          <div class="table-wrap" id="ifrs18-bridge"></div>
        </details>
        <details>
          <summary>ما الذي تغيّر في المعيار؟</summary>
          <ul>
            <li>كان بإمكان المنشأة في إطار IAS 1 عرض مجاميع فرعية إضافية ملائمة. يعرّف IFRS 18 الربح التشغيلي والربح قبل التمويل وضرائب الدخل ويشترط عرضهما إلى جانب الربح أو الخسارة وفق 69–74. للمجموع قبل التمويل والضريبة استثناء محدد لمن يمول العملاء كنشاط رئيسي ويطبق خيار 65(a)(ii) وفق 73.</li>
            <li>يفرض المعيار تصنيف البنود في خمسة أصناف. رؤوس الأصناف الظاهرة هنا تساعد على قراءة المثال. قائمة الدخل الفعلية تُعرض حسب متطلبات البنود والمجاميع وما يلزم لملخص هيكلي مفيد.</li>
            <li>في النسخة المعتمدة في السعودية تُضاف الزكاة إلى صنف الضريبة وتسميات المجاميع ذات الصلة ويُعرض مصروفها والتزامها وفق الاعتماد المحلي. في النص الدولي يضم صنف ضرائب الدخل ما يقع في نطاق IAS 12 والفروق ذات الصلة. مثال المختبر يطبق الاعتماد السعودي ويحتفظ بقيم الزكاة والضريبة منفصلتين.</li>
            <li>القيمة العادلة تُقاس وفق IAS 40 ومعيار القياس ذي الصلة. اختيار سيناريو التصنيف هنا يعيد ترتيب العرض فقط. يبقى صافي الدخل والمبالغ المعترف بها ثابتة ولا يُنشأ قيد ترحيل.</li>
          </ul>
        </details>
      </section>
      <section id="ifrs18-classify" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>تمرين تصنيف قائمة الدخل</h3>
          <p>صنّف كل بند في ضوء سيناريو نشاط المجموعة أعلاه، ثم راجع أساس الحكم.</p>
        </div>
        <div class="form-grid i18-controls">
          <label>البند<select id="ifrs18-item"></select></label>
          <label>الصنف<select id="ifrs18-category"><option value="">اختر الصنف</option>${Object.entries(categories).map(([id,label]) => `<option value="${id}">${label}</option>`).join("")}</select></label>
        </div>
        <div class="i18-navbar">
          <button type="button" class="button primary" id="ifrs18-check">تحقق من التصنيف</button>
          <button type="button" class="button" id="ifrs18-next">البند التالي</button>
        </div>
        <p class="i18-feedback notice" id="ifrs18-class-feedback" role="status"></p>
        <p class="muted" id="ifrs18-tried"></p>
        <details>
          <summary>قرارات تصنيف إضافية للمراجع</summary>
          <ul>
            <li>ابدأ بنطاق الزكاة والضريبة والعملية المتوقفة. بعد ذلك افحص الأصول والاستثمارات والتزامات التمويل والاستثناءات. التشغيل يشمل البنود التي تبقى بعد تطبيق قواعد الأصناف الأخرى، ومنها بنود تشغيلية غير متكررة.</li>
            <li>الأراضي والوحدات المحتفظ بها للبيع في النشاط المعتاد أصول مخزون عادةً وفق IAS 2. أما العقار المحتفظ به لكسب إيجار أو ارتفاع القيمة فيُقيَّم بموجب تعريف IAS 40. يُفحص استخدام الأصل وطبيعة العائد قبل حكم IFRS 18.</li>
            <li>تمويل العملاء نشاط محدد مستقل عن الاستثمار العقاري. للشركات ذات النشاط المحدد أحكام خاصة للدخل والمصروفات من النقد ومعادلاته والالتزامات حسب حقائقها. راجع IFRS 18.55–58 و65–66.</li>
            <li>الأصل في فرق العملة أن يتبع البند الذي نشأ عنه، مع أحكام التكاليف أو الجهد غير المبرر وفق B65–B68. تطبيق أحكام المشتقات والتحوط في B70–B76 يتطلب تحليل المخاطر التي تديرها وعلاقة الأداة بها.</li>
          </ul>
        </details>
      </section>
      <section id="ifrs18-mpm" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>تقييم مقياس الإدارة وتسويته</h3>
          <p>تقدم المجموعة في عرض نتائج منشور «الربح التشغيلي المعدّل لاستبعاد مصروف إعادة الهيكلة ومكسب بيع المعدات»، وهو مقياس للمجموعة ككل. يبيّن الاختبار أثر تغيير المقياس وقناة استخدامه.</p>
        </div>
        <div class="form-grid i18-controls">
          <label>المقياس
            <select id="ifrs18-measure"><option value="adjusted">الربح التشغيلي المعدّل للمجموعة</option><option value="gross">مجمل الربح</option><option value="ratio">هامش التشغيل بالنسبة المئوية</option><option value="segment">ربح قطاع لا يصف المجموعة ككل</option></select>
          </label>
          <label>قناة الاستخدام
            <select id="ifrs18-channel"><option value="public">عرض نتائج منشور</option><option value="private">تقرير داخلي خاص</option><option value="oral">مكالمة نتائج أو نصها الحرفي</option><option value="social">منشور تواصل اجتماعي فقط</option></select>
          </label>
        </div>
        <p class="notice" id="ifrs18-mpm-decision" role="status"></p>
        <div id="ifrs18-mpm-demo">
          <div class="form-grid i18-controls">
            <label>معدل الضريبة المفترض للتعديلين (%)
              <input id="ifrs18-rate" type="number" min="0" max="100" step="any" value="20" inputmode="decimal">
            </label>
            <label>حقوق غير مسيطرة في التابعة التي سجلت إعادة الهيكلة (%)
              <input id="ifrs18-nci" type="number" min="0" max="100" step="any" value="25" inputmode="decimal">
            </label>
          </div>
          <p class="muted">نسب تعليمية. نفترض أن كامل مصروف إعادة الهيكلة قابل للخصم وأن مكسب الأصل خاضع للضريبة في الكيان الأم. نحسب حصة الحقوق غير المسيطرة في تعديل التابعة بعد الضريبة. لا تدخل الزكاة في عمود أثر ضريبة الدخل في هذه المحاكاة.</p>
          <div class="table-wrap" id="ifrs18-mpm-table" tabindex="0" role="region" aria-label="تسوية الربح التشغيلي والمقياس المعدل"></div>
        </div>
        <details>
          <summary>ما الذي يدخل في إيضاح المقاييس؟</summary>
          <p>اعرض جميع مقاييس الإدارة في إيضاح واحد. اشرح وجهة نظر الإدارة وما الذي يوضحه كل مقياس ولماذا يُستخدم وكيف حُسب، وبيّن أن المقاييس قد لا تقارن بمقاييس منشآت أخرى تحمل أسماء مماثلة. اربط المقياس بالمجموع أو المجموع الفرعي الأقرب المحدد في المعايير، ووثّق أثر ضريبة الدخل والحقوق غير المسيطرة لكل تعديل، وكيف حُدد أثر الضريبة.</p>
          <p>في الحالة التعليمية، تصف الإدارة أداء النشاط مع استبعاد بندين محددين في الاسم، ويبدأ الربط بالربح التشغيلي لتعكس التسوية نفس النطاق. التعديل الأول يظهر في المصروفات الإدارية والثاني في مكاسب بيع المعدات. يحدد IFRS 18.B141 أسس احتساب الضريبة المتاحة ويطلب B142 بيان الطريقة لكل بند إذا تعددت الطرق. عند إضافة مقياس أو إيقافه أو تغيير حسابه أو طريقة تحديد الأثر الضريبي، طبّق إفصاحات الفقرة 124 ومعالجة المقارنة، بما فيها حالة تعذر إعادة عرضها.</p>
          <p>استخدام مجموع دخل ومصروفات علنًا ينشئ افتراضًا قابلًا للدحض بشأن وجهة نظر الإدارة عن أداء المنشأة ككل، وفق 119–120 وB124–B129. مثال القطاع يفترض وجود أدلة معقولة قابلة للدعم لتفسير سبب النشر وكون المقياس يصف القطاع وحده.</p>
        </details>
      </section>
      <section id="ifrs18-expenses" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>عرض المصروفات وتجميع البنود</h3>
          <p>اختر الطبيعة أو الوظيفة أو مزيجًا منهما للوصول إلى الملخص الهيكلي الأكثر فائدة للمصروفات التشغيلية. إذا اشتمل التشغيل على أي بند مصروفات بحسب الوظيفة، راجع إيضاح الطبيعة الواحد وفق 83.</p>
        </div>
        <div class="table-wrap" id="ifrs18-nature-table"></div>
        <p class="muted">تعرض الأرقام مصروفات موجبة داخل البنود الوظيفية، وهي أجزاء من تلك البنود وليست مضافة إليها. يفترض المثال عدم وجود جزء مرسمل أو مبالغ أخرى للإفصاح تحت أنواع المصروفات المعروضة. في التطبيق، افحص أساس الأرقام المطلوبة في المعايير المشار إليها في الفقرة 83 والمبالغ المرتبطة ببنود التشغيل وتفاصيل البنود خارج التشغيل حيث تنطبق.</p>
        <details>
          <summary>متى نفصل بندًا بدلًا من وصفه «أخرى»؟</summary>
          <p>تُجمّع البنود ذات الخصائص المشتركة وتُفصّل عندما تكون الخصائص المختلفة مؤثرة على فهم المستخدمين، مع الفصل بين ملخص القوائم الرئيسية والتفاصيل المادية في الإيضاحات. سمّ البند بعبارة تصف محتواه. مثال ذلك أن تفصل ربح قياس العقار عن صافي الإيجار لتمييز تغير غير نقدي في القيمة عن أداء التأجير. افحص أيضًا ما يلزم عرضه وما يلزم الإفصاح عنه وفق IFRS 18.41–43 وB16–B26.</p>
        </details>
      </section>
      <section id="ifrs18-transition" class="panel stack" tabindex="-1">
        <div class="section-head">
          <h2>الانتقال إلى IFRS 18 في الإقفال السنوي والأولي</h3>
          <p>مثال شركة تقفل في ديسمبر وتطبق لأول مرة في 2027. تُعاد صياغة عرض المقارنة 2026 بأثر رجعي وفق IAS 8، وتُسوّى بنود قائمة الدخل وفق C2–C3. حدّد أثر التغيير على الإقفال والنظم والقوائم الأولية.</p>
        </div>
        <div class="grid two">
          <article>
            <h3>IAS 7 · التدفقات النقدية</h4>
            <p>يبدأ إعداد التدفق التشغيلي بالطريقة غير المباشرة من الربح أو الخسارة التشغيلية وفق IFRS 18. افصل بنود غير نقدية وتغير رأس المال العامل النقدية، واستبعد التدفقات المعروضة في الاستثمار أو التمويل.</p>
            <p>توزيعات الأرباح المدفوعة تمويلية. للمنشآت دون نشاط رئيسي محدد، تُصنّف الفائدة المدفوعة تمويلية، والفائدة والأرباح المستلمة استثمارية. عند وجود نشاط رئيسي محدد، افحص قواعد IAS 7 وتصنيف الدخل أو المصروف المقابل؛ يخصص لكل نوع من هذه التدفقات تصنيف واحد وفق الأحكام المنطبقة.</p>
            <div class="table-wrap" id="ifrs18-cash-table"></div>
            <p class="muted">يفترض الجسر تحصيل كامل الإيجارات وسداد كامل تكاليف تشغيل العقارات. صافي نقد التأجير تشغيلي وفق IAS 7 في الحالتين، فيُضاف عند غيابه عن نقطة البدء، ويُستبعد مكسب القيمة العادلة عند دخوله في الربح التشغيلي. جسر التدفقات للعمليات المستمرة في هذا المثال فقط.</p>
          </article>
          <article>
            <h3>IAS 34 · القوائم المالية الأولية</h4>
            <p>في أول سنة تطبيق، تعرض القوائم الأولية المختصرة كل عنوان يُتوقع استخدامه والمجاميع الفرعية في الفقرات 69–74 (C4)، وتُفصح لكل بند في قائمة الربح أو الخسارة عن تسوية للفترتين المقارنتين للفترة الحالية والتراكمية بين المبالغ المعاد عرضها وفق IFRS 18 والمبالغ المعروضة سابقًا وفق IAS 1 (C5) — مثال: تقرير الربع الثالث 2027 يسوّي أرقام الربع الثالث 2026 والتسعة أشهر حتى سبتمبر 2026 بين عرضها المعدل وعرضها الأصلي.</p>
            <p>تتضمن الإيضاحات الأولية الإفصاحات المطلوبة بشأن مقاييس الأداء المحددة من الإدارة وفق التعديلات على IAS 34. في التطبيق المبكر تُراجع متطلبات الإفصاح والتواريخ ذات الصلة.</p>
          </article>
        </div>
        <h3>قائمة متابعة التنفيذ</h4>
        <p class="muted" id="ifrs18-road-count" aria-live="polite"></p>
        <ol class="i18-road">
          ${road.map((step, index) => `<li><label class="panel"><input type="checkbox" data-i18-road="${index}"><span><strong>${step.title}</strong><br><small>${step.role} · ${step.proof}</small></span></label></li>`).join("")}
        </ol>
        <h3>إجراءات مراجعة مرتبطة بمخاطر التطبيق</h4>
        <div class="table-wrap" tabindex="0" role="region" aria-label="مخاطر التطبيق وإجراءات المراجعة">
          <table class="i18-wide-table">
            <thead><tr><th scope="col">الخطر</th><th scope="col">إجراء مراجعة تدريبي</th><th scope="col">دليل متوقع</th><th scope="col">مرجع</th></tr></thead>
            <tbody>${audits.map(([risk, procedure, evidence, ref]) => `<tr><th scope="row">${risk}</th><td>${procedure}</td><td>${evidence}</td><td dir="ltr">${ref}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <h3>المصادر الرسمية</h4>
        <ul class="i18-sources">
          ${[["نص IFRS 18 وصفحة المعيار", sources.standard], ["مواد التطبيق الرسمية", sources.implementation], ["تتبّع IAS 1 إلى IFRS 18", sources.mapping], ["أمثلة العرض والإيضاحات", sources.taxonomy], ["وثيقة الاعتماد السعودي", sources.soCPA], ["IAS 7", sources.cash], ["IAS 34", sources.interim], ["معايير المراجعة · IAASB", sources.audit]].map(([label, url]) => `<li>${api.source(label, url)}</li>`).join("")}
        </ul>
      </section>`;
  }

  function render(root, api) {
    root.innerHTML = template(api);
    const get = id => root.querySelector(`#ifrs18-${id}`);
    const activity = get("activity");
    const item = get("item");
    const category = get("category");
    const measureChoice = get("measure");
    const channel = get("channel");
    const rate = get("rate");
    const nci = get("nci");
    const fmt = (value, digits = 0) => api.format(Math.abs(value) < 0.0000001 ? 0 : value, digits);
    const fmtCell = (value, digits = 0) => `<td class="i18-num"><bdi>${fmt(value, digits)}</bdi></td>`;
    const textCell = value => `<td>${value}</td>`;
    const header = value => `<th scope="row">${value}</th>`;
    const row = (label, value, emph = false) => `<tr${emph ? ' class="i18-total"' : ""}>${header(label)}${fmtCell(value)}</tr>`;
    const band = label => `<tr class="i18-band"><th scope="row" colspan="2">${label}</th></tr>`;
    const table = (columns, rows, kind = "") => `<table${kind ? ` class="${kind}"` : ""}><thead><tr>${columns.map(label => `<th scope="col">${label}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
    const checklist = root.querySelectorAll("[data-i18-road]");
    const saved = api.get("ifrs18-lab", {}) || {};
    const seen = Object.hasOwn(saved, "seen") && saved.seen && typeof saved.seen === "object" ? saved.seen : {};
    activity.value = saved.scenario === "main" ? "main" : "incidental";
    if (Number.isFinite(saved.rate) && saved.rate >= 0 && saved.rate <= 100) rate.value = saved.rate;
    if (Number.isFinite(saved.nci) && saved.nci >= 0 && saved.nci <= 100) nci.value = saved.nci;
    item.innerHTML = lines.map(line => `<option value="${line.id}">${line.label} · ${fmt(line.amount)}</option>`).join("");
    checklist.forEach((box, index) => { box.checked = Array.isArray(saved.road) && saved.road[index] === true; });
    const isMain = () => activity.value === "main";
    const valid = input => input.value !== "" && Number.isFinite(input.valueAsNumber) && input.checkValidity();

    function save() {
      api.set("ifrs18-lab", {
        scenario:activity.value, rate:valid(rate) ? rate.valueAsNumber : 20, nci:valid(nci) ? nci.valueAsNumber : 25,
        road:Array.from(checklist, box => box.checked), seen
      });
    }

    function renderRoad() {
      const completed = Array.from(checklist).filter(box => box.checked).length;
      get("road-count").textContent = `تم ${fmt(completed)} من ${fmt(road.length)}. تحفظ العلامات في هذا المتصفح عند إتاحة التخزين المحلي.`;
    }

    function renderStatements() {
      const main = isMain();
      const result = amounts(main);
      const old = oldRows.map(([label, ids, emph]) => row(label, sumIds(ids), emph)).join("");
      const rowsByCategory = name => lines.filter(line => classify(line, main) === name).map(line => row(line.label, line.amount)).join("");
      const restated = [
        band("تشغيلي"), rowsByCategory("operating"), row("الربح التشغيلي", result.operating, true),
        band("استثماري"), rowsByCategory("investing"), row("الربح قبل التمويل والزكاة وضرائب الدخل", result.beforeFinance, true),
        band("تمويلي"), rowsByCategory("financing"), row("الربح قبل الزكاة وضرائب الدخل", result.beforeTax, true),
        band("الزكاة وضرائب الدخل"), rowsByCategory("tax"), row("ربح العمليات المستمرة بعد الزكاة والضريبة", result.continuing, true),
        band("العمليات غير المستمرة"), rowsByCategory("discontinued"), row("صافي الدخل", result.profit, true)
      ].join("");
      get("judgment").textContent = main
        ? "أدلة الحالة: يشكل التأجير قطاعًا مستقلًا، وتراقب المجموعة صافي عائد التأجير وتعرض أداءه للمستثمرين. يدعم ذلك تصنيف دخل العقارات الاستثمارية ومصاريفها وتشغيلها ومكاسب قياسها في التشغيل."
        : "أدلة الحالة: محفظة التأجير الصغيرة استثمار ثانوي، ومؤشرات المجموعة تركز على تطوير الوحدات وبيعها. تظهر بنود العقارات الاستثمارية في الاستثمار. تُبنى النتيجة على أدلة النشاط على مستوى المجموعة.";
      get("kpis").innerHTML = [
        ["الربح التشغيلي", result.operating], ["الربح قبل التمويل والزكاة وضرائب الدخل", result.beforeFinance], ["صافي الدخل", result.profit]
      ].map(([label, value]) => `<div class="metric"><span>${label}</span><strong><bdi>${fmt(value)}</bdi></strong><small>مليون ريال</small></div>`).join("");
      const examples = [[false,"عقارات استثمارية كنشاط ثانوي"], [true,"عقارات استثمارية كنشاط رئيسي"]];
      get("bars").innerHTML = examples.map(([enabled, label]) => {
        const value = amounts(enabled).operating;
        return `<li><span>${label}</span><strong><bdi>${fmt(value)}</bdi></strong><meter max="60" value="${value}" aria-label="${label}"></meter></li>`;
      }).join("");
      get("statements").innerHTML = `
        <div class="table-wrap"><h3>IAS 1 · كما نُشر</h3>${table(["البند","مليون ريال"],old)}</div>
        <div class="table-wrap"><h3>IFRS 18 · معاد العرض</h3>${table(["البند","مليون ريال"],restated)}</div><p class="notice">تُصنَّف الزكاة ضمن هذه الفئة بموجب اعتماد SOCPA لمعيار IFRS 18: إذ يُعرض مصروف الزكاة الناشئ بموجب معيار الزكاة (المعدل) ضمن فئة الزكاة وضرائب الدخل (الفقرتان 47(d) و67 كما اعتُمدتا في المملكة). أما في IFRS 18 كما صدر عن IASB دوليًا، فتقع الزكاة ضمن فئة التشغيل، لأن النص الدولي يحصر هذه الفئة في ضرائب IAS 12. وفي يوليو 2026 قرر مجلس IASB اقتراح تعديل IFRS 18 بحيث تُصنَّف الرسوم المفروضة بديلًا مباشرًا عن ضريبة الدخل (والزكاة مثال عليها) ضمن فئة ضرائب الدخل، ومسودة العرض متوقعة في الربع الرابع 2026 — راجع حالتها قبل الاعتماد على الموقف الدولي.</p>`;

      const sourceLabel = {interestOut:"جزء من تكاليف التمويل", lease:"جزء من تكاليف التمويل"};
      const sourceAmount = {interestOut:-9, lease:-1};
      const bridge = lines.map(line => {
        const oldLabel = sourceLabel[line.id] || oldRows.find(([, ids, total]) => !total && ids[0] === line.id)?.[0];
        return `<tr>${header(line.label)}${textCell(oldLabel || line.label)}${textCell(categories[classify(line,main)])}${fmtCell(sourceAmount[line.id] ?? line.amount)}${fmtCell(line.amount)}</tr>`;
      }).join("") + [
        ["الربح التشغيلي","مجموع مستحدث",result.operating,null],
        ["الربح قبل التمويل والزكاة وضرائب الدخل","مجموع مستحدث",result.beforeFinance,null],
        ["الربح قبل الزكاة وضرائب الدخل","الربح قبل الزكاة وضرائب الدخل",result.beforeTax,result.beforeTax],
        ["ربح العمليات المستمرة بعد الزكاة والضريبة","ربح العمليات المستمرة بعد الزكاة والضريبة",result.continuing,result.continuing],
        ["صافي الدخل","صافي الدخل",result.profit,result.profit]
      ].map(([label, oldLabel, newAmount, oldAmount]) => `<tr class="i18-total">${header(label)}${textCell(oldLabel)}${textCell("مجموع")}${oldAmount === null ? textCell("غير معروض") : fmtCell(oldAmount)}${fmtCell(newAmount)}</tr>`).join("");
      get("bridge").innerHTML = table(["IFRS 18 · البند","البند أو المصدر في IAS 1","الصنف","المبلغ وفق IAS 1","معاد العرض"],bridge,"i18-wide-table");
      get("bridge").tabIndex = 0;
      get("bridge").setAttribute("role", "region");
      get("bridge").setAttribute("aria-label", "تسوية بنود قائمة الدخل");

      const notes = [
        ["الإهلاك",2.6,1.2,.4,0], ["الإطفاء",.2,.5,.1,0], ["منافع الموظفين",13,8,3.2,.8],
        ["هبوط أصول IAS 36",0,1.5,0,0], ["تخفيض المخزون إلى صافي القيمة القابلة للتحقق",3,0,0,0]
      ];
      const noteRows = notes.map(([label, cogs, admin, distribution, property]) => {
        const details = [cogs, admin, distribution, ...(main ? [property] : [])];
        return `<tr>${header(label)}${fmtCell(cogs+admin+distribution+property,1)}${details.map(number => fmtCell(number,1)).join("")}${main ? '' : fmtCell(property,1)}</tr>`;
      }).join("");
      get("nature-table").innerHTML = table(
        ["الطبيعة","الإجمالي","تكلفة المبيعات","عمومية وإدارية","بيع وتوزيع",...(main ? ["تشغيل العقارات"] : []),"ضمن بند خارج التشغيل"],
        noteRows, "i18-wide-table");
      get("nature-table").tabIndex = 0;
      get("nature-table").setAttribute("role", "region");
      get("nature-table").setAttribute("aria-label", "تفصيل مصروفات بحسب الطبيعة والوظيفة");
      get("cash-table").tabIndex = 0;
      get("cash-table").setAttribute("role", "region");
      get("cash-table").setAttribute("aria-label", "جسر التدفقات النقدية التشغيلية");

      const fairAdjust = main ? -byId.fair.amount : 0;
      const rentalAdjust = main ? 0 : byId.rent.amount + byId.propertyCost.amount;
      const cashRows = [
        ["الربح التشغيلي حسب العرض الحالي",result.operating,true],
        ["إهلاك وإطفاء",5], ["هبوط أصول وتخفيض مخزون",4.5], ["استبعاد مكسب بيع المعدات",-2],
        ["استبعاد مكسب قياس العقار",fairAdjust], ["صافي نقد التأجير غير المشمول في نقطة البدء",rentalAdjust],
        ["تغير رأس المال العامل بعد التنقية من العناصر غير النقدية",-8], ["الزكاة والضريبة المدفوعة",-6]
      ];
      cashRows.push(["صافي التدفق التشغيلي للعمليات المستمرة",cashRows.reduce((sum, [, value]) => sum + value,0),true]);
      get("cash-table").innerHTML = table(["بند التسوية غير المباشرة","مليون ريال"],
        cashRows.map(([label, value, emph]) => `<tr${emph ? ' class="i18-total"' : ""}>${header(label)}${fmtCell(value,1)}</tr>`).join(""));
    }

    function renderMpm() {
      const cases = {
        gross:"مجمل الربح من المجاميع الواردة في IFRS 18.118، ولذلك يخرج من تعريف مقياس الإدارة.",
        ratio:"هامش التشغيل نسبة، وتعريف IFRS 18.117 يُطبق على مجموع فرعي للدخل والمصروفات. افحص المجموع الذي قد يُستعمل في البسط بصورة منفصلة إذا نشرته الإدارة.",
        segment:"وفق افتراضات المثال توجد معلومات قابلة للدعم بأن المجموع يقيس قطاعًا وحده وسبب نشره هو إيضاح أداء ذلك القطاع. طبّق التقييم المقرر في IFRS 18.119–120."
      };
      const channels = {
        private:"التقرير الداخلي الخاص لا يحقق شرط الاستخدام في تواصل عام خارج القوائم.",
        oral:"يتجاهل تعريف التواصل العام لهذه الغاية الاتصالات الشفوية ونصوصها وفق IFRS 18.B119.",
        social:"تُستبعد منشورات التواصل الاجتماعي من تعريف التواصل العام لهذه الغاية وفق IFRS 18.B119."
      };
      const eligible = measureChoice.value === "adjusted" && channel.value === "public";
      const reason = eligible
        ? "ينطبق التعريف في هذه الحالة. المجموع الفرعي مُستخدم علنًا ويصف أداء المجموعة كما تراه الإدارة ولا يقع ضمن مجاميع IFRS 18.118 أو المجاميع المفروضة في المعايير."
        : [cases[measureChoice.value], channels[channel.value]].filter(Boolean).join(" ");
      get("mpm-decision").textContent = reason;
      get("mpm-demo").hidden = !eligible;
      if (!eligible) return;
      if (!valid(rate) || !valid(nci)) {
        rate.setAttribute("aria-invalid", String(!valid(rate)));
        nci.setAttribute("aria-invalid", String(!valid(nci)));
        get("mpm-table").innerHTML = '<p class="notice" role="alert">أدخل لكل نسبة قيمة بين 0 و100.</p>';
        return;
      }
      rate.removeAttribute("aria-invalid");
      nci.removeAttribute("aria-invalid");
      const result = amounts(isMain());
      const mpm = measure(result.operating,rate.valueAsNumber,nci.valueAsNumber);
      const reconciliation = [
        ["الربح التشغيلي وفق IFRS 18","المجموع الفرعي",result.operating,null,null],
        ["إعادة مصروف إعادة الهيكلة","عمومية وإدارية",mpm.restructuring,mpm.restructureTax,mpm.restructureNci],
        ["استبعاد مكسب بيع المعدات","مكسب بيع معدات تشغيلية",mpm.disposal,mpm.disposalTax,0],
        ["الربح التشغيلي المعدّل","مقياس الإدارة",mpm.adjusted,null,null]
      ];
      get("mpm-table").innerHTML = table(
        ["التسوية","بند القائمة","المبلغ","أثر ضريبة الدخل لكل بند تسوية","أثر على ربح الحقوق غير المسيطرة"],
        reconciliation.map(([label, account, value, taxEffect, nciEffect]) => `<tr>${header(label)}${textCell(account)}${fmtCell(value,2)}${taxEffect === null ? textCell("—") : fmtCell(taxEffect,2)}${nciEffect === null ? textCell("—") : fmtCell(nciEffect,2)}</tr>`).join(""),"i18-wide-table"
      ) + '<p class="muted">أعمدة الأثر تفاصيل لكل تعديل وليست جزءًا من جمع المجموع الفرعي قبل الضريبة. الرقم السالب في عمود أثر ضريبة الدخل يدل على انخفاض الربح بعد الضريبة بسبب التعديل.</p>';
    }
    function showQuizProgress() {
      const attempts = lines.filter(line => seen[`${activity.value}:${line.id}`] === true).length;
      get("tried").textContent = `تصنيفات صحيحة في هذا السيناريو: ${fmt(attempts)} من ${fmt(lines.length)}.`;
    }
    function resetItem() {
      category.value = "";
      get("class-feedback").textContent = "اختر الصنف ثم تحقق.";
      showQuizProgress();
    }

    activity.addEventListener("change", () => { renderStatements(); resetItem(); renderMpm(); save(); });
    item.addEventListener("change", resetItem);
    get("next").addEventListener("click", () => {
      item.selectedIndex = (item.selectedIndex + 1) % lines.length;
      resetItem();
      item.focus();
    });
    get("check").addEventListener("click", () => {
      if (!category.value) {
        get("class-feedback").textContent = "اختر الصنف أولًا.";
        category.focus();
        return;
      }
      const line = byId[item.value];
      const correct = classify(line, isMain());
      const passed = correct === category.value;
      if (passed) seen[`${activity.value}:${line.id}`] = true;
      const prefix = passed ? "تصنيف صحيح." : `التصنيف في هذه الحالة: ${categories[correct]}.`;
      get("class-feedback").textContent = `${prefix} ${line.basis}`;
      showQuizProgress();
      save();
    });
    [measureChoice, channel].forEach(select => select.addEventListener("change", renderMpm));
    [rate, nci].forEach(input => input.addEventListener("input", () => { renderMpm(); if (valid(rate) && valid(nci)) save(); }));
    checklist.forEach(box => box.addEventListener("change", () => { renderRoad(); save(); }));

    renderStatements();
    resetItem();
    renderMpm();
    renderRoad();
  }

  Academy.register({
    id:"ifrs18", label:"IFRS 18", title:"مختبر IFRS 18 للعرض والإفصاح",
    description:"أعد عرض قائمة دخل مجموعة عقارية، اختبر التصنيف، واحسب تسوية مقاييس الأداء المحددة من الإدارة.",
    keywords:"IFRS18 IFRS 18 IAS 1 IAS 7 IAS 34 MPM EBITDA operating profit income statement cash flows زكاة ضريبة مقاييس الأداء ربح تشغيلي عقار استثماري",
    render,
    links:[
      {title:"مقارنة IAS 1 وIFRS 18", text:"الربح التشغيلي، الأصناف الخمسة، تسوية المقارنات واعتماد SOCPA", tag:"IFRS 18", anchor:"ifrs18-compare"},
      {title:"تصنيف دخل العقارات الاستثمارية", text:"النشاط الرئيسي، الإيجار والقيمة العادلة، عقارات IAS 40، أنشطة تمويل العملاء", tag:"تمرين", anchor:"ifrs18-classify"},
      {title:"مقاييس الأداء المحددة من الإدارة", text:"MPM الربح المعدل والمقياس العام والتسوية والحقوق غير المسيطرة والضريبة", tag:"إيضاح", anchor:"ifrs18-mpm"},
      {title:"عرض المصروفات حسب الوظيفة والطبيعة", text:"تكلفة المبيعات إهلاك إطفاء هبوط منافع الموظفين تفصيل تجميع", tag:"إيضاح", anchor:"ifrs18-expenses"},
      {title:"الانتقال إلى IFRS 18", text:"إعادة عرض المقارنة IAS 7 IAS 34 التدفقات النقدية القوائم الأولية اختبار خريطة الحسابات", tag:"خطة تنفيذ", anchor:"ifrs18-transition"}
    ],
    questions:[
      {id:"ifrs18-property-main",topic:"IFRS 18",difficulty:2,prompt:"مجموعة تطور وتبيع وحدات وتستثمر في عقارات التأجير كنشاط رئيسي مثبت. أين يُصنف مكسب إعادة قياس عقار التأجير؟",choices:["تمويلي","تشغيلي","دخل شامل آخر"],answer:1,feedback:"دخل ومصاريف هذه العقارات تُصنّف ضمن التشغيل عند ثبوت أن الاستثمار فيها نشاط رئيسي. يستمر القياس وفق IAS 40.",ref:"IFRS 18.53–58 وB30–B41"},
      {id:"ifrs18-equity",topic:"IFRS 18",difficulty:3,prompt:"أين تُصنّف حصة ربح استثمار محاسَب عنه بطريقة حقوق الملكية لمنشأة لديها نشاط استثماري رئيسي؟",choices:["تشغيلي دائمًا","تمويلي","استثماري"],answer:2,feedback:"طريقة حقوق الملكية لها حكم صريح يحافظ على التصنيف الاستثماري.",ref:"IFRS 18.53(a) و55(a)"},
      {id:"ifrs18-mpm-gross",topic:"IFRS 18",difficulty:1,prompt:"أي مقدار قد يكون مقياس أداء محددًا من الإدارة عندما يُستخدم علنًا لوصف المجموعة ككل؟",choices:["مجمل الربح","نسبة السيولة","ربح تشغيلي معدّل لاستبعاد مصروف محدد"],answer:2,feedback:"الربح التشغيلي المعدّل مجموع للدخل والمصروفات قابل لاجتياز التعريف وفق الحقائق. مجمل الربح مدرج في 118 والسيولة نسبة.",ref:"IFRS 18.117–120"},
      {id:"ifrs18-transition-q",topic:"IFRS 18",difficulty:2,prompt:"ما المستند المطلوب للسنة المقارنة مباشرة في أول قوائم سنوية تُعد وفق IFRS 18؟",choices:["تسوية لكل بند في قائمة الربح أو الخسارة بين العرض السابق والمعدل","مذكرة عامة بدون أرقام","تسوية صافي الدخل وحده"],answer:0,feedback:"التسوية على مستوى البند للفترة المقارنة مباشرة تكشف أثر إعادة العرض حتى عند ثبات صافي الدخل.",ref:"IFRS 18.C2–C3"},
      {id:"ifrs18-cashflow-q",topic:"IFRS 18",difficulty:1,prompt:"من أي مجموع يبدأ القسم التشغيلي بالطريقة غير المباشرة بعد تعديلات IAS 7 الناشئة عن IFRS 18؟",choices:["صافي الدخل","الربح التشغيلي","التدفق النقدي الحر"],answer:1,feedback:"الربح التشغيلي المحدد وفق IFRS 18 هو نقطة البداية، تليه تعديلات البنود غير النقدية والتدفقات خارج التشغيل ورأس المال العامل.",ref:"IAS 7 · التعديلات التبعية"}
    ]
  });
})();


/* ===== B4: التقرير كمستند — نموذج ISA 700 الكامل + ISA 720 + ISA 710 + ISRE 2410 =====
   ملخّص تعليمي بأسلوب الأكاديمية مع الاستشهاد بالفقرات؛ لا يُنقل نص المعايير الحرفي. */
(() => {
  "use strict";

  const handbook = "https://www.iaasb.org/publications/2026-handbook-international-quality-management-auditing-review-sustainability-and-other-assurance";

  // أقسام تقرير المراجع المستقل بالترتيب الرسمي (ISA 700 المعدّل).
  // must = ما يجب أن يتضمنه القسم، بصياغة ملخّصة من إعداد الأكاديمية.
  const sections = [
    {n:1, name:"العنوان", en:"Title", ref:"ISA 700.21", must:["عنوان يوضح بجلاء أنه «تقرير المراجع المستقل»، حتى لا يُخلط بينه وبين تقارير الإدارة أو أي تقرير آخر عن القوائم."]},
    {n:2, name:"المخاطَب", en:"Addressee", ref:"ISA 700.22", must:["يُوجَّه التقرير إلى من عيّن المراجع بحسب ظروف الارتباط — المساهمون أو المكلفون بالحوكمة عادةً — وليس إلى الإدارة افتراضيًا؛ فقد تكون الإدارة طرفًا في مسائل التقرير نفسه."]},
    {n:3, name:"رأي المراجع", en:"Opinion", ref:"ISA 700.23–27", must:["أول أقسام متن التقرير، بعنوان «رأي المراجع».","تحديد المنشأة التي رُوجعت قوائمها، وبيان أن القوائم المالية قد رُوجعت، وتحديد كل قائمة والإيضاحات متضمنةً معلومات السياسات المحاسبية الجوهرية، وتاريخ كل قائمة أو الفترة التي تغطيها.","تحديد إطار التقرير المالي المطبق. في إطار العرض العادل: تعرض القوائم «بصورة عادلة، من جميع الجوانب الجوهرية» (أو «تعطي صورة صحيحة وعادلة»). في إطار الالتزام: أُعدّت القوائم «من جميع الجوانب الجوهرية، وفقًا» للإطار.","إذا لم يكن الإطار هو المعايير الدولية للتقرير المالي ولم يصدر عن IASB، يُحدَّد بلد منشأ الإطار."]},
    {n:4, name:"أساس الرأي", en:"Basis for Opinion", ref:"ISA 700.28", must:["يلي قسم الرأي مباشرة، بعنوان «أساس الرأي».","بيان أن المراجعة أُجريت وفقًا للمعايير الدولية للمراجعة المعتمدة، مع إحالة إلى قسم مسؤوليات المراجع.","بيان الاستقلالية عن المنشأة وفق المتطلبات الأخلاقية ذات الصلة، والوفاء ببقية المسؤوليات الأخلاقية.","بيان اعتقاد المراجع بأن أدلة المراجعة التي حصل عليها كافية وملائمة لتوفير أساس للرأي.","عند تعديل الرأي، يحلّ هنا قسم «أساس الرأي المتحفظ/المعاكس/الامتناع» بوصف المسألة وكمّها حيث أمكن (ISA 705)."]},
    {n:5, name:"عدم التأكد الجوهري المتعلق بالاستمرارية", en:"Material Uncertainty Related to Going Concern", ref:"ISA 700.29 · ISA 570", must:["قسم مستقل بهذا العنوان عندما يوجد عدم تأكد جوهري مفصح عنه كفاية في القوائم: يلفت الانتباه إلى الإفصاح ويبيّن أن الرأي غير معدَّل بشأن هذه المسألة.","لا يحلّ محل تعديل الرأي إذا كان الإفصاح غير كافٍ، ولا محلّ لفت الانتباه العام."]},
    {n:6, name:"أمور المراجعة الرئيسية", en:"Key Audit Matters", ref:"ISA 700.30–31 · ISA 701", must:["قسم مستقل للمنشآت المدرجة (أو عند الاشتراط قانونًا أو قرار المراجع): الأمور الأكثر أهمية في مراجعة الفترة الحالية، وكيف عولجت في المراجعة.","لا يُبدى رأي منفصل على هذه الأمور، ولا تحلّ محل تعديل الرأي أو قسم عدم التأكد الجوهري."]},
    {n:7, name:"المعلومات الأخرى", en:"Other Information", ref:"ISA 700.32 · ISA 720", must:["قسم مستقل عندما حصل المراجع على معلومات أخرى (كالتقرير السنوي) أو يتوقع الحصول عليها، وهو إلزامي في مراجعة المنشآت المدرجة.","محتوياته الخمسة مفصّلة في نموذج القسم أدناه — ولا يظهر القسم أصلًا عند الامتناع عن إبداء الرأي."]},
    {n:8, name:"مسؤوليات الإدارة والمكلفين بالحوكمة", en:"Responsibilities of Management and TCWG", ref:"ISA 700.33–36", must:["مسؤولية الإدارة عن إعداد القوائم وعرضها العادل وفق الإطار، وعن الرقابة الداخلية التي تراها ضرورية لإعداد قوائم خالية من التحريف الجوهري، سواء بسبب غش أو خطأ.","مسؤولية الإدارة عن تقييم قدرة المنشأة على الاستمرارية والإفصاح عن مسائلها واستخدام أساس الاستمرارية، ما لم تعتزم التصفية أو إيقاف العمليات أو لا بديل واقعي لديها سوى ذلك.","تحديد مسؤولية المكلفين بالحوكمة عن الإشراف على عملية التقرير المالي — وهي مسؤولية تُذكَر صراحة ولا تُترك ضمنية."]},
    {n:9, name:"مسؤوليات المراجع", en:"Auditor's Responsibilities", ref:"ISA 700.37–42", must:["الأهداف: الحصول على تأكيد معقول بأن القوائم ككل خالية من التحريف الجوهري (غش أو خطأ) وإصدار تقرير يتضمن الرأي. التأكيد المعقول مستوى عالٍ من التأكيد لكنه ليس ضمانًا أن المراجعة ستكشف دائمًا كل تحريف جوهري.","الأهمية النسبية: التحريفات جوهرية إذا كان من المتوقع بشكل معقول أن تؤثر، منفردة أو مجتمعة، في القرارات الاقتصادية للمستخدمين.","ممارسة الحكم المهني ونزعة الشك المهني طوال المراجعة.","تحديد مخاطر التحريف الجوهري وتقييمها والاستجابة لها؛ خطر عدم اكتشاف تحريف الغش أعلى من تحريف الخطأ لما قد ينطوي عليه الغش من تواطؤ أو تزوير أو تجاوز للرقابة.","الحصول على فهم للرقابة الداخلية ذات الصلة لتصميم إجراءات ملائمة — لا لغرض إبداء رأي في فاعلية الرقابة الداخلية.","تقييم ملاءمة السياسات المحاسبية ومعقولية التقديرات والإفصاحات ذات الصلة.","الاستنتاج بشأن ملاءمة استخدام الإدارة لأساس الاستمرارية، وبشأن وجود عدم تأكد جوهري، بناءً على الأدلة حتى تاريخ التقرير.","تقييم العرض العام وهيكل القوائم ومحتواها وما إذا كانت تمثل المعاملات والأحداث بما يحقق العرض العادل.","في مراجعة المجموعات: المسؤولية عن توجيه مراجعة المجموعة والإشراف عليها وأدائها، وبقاء المراجع مسؤولًا وحده عن رأي المجموعة.","التواصل مع المكلفين بالحوكمة بشأن نطاق المراجعة وتوقيتها والملاحظات المهمة وأوجه قصور الرقابة الداخلية المهمة؛ وللمنشآت المدرجة بيان الالتزام بمتطلبات الاستقلالية وتحديد أمور المراجعة الرئيسية من الأمور المتواصل بشأنها."]},
    {n:10, name:"مسؤوليات الإبلاغ الأخرى", en:"Other Reporting Responsibilities", ref:"ISA 700.43–45", must:["إذا كان على المراجع واجبات إبلاغ إضافية بموجب قانون أو نظام (حالة حية في ظل اعتماد SOCPA)، تُعرض في قسم مستقل بعنوان فرعي مميز داخل التقرير، دون أن تنتقص من الأقسام الأساسية.","متطلب مستقل عن هذا القسم: التقارير المقررة قانونًا أو نظامًا وحدّ العناصر الدنيا محكومان بـ ISA 700.50–52، وادعاء الالتزام بالمعايير الدولية بـ ISA 700.55–57 — فلا يُشار إلى المعايير الدولية إلا إذا امتثل التقرير لها واحتوى حدّ العناصر الدنيا رغم النموذج المقرر."]},
    {n:11, name:"اسم شريك الارتباط والتوقيع والمكان والتاريخ", en:"Partner, Signature, Address, Date", ref:"ISA 700.46–49", must:["اسم شريك الارتباط في تقارير المنشآت المدرجة (إلا في ظروف نادرة يهدد فيها الإفصاح السلامة الشخصية).","توقيع المراجع — باسم المكتب أو المراجع شخصيًا أو كليهما بحسب الولاية.","عنوان المراجع: الموقع الذي يمارس فيه داخل الولاية.","تاريخ التقرير: لا يكون أبكر من تاريخ حصول المراجع على أدلة كافية وملائمة، بما فيها أن من لهم السلطة المعترف بها قد أكدوا مسؤوليتهم عن القوائم."]}
  ];

  const oiLines = [
    ["1 · تحديد المعلومات الأخرى", "يُسمّي القسم المعلومات الأخرى التي حصل عليها المراجع قبل تاريخ التقرير (مثلًا: أجزاء محددة من التقرير السنوي)، ويُفرّق عنها ما سيُحصل عليه بعد تاريخ التقرير عند الاقتضاء."],
    ["2 · مسؤولية الإدارة", "بيان أن الإدارة هي المسؤولة عن المعلومات الأخرى."],
    ["3 · حدود الرأي", "بيان أن رأي المراجع في القوائم المالية لا يغطي المعلومات الأخرى، وأن المراجع لا يبدي — ولن يبدي — أي شكل من استنتاج التأكيد عليها."],
    ["4 · مسؤولية المراجع", "بيان أن مسؤولية المراجع هي قراءة المعلومات الأخرى والنظر، أثناء ذلك، فيما إذا كانت غير متسقة بشكل جوهري مع القوائم المالية أو مع المعرفة التي حصل عليها في المراجعة، أو تبدو محرّفة بشكل جوهري بأي وجه آخر."],
    ["5 · النتيجة", "بيان بأنه ليس لدى المراجع ما يبلّغ عنه في هذا الصدد، أو — إذا خلص إلى وجود تحريف جوهري غير مصحح في المعلومات الأخرى — بيان يصف ذلك التحريف."]
  ];

  const oiInteractions = [
    ["رأي غير معدَّل", "يظهر القسم بصيغته الاعتيادية؛ النتيجة «لا شيء للإبلاغ عنه» ما لم يوجد تحريف جوهري غير مصحح في المعلومات الأخرى."],
    ["رأي متحفظ أو معاكس", "يظهر القسم. وإذا تعلّق تحريف المعلومات الأخرى بذات مسألة أساس التعديل، يُوصف في القسم بدل تكراره كأنه مسألة جديدة."],
    ["قيود نطاق (أساس متحفظ بسبب قصور الأدلة)", "يظهر القسم؛ قصور الأدلة على القوائم لا يعفي من قراءة المعلومات الأخرى المتاحة والإبلاغ عن تحريفها."],
    ["امتناع عن إبداء الرأي", "لا يظهر قسم المعلومات الأخرى إطلاقًا — يُحذف من التقرير بالكامل، لأن وصف عمل القراءة بجانب الامتناع قد يوحي بتأكيد لم يُقدَّم."]
  ];

  const carryRows = [
    ["تعديل سابق لم يُحسم، وأثره يمسّ أرقام الفترة الحالية والمقابلة معًا", "يُعدَّل رأي الفترة الحالية، ويشير أساس التعديل إلى أرقام الفترة الحالية والأرقام المقابلة معًا."],
    ["تعديل سابق لم يُحسم، وأثره محصور في قابلية المقارنة فقط", "يُعدَّل رأي الفترة الحالية، لكن أساس التعديل يشير إلى الأرقام المقابلة وحدها — أرقام السنة الحالية نظيفة بذاتها."],
    ["تعديل سابق حُسم وعولج وأُفصح عنه بشكل صحيح", "لا ترحيل: رأي الفترة الحالية غير معدَّل بشأن تلك المسألة."],
    ["رأي سابق نظيف، واكتُشف الآن تحريف في الفترة السابقة ولم تُعدَّل القوائم", "يُبدى رأي متحفظ أو معاكس بشأن الأرقام المقابلة (بحسب الجوهرية والانتشار)."],
    ["رأي سابق نظيف، وعدّلت الإدارة القوائم السابقة وراجعها المراجع", "تقرير جديد على القوائم المعدّلة مع فقرة لفت انتباه تشير إلى الإيضاح الذي يشرح سبب التعديل والتقرير السابق."],
    ["فترة سابقة راجعها مراجع سابق", "فقرة «أمر آخر» بثلاثة عناصر: أن القوائم السابقة راجعها مراجع سابق، ونوع رأيه وأسباب التعديل إن وُجد، وتاريخ تقريره — ما لم يحظر القانون أو النظام الإفصاح عنه وقرر المراجع الإشارة إليه (ISA 710.13)."],
    ["فترة سابقة لم تُراجع قط", "فقرة «أمر آخر» تبيّن أن الأرقام المقابلة غير مراجعة؛ ولا يعفي ذلك من إجراءات ISA 510 على الأرصدة الافتتاحية، فإن تعذّرت الأدلة عليها عُدّل الرأي وفق ISA 705."]
  ];

  const reviewRows = [
    ["خروج عن الإطار المطبق (تحريف مثبت)", "جوهري غير واسع الانتشار: استنتاج متحفظ «باستثناء آثار المسألة…». جوهري واسع الانتشار: استنتاج معاكس. الصيغة استنتاج لا رأي، وتبقى سلبية التأكيد في الاستنتاج المتحفظ."],
    ["قيود على النطاق — بحسب مصدرها", "قيد فرضته الإدارة ولم يُزَل: لا استنتاج إطلاقًا — تعذّر إكمال الفحص، فيتواصل المراجع كتابةً مع الإدارة والمكلفين بالحوكمة ولا يصدر تقريرًا، أيًّا كانت درجة الانتشار (ISRE 2410.51). قيد من ظروف أخرى: الأصل أيضًا تعذّر الإكمال (.53)، ولا يتاح الاستنتاج المتحفظ «باستثناء الآثار المحتملة…» إلا في الحالة النادرة التي ينحصر فيها القيد بوضوح في أمور محددة جوهرية غير واسعة الانتشار (.53، الملحق 6). ولا يوجد امتناع آلي عن الاستنتاج كخانة على نمط ISA 705؛ والاستثناء الوحيد: إذا أوجب القانون أو النظام إصدار تقرير رغم تعذّر إكمال الفحص، يمتنع المراجع عن الاستنتاج ويبيّن السبب (ISRE 2410.52)."],
    ["تعذّر إكمال الفحص لأسباب أخرى", "لا يُصدر استنتاج معدَّل بديل؛ تُوثَّق الأسباب ويُتواصل مع الإدارة والمكلفين بالحوكمة، ويُقيَّم أثر ذلك على ارتباط المراجعة السنوية نفسه."],
    ["إساءة استخدام التقرير", "المستندات التي تشير إلى أن المعلومات فُحصت يجب أن تتضمن تقرير الفحص؛ فإذا أصدرت الإدارة معلومات أولية دون تقرير الفحص (المعدَّل)، نظر المراجع في طلب المشورة القانونية وفي الاستقالة من ارتباط مراجعة القوائم السنوية (ISRE 2410.61–62)."]
  ];

  // مصفوفة قرار ISA 705: طبيعة الأمر × الجوهرية × الانتشار.
  const matrixRows = [
    ["تحريف في القوائم المالية (أدلة كافية وملائمة متاحة)", "جوهري لكنه غير منتشر (غير شامل)", "رأي متحفّظ — «باستثناء آثار…»"],
    ["تحريف في القوائم المالية (أدلة كافية وملائمة متاحة)", "جوهري ومنتشر (شامل)", "رأي عكسي (سلبي)"],
    ["تعذّر الحصول على أدلة مراجعة كافية وملائمة", "الآثار المحتملة جوهرية لكنها غير منتشرة", "رأي متحفّظ — «باستثناء الآثار المحتملة…»"],
    ["تعذّر الحصول على أدلة مراجعة كافية وملائمة", "الآثار المحتملة جوهرية ومنتشرة", "امتناع عن إبداء الرأي"]
  ];

  // الأنواع الأربعة للرأي مع نماذج تعليمية: فقرة الرأي وأساس الرأي كاملتان، وبقية الأقسام بالإحالة إلى نموذج ISA 700 أعلاه.
  const opinionTypes = [
    {id:"unmodified", name:"الرأي غير المعدَّل", en:"Unmodified Opinion", ref:"ISA 700.25–26 · ISA 705.6",
     when:"يصدر عندما يخلص المراجع إلى أن القوائم المالية أُعدّت، من جميع الجوانب الجوهرية، وفق إطار التقرير المالي المطبق — أي لا تحريفات جوهرية غير مصححة، والأدلة كافية وملائمة، ولا مسألة تستوجب التعديل. هو الأصل الذي تُقاس عليه التعديلات الثلاثة.",
     opinion:"«في رأينا، إن القوائم المالية المرفقة تعرض بصورة عادلة، من جميع الجوانب الجوهرية، المركز المالي لمجموعة مداد العقارية كما في 31 ديسمبر 2026م، وأداءها المالي وتدفقاتها النقدية للسنة المنتهية في ذلك التاريخ، وفقًا للمعايير الدولية للتقرير المالي المعتمدة في المملكة العربية السعودية، والمعايير والإصدارات الأخرى المعتمدة من الهيئة السعودية للمراجعين والمحاسبين.»",
     basis:"«لقد أجرينا مراجعتنا وفقًا للمعايير الدولية للمراجعة المعتمدة في المملكة العربية السعودية. ومسؤولياتنا بموجب تلك المعايير موضحة بمزيد من التفصيل في قسم «مسؤوليات المراجع عن مراجعة القوائم المالية» من تقريرنا. ونحن مستقلون عن المجموعة وفقًا لقواعد سلوك وآداب المهنة المعتمدة في المملكة ذات الصلة بمراجعتنا، وقد وفّينا بمسؤولياتنا الأخلاقية الأخرى وفقًا لتلك القواعد. ونعتقد أن أدلة المراجعة التي حصلنا عليها كافية وملائمة لتوفير أساس لرأينا.»",
     rest:"بقية الأقسام كما في نموذج ISA 700 الكامل أعلاه دون تغيير: الاستمرارية عند انطباقها، وأمور المراجعة الرئيسية للمنشآت المدرجة، والمعلومات الأخرى، والمسؤوليات، ثم التوقيع والتاريخ والعنوان."},
    {id:"qualified", name:"الرأي المتحفّظ", en:"Qualified Opinion", ref:"ISA 705.7 و16–21",
     when:"يصدر في حالتين: (أ) حصل المراجع على أدلة كافية وملائمة وخلص إلى وجود تحريفات — منفردة أو مجتمعة — جوهرية لكنها غير منتشرة في القوائم؛ أو (ب) تعذّر الحصول على أدلة كافية وملائمة لكن الآثار المحتملة للتحريفات غير المكتشفة، إن وُجدت، قد تكون جوهرية دون أن تكون منتشرة. كلمة السر: «باستثناء» — القوائم عادلة إلا في حدود مسألة محددة قابلة للعزل.",
     opinion:"«في رأينا، وباستثناء آثار الأمر الموضح في قسم «أساس الرأي المتحفظ» من تقريرنا، فإن القوائم المالية المرفقة تعرض بصورة عادلة، من جميع الجوانب الجوهرية، المركز المالي لمجموعة مداد العقارية كما في 31 ديسمبر 2026م، وأداءها المالي وتدفقاتها النقدية للسنة المنتهية في ذلك التاريخ، وفقًا للمعايير الدولية للتقرير المالي المعتمدة في المملكة العربية السعودية.» — وفي صورة قصور الأدلة تُستبدل بعبارة «باستثناء الآثار المحتملة للأمر الموضح…» لأن الأثر غير مؤكد القياس.",
     basis:"«أساس الرأي المتحفظ — سُجّل مخزون الوحدات الجاهزة للبيع بمبلغ 96 مليون ريال دون تخفيضه إلى صافي القيمة القابلة للتحقق لبعض الوحدات بطيئة الحركة، خلافًا لمتطلبات IAS 2. ولو خُفّض المخزون إلى صافي قيمته القابلة للتحقق لانخفض بمبلغ 7 ملايين ريال، ولزادت تكلفة المبيعات وانخفض صافي الربح والزكاة والضريبة المستحقة بذات الأثر الصافي الموضح في الإيضاحات. وقد أجرينا مراجعتنا وفقًا للمعايير الدولية للمراجعة المعتمدة في المملكة، ونحن مستقلون عن المجموعة وفقًا لقواعد سلوك وآداب المهنة، ونعتقد أن أدلة المراجعة التي حصلنا عليها كافية وملائمة لتوفير أساس لرأينا المتحفظ.» — وفي صورة قصور الأدلة يصف الأساس القيدَ وسببه: «لم نتمكن من ملاحظة الجرد الفعلي للمخزون في أحد مستودعات المجموعة لأن الإدارة قيّدت الوصول إليه، ولم نستطع التحقق من الكميات بإجراءات بديلة؛ وبناءً عليه لم نتمكن من تحديد ما إذا كانت هناك تعديلات ضرورية على المخزون وتكلفة المبيعات.» ويشترط ISA 705.17 وصف الأمر وتحديد أثره المالي كميًا متى أمكن.",
     rest:"يبقى عنوان قسم الأساس «أساس الرأي المتحفظ». وتبقى بقية الأقسام كما في نموذج ISA 700 أعلاه، مع مراعاة أن قسم المعلومات الأخرى يظهر، ويبقى وصف مسؤوليات المراجع كاملًا كما في ISA 700 (الاختصار واجب عند الامتناع فقط)."},
    {id:"adverse", name:"الرأي العكسي (السلبي)", en:"Adverse Opinion", ref:"ISA 705.8 و16–21",
     when:"يصدر عندما يحصل المراجع على أدلة كافية وملائمة ويخلص إلى أن التحريفات — منفردة أو مجتمعة — جوهرية ومنتشرة معًا في القوائم، بحيث لا تعود القوائم قابلة للاعتماد عليها ككل. الانتشار يعني أن التحريف غير محصور في عناصر محددة، أو يمسّ نسبة جوهرية من القوائم، أو أن الإفصاح المعيب أساسي لفهم المستخدمين (ISA 705.5(أ)).",
     opinion:"«في رأينا، وبسبب أهمية الأمر الموضح في قسم «أساس الرأي العكسي» من تقريرنا، فإن القوائم المالية المرفقة لا تعرض بصورة عادلة المركز المالي لمجموعة مداد العقارية كما في 31 ديسمبر 2026م، ولا أداءها المالي ولا تدفقاتها النقدية للسنة المنتهية في ذلك التاريخ، وفقًا للمعايير الدولية للتقرير المالي المعتمدة في المملكة العربية السعودية.»",
     basis:"«أساس الرأي العكسي — كما هو موضح في إيضاحات القوائم، لم توحّد المجموعة قوائمَ شركة تابعة جوهرية استحوذت عليها خلال السنة وتسيطر عليها، خلافًا لمتطلبات IFRS 10، وعولجت بدلًا من ذلك كاستثمار بالتكلفة. ولو وُحّدت الشركة التابعة لتأثرت عناصر عديدة في القوائم المالية الموحدة — الإيرادات والأصول والالتزامات وصافي الربح — بأثر جوهري ومنتشر لا يقتصر على بنود محددة. وقد أجرينا مراجعتنا وفقًا للمعايير الدولية للمراجعة المعتمدة في المملكة، ونحن مستقلون عن المجموعة وفقًا لقواعد سلوك وآداب المهنة، ونعتقد أن أدلة المراجعة التي حصلنا عليها كافية وملائمة لتوفير أساس لرأينا العكسي.»",
     rest:"يبقى عنوان قسم الأساس «أساس الرأي العكسي»، ويُوصف فيه كل تحريف جوهري آخر معلوم حتى لو لم يكن وحده سببًا للرأي العكسي. بقية الأقسام كما في نموذج ISA 700 أعلاه، ويظهر قسم المعلومات الأخرى مع وصف أي تحريف فيها يتصل بمسألة الأساس دون تكرارها كمسألة جديدة."},
    {id:"disclaimer", name:"الامتناع عن إبداء الرأي", en:"Disclaimer of Opinion", ref:"ISA 705.9–10 و19–21",
     when:"يصدر عندما يتعذّر على المراجع الحصول على أدلة كافية وملائمة ويخلص إلى أن الآثار المحتملة للتحريفات غير المكتشفة، إن وُجدت، قد تكون جوهرية ومنتشرة معًا — فلا يوجد أساس لأي رأي. ويصدر أيضًا في ظروف نادرة جدًا تنطوي على حالات عدم تأكد متعددة تتفاعل بحيث يستحيل تكوين رأي رغم كفاية الأدلة على كل حالة منفردة (ISA 705.10).",
     opinion:"«لقد كُلّفنا بمراجعة القوائم المالية المرفقة لمجموعة مداد العقارية، التي تتكون من قائمة المركز المالي كما في 31 ديسمبر 2026م وقوائم الربح أو الخسارة والدخل الشامل والتغيرات في حقوق الملكية والتدفقات النقدية للسنة المنتهية في ذلك التاريخ، والإيضاحات المرفقة متضمنةً معلومات السياسات المحاسبية الجوهرية. لا نبدي رأيًا في هذه القوائم المالية. وبسبب أهمية الأمر الموضح في قسم «أساس الامتناع عن إبداء الرأي» من تقريرنا، لم نتمكن من الحصول على أدلة مراجعة كافية وملائمة لتوفير أساس لرأي المراجعة.» — لاحظ أن عنوان القسم نفسه يتغير من «رأي المراجع» إلى «الامتناع عن إبداء الرأي».",
     basis:"«أساس الامتناع عن إبداء الرأي — فرضت إدارة المجموعة قيدًا منعنا من ملاحظة الجرد الفعلي للمخزون ومن تأكيد أرصدة جوهرية لدى أطراف أخرى، ولم نتمكن من تنفيذ إجراءات بديلة تحقق الغرض ذاته. ونظرًا لأهمية هذا الأمر وانتشار آثاره المحتملة في القوائم ككل، لم نتمكن من الحصول على أدلة مراجعة كافية وملائمة لتوفير أساس لرأي المراجعة. ونحن مستقلون عن المجموعة وفقًا لقواعد سلوك وآداب المهنة المعتمدة في المملكة ذات الصلة، وقد وفّينا بمسؤولياتنا الأخلاقية الأخرى وفقًا لتلك القواعد.» — إذا كان القيد مفروضًا من الإدارة بعد قبول الارتباط، يطلب المراجع إزالته ويتواصل مع المكلفين بالحوكمة، وينظر في الانسحاب متى كان ممكنًا عمليًا وقانونيًا قبل اللجوء إلى الامتناع (ISA 705.11–14).",
     rest:"عند الامتناع: يُحذف قسم المعلومات الأخرى بالكامل (انظر قسم ISA 720 أعلاه)، ولا يُدرج قسم أمور المراجعة الرئيسية ما لم يوجب ذلك قانون أو نظام (ISA 701)، ويُختصر قسم مسؤوليات المراجع ليعبّر عن أن المسؤولية كانت إجراء مراجعة دون ادعاء اكتمالها. بقية الأقسام الشكلية — العنوان والمخاطَب والتوقيع والتاريخ والعنوان — تبقى كما في نموذج ISA 700 أعلاه."}
  ];

  // تشريح التقرير: كل عنصر — ما هو، متى يظهر، مكانه، مرجعه.
  const anatomyRows = [
    ["العنوان", "يبيّن بوضوح أن المستند «تقرير المراجع المستقل» لتمييزه عن أي تقرير آخر يصدر عن المنشأة أو عن المراجع نفسه لأغراض أخرى.", "دائمًا — عنصر إلزامي في كل تقرير.", "أول عناصر التقرير، يتصدّره.", "ISA 700.21"],
    ["المُخاطَب", "من يُوجَّه إليه التقرير: من عيّن المراجع بحسب ظروف الارتباط — المساهمون أو المكلفون بالحوكمة عادةً، أو من يحدده القانون أو العقد.", "دائمًا.", "بعد العنوان مباشرة وقبل متن الرأي.", "ISA 700.22"],
    ["رأي المراجع", "خلاصة الارتباط: تحديد المنشأة والقوائم والإيضاحات والفترة وإطار التقرير المالي، ثم صيغة الرأي (عرض عادل أو التزام). عند الامتناع يتغيّر عنوان القسم إلى «الامتناع عن إبداء الرأي» ولا يُبدى رأي أصلًا.", "دائمًا — هو قلب التقرير.", "أول أقسام المتن؛ يتصدّر كل ما عداه.", "ISA 700.23–27 · ISA 705.19–21"],
    ["أساس الرأي", "يبيّن أن المراجعة أُجريت وفق المعايير المعتمدة، والاستقلالية والوفاء بالمسؤوليات الأخلاقية، وكفاية الأدلة وملاءمتها أساسًا للرأي. عند التعديل يتحوّل إلى «أساس الرأي المتحفظ/العكسي/الامتناع» ويحمل وصف المسألة وأثرها الكمي.", "دائمًا، وبصيغة معدَّلة عند تعديل الرأي.", "يلي قسم الرأي مباشرة — هذا التلاصق إلزامي.", "ISA 700.28 · ISA 705.16–18"],
    ["عدم تأكد جوهري متعلق بالاستمرارية", "قسم مستقل يلفت الانتباه إلى إفصاح القوائم عن عدم تأكد جوهري بشأن الاستمرارية، ويبيّن أن الرأي غير معدَّل بشأن هذه المسألة.", "فقط عند وجود عدم تأكد جوهري مُفصح عنه بشكل كافٍ. إن كان الإفصاح غير كافٍ فالمسار تعديل الرأي وفق ISA 705، لا هذا القسم.", "بعد أساس الرأي، في موضع بارز قبل أمور المراجعة الرئيسية في ترتيب التقارير الإيضاحية.", "ISA 700.29 · ISA 570.22"],
    ["الأمور الرئيسية للمراجعة (KAM)", "الأمور الأكثر أهمية في مراجعة الفترة الحالية: تُختار من الأمور المتواصل بشأنها مع المكلفين بالحوكمة، بانتقاء ما تطلّب اهتمامًا كبيرًا من المراجع (مخاطر أعلى مقيّمة، أحكام جوهرية، أحداث أو معاملات مهمة)، ثم الأهم بينها. يصف كل أمر: لماذا عُدّ رئيسيًا، وكيف عولج في المراجعة، مع إحالة إلى الإفصاح ذي الصلة.", "إلزامي في مراجعة المنشآت المدرجة، وعند الاشتراط قانونًا أو بقرار المراجع. لا يُدرج عند الامتناع عن إبداء الرأي ما لم يوجبه قانون أو نظام.", "بعد قسم الاستمرارية إن وُجد، وقبل المعلومات الأخرى.", "ISA 700.30–31 · ISA 701.5 و9–13"],
    ["فقرة لفت الانتباه (EOM)", "فقرة تلفت انتباه المستخدمين إلى أمر معروض أو مُفصح عنه بشكل مناسب في القوائم المالية، لكنه — بحكم المراجع — أساسي لفهم المستخدمين للقوائم (كعدم تأكد بشأن نتيجة دعوى استثنائية، أو تطبيق مبكر لمعيار جديد له أثر منتشر). لا تُستخدم بديلًا عن رأي معدَّل، ولا عن قسم الاستمرارية، ولا عن أمور المراجعة الرئيسية.", "عند حكم المراجع بضرورتها، وبشرط ألا يكون الأمر قد تقرّر إبلاغه كأمر مراجعة رئيسي.", "بعد الرأي وأساس الرأي؛ وقبل أو بعد قسم KAM بحسب الأهمية النسبية للأمر في حكم المراجع.", "ISA 706.8–9"],
    ["فقرة أمر آخر (OM)", "فقرة عن أمر غير معروض أو غير مُفصح عنه في القوائم، لكنه ذو صلة بفهم المستخدمين للمراجعة أو لمسؤوليات المراجع أو لتقريره (كأن تكون قوائم الفترة السابقة قد راجعها مراجع سابق، أو تقييد توزيع التقرير واستخدامه).", "عند حكم المراجع بأن الأمر ذو صلة بفهم المستخدمين، ما لم يحظر القانون الإبلاغ عنه.", "بعد لفت الانتباه إن وُجد، وغالبًا قرب نهاية أقسام الرأي وقبل المسؤوليات في ترتيب التقارير الإيضاحية.", "ISA 706.10–11 · ISA 710.13"],
    ["المعلومات الأخرى", "القسم الذي يبلّغ به المراجع عن قراءته للمعلومات الأخرى (كالتقرير السنوي): تحديدها، ومسؤولية الإدارة عنها، وأن الرأي لا يغطيها ولا تأكيد عليها، ونتيجة القراءة.", "عند حصول المراجع على معلومات أخرى أو توقّع الحصول عليها؛ إلزامي في المنشآت المدرجة.", "بعد أمور المراجعة الرئيسية وفقرات لفت الانتباه والأمر الآخر، وقبل قسم المسؤوليات.", "ISA 700.32 · ISA 720"],
    ["مسؤوليات الإدارة والمكلفين بالحوكمة", "مسؤولية الإدارة عن إعداد القوائم وعرضها العادل والرقابة الداخلية اللازمة وتقييم الاستمرارية، ومسؤولية المكلفين بالحوكمة عن الإشراف على عملية التقرير المالي.", "دائمًا.", "بعد المعلومات الأخرى، وقبل مسؤوليات المراجع.", "ISA 700.33–36"],
    ["مسؤوليات المراجع", "أهداف المراجع وحدود التأكيد المعقول، والحكم المهني ونزعة الشك، وتحديد مخاطر التحريف الجوهري والاستجابة لها، وفهم الرقابة الداخلية دون إبداء رأي في فاعليتها، وتقييم السياسات والتقديرات والاستمرارية والعرض العام، والتواصل مع المكلفين بالحوكمة. يجوز عرضها في متن التقرير أو في ملحق أو بالإحالة إلى موقع جهة مختصة حيث يسمح القانون.", "دائمًا، مع اختصارها وتعديلها عند الامتناع عن إبداء الرأي.", "بعد مسؤوليات الإدارة، وقبل التقرير عن المتطلبات الأخرى.", "ISA 700.37–42"],
    ["التقرير عن المتطلبات القانونية والتنظيمية الأخرى", "قسم مستقل لواجبات إبلاغ إضافية يفرضها قانون أو نظام (كمقتضيات نظام الشركات واعتماد SOCPA المحلي)، بعنوان فرعي مميز يفصله عن أقسام المعايير الدولية.", "عند وجود واجبات إبلاغ قانونية أو تنظيمية إضافية على المراجع.", "بعد مسؤوليات المراجع، في نهاية متن التقرير قبل التوقيع.", "ISA 700.43–45"],
    ["التوقيع واسم شريك الارتباط", "توقيع المراجع باسم المكتب أو باسمه الشخصي أو بكليهما بحسب الولاية، مع اسم شريك الارتباط صراحةً في تقارير المنشآت المدرجة (إلا في ظروف نادرة يهدد فيها الإفصاح السلامة الشخصية).", "دائمًا؛ واسم الشريك إلزامي للمدرجة.", "في ختام التقرير.", "ISA 700.46–47"],
    ["تاريخ التقرير", "التاريخ الذي يتحمل عنده المراجع مسؤولية رأيه؛ لا يكون أبكر من تاريخ حصوله على أدلة كافية وملائمة، بما فيه تأكيد من لهم السلطة المعترف بها بمسؤوليتهم عن القوائم واعتمادها.", "دائمًا.", "في ختام التقرير مع التوقيع.", "ISA 700.49"],
    ["عنوان المراجع", "الموقع داخل الولاية الذي يمارس فيه المراجع عمله، ليتمكن المستخدمون من تحديد المكتب المسؤول والتواصل معه.", "دائمًا.", "في ختام التقرير مع التوقيع والتاريخ.", "ISA 700.48"]
  ];

  // خريطة الترتيب الرسمي لأقسام التقرير كما في التقارير الإيضاحية لـ ISA 700.
  const orderMap = [
    "العنوان — «تقرير المراجع المستقل»",
    "المُخاطَب",
    "رأي المراجع (أو «الامتناع عن إبداء الرأي»)",
    "أساس الرأي (أو أساس الرأي المعدَّل) — يلي الرأي مباشرة وجوبًا",
    "عدم تأكد جوهري متعلق بالاستمرارية — عند وجوده",
    "الأمور الرئيسية للمراجعة (KAM) — للمنشآت المدرجة",
    "فقرة لفت الانتباه (EOM) — عند الحاجة، قبل KAM أو بعدها بحسب الأهمية النسبية",
    "فقرة أمر آخر (OM) — عند الحاجة",
    "المعلومات الأخرى — عند انطباق ISA 720، وتُحذف عند الامتناع",
    "مسؤوليات الإدارة والمكلفين بالحوكمة عن القوائم المالية",
    "مسؤوليات المراجع عن مراجعة القوائم المالية",
    "التقرير عن المتطلبات القانونية والتنظيمية الأخرى — عند وجودها",
    "اسم شريك الارتباط (للمدرجة) والتوقيع",
    "عنوان المراجع وتاريخ التقرير"
  ];

  // جدول التمييز: KAM مقابل لفت الانتباه مقابل أمر آخر.
  const distinctionRows = [
    ["التعريف", "أمور كانت — في حكم المراجع — الأكثر أهمية في مراجعة قوائم الفترة الحالية، مختارة من الأمور المتواصل بشأنها مع المكلفين بالحوكمة.", "أمر معروض أو مُفصح عنه بشكل مناسب في القوائم، يرى المراجع أنه أساسي لفهم المستخدمين للقوائم فيلفت انتباههم إليه.", "أمر غير معروض أو غير مُفصح عنه في القوائم، لكنه ذو صلة بفهم المستخدمين للمراجعة أو مسؤوليات المراجع أو تقريره."],
    ["موضوعها: من داخل القوائم أم خارجها؟", "نشأت من عملية المراجعة ذاتها (مخاطر وأحكام ومعاملات مهمة)، وترتبط غالبًا بإفصاحات في القوائم يُحال إليها.", "من داخل القوائم حصرًا: الأمر موجود ومُفصح عنه فيها أصلًا؛ الفقرة تشير ولا تضيف معلومة محاسبية جديدة.", "من خارج القوائم: الأمر ليس جزءًا من محتواها ولا إفصاحاتها."],
    ["من يقررها", "المراجع وجوبًا للمنشآت المدرجة (أو بقراره/باشتراط قانوني)، بالاختيار المنظم من الأمور المتواصل بشأنها مع المكلفين بالحوكمة.", "المراجع بحكمه المهني عند توفر الشرطين: العرض/الإفصاح المناسب، والأساسية لفهم المستخدمين.", "المراجع بحكمه المهني، ما لم يحظر القانون أو النظام الإبلاغ عن الأمر."],
    ["أثرها على الرأي", "لا تعدّل الرأي، ولا يُبدى فيها رأي منفصل على أي أمر.", "لا تعدّل الرأي — ويجب أن تنصّ فقرة لفت الانتباه صراحةً على أن رأي المراجع غير معدَّل بشأن الأمر المؤكَّد عليه.", "لا تعدّل الرأي."],
    ["حدود حاكمة", "لا تحلّ محل رأي معدَّل ولا محل قسم الاستمرارية؛ الأمر الذي يستوجب تعديلًا يُبلَّغ في الأساس لا هنا.", "ليست بديلًا عن رأي معدَّل، ولا عن قسم عدم التأكد الجوهري، ولا عن KAM؛ فإن كان الأمر أمر مراجعة رئيسيًا أُبلغ هناك.", "لا تُستخدم لإخفاء تحريف في القوائم؛ ما كان تحريفًا مساره ISA 450 ثم ISA 705."]
  ];

  function template(api) {
    return `
      <nav class="rdoc-nav" aria-label="أقسام التقرير كمستند">
        <a href="#reportdoc/reportdoc-model">نموذج ISA 700</a>
        <a href="#reportdoc/reportdoc-oi">قسم المعلومات الأخرى</a>
        <a href="#reportdoc/reportdoc-710">ترحيل الرأي · ISA 710</a>
        <a href="#reportdoc/reportdoc-isre">استنتاجات الفحص · ISRE 2410</a>
        <a href="#reportdoc/reportdoc-types">أنواع التقرير · ISA 705</a>
        <a href="#reportdoc/reportdoc-anatomy">تشريح التقرير فقرة فقرة</a>
      </nav>

      <section id="reportdoc-model" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 700 (المعدّل) · الإبلاغ</p>
          <h2>تقرير المراجع المستقل — المستند كاملًا بترتيب التقارير الإيضاحية</h2>
          <p>اختيار الرأي خطوة واحدة؛ أما تسليم تقرير مكتمل فمهارة أخرى. يعرض هذا النموذج أقسام التقرير بالترتيب الوارد في التقارير الإيضاحية للمعيار، مع إلزامية تصدُّر الرأي ويليه أساس الرأي مباشرة (ISA 700.23 و28) — فالمعيار لا يثبّت ترتيب بقية العناصر، ويعلّم لكل قسم ما يجب أن يتضمنه بملخّص من صياغة الأكاديمية — دون نقل النص الحرفي للمعيار. المثال: مراجعة قوائم سنوية لمجموعة عقارية سعودية مدرجة أعدّت وفق المعايير الدولية للتقرير المالي المعتمدة في المملكة.</p>
        </div>
        <label class="rdoc-wording-label"><strong>صياغة قسم الرأي بحسب طبيعة الإطار</strong>
          <select id="reportdoc-wording">
            <option value="fair">إطار عرض عادل (Fair Presentation) — كالمعايير الدولية المعتمدة</option>
            <option value="compliance">إطار التزام (Compliance) — إطار مقرر لأغراض محددة</option>
          </select>
        </label>
        <p class="notice" id="reportdoc-wording-note" role="status"></p>
        <div class="rdoc-doc" role="document" aria-label="نموذج تقرير المراجع المستقل">
          <h3 class="rdoc-doctitle">تقرير المراجع المستقل</h3>
          ${sections.map(s => `
          <article class="rdoc-sec" id="reportdoc-sec-${s.n}">
            <h3><span class="rdoc-num">${s.n}</span> ${s.name} <span class="muted" dir="ltr">· ${s.en}</span></h3>
            <ul>${s.must.map(item => `<li>${item}</li>`).join("")}</ul>
            <p class="rdoc-ref" dir="ltr">${s.ref}</p>
          </article>`).join("")}
          <p class="rdoc-sign">التوقيع · اسم شريك الارتباط (للمنشآت المدرجة) · عنوان الممارسة · تاريخ التقرير — بترتيب ISA 700.46–49</p>
        </div>
        <details>
          <summary>أخطاء تجميع شائعة يلتقطها هذا النموذج</summary>
          <ul>
            <li>توجيه التقرير إلى إدارة المنشأة لأنها «العميل اليومي» — المخاطَب هو من عيّن المراجع.</li>
            <li>إدراج قسم المعلومات الأخرى بجانب رأي الامتناع — القسم يُحذف كاملًا عند الامتناع (انظر التفاعلات أدناه).</li>
            <li>كتابة مسؤوليات المراجع بصيغة توحي بضمان اكتشاف كل غش أو برأي في فاعلية الرقابة الداخلية — كلاهما خارج ما يقوله القسم.</li>
            <li>تأريخ التقرير قبل تاريخ اعتماد القوائم من ذوي السلطة — التاريخ لا يسبق اكتمال الأدلة وتحمل المسؤولية عن القوائم.</li>
            <li>ادعاء الالتزام بالمعايير الدولية للمراجعة في نموذج مقرر نظامًا حذف عناصر إلزامية — الادعاء مشروط ببقاء الحد الأدنى من العناصر.</li>
          </ul>
        </details>
        <p>المصدر الرسمي: ${api.source("دليل IAASB — نصوص ISA 700 وISA 705 وISA 720", handbook)}</p>
      </section>

      <section id="reportdoc-oi" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 720 (المعدّل) · داخل نموذج التقرير</p>
          <h2>قسم «المعلومات الأخرى» — نموذج القسم وتفاعله مع الرأي</h2>
          <p>القسم السابع في ترتيب التقرير، وهو أعلى فجوات الإبلاغ قيمة: المتدرب يعرف أن عليه «قراءة» التقرير السنوي، لكنه لا يستطيع أن يكتب القسم الذي يبلّغ به عن تلك القراءة. النموذج التالي يلخّص محتويات القسم الخمسة بصياغة الأكاديمية.</p>
        </div>
        <div class="rdoc-spec" aria-label="نموذج قسم المعلومات الأخرى">
          <h3>المعلومات الأخرى</h3>
          ${oiLines.map(([head, body]) => `<p><strong>${head}:</strong> ${body}</p>`).join("")}
        </div>
        <h3>كيف يتفاعل القسم مع نوع الرأي؟</h3>
        <p class="swipe-hint" aria-hidden="true">↔ مرّر أفقيًا لعرض الجدول كاملًا</p>
        <div class="table-wrap" tabindex="0" role="region" aria-label="تفاعل قسم المعلومات الأخرى مع الرأي">
          <table>
            <caption class="sr-only">تفاعل قسم المعلومات الأخرى مع الرأي</caption>
            <thead><tr><th scope="col">حالة الرأي</th><th scope="col">مصير قسم المعلومات الأخرى</th></tr></thead>
            <tbody>${oiInteractions.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <details>
          <summary>حدود القسم التي يجب ألا تُنسى</summary>
          <ul>
            <li>القراءة لا تصنع تأكيدًا: لا يعبّر القسم عن أي استنتاج تأكيد على المعلومات الأخرى، مهما بلغت دقة القراءة.</li>
            <li>تحريف جوهري غير مصحح وُصف في القسم لا يعدّل رأي القوائم بذاته؛ أما إذا كان أصل المشكلة في القوائم نفسها فالمسار هو ISA 450 ثم ISA 705، وإذا كان في فهم المراجع فالمسار مراجعة تقييم المخاطر وفق ISA 315.</li>
            <li>التحريف المكتشف بعد تاريخ التقرير له مسار مختلف: طلب التصحيح، والتحقق منه، وإبلاغ المكلفين بالحوكمة، والنظر في تعديل التقرير الموزع على المستخدمين — لا إعادة كتابة هذا القسم بأثر رجعي.</li>
          </ul>
        </details>
      </section>

      <section id="reportdoc-710" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 710 · المعلومات المقارنة</p>
          <h2>ترحيل الرأي المعدَّل إلى الفترة الحالية</h2>
          <p>رأي السنة الماضية لا يموت بانتهاء سنتها. عند عرض أرقام مقابلة (Corresponding Figures) يكون الرأي على قوائم الفترة الحالية وحدها، لكن تعديلًا سابقًا لم يُحسم يفرض نفسه على تقرير اليوم إذا بقي أثره. القاعدة الحاكمة: اسأل أين يقع الأثر الباقي — في أرقام اليوم، أم في المقارنة وحدها، أم زال أصلًا؟</p>
        </div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="سيناريوهات ترحيل الرأي المعدل">
          <table>
            <caption class="sr-only">سيناريوهات ترحيل الرأي المعدل</caption>
            <thead><tr><th scope="col">الحالة</th><th scope="col">معالجة تقرير الفترة الحالية</th></tr></thead>
            <tbody>${carryRows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <p>جرّب القرار بنفسك في ${api.link("calculators", "محاكاة ترحيل الرأي عبر الفترات", "calc-opinion-carry")} ضمن المحاكيات والحاسبات.</p>
        <details>
          <summary>تنبيه الصيغتين: أرقام مقابلة مقابل قوائم مقارنة</summary>
          <p>في صيغة «القوائم المالية المقارنة» (Comparative Financial Statements) يبدي المراجع رأيًا على كل فترة معروضة، فيجوز أن تختلف نتيجة فترة عن أخرى، ويُفصح بفقرة أمر آخر إذا تغيّر استنتاج الفترة السابقة عما أُبلغ به أصلًا. أما صيغة الأرقام المقابلة المعتمدة في المملكة فالرأي واحد على الفترة الحالية، والأرقام المقابلة جزء لا يتجزأ منها دون رأي منفصل عليها.</p>
        </details>
      </section>

      <section id="reportdoc-isre" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISRE 2410 · فحص المعلومات المالية الأولية</p>
          <h2>تقرير الفحص والاستنتاجات المعدَّلة — بمنطق الفحص لا بمنطق المراجعة</h2>
          <p>شركات التطوير العقاري المدرجة في المملكة تنشر معلومات أولية وفق IAS 34 يفحصها مراجعها بموجب ISRE 2410. الخطأ الأشهر عند المتدرب: استيراد خريطة ISA 705 كما هي إلى تقرير الفحص. الفحص ينتج <strong>استنتاجًا</strong> بصيغة سلبية («لم يلفت انتباهنا ما يجعلنا نعتقد أن…»)، لا رأيًا — وخريطة تعديله لها مفاصل مختلفة.</p>
        </div>
        <h3>عناصر تقرير الفحص</h3>
        <ul>
          <li>عنوان يوضح أنه تقرير فحص لمراجع مستقل، ومخاطَب بحسب ظروف الارتباط.</li>
          <li>مقدمة تحدد المعلومات الأولية المفحوصة والفترة، وتبيّن أن الإدارة مسؤولة عن إعدادها وعرضها وفق IAS 34 المعتمد.</li>
          <li>فقرة نطاق: الفحص أُجري وفق ISRE 2410، ويتكون أساسًا من الاستفسار والتحليل، وهو أضيق جوهريًا من مراجعة وفق معايير المراجعة، ولا يمكّن من الاطلاع على كل ما قد يُكتشف في مراجعة — ولذلك لا يُبدى رأي مراجعة.</li>
          <li>فقرة الاستنتاج بصيغته السلبية، ثم التاريخ وعنوان المراجع وتوقيعه. لا يُؤرَّخ التقرير قبل حصول المراجع على ما يكفي لاستنتاجه، بما فيه إقرارات الإدارة.</li>
        </ul>
        <h3>الاستنتاجات المعدَّلة في الفحص</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="الاستنتاجات المعدلة في فحص ISRE 2410">
          <table>
            <caption class="sr-only">الاستنتاجات المعدلة في فحص ISRE 2410</caption>
            <thead><tr><th scope="col">المسألة</th><th scope="col">المعالجة في تقرير الفحص</th></tr></thead>
            <tbody>${reviewRows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <p class="notice"><strong>الفخ الذي يجب تجنّبه:</strong> في مراجعة ISA 705 يقود قصور الأدلة الواسع إلى «الامتناع عن إبداء الرأي». في فحص ISRE 2410 لا يوجد امتناع آلي عن الاستنتاج كخانة في مصفوفة على نمط ISA 705؛ القاعدة عدم الإصدار/الانسحاب والتواصل، والاستثناء الوحيد: إذا أوجب القانون أو النظام إصدار تقرير رغم تعذّر إكمال الفحص، يمتنع المراجع عن الاستنتاج ويبيّن السبب (ISRE 2410.52). جرّب ذلك في ${api.link("calculators", "محاكاة الاستنتاج المعدَّل في الفحص", "calc-review-conclusion")}.</p>
      </section>

      <section id="reportdoc-types" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 705 · تعديلات الرأي</p>
          <h2>أنواع التقرير — الأنواع الأربعة ومصفوفة القرار ونماذجها</h2>
          <p>نوع الرأي ليس اختيارًا بلاغيًا؛ هو ناتج سؤالين متتاليين: ما طبيعة الأمر (تحريف مثبت في القوائم، أم تعذّر الحصول على أدلة كافية وملائمة)؟ وما مداه (جوهري فقط، أم جوهري ومنتشر)؟ «الانتشار» (الشمولية) وفق ISA 705.5(أ) يعني أن الأثر غير محصور في عناصر أو حسابات محددة، أو أنه — وإن كان محصورًا — يمثّل نسبة جوهرية من القوائم، أو أن الإفصاح المعيب أساسي لفهم المستخدمين. النماذج التالية تعليمية من إعداد الأكاديمية على غرار بنية التقارير الإيضاحية للمعايير: فقرة الرأي وأساس الرأي مكتوبتان كاملتين لكل نوع، وبقية الأقسام بالإحالة إلى <a href="#reportdoc/reportdoc-model">نموذج ISA 700 الكامل أعلاه</a> فلا يُكرَّر النموذج غير المعدَّل هنا.</p>
        </div>
        <h3>مصفوفة قرار ISA 705</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="مصفوفة قرار نوع الرأي وفق ISA 705">
          <table>
            <caption class="sr-only">مصفوفة قرار نوع الرأي: طبيعة الأمر ومداه</caption>
            <thead><tr><th scope="col">طبيعة الأمر</th><th scope="col">المدى</th><th scope="col">نوع الرأي</th></tr></thead>
            <tbody>${matrixRows.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <p class="muted">خارج المصفوفة: لا تحريف جوهري ولا قصور في الأدلة = رأي غير معدَّل (ISA 700). وقبل أي تعديل بسبب تحريف، تُراكَم التحريفات وتُقيَّم وفق ISA 450 ويُطلب تصحيحها؛ فالتعديل قرار على تحريف بقي غير مصحح بعد استنفاد التواصل مع الإدارة والمكلفين بالحوكمة.</p>
        ${opinionTypes.map(t => `
        <article class="stack" id="reportdoc-type-${t.id}">
          <h3>${t.name} <span class="muted" dir="ltr">· ${t.en}</span></h3>
          <p><strong>متى يصدر؟</strong> ${t.when}</p>
          <div class="rdoc-spec" aria-label="نموذج تقرير تعليمي — ${t.name}">
            <p class="rdoc-doctitle">تقرير المراجع المستقل</p>
            <p><strong>إلى:</strong> مساهمي مجموعة مداد العقارية (شركة مساهمة سعودية مدرجة) — المخاطَب كما في نموذج ISA 700 أعلاه.</p>
            <p><strong>${t.id === "disclaimer" ? "الامتناع عن إبداء الرأي" : "رأي المراجع"}:</strong> ${t.opinion}</p>
            <p><strong>${t.id === "unmodified" ? "أساس الرأي" : t.id === "qualified" ? "أساس الرأي المتحفظ" : t.id === "adverse" ? "أساس الرأي العكسي" : "أساس الامتناع عن إبداء الرأي"}:</strong> ${t.basis}</p>
            <p><strong>بقية الأقسام:</strong> ${t.rest}</p>
            <p class="rdoc-sign">التوقيع · اسم شريك الارتباط · عنوان الممارسة · تاريخ التقرير — كما في نموذج ISA 700</p>
          </div>
          <p class="rdoc-ref" dir="ltr">${t.ref}</p>
        </article>`).join("")}
        <p class="notice"><strong>لا تخلط بين تقريرين:</strong> ما سبق يخص <strong>رأي مراجعة</strong> على قوائم سنوية وفق ISA 705. أما فحص المعلومات الأولية وفق ISRE 2410 فينتج <strong>استنتاجًا</strong> بصيغة سلبية له خريطة تعديل مختلفة — متحفظ ومعاكس، وبدون امتناع آلي عن الاستنتاج — وقد عولج في <a href="#reportdoc/reportdoc-isre">قسم استنتاجات الفحص أعلاه</a>. صيغة «لا نبدي رأيًا» في الامتناع هنا لا تشبه «لم يلفت انتباهنا» في الفحص: الأولى غياب أي تأكيد لتعذّر الأدلة، والثانية تأكيد سلبي بعد فحص مكتمل.</p>
        <p>المصدر الرسمي: ${api.source("دليل IAASB — نصوص ISA 705 وISA 706 وISA 701", handbook)}</p>
      </section>

      <section id="reportdoc-anatomy" class="panel stack" tabindex="-1">
        <div class="section-head">
          <p class="eyebrow">ISA 700 و701 و706 و720 و570 · تشريح المستند</p>
          <h2>تشريح التقرير: فقرة فقرة</h2>
          <p>لكل عنصر في التقرير وظيفة وشرط ظهور وموضع. المعيار لا يثبّت ترتيب كل العناصر؛ الإلزامي منه موضعان فقط: أن يتصدّر الرأي متنَ التقرير، وأن يليه أساس الرأي مباشرة (ISA 700.23 و28). أما الخريطة التالية فهي ترتيب التقارير الإيضاحية للمعيار، وهي ما تتبعه الممارسة المعتمدة في المملكة.</p>
        </div>
        <h3>خريطة الترتيب — تسلسل أقسام التقرير</h3>
        <ol class="rdoc-order">
          ${orderMap.map(item => { const [n,...rest] = item.split(" — "); return `<li><span><strong>${n}</strong>${rest.length ? " — " + rest.join(" — ") : ""}</span></li>`; }).join("")}
        </ol>
        <h3>العناصر عنصرًا عنصرًا</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="تشريح عناصر تقرير المراجع">
          <table class="rdoc-wide-table">
            <caption class="sr-only">تشريح عناصر تقرير المراجع: ما هي ومتى تظهر ومكانها ومرجعها</caption>
            <thead><tr><th scope="col">العنصر</th><th scope="col">ما هي ومتى تظهر</th><th scope="col">مكانها في الترتيب</th><th scope="col">المرجع</th></tr></thead>
            <tbody>${anatomyRows.map(([a, b, c, d]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td><td dir="ltr">${d}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <h3>التمييز الحاسم: KAM مقابل لفت الانتباه مقابل أمر آخر</h3>
        <div class="table-wrap" tabindex="0" role="region" aria-label="التمييز بين أمور المراجعة الرئيسية ولفت الانتباه وأمر آخر">
          <table class="rdoc-wide-table">
            <caption class="sr-only">التمييز بين أمور المراجعة الرئيسية وفقرة لفت الانتباه وفقرة أمر آخر</caption>
            <thead><tr><th scope="col">وجه المقارنة</th><th scope="col">الأمور الرئيسية للمراجعة (KAM)</th><th scope="col">لفت الانتباه (EOM)</th><th scope="col">أمر آخر (OM)</th></tr></thead>
            <tbody>${distinctionRows.map(([a, b, c, d]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td><td>${d}</td></tr>`).join("")}</tbody>
          </table>
        </div>
        <details>
          <summary>قاعدة تجمع الثلاثة</summary>
          <p>لا واحدة من الثلاثة تعدّل الرأي بذاتها: KAM وصف لأهم ما شغل المراجعة، ولفت الانتباه إشارة إلى إفصاح قائم في القوائم، وأمر آخر سياق يتصل بالمراجعة أو التقرير لا بالقوائم. فإذا وجدت نفسك تكتب إحداها لأن القوائم محرّفة أو الأدلة ناقصة، فقد أخطأت القسم: مكان ذلك هو أساس الرأي المعدَّل وفق ISA 705، وترتيبك المهني يبدأ دائمًا من سؤال التعديل قبل سؤال الإبراز.</p>
        </details>
        <p>المصدر الرسمي: ${api.source("دليل IAASB — نصوص ISA 700 وISA 701 وISA 706", handbook)}</p>
      </section>`;
  }

  function render(root, api) {
    root.innerHTML = template(api);
    const select = root.querySelector("#reportdoc-wording");
    const note = root.querySelector("#reportdoc-wording-note");
    const notes = {
      fair: "إطار عرض عادل: صيغة الرأي الموجزة — أُعدّت القوائم «وتعرض بصورة عادلة، من جميع الجوانب الجوهرية» المركز المالي والأداء والتدفقات وفق الإطار المحدد. الاعتراف بأن الإطار إطار عرض عادل يكون صريحًا أو ضمنيًا في صياغته. ISA 700.25.",
      compliance: "إطار التزام: صيغة الرأي الموجزة — أُعدّت القوائم «من جميع الجوانب الجوهرية، وفقًا» للإطار المحدد، دون ادعاء العرض العادل. اختيار الصيغة يتبع طبيعة الإطار لا تفضيل المراجع. ISA 700.26."
    };
    const update = () => { note.textContent = notes[select.value] || notes.fair; };
    select.addEventListener("change", update);
    update();
  }

  Academy.register({
    id:"reportdoc", label:"التقرير كمستند", title:"تقرير المراجع كمستند — ISA 700 وISA 720 وISA 710 وISRE 2410",
    description:"نموذج تقرير المراجع المستقل كاملًا بأقسامه الرسمية، وقسم المعلومات الأخرى، وترحيل الرأي المعدّل، واستنتاجات فحص المعلومات الأولية.",
    keywords:"ISA 700 ISA 705 ISA 710 ISA 720 ISRE 2410 تقرير المراجع المستقل مسؤوليات الإدارة مسؤوليات المراجع المعلومات الأخرى ترحيل الرأي استنتاج الفحص الاستنتاج تقرير فحص أولي",
    render,
    links:[
      {title:"نموذج تقرير ISA 700 الكامل", text:"الأقسام الأحد عشر بترتيب التقارير الإيضاحية وما يجب أن يتضمنه كل قسم", tag:"ISA 700", anchor:"reportdoc-model"},
      {title:"قسم المعلومات الأخرى ISA 720", text:"المحتويات الخمسة للقسم وتفاعله مع الرأي المتحفظ والمعاكس والامتناع", tag:"ISA 720", anchor:"reportdoc-oi"},
      {title:"ترحيل الرأي المعدّل ISA 710", text:"أثر التعديل السابق في أرقام اليوم أو في المقارنة وحدها، والمراجع السابق والفترة غير المراجعة", tag:"ISA 710", anchor:"reportdoc-710"},
      {title:"استنتاجات الفحص المعدَّلة ISRE 2410", text:"استنتاج متحفظ ومعاكس في الفحص، ولماذا لا تُستعار خريطة ISA 705", tag:"ISRE 2410", anchor:"reportdoc-isre"},
      {title:"أنواع التقرير ISA 705", text:"مصفوفة القرار: تحريف أو قصور أدلة × جوهري أو منتشر، ونموذج كامل لكل نوع: غير معدّل ومتحفظ وعكسي وامتناع", tag:"ISA 705", anchor:"reportdoc-types"},
      {title:"تشريح التقرير فقرة فقرة", text:"خريطة ترتيب الأقسام، وكل عنصر: ما هو ومتى يظهر ومكانه ومرجعه، والتمييز بين KAM ولفت الانتباه وأمر آخر", tag:"ISA 700 · 706", anchor:"reportdoc-anatomy"}
    ],
    questions:[
      {id:"reportdoc-order",topic:"ISA 700",difficulty:1,prompt:"ما أول قسم يظهر في متن تقرير المراجع المستقل بعد العنوان والمخاطَب؟",choices:["أساس الرأي","رأي المراجع","مسؤوليات الإدارة"],answer:1,feedback:"قسم الرأي يتصدر متن التقرير، ويليه مباشرة قسم أساس الرأي.",ref:"ISA 700.23 و28"},
      {id:"reportdoc-addressee",topic:"ISA 700",difficulty:2,prompt:"إلى من يُوجَّه تقرير المراجع افتراضيًا؟",choices:["إلى إدارة المنشأة لأنها تعدّ القوائم","إلى من عيّن المراجع — المساهمون أو المكلفون بالحوكمة بحسب ظروف الارتباط","إلى الجهة الرقابية دائمًا"],answer:1,feedback:"المخاطَب يحدد بحسب ظروف الارتباط ومن قام بالتعيين، ولا يُفترض أنه الإدارة.",ref:"ISA 700.22"},
      {id:"reportdoc-responsibilities",topic:"ISA 700",difficulty:2,prompt:"أي بيان ينتمي إلى قسم مسؤوليات المراجع؟",choices:["المراجع يضمن اكتشاف جميع حالات الغش","التأكيد المعقول مستوى عالٍ من التأكيد لكنه ليس ضمانًا باكتشاف كل تحريف جوهري دائمًا","المراجع يبدي رأيًا في فاعلية الرقابة الداخلية ضمن تقرير القوائم"],answer:1,feedback:"قسم مسؤوليات المراجع يصف الأهداف وحدود التأكيد المعقول، وينفي صراحةً أن يكون الفهم للرقابة الداخلية لغرض إبداء رأي في فاعليتها.",ref:"ISA 700.37–40"},
      {id:"reportdoc-oi-disclaimer",topic:"ISA 720",difficulty:3,prompt:"أبدى المراجع رأي امتناع على القوائم. ما مصير قسم المعلومات الأخرى في التقرير؟",choices:["يظهر مع وصف تحريفات المعلومات الأخرى","يظهر بصيغته الاعتيادية","يُحذف القسم من التقرير بالكامل"],answer:2,feedback:"عند الامتناع عن إبداء الرأي لا يُدرج قسم المعلومات الأخرى؛ وصفه بجانب الامتناع قد يوحي بتأكيد لم يُقدَّم.",ref:"ISA 720 · قسم المعلومات الأخرى في تقرير المراجع"},
      {id:"reportdoc-carry",topic:"ISA 710",difficulty:3,prompt:"تعديل في رأي السنة السابقة لم يُحسم، وأثره الباقي يمسّ أرقام الفترة الحالية والمقابلة معًا. إلى ماذا يشير أساس تعديل رأي الفترة الحالية؟",choices:["إلى الأرقام المقابلة وحدها","إلى أرقام الفترة الحالية والأرقام المقابلة معًا","لا يشير إلى أي أرقام لأن المسألة قديمة"],answer:1,feedback:"مدى الإشارة في أساس التعديل يتبع موضع الأثر الباقي: كلتا مجموعتي الأرقام هنا متأثرة.",ref:"ISA 710 · الأرقام المقابلة"},
      {id:"reportdoc-isre-scope",topic:"ISRE 2410",difficulty:3,prompt:"في فحص معلومات أولية، فرضت الإدارة قيد نطاق واسع الانتشار يمنع إكمال الفحص. ما المعالجة الصحيحة؟",choices:["إصدار امتناع عن الاستنتاج بنفس منطق ISA 705","لا يوجد امتناع آلي عن الاستنتاج؛ ينظر المراجع في عدم إصدار التقرير أو الانسحاب مع التواصل مع المكلفين بالحوكمة","إصدار استنتاج معاكس"],answer:1,feedback:"ISRE 2410 لا يستعير خريطة ISA 705؛ القيد الذي يمنع إكمال الفحص قراره عدم الإصدار/الانسحاب لا مجرد عنوان استنتاج — إلا إذا أوجب القانون إصدار تقرير، فيُمتنع عن الاستنتاج مع بيان السبب (ISRE 2410.52).",ref:"ISRE 2410 · الاستنتاجات المعدلة وقيود النطاق"},
      {id:"reportdoc-isa402-noref",topic:"ISA 402",difficulty:2,prompt:"اعتمد مراجع المنشأة المستخدمة على تقرير مراجع خدمة (نوع ثانٍ) وأصدر رأيًا غير معدّل. هل يذكر تقريره عمل مراجع الخدمة؟",choices:["نعم — يشير التقرير إلى عمل مراجع الخدمة، لأن الإشارة توزع المسؤولية بين مراجع المنشأة المستخدمة ومراجع الخدمة عن الضوابط ذات الصلة","لا يُشار إلى عمل مراجع الخدمة في تقرير ذي رأي غير معدّل إلا إذا أوجب ذلك قانون أو نظام، مع بيان أن الإشارة لا تُنقص مسؤولية مراجع المنشأة المستخدمة","يُذكر اسم مراجع الخدمة ومكتبه فقط في التقرير دون وصف العمل الذي أداه، ليعلم المستخدمون أن مراجعًا آخر شارك في الارتباط"],answer:1,feedback:"ISA 402.21–22: الإشارة قد توحي بتقاسم مسؤولية لا وجود له؛ فإن أوجبها قانون أو نظام نُص على عدم الإنقاص (وقد يحتاج المراجع حينها إلى موافقة مراجع الخدمة قبل الإشارة — ISA 402.A43)، وكذلك عند الإشارة لتوضيح رأي معدّل: فهي غير ممنوعة، ويُنص على عدم الإنقاص، وقد يحتاج المراجع إلى موافقة مراجع الخدمة قبل الإشارة (ISA 402.A44).",ref:"ISA 402.21–22"}
    ]
  });
})();
