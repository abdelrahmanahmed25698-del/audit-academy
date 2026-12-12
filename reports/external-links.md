# External link health — 2026-12-12 23:14:26 UTC

| | |
|---|---|
| Origins | `https://auditdose.pages.dev` · `https://auditdose-en.pages.dev` |
| Routes crawled | 234 per locale |
| Link instances | 11486 |
| Distinct external targets | 262 |
| Probed | 262 |
| OK / dead / wrong place / redirect / blocked / unverified | 164 / 1 / 1 / 5 / 2 / 89 |

Findings: **14** (critical 0, major 2, minor 5, info 7)

## [MAJOR] Dead external link: https://www.ifrs.org/issued-standards/list-of-standards/$%7Bname%7D/

- **where**: https://www.ifrs.org/issued-standards/list-of-standards/$%7Bname%7D/
- **evidence**: HTTP 404 — linked from ar:https://auditdose.pages.dev/assets/engagement.js?v=20261211-filler-batch5
- **impact**: A learner who follows this link reaches a dead end and has to back out of the page.
- **fix**: Replace the target with a live page, or remove the link if the source is gone.

## [MAJOR] External link points at the wrong place: https://launch.kpmg.com/content/dam/kpmgsites/xx/pdf/ifrg/2026/isg-2025-ifs-funds.pdf.coredownload.inline.pdf

