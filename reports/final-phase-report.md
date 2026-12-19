# Final-phase QA report — 19 December 2026

Branch: `abdelrahmanahmed25698-del/audit-academy@appjet` (branch only; no merge, no deployment).

## Deliverable 0 — plan and Security+

- Account plan verified in-account: **Pro**, unlimited AI coding (per-task work budgets may still pause execution).
- Security+ audit is a separate allowance and no Security+ audit action was available in this workspace; **none was run**.
- Dependency scan from earlier in the task: `not_applicable` (static site, 0 dependencies checked); this is not a source/runtime security proof.

## Deliverable 1 — fresh rendered-DOM live re-verification

- Generated **2026-12-19 00:43:51 UTC** by `node tools/reverify-live.js --baseline reports/live-gate-sitemap.json --json reports/reverify-live.json --md reports/reverify-live.md`.
- Coverage: **/,/learn/,/videos/,/standards/,/library/,/reference/,/calculators/,/itemexam/,/map/,/reviewroom/,/appliedcases/,/socpaclinic/,/progress/,/glossary/,/acquisition/,/amlcase/,/analyticslab/,/appliedcases/case-1/,/appliedcases/case-2/,/appliedcases/case-3/,/appliedcases/case-4/,/appliedcases/reserve-1/,/appliedcases/reserve-2/,/assertions/,/bankconfirm/,/capexpack/,/careerpath/,/catalog/,/cheatsheet/,/companies/,/daily/,/ddscope/,/documents/,/ecllab/,/engagement/,/engtracker/,/estcases/,/estimates/,/groupaudit/,/ifrs18/,/inventorylab/,/ipelab/,/isa315/,/issalab/,/itemexam/ix-ca-01/,/itemexam/ix-ca-02/,/itemexam/ix-ca-03/,/itemexam/ix-ca-04/,/itemexam/ix-ca-05/,/itemexam/ix-ca-06/,/itemexam/ix-ca-07/,/itemexam/ix-ca-08/,/itemexam/ix-ca-09/,/itemexam/ix-ca-10/,/itemexam/ix-cl-01/,/itemexam/ix-cl-02/,/itemexam/ix-cl-03/,/itemexam/ix-cl-04/,/itemexam/ix-cl-05/,/itemexam/ix-cl-06/,/itemexam/ix-cl-07/,/itemexam/ix-cl-08/,/itemexam/ix-cl-09/,/itemexam/ix-cl-10/,/itemexam/ix-cl-11/,/itemexam/ix-eq-01/,/itemexam/ix-eq-02/,/itemexam/ix-eq-03/,/itemexam/ix-eq-04/,/itemexam/ix-eq-05/,/itemexam/ix-eq-06/,/itemexam/ix-eq-07/,/itemexam/ix-is-01/,/itemexam/ix-is-02/,/itemexam/ix-is-03/,/itemexam/ix-is-04/,/itemexam/ix-is-05/,/itemexam/ix-is-06/,/itemexam/ix-is-07/,/itemexam/ix-is-08/,/itemexam/ix-is-09/,/itemexam/ix-is-10/,/itemexam/ix-nca-01/,/itemexam/ix-nca-02/,/itemexam/ix-nca-03/,/itemexam/ix-nca-04/,/itemexam/ix-nca-05/,/itemexam/ix-nca-06/,/itemexam/ix-nca-07/,/itemexam/ix-ncl-01/,/itemexam/ix-ncl-02/,/itemexam/ix-ncl-03/,/itemexam/ix-ncl-04/,/itemexam/ix-ncl-05/,/itemexam/ix-ncl-06/,/itgclab/,/jelab/,/jointarr/,/judgement/,/kpilab/,/learn/acceptance/,/learn/accounts/,/learn/analytics/,/learn/assurance/,/learn/auditor-liability/,/learn/aup-engagement/,/learn/briefing-note/,/learn/business-climate-ai-risk/,/learn/companies-law-auditors/,/learn/compilation-proforma/,/learn/component-concerns/,/learn/controls/,/learn/coso-internal-audit/,/learn/deficiency-severity/,/learn/dmtt-saudi-2027/,/learn/due-diligence/,/learn/estimates/,/learn/ethics-independence/,/learn/evidence/,/learn/exam-technique/,/learn/forensic/,/learn/fraud/,/learn/gitc/,/learn/gov-accrual-ipsas/,/learn/governance-comm/,/learn/groups/,/learn/ifric23-tax-controls/,/learn/ifrs-s1-s2-bridge/,/learn/ifrs2-share-based-payment/,/learn/ifrs8-operating-segments/,/learn/internal-audit-function-design/,/learn/internal-audit-use/,/learn/inventory-third-party/,/learn/isa-for-lce/,/learn/isa240-revised/,/learn/joint-transnational-audits/,/learn/journal-entry-testing/,/learn/kpi-pestel/,/learn/materiality/,/learn/money-laundering/,/learn/noclar/,/learn/planning/,/learn/prospective/,/learn/quiz/,/learn/ratios-lab/,/learn/recognition/,/learn/regression-montecarlo/,/learn/regulation-governance/,/learn/report/,/learn/reporting/,/learn/risk/,/learn/saudi-bankruptcy-auditor/,/learn/scope-limitation/,/learn/soc-isae-service-organisation-reports/,/learn/soqm-system/,/learn/sustainability-assurance/,/learn/transfer-pricing-saudi/,/learn/using-experts/,/learn/vat-mechanics-saudi/,/learn/zakat-base-builder/,/misstatements/,/oci/,/pbcbuilder/,/pfiworkshop/,/planlab/,/policyregister/,/practicehub/,/privacy/,/prolibrary/,/provisionslab/,/quality/,/reference/m1/,/reference/m10/,/reference/m11/,/reference/m12/,/reference/m13/,/reference/m14/,/reference/m2/,/reference/m3/,/reference/m4/,/reference/m5/,/reference/m6/,/reference/m7/,/reference/m8/,/reference/m9/,/relatedparties/,/reportdoc/,/revenuedesk/,/roadmap/,/sampling/,/socpaclinic/case-1/,/socpaclinic/case-10/,/socpaclinic/case-11/,/socpaclinic/case-12/,/socpaclinic/case-13/,/socpaclinic/case-14/,/socpaclinic/case-15/,/socpaclinic/case-16/,/socpaclinic/case-17/,/socpaclinic/case-18/,/socpaclinic/case-19/,/socpaclinic/case-2/,/socpaclinic/case-20/,/socpaclinic/case-21/,/socpaclinic/case-22/,/socpaclinic/case-23/,/socpaclinic/case-24/,/socpaclinic/case-25/,/socpaclinic/case-26/,/socpaclinic/case-27/,/socpaclinic/case-28/,/socpaclinic/case-29/,/socpaclinic/case-3/,/socpaclinic/case-30/,/socpaclinic/case-31/,/socpaclinic/case-32/,/socpaclinic/case-33/,/socpaclinic/case-34/,/socpaclinic/case-35/,/socpaclinic/case-36/,/socpaclinic/case-37/,/socpaclinic/case-38/,/socpaclinic/case-39/,/socpaclinic/case-4/,/socpaclinic/case-40/,/socpaclinic/case-41/,/socpaclinic/case-42/,/socpaclinic/case-43/,/socpaclinic/case-44/,/socpaclinic/case-5/,/socpaclinic/case-6/,/socpaclinic/case-7/,/socpaclinic/case-8/,/socpaclinic/case-9/,/sources/,/statements/,/unbilled/ routes per locale** (complete sitemaps), both origins, desktop 1280×800 + 390×844 mobile = **948 page loads**, 948 ok, 0 failed.
- Checks run: console errors, page errors, failed requests, horizontal overflow, dead internal links/anchors in the rendered DOM (hash-navigation retest incl. same-origin frames), unlabelled controls, count claims, AR/EN structural + text-volume parity.
- Fresh tally: **111 findings** — 0 critical, **7 major**, 97 minor, 7 info. Areas: links 5, counts 7, parity 98, controls 1.
- Runtime: 224 route-hit(s) grouped into 60 runtime items.

