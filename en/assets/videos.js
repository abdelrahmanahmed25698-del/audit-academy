/* videos.js — Audit Dose videos (EN edition) — production regen, re-added one-by-one.
   Publish batch 7 (2026-12-09): videos 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 18, 19, 20, 37, 76, 77, 78, 79.
   Batch 7 adds 10 (captions from regen-production topics/*.json); batches 1-6 media re-rendered with the Audit Dose identity (Decision 121).
   Fills [data-academy-video="n[,n...]"] slots placed inside the matching
   standard/topic content. Native player, preload="none" + poster frame. */
(() => {
  "use strict";
  const VIDEOS = {
 "1": {
  "f": "01-قبول الارتباط والاستقلال.mp4",
  "t": "Engagement Acceptance and Independence",
  "c": "ISA 210 · ISQM 1 · ISA 220 · IESBA",
  "d": "3:22",
  "p": "01-قبول الارتباط والاستقلال.jpg"
 },
 "2": {
  "f": "02-تخطيط المراجعة-auditdose178.mp4",
  "t": "Planning the Audit",
  "c": "ISA 300 · ISA 315",
  "d": "3:31",
  "p": "02-تخطيط المراجعة-auditdose178.jpg"
 },
 "3": {
  "f": "03-الأهمية النسبية والتحريفات (ISA 320 · ISA 450)-auditdose177.mp4",
  "t": "Materiality and Misstatements",
  "c": "ISA 320 · ISA 450",
  "d": "4:19",
  "p": "03-الأهمية النسبية والتحريفات (ISA 320 · ISA 450)-auditdose177.jpg"
 },
 "4": {
  "f": "04-المخاطر والتأكيدات-auditdose184.mp4",
  "t": "Risks and Assertions",
  "c": "ISA 315 (Revised 2019) · ISA 330",
  "d": "3:34",
  "p": "04-المخاطر والتأكيدات-auditdose184.jpg"
 },
 "5": {
  "f": "05-الغش والأطراف ذات العلاقة.mp4",
  "t": "Fraud and Related Parties",
  "c": "ISA 240 · ISA 250 · ISA 550",
  "d": "3:40",
  "p": "05-الغش والأطراف ذات العلاقة.jpg"
 },
 "6": {
  "f": "06-الرقابة وتقنية المعلومات.mp4",
  "t": "Internal Control and Information Technology",
  "c": "ISA 315 · ISA 330 · ISA 500",
  "d": "3:34",
  "p": "06-الرقابة وتقنية المعلومات.jpg"
 },
 "7": {
  "f": "07-ضوابط تقنية المعلومات العامة ونقاط مخاطر العمليات.mp4",
  "t": "IT General Controls and Process Risk Points",
  "c": "ISA 315 (Revised 2019)",
  "d": "3:18",
  "p": "07-ضوابط تقنية المعلومات العامة ونقاط مخاطر العمليات.jpg"
 },
 "8": {
  "f": "08-خطورة أوجه القصور في الرقابة الداخلية.mp4",
  "t": "How Serious Are Internal Control Deficiencies?",
  "c": "ISA 265",
  "d": "3:35",
  "p": "08-خطورة أوجه القصور في الرقابة الداخلية.jpg"
 },
 "9": {
  "f": "09-التواصل مع المكلفين بالحوكمة- تحديد الطرف الصحيح وبناء حوار ثنائي الاتجاه.mp4",
  "t": "Communicating with Those Charged with Governance",
  "c": "ISA 260 (Revised)",
  "d": "3:42",
  "p": "09-التواصل مع المكلفين بالحوكمة- تحديد الطرف الصحيح وبناء حوار ثنائي الاتجاه.jpg"
 },
 "10": {
  "f": "10-عدم الالتزام بالقوانين والأنظمة (NOCLAR)- مسؤولية المراجع ومسار الاستجابة.mp4",
  "t": "Non-Compliance with Laws and Regulations (NOCLAR)",
  "c": "ISA 250 · IESBA NOCLAR",
  "d": "3:45",
  "p": "10-عدم الالتزام بالقوانين والأنظمة (NOCLAR)- مسؤولية المراجع ومسار الاستجابة.jpg"
 },
 "11": {
  "f": "11-أساسيات ارتباطات التأكيد — ISAE 3000.mp4",
  "t": "Fundamentals of Assurance Engagements",
  "c": "ISAE 3000 (Revised)",
  "d": "3:26",
  "p": "11-أساسيات ارتباطات التأكيد — ISAE 3000.jpg"
 },
 "12": {
  "f": "12-الأدلة والمعاينة.mp4",
  "t": "Audit Evidence and Sampling",
  "c": "ISA 500 · ISA 530",
  "d": "3:27",
  "p": "12-الأدلة والمعاينة.jpg"
 },
 "13": {
  "f": "13-الإجراءات التحليلية- بناء التوقعات والدقة المرتبطة بالمخاطر.mp4",
  "t": "Analytical Procedures — Building Expectations and Risk-Linked Precision",
  "c": "ISA 520 · ISA 330",
  "d": "3:44",
  "p": "13-الإجراءات التحليلية- بناء التوقعات والدقة المرتبطة بالمخاطر.jpg"
 },
 "14": {
  "f": "14-التقديرات والقيمة العادلة.mp4",
  "t": "Accounting Estimates and Fair Value",
  "c": "ISA 540 (Revised) · IFRS 13",
  "d": "3:49",
  "p": "14-التقديرات والقيمة العادلة.jpg"
 },
 "15": {
  "f": "15-المعايير المحاسبية- الاعتراف والقياس (IFRS 15-16-9 · IAS 2-23-37)-auditdose179.mp4",
  "t": "Accounting Standards — Recognition and Measurement",
  "c": "IFRS 15/16/9 · IAS 2/23/37",
  "d": "3:36",
  "p": "15-المعايير المحاسبية- الاعتراف والقياس (IFRS 15-16-9 · IAS 2-23-37)-auditdose179.jpg"
 },
 "16": {
  "f": "16-مراجعة المجموعات- التخطيط والتوجيه وتجميع الأدلة.mp4",
  "t": "Group Audits — Planning, Direction and Gathering Evidence",
  "c": "ISA 600 (Revised)",
  "d": "3:20",
  "p": "16-مراجعة المجموعات- التخطيط والتوجيه وتجميع الأدلة.jpg"
 },
 "17": {
  "f": "17-استخدام الخبراء والمراجعة الداخلية- التقييم والحدود.mp4",
  "t": "Using Experts and Internal Audit — Evaluation and Limits",
  "c": "ISA 620 · ISA 610",
  "d": "3:49",
  "p": "17-استخدام الخبراء والمراجعة الداخلية- التقييم والحدود.jpg"
 },
 "18": {
  "f": "18-الأحداث اللاحقة والاستمرارية- حتى تاريخ التقرير.mp4",
  "t": "Subsequent Events and Going Concern — Up to the Report Date",
  "c": "ISA 560 · ISA 570",
  "d": "3:34",
  "p": "18-الأحداث اللاحقة والاستمرارية- حتى تاريخ التقرير.jpg"
 },
 "19": {
  "f": "19-الإقرارات المكتوبة- دورها وحدودها.mp4",
  "t": "Written Representations — Their Role and Limits",
  "c": "ISA 580",
  "d": "3:38",
  "p": "19-الإقرارات المكتوبة- دورها وحدودها.jpg"
 },
 "20": {
  "f": "20-تقييم التحريفات- التجميع والأهمية النوعية.mp4",
  "t": "Evaluating Misstatements — Aggregation and Qualitative Materiality",
  "c": "ISA 450",
  "d": "3:34",
  "p": "20-تقييم التحريفات- التجميع والأهمية النوعية.jpg"
 },
 "21": {
  "f": "21-معيار المحاسبة الدولي 10 و 37 (الأحداث اللاحقة والمخصصات)-auditdose179.mp4",
  "t": "IAS 10 and IAS 37 — Events and Provisions",
  "c": "IAS 10 · IAS 37",
  "d": "3:31",
  "p": "21-معيار المحاسبة الدولي 10 و 37 (الأحداث اللاحقة والمخصصات)-auditdose179.jpg"
 },
 "22": {
  "f": "22-مهام الفحص المحدود- التأكيد السلبي وحدوده.mp4",
  "t": "Review Engagements — Negative Assurance and Its Limits",
  "c": "ISRE 2400",
  "d": "3:14",
  "p": "22-مهام الفحص المحدود- التأكيد السلبي وحدوده.jpg"
 },
 "23": {
  "f": "23-مهام التجميع- من غير تأكيد ومن غير إخفاء للدور-auditdose187.mp4",
  "t": "Compilation Engagements — No Assurance, No Hiding the Role",
  "c": "ISRS 4410",
  "d": "3:24",
  "p": "23-مهام التجميع- من غير تأكيد ومن غير إخفاء للدور-auditdose187.jpg"
 },
 "24": {
  "f": "24-معيار المراجعة الدولي 200- الأهداف العامة للمراجع وإجراء المراجعة وفقًا لمعايير المراجعة الدولية.mp4",
  "t": "The Auditor's Overall Objectives — Reasonable Assurance and Professional Scepticism",
  "c": "ISA 200",
  "d": "3:24",
  "p": "24-معيار المراجعة الدولي 200- الأهداف العامة للمراجع وإجراء المراجعة وفقًا لمعايير المراجعة الدولية.jpg"
 },
 "25": {
  "f": "25-معيار المراجعة الدولي 230- توثيق المراجعة-auditdose187.mp4",
  "t": "Audit Documentation — A File That Defends Your Work",
  "c": "ISA 230",
  "d": "3:18",
  "p": "25-معيار المراجعة الدولي 230- توثيق المراجعة-auditdose187.jpg"
 },
 "26": {
  "f": "26-معيار المراجعة الدولي 505- المصادقات الخارجية-auditdose178.mp4",
  "t": "External Confirmations — Control and Follow-Up",
  "c": "ISA 505",
  "d": "3:23",
  "p": "26-معيار المراجعة الدولي 505- المصادقات الخارجية-auditdose178.jpg"
 },
 "27": {
  "f": "27-معيار المراجعة الدولي 501- أدلة المراجعة- اعتبارات محددة لبنود مختارة.mp4",
  "t": "Specific Considerations for Selected Items — Inventory, Litigation and Segments",
  "c": "ISA 501",
  "d": "3:06",
  "p": "27-معيار المراجعة الدولي 501- أدلة المراجعة- اعتبارات محددة لبنود مختارة.jpg"
 },
 "29": {
  "f": "29-معيار المراجعة الدولي 530- المعاينة في المراجعة-auditdose179.mp4",
  "t": "Audit Sampling — Design, Performance and Evaluation",
  "c": "ISA 530",
  "d": "3:37",
  "p": "29-معيار المراجعة الدولي 530- المعاينة في المراجعة-auditdose179.jpg"
 },
 "30": {
  "f": "30-معيار المراجعة الدولي 540- مراجعة التقديرات المحاسبية-auditdose180.mp4",
  "t": "Auditing Accounting Estimates — Complexity, Subjectivity and Uncertainty",
  "c": "ISA 540 (Revised)",
  "d": "3:24",
  "p": "30-معيار المراجعة الدولي 540- مراجعة التقديرات المحاسبية-auditdose180.jpg"
 },
 "31": {
  "f": "31-معيار المراجعة الدولي 550- الأطراف ذات العلاقة.mp4",
  "t": "Related Parties — Disclosure, Pricing and Unusual Transactions",
  "c": "ISA 550",
  "d": "3:21",
  "p": "31-معيار المراجعة الدولي 550- الأطراف ذات العلاقة.jpg"
 },
 "32": {
  "f": "32-معيار المراجعة الدولي 560- الأحداث اللاحقة.mp4",
  "t": "Subsequent Events — Your Responsibility Up to and Beyond the Report Date",
  "c": "ISA 560",
  "d": "3:17",
  "p": "32-معيار المراجعة الدولي 560- الأحداث اللاحقة.jpg"
 },
 "33": {
  "f": "33-تكوين الرأي والتقرير (ISA 700)-auditdose190.mp4",
  "t": "Forming an Opinion and Reporting",
  "c": "ISA 700 (Revised)",
  "d": "4:15",
  "p": "33-تكوين الرأي والتقرير (ISA 700)-auditdose190.jpg"
 },
 "34": {
  "f": "34-الأمور الرئيسة للمراجعة (ISA 701).mp4",
  "t": "Key Audit Matters — Determining and Communicating Them",
  "c": "ISA 701",
  "d": "3:24",
  "p": "34-الأمور الرئيسة للمراجعة (ISA 701).jpg"
 },
 "35": {
  "f": "35-لفت الانتباه والأمور الأخرى (ISA 706)-auditdose184.mp4",
  "t": "Emphasis of Matter and Other Matter Paragraphs — Highlighting Without Modifying",
  "c": "ISA 706 (Revised)",
  "d": "3:31",
  "p": "35-لفت الانتباه والأمور الأخرى (ISA 706)-auditdose184.jpg"
 },
 "36": {
  "f": "36-فحوصات جودة الارتباطات (ISQM 2).mp4",
  "t": "Engagement Quality Reviews — An Objective Reviewer Before the Report",
  "c": "ISQM 2",
  "d": "3:19",
  "p": "36-فحوصات جودة الارتباطات (ISQM 2).jpg"
 },
 "37": {
  "f": "37-فحص القوائم المالية التاريخية (ISRE 2400).mp4",
  "t": "Review of Historical Financial Statements — From Acceptance to Conclusion",
  "c": "ISRE 2400 (Revised)",
  "d": "3:36",
  "p": "37-فحص القوائم المالية التاريخية (ISRE 2400).jpg"
 },
 "38": {
  "f": "38-فحص المعلومات المالية الأولية (ISRE 2410).mp4",
  "t": "Review of Interim Financial Information — by the Entity's Own Auditor",
  "c": "ISRE 2410",
  "d": "3:07",
  "p": "38-فحص المعلومات المالية الأولية (ISRE 2410).jpg"
 },
 "39": {
  "f": "39-المعلومات المقارنة (ISA 710).mp4",
  "t": "Comparative Information — Corresponding Figures and Comparative Statements",
  "c": "ISA 710",
  "d": "3:18",
  "p": "39-المعلومات المقارنة (ISA 710).jpg"
 },
 "40": {
  "f": "40-المعلومات الأخرى (ISA 720)-auditdose179.mp4",
  "t": "Other Information — Your Responsibility over the Annual Report",
  "c": "ISA 720",
  "d": "3:47",
  "p": "40-المعلومات الأخرى (ISA 720)-auditdose179.jpg"
 },
 "41": {
  "f": "41-أطر الغرض الخاص (ISA 800)-auditdose190.mp4",
  "t": "Special Purpose Frameworks — An Audit under Different Rules",
  "c": "ISA 800 (Revised)",
  "d": "3:53",
  "p": "41-أطر الغرض الخاص (ISA 800)-auditdose190.jpg"
 },
 "42": {
  "f": "42-قائمة واحدة أو بند محدد (ISA 805)-auditdose197.mp4",
  "t": "A Single Statement or a Specific Element — An Opinion on Part of the Picture",
  "c": "ISA 805 (Revised)",
  "d": "4:12",
  "p": "42-قائمة واحدة أو بند محدد (ISA 805)-auditdose197.jpg"
 },
 "43": {
  "f": "43-القوائم الملخصة (ISA 810)-auditdose197.mp4",
  "t": "Summary Financial Statements — Derived from Audited Statements",
  "c": "ISA 810 (Revised)",
  "d": "4:20",
  "p": "43-القوائم الملخصة (ISA 810)-auditdose197.jpg"
 },
 "44": {
  "f": "44-ارتباطات التأكيد الأخرى (ISAE 3000)-auditdose190.mp4",
  "t": "Other Assurance Engagements — Beyond Audit and Review",
  "c": "ISAE 3000",
  "d": "4:20",
  "p": "44-ارتباطات التأكيد الأخرى (ISAE 3000)-auditdose190.jpg"
 },
 "45": {
  "f": "45-الرقابة لدى المنشأة الخدمية (ISAE 3402)-auditdose191.mp4",
  "t": "Controls at a Service Organisation — Type 1 and Type 2 Reports",
  "c": "ISAE 3402",
  "d": "4:58",
  "p": "45-الرقابة لدى المنشأة الخدمية (ISAE 3402)-auditdose191.jpg"
 },
 "46": {
  "f": "46-المعلومات المالية المستقبلية (ISAE 3400)-auditdose191.mp4",
  "t": "Prospective Financial Information — Examining Forecasts and Projections",
  "c": "ISAE 3400",
  "d": "4:43",
  "p": "46-المعلومات المالية المستقبلية (ISAE 3400)-auditdose191.jpg"
 },
 "48": {
  "f": "48-عرض القوائم المالية (IAS 1)-auditdose192.mp4",
  "t": "Presentation of Financial Statements — Structure, Offsetting and Classification",
  "c": "IAS 1",
  "d": "5:00",
  "p": "48-عرض القوائم المالية (IAS 1)-auditdose192.jpg"
 },
 "49": {
  "f": "49-المخزون (IAS 2)-auditdose193.mp4",
  "t": "Inventories — Cost and Net Realisable Value",
  "c": "IAS 2",
  "d": "3:49",
  "p": "49-المخزون (IAS 2)-auditdose193.jpg"
 },
 "52": {
  "f": "52-الأحداث بعد فترة التقرير (IAS 10)-auditdose183.mp4",
  "t": "Events After the Reporting Period — Up to the Authorisation Date",
  "c": "IAS 10",
  "d": "3:47",
  "p": "52-الأحداث بعد فترة التقرير (IAS 10)-auditdose183.jpg"
 },
 "53": {
  "f": "53-ضرائب الدخل (IAS 12)-auditdose198.mp4",
  "t": "Income Taxes — Temporary Differences and Deferred Tax",
  "c": "IAS 12",
  "d": "3:28",
  "p": "53-ضرائب الدخل (IAS 12)-auditdose198.jpg"
 },
 "54": {
  "f": "54-العقارات والآلات والمعدات (IAS 16)-auditdose194.mp4",
  "t": "Property, Plant and Equipment — Recognition, Depreciation and Revaluation",
  "c": "IAS 16",
  "d": "4:12",
  "p": "54-العقارات والآلات والمعدات (IAS 16)-auditdose194.jpg"
 },
 "55": {
  "f": "55-منافع الموظفين (IAS 19)-auditdose184.mp4",
  "t": "Employee Benefits — Defined Benefit Plans and the Actuary",
  "c": "IAS 19",
  "d": "4:00",
  "p": "55-منافع الموظفين (IAS 19)-auditdose184.jpg"
 },
 "56": {
  "f": "56-أسعار صرف العملات الأجنبية (IAS 21)-auditdose184.mp4",
  "t": "The Effects of Changes in Foreign Exchange Rates — Functional Currency and Translation",
  "c": "IAS 21",
  "d": "4:39",
  "p": "56-أسعار صرف العملات الأجنبية (IAS 21)-auditdose184.jpg"
 },
 "57": {
  "f": "57-تكاليف الاقتراض (IAS 23)-auditdose183.mp4",
  "t": "Borrowing Costs — Capitalisation on Qualifying Assets",
  "c": "IAS 23",
  "d": "3:51",
  "p": "57-تكاليف الاقتراض (IAS 23)-auditdose183.jpg"
 },
 "60": {
  "f": "60-التقارير المالية المرحلية (IAS 34)-auditdose200.mp4",
  "t": "Interim Financial Reporting — Condensed Statements on Annual Policies",
  "c": "IAS 34",
  "d": "4:29",
  "p": "60-التقارير المالية المرحلية (IAS 34)-auditdose200.jpg"
 },
 "61": {
  "f": "61-المخصصات والالتزامات والأصول المحتملة (IAS 37)-auditdose202.mp4",
  "t": "Provisions, Contingent Liabilities and Contingent Assets",
  "c": "IAS 37",
  "d": "4:14",
  "p": "61-المخصصات والالتزامات والأصول المحتملة (IAS 37)-auditdose202.jpg"
 },
 "63": {
  "f": "63-العقارات الاستثمارية (IAS 40)-auditdose183.mp4",
  "t": "Investment Property — Fair Value Model or Cost Model",
  "c": "IAS 40",
  "d": "3:53",
  "p": "63-العقارات الاستثمارية (IAS 40)-auditdose183.jpg"
 },
 "64": {
  "f": "64-اندماج الأعمال (IFRS 3)-auditdose183.mp4",
  "t": "Business Combinations — Acquisition Method and Goodwill",
  "c": "IFRS 3",
  "d": "4:03",
  "p": "64-اندماج الأعمال (IFRS 3)-auditdose183.jpg"
 },
 "68": {
  "f": "68-قياس القيمة العادلة (IFRS 13)-auditdose200.mp4",
  "t": "Fair Value Measurement — The Exit Price and the Hierarchy",
  "c": "IFRS 13",
  "d": "4:19",
  "p": "68-قياس القيمة العادلة (IFRS 13)-auditdose200.jpg"
 },
 "70": {
  "f": "70-عقود الإيجار (IFRS 16)-auditdose183.mp4",
  "t": "Leases — Right-of-Use Asset and Lease Liability",
  "c": "IFRS 16",
  "d": "4:08",
  "p": "70-عقود الإيجار (IFRS 16)-auditdose183.jpg"
 },
 "72": {
  "f": "72-الإيراد غير المفوَّتر وأرصدة العقود-auditdose183.mp4",
  "t": "Unbilled Revenue and Contract Balances",
  "c": "IFRS 15 · IFRS 9",
  "d": "4:25",
  "p": "72-الإيراد غير المفوَّتر وأرصدة العقود-auditdose183.jpg"
 },
 "73": {
  "f": "73-الدخل الشامل الآخر (OCI).mp4",
  "t": "Other Comprehensive Income — What Recycles and What Never Does",
  "c": "IAS 1 · IFRS 9 · IAS 16 · IAS 19 · IAS 21",
  "d": "3:56",
  "p": "73-الدخل الشامل الآخر (OCI).jpg"
 },
 "74": {
  "f": "74-التقدير والحكم وتقييم الإدارة-auditdose194.mp4",
  "t": "Estimates, Judgements and Management Assessments — Telling Them Apart",
  "c": "IAS 1 · IAS 8 · ISA 540",
  "d": "4:21",
  "p": "74-التقدير والحكم وتقييم الإدارة-auditdose194.jpg"
 },
 "76": {
  "f": "76-التحقيق الجنائي.mp4",
  "t": "The Forensic Investigation — When Suspicion Becomes the Engagement",
  "c": "ISRS 4400 · ISA 240 (contrast) · IESBA",
  "d": "2:55",
  "p": "76-التحقيق الجنائي.jpg"
 },
 "77": {
  "f": "77-الفحص النافي للجهالة.mp4",
  "t": "Due Diligence — The Price Behind the Numbers",
  "c": "ISRS 4400 · ISAE 3000 (contrast) · Engagement terms",
  "d": "4:00",
  "p": "77-الفحص النافي للجهالة.jpg"
 },
 "78": {
  "f": "78-الترتيبات المشتركة.mp4",
  "t": "Joint Arrangements — Joint Operation or Joint Venture?",
  "c": "IFRS 11 · IAS 28 · IFRS 12",
  "d": "5:34",
  "p": "78-الترتيبات المشتركة.jpg"
 },
 "79": {
  "f": "79-غسل الأموال.mp4",
  "t": "Money Laundering — From Suspicion to Reporting",
  "c": "Saudi AML Law · ISA 250 · IESBA NOCLAR §360",
  "d": "4:25",
  "p": "79-غسل الأموال.jpg"
 },
 "80": {
  "f": "80-تأكيد معلومات الاستدامة-auditdose190.mp4",
  "t": "Sustainability Assurance — ISSA 5000 and the New Baseline",
  "c": "ISSA 5000 · IFRS S1/S2 · ISAE 3000",
  "d": "5:17",
  "p": "80-تأكيد معلومات الاستدامة-auditdose190.jpg"
 },
 "81": {
  "f": "81-إدارة المكتب: المناقصات والأتعاب والاستمرار-auditdose190.mp4",
  "t": "Practice Management — Tendering, Fees and the Continuance Decision",
  "c": "ISQM 1 · ISA 210 · IESBA §§320, 330, 410",
  "d": "7:46",
  "p": "81-إدارة المكتب: المناقصات والأتعاب والاستمرار-auditdose190.jpg"
 },
 "82": {
  "f": "82-تحليلات البيانات: من العينة للمجتمع كله-auditdose189.mp4",
  "t": "Data Analytics as an Audit Procedure — From Sample to Full Population",
  "c": "ISA 500 · ISA 520 · ISA 530",
  "d": "9:16",
  "p": "82-تحليلات البيانات: من العينة للمجتمع كله-auditdose189.jpg"
 }
};
  const script = document.currentScript;
  const base = script && (script.getAttribute("src") || "").startsWith("/") ? "/media/videos/" : "media/videos/";
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function figure(n) {
    const v = VIDEOS[n];
    if (!v) return "";
    return '<figure class="academy-video"><figcaption><span class="pill">Short video</span> <strong>' + esc(v.t) + '</strong> <small class="muted" dir="ltr">' + esc(v.c) + " · " + v.d + '</small></figcaption>' +
      '<video controls preload="none" playsinline poster="' + base + encodeURI(v.p) + '" src="' + base + encodeURI(v.f) + '" aria-label="' + esc(v.t) + '"></video></figure>';
  }
  function fill(slot) {
    if (slot.dataset.videoDone) return;
    slot.dataset.videoDone = "1";
    const figs = String(slot.dataset.academyVideo || "").split(",").map(x => figure(x.trim())).join("");
    slot.innerHTML = figs ? figs + '<p class="muted academy-video-note">Note: narration in Audit Dose videos is a synthetically generated voice, and no separate caption files are attached — the full text of each video is the text of its topic lesson in Audit Dose.</p>' : "";
  }
  function scan(root) {
    (root || document).querySelectorAll("[data-academy-video]").forEach(fill);
  }
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; scan(document); });
  });
  function start() {
    scan(document);
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  window.AcademyVideos = { scan };
})();
