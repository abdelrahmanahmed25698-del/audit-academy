# Stage 1 Report — Real routes + prerender, Arabic pilot (build-v5-routes)

**Status: complete as a preview candidate. Nothing was deployed; build-v2 and build-en are untouched.**

## What was built

- `build-v5-routes/` — a full copy of the site (assets, media, `reference.html`, `robots.txt`,
  `_headers`, `404.html`) in which the single-page shell is replaced by **28 prerendered pages**:
  the home page at `/` and one `/index.html` per section at `/<section>/` (see `ROUTE-MAP.md`).
- Each page's served HTML contains that section's **real rendered content** (headings, text, lists,
  tables) readable with JavaScript disabled, a unique `<title>` and meta description taken from the
  section itself, a canonical URL on `abdelrahman-audit-academy.pages.dev`, `hreflang` tags
  (ar → Arabic path, en → same path on `audit-academy-en.pages.dev`, x-default → Arabic), and a
  language-switcher link to the same path on the English domain.
- `sitemap.xml` — 29 URLs (28 routes + `/reference.html`).
- An embedded boot script per page hands the page over to the existing app when JS is available
  (sets the app's hash route, removes the prerendered node, app boots into that section) and
  redirects legacy `/#section[/anchor]` links from the root page to the real paths.

## Tooling used for prerendering

- **Real headless Chromium** (Playwright-bundled `chrome-headless-shell`, HeadlessChrome 159)
  driven over the Chrome DevTools Protocol from Node 24 (native WebSocket/fetch, no extra deps).
  The app's own scripts were executed against build-v2 served locally; for each section the fully
  rendered `<section class="view">` element was captured after its DOM size stabilised, then
  injected into that route's page. All 28 modules rendered with **zero console/render errors**.
  (The managed `/opt/meta-chromium/chrome` refuses headless startup — "Hatch WebGL domain policy
  is required" — so the Playwright shell was used instead.)
- Module inventory was enumerated independently in Node's `vm` with a stub `Academy.register`,
  loading build-v2's data/content modules in the app's own script order.
- Pipeline scripts are preserved in `~/workspace/academy-site/v5-tools/`
  (`enumerate.js`, `dump-defs.js`, `capture.js`, `recapture-standards.js`, `build.js`,
  `verify.js`, `smoke.js`) so the build is reproducible and Stage 2 can re-run it.
- One capture needed interaction: the standards catalog's default status filter ("effective")
  renders 123 of 131 entries. The prerender was captured with the filter set to **"all"**, so the
  static `/standards/` page contains **all 131 entries**. (After JS boot, the live app re-renders
  with its own default filter, exactly as production behaves today.)

## Per-route verification (static HTML, JS disabled)

Word counts are the visible text of the prerendered section in the served HTML.

| Path | Title (unique on every page ✓) | Words | Static content |
|---|---|---:|---|
| `/` | أكاديمية المراجعة والمحاسبة · عبدالرحمن أحمد | 352 | ✓ |
| `/catalog/` | دليل الأكاديمية | 744 | ✓ |
| `/roadmap/` | خطة التعلّم | 142 | ✓ (thin — interactive planner) |
| `/learn/` | مسارات التعلم | 552 | ✓ (paths/topics; questions are interactive — see below) |
| `/progress/` | التقدم والملاحظات | 305 | ✓ (empty-state shell; data is per-user localStorage) |
| `/engagement/` | ارتباط مراجعة عقاري | 3,436 | ✓ |
| `/statements/` | مختبر القوائم المالية | 1,335 | ✓ |
| `/ifrs18/` | مختبر IFRS 18 للعرض والإفصاح | 2,433 | ✓ |
| `/reportdoc/` | تقرير المراجع كمستند | 5,258 | ✓ |
| `/calculators/` | المحاكيات والحاسبات | 7,778 | ✓ (all 34 calculators' forms/text; results compute client-side) |
| `/map/` | خريطة المخاطر والأدلة | 259 | ✓ |
| `/practicehub/` | مركز التطبيق المهني | 109 | ✓ (thin — hub of interactive tools) |
| `/quality/` | غرفة الجودة وقرار الإصدار | 333 | ✓ |
| `/sampling/` | استوديو العينات وأدلة المراجعة | 114 | ✓ (thin — interactive studio) |
| `/revenuedesk/` | معمل أدلة الإيرادات | 401 | ✓ |
| `/reviewroom/` | غرفة مراجعة الملف | 1,241 | ✓ |
| `/policyregister/` | سياسات الجودة والاستقلال — إطار عام | 327 | ✓ |
| `/itemexam/` | فحص البنود | 31,459 | ✓ (all 51 items; body text sits in native `<details>`, expandable without JS) |
| `/oci/` | الدخل الشامل الآخر (OCI) | 2,088 | ✓ |
| `/estimates/` | التقديرات والأحكام المحاسبية وتقييمات الإدارة | 2,319 | ✓ |
| `/assertions/` | الإقرارات (Assertions) | 2,095 | ✓ (12 cards static; drill feedback interactive) |
| `/companies/` | التطبيق على الشركات | 3,642 | ✓ |
| `/documents/` | المكتبة المفتوحة — 59 مصدرًا مجانيًا | 2,651 | ✓ (59 source cards + 1 guide card) |
| `/standards/` | المعايير الكاملة | 8,232 | ✓ (all 131 entries — see tooling note) |
| `/prolibrary/` | أدلة مهنية مختارة | 1,216 | ✓ |
| `/library/` | الدروس والحالات التطبيقية | 50 | ✓ panel + iframe; the content itself is `/reference.html`, a fully static 594 KB document, linked directly and listed in the sitemap |
| `/glossary/` | قاموس المصطلحات | 2,431 | ✓ (all 55 terms) |
| `/sources/` | المصادر وطريقة الاستخدام | 288 | ✓ |

Smoke tests against the built site (headless Chromium) all passed: `/standards/` boots into the
standards view with no duplicate content and no page exceptions; `/calculators/#calc-materiality`
boots into calculators with the anchor route applied; `/#itemexam` redirects to `/itemexam/` and
boots; `/` boots home; with script execution disabled, `/itemexam/` shows its prerendered section.

## Inventory counts — measured from build-v2 vs the figures in circulation

| Inventory | Claimed | Measured in build-v2 | Verdict |
|---|---:|---:|---|
| Standards entries | 131 | **131** in the data module; 131 rows in prerendered `/standards/` (live app's default filter shows 123) | ✓ |
| Questions (question bank) | 201 | **201** = 43 authored case questions (`Academy.content.questions`) + 58 module questions (engagement 23, companies 12, calculators 11, reportdoc 7, ifrs18 5) + 100 legacy quiz (`referenceIndex.quiz`) | ✓ by data count |
| Calculators | 34 | **34** calculator anchors in the module definition; 34 calculator blocks rendered on `/calculators/` | ✓ |
| Item-exam line items | 51 | **51** items (`ix-<family>-NN`) rendered on `/itemexam/` | ✓ |
| Library sources | 59 | **59** source cards with external links on `/documents/` (+1 guide card) | ✓ |
| Lessons | 23 | **23** topics (`Academy.content.topics`) | ✓ |
| Glossary terms | 55 | **55** (`Academy.content.glossary`; 55 term headings on `/glossary/`) | ✓ |
| Reference topics | 123 | **Not reproducible.** `reference.html` has 16 lesson sections (+ intro) and 301 unique element ids; the reference search index holds 433 records (100 of them quiz). No unit in build-v2 yields 123 | ⚠ legacy figure — needs a definition or a correction wherever it is published |

## What could NOT be prerendered (still needs JS) — honest list

- **The 201 questions' texts** are not in any page's static HTML. The learn/practice flows render
  questions one at a time during a session; `/learn/` and `/practicehub/` prerender the learning
  paths, the 23 topics, role/mode pickers and instructions only. Making question texts indexable
  would need a dedicated static question index page — a content decision, not done here.
- **Calculator outputs** — forms, labels, explanations and defaults are static; computed results
  require JS, as in production today.
- **Saved progress, bookmarks, personal notes, backup/restore** — inherently per-user
  (localStorage). `/progress/` prerenders the page's empty-state text.
- **Site search** — the dialog is in the shell but results are generated at runtime; its generated
  result links still use hash hrefs (after boot, the app handles them in-page as today).
- **Interactive drills/feedback** (assertions drill, estimates case, engagement decisions,
  sampling studio) — prompts and source material are static where the app renders them initially;
  scoring/feedback is JS.
- **Thin pages** — `/sampling/` (114 words), `/practicehub/` (109), `/roadmap/` (142) are
  genuinely small initial renders of interactive tools. They were **not** padded with invented
  text; their static footprint is what the app itself renders first.

## Breakage found

- **In the app: none.** All 28 modules rendered cleanly (no render-error panels, no console
  exceptions) and the built pages passed the boot/redirect/no-JS smoke tests above.
- **Process note:** the managed Chromium (`/opt/meta-chromium/chrome`) cannot be used headless
  (WebGL domain policy error); the Playwright headless shell was used instead — no impact on output.

## Known interim states / Stage 2 candidates (not fixed here, by design)

- With JS on, a section page's URL becomes `/<section>/#<section>` after boot, because the
  existing app routes by hash and `core.js` was **not** modified. A production cutover should
  patch `route()`/`href()`/`navigate()` in a v5 copy of `core.js` to read/write real paths —
  small and well-isolated, but it is a runtime change and belongs in its own reviewed step.
- `hreflang`/switcher targets on `audit-academy-en.pages.dev/<path>` return that site's 404 until
  the English build gets the same treatment.
- `404.html` was copied unchanged from build-v2 (it still references hash-era links) — it belongs
  to the shell, which the parallel fix batch owns.
- Search-result links generated at runtime still point at hash routes on the current page; they
  work after boot but are not deep links. Fixing them belongs with the `core.js` routing patch.

## Shell re-sync (per coordination note)

At the end of this run, build-v2's shell was re-synced into build-v5-routes: all
`build-v2/assets/*.css` were re-copied over `build-v5-routes/assets/` (verified byte-identical
with `cmp`) and all 28 pages were **rebuilt from build-v2's then-current `index.html`** and
re-verified (all checks green). At re-sync time, build-v2's `index.html` had mtime
2026-12-01 06:02 and its CSS files Nov 30 timestamps — i.e. no shell changes landed during this
run; if the parallel fix batch lands more shell changes later, re-copy the CSS and re-run
`v5-tools/build.js` (it re-reads `index.html` fresh) — no re-capture is needed, since section
content comes from the data/content modules, which the fix batch does not touch.