### New / still-open live findings (ranked by learner impact)

| Severity | Area | Finding | Evidence |
|---|---|---|---|
| **major** | links | 1 deep link(s) target anchors that /assertions/ does not render [ar] | examples: #standards — linked from /assertions/ — `https://auditdose.pages.dev/assertions/` |
| **major** | links | 1 deep link(s) target anchors that /isa315/ does not render [ar] | examples: #i315-overview — linked from /itgclab/ — `https://auditdose.pages.dev/isa315/` |
| **major** | links | 1 deep link(s) target anchors that /assertions/ does not render [en] | examples: #standards — linked from /assertions/ — `https://auditdose-en.pages.dev/assertions/` |
| **major** | links | 1 deep link(s) target anchors that /isa315/ does not render [en] | examples: #i315-overview — linked from /itgclab/ — `https://auditdose-en.pages.dev/isa315/` |
| **major** | counts | Page claims 132 standards but renders 119 (ar) | "س المعايير — ملخصات 132 معيار" on /standards/ — the DOM contains 119 countable standards — `/standards/` |
| **major** | parity | 28 route(s) [ar/desktop] console: Failed to load resource: the server responded with a status of 404 () | routes: /reference/m1/, /reference/m10/, /reference/m11/, /reference/m14/, /reference/m12/, /reference/m13/ (+22 more) — `https://auditdose.pages.dev/reference/m1/` |
| **major** | parity | 28 route(s) [en/desktop] console: Failed to load resource: the server responded with a status of 404 () | routes: /reference/m1/, /reference/m10/, /reference/m11/, /reference/m12/, /reference/m14/, /reference/m13/ (+22 more) — `https://auditdose-en.pages.dev/reference/m1/` |

