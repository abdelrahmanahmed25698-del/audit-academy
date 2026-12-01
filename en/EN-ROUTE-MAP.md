# Route Map — Audit Academy EN: hash routes → real paths (build-en-v5-routes)

Every section of the English single-page app (`https://audit-academy-en.pages.dev/#<section>`)
gets a real, prerendered page at `/<section>/`. The home section stays at the root `/`.
Paths are the section ids themselves — the same map as the Arabic production build.

| # | Legacy hash route | Real path | Section |
|---|---|---|---|
| 1 | `#home` | `/` | Home |
| 2 | `#catalog` | `/catalog/` | Academy Catalog |
| 3 | `#roadmap` | `/roadmap/` | Learning Plan |
| 4 | `#learn` | `/learn/` | Learning Paths |
| 5 | `#progress` | `/progress/` | Progress and Notes |
| 6 | `#engagement` | `/engagement/` | Real estate audit engagement |
| 7 | `#statements` | `/statements/` | Financial Statements Lab |
| 8 | `#ifrs18` | `/ifrs18/` | IFRS 18 Presentation and Disclosure Lab |
| 9 | `#reportdoc` | `/reportdoc/` | The Auditor's Report as a Document |
| 10 | `#calculators` | `/calculators/` | Simulators and calculators |
| 11 | `#map` | `/map/` | Risk and Evidence Map |
| 12 | `#practicehub` | `/practicehub/` | Professional Practice Hub |
| 13 | `#quality` | `/quality/` | Quality Room and Issuance Decision |
| 14 | `#sampling` | `/sampling/` | Sampling and Audit Evidence Studio |
| 15 | `#revenuedesk` | `/revenuedesk/` | Revenue Evidence Lab |
| 16 | `#reviewroom` | `/reviewroom/` | File Review Room |
| 17 | `#policyregister` | `/policyregister/` | Quality and Independence Policies — General Framework |
| 18 | `#itemexam` | `/itemexam/` | Line-Item Examination |
| 19 | `#oci` | `/oci/` | Other comprehensive income (OCI) |
| 20 | `#estimates` | `/estimates/` | Accounting Estimates, Judgements and Management's Assessments |
| 21 | `#assertions` | `/assertions/` | Assertions — From Risk to Procedure |
| 22 | `#companies` | `/companies/` | Application to Companies |
| 23 | `#documents` | `/documents/` | Open library — 59 free sources |
| 24 | `#standards` | `/standards/` | The Full Standards |
| 25 | `#prolibrary` | `/prolibrary/` | Selected professional guides |
| 26 | `#library` | `/library/` | Lessons & applied cases |
| 27 | `#glossary` | `/glossary/` | Glossary |
| 28 | `#sources` | `/sources/` | Sources and How to Use |

Existing static page kept as-is: `/reference.html`.

## Legacy hash links, anchors, boot

Identical mechanism to the Arabic build: a boot script on the root page redirects
`/#section[/anchor]` to `/section/#anchor`; on a section page it converts the URL to the
app's hash route, removes the prerendered node, and the app boots into that section.
With JavaScript disabled, the served HTML already contains the section's full content
and the shell's navigation links point at the real paths above. In-app anchors map as
`#<section>/<anchor>` → `/<section>/#<anchor>`.

## hreflang and language switcher

Every page carries the full set: `en` → itself, `ar` → the same path on
`https://abdelrahman-audit-academy.pages.dev`, `x-default` → the Arabic path (Arabic is
the primary audience). The header switcher (visible link and click behaviour) points to
the same **real path** on the Arabic production domain, e.g. `/standards/` →
`https://abdelrahman-audit-academy.pages.dev/standards/` (home → the Arabic root).

## Sitemap

`sitemap.xml` lists all 28 route URLs plus `/reference.html` (29 URLs), each route entry
carrying `xhtml:link` alternates for en/ar/x-default. `robots.txt` references it.
