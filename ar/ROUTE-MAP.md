# Route Map — Audit Academy: hash routes → real paths (Arabic pilot, build-v5-routes)

Every section of the current single-page app (`https://abdelrahman-audit-academy.pages.dev/#<section>`)
gets a real, prerendered page at `/<section>/`. The home section stays at the root `/`.
Paths are the section ids themselves, so the mapping is mechanical and reversible.

| # | Legacy hash route | Real path | Section (Arabic title) |
|---|---|---|---|
| 1 | `#home` | `/` | الرئيسية |
| 2 | `#catalog` | `/catalog/` | دليل الأكاديمية |
| 3 | `#roadmap` | `/roadmap/` | خطة التعلّم |
| 4 | `#learn` | `/learn/` | مسارات التعلم |
| 5 | `#progress` | `/progress/` | التقدم والملاحظات |
| 6 | `#engagement` | `/engagement/` | ارتباط مراجعة عقاري |
| 7 | `#statements` | `/statements/` | مختبر القوائم المالية |
| 8 | `#ifrs18` | `/ifrs18/` | مختبر IFRS 18 للعرض والإفصاح |
| 9 | `#reportdoc` | `/reportdoc/` | تقرير المراجع كمستند — ISA 700 وISA 720 وISA 710 وISRE 2410 |
| 10 | `#calculators` | `/calculators/` | المحاكيات والحاسبات |
| 11 | `#map` | `/map/` | خريطة المخاطر والأدلة |
| 12 | `#practicehub` | `/practicehub/` | مركز التطبيق المهني |
| 13 | `#quality` | `/quality/` | غرفة الجودة وقرار الإصدار |
| 14 | `#sampling` | `/sampling/` | استوديو العينات وأدلة المراجعة |
| 15 | `#revenuedesk` | `/revenuedesk/` | معمل أدلة الإيرادات |
| 16 | `#reviewroom` | `/reviewroom/` | غرفة مراجعة الملف |
| 17 | `#policyregister` | `/policyregister/` | سياسات الجودة والاستقلال — إطار عام |
| 18 | `#itemexam` | `/itemexam/` | فحص البنود |
| 19 | `#oci` | `/oci/` | الدخل الشامل الآخر (OCI) |
| 20 | `#estimates` | `/estimates/` | التقديرات والأحكام المحاسبية وتقييمات الإدارة |
| 21 | `#assertions` | `/assertions/` | الإقرارات (Assertions) — من الخطر إلى الإجراء |
| 22 | `#companies` | `/companies/` | التطبيق على الشركات |
| 23 | `#documents` | `/documents/` | المكتبة المفتوحة — 59 مصدرًا مجانيًا |
| 24 | `#standards` | `/standards/` | المعايير الكاملة |
| 25 | `#prolibrary` | `/prolibrary/` | أدلة مهنية مختارة |
| 26 | `#library` | `/library/` | الدروس والحالات التطبيقية |
| 27 | `#glossary` | `/glossary/` | قاموس المصطلحات |
| 28 | `#sources` | `/sources/` | المصادر وطريقة الاستخدام |
| 29 | `#isa315` | `/isa315/` | ملخص معيار المراجعة 315 |
| 30 | `#judgement` | `/judgement/` | تقييمات الحكم المهني |

Existing static page kept as-is: `/reference.html` (the legacy reference document, linked and iframed by `/library/`).

## How legacy hash links are handled

A small boot script is embedded in every prerendered page (it runs before `Academy.start()`):

- **On the root page (`/`)**: an incoming legacy hash is redirected to the real path —
  `/#standards` → `/standards/`, and `/#standards/std-row-IFRS-15` → `/standards/#std-row-IFRS-15`.
  Unknown section ids fall through to the app, which shows its usual "section not found" notice.
- **On a section page (`/<id>/`)**: the script converts the URL into the app's hash route
  (`history.replaceState` to `#<id>` or `#<id>/<anchor>`), removes the prerendered static section,
  and the existing app boots into exactly that section. Both anchor forms are accepted:
  `/standards/#std-row-IFRS-15` and `/standards/#standards/std-row-IFRS-15`.
- **With JavaScript disabled** nothing redirects: the served HTML already contains the section's
  full content, and the shell's navigation links point at the real paths above.

## Anchor mapping

In-app anchors keep working with the anchor moved after the path:
`#<section>/<anchor>` → `/<section>/#<anchor>`
(e.g. `#calculators/calc-materiality` → `/calculators/#calc-materiality`).
All internal links inside the prerendered content were rewritten to this form.

## Language switcher

**Current tree state (Decision 30, 2026-12-01 — Stage 2 follow-up, prepared but NOT yet
deployed):** the English build has now received the same v5 treatment
(`build-en-v5-routes/`), so this tree has been regenerated with the switcher pointing at
the **same real path** on the English domain, e.g. `/standards/` →
`https://audit-academy-en.pages.dev/standards/` (home → the English root), and the full
`hreflang` set restored on every page (`ar` → self, `en` → the English path,
`x-default` → Arabic). **Deploy ordering is mandatory:** this tree
(`deploy-v5-hreflang.zip`) must be deployed only AFTER the English v5 build is live —
before that, its switcher/hreflang targets would 404.

**Superseded interim (Decision 29):** while the English site was still hash-routed, the
switcher pointed at the same section's hash route on the English domain and pages carried
`hreflang` for `ar` and `x-default` only. (The Stage-1 pilot originally pointed the
switcher at same-path English URLs; that was corrected before production — see
`V5-PROD-COMPARISON.md`.)

## Sitemap

`sitemap.xml` lists all 28 route URLs above plus `/reference.html` (29 URLs).