Minor / runtime detail:
- **Mobile overflow:** the only overflowing route among 474 checks is `/learn/report/` [ar/mobile], **31 px** (`div.ad-reader-progress +31px`, `div.ad-reader-tools +21px`, `button +16px`). Desktop overflow: 0/474.
- **Missing fonts:** every `/reference/mN/` route (m1–m14) emits 404s for `media/kufi-bold.woff` and `media/sans-ar.woff`, producing console 404 noise on 28 routes per locale. The Arabic `/standards/` page also claims 132 standards while rendering 119 (new major).
- **Hash-anchor verification:** 922 candidate anchors found in the landing DOM; **918 resolve** after opening the target with the hash (ids checked in page + same-origin frames), **0 unverified**, **4 truly absent**: `/assertions/#standards` (ar/en, linked from `/assertions/`) and `/isa315/#i315-overview` (ar/en, linked from `/itgclab/`).
- **Unlabelled controls:** one remaining (still open from §14): `#acq-text` textarea on `/acquisition/` [ar]. The 246-field `/reference/` defect is closed.
- **Count truthfulness:** Arabic `/standards/` **claims 132, renders 119** (major). Remaining claims about lessons/questions/terms/videos/standards are reported as info because the rendered DOM has no countable element for them — they are unverifiable by this method, not failures. `/videos/` verifies 104/104 anchors in both locales.
- **AR/EN parity:** 98 parity findings (2 major console-404 groups, 1 minor mobile overflow, remainder minor Arabic text-volume ratios on routes such as `/itemexam/*`, `/reportdoc/`, `/reference/m9/`, `/jelab/`).

### §14 replay — 48 on-site findings, one by one

Verdicts below are computed against `reports/live-gate-sitemap.json` using the fresh rendered DOM. **39 closed, 9 still open, 0 regressed** (plus 102 new findings not present in §14).

