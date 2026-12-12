(() => {
  'use strict';

  const id = 'estimates';
  const title = 'التقديرات والأحكام المحاسبية وتقييمات الإدارة';
  const categories = {
    significant: 'تقديرات قد تكون مهمة',
    routine: 'تقديرات اعتيادية',
    judgment: 'أحكام محاسبية',
    assessment: 'تقييمات الإدارة'
  };

  const inventory = [
    // Each entry connects a decision or measurement to a practical source of evidence.
    ['significant', 'revenue-cost', 'تكلفة الإكمال وقياس تقدم عقد التطوير', 'IFRS 15',
      'بعد إثبات أن الالتزام يُوفّى على مدى الزمن، اختبر طريقة قياس التقدم وتقدير إجمالي التكاليف المؤهلة، بما فيها تكلفة الإكمال.',
      'مطابقة التكاليف المتكبدة لدفتر الأستاذ والمستخلصات، ومقارنة الموازنة المحدّثة بالعقود وأوامر التغيير وكميات الأعمال المتبقية.'],
    ['significant', 'ecl', 'خسائر الائتمان المتوقعة (ECL)', 'IFRS 9',
      'قيّم الذمم وأصول العقود والأرصدة التمويلية أو الضمانات الداخلة في النطاق بحسب خصائصها وشروطها. افحص المعلومات المستقبلية وترجيح السيناريوهات عند انطباقها.',
      'أعمار الذمم، التحصيلات اللاحقة، شروط القروض أو الضمانات، وبيانات تاريخ التعثر. راجع تجانس الشرائح ومدى دعم التعديلات المستقبلية.'],
    ['significant', 'nrv', 'صافي القيمة القابلة للتحقق من مخزون العقارات (NRV)', 'IAS 2',
      'قدّر سعر البيع في النشاط المعتاد مطروحًا منه تكلفة الإكمال والتكاليف اللازمة لإتمام البيع. قارن الناتج بالتكلفة وفق أساس مناسب للمخزون.',
      'أسعار المبيعات المقارنة، الوحدات غير المباعة، التزامات الإكمال، وتكاليف البيع اللازمة. افحص ما تدل عليه الصفقات اللاحقة عن الظروف عند تاريخ التقرير.'],
    ['significant', 'property-fv', 'القيمة العادلة للعقارات الاستثمارية', 'IAS 40 · IFRS 13',
      'عند انطباق قياس القيمة العادلة، افحص طريقة التقييم والمدخلات وسوق المقارنة، بما في ذلك العقار قيد التطوير وأصل حق الاستخدام المؤهل عند انطباق الشروط.',
      'تقرير المثمّن، عقود الإيجار، قابلية مقارنة الصفقات، معدلات الخصم أو الرسملة، وملاءمة خبير الإدارة عند استخدامه.'],
    ['significant', 'impairment', 'المبلغ القابل للاسترداد والهبوط', 'IAS 36',
      'عند الحاجة إلى الاختبار، افحص القيمة الأعلى بين القيمة من الاستخدام والقيمة العادلة مطروحًا منها تكاليف الاستبعاد. يشمل النطاق الأصول المنطبقة مثل الأصول التشغيلية والشهرة والعقار الاستثماري وفق نموذج التكلفة.',
      'نموذج التدفقات المعتمد، بيانات الأداء الفعلية، أساس معدل الخصم، وحساسية نتيجة الاختبار للافتراضات المؤثرة.'],
    ['significant', 'equity-impairment', 'هبوط استثمارات طريقة حقوق الملكية', 'IAS 28 · IAS 36',
      'بعد تطبيق طريقة حقوق الملكية، قيّم أدلة الهبوط وفق IAS 28. عند وجوب الاختبار افحص صافي الاستثمار وفق متطلبات القياس ذات الصلة.',
      'القوائم الحديثة للمنشأة المستثمر فيها، مؤشرات انخفاض الأداء أو القيمة، وتوقعات التدفقات أو الأدلة السوقية.'],
    ['significant', 'derivatives', 'تقييم المشتقات المالية', 'IFRS 9 · IFRS 13',
      'افحص قياس القيمة العادلة لمقايضات أسعار الفائدة وغيرها من المشتقات. يُدرس استيفاء محاسبة التحوط بصورة مستقلة عند تطبيقها.',
      'شروط الأداة وتأكيد الطرف المقابل وبيانات السوق بتاريخ القياس. اختبر النموذج والمدخلات وملف توثيق علاقة التحوط عند انطباقها.'],
    ['significant', 'provisions', 'المخصصات والمطالبات ذات عدم اليقين', 'IAS 37',
      'بعد تقييم شروط الإثبات، افحص أفضل تقدير لمبلغ تسوية الالتزام. تشمل الأمثلة النزاعات والعيوب والضمانات والعقود المثقلة بالأعباء.',
      'مراسلات المستشار القانوني أو الفني، تاريخ المطالبات، العقود، وأساس تقدير النطاق والتوقيت.'],
    ['significant', 'restoration', 'التفكيك وإعادة تأهيل الموقع', 'IAS 16 · IAS 37 · IFRIC 1',
      'افحص الالتزام المنطبق وتوقيت التدفقات وتكلفتها والخصم عند الحاجة. راجع أثر تغيّر تقدير الالتزام على الأصل والمخصص وفق المعالجة المنطبقة.',
      'بنود عقد الإيجار أو التراخيص، نطاق الأعمال الهندسية، عروض الأسعار، وتوقع توقيت التنفيذ.'],
    ['significant', 'sale-measurement', 'قياس أصل أو مجموعة استبعاد محتفظ بها للبيع', 'IFRS 5',
      'بعد استيفاء شروط التصنيف، طبّق قواعد القياس ضمن نطاق المعيار، بما فيها القياس بالأقل من القيمة الدفترية والقيمة العادلة مطروحًا منها تكاليف البيع عند انطباقها.',
      'العروض المؤيدة للقيمة، تكاليف البيع المؤهلة، ومطابقة القيمة الدفترية بعد القياس المطلوب مباشرةً قبل التصنيف.'],
    ['significant', 'benefits', 'التزام المنافع المحددة للموظفين', 'IAS 19',
      'قيّم الافتراضات الاكتوارية المناسبة، ومنها معدل الخصم ونمو الرواتب ودوران العاملين والوفيات حسب طبيعة الخطة.',
      'بيانات الموظفين، شروط المنافع، تقرير الخبير الاكتواري، ومطابقة المدخلات الأساسية مع مصادرها.'],

    ['routine', 'depreciation', 'الأعمار الإنتاجية وطرق الإهلاك', 'IAS 16 · IFRS 16 · IAS 40',
      'افحص العمر والطريقة والقيمة المتبقية حسب متطلبات الأصل. راجع الأصول التشغيلية وحقوق الاستخدام والعقار الاستثماري وفق نموذج التكلفة حسب الانطباق.',
      'سجل الأصول، الاستخدام الفعلي، خطط الاستبدال، والعقود. أعد النظر عند تغير نمط الاستخدام أو تقييم العمر.'],
    ['routine', 'amortization', 'إطفاء الأصول غير الملموسة محددة العمر', 'IAS 38',
      'افحص العمر المحدد وطريقة الإطفاء وتاريخ جاهزية الأصل للاستخدام.',
      'عقود الترخيص، العمر التعاقدي أو الاقتصادي، وسجل الأصل وإعادة احتساب الإطفاء.'],
    ['routine', 'materials', 'انخفاض قيمة مواد الإنشاء وقطع الغيار', 'IAS 2',
      'افحص مدى ملاءمة الخفض للمواد الراكدة أو المتقادمة التي تدخل في المخزون.',
      'تقارير الحركة والأعمار، الحالة الفعلية، استخدام المواد بعد التاريخ، وأدلة أسعار البيع أو الاستخدام المتوقع.'],
    ['routine', 'short-ecl', 'خسائر الائتمان لذمم قصيرة الأجل متجانسة', 'IFRS 9',
      'يمكن أن يكون التطبيق أبسط عندما تكون الخصائص متجانسة وعدم اليقين محدودًا. أعد التقييم عند تدهور التحصيل أو تغير ظروف القطاع.',
      'تاريخ السداد والتعثر، اكتمال بيانات الأعمار، نتائج التحصيل اللاحق، وأساس أي تعديل مستقبلي.'],
    ['routine', 'warranty', 'الضمان والصيانة وفق خبرة مستقرة', 'IAS 37',
      'اختبر صحة نمط المطالبات وتكلفتها عند استخدام الخبرة التاريخية. التغير في نوع المشروع أو العيوب قد يزيد عدم اليقين.',
      'العقود وسجل المطالبات وأعمال الإصلاح، مع مقارنة المخصص السابق بالتسويات الفعلية.'],
    ['routine', 'lease-rate', 'معدل الاقتراض الإضافي للإيجار', 'IFRS 16',
      'عندما يتعذر تحديد المعدل الضمني بسهولة، افحص معدل اقتراض إضافي يناسب العملة والمدة والضمان وبيئة الاقتراض.',
      'تمويل سوقي قابل للمقارنة ومنهجية تعديل فروق العملة والمدة والضمان.'],
    ['routine', 'zakat-tax', 'مستحقات الزكاة والضريبة الاعتيادية', 'بحسب الإطار والأنظمة المنطبقة',
      'حدّد طبيعة المستحق والإطار المنطبق ومصدر عدم اليقين في القياس. قيّم المسائل غير الاعتيادية على أساس وقائعها.',
      'تسوية الوعاء أو الأساس الضريبي مع الدفاتر، الإقرارات والمراسلات، وأساس تقدير المسائل المفتوحة.'],

    ['judgment', 'revenue-timing', 'توقيت الاعتراف بالإيراد', 'IFRS 15',
      'حدّد ما إذا كان الالتزام يُوفّى على مدى الزمن أو عند نقطة زمنية. عند الاعتماد على 35(ج)، اختبر عدم وجود استخدام بديل وحقًا واجب النفاذ في الدفع عن الأداء المنجز حتى تاريخه.',
      'العقد والتعديلات وشروط الإلغاء والتخصيص، والأساس القانوني للنفاذ عند الحاجة.'],
    ['judgment', 'property-use', 'تصنيف العقار والتحويل عند تغير الاستخدام', 'IAS 2 · IAS 16 · IAS 40',
      'افحص طبيعة الاستخدام لتحديد المخزون أو العقار الاستثماري أو الأصل التشغيلي. عند دراسة التحويل، ابحث عن دليل على تغير الاستخدام واستيفاء شروطه.',
      'سجلات الإشغال أو التأجير، خطة التطوير، أدلة الاستخدام القائم وتاريخ تغيره.'],
    ['judgment', 'allocation-capitalization', 'توزيع التكاليف المشتركة ورسملة الاقتراض', 'IAS 2 · IAS 23',
      'وثّق أساس توزيع تكاليف البنية التحتية بين المشاريع والمراحل والوحدات. حدّد الأصل المؤهل وفترات بدء الرسملة وتعليقها وإيقافها عند الانطباق.',
      'جداول التوزيع ومعاييرها، متابعة نشاط التطوير، ربط التمويل بالمشروع، وسجلات فترات التوقف والاكتمال.'],
    ['judgment', 'cgu', 'مؤشرات الهبوط وتحديد وحدات توليد النقد (CGU)', 'IAS 36',
      'قيّم مؤشرات الهبوط وحدّد أصغر مجموعة أصول تولد تدفقات داخلة مستقلة إلى حد كبير. راعِ الاختبارات السنوية المطلوبة لبعض الأصول بصرف النظر عن ظهور المؤشرات.',
      'الموازنات حسب الوحدة، كيفية متابعة الإدارة للأداء، التدفقات الفعلية، وبيانات السوق أو الشغور.'],
    ['judgment', 'control-funds', 'السيطرة والترتيبات المشتركة والصناديق العقارية', 'IFRS 3 · IFRS 10 · IFRS 11 · IFRS 12 · IAS 28',
      'قيّم السيطرة أو السيطرة المشتركة أو التأثير المهم، ثم صنّف الترتيب وعالج الأرباح داخل المجموعة أو مع المستثمر فيها وفق نوع العلاقة والمعاملة.',
      'لوائح الصندوق والعقود وحقوق الأطراف وسجلات قرارات الأنشطة ذات الصلة. افحص الحقوق الجوهرية وعلاقة الأصيل والوكيل عند انطباقها.'],
    ['judgment', 'leases', 'مدة الإيجار والتصنيف والتعديلات', 'IFRS 16',
      'قيّم خيارات التمديد والإنهاء عند تحديد المدة، وخيار الشراء بحسب المعالجة المنطبقة. راجع فصل المكونات، وتصنيف المؤجر، والتعديلات والبيع وإعادة الاستئجار بحسب الوقائع.',
      'العقد وشروط الخيارات والحوافز الاقتصادية، التعديلات، وأدلة تحقق البيع عند تقييم البيع وإعادة الاستئجار.'],
    ['judgment', 'recognition-sale', 'إثبات المخصص أو تصنيف الأصل للبيع', 'IAS 37 · IFRS 5',
      'في المخصص افحص الالتزام الحالي واحتمال التدفق وإمكان التقدير الموثوق. في البيع اختبر التوافر للبيع الفوري والاحتمال المرتفع، وقيّم تعريف العمليات غير المستمرة بصورة مستقلة.',
      'ملف النزاع والرأي القانوني، أو قرار البيع والتسويق وتوقيت التنفيذ بحسب المسألة.'],
    ['judgment', 'fair-value-inputs', 'أفضل استخدام ومستوى القيمة العادلة', 'IFRS 13',
      'قيّم أعلى وأفضل استخدام للأصل غير المالي وملاءمة أسلوب التقييم. حدّد المستوى وفق أدنى مدخل جوهري للقياس ككل.',
      'شروط الاستخدام المسموح بها وأدلة السوق وافتراضات المشاركين فيه، مع تحديد المدخلات غير القابلة للملاحظة.'],
    ['judgment', 'reporting-scope', 'الأطراف ذات العلاقة والقطاعات والأحداث اللاحقة', 'IAS 24 · IFRS 8 · IAS 10',
      'حدّد الأطراف ذات العلاقة وطبيعة المعاملة، والقطاعات التي تستوفي معايير التجميع أو الإفصاح عند انطباق IFRS 8. صنّف الحدث اللاحق بحسب ما إذا كان يدل على ظروف قائمة بتاريخ التقرير.',
      'هيكل الملكية والإدارات، حزمة تقارير متخذ القرارات التشغيلية، ومحاضر ووقائع ما بعد تاريخ التقرير.'],

    ['assessment', 'going-concern', 'أساس الاستمرارية وعدم التأكد الجوهري', 'IAS 1 / IAS 8 · ISA 570',
      'قيّم ملاءمة أساس الاستمرارية، والمسائل التي قد تثير شكًا كبيرًا، وأثر إجراءات الإدارة المتاحة ومدى الحاجة للإفصاح عن عدم تأكد جوهري.',
      'توقع نقدي محدث، اختبارات ضغط، مراسلات المقرضين، وأدلة جدوى إجراءات التخفيف.'],
    ['assessment', 'liquidity', 'السيولة وتمويل استكمال المشاريع', 'تقييم إداري · مدخل للاستمرارية',
      'قارن التدفقات المتوقعة بمدفوعات المقاولين والديون واحتياج رأس المال العامل. اختبر تأخر التحصيل أو ارتفاع تكلفة الإكمال.',
      'توقع نقدي مرتبط بموازنات المشاريع، جداول سداد، تحصيلات لاحقة، وتفاصيل التمويل المتاح واستخداماته.'],
    ['assessment', 'covenants', 'التعهدات وإعادة التمويل والدعم', 'تقييم إداري · شروط التمويل',
      'أعد احتساب الالتزام بالتعهدات بحسب العقد وتواريخه. حدّد مدى قابلية تنفيذ إعادة التمويل أو الدعم وما يترتب على الوقائع للعرض والإفصاح.',
      'عقود التمويل، تواريخ القياس، موافقات وتنازلات المقرضين، وإثبات قدرة الداعم والتزامه عندما تعتمد الإدارة عليه.'],
    ['assessment', 'market', 'السوق والطلب والأسعار والإشغال', 'مدخل للتقديرات · بحسب البند',
      'استخدم بيانات السوق كمدخل للتحقق من توقعات الإدارة المتعلقة بالبيع والإشغال والنمو. راجع اتساق مدخل واحد عبر نماذج متعددة، أو مبررات اختلافه.',
      'تقارير قطاع قابلة للمقارنة، بيانات المبيعات والإيجارات، فترات الشغور، وأداء المشاريع المماثلة.']
  ];

  const caseData = Object.freeze({ price: 36, incurred: 9.6, previousCost: 24, revisedCost: 28.8 });

  const sourceLinks = [
    ['ISA 540 (المحدث) · IAASB', 'https://www.iaasb.org/publications/isa-540-revised-auditing-accounting-estimates-and-related-disclosures-9'],
    ['وثيقة اعتماد معايير المراجعة · SOCPA', 'https://socpa.org.sa/getattachment/Socpa/Professional-standards/International-Standards/2024/Adaption-audit-2022.pdf.aspx?lang=ar-SA'],
    ['IAS 1 · أحكام التطبيق وعدم التأكد', 'https://www.ifrs.org/issued-standards/list-of-standards/ias-1-presentation-of-financial-statements/'],
    ['IAS 8 · أساس إعداد القوائم المالية', 'https://www.ifrs.org/issued-standards/list-of-standards/ias-8-basis-of-preparation-of-financial-statements/'],
    ['IFRS 18 · تاريخ التطبيق والانتقال', 'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-18-presentation-and-disclosure-in-financial-statements/'],
    ['IFRS 15 · إيرادات العقود مع العملاء', 'https://www.ifrs.org/issued-standards/list-of-standards/ifrs-15-revenue-from-contracts-with-customers/']
  ];

  const normalize = value => value.toLowerCase().normalize('NFKC')
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, digit => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) % 10))
    .replace(/\b(ifrs|ias|isa|ifric)[\s-]*(?=\d)/g, '$1 ');
  const standardCodes = /\b(?:ifrs|ias|isa|ifric) \d+\b/g;

  const estimatedRevenue = cost => caseData.price * caseData.incurred / cost;
  /* Locale comes from core.js (Academy.l10n) so this tree cannot drift from
     the rest of the site; the fallback keeps the module usable standalone. */
  const l10n = (typeof Academy !== 'undefined' && Academy.l10n) ||
    { number: (value, digits = 2) => new Intl.NumberFormat('ar', { maximumFractionDigits: digits, numberingSystem: 'latn' }).format(value) };
  const number = value => l10n.number(value, 2);
  const signed = value => Math.abs(value) < 0.005 ? '0' : (value < 0 ? '−' : '+') + number(Math.abs(value));
  const anchor = key => 'est-' + key;
  let revealFilteredCard;

  Academy.register({
    id,
    title,
    label: 'التقديرات والأحكام المحاسبية',
    description: 'حدّد ما تقيسه الإدارة، وما تحكم عليه عند تطبيق السياسة، وما تحتاج إلى تقييمه عند إعداد القوائم. طبّق ذلك على ملف تطوير عقاري.',
    keywords: 'ISA 540 تقديرات تقدير محاسبي الأحكام المهنية عدم التأكد عدم اليقين تحيز الإدارة استمرارية ECL NRV تكلفة الإكمال expected credit losses judgement judgment management assessment',
    links: [
      ...inventory.map(([group, key, name, ref, focus]) => ({ title: name, anchor: anchor(key), tag: group === 'assessment' ? 'risk' : 'account', text: focus, keywords: ref })),
      { title: 'مراجعة التقديرات المحاسبية وفق ISA 540', anchor: 'est-audit', tag: 'procedure', text: 'الطرق والافتراضات والبيانات، عدم التأكد من التقدير والتحيز وإفصاحات الإدارة.' },
      { title: 'تدريب تكلفة الإكمال وإيراد عقد التطوير العقاري', anchor: 'est-practice', tag: 'scenario', text: 'حالة افتراضية تقيس أثر تغير إجمالي التكلفة على نسبة الإنجاز والإيراد التراكمي.' },
      { title: 'صنّف المسألة: تقدير أم حكم أم تقييم من الإدارة؟', anchor: 'est-distinguish', tag: 'scenario', text: 'قاعدة التمييز بين التقدير المحاسبي والحكم المحاسبي وتقييم الإدارة، مع تدريب تصنيف من ملف التطوير العقاري.' }
    ],
    onAnchor(key) {
      revealFilteredCard?.(key);
    },
    render(root, api) {
      const jump = (key, label) => `<a href="${api.href(id, key)}">${label}</a>`;
      const card = ([group, key, name, ref, focus, evidence]) => `
        <details class="est-card" id="${anchor(key)}" data-est-category="${group}">
          <summary><span><strong>${api.escape(name)}</strong><small><bdi dir="auto">${api.escape(ref)}</bdi></small></span></summary>
          <div class="est-card-body"><p>${api.escape(focus)}</p><h4>ما الدليل الذي أطلبه؟</h4><p>${api.escape(evidence)}</p></div>
        </details>`;
      const classifyTypes = [['estimate', 'تقدير محاسبي'], ['judgment', 'حكم محاسبي'], ['assessment', 'تقييم من الإدارة']];
      const classifyItems = [
        ['قياس صافي القيمة القابلة للتحقق لوحدات جاهزة لم تُبع بعد', 'estimate', 'الناتج مبلغ رقمي في القوائم (صافي القيمة القابلة للتحقق)، ومصدر عدم التأكد هو سعر البيع المستقبلي وتكاليف البيع — فهو تقدير.'],
        ['تحديد ما إذا كانت شروط الاعتراف بالإيراد على مدى الزمن منطبقة على عقد بيع على الخارطة', 'judgment', 'القرار تفسير لمتطلبات IFRS 15 وتطبيقها على وقائع العقد — فهو حكم عند تطبيق السياسة، ويأتي قبل أي قياس رقمي.'],
        ['تحليل قدرة الشركة على استكمال المشاريع وسداد المقاولين خلال الاثني عشر شهرًا التالية', 'assessment', 'تحليل أوسع للسيولة والاستمرارية يدعم قرارًا بشأن أساس إعداد القوائم ويغذّي افتراضات أخرى — فهو تقييم من الإدارة.'],
        ['قياس خسائر الائتمان المتوقعة على أقساط العملاء المستحقة', 'estimate', 'الناتج مبلغ رقمي (مخصص الخسائر) يخضع لعدم تأكد في التوقيت والتحصيل — فهو تقدير، مهما احتاج نموذجه من أحكام داخله.'],
        ['تحديد وحدات توليد النقد عند اختبار هبوط الأصول', 'judgment', 'تحديد الوحدات تطبيق لتعريف IAS 36 على هيكل الشركة وتدفقاتها — قرار عند تطبيق السياسة، ويأتي قياس المبلغ القابل للاسترداد (وهو التقدير) بعده.']
      ];

      root.innerHTML = `
        <div class="estimates-module">
          <nav class="est-page-nav" aria-label="أجزاء درس التقديرات">
            ${jump('est-distinguish', 'كيف تفرّق بينها؟')} ${jump('est-catalog', 'أمثلة ودليل أدلة')} ${jump('est-audit', 'خطوات المراجعة')} ${jump('est-practice', 'حالة تكلفة الإكمال')} ${jump('est-disclosure', 'الإفصاح والمراجع')}
          </nav>
          <div class="est-concepts" aria-label="الفرق بين أنواع المسائل">
            <article><h2>تقدير محاسبي</h2><p>مبلغ مقاس بوحدات نقدية يخضع لعدم تأكد في القياس.</p><p>مثل قياس إيراد التطوير باستخدام تكلفة الإكمال المقدّرة.</p><p class="est-disc">في الإفصاح: مصادر عدم التأكد في التقدير — <bdi>IAS 1.125</bdi></p></article>
            <article><h2>حكم محاسبي</h2><p>قرار عند تطبيق السياسة على الوقائع.</p><p>مثل تقييم شروط الاعتراف بالإيراد على مدى الزمن.</p><p class="est-disc">في الإفصاح: الأحكام ذات الأثر الأهم على المبالغ المثبتة — <bdi>IAS 1.122</bdi></p></article>
            <article><h2>تقييم من الإدارة</h2><p>تحليل أوسع يدعم قرارًا بشأن القوائم أو يزوّد التقديرات بمدخلات.</p><p>مثل تقييم السيولة والعوامل المؤثرة في الاستمرارية.</p><p class="est-disc">في الإفصاح: يدعم تقييم الاستمرارية والإفصاح عن عدم التأكد الجوهري متى وُجد.</p></article>
          </div>

          <section class="est-section est-distinguish" id="est-distinguish" aria-labelledby="est-distinguish-title">
            <h2 id="est-distinguish-title">كيف تفرّق بينها؟</h2>
            <ol class="est-rule-list">
              <li>هل هو <strong>مبلغ نقدي</strong> في القوائم المالية يخضع <strong>لعدم تأكد في القياس</strong>؟ ← <strong>تقدير محاسبي</strong>.</li>
              <li>هل القرار <strong>اختيارًا أو تفسيرًا</strong> عند تطبيق سياسة على وقائع؟ ← <strong>حكم محاسبي</strong>.</li>
              <li>هل هو <strong>تحليلًا</strong> يدعم قرارًا بشأن القوائم أو يزوّد تقديرًا بمدخلات؟ ← <strong>تقييم من الإدارة</strong>.</li>
            </ol>
            <p class="muted">والمسألة الواحدة قد تجمع الأنواع الثلاثة: حكم الاعتراف بالإيراد على مدى الزمن يفتح تقدير نسبة الإنجاز، ويغذّي ذلك التقديرَ تقييمُ الإدارة لتكلفة الإكمال والسيولة.</p>
            <p class="muted">فرّق بين مدخلات التقدير (مثل العمر الإنتاجي) والمبلغ المقدَّر نفسه (مثل مصروف الاستهلاك).</p>
            <form class="est-quiz est-classify" aria-labelledby="est-classify-title">
              <h3 id="est-classify-title">صنّف المسألة</h3>
              <p class="muted">لكل مسألة اختر نوعها، ثم راجع تصنيفك.</p>
              ${classifyItems.map(([text], i) => `<fieldset><legend>${i + 1}. ${api.escape(text)}</legend>${classifyTypes.map(([value, label]) => `<label><input type="radio" name="est-class-${i}" value="${value}" required> ${label}</label>`).join('')}<p class="est-feedback est-class-fb" id="est-class-fb-${i}" role="status" hidden></p></fieldset>`).join('')}
              <button class="button primary" type="submit">راجع تصنيفي</button>
              <p id="est-classify-score" class="est-feedback" role="status" hidden></p>
            </form>
          </section>

          <section class="est-section" id="est-catalog" aria-labelledby="est-catalog-title">
            <h2 id="est-catalog-title">أمثلة من التطوير العقاري</h2>
            <p>ابدأ بالمسألة، ثم افتح بطاقتها لتحدد أول دليل تطلبه. قد تختلف درجة عدم التأكد والتعقيد باختلاف الشركة والفترة.</p>
            <div class="est-filters">
              <label for="est-query">ابحث داخل الأمثلة<input type="search" id="est-query" dir="auto" placeholder="تكلفة الإكمال أو السيولة" autocomplete="off"></label>
              <label for="est-category">نوع المسألة<select id="est-category"><option value="all">كل الأنواع</option>${Object.entries(categories).map(([key, text]) => `<option value="${key}">${text}</option>`).join('')}</select></label>
            </div>
            <p class="est-count muted" id="est-result-count" role="status"></p>
            <p id="est-no-results" class="notice" hidden>لا توجد نتائج. جرّب معيارًا أو كلمة أقصر.</p>
            ${Object.entries(categories).map(([group, label]) => `<section class="est-card-group" data-est-group="${group}"><h3>${label}</h3><div class="est-card-grid">${inventory.filter(item => item[0] === group).map(card).join('')}</div></section>`).join('')}
          </section>

          <section class="est-section" id="est-audit" aria-labelledby="est-audit-title">
            <h2 id="est-audit-title">من الخطر إلى استنتاج المراجعة</h2>
            <p>اربط إجراءات <bdi>ISA 540</bdi> بتقديرك لخطر التحريف الجوهري. قيّم عدم التأكد والتعقيد والذاتية إلى جانب عوامل الخطر ذات الصلة وحدّد، بحسب الحالة، ما إذا كان الخطر مهمًا.</p>
            <ol class="est-steps">
              <li><strong>افهم التقدير.</strong> حدّد البند والإطار وكيف أعدّت الإدارة التقدير. راجع نتائج أو إعادة تقدير الفترات السابقة بالقدر الملائم لتقييم الخطر الحالي.</li>
              <li><strong>صمّم الاستجابة.</strong> استند إلى أدلة من أحداث حتى تاريخ تقرير المراجع، أو اختبر كيف أعدّت الإدارة التقدير، أو طوّر تقدير المراجع أو نطاقه. قد تحتاج إلى الجمع بين أكثر من مدخل.</li>
              <li><strong>اختبر ما يحرّك النتيجة.</strong> افحص الطريقة والافتراضات المهمة والبيانات. قيّم الأدلة المؤيدة والمتعارضة ومؤشرات تحيز الإدارة، واستخدم خبرة متخصصة حين يلزم.</li>
              <li><strong>وثّق الاستنتاج والإفصاح.</strong> قيّم معقولية التقدير والإفصاحات ذات العلاقة ضمن الإطار المطبق، واربط النتيجة بالمخاطر والأدلة وما تبقى من مسائل مفتوحة.</li>
            </ol>
          </section>

          <section class="est-section est-case" id="est-practice" aria-labelledby="est-practice-title">
            <h2 id="est-practice-title">حالة افتراضية لتكلفة إكمال مشروع</h2>
            <p>نفترض أن العقد يحقق شرط <bdi>IFRS 15.35(c)</bdi>، وأن قياس التقدم بالتكاليف المؤهلة يمثّل الأداء، دون تغيّر سعر المعاملة. يبلغ سعر العقد <bdi>36</bdi> مليون ريال والتكاليف المؤهلة المتكبدة <bdi>9.6</bdi> مليون. رفع فريق المشروع إجمالي التكلفة المتوقعة من <bdi>24</bdi> إلى <bdi>28.8</bdi> مليون.</p>
            <div class="est-range">
              <label for="est-cost">حرّك إجمالي التكلفة المتوقعة <span class="muted">(مليون ريال)</span></label>
              <output for="est-cost" id="est-cost-value" dir="ltr"></output>
              <input id="est-cost" type="range" min="21" max="34" step="0.1" value="${caseData.revisedCost}" dir="ltr">
            </div>
            <div class="est-metrics" aria-label="أثر تغير إجمالي التكلفة">
              <div><span>نسبة الإنجاز المحدّثة</span><strong id="est-progress-value" dir="ltr"></strong></div>
              <div><span>الإيراد التراكمي المحدّث</span><strong id="est-revenue-value" dir="ltr"></strong><small>مليون ريال</small></div>
              <div><span>الفرق عن التقدير السابق</span><strong id="est-difference-value" dir="ltr"></strong><small>مليون ريال تراكميًا</small></div>
            </div>
            <p class="est-base muted">بلغ الإنجاز في الأساس السابق <bdi>9.6 ÷ 24 = 40%</bdi>، والإيراد التراكمي <bdi>14.4</bdi> مليون ريال. لحساب إيراد الفترة، اطرح الإيراد التراكمي المعترف به حتى بداية الفترة من الإيراد التراكمي المحدّث.</p>
            <form class="est-quiz" aria-labelledby="est-question">
              <fieldset><legend id="est-question">ما الإجراء الأكثر ملاءمة قبل قبول تكلفة الإكمال المحدّثة؟</legend>
                <label><input type="radio" name="est-answer" value="budget" required> قبول الرقم لأن الإدارة اعتمدت الموازنة الجديدة</label>
                <label><input type="radio" name="est-answer" value="evidence"> ربط الموازنة المحدّثة بالأعمال المتبقية والعقود ثم إعادة احتساب التقدم</label>
                <label><input type="radio" name="est-answer" value="billed"> الاعتماد على الفواتير الصادرة من المشروع لتحديد نسبة التقدم</label>
              </fieldset>
              <button class="button primary" type="submit">راجع إجابتي</button>
              <p id="est-case-feedback" class="est-feedback" role="status" hidden></p>
            </form>
          </section>

          <section class="est-section" id="est-disclosure" aria-labelledby="est-disclosure-title">
            <h2 id="est-disclosure-title">ما الذي يظهر في القوائم؟</h2>
            <div class="est-disclosure-grid">
              <div><h3>أحكام تطبيق السياسات</h3><p>قيّم الإفصاح عن الأحكام التي كان لها الأثر الأهم على المبالغ المثبتة، مثل حكم توقيت الاعتراف بالإيراد إذا انطبق المعيار.</p></div>
              <div><h3>مصادر عدم التأكد في التقدير</h3><p>قيّم الإفصاح عن الافتراضات والمصادر الرئيسية لعدم التأكد التي تنطوي على خطر مهم بتعديل جوهري للقيم الدفترية للأصول أو الالتزامات خلال السنة المالية التالية. اذكر طبيعة الأصول أو الالتزامات وقيمها الدفترية في الحالات التي تستوفي المتطلبات.</p></div>
            </div>
            <p>قبل تطبيق <bdi>IFRS 18</bdi>، راجع <bdi>IAS 1.122</bdi> و<bdi>IAS 1.125–133</bdi>. عند تطبيقه، راجع <bdi>IAS 8.27G</bdi> و<bdi>IAS 8.31A–31I</bdi>. يبدأ التطبيق الدولي الإلزامي لـ<bdi>IFRS 18</bdi> للفترات السنوية التي تبدأ في 1 يناير 2027 أو بعده، مع السماح بالتطبيق المبكر.</p>
            <p>قد تضيف المعايير الخاصة بالبند إفصاحات أخرى. افحص أيضًا ما إذا كان تحديث التقدير نتيجة معلومات جديدة يُعالج للفترة الحالية والفترات المستقبلية المتأثرة، أو أن المسألة تنطوي على خطأ فترة سابقة وفق <bdi>IAS 8</bdi>.</p>
            <h3>المراجع الرسمية</h3>
            <ul class="est-sources">${sourceLinks.map(([label, url]) => `<li>${api.source(label, url)}</li>`).join('')}</ul>
          </section>

          <nav class="est-related" aria-label="تدريبات مرتبطة">
            <h2>تدريبات مرتبطة</h2>
            <div>${api.link('learn', 'درس مراجعة التقديرات', 'lesson-estimates')} ${api.link('engagement', 'ملف الارتباط العقاري')} ${api.link('itemexam', 'دليل فحص البنود')}</div>
          </nav>
        </div>`;

      const query = root.querySelector('#est-query');
      const category = root.querySelector('#est-category');
      const cards = [...root.querySelectorAll('[data-est-category]')];
      const groups = [...root.querySelectorAll('[data-est-group]')];
      const cardSearch = new Map(inventory.map(record => [anchor(record[1]), normalize(record.slice(2).join(' '))]));

      function filterCards() {
        const search = normalize(query.value);
        const standards = search.match(standardCodes) || [];
        const terms = search.replace(standardCodes, ' ').split(/\s+/).filter(Boolean);
        let count = 0;
        for (const element of cards) {
          const text = cardSearch.get(element.id);
          const codes = text.match(standardCodes) || [];
          const matchesType = category.value === 'all' || element.dataset.estCategory === category.value;
          element.hidden = !matchesType || !standards.every(code => codes.includes(code)) || !terms.every(term => text.includes(term));
          if (!element.hidden) count += 1;
        }
        for (const group of groups) group.hidden = !group.querySelector('[data-est-category]:not([hidden])');
        root.querySelector('#est-result-count').textContent = `المعروض ${count} من ${cards.length}`;
        root.querySelector('#est-no-results').hidden = count !== 0;
      }

      query.addEventListener('input', filterCards);
      category.addEventListener('change', filterCards);
      revealFilteredCard = key => {
        const element = cards.find(candidate => candidate.id === key);
        if (!root.isConnected || !element?.hidden) return;
        query.value = '';
        category.value = 'all';
        filterCards();
      };
      filterCards();

      const range = root.querySelector('#est-cost');
      function updateCase() {
        const cost = range.valueAsNumber;
        root.querySelector('#est-cost-value').textContent = number(cost);
        root.querySelector('#est-progress-value').textContent = number(caseData.incurred / cost * 100) + '%';
        const revenue = estimatedRevenue(cost);
        root.querySelector('#est-revenue-value').textContent = number(revenue);
        root.querySelector('#est-difference-value').textContent = signed(revenue - estimatedRevenue(caseData.previousCost));
      }
      range.addEventListener('input', updateCase);
      updateCase();

      const quiz = root.querySelector('.est-quiz');
      const feedback = root.querySelector('#est-case-feedback');
      const explanations = {
        budget: 'اعتماد الموازنة يثبت اعتمادها داخليًا. اطلب تفاصيل الأعمال والتكاليف المتبقية وافحص أدلتها قبل إعادة احتساب التقدم.',
        evidence: 'إجابة صحيحة. اختبر ما تغيّر في تقدير الإكمال بمستندات المشروع، وافحص التكاليف المتكبدة والمدرجة في القياس، ثم أعد الاحتساب وقيّم الإفصاح.',
        billed: 'الفواتير تُظهر الفوترة، وقد تختلف عن نمط الأداء. راجع أدلة التكاليف المؤهلة وطريقة قياس التقدم المتفق مع الوقائع.'
      };
      quiz.addEventListener('change', () => { feedback.hidden = true; });
      quiz.addEventListener('submit', event => {
        event.preventDefault();
        const selection = new FormData(quiz).get('est-answer');
        if (!Object.hasOwn(explanations, selection)) return;
        feedback.dataset.result = selection === 'evidence' ? 'correct' : 'review';
        feedback.hidden = false;
        feedback.textContent = explanations[selection];
      });

      const classify = root.querySelector('.est-classify');
      const classifyScore = root.querySelector('#est-classify-score');
      classify.addEventListener('change', () => { classifyScore.hidden = true; });
      classify.addEventListener('submit', event => {
        event.preventDefault();
        const answers = new FormData(classify);
        let score = 0;
        classifyItems.forEach(([, answer, why], i) => {
          const fb = root.querySelector('#est-class-fb-' + i);
          const ok = answers.get('est-class-' + i) === answer;
          if (ok) score += 1;
          fb.dataset.result = ok ? 'correct' : 'review';
          fb.textContent = (ok ? 'صحيح. ' : 'ليس تمامًا. ') + why;
          fb.hidden = false;
        });
        classifyScore.dataset.result = score === classifyItems.length ? 'correct' : 'review';
        classifyScore.textContent = `نتيجتك: ${score} من ${classifyItems.length}` + (score === classifyItems.length ? ' — تمييز سليم بين الأنواع الثلاثة.' : ' — راجع التفسيرات ثم أعد المحاولة.');
        classifyScore.hidden = false;
      });
    }
  });
})();