- **where**: https://launch.kpmg.com/content/dam/kpmgsites/xx/pdf/ifrg/2026/isg-2025-ifs-funds.pdf.coredownload.inline.pdf
- **evidence**: 301→200 permanent cross-domain redirect to assets-launch.kpmg.com (https://assets-launch.kpmg.com/content/dam/kpmgsites/xx/pdf/ifrg/2026/isg-2025-ifs-funds.pdf.coredownload.inline.pdf) — link text: "فتح الإفصاحات PDF", "Open the disclosures (PDF)" — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1
- **impact**: The link works but goes somewhere other than where it says, so a reference or a video appears broken while looking fine to a link checker.
- **fix**: Point the link at the resource it names, or drop it if that resource no longer exists.

## [MINOR] 1 external link(s) to accaglobal.com redirect

- **where**: https://www.accaglobal.com/us/en/student/exam-support-resources/fundamentals-exams-study-resources/f8/technical-articles/assertions.html
- **evidence**: https://www.accaglobal.com/us/en/student/exam-support-resources/fundamentals-exams-study-resources/f8/technical-articles/assertions.html → https://www.accaglobal.com/gb/en/student/exam-support-resources/fundamentals-exams-study-resources/f8/technical-articles/assertions.html — linked from ar:/assertions/, en:/assertions/, ar:https://auditdose.pages.dev/assets/assertions.js?v=20261211-filler-batch1
- **impact**: None directly — the target still resolves, but every learner pays the extra hop.
- **fix**: Point the link at the redirect destination so the learner skips the hop.

## [MINOR] 1 external link(s) to ifac.org redirect

- **where**: https://www.ifac.org/about-ifac/small-and-medium-practices/news-events/2018-07/updated-practical-support-and-guidance
- **evidence**: https://www.ifac.org/about-ifac/small-and-medium-practices/news-events/2018-07/updated-practical-support-and-guidance → https://www.ifac.org/news-events/2018-07/updated-practical-support-and-guidance-small-business-audits — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1
- **impact**: None directly — the target still resolves, but every learner pays the extra hop.
- **fix**: Point the link at the redirect destination so the learner skips the hop.

## [MINOR] 1 external link(s) to kpmg.com redirect

- **where**: https://kpmg.com/ifrs
- **evidence**: https://kpmg.com/ifrs → https://kpmg.com/xx/en/what-we-do/services/audit/corporate-reporting-institute.html — linked from ar:/documents/, ar:/prolibrary/, en:/documents/, en:/prolibrary/
- **impact**: None directly — the target still resolves, but every learner pays the extra hop.
- **fix**: Point the link at the redirect destination so the learner skips the hop.

## [MINOR] 1 external link(s) to sama.gov.sa redirect

- **where**: https://www.sama.gov.sa/
- **evidence**: https://www.sama.gov.sa/ → https://www.sama.gov.sa/ar-sa/Pages/default.aspx — linked from ar:/prolibrary/, en:/prolibrary/
- **impact**: None directly — the target still resolves, but every learner pays the extra hop.
- **fix**: Point the link at the redirect destination so the learner skips the hop.

## [MINOR] 1 external link(s) to ia.gov.sa redirect

- **where**: https://www.ia.gov.sa/
- **evidence**: https://www.ia.gov.sa/ → https://www.ia.gov.sa/ar/home — linked from ar:/prolibrary/, en:/prolibrary/
- **impact**: None directly — the target still resolves, but every learner pays the extra hop.
- **fix**: Point the link at the redirect destination so the learner skips the hop.

## [INFO] 1 external link(s) to linkedin.com — could not be verified (bot protection or login wall)

- **where**: https://www.linkedin.com/in/abdelrahmanahmedseniorexternalauditor
- **evidence**: https://www.linkedin.com/in/abdelrahmanahmedseniorexternalauditor: HTTP 999 — bot protection or a login wall, so this run cannot say whether the target is alive — linked from ar:/, ar:/videos/, ar:/standards/, ar:/library/
- **impact**: None proven — this run could not see past bot protection or a login wall, so the target is unverified rather than broken.
- **fix**: Nothing to fix from here; check these by hand in a browser if they matter.

## [INFO] 1 external link(s) to pcaobus.org — could not be verified (bot protection or login wall)

- **where**: https://pcaobus.org/oversight/standards/auditing-standards/amendments_to_standards
- **evidence**: https://pcaobus.org/oversight/standards/auditing-standards/amendments_to_standards: HTTP 403 — bot protection or a login wall, so this run cannot say whether the target is alive — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1
- **impact**: None proven — this run could not see past bot protection or a login wall, so the target is unverified rather than broken.
- **fix**: Nothing to fix from here; check these by hand in a browser if they matter.

## [INFO] 78 external link(s) to socpa.org.sa — did not answer within the check window

- **where**: https://www.socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf
- **evidence**: https://www.socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf: request failed (ETIMEDOUT); https://socpa.org.sa/SOCPA/files/a6/a601d8e2-b506-4816-897b-a582e31c5f4e.pdf: request failed (ETIMEDOUT); https://socpa.org.sa/getattachment/Socpa/Professional-standards/Auditing-Standards/2002/03-Framework-for-Assurance-Engagements-2025.pdf.aspx?lang=ar-SA: request failed (ETIMEDOUT); … — linked from ar:/standards/, ar:/ifrs18/, ar:/prolibrary/, ar:/revenuedesk/
- **impact**: None proven — the target did not answer within the check window.
- **fix**: Re-check later; a timeout is not evidence of a dead link.

## [INFO] 1 external link(s) to laws.boe.gov.sa — did not answer within the check window

- **where**: https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/a8376aea-1bc3-49d4-9027-aed900b555af/1?csrt=2289859314456101311
- **evidence**: https://laws.boe.gov.sa/BoeLaws/Laws/LawDetails/a8376aea-1bc3-49d4-9027-aed900b555af/1?csrt=2289859314456101311: no answer within the check window — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1
- **impact**: None proven — the target did not answer within the check window.
- **fix**: Re-check later; a timeout is not evidence of a dead link.

## [INFO] 3 external link(s) to cma.gov.sa — did not answer within the check window

- **where**: https://cma.gov.sa/en/RulesRegulations/Regulations/Documents/Implementing_Regulation_of_the_Companies_Law_for_Listed_Joint_Stock_Companies_en.pdf
- **evidence**: https://cma.gov.sa/en/RulesRegulations/Regulations/Documents/Implementing_Regulation_of_the_Companies_Law_for_Listed_Joint_Stock_Companies_en.pdf: request failed (ETIMEDOUT); https://cma.gov.sa/en/RulesRegulations/Regulations/Documents/CorporateGovernanceRegulations1.pdf: request failed (ETIMEDOUT); https://cma.gov.sa/: request failed (ETIMEDOUT) — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1, ar:/prolibrary/
- **impact**: None proven — the target did not answer within the check window.
- **fix**: Re-check later; a timeout is not evidence of a dead link.

## [INFO] 6 external link(s) to zatca.gov.sa — did not answer within the check window

- **where**: https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Amendments-to-the-Implementing-Regulation-of-(VAT).PDF
- **evidence**: https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Amendments-to-the-Implementing-Regulation-of-(VAT).PDF: no answer within the check window; https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-on-Capital-Assets-under-VAT-Provisions.pdf: no answer within the check window; https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-on-Professional-Services-under-VAT-Provisions.pdf: no answer within the check window; … — linked from ar:/documents/, en:/documents/, ar:https://auditdose.pages.dev/assets/file-library.js?v=20261212-comp2a1, ar:/prolibrary/
- **impact**: None proven — the target did not answer within the check window.
- **fix**: Re-check later; a timeout is not evidence of a dead link.

## [INFO] 1 external link(s) to cma.org.sa — did not answer within the check window

- **where**: https://cma.org.sa/
- **evidence**: https://cma.org.sa/: request failed (ETIMEDOUT) — linked from ar:https://auditdose.pages.dev/assets/careerpath.js?v=20261212-careerpath-court1
- **impact**: None proven — the target did not answer within the check window.
- **fix**: Re-check later; a timeout is not evidence of a dead link.