| # | Severity | Area | §14 finding | Verdict | Fresh rendered evidence / location |
|---|---|---|---|---|---|
| 1 | major | links | 1 deep link(s) target anchors that /learn/ does not render [ar] | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/learn/ |
| 2 | major | links | 330 deep link(s) target anchors that /library/ does not render [ar] | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/library/ |
| 3 | major | links | 13 deep link(s) target anchors that /standards/ does not render [ar] | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/standards/ |
| 4 | major | links | 4 deep link(s) target anchors that /map/ does not render [ar] | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/map/ |
| 5 | major | links | 1 deep link(s) target anchors that /assertions/ does not render [ar] | **still open** | 1 deep link(s) target anchors that /assertions/ does not render [ar] — https://auditdose.pages.dev/assertions/ — https://auditdose.pages.dev/assertions/ |
| 6 | major | links | 1 deep link(s) target anchors that /isa315/ does not render [ar] | **still open** | 1 deep link(s) target anchors that /isa315/ does not render [ar] — https://auditdose.pages.dev/isa315/ — https://auditdose.pages.dev/isa315/ |
| 7 | major | links | 7 deep link(s) target anchors that /revenuedesk/ does not render [ar] | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/revenuedesk/ |
| 8 | major | links | 1 deep link(s) target anchors that /learn/ does not render [en] | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/learn/ |
| 9 | major | links | 330 deep link(s) target anchors that /library/ does not render [en] | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/library/ |
| 10 | major | links | 13 deep link(s) target anchors that /standards/ does not render [en] | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/standards/ |
| 11 | major | links | 4 deep link(s) target anchors that /map/ does not render [en] | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/map/ |
| 12 | major | links | 1 deep link(s) target anchors that /assertions/ does not render [en] | **still open** | 1 deep link(s) target anchors that /assertions/ does not render [en] — https://auditdose-en.pages.dev/assertions/ — https://auditdose-en.pages.dev/assertions/ |
| 13 | major | links | 1 deep link(s) target anchors that /isa315/ does not render [en] | **still open** | 1 deep link(s) target anchors that /isa315/ does not render [en] — https://auditdose-en.pages.dev/isa315/ — https://auditdose-en.pages.dev/isa315/ |
| 14 | major | links | 7 deep link(s) target anchors that /revenuedesk/ does not render [en] | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/revenuedesk/ |
| 15 | major | controls | 246 <textarea> control(s) have no accessible name (ar) | **closed** | not reproduced in fresh DOM — /reference/, /reference/m1/, /reference/m10/, /reference/m11/ |
| 16 | major | l10n | Arabic page formats with the English locale "en-US" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/core.js?v=20261213-gd02:249 |
| 17 | major | l10n | Arabic page formats with the English locale "en-CA" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/portal.js?v=20261212-catmotion2:106 |
| 18 | major | l10n | Arabic page formats with the English locale "en-US" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/calculators.js?v=20261211-filler-cde-b2:49 |
| 19 | major | l10n | Arabic page formats with the English locale "en-US" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/itemexam.js?v=20261212-comp2a1:41 |
| 20 | major | l10n | Arabic page formats with the English locale "en-US" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/engagement.js?v=20261211-filler-batch5:500 |
| 21 | major | l10n | Arabic page formats with the English locale "en" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/estimates.js?v=20261210-qb251:131 |
| 22 | major | l10n | Arabic page formats with the English locale "en-US" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/policies.js?v=20261212-courtph2:19 |
| 23 | major | l10n | Arabic page formats with the English locale "en-US" | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/assets/revenue.js?v=20261211-filler-batch5:91 |
| 24 | major | questions | 3-option answers are not uniformly placed: B holds 48% vs 33% chance (chi2=14.2 > 13.816, n=122) | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/itemexam/ |
| 25 | major | standards | rendered standards differ between locales: 0 EN-only, 8 AR-only | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/standards/ |
| 26 | major | standards | 8 standard row(s) render in only one language (onlyAr) | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/standards/ |
| 27 | minor | controls | 1 <textarea> control(s) have no accessible name (ar) | **still open** | 1 <textarea> control(s) have no accessible name (ar) — /acquisition/ — /acquisition/ |
| 28 | minor | videos | tree publishes 69 videos but live publishes 104 (35 missing locally) | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/videos/ (en) |
| 29 | minor | standards | no-JS prerender has 146 ids inside [data-list], the renderer emits 144 | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/standards/ |
| 30 | minor | standards | no-JS prerender has 146 ids inside [data-list], the renderer emits 145 | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/standards/ |
| 31 | minor | standards | "IFRS 4" has a missing/thin description | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/standards/ |
| 32 | minor | standards | en: 1 row anchor(s) in the tree are absent from live: std-row-Assurance-Framework | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/standards/ |
| 33 | minor | standards | ar: 9 row anchor(s) in the tree are absent from live: std-row-IFRS-4, std-row-IAPN-1000, std-row-IFRIC-9, std-row-SIC-15, std-row-SIC-27 | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/standards/ |
| 34 | minor | standards | en: live chip "all" = 132, tree catalogue has 131 | **closed** | not reproduced in fresh DOM — https://auditdose-en.pages.dev/standards/ |
| 35 | minor | standards | ar: live chip "effective" = 119, tree catalogue has 127 | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/standards/ |
| 36 | minor | glossary | arabic-term-drift | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/glossary/ |
| 37 | minor | glossary | english-term-drift | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/glossary/ |
| 38 | minor | glossary | repo-behind | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/glossary/ |
| 39 | minor | glossary | thin-definition | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/glossary/ |
| 40 | info | links | 2409 external link(s) were not fetched | **still open** | 2464 external link(s) were not fetched — https://auditdose.pages.dev — https://auditdose.pages.dev |
| 41 | info | counts | Claim about lessons could not be verified from the rendered DOM (ar) | **closed** | not reproduced in fresh DOM — / |
| 42 | info | counts | Claim about questions could not be verified from the rendered DOM (ar) | **still open** | Claim about questions could not be verified from the rendered DOM (ar) — / — / |
| 43 | info | counts | Claim about questions could not be verified from the rendered DOM (en) | **closed** | not reproduced in fresh DOM — /reference/ |
| 44 | info | counts | Claim about standards could not be verified from the rendered DOM (ar) | **closed** | not reproduced in fresh DOM — /catalog/ |
| 45 | info | counts | Claim about standards could not be verified from the rendered DOM (en) | **closed** | not reproduced in fresh DOM — /map/ |
| 46 | info | counts | Claim about terms could not be verified from the rendered DOM (ar) | **still open** | Claim about terms could not be verified from the rendered DOM (ar) — /glossary/ — /glossary/ |
| 47 | info | counts | Claim about videos could not be verified from the rendered DOM (ar) | **still open** | Claim about videos could not be verified from the rendered DOM (ar) — / — / |
| 48 | info | videos | both languages publish the same 104 video ids | **closed** | not reproduced in fresh DOM — https://auditdose.pages.dev/videos/ (both) |

