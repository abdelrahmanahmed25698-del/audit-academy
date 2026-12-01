(() => {
  'use strict';
  // أدلة مهنية مختارة — روابط رسمية جرى التحقق من عملها بفتحها عند بناء هذه النسخة (30 نوفمبر 2026).
  // الوصول يختلف من مصدر لآخر: كل بطاقة تحمل شارة وصول صريحة (مجاني / تسجيل مجاني / مدفوع).
  // لا يُعاد نشر أي نص معيار هنا؛ الروابط تنقل القارئ إلى المصدر الرسمي فقط.
  const groups = [
    ['pl-standards', 'النصوص الرسمية وجهات إصدارها', 'النص الرسمي من جهة الإصدار أو الاعتماد — المرجع المعتمد عند أي اختلاف.'],
    ['pl-books', 'كتاب مفتوح', 'كتاب جامعي برخصة مفتوحة، مجاني القراءة والتنزيل، لبناء الأساس أو سد فجوة سريعة.'],
    ['pl-guides', 'أدلة تطبيق ونماذج قوائم', 'إرشادات تطبيق ونماذج قوائم مالية توضيحية من مكاتب عالمية وجهات تنظيمية — شرحٌ وتطبيق، وليست نصًّا ملزمًا.'],
    ['pl-cpd', 'تطوير مهني', 'مقالات فنية وبوابات معرفة مجانية تُبقيك على اطّلاع بين الارتباطات وتدعم ساعات التطوير المهني.']
  ];
  // [groupId, publisher, title, version/note, benefit (one line), url, linkLabel]
  const resources = [
    ['pl-standards', 'IAASB · IFAC', 'فهرس معايير وإصدارات IAASB', 'يُحدّث باستمرار', 'بوابة واحدة لكل إصدار سارٍ أو جديد: ابحث برقم المعيار لتصل إلى نصه ومواد دعمه وتاريخ سريانه.', 'https://www.iaasb.org/standards-pronouncements', 'فتح الفهرس', 'مجاني'],
    ['pl-standards', 'SOCPA', 'معايير المراجعة المعتمدة في السعودية', 'الطبعة العربية 2026 · أبريل 2026 (ترجمة طبعة IAASB لعام 2025)', 'الهيئة السعودية للمراجعين والمحاسبين (SOCPA — Saudi Organization for Chartered and Professional Accountants): النص العربي المعتمد لمعايير ISA وISQM وISRE وISAE وISSA وISRS مع قرار اعتماد كل معيار — مرجعك الأول للتطبيق داخل المملكة.', 'https://socpa.org.sa/Socpa/Professional-standards/Auditing-Standards/2002.aspx', 'فتح فهرس الهيئة', 'مجاني'],
    ['pl-standards', 'SOCPA', 'المعايير المحاسبية المعتمدة في السعودية', 'وثيقة الاعتماد الرسمية من الهيئة · PDF', 'النصوص العربية المعتمدة لمعايير التقرير المالي مع التعديلات المحلية لكل معيار كما اعتمدتها الهيئة.', 'https://www.socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf', 'فتح وثيقة الاعتماد', 'مجاني — PDF رسمي منشور علنًا'],
    ['pl-standards', 'IFRS Foundation', 'قائمة معايير IFRS الرسمية', 'تسجيل مجاني للوصول الأساسي', 'قائمة المؤسسة الرسمية بكل معيار صادر وصفحة كل معيار وتعديلاته — نقطة البداية قبل قراءة أي نص معيار.', 'https://www.ifrs.org/issued-standards/list-of-standards/', 'فتح القائمة', 'تسجيل مجاني'],
    ['pl-standards', 'IESBA · IFAC', 'مدونة الأخلاقيات الدولية — صفحة المدونة الرسمية', 'الصفحة الرسمية للمدونة وإصداراتها', 'نقطة البداية المجانية من IESBA: تعريف بالمدونة وأقسامها وإصداراتها الحالية قبل شراء الدليل الكامل.', 'https://www.ethicsboard.org/iesba-code', 'فتح صفحة المدونة', 'مجاني'],
    ['pl-books', 'OpenStax · Rice University', 'Principles of Accounting — Volume 1: Financial Accounting', 'رخصة مفتوحة CC BY-NC-SA · PDF مجاني', 'كتاب جامعي كامل في المحاسبة المالية من القيد المزدوج إلى القوائم — مرجع سريع عند مراجعة أساس محاسبي.', 'https://openstax.org/details/books/principles-financial-accounting', 'فتح الكتاب', 'مجاني'],
    ['pl-guides', 'IAASB · IFAC', 'مواد دعم تطبيق IAASB — أدلة التنفيذ الأولى', 'أدلة ومواد دعم رسمية من جهة الإصدار', 'أدلة التطبيق الأول لـISQM 1 وISQM 2 وISA 220 (المُحدَّث) ومواد دعم تطبيق ISA وISSA — إرشاد عملي مجاني من IAASB نفسه، لا يحل محل نص المعيار.', 'https://www.iaasb.org/support-resources?keyword=&language=399&media_type=All&page=4', 'فتح مواد الدعم', 'مجاني'],
    ['pl-guides', 'IFRS Foundation', 'IFRS 18 — العرض والإفصاح في القوائم المالية', 'سارٍ للفترات التي تبدأ في أو بعد 1 يناير 2027', 'صفحة المعيار الرسمية ومواد تطبيقه: المجاميع الفرعية الجديدة ومقاييس الأداء المحددة من الإدارة ومبادئ التجميع والتفصيل.', 'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-18-presentation-and-disclosure-in-financial-statements/', 'فتح صفحة المعيار', 'مجاني'],
    ['pl-guides', 'Deloitte · IAS Plus', 'IAS Plus — بوابة IFRS العالمية', 'أخبار وتحديثات يومية', 'أسرع طريقة لمتابعة قرارات لجنة التفسيرات ومشاريع IASB وISSB، مع ملخص منظم لكل معيار وتفسير وقوائم iGAAP التوضيحية.', 'https://www.iasplus.com/en', 'فتح البوابة', 'مجاني — بعض المحتوى بتسجيل'],
    ['pl-guides', 'Deloitte · IAS Plus', 'قوائم مالية توضيحية IFRS — التطبيق الأول لـIFRS 18', 'قوائم شركة افتراضية · PDF مباشر', 'قوائم International GAAP Holdings التوضيحية التي تُظهر التطبيق الأول لـIFRS 18: المجاميع الفرعية الجديدة وبنية قائمة الربح أو الخسارة — نموذج عملي عند مراجعة أول تطبيق لدى عميل.', 'https://iasplus.com/content/bbd2d28a-52b6-4dd4-b118-d91b32d6543b', 'فتح القوائم التوضيحية (PDF)', 'مجاني'],
    ['pl-guides', 'PwC', 'PwC — تقارير IFRS ومنصة Viewpoint', 'أدلة ودليل محاسبة محدّث', 'صفحة PwC الرسمية لموارد IFRS: القوائم التوضيحية (Illustrative IFRS Financial Statements) وحلقات IFRS Talks مجانًا؛ أما دليل المحاسبة الكامل (Manual of Accounting) فعبر Viewpoint باشتراك.', 'https://www.pwc.com/gx/en/services/audit-assurance/ifrs-reporting.html', 'فتح صفحة الموارد', 'تسجيل مجاني جزئي — الأدلة الكاملة باشتراك مدفوع'],
    ['pl-guides', 'EY', 'EY — الموارد الفنية لـIFRS', 'يشمل International GAAP وقوائم فحص الإفصاح', 'إرشادات EY الفنية مصنفة بالموضوع (إيراد، عقود إيجار، أدوات مالية، عرض) مع قوائم فحص محاسبية وقوائم Good Group (International) التوضيحية السنوية.', 'https://www.ey.com/en_gl/technical/ifrs-technical-resources', 'فتح صفحة الموارد', 'مجاني — بعض الأدلة بتسجيل'],
    ['pl-guides', 'KPMG', 'KPMG — معهد التقارير المؤسسية العالمي', 'بوابة kpmg.com/ifrs الرسمية', 'موارد KPMG في التقرير المالي والاستدامة: نشرة IFRS News وأدلة القوائم السنوية التوضيحية (Illustrative disclosures) مجانًا؛ الدليل الكامل Insights into IFRS باشتراك.', 'https://kpmg.com/ifrs', 'فتح البوابة', 'تسجيل مجاني جزئي — الأدلة الكاملة باشتراك مدفوع'],
    ['pl-guides', 'PwC', 'قوائم مالية موحدة توضيحية IFRS — VALUE IFRS Plc', 'قوائم سنوية توضيحية · PDF مباشر', 'قوائم VALUE IFRS Plc الموحدة التوضيحية الكاملة مع تعليق PwC على الإفصاحات — نموذج عملي لبنية القوائم والإيضاحات.', 'https://www.pwc.ch/en/publications/2020/Illustrative%20IFRS%20consolidated%20financial%20statements%20for%202020%20year%20ends.pdf', 'فتح القوائم التوضيحية (PDF)', 'مجاني'],
    ['pl-guides', 'EY', 'قوائم Good Group (International) التوضيحية — IFRS 18', 'قوائم توضيحية لسنة تنتهي في 31 ديسمبر 2026 — تحقّق من تاريخ نشر النسخة على موقع EY قبل الاعتماد عليها؛ الرابط مؤرخ 9 ديسمبر 2026', 'قوائم Good Group (International) Limited التوضيحية وفق IFRS 18 من International GAAP لدى EY — مرجع مباشر لعرض قائمة الربح أو الخسارة الجديد.', 'https://www.ey.com/content/dam/ey-unified-site/ey-com/en-gl/technical/ifrs-technical-resources/documents/ey-gl-good-group-ifrs-18-december-09-2026.pdf', 'فتح القوائم التوضيحية (PDF)', 'مجاني'],
    ['pl-guides', 'KPMG', 'إفصاحات توضيحية — التطبيق الأول لـIFRS 18', 'دليل القوائم المالية السنوية · أكتوبر 2026 · PDF مباشر', 'دليل KPMG للإفصاحات التوضيحية عند التطبيق الأول لـIFRS 18: قوائم مجموعة افتراضية متعددة الجنسيات تطبق المعيار مبكرًا.', 'https://assets.kpmg.com/content/dam/kpmgsites/xx/pdf/ifrg/2026/isg-2026-ifs-ifrs18.pdf', 'فتح الإفصاحات التوضيحية (PDF)', 'مجاني'],
    ['pl-guides', 'هيئة السوق المالية CMA', 'هيئة السوق المالية CMA — الموقع الرسمي واللوائح', 'جهة تنظيمية سعودية · يُحدّث باستمرار', 'المرجع الرسمي للوائح حوكمة الشركات المدرجة وقواعد الطرح والالتزامات المستمرة — أساس فحص التزام العميل المدرج بمتطلبات الإفصاح والحوكمة.', 'https://cma.gov.sa', 'فتح موقع الهيئة', 'مجاني'],
    ['pl-guides', 'البنك المركزي السعودي SAMA', 'البنك المركزي السعودي SAMA — الموقع الرسمي', 'جهة تنظيمية سعودية · يُحدّث باستمرار', 'المرجع الرسمي لأنظمة وتعليمات الرقابة على البنوك وشركات التمويل — ضروري عند مراجعة عملاء القطاع المالي.', 'https://www.sama.gov.sa', 'فتح موقع البنك المركزي', 'مجاني'],
    ['pl-guides', 'هيئة التأمين', 'هيئة التأمين — الموقع الرسمي', 'جهة تنظيمية سعودية · يُحدّث باستمرار', 'الجهة التنظيمية المختصة بقطاع التأمين منذ 23 نوفمبر 2023 — المرجع الرسمي لأنظمة وتعليمات الرقابة على شركات التأمين، ضروري عند مراجعة عملاء التأمين.', 'https://www.ia.gov.sa', 'فتح موقع هيئة التأمين', 'مجاني'],
    ['pl-guides', 'ZATCA', 'هيئة الزكاة والضريبة والجمارك — الفوترة الإلكترونية (فاتورة)', 'متطلبات المرحلتين والمواصفات الفنية', 'جهة تنظيمية سعودية — المرجع الرسمي لمتطلبات الفوترة الإلكترونية ومواصفاتها — أساس فحصك لالتزام العميل وضوابط نظامه المحاسبي.', 'https://zatca.gov.sa/ar/E-Invoicing/Pages/default.aspx', 'فتح صفحة فاتورة', 'مجاني'],
    ['pl-cpd', 'ACCA', 'ACCA — بحث الموارد الفنية للأعضاء والممارسين', 'بحث مجاني في مكتبة ACCA الفنية', 'ابحث في الإرشادات الفنية والحقائق العملية (Factsheets) حول المعايير والأخلاقيات والممارسة المهنية.', 'https://www.accaglobal.com/gb/en/technical-activities/technical-resources-search.html', 'فتح البحث الفني', 'مجاني'],
    ['pl-cpd', 'IFAC', 'IFAC — بوابة المعرفة (Knowledge Gateway)', 'مقالات وموارد مجانية', 'موارد الاتحاد الدولي للمحاسبين في المراجعة والتأكيد والأخلاقيات ودعم المكاتب الصغيرة والمتوسطة (SMP) وتطبيق إدارة الجودة.', 'https://www.ifac.org/knowledge-gateway', 'فتح البوابة', 'مجاني'],
  ];
  Academy.register({
    id: 'prolibrary',
    title: 'أدلة مهنية مختارة',
    label: 'أدلة مهنية مختارة',
    description: 'مصادر رسمية مختارة للمراجع الخارجي: نصوص المعايير من جهات إصدارها، وكتب مفتوحة، وأدلة تطبيق، وموارد تطوير مهني — أغلبها مجاني أو بتسجيل مجاني، والمدفوع منها مميَّز بوسم وصول واضح على بطاقته.',
    keywords: 'مكتبة مهنية مصادر رسمية IAASB IFRS Foundation SOCPA سوكبا OpenStax Deloitte IAS Plus iGAAP PwC Viewpoint EY KPMG ACCA IFAC ZATCA فاتورة IESBA روابط خارجية',
    links: [...groups.map(([anchor, title, text]) => ({ title, text, anchor, tag: 'reference' })), ...resources.map((r, i) => ({ title: r[2], text: r[1] + ' · ' + r[4], anchor: 'pl-res-' + i, tag: 'reference' }))],
    render(root, api) {
      const e = api.escape;
      let active = 'all';
      const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065f]/g,'').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ـ/g,'').replace(/ٱ/g,'ا').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).trim();
      let query='', access='all';
      const card = (r) => { const [g, pub, t, v, d, u, b, a] = r; return `<article class="ref-card" id="pl-res-${resources.indexOf(r)}" data-pl-group="${g}"><small><bdi dir="ltr" lang="en">${e(pub)}</bdi> · ${e(v)}${a ? ` · <span class="pill">الوصول: ${e(a)}</span>` : ''}</small><h3 dir="auto" lang="en">${e(t)}</h3><p>${e(d)}</p><div class="actions">${api.source(b, u)}</div></article>`; };
      function draw() {
        root.querySelectorAll('[data-pl-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plFilter === active)));
        root.querySelectorAll('[data-pl-access]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plAccess === access)));
        const terms = norm(query).split(/\s+/).filter(Boolean);
        const accOk = a => access === 'all' || (access === 'free' && /^مجاني/.test(a || '')) || (access === 'reg' && /تسجيل/.test(a || '')) || (access === 'paid' && /مدفوع|اشتراك/.test(a || ''));
        let visible = 0;
        for (const c of root.querySelectorAll('.ref-card')) {
          const r = resources.find(x => x[2] === c.querySelector('h3').textContent);
          const ok = r && accOk(r[7]) && terms.every(t => norm(r[1] + ' ' + r[2] + ' ' + r[4]).includes(t));
          c.hidden = !ok; if (ok) visible++;
        }
        for (const sec of root.querySelectorAll('[data-pl-section]')) {
          const anyVisible = [...sec.querySelectorAll('.ref-card')].some(c => !c.hidden);
          sec.hidden = !(active === 'all' || sec.dataset.plSection === active) || !anyVisible;
        }
        const n = visible;
        root.querySelector('[data-pl-status]').textContent = (n === 1 ? 'مصدر واحد' : n === 2 ? 'مصدران' : n >= 3 && n <= 10 ? n + ' مصادر' : n + ' مصدرًا') + ' · الوصول يختلف بحسب شارة كل بطاقة (مجاني / تسجيل مجاني / مدفوع) · آخر تحقق من الروابط عند بناء هذه النسخة: 30 نوفمبر 2026';
      }
      root.innerHTML = `
        <div class="stack">
          <section class="panel stack">
            <div class="section-head"><h2>كيف تستخدم هذه المكتبة؟</h2></div>
            <p>ابدأ دائمًا من <strong>النص الرسمي</strong>: طبعة SOCPA العربية للعمل داخل المملكة، ونص IAASB أو IFRS Foundation الأصلي عند الحاجة إلى الأصل الإنجليزي. أدلة المكاتب العالمية والملخصات تشرح وتطبّق، لكنها لا تحل محل نص المعيار، ولا يُنقل منها نص ملزم إلى ورقة عمل.</p>
            <div class="filter-row" role="group" aria-label="تصفية المكتبة حسب القسم">
              <label>ابحث في المكتبة<input type="search" data-pl-q placeholder="مثال: OpenStax، فاتورة ZATCA، IFRS 18"></label><button type="button" class="filter-chip" data-pl-filter="all">الكل <bdi>(${resources.length})</bdi></button>
              ${groups.map(([id, name]) => `<button type="button" class="filter-chip" data-pl-filter="${id}">${e(name)} <bdi>(${resources.filter(r => r[0] === id).length})</bdi></button>`).join('')}
            </div>
            <div class="filter-row" role="group" aria-label="تصفية المكتبة حسب نوع الوصول"><button type="button" class="filter-chip" data-pl-access="all">كل أنواع الوصول</button><button type="button" class="filter-chip" data-pl-access="free">مجاني</button><button type="button" class="filter-chip" data-pl-access="reg">تسجيل مجاني</button><button type="button" class="filter-chip" data-pl-access="paid">يشمل مدفوعًا</button></div>
            <p class="muted" role="status" data-pl-status></p>
          </section>
          ${groups.map(([id, name, intro]) => `
          <section class="stack" data-pl-section="${id}">
            <div class="section-head" id="${id}" tabindex="-1"><h2>${e(name)} <bdi>(${resources.filter(r => r[0] === id).length})</bdi></h2></div>
            <p class="muted">${e(intro)}</p>
            ${id === 'pl-guides' ? `<h3>أدلة ونماذج Big Four</h3><div class="ref-grid">${resources.filter(r => r[0] === id && /Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div><h3>جهات رسمية وتنظيمية</h3><div class="ref-grid">${resources.filter(r => r[0] === id && !/Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div>` : `${id === 'pl-guides' ? `<h3>أدلة ونماذج Big Four</h3><div class="ref-grid">${resources.filter(r => r[0] === id && /Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div><h3>جهات رسمية وتنظيمية</h3><div class="ref-grid">${resources.filter(r => r[0] === id && !/Deloitte|PwC|EY|KPMG/.test(r[1])).map(card).join('')}</div>` : `<div class="ref-grid">${resources.filter(r => r[0] === id).map(card).join('')}</div>`}`}
          </section>`).join('')}
          <section class="panel stack">
            <h2>حدود الاستخدام</h2>
            <p class="muted">الوصول ليس مجانيًا بالكامل في كل المصادر: بعض الأدلة الكاملة (مثل Manual of Accounting لدى PwC وInsights into IFRS لدى KPMG) منشورات باشتراك مدفوع، وبعض المصادر (IFRS Foundation وSOCPA ومنصة PwC Viewpoint) تتيح وصولًا أساسيًا بعد تسجيل مجاني، وقد تطلب بوابة الهيئة تسجيل الدخول. شارة «الوصول» على كل بطاقة هي المرجع. النصوص الكاملة للمعايير محفوظة الحقوق لجهات إصدارها؛ هذه الصفحة تربط بها فقط ولا تعيد نشرها. عند اختلاف أي ملخص أو دليل مع النص المعتمد، يُعتدّ بالنص المعتمد.</p>
            <div class="actions">${api.link('standards', 'فهرس المعايير الكاملة')} ${api.link('documents', 'المكتبة المفتوحة — 59 مصدرًا مجانيًا')} ${api.link('sources', 'المصادر وطريقة الاستخدام')}</div>
          </section>
        </div>`;
      root.querySelectorAll('.filter-row').forEach(row => row.addEventListener('click', ev => {
        const b = ev.target.closest('[data-pl-filter]');
        if (b) { active = b.dataset.plFilter; draw(); return; }
        const a2 = ev.target.closest('[data-pl-access]');
        if (a2) { access = a2.dataset.plAccess; draw(); }
      }));
      root.querySelector('[data-pl-q]').addEventListener('input', ev => { query = ev.target.value; draw(); });
      draw();
    }
  });
})();
