# Content parity: Arabic vs English

- Arabic root: `https://auditdose.pages.dev`
- English root: `https://auditdose-en.pages.dev`
- Routes compared: 32
- Visible text: English 1,150,727 chars, Arabic 836,223 chars (73%)
- Structural blocks (paragraphs, list items, table rows, headings): English 7,248, Arabic 7,248 (100%)
- Findings: 0 (0 missing, 0 empty, 0 untranslated, 0 thin, 0 thin text only)

`text ratio` = Arabic characters / English characters. Arabic is denser than English, so a complete translation still scores below 100%. The language-independent signal is `structural`: Arabic block count / English block count for the same section. A section is flagged when it has fewer blocks than English (a missing paragraph, bullet, table row or example), when the Arabic text is mostly Latin script (untranslated), or when it is empty or absent.

## Routes, thinnest first

| Route | Text ratio | Words ratio | Structural | Blocks EN/AR | Units EN/AR | Findings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/404.html` | 95% | 85% | 0% | 0/0 | 0/0 | 0 |
| `/reportdoc` | 67% | 72% | 100% | 211/211 | 22/22 | 0 |
| `/itemexam` | 68% | 73% | 100% | 1752/1752 | 4/4 | 0 |
| `/engagement` | 70% | 76% | 100% | 570/570 | 19/19 | 0 |
| `/quality` | 70% | 81% | 100% | 18/18 | 4/4 | 0 |
| `/map` | 71% | 78% | 100% | 31/31 | 4/4 | 0 |
| `/calculators` | 71% | 77% | 100% | 152/152 | 7/7 | 0 |
| `/reviewroom` | 71% | 78% | 100% | 67/67 | 15/15 | 0 |
| `/roadmap` | 71% | 74% | 100% | 31/31 | 9/9 | 0 |
| `/assertions` | 72% | 77% | 100% | 183/183 | 19/19 | 0 |
| `/reference.html` | 72% | 77% | 100% | 1158/1158 | 175/175 | 0 |
| `/estimates` | 72% | 77% | 100% | 154/154 | 13/13 | 0 |
| `/companies` | 72% | 77% | 100% | 175/175 | 24/24 | 0 |
| `/revenuedesk` | 73% | 81% | 100% | 63/63 | 3/3 | 0 |
| `/progress` | 74% | 78% | 100% | 22/22 | 7/7 | 0 |
| `/ifrs18` | 74% | 81% | 100% | 200/200 | 14/14 | 0 |
| `/catalog` | 75% | 85% | 100% | 174/174 | 2/2 | 0 |
| `/policyregister` | 75% | 79% | 100% | 12/12 | 2/2 | 0 |
| `/library` | 76% | 77% | 100% | 7/7 | 1/1 | 0 |
| `/prolibrary` | 76% | 84% | 100% | 84/84 | 29/29 | 0 |
| `/glossary` | 76% | 81% | 100% | 597/597 | 150/150 | 0 |
| `/documents` | 76% | 83% | 100% | 201/201 | 70/70 | 0 |
| `/sampling` | 76% | 78% | 100% | 14/14 | 7/7 | 0 |
| `/judgement` | 77% | 82% | 100% | 116/116 | 8/8 | 0 |
| `/sources` | 77% | 74% | 100% | 22/22 | 7/7 | 0 |
| `/isa315` | 77% | 83% | 100% | 60/60 | 6/6 | 0 |
| `/practicehub` | 77% | 86% | 100% | 137/137 | 48/48 | 0 |
| `/statements` | 78% | 83% | 100% | 156/156 | 6/6 | 0 |
| `/oci` | 79% | 84% | 100% | 62/62 | 7/7 | 0 |
| `/standards` | 80% | 87% | 100% | 492/492 | 135/135 | 0 |
| `/` | 82% | 87% | 100% | 81/81 | 7/7 | 0 |
| `/learn` | 86% | 96% | 100% | 246/246 | 65/65 | 0 |

## Thinnest sections

Lowest Arabic/English text ratio across every matched section, whatever the threshold. The `structure` column says whether the section has the same number of paragraphs, bullets, table rows and headings in both languages: `same` means the gap is translation density, `fewer` means Arabic content is genuinely absent.

| # | Route | Section | Text ratio | Chars EN/AR | Blocks EN/AR | Structure |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| 1 | `/glossary` | Contract Asset | 54% | 190/103 | 4/4 | same |
| 2 | `/roadmap` | Write your decision summary | 55% | 155/85 | 2/2 | same |
| 3 | `/glossary` | Direct Engagement | 56% | 402/226 | 4/4 | same |
| 4 | `/glossary` | Key Audit Matters (KAM) | 57% | 479/273 | 4/4 | same |
| 5 | `/reportdoc` | 8 Responsibilities of Management and Those Charged … | 57% | 788/450 | 5/5 | same |
| 6 | `/glossary` | Engagement Terms | 58% | 293/170 | 4/4 | same |
| 7 | `/reference.html` | Types of Misstatement & Their Evaluation | 58% | 644/374 | 3/3 | same |
| 8 | `/reference.html` | Objective of the Audit | 59% | 514/302 | 4/4 | same |
| 9 | `/reference.html` | IAS 23 — Borrowing Costs | 60% | 687/413 | 3/3 | same |
| 10 | `/reference.html` | EOM and Other Matter | 60% | 512/309 | 4/4 | same |
| 11 | `/glossary` | Information Produced by the Entity (IPE) | 61% | 271/164 | 4/4 | same |
| 12 | `/reference.html` | Components of the System | 61% | 452/275 | 3/3 | same |
| 13 | `/reviewroom` | RV06 | Misstatements | 61% | 447/273 | 4/4 | same |
| 14 | `/reference.html` | Deposits, Cancellations & Contract Modifications | 61% | 659/403 | 2/2 | same |
| 15 | `/assertions` | Cut-off is not occurrence | 62% | 125/77 | 2/2 | same |
| 16 | `/reportdoc` | 4 Basis for Opinion | 62% | 657/407 | 7/7 | same |
| 17 | `/assertions` | Not every assertion matters for every item | 62% | 195/121 | 2/2 | same |
| 18 | `/companies` | Decision Card (B) — Consignment Goods of 640 Neithe… | 62% | 994/618 | 2/2 | same |
| 19 | `/glossary` | Fraud Risk Factor | 62% | 676/421 | 4/4 | same |
| 20 | `/itemexam` | Line-Item Examination | 62% | 191/119 | 2/2 | same |
| 21 | `/reference.html` | The Written Assurance Report — The Minimum Elements… | 62% | 3516/2193 | 14/14 | same |
| 22 | `/reference.html` | ISA 210 / 220 / 230 | 62% | 934/583 | 6/6 | same |
| 23 | `/glossary` | Revision | 63% | 334/209 | 4/4 | same |
| 24 | `/practicehub` | IFRS 18 Presentation and Disclosure Lab | 63% | 203/127 | 2/2 | same |
| 25 | `/assertions` | Presentation is part of every category | 63% | 175/110 | 2/2 | same |

## Ranked findings

Ranked by missing content volume: structural blocks first (weighted by kind), then characters.

| # | Kind | Severity | Route | Section | Blocks EN/AR | Text EN/AR | Text ratio |
| ---: | --- | --- | --- | --- | ---: | ---: | ---: |