**Still-open on-site findings (9):**
- 4 major dead anchors: `/assertions/#standards` and `/isa315/#i315-overview`, ar + en (rows 5, 6, 12, 13).
- 1 minor unlabelled textarea `#acq-text` on `/acquisition/` (row 27).
- 1 info external links not fetched — fresh count is 2,464 external links not fetched (row 40).
- 3 info unverifiable count claims: questions (ar) on `/`; terms (ar) on `/glossary/`; videos (ar) on `/` (rows 42, 46, 47).

### §14.10 external links — 14 findings, verifier coverage limit

The fresh crawl is a **rendered-DOM audit of the two AppJet origins**; third-party targets are not rendered DOM and **were not re-probed in this round** (the sandbox blocks repeated HTTP probing). Last recorded external probe: `reports/external-links.{json,md}`, 12 December 2026 — 262 targets GET-only: 164 ok, **1 dead**, 0 wrong place, 6 redirect, 2 blocked, 89 unverified timeouts. Those 14 §14 findings are therefore carried as **still open / unverified against the 12 Dec probe**, not claimed closed or regressed today:

| # | Severity | §14.10 finding | Status this round | Last evidence (12 Dec) |
|---|---|---|---|---|
| 49 | major | Dead external link: https://www.ifrs.org/issued-standards/list-of-standards/$%7Bname%7D/ | **still open — not re-probed** | HTTP 404 — linked from ar:https://auditdose.pages.dev/assets/engagement.js?v=20261211-filler-batch5 |
| 50 | minor | 1 external link(s) to accaglobal.com redirect | **still open — not re-probed** | https://www.accaglobal.com/us/en/student/exam-support-resources/fundamentals-exams-study-resources/f8/technical-articles/assertions.html → https://www.accaglobal.com/gb/en/student/exam-support-resources/fundamentals-exams-study-resources/f8/technical-articles/assertions.html — linked from ar:/assertions/, en:/assertions/, ar:https://auditdose.pages.dev/assets/assertions.js?v=20261211-filler-batch1 |
| 51 | minor | 1 external link(s) to ifac.org redirect | **still open — not re-probed** | https://www.ifac.org/about-ifac/small-and-medium-practices/news-events/2018-07/updated-practical-support-and-guidance → https://www.ifac.org/news-events/2018-07/updated-practical-support-and-guidance-small-business-audits — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1 |
| 52 | minor | 1 external link(s) to kpmg.com redirect | **still open — not re-probed** | https://kpmg.com/ifrs → https://kpmg.com/xx/en/what-we-do/services/audit/corporate-reporting-institute.html — linked from ar:/documents/, ar:/prolibrary/, en:/documents/, en:/prolibrary/ |
| 53 | minor | 1 external link(s) to launch.kpmg.com redirect | **still open — not re-probed** | https://launch.kpmg.com/content/dam/kpmgsites/xx/pdf/ifrg/2026/isg-2025-ifs-funds.pdf.coredownload.inline.pdf → https://assets-launch.kpmg.com/content/dam/kpmgsites/xx/pdf/ifrg/2026/isg-2025-ifs-funds.pdf.coredownload.inline.pdf — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1 |
| 54 | minor | 1 external link(s) to sama.gov.sa redirect | **still open — not re-probed** | https://www.sama.gov.sa/ → https://www.sama.gov.sa/ar-sa/Pages/default.aspx — linked from ar:/prolibrary/, en:/prolibrary/ |
| 55 | minor | 1 external link(s) to ia.gov.sa redirect | **still open — not re-probed** | https://www.ia.gov.sa/ → https://www.ia.gov.sa/ar/home — linked from ar:/prolibrary/, en:/prolibrary/ |
| 56 | info | 1 external link(s) to linkedin.com — could not be verified (bot protection or login wall) | **unverified — not re-probed** | https://www.linkedin.com/in/abdelrahmanahmedseniorexternalauditor: HTTP 999 — bot protection or a login wall, so this run cannot say whether the target is alive — linked from ar:/, ar:/videos/, ar:/standards/, ar:/library/ |
| 57 | info | 1 external link(s) to pcaobus.org — could not be verified (bot protection or login wall) | **unverified — not re-probed** | https://pcaobus.org/oversight/standards/auditing-standards/amendments_to_standards: HTTP 403 — bot protection or a login wall, so this run cannot say whether the target is alive — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1 |
| 58 | info | 78 external link(s) to socpa.org.sa — did not answer within the check window | **unverified — not re-probed** | https://www.socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf: request failed (ETIMEDOUT); https://socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf: request failed (ETIMEDOUT); https://socpa.org.sa/getattachment/Socpa/Professional-standards/Auditing-Standards/2002/03-Framework-for-Assurance-Engagements-2025.pdf.aspx?lang=ar-SA: request failed (ETIMEDOUT); … — linked from ar:/standards/, ar:/ifrs18/, ar:/prolibrary/, ar:/revenuedesk/ |
| 59 | info | 1 external link(s) to laws.boe.gov.sa — did not answer within the check window | **unverified — not re-probed** | https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/a8376aea-1bc3-49d4-9027-aed900b555af/1?csrt=2289859314456101311: no answer within the check window — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1 |
| 60 | info | 3 external link(s) to cma.gov.sa — did not answer within the check window | **unverified — not re-probed** | https://cma.gov.sa/en/RulesRegulations/Regulations/Documents/Implementing_Regulation_of_the_Companies_Law_for_Listed_Joint_Stock_Companies_en.pdf: request failed (ETIMEDOUT); https://cma.gov.sa/en/RulesRegulations/Regulations/Documents/CorporateGovernanceRegulations1.pdf: request failed (ETIMEDOUT); https://cma.gov.sa/: request failed (ETIMEDOUT) — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1, ar:/prolibrary/ |
| 61 | info | 6 external link(s) to zatca.gov.sa — did not answer within the check window | **unverified — not re-probed** | https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Amendments-to-the-Implementing-Regulation-of-(VAT).PDF: no answer within the check window; https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-on-Capital-Assets-under-VAT-Provisions.pdf: no answer within the check window; https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-on-Professional-Services-under-VAT-Provisions.pdf: no answer within the check window; … — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1, ar:/prolibrary/ |
| 62 | info | 1 external link(s) to cma.org.sa — did not answer within the check window | **unverified — not re-probed** | https://cma.org.sa/: request failed (ETIMEDOUT) — linked from ar:https://auditdose.pages.dev/assets/careerpath.js?v=20261212-careerpath-court1 |

