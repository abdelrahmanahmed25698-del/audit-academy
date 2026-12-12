/* videos.js — Academy videos (AR edition) — production regen, re-added one-by-one.
   Publish batch 6 (2026-12-08) + batch 6.1 (2026-12-09): adds 76, 77, 78, 79: videos 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 30, 31, 32, 33, 37, 38, 41, 45 and 51.
   Batch 6 adds 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 25, 26, 30, 31, 32, 37, 38, 41, 45 and 51 (captions from regen-production topics/*.json).
   Fills [data-academy-video="n[,n...]"] slots placed inside the matching
   standard/topic content. Native player, preload="none" + poster frame. */
(() => {
  "use strict";
  const VIDEOS = {
 "1": {
  "f": "01-قبول الارتباط والاستقلال-auditdose314.mp4",
  "t": "قبول الارتباط والاستقلال",
  "c": "ISA 210 · ISQM 1 · ISA 220 · IESBA",
  "d": "4:02",
  "p": "01-قبول الارتباط والاستقلال-auditdose314-hq.webp"
 },
 "2": {
  "f": "02-تخطيط المراجعة-auditdose283.mp4",
  "t": "تخطيط المراجعة",
  "c": "ISA 300 · ISA 315",
  "d": "3:25",
  "p": "02-تخطيط المراجعة-auditdose283-hq.webp"
 },
 "3": {
  "f": "03-الأهمية النسبية والتحريفات (ISA 320 · ISA 450)-auditdose283.mp4",
  "t": "الأهمية النسبية والتحريفات (ISA 320 · ISA 450)",
  "c": "ISA 320 · ISA 450",
  "d": "4:03",
  "p": "03-الأهمية النسبية والتحريفات (ISA 320 · ISA 450)-auditdose283-hq.webp"
 },
 "4": {
  "f": "04-المخاطر والتأكيدات-auditdose283.mp4",
  "t": "المخاطر والتأكيدات",
  "c": "ISA 315 (Revised 2019) · ISA 330",
  "d": "3:27",
  "p": "04-المخاطر والتأكيدات-auditdose283-hq.webp"
 },
 "5": {
  "f": "05-الغش والأطراف ذات العلاقة-auditdose314.mp4",
  "t": "الغش والأطراف ذات العلاقة",
  "c": "ISA 240 · ISA 250 · ISA 550",
  "d": "3:44",
  "p": "05-الغش والأطراف ذات العلاقة-auditdose314-hq.webp"
 },
 "6": {
  "f": "06-الرقابة وتقنية المعلومات-auditdose283.mp4",
  "t": "الرقابة وتقنية المعلومات",
  "c": "ISA 315 · ISA 330 · ISA 500",
  "d": "3:28",
  "p": "06-الرقابة وتقنية المعلومات-auditdose283-hq.webp"
 },
 "7": {
  "f": "07-ضوابط تقنية المعلومات العامة ونقاط مخاطر العمليات-auditdose309.mp4",
  "t": "ضوابط تقنية المعلومات العامة ونقاط مخاطر العمليات",
  "c": "ISA 315 (Revised 2019)",
  "d": "3:23",
  "p": "07-ضوابط تقنية المعلومات العامة ونقاط مخاطر العمليات-auditdose309-hq.webp"
 },
 "8": {
  "f": "08-خطورة أوجه القصور في الرقابة الداخلية-auditdose319.mp4",
  "t": "خطورة أوجه القصور في الرقابة الداخلية",
  "c": "ISA 265",
  "d": "3:16",
  "p": "08-خطورة أوجه القصور في الرقابة الداخلية-auditdose319-hq.webp"
 },
 "9": {
  "f": "09-التواصل مع المكلفين بالحوكمة- تحديد الطرف الصحيح وبناء حوار ثنائي الاتجاه-auditdose309.mp4",
  "t": "التواصل مع المكلّفين بالحوكمة",
  "c": "ISA 260 (Revised)",
  "d": "3:13",
  "p": "09-التواصل مع المكلفين بالحوكمة- تحديد الطرف الصحيح وبناء حوار ثنائي الاتجاه-auditdose309-hq.webp"
 },
 "10": {
  "f": "10-عدم الالتزام بالقوانين والأنظمة (NOCLAR)- مسؤولية المراجع ومسار الاستجابة-auditdose317.mp4",
  "t": "عدم الالتزام بالقوانين والأنظمة (NOCLAR)",
  "c": "ISA 250 · IESBA NOCLAR",
  "d": "3:08",
  "p": "10-عدم الالتزام بالقوانين والأنظمة (NOCLAR)- مسؤولية المراجع ومسار الاستجابة-auditdose317-hq.webp"
 },
 "11": {
  "f": "11-أساسيات ارتباطات التأكيد — ISAE 3000-auditdose305.mp4",
  "t": "أساسيات ارتباطات التأكيد",
  "c": "ISAE 3000 (Revised)",
  "d": "2:54",
  "p": "11-أساسيات ارتباطات التأكيد — ISAE 3000-auditdose305-hq.webp"
 },
 "12": {
  "f": "12-الأدلة والمعاينة-auditdose305.mp4",
  "t": "أدلة المراجعة والمعاينة",
  "c": "ISA 500 · ISA 530",
  "d": "3:30",
  "p": "12-الأدلة والمعاينة-auditdose305-hq.webp"
 },
 "13": {
  "f": "13-الإجراءات التحليلية- بناء التوقعات والدقة المرتبطة بالمخاطر-auditdose323.mp4",
  "t": "الإجراءات التحليلية — بناء التوقعات والدقة المرتبطة بالمخاطر",
  "c": "ISA 520 · ISA 330",
  "d": "3:09",
  "p": "13-الإجراءات التحليلية- بناء التوقعات والدقة المرتبطة بالمخاطر-auditdose323-hq.webp"
 },
 "14": {
  "f": "14-التقديرات والقيمة العادلة-auditdose307.mp4",
  "t": "التقديرات المحاسبية والقيمة العادلة",
  "c": "ISA 540 (Revised) · IFRS 13",
  "d": "3:34",
  "p": "14-التقديرات والقيمة العادلة-auditdose307-hq.webp"
 },
 "15": {
  "f": "15-المعايير المحاسبية- الاعتراف والقياس (IFRS 15-16-9 · IAS 2-23-37)-auditdose289.mp4",
  "t": "المعايير المحاسبية — الاعتراف والقياس",
  "c": "IFRS 15/16/9 · IAS 2/23/37",
  "d": "4:01",
  "p": "15-المعايير المحاسبية- الاعتراف والقياس (IFRS 15-16-9 · IAS 2-23-37)-auditdose289-hq.webp"
 },
 "16": {
  "f": "16-مراجعة المجموعات- التخطيط والتوجيه وتجميع الأدلة-auditdose307.mp4",
  "t": "مراجعة المجموعات — التخطيط والتوجيه وتجميع الأدلة",
  "c": "ISA 600 (Revised)",
  "d": "3:26",
  "p": "16-مراجعة المجموعات- التخطيط والتوجيه وتجميع الأدلة-auditdose307-hq.webp"
 },
 "17": {
  "f": "17-استخدام الخبراء والمراجعة الداخلية- التقييم والحدود-auditdose323.mp4",
  "t": "استخدام الخبراء والمراجعة الداخلية — التقييم والحدود",
  "c": "ISA 620 · ISA 610",
  "d": "3:21",
  "p": "17-استخدام الخبراء والمراجعة الداخلية- التقييم والحدود-auditdose323-hq.webp"
 },
 "18": {
  "f": "18-الأحداث اللاحقة والاستمرارية- حتى تاريخ التقرير-auditdose288.mp4",
  "t": "الأحداث اللاحقة والاستمرارية — حتى تاريخ التقرير",
  "c": "ISA 560 · ISA 570",
  "d": "3:33",
  "p": "18-الأحداث اللاحقة والاستمرارية- حتى تاريخ التقرير-auditdose288-hq.webp"
 },
 "19": {
  "f": "19-الإقرارات المكتوبة- دورها وحدودها-auditdose325.mp4",
  "t": "الإقرارات المكتوبة — دورها وحدودها",
  "c": "ISA 580",
  "d": "3:44",
  "p": "19-الإقرارات المكتوبة- دورها وحدودها-auditdose325-hq.webp"
 },
 "20": {
  "f": "20-تقييم التحريفات- التجميع والأهمية النوعية-auditdose325.mp4",
  "t": "تقييم التحريفات — التجميع والأهمية النوعية",
  "c": "ISA 450",
  "d": "3:36",
  "p": "20-تقييم التحريفات- التجميع والأهمية النوعية-auditdose325-hq.webp"
 },
 "21": {
  "f": "21-معيار المحاسبة الدولي 10 و 37 (الأحداث اللاحقة والمخصصات)-auditdose288.mp4",
  "t": "معيارا المحاسبة الدوليان ١٠ و٣٧ — الأحداث والمخصصات",
  "c": "IAS 10 · IAS 37",
  "d": "3:46",
  "p": "21-معيار المحاسبة الدولي 10 و 37 (الأحداث اللاحقة والمخصصات)-auditdose288-hq.webp"
 },
 "22": {
  "f": "22-مهام الفحص المحدود- التأكيد السلبي وحدوده-auditdose289.mp4",
  "t": "مهام الفحص المحدود — التأكيد السلبي وحدوده",
  "c": "ISRE 2400",
  "d": "4:09",
  "p": "22-مهام الفحص المحدود- التأكيد السلبي وحدوده-auditdose289-hq.webp"
 },
 "23": {
  "f": "23-مهام التجميع- من غير تأكيد ومن غير إخفاء للدور-auditdose299.mp4",
  "t": "مهام التجميع — من غير تأكيد، ومن غير إخفاء للدور",
  "c": "ISRS 4410",
  "d": "3:42",
  "p": "23-مهام التجميع- من غير تأكيد ومن غير إخفاء للدور-auditdose299-hq.webp"
 },
 "24": {
  "f": "24-معيار المراجعة الدولي 200- الأهداف العامة للمراجع وإجراء المراجعة وفقًا لمعايير المراجعة الدولية-auditdose288.mp4",
  "t": "الأهداف العامة للمراجع — التأكيد المعقول والشك المهني",
  "c": "ISA 200",
  "d": "3:32",
  "p": "24-معيار المراجعة الدولي 200- الأهداف العامة للمراجع وإجراء المراجعة وفقًا لمعايير المراجعة الدولية-auditdose288-hq.webp"
 },
 "25": {
  "f": "25-معيار المراجعة الدولي 230- توثيق المراجعة-auditdose288.mp4",
  "t": "توثيق المراجعة — ملف يدافع عن شغلك",
  "c": "ISA 230",
  "d": "3:36",
  "p": "25-معيار المراجعة الدولي 230- توثيق المراجعة-auditdose288-hq.webp"
 },
 "26": {
  "f": "26-معيار المراجعة الدولي 505- المصادقات الخارجية-auditdose288.mp4",
  "t": "المصادقات الخارجية — السيطرة والمتابعة",
  "c": "ISA 505",
  "d": "4:02",
  "p": "26-معيار المراجعة الدولي 505- المصادقات الخارجية-auditdose288-hq.webp"
 },
 "27": {
  "f": "27-معيار المراجعة الدولي 501- أدلة المراجعة- اعتبارات محددة لبنود مختارة-auditdose288.mp4",
  "t": "اعتبارات خاصة لبنود مختارة — المخزون والدعاوى والأطراف",
  "c": "ISA 501",
  "d": "3:57",
  "p": "27-معيار المراجعة الدولي 501- أدلة المراجعة- اعتبارات محددة لبنود مختارة-auditdose288-hq.webp"
 },
 "28": {
  "f": "28-معيار المراجعة الدولي 510- ارتباطات المراجعة لأول مرة- الأرصدة الافتتاحية-auditdose288.mp4",
  "t": "الأرصدة الافتتاحية في المراجعة لأول مرة",
  "c": "ISA 510",
  "d": "3:18",
  "p": "28-معيار المراجعة الدولي 510- ارتباطات المراجعة لأول مرة- الأرصدة الافتتاحية-auditdose288-hq.webp"
 },
 "29": {
  "f": "29-معيار المراجعة الدولي 530- المعاينة في المراجعة-auditdose289.mp4",
  "t": "المعاينة في المراجعة — التصميم والتنفيذ والتقييم",
  "c": "ISA 530",
  "d": "4:09",
  "p": "29-معيار المراجعة الدولي 530- المعاينة في المراجعة-auditdose289-hq.webp"
 },
 "30": {
  "f": "30-معيار المراجعة الدولي 540- مراجعة التقديرات المحاسبية-auditdose291.mp4",
  "t": "مراجعة التقديرات المحاسبية — التعقيد والذاتية وعدم التأكد",
  "c": "ISA 540 (Revised)",
  "d": "4:19",
  "p": "30-معيار المراجعة الدولي 540- مراجعة التقديرات المحاسبية-auditdose291-hq.webp"
 },
 "31": {
  "f": "31-معيار المراجعة الدولي 550- الأطراف ذات العلاقة-auditdose317.mp4",
  "t": "الأطراف ذات العلاقة — الإفصاح والتسعير والعمليات غير العادية",
  "c": "ISA 550",
  "d": "3:09",
  "p": "31-معيار المراجعة الدولي 550- الأطراف ذات العلاقة-auditdose317-hq.webp"
 },
 "32": {
  "f": "32-معيار المراجعة الدولي 560- الأحداث اللاحقة-auditdose319.mp4",
  "t": "الأحداث اللاحقة — مسؤوليتك لحد تاريخ التقرير وبعده",
  "c": "ISA 560",
  "d": "3:03",
  "p": "32-معيار المراجعة الدولي 560- الأحداث اللاحقة-auditdose319-hq.webp"
 },
 "33": {
  "f": "33-تكوين الرأي والتقرير (ISA 700)-auditdose289.mp4",
  "t": "تكوين الرأي والتقرير (ISA 700)",
  "c": "ISA 700 (Revised)",
  "d": "3:34",
  "p": "33-تكوين الرأي والتقرير (ISA 700)-auditdose289-hq.webp"
 },
 "34": {
  "f": "34-الأمور الرئيسة للمراجعة (ISA 701)-auditdose289.mp4",
  "t": "الأمور الرئيسة للمراجعة — تحديدها والإبلاغ عنها",
  "c": "ISA 701",
  "d": "3:24",
  "p": "34-الأمور الرئيسة للمراجعة (ISA 701)-auditdose289-hq.webp"
 },
 "35": {
  "f": "35-لفت الانتباه والأمور الأخرى (ISA 706)-auditdose289.mp4",
  "t": "لفت الانتباه والأمور الأخرى — إبراز من غير تعديل",
  "c": "ISA 706 (Revised)",
  "d": "3:51",
  "p": "35-لفت الانتباه والأمور الأخرى (ISA 706)-auditdose289-hq.webp"
 },
 "36": {
  "f": "36-فحوصات جودة الارتباطات (ISQM 2)-auditdose289.mp4",
  "t": "فحوصات جودة الارتباطات — مراجع موضوعي قبل التقرير",
  "c": "ISQM 2",
  "d": "3:19",
  "p": "36-فحوصات جودة الارتباطات (ISQM 2)-auditdose289-hq.webp"
 },
 "37": {
  "f": "37-فحص القوائم المالية التاريخية (ISRE 2400)-auditdose330.mp4",
  "t": "فحص القوائم المالية التاريخية — من القبول للاستنتاج",
  "c": "ISRE 2400 (Revised)",
  "d": "3:10",
  "p": "37-فحص القوائم المالية التاريخية (ISRE 2400)-auditdose330-hq.webp"
 },
 "38": {
  "f": "38-فحص المعلومات المالية الأولية (ISRE 2410)-auditdose330.mp4",
  "t": "فحص المعلومات المالية الأولية — مراجع المنشأة نفسه",
  "c": "ISRE 2410",
  "d": "2:59",
  "p": "38-فحص المعلومات المالية الأولية (ISRE 2410)-auditdose330-hq.webp"
 },
 "39": {
  "f": "39-المعلومات المقارنة (ISA 710)-auditdose291.mp4",
  "t": "المعلومات المقارنة — أرقام مقارنة وقوائم مقارنة",
  "c": "ISA 710",
  "d": "3:19",
  "p": "39-المعلومات المقارنة (ISA 710)-auditdose291-hq.webp"
 },
 "40": {
  "f": "40-المعلومات الأخرى (ISA 720)-auditdose291.mp4",
  "t": "المعلومات الأخرى — مسؤوليتك عن التقرير السنوي",
  "c": "ISA 720",
  "d": "3:57",
  "p": "40-المعلومات الأخرى (ISA 720)-auditdose291-hq.webp"
 },
 "41": {
  "f": "41-أطر الغرض الخاص (ISA 800)-auditdose291.mp4",
  "t": "أطر الغرض الخاص — مراجعة بقواعد مختلفة",
  "c": "ISA 800 (Revised)",
  "d": "3:14",
  "p": "41-أطر الغرض الخاص (ISA 800)-auditdose291-hq.webp"
 },
 "42": {
  "f": "42-قائمة واحدة أو بند محدد (ISA 805)-auditdose291.mp4",
  "t": "قائمة واحدة أو بند محدد — رأي على جزء من الصورة",
  "c": "ISA 805 (Revised)",
  "d": "3:47",
  "p": "42-قائمة واحدة أو بند محدد (ISA 805)-auditdose291-hq.webp"
 },
 "43": {
  "f": "43-القوائم الملخصة (ISA 810)-auditdose291.mp4",
  "t": "القوائم المالية الملخصة — اشتقاق من قوائم مراجعة",
  "c": "ISA 810 (Revised)",
  "d": "4:07",
  "p": "43-القوائم الملخصة (ISA 810)-auditdose291-hq.webp"
 },
 "44": {
  "f": "44-ارتباطات التأكيد الأخرى (ISAE 3000)-auditdose291.mp4",
  "t": "ارتباطات التأكيد الأخرى — ما وراء المراجعة والفحص",
  "c": "ISAE 3000",
  "d": "4:24",
  "p": "44-ارتباطات التأكيد الأخرى (ISAE 3000)-auditdose291-hq.webp"
 },
 "45": {
  "f": "45-الرقابة لدى المنشأة الخدمية (ISAE 3402)-auditdose291.mp4",
  "t": "الرقابة لدى المنشأة الخدمية — تقارير النوع الأول والتاني",
  "c": "ISAE 3402",
  "d": "3:19",
  "p": "45-الرقابة لدى المنشأة الخدمية (ISAE 3402)-auditdose291-hq.webp"
 },
 "46": {
  "f": "46-المعلومات المالية المستقبلية (ISAE 3400)-auditdose292.mp4",
  "t": "المعلومات المالية المستقبلية — فحص التوقعات والتنبؤات",
  "c": "ISAE 3400",
  "d": "4:26",
  "p": "46-المعلومات المالية المستقبلية (ISAE 3400)-auditdose292-hq.webp"
 },
 "47": {
  "f": "47-مراجعة الأدوات المالية (IAPN 1000)-auditdose292.mp4",
  "t": "مراجعة الأدوات المالية — تعقيد وتقييم وضوابط",
  "c": "IAPN 1000",
  "d": "4:44",
  "p": "47-مراجعة الأدوات المالية (IAPN 1000)-auditdose292-hq.webp"
 },
 "48": {
  "f": "48-عرض القوائم المالية (IAS 1)-auditdose292.mp4",
  "t": "عرض القوائم المالية — البنية والمقاصة والتصنيف",
  "c": "IAS 1",
  "d": "4:37",
  "p": "48-عرض القوائم المالية (IAS 1)-auditdose292-hq.webp"
 },
 "49": {
  "f": "49-المخزون (IAS 2)-auditdose292.mp4",
  "t": "المخزون — التكلفة وصافي القيمة القابلة للتحقق",
  "c": "IAS 2",
  "d": "3:27",
  "p": "49-المخزون (IAS 2)-auditdose292-hq.webp"
 },
 "50": {
  "f": "50-قائمة التدفقات النقدية (IAS 7)-auditdose292.mp4",
  "t": "قائمة التدفقات النقدية — تشغيل واستثمار وتمويل",
  "c": "IAS 7",
  "d": "3:50",
  "p": "50-قائمة التدفقات النقدية (IAS 7)-auditdose292-hq.webp"
 },
 "51": {
  "f": "51-السياسات والتقديرات والأخطاء (IAS 8)-auditdose292.mp4",
  "t": "السياسات المحاسبية والتقديرات والأخطاء — التغيير والتصحيح",
  "c": "IAS 8",
  "d": "3:14",
  "p": "51-السياسات والتقديرات والأخطاء (IAS 8)-auditdose292-hq.webp"
 },
 "52": {
  "f": "52-الأحداث بعد فترة التقرير (IAS 10)-auditdose292.mp4",
  "t": "الأحداث بعد فترة التقرير — لحد تاريخ الاعتماد",
  "c": "IAS 10",
  "d": "3:04",
  "p": "52-الأحداث بعد فترة التقرير (IAS 10)-auditdose292-hq.webp"
 },
 "53": {
  "f": "53-ضرائب الدخل (IAS 12)-auditdose292.mp4",
  "t": "ضرائب الدخل — فروق مؤقتة وضرائب مؤجلة",
  "c": "IAS 12",
  "d": "3:29",
  "p": "53-ضرائب الدخل (IAS 12)-auditdose292-hq.webp"
 },
 "54": {
  "f": "54-العقارات والآلات والمعدات (IAS 16)-auditdose292.mp4",
  "t": "العقارات والآلات والمعدات — الاعتراف والإهلاك وإعادة التقييم",
  "c": "IAS 16",
  "d": "4:08",
  "p": "54-العقارات والآلات والمعدات (IAS 16)-auditdose292-hq.webp"
 },
 "55": {
  "f": "55-منافع الموظفين (IAS 19)-auditdose292.mp4",
  "t": "منافع الموظفين — خطط المنافع المحددة والاكتواري",
  "c": "IAS 19",
  "d": "4:19",
  "p": "55-منافع الموظفين (IAS 19)-auditdose292-hq.webp"
 },
 "56": {
  "f": "56-أسعار صرف العملات الأجنبية (IAS 21)-auditdose293.mp4",
  "t": "آثار تغيرات أسعار صرف العملات الأجنبية — العملة الوظيفية والترجمة",
  "c": "IAS 21",
  "d": "4:33",
  "p": "56-أسعار صرف العملات الأجنبية (IAS 21)-auditdose293-hq.webp"
 },
 "57": {
  "f": "57-تكاليف الاقتراض (IAS 23)-auditdose293.mp4",
  "t": "تكاليف الاقتراض — الرسملة على الأصول المؤهلة",
  "c": "IAS 23",
  "d": "3:39",
  "p": "57-تكاليف الاقتراض (IAS 23)-auditdose293-hq.webp"
 },
 "58": {
  "f": "58-الإفصاحات عن الأطراف ذات العلاقة (IAS 24)-auditdose293.mp4",
  "t": "الإفصاحات عن الأطراف ذات العلاقة — مين وبيتفصح عن إيه",
  "c": "IAS 24",
  "d": "4:50",
  "p": "58-الإفصاحات عن الأطراف ذات العلاقة (IAS 24)-auditdose293-hq.webp"
 },
 "59": {
  "f": "59-الهبوط في قيمة الأصول (IAS 36)-auditdose293.mp4",
  "t": "الهبوط في قيمة الأصول — المبلغ القابل للاسترداد ووحدات النقد",
  "c": "IAS 36",
  "d": "3:31",
  "p": "59-الهبوط في قيمة الأصول (IAS 36)-auditdose293-hq.webp"
 },
 "60": {
  "f": "60-التقارير المالية المرحلية (IAS 34)-auditdose293.mp4",
  "t": "التقارير المالية المرحلية — قوائم مختصرة بنفس سياسات السنوية",
  "c": "IAS 34",
  "d": "4:32",
  "p": "60-التقارير المالية المرحلية (IAS 34)-auditdose293-hq.webp"
 },
 "61": {
  "f": "61-المخصصات والالتزامات والأصول المحتملة (IAS 37)-auditdose293.mp4",
  "t": "المخصصات والالتزامات والأصول المحتملة — الاعتراف والقياس",
  "c": "IAS 37",
  "d": "3:50",
  "p": "61-المخصصات والالتزامات والأصول المحتملة (IAS 37)-auditdose293-hq.webp"
 },
 "62": {
  "f": "62-الأصول غير الملموسة (IAS 38)-auditdose293.mp4",
  "t": "الأصول غير الملموسة — البحث والتطوير والاعتراف",
  "c": "IAS 38",
  "d": "4:06",
  "p": "62-الأصول غير الملموسة (IAS 38)-auditdose293-hq.webp"
 },
 "63": {
  "f": "63-العقارات الاستثمارية (IAS 40)-auditdose293.mp4",
  "t": "العقارات الاستثمارية — نموذج القيمة العادلة أو التكلفة",
  "c": "IAS 40",
  "d": "3:59",
  "p": "63-العقارات الاستثمارية (IAS 40)-auditdose293-hq.webp"
 },
 "64": {
  "f": "64-اندماج الأعمال (IFRS 3)-auditdose293.mp4",
  "t": "اندماج الأعمال — طريقة الاستحواذ والشهرة",
  "c": "IFRS 3",
  "d": "3:49",
  "p": "64-اندماج الأعمال (IFRS 3)-auditdose293-hq.webp"
 },
 "65": {
  "f": "65-الإفصاحات عن الأدوات المالية (IFRS 7)-auditdose293.mp4",
  "t": "الإفصاحات عن الأدوات المالية — الأهمية والمخاطر",
  "c": "IFRS 7",
  "d": "4:16",
  "p": "65-الإفصاحات عن الأدوات المالية (IFRS 7)-auditdose293-hq.webp"
 },
 "66": {
  "f": "66-الأدوات المالية (IFRS 9)-auditdose280.mp4",
  "t": "الأدوات المالية — التصنيف والقياس وخسائر الائتمان المتوقعة",
  "c": "IFRS 9",
  "d": "6:05",
  "p": "66-الأدوات المالية (IFRS 9)-auditdose280-hq.webp"
 },
 "67": {
  "f": "67-القوائم المالية الموحدة (IFRS 10)-auditdose295.mp4",
  "t": "القوائم المالية الموحدة — نموذج السيطرة الواحد",
  "c": "IFRS 10",
  "d": "4:50",
  "p": "67-القوائم المالية الموحدة (IFRS 10)-auditdose295-hq.webp"
 },
 "68": {
  "f": "68-قياس القيمة العادلة (IFRS 13)-auditdose295.mp4",
  "t": "قياس القيمة العادلة — سعر الخروج والتسلسل الهرمي",
  "c": "IFRS 13",
  "d": "4:00",
  "p": "68-قياس القيمة العادلة (IFRS 13)-auditdose295-hq.webp"
 },
 "69": {
  "f": "69-الإيراد من العقود مع العملاء (IFRS 15)-auditdose295.mp4",
  "t": "الإيراد من العقود مع العملاء — نموذج الخطوات الخمس",
  "c": "IFRS 15",
  "d": "5:21",
  "p": "69-الإيراد من العقود مع العملاء (IFRS 15)-auditdose295-hq.webp"
 },
 "70": {
  "f": "70-عقود الإيجار (IFRS 16)-auditdose295.mp4",
  "t": "عقود الإيجار — أصل حق الاستخدام والتزام الإيجار",
  "c": "IFRS 16",
  "d": "4:38",
  "p": "70-عقود الإيجار (IFRS 16)-auditdose295-hq.webp"
 },
 "71": {
  "f": "71-العرض والإفصاح في القوائم المالية (IFRS 18)-auditdose295.mp4",
  "t": "العرض والإفصاح في القوائم المالية — تصنيفات قائمة الدخل الجديدة",
  "c": "IFRS 18",
  "d": "5:23",
  "p": "71-العرض والإفصاح في القوائم المالية (IFRS 18)-auditdose295-hq.webp"
 },
 "72": {
  "f": "72-الإيراد غير المفوَّتر وأرصدة العقود-auditdose295.mp4",
  "t": "الإيراد غير المفوَّتر وأرصدة العقود",
  "c": "IFRS 15 · IFRS 9",
  "d": "4:05",
  "p": "72-الإيراد غير المفوَّتر وأرصدة العقود-auditdose295-hq.webp"
 },
 "73": {
  "f": "73-الدخل الشامل الآخر (OCI)-auditdose353.mp4",
  "t": "الدخل الشامل الآخر — ما يُرحَّل وما لا يُرحَّل أبدًا",
  "c": "IAS 1 · IFRS 9 · IAS 16 · IAS 19 · IAS 21",
  "d": "4:38",
  "p": "73-الدخل الشامل الآخر (OCI)-auditdose353.jpg"
 },
 "74": {
  "f": "74-التقدير والحكم وتقييم الإدارة-auditdose295.mp4",
  "t": "التقدير والحكم وتقييم الإدارة — إزاي تفرّق بينهم؟",
  "c": "IAS 1 · IAS 8 · ISA 540",
  "d": "3:56",
  "p": "74-التقدير والحكم وتقييم الإدارة-auditdose295-hq.webp"
 },
 "75": {
  "f": "75-ملاحظات الفحص المتكررة (SOCPA)-auditdose295.mp4",
  "t": "عيادة SOCPA — ملاحظات الفحص المتكررة",
  "c": "SOCPA · ISQM 1 · ISA 230",
  "d": "3:04",
  "p": "75-ملاحظات الفحص المتكررة (SOCPA)-auditdose295-hq.webp"
 },
 "76": {
  "f": "76-التحقيق الجنائي-auditdose336.mp4",
  "t": "التحقيق الجنائي — لما الاشتباه يبقى ارتباط",
  "c": "ISRS 4400 · ISA 240 (contrast) · IESBA",
  "d": "2:36",
  "p": "76-التحقيق الجنائي-auditdose336-hq.webp"
 },
 "77": {
  "f": "77-الفحص النافي للجهالة-auditdose339.mp4",
  "t": "الفحص النافي للجهالة — السعر ورا الأرقام",
  "c": "ISRS 4400 · ISAE 3000 (contrast) · Engagement terms",
  "d": "3:52",
  "p": "77-الفحص النافي للجهالة-auditdose339-hq.webp"
 },
 "78": {
  "f": "78-الترتيبات المشتركة-auditdose297.mp4",
  "t": "الترتيبات المشتركة — عملية مشتركة ولا مشروع مشترك؟",
  "c": "IFRS 11 · IAS 28 · IFRS 12",
  "d": "4:44",
  "p": "78-الترتيبات المشتركة-auditdose297-hq.webp"
 },
 "79": {
  "f": "79-غسل الأموال-auditdose339.mp4",
  "t": "غسل الأموال — من الاشتباه للإبلاغ",
  "c": "Saudi AML Law · ISA 250 · IESBA NOCLAR §360",
  "d": "4:11",
  "p": "79-غسل الأموال-auditdose339-hq.webp"
 },
 "80": {
  "f": "80-تأكيد معلومات الاستدامة-auditdose297.mp4",
  "t": "تأكيد معلومات الاستدامة — ISSA 5000",
  "c": "ISSA 5000 · IFRS S1/S2 · ISAE 3000",
  "d": "4:58",
  "p": "80-تأكيد معلومات الاستدامة-auditdose297-hq.webp"
 },
 "81": {
  "f": "81-إدارة المكتب: المناقصات والأتعاب والاستمرار-auditdose297.mp4",
  "t": "إدارة المكتب: المناقصات والأتعاب وقرار الاستمرار",
  "c": "ISQM 1 · ISA 210 · IESBA §§320, 330, 410",
  "d": "8:24",
  "p": "81-إدارة المكتب: المناقصات والأتعاب والاستمرار-auditdose297-hq.webp"
 },
 "82": {
  "f": "82-تحليلات البيانات: من العينة للمجتمع كله-auditdose297.mp4",
  "t": "تحليلات البيانات: من العينة للمجتمع كله",
  "c": "ISA 500 · ISA 520 · ISA 530",
  "d": "8:35",
  "p": "82-تحليلات البيانات: من العينة للمجتمع كله-auditdose297-hq.webp"
 },
 "83": {
  "f": "83-جسر الإفصاح IFRS S1 وS2-auditdose377.mp4",
  "t": "جسر الإفصاح: IFRS S1 وS2",
  "c": "IFRS S1 · IFRS S2 · ISSA 5000",
  "d": "11:05",
  "p": "83-جسر الإفصاح IFRS S1 وS2-auditdose377-hq.webp"
 },
 "84": {
  "f": "84-الإجراءات المتفق عليها-auditdose377.mp4",
  "t": "الإجراءات المتفق عليها — ISRS 4400",
  "c": "ISRS 4400 (Revised) · ISQM 1",
  "d": "7:31",
  "p": "84-الإجراءات المتفق عليها-auditdose377-hq.webp"
 },
 "85": {
  "f": "85-قيد النطاق وسلّم ISA 705-auditdose377.mp4",
  "t": "قيد النطاق وسلّم ISA 705",
  "c": "ISA 705 · ISA 210",
  "d": "9:13",
  "p": "85-قيد النطاق وسلّم ISA 705-auditdose377-hq.webp"
 },
 "86": {
  "f": "86-الأخلاقيات والاستقلالية-auditdose388.mp4",
  "t": "الأخلاقيات والاستقلالية — مدونة IESBA",
  "c": "IESBA Code",
  "d": "8:51",
  "p": "86-الأخلاقيات والاستقلالية-auditdose388-hq.webp"
 },
 "87": {
  "f": "87-نظام إدارة الجودة-auditdose388.mp4",
  "t": "نظام إدارة الجودة — ISQM 1 وISQM 2",
  "c": "ISQM 1 · ISQM 2",
  "d": "8:09",
  "p": "87-نظام إدارة الجودة-auditdose388-hq.webp"
 },
 "88": {
  "f": "88-الغش ISA 240 المعدّل-auditdose388.mp4",
  "t": "الغش — ISA 240 (المعدّل): إيه اللي اتغيّر فعلًا",
  "c": "ISA 240 (Revised)",
  "d": "10:11",
  "p": "88-الغش ISA 240 المعدّل-auditdose388-hq.webp"
 },
 "89": {
  "f": "89-اختبار قيود اليومية-auditdose390.mp4",
  "t": "اختبار قيود اليومية وتجاوز الإدارة — ISA 240",
  "c": "ISA 240",
  "d": "9:30",
  "p": "89-اختبار قيود اليومية-auditdose390-hq.webp"
 },
 "90": {
  "f": "90-المسؤولية القانونية للمراجع-auditdose390.mp4",
  "t": "المسؤولية القانونية للمراجع — نظام الشركات السعودي",
  "c": "Companies Law Art. 20(7)",
  "d": "9:15",
  "p": "90-المسؤولية القانونية للمراجع-auditdose390-hq.webp"
 },
 "91": {
  "f": "91-تقنية الامتحان وترتيب المخاطر-auditdose390.mp4",
  "t": "تقنية الامتحان — ترتيب المخاطر في سؤال تخطيط كبير",
  "c": "ISA 315 · ISA 330 · ISA 240",
  "d": "9:08",
  "p": "91-تقنية الامتحان وترتيب المخاطر-auditdose390-hq.webp"
 },
 "92": {
  "f": "92-مذكرة الإحاطة-auditdose393.mp4",
  "t": "مذكرة الإحاطة — الحس التجاري في صفحة واحدة",
  "c": "ISA 230 · IAS 2 · IAS 10",
  "d": "9:42",
  "p": "92-مذكرة الإحاطة-auditdose393-hq.webp"
 },
 "93": {
  "f": "93-المراجعة المشتركة والعابرة للحدود-auditdose393.mp4",
  "t": "المراجعة المشتركة والعابرة للحدود — توقيعان ومسؤولية واحدة",
  "c": "ISA 600 · ISA 450",
  "d": "10:06",
  "p": "93-المراجعة المشتركة والعابرة للحدود-auditdose393-hq.webp"
 },
 "94": {
  "f": "94-التنظيم والحوكمة-auditdose393.mp4",
  "t": "التنظيم والحوكمة — خمس طبقات ومسؤولية كل طبقة",
  "c": "CMA Governance · ISA 700",
  "d": "10:03",
  "p": "94-التنظيم والحوكمة-auditdose393-hq.webp"
 },
 "95": {
  "f": "95-مخاطر الأعمال والمناخ والذكاء الاصطناعي-auditdose393.mp4",
  "t": "مخاطر الأعمال والمناخ والذكاء الاصطناعي — من الإشارة للقناة",
  "c": "ISA 315 · ISA 500 · ISA 540",
  "d": "8:48",
  "p": "95-مخاطر الأعمال والمناخ والذكاء الاصطناعي-auditdose393-hq.webp"
 },
 "96": {
  "f": "96-مخاوف مراجعي المكونات-auditdose404.mp4",
  "t": "مخاوف مراجعي المكونات — الباقي غير المغطى",
  "c": "ISA 600 (Revised)",
  "d": "11:24",
  "p": "96-مخاوف مراجعي المكونات-auditdose404-hq.webp"
 },
 "97": {
  "f": "97-التجميع والمعلومات التصورية-auditdose404.mp4",
  "t": "التجميع والمعلومات التصورية — صفر تأكيد ولا تأكيد معقول",
  "c": "ISRS 4410 · ISAE 3420",
  "d": "10:37",
  "p": "97-التجميع والمعلومات التصورية-auditdose404-hq.webp"
 },
 "98": {
  "f": "98-مخزون لدى الغير-auditdose404.mp4",
  "t": "مخزون لدى الغير — صوت الحائز وعين المراجع",
  "c": "ISA 501 · ISA 505 · IAS 2",
  "d": "11:21",
  "p": "98-مخزون لدى الغير-auditdose404-hq.webp"
 },
 "99": {
  "f": "99-حالات الحكم المهني-auditdose413.mp4",
  "t": "حالات الحكم المهني — ميزان بكفتين",
  "c": "ISA 200 · ISA 450",
  "d": "8:56",
  "p": "99-حالات الحكم المهني-auditdose413-hq.webp"
 },
 "100": {
  "f": "100-مختبر معلومات المنشأة-auditdose413.mp4",
  "t": "مختبر IPE — الخريطة ووسيلة إيضاحها",
  "c": "ISA 500",
  "d": "8:36",
  "p": "100-مختبر معلومات المنشأة-auditdose413-hq.webp"
 },
 "101": {
  "f": "101-معمل مؤشرات الأداء-auditdose432.mp4",
  "t": "معمل KPI — نسبة إشغال تحت الفحص",
  "c": "ISAE 3000",
  "d": "10:45",
  "p": "101-معمل مؤشرات الأداء-auditdose432-hq.webp"
 },
 "102": {
  "f": "102-منشئ قائمة الطلبات-auditdose413.mp4",
  "t": "منشئ PBC — لوحة مواعيد حية",
  "c": "ISA 500 · ISA 505",
  "d": "8:36",
  "p": "102-منشئ قائمة الطلبات-auditdose413-hq.webp"
 },
 "103": {
  "f": "103-غرفة مراجعة الملف-auditdose413.mp4",
  "t": "غرفة مراجعة الملف — ثلاثة عشر مصباحًا",
  "c": "ISA 220 (Revised) · ISA 230",
  "d": "8:20",
  "p": "103-غرفة مراجعة الملف-auditdose413-hq.webp"
 },
 "104": {
  "f": "104-إجراءات الإفلاس-auditdose444.mp4",
  "t": "إجراءات الإفلاس السعودية — سمّي الإجراء ومين بيدير",
  "c": "ISA 570",
  "d": "12:46",
  "p": "104-إجراءات الإفلاس-auditdose444-hq.webp"
 }
};
  const script = document.currentScript;
  const base = script && (script.getAttribute("src") || "").startsWith("/") ? "/media/videos/" : "media/videos/";
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  /* bd9-try-case-v2: per-video link to the matching case/lab or lesson (B-D9). Unmapped videos have no confident match and get no link. BD9-01 exact labels 47/51/68; BD9-03 aria-label carries the localized destination title for every link. */
  const TRY = {"1":["/learn/acceptance/","lesson"],"2":["/planlab/","case"],"3":["/learn/materiality/","lesson"],"4":["/assertions/","case"],"5":["/learn/fraud/","lesson"],"6":["/learn/controls/","lesson"],"7":["/itgclab/","case"],"8":["/learn/deficiency-severity/","lesson"],"9":["/learn/governance-comm/","lesson"],"10":["/learn/noclar/","lesson"],"11":["/learn/assurance/","lesson"],"12":["/sampling/","case"],"13":["/analyticslab/","case"],"14":["/estcases/","case"],"15":["/learn/recognition/","lesson"],"16":["/groupaudit/","case"],"17":["/learn/using-experts/","lesson"],"18":["/learn/report/","lesson"],"19":["/learn/report/","lesson"],"20":["/misstatements/","case"],"21":["/provisionslab/","case"],"22":["/learn/groups/","lesson"],"23":["/learn/compilation-proforma/","lesson"],"25":["/reviewroom/","case"],"26":["/bankconfirm/","case"],"27":["/inventorylab/","case"],"29":["/sampling/","case"],"30":["/estcases/","case"],"31":["/relatedparties/","case"],"32":["/learn/report/","lesson"],"33":["/reportdoc/","case"],"34":["/reportdoc/","case"],"35":["/reportdoc/","case"],"36":["/quality/","case"],"37":["/learn/groups/","lesson"],"38":["/reportdoc/","case"],"39":["/reportdoc/","case"],"40":["/reportdoc/","case"],"44":["/learn/assurance/","lesson"],"45":["/learn/soc-isae-service-organisation-reports/","lesson"],"46":["/pfiworkshop/","case"],"47":["/ecllab/","case"],"48":["/statements/","case"],"49":["/inventorylab/","case"],"50":["/statements/","case"],"51":["/estimates/","case"],"52":["/learn/report/","lesson"],"54":["/capexpack/","case"],"57":["/capexpack/","case"],"58":["/relatedparties/","case"],"61":["/provisionslab/","case"],"64":["/acquisition/","case"],"66":["/ecllab/","case"],"67":["/learn/reporting/","lesson"],"68":["/estcases/","case"],"69":["/revenuedesk/","case"],"71":["/ifrs18/","case"],"72":["/unbilled/","case"],"73":["/oci/","case"],"74":["/estimates/","case"],"75":["/socpaclinic/","case"],"76":["/learn/forensic/","lesson"],"77":["/ddscope/","case"],"78":["/jointarr/","case"],"79":["/amlcase/","case"],"80":["/issalab/","case"],"82":["/analyticslab/","case"],"83":["/learn/ifrs-s1-s2-bridge/","lesson"],"84":["/learn/aup-engagement/","lesson"],"85":["/learn/scope-limitation/","lesson"],"86":["/learn/ethics-independence/","lesson"],"87":["/learn/soqm-system/","lesson"],"88":["/learn/isa240-revised/","lesson"],"89":["/jelab/","case"],"90":["/learn/auditor-liability/","lesson"],"91":["/learn/exam-technique/","lesson"],"92":["/learn/briefing-note/","lesson"],"93":["/learn/joint-transnational-audits/","lesson"],"94":["/learn/regulation-governance/","lesson"],"95":["/learn/business-climate-ai-risk/","lesson"],"96":["/learn/component-concerns/","lesson"],"97":["/learn/compilation-proforma/","lesson"],"98":["/learn/inventory-third-party/","lesson"],"99":["/judgement/","case"],"100":["/ipelab/","case"],"101":["/kpilab/","case"],"102":["/pbcbuilder/","case"],"103":["/reviewroom/","case"],"104":["/learn/saudi-bankruptcy-auditor/","lesson"]};
  const TRY_LABEL = {case:"جرّب الحالة بنفسك",lesson:"تدرّب في الدرس"};
  const TRY_SPECIAL = {"47":"جرّب مختبر الخسائر الائتمانية المتوقعة","51":"استكشف وحدة التقديرات المحاسبية","68":"استكشف حالات مرتبطة بالتقديرات"};
  const TRY_DEST = {"/acquisition/":"ورشة مراجعة الاستحواذ — IFRS 3 على أرض الواقع","/amlcase/":"وحدة حالة غسل الأموال والإبلاغ","/analyticslab/":"مختبر المراجعة التحليلية","/assertions/":"الإقرارات (Assertions) — من الخطر إلى الإجراء","/bankconfirm/":"تشريح المصادقة البنكية: الفئات السبع","/capexpack/":"حزمة أدلة المشروعات الرأسمالية","/ddscope/":"منشئ نطاق الفحص النافي للجهالة","/ecllab/":"مختبر ECL — المنهج العام وفخ اكتمال النطاق","/estcases/":"حالات التقديرات الأربع — ISA 540","/estimates/":"التقديرات والأحكام المحاسبية وتقييمات الإدارة","/groupaudit/":"ورشة مراجعة المجموعة والأهمية النسبية","/ifrs18/":"مختبر IFRS 18 للعرض والإفصاح","/inventorylab/":"مختبر ترحيل المخزون وفروق الجرد","/ipelab/":"مختبر IPE — اصطد خطأ تقرير الأعمار","/issalab/":"معمل دورة حياة ISSA 5000","/itgclab/":"مختبر ITGC وقرار الاعتماد","/jelab/":"معمل اختيار قيود اليومية (ISA 240)","/jointarr/":"الترتيبات المشتركة: عملية أم مشروع؟","/judgement/":"تقييمات الحكم المهني — سبع حالات","/kpilab/":"معمل تأكيد مؤشرات الأداء KPI","/learn/acceptance/":"قبول الارتباط والاستقلال","/learn/assurance/":"أساسيات ارتباطات التأكيد — ISAE 3000","/learn/auditor-liability/":"المسؤولية القانونية للمراجع","/learn/aup-engagement/":"الإجراءات المتفق عليها — ISRS 4400","/learn/briefing-note/":"مذكرة الإحاطة والحس التجاري","/learn/business-climate-ai-risk/":"مخاطر الأعمال والمناخ والذكاء الاصطناعي في تقييم المخاطر","/learn/compilation-proforma/":"التجميع والمعلومات التصورية: بلا تأكيد ولا بتأكيد معقول؟","/learn/component-concerns/":"مخاوف مراجعي المكونات والبواقي غير المشمولة — ISA 600","/learn/controls/":"الرقابة وتقنية المعلومات","/learn/deficiency-severity/":"خطورة أوجه القصور في الرقابة الداخلية","/learn/ethics-independence/":"الأخلاقيات والاستقلالية: التهديدات الخمسة والضمانات","/learn/exam-technique/":"تقنية الامتحان: ترتيب مخاطر السؤال الأول","/learn/forensic/":"المراجعة الجنائية والتحقيقات في الاحتيال","/learn/fraud/":"الغش والأطراف ذات العلاقة","/learn/governance-comm/":"التواصل مع المكلفين بالحوكمة: تحديد الطرف الصحيح وبناء حوار ثنائي الاتجاه","/learn/groups/":"المجموعات والفحص","/learn/ifrs-s1-s2-bridge/":"IFRS S1 وS2 عمليًا: من الإفصاح العام إلى أرقام قابلة للمراجعة","/learn/inventory-third-party/":"المخزون لدى الغير: التأكيد والحضور لدى الحافظ","/learn/isa240-revised/":"ISA 240 (المعدّل) — ما الذي تغيّر فعلًا","/learn/joint-transnational-audits/":"المراجعة المشتركة والمراجعة العابرة للحدود","/learn/materiality/":"الأهمية النسبية والتحريفات","/learn/noclar/":"عدم الالتزام بالقوانين والأنظمة (NOCLAR): مسؤولية المراجع ومسار الاستجابة","/learn/recognition/":"الاعتراف والقياس","/learn/regulation-governance/":"التنظيم كمنظومة والحوكمة ولجنة المراجعة","/learn/report/":"الإقفال والرأي والجودة","/learn/reporting/":"الأصول والتوحيد والعرض","/learn/saudi-bankruptcy-auditor/":"إجراءات الإفلاس في السعودية: المراجع يعمل إيه مع كل إجراء؟","/learn/scope-limitation/":"سلّم تصعيد قيود الإدارة المفروضة بعد القبول — ISA 705","/learn/soc-isae-service-organisation-reports/":"تقارير SOC وISAE 3402: ما الذي يثبته تقرير مزود الخدمة فعلًا؟","/learn/soqm-system/":"نظام إدارة الجودة من خلال المتابعة والمعالجة","/learn/using-experts/":"شغل الخبراء: خبير الإدارة ولا خبير المراجع؟ وإيه اللي تقدر تستخدمه وإيه اللي لازم تختبره بنفسك؟","/misstatements/":"مختبر تكميم التحريفات — الجدولان A وB","/oci/":"الدخل الشامل الآخر (OCI)","/pbcbuilder/":"منشئ قائمة المستندات المطلوبة (PBC)","/pfiworkshop/":"ورشة المعلومات المالية المستقبلية","/planlab/":"مختبر التخطيط: من التحليلات إلى الخطة","/provisionslab/":"مختبر حركة المخصصات","/quality/":"غرفة الجودة وقرار الإصدار","/relatedparties/":"الأطراف ذات العلاقة — IAS 24 في السعودية","/reportdoc/":"تقرير المراجع كمستند — ISA 700","/revenuedesk/":"مختبر أدلة الإيرادات","/reviewroom/":"غرفة مراجعة الملف","/sampling/":"استوديو العينات وأدلة المراجعة","/socpaclinic/":"عيادة ملاحظات فحص الجودة SOCPA","/statements/":"مختبر القوائم المالية","/unbilled/":"الإيراد غير المفوَّتر وأرصدة العقود"};
  function tryLink(n) {
    const t = TRY[n];
    if (!t) return "";
    if (window.location && window.location.pathname === t[0]) return "";
    const label = TRY_SPECIAL[n] || TRY_LABEL[t[1]];
    const aria = label + ": " + (TRY_DEST[t[0]] || t[0]);
    return '<p class="academy-video-try"><a href="' + t[0] +
      '" aria-label="' + aria.replace(/"/g, "&quot;") + '">' +
      label + " ←</a></p>";
  }
  function figure(n, gallery) {
    const v = VIDEOS[n];
    if (!v) return "";
    return '<figure class="academy-video"' + (gallery && /^\d+$/.test(n) ? ' id="v-' + n + '"' : '') + '><figcaption>' + (gallery ? '' : '<span class="pill">فيديو قصير</span> ') + '<strong>' + esc(v.t) + '</strong> <small class="muted" dir="ltr">' + esc(v.c) + " · " + v.d + '</small></figcaption>' +
      '<video controls preload="none" playsinline data-poster="' + base + encodeURI(v.p) + '" src="' + base + encodeURI(v.f) + '" aria-label="' + esc(v.t) + '"></video>' + tryLink(n) + '</figure>';
  }
  function fill(slot) {
    if (slot.dataset.videoDone) return;
    slot.dataset.videoDone = "1";
    const figs = String(slot.dataset.academyVideo || "").split(",").map(x => figure(x.trim(), slot.dataset.videoGallery === "1")).join("");
    slot.innerHTML = figs ? figs + '<p class="muted academy-video-note">ملاحظة: التعليق الصوتي في فيديوهات جرعة مراجعة صوت اصطناعي مولّد آليًا، ولا تُرفق ملفات ترجمة منفصلة — حيث يوجد للفيديو درس موضوع داخل جرعة مراجعة، فالنص الكامل للفيديو هو نص ذلك الدرس.</p>' : "";
  }
  const posterObserver = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const vid = e.target;
      if (vid.dataset.poster) { vid.poster = vid.dataset.poster; delete vid.dataset.poster; }
      posterObserver.unobserve(vid);
    });
  }, { rootMargin: "400px" }) : null;
  const posterSeen = new WeakSet();
  function lazyPosters(root) {
    (root || document).querySelectorAll("video[data-poster]").forEach(vid => {
      if (posterSeen.has(vid)) return;
      posterSeen.add(vid);
      if (posterObserver) posterObserver.observe(vid);
      else { vid.poster = vid.dataset.poster; delete vid.dataset.poster; }
    });
  }
  function scan(root) {
    (root || document).querySelectorAll("[data-academy-video]").forEach(fill);
    lazyPosters(root);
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
/*chaptered-videos-count*/window.__CHAPTERED_VIDEOS=60;/* derived: chapters.js DATA keys in videos manifest; regenerate on video/chapters publish */
/*vchapters-loader*/
(function () {
  "use strict";
  var self = document.currentScript;
  var src = (self && self.getAttribute("src")) || "/assets/videos.js";
  /* chapters data bust = videos.js own ?v= : a video publish that
     busts videos.js automatically busts chapters.js/css too.
     (Hardcoded B served pre-101 cached chapters.js live, D432.) */
  var B = ((src.match(/[?&]v=([^&]+)/) || [])[1]) || "20261211-vchapters4-blobseek", loaded = false;
  var base = src.replace(/videos\.js.*$/, "");
  function load() {
    if (loaded) return; loaded = true;
    var css = document.createElement("link");
    css.rel = "stylesheet"; css.href = base + "chapters.css?v=" + B;
    document.head.appendChild(css);
    var js = document.createElement("script");
    js.src = base + "chapters.js?v=" + B; js.defer = true;
    document.body.appendChild(js);
  }
  function watch() {
    var figs = document.querySelectorAll(".academy-video:not([data-vch-watched])");
    if (!figs.length) return;
    if (!("IntersectionObserver" in window)) { load(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.disconnect(); load(); }
      });
    }, { rootMargin: "400px" });
    figs.forEach(function (f) { f.dataset.vchWatched = "1"; io.observe(f); });
  }
  var queued = false;
  var mo = new MutationObserver(function () {
    if (loaded || queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; watch(); });
  });
  function start() {
    watch();
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
/*/vchapters-loader*/