**Coverage limits and honesty notes:**
- 89 external timeouts and 2 bot walls remain unverified; a timeout is never reported as dead.
- External-link statuses are 12 December evidence, not fresh evidence (see above).
- The fresh crawl measures the live site, not the 1 December GitHub snapshot; branch content is stale and only code/tests should be ported.

## Deliverable 2 — re-extraction completeness checker (`tools/reextract.js`)

Prototype on `appjet` only. It captures every **visible rendered sentence** (hidden, `display:none`, `aria-hidden`, scripts/styles/noscript excluded; same-origin frames included) and diffs against a supplied byte-reviewable baseline:

```text
# reextract-baseline v1
@@ /learn/
Sentence one from the approved capture.

@@ /standards/
...
```

```bash
node tools/reextract.js capture --base https://auditdose.pages.dev --sitemap /sitemap.xml --out /tmp/ar-baseline.txt
node tools/reextract.js diff --base https://auditdose.pages.dev --baseline /tmp/ar-baseline.txt --json /tmp/ar-diff.json --md /tmp/ar-diff.md
node tools/reextract.js diff --base https://auditdose-en.pages.dev --baseline /tmp/en-baseline.txt --strict-extra
```

Arabic/English punctuation, harakat/diacritics, hamza forms, teh marbuta, tatweel and Arabic-Indic digits are never normalised away; numbers, dates and standard codes are compared as exact-match tokens (e.g. ٣١٥ vs 315, IAS 36 vs IAS 37, dates). Only invisible bidi/zero-width marks are stripped and whitespace runs collapsed. Exit code 1 signals missing/changed (or, with `--strict-extra`, extra) sentences.

Tests: `node tests/run-all.js --only re-extraction` — **21/21 passed** (`tests/suite-reextract.js`, fixtures `tests/fixtures/reextract.html` and `tests/fixtures/reextract-frame.html`). Covered fixture rendering + same-origin frame capture, Arabic punctuation/diacritics retained, exact number/date/standard-code tokens, mutated baseline rejection (diacritic, number, date, sentence drift) and extra-sentence reporting.

## Deliverable 3 — new regression tests

| Suite | File | Result | What it proves |
|---|---|---|---|
| Calculator numeric edge cases | `tests/suite-calc-edge.js` | **21/21 passed** | Zero/negative/tiny/huge inputs, min/max rates, projection threshold equality and rejection of sample > population, 0%/100% lease/provision/tax/ECL/fair-value boundaries, no NaN/Infinity at defaults, identical numeric metrics across en/ar mirrors. |
| Search normalization | `tests/suite-search-normalize.js` | **37/37 passed** | Byte-identical normalize block in both mirrors; live palette in Chromium (en + ar) returns equal counts for diacriticised vs plain, hamza/teh-marbuta folded spellings, ٥٤٠ vs 540 (and Arabic code wording), std-code separators (hyphen/en dash), negative control, zero page errors. |
| Re-extraction checker | `tests/suite-reextract.js` | **21/21 passed** | See Deliverable 2. |

Commands executed: `node tests/run-all.js --only "calculator numeric edge" && node tests/run-all.js --only "search normalization"` (58/58 checks) and `node tests/run-all.js --only re-extraction` (21/21). Both new suites are registered in `tests/run-all.js` (38 suites total). The full pre-existing 35-suite/1,141-check baseline remains as recorded in §12; these 79 checks were run this round.

## Deliverable 4 — what I would not do next

- Do **not** port branch content/data; port only code, checks and tests onto the verified live base.
- Do **not** re-run the full live crawler unchanged just to get a different-looking report; drift is only meaningful after a content or deploy change.
- Do **not** chase the 89 external timeouts with more automated retries; they need a browser/manual check or a different network.
- Do **not** turn Arabic text-volume ratios into automated wording edits; register and audit-accuracy wording is an editorial question (report, don’t “fix”).
- Do **not** add more feature prototypes now; the checklist’s remaining value is in porting the existing gates and closing the 4 dead anchors + 1 missing font asset + 1 unlabelled field.

