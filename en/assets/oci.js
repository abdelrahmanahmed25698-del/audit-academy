/* oci.js — "Other comprehensive income (OCI)": a complete map of OCI items —
 * what gives rise to each item, whether it is ever reclassified to profit or
 * loss or never returns, and where it accumulates within equity. Original text
 * built on IAS 1, IFRS 9, IAS 16, IAS 19, IAS 21 and IFRS 17 as endorsed by SOCPA. */
(() => {
  "use strict";

  /* Main table rows: [item, item (short label), standard, what gives rise to it,
     the reclassification ruling and when, where it accumulates in equity] */
  const NEVER = [
    ["Revaluation surplus on property, plant and equipment and intangible assets", "Revaluation surplus — PPE & intangible assets", "IAS 16 · IAS 38",
      "Revaluing an asset at fair value above its carrying amount (and later reversals within the limits of the existing surplus for the same asset).",
      "Never reclassified. On disposal of the asset, the remaining surplus may be transferred directly within equity to retained earnings without passing through the income statement; a gradual transfer during use is also permitted, up to the difference in depreciation between the revalued basis and the cost basis.",
      "Revaluation surplus within equity"],
    ["Remeasurements of defined benefit plans", "Remeasurements of defined benefit plans", "IAS 19",
      "Actuarial gains and losses (changes in demographic and financial assumptions and experience results), the return on plan assets excluding amounts included in net interest, and the effect of the asset ceiling excluding interest.",
      "Never reclassified — not on settlement and not on termination of the plan; it may only be transferred within equity.",
      "Equity (defined benefit remeasurement reserve or retained earnings, according to the entity’s presentation)"],
    ["Equity instruments at fair value through other comprehensive income under an irrevocable election", "Equity instruments at FVOCI — irrevocable election", "IFRS 9",
      "Fair value changes on investments in equity instruments not held for trading, where the entity elected at initial recognition — irrevocably — to present the changes in other comprehensive income.",
      "Never reclassified. On disposal, the cumulative amount is transferred within equity (to retained earnings) and does not pass through the income statement; dividends alone are recognised in the income statement unless they represent a recovery of part of the cost of the investment.",
      "Fair value reserve — equity instruments"],
    ["Fair value changes attributable to own credit risk on liabilities under the fair value option", "Own credit risk — liabilities designated at FVTPL", "IFRS 9",
      "The portion of the fair value change of a financial liability the entity designated at fair value through profit or loss that is attributable to changes in the entity’s own credit risk.",
      "Presented in other comprehensive income and never reclassified — even when the liability is settled (a transfer within equity is permitted). Exception: if that presentation would create or enlarge an accounting mismatch in the income statement, the entire fair value change goes to the income statement in the first place.",
      "Equity (own credit risk reserve)"],
    ["Insurance finance income and expenses disaggregated to other comprehensive income under a policy choice", "Insurance finance income/expenses disaggregated to OCI", "IFRS 17",
      "The effect of changes in discount rates and financial variables on insurance contract liabilities, where the entity chooses as an accounting policy to disaggregate insurance finance between the income statement and other comprehensive income.",
      "With care, and briefly: for contracts without direct participation, it is not reclassified to the income statement on derecognition — the cumulative amount is transferred within equity; for direct participation contracts (the variable fee approach, VFA), the OCI amount mirrors the entity’s share of the underlying items and the corresponding amounts in the assets held.",
      "Equity (insurance finance reserve)"]
  ];

  const AGAIN = [
    ["Debt instruments at fair value through other comprehensive income", "Debt instruments at FVOCI", "IFRS 9",
      "Fair value changes on debt instruments whose business model is both “hold to collect and sell” and whose contractual cash flows are solely payments of principal and interest (SPPI).",
      "Reclassified to the income statement on disposal (derecognition). Note: interest using the effective interest method, expected credit losses and foreign exchange differences go directly to the income statement while the instrument is held — they do not wait for disposal.",
      "Fair value reserve — debt instruments"],
    ["The effective portion of a cash flow hedge", "Cash flow hedge reserve", "IFRS 9",
      "Gains and losses on the effective portion of a hedging instrument designated for a highly probable forecast transaction (future purchases, sales or interest).",
      "Reclassified when the hedged item affects profit or loss. If the transaction results in a non-financial asset or liability, the amount is included in the initial cost of that asset or liability (a basis adjustment) and does not pass through the income statement. If the transaction is no longer expected to occur, it is reclassified immediately.",
      "Cash flow hedge reserve"],
    ["Foreign currency translation differences", "Foreign currency translation differences", "IAS 21",
      "Translation differences on converting a foreign operation’s financial statements into the group’s presentation currency: assets and liabilities at the closing rate, income and expenses at transaction-date rates or a period average.",
      "Reclassified on disposal of the foreign operation. A partial disposal of a subsidiary without loss of control: the disposed share is attributed to non-controlling interests and nothing is reclassified to the income statement; loss of control, significant influence or joint control, on the other hand, is treated as a disposal and the related amount is reclassified.",
      "Foreign currency translation reserve"],
    ["Hedge of a net investment in a foreign operation", "Net investment hedge", "IAS 21 · IFRS 9",
      "Gains and losses on the effective portion of an instrument hedging a net investment in a foreign operation (a derivative instrument or a foreign-currency liability qualifying as a hedging instrument).",
      "Treated the same way as translation differences: it accumulates in equity and is reclassified to the income statement on disposal of the foreign operation (or the related disposed part).",
      "Translation reserve / hedge reserve within equity"]
  ];

  const AUDIT_FLAGS = [
    "Reclassifying a revaluation surplus or defined benefit remeasurements to the income statement on disposal or settlement — a material error: these two items never pass through the income statement, and any amount of them found there must be corrected.",
    "On selling an FVOCI equity instrument: recycling its cumulative balance to the income statement instead of transferring it within equity — or the forgotten reverse: selling an FVOCI debt instrument without reclassifying its balance, leaving the reserve hanging in equity with no asset behind it.",
    "A balance left in the cash flow hedge reserve after the forecast transaction has stopped being expected (a cancelled project, purchases that will not happen) — it must be reclassified immediately, not on “use”.",
    "Errors on partial disposals of foreign operations: reclassifying translation differences to the income statement while control is retained (the correct treatment: attribute them to non-controlling interests), or failing to reclassify when control is actually lost.",
    "Tax errors: presenting items before tax without showing the aggregate income tax on them in a single line, omitting disclosure of the tax on each item including reclassification adjustments (IAS 1.90-91), or forgetting the deferred tax on a revaluation surplus.",
    "Aggregation and presentation errors: mixing “will be reclassified” items with “will not be reclassified” items in a single group contrary to IAS 1.82A, failing to present the share of associates and joint ventures in OCI separately and grouped on the same split, or hiding the amounts reclassified during the period inside the net movement of the reserve.",
    "Applying a “basis adjustment” to a financial asset: a basis adjustment is specific to non-financial assets and liabilities arising from a hedged transaction; for a financial asset, the amount is reclassified to the income statement when the hedged item affects profit.",
    "Stale hanging reserves with no movement and no justification (a translation reserve for an operation disposed of years ago, a hedge reserve for a transaction that has lapsed) — a sign of a missed reclassification that must be traced until it is cleared or justified."
  ];

  /* "Recycle or not?" drill: answer = "again" reclassified later · "never" never reclassified */
  const DRILL = [
    { q: "A revaluation gain on an office building arising when the revaluation model (IAS 16) was applied.", a: "never",
      why: "A revaluation surplus is never reclassified; when the building is sold it is transferred within equity to retained earnings." },
    { q: "A fair value gain on bonds classified as FVOCI whose business model is hold to collect and sell.", a: "again",
      why: "The cumulative amount on FVOCI debt instruments is reclassified to the income statement on disposal." },
    { q: "An actuarial loss on a defined benefit plan obligation after changes in discount and mortality assumptions.", a: "never",
      why: "Remeasurements of defined benefit plans (IAS 19) are never reclassified, even when the plan is settled." },
    { q: "Translation differences on the financial statements of a foreign subsidiary into the group’s presentation currency.", a: "again",
      why: "Translation differences (IAS 21) are reclassified to the income statement on disposal of the foreign operation." },
    { q: "A fair value gain on shares the entity elected — irrevocably — at purchase to present in OCI.", a: "never",
      why: "FVOCI equity instruments under the election are never reclassified; on sale the cumulative amount is transferred within equity." },
    { q: "The effective portion of a gain on a cash flow hedging instrument for expected raw-material purchases next year.", a: "again",
      why: "The hedge reserve is reclassified when the hedged item affects profit — or applied as a basis adjustment to a resulting non-financial asset." },
    { q: "A fair value gain on bonds issued under the fair value option, attributable to an improvement in the issuer’s own credit risk.", a: "never",
      why: "The own credit risk portion is presented in OCI and is never reclassified (IFRS 9)." },
    { q: "The effective portion of a gain on a hedge of a net investment in a foreign subsidiary.", a: "again",
      why: "It is treated like translation differences: reclassified to the income statement on disposal of the foreign operation." }
  ];

  const rowHtml = r => `<tr>
      <th scope="row">${r[0]}<br><span dir="ltr" class="muted">${r[1]}</span></th>
      <td><bdi dir="ltr">${r[2]}</bdi></td>
      <td>${r[3]}</td>
      <td>${r[4]}</td>
      <td>${r[5]}</td>
    </tr>`;

  function render(root, api) {
    const fmt = v => api.format(v, 0);
    root.innerHTML = `
    <section class="panel stack">
      <div class="section-head">
        <p class="eyebrow">IAS 1 · Presentation of financial statements</p>
        <h2>What exactly goes into other comprehensive income?</h2>
        <p><strong>Comprehensive income</strong> is the change in equity during a period resulting from transactions and other events, other than transactions with owners in their capacity as owners (IAS 1.7). <strong>Total comprehensive income</strong> = profit or loss for the period + the items of other comprehensive income — the items that standards require or permit to be presented outside the income statement instead of in it.</p>
        <p>Presentation: a single statement of comprehensive income in two consecutive sections (profit or loss, then other comprehensive income), or two separate statements where the second begins with profit or loss for the period. Either way, the statement of changes in equity shows the movement of each reserve separately.</p>
      </div>
      <ul>
        <li><strong>The grouping rule (IAS 1.82A):</strong> OCI items are grouped into only two groups: items that will <em>not</em> be reclassified to profit or loss later, and items that <em>will</em> be reclassified when specified conditions are met. The share of associates and joint ventures accounted for using the equity method in OCI is presented separately and grouped on the same split.</li>
        <li><strong>Tax (IAS 1.90-91):</strong> the income tax relating to each item — including reclassification adjustments — is disclosed either on the face of the statement or in the notes. Items may be presented net of their tax effect, or before tax with the aggregate tax on them shown in a single line.</li>
        <li><strong>On reclassification,</strong> the amount recycled to profit or loss in the period is disclosed, so the movement does not disappear inside the net change in the reserve.</li>
        <li><strong>The Saudi context:</strong> IFRS as endorsed in the Kingdom by SOCPA applies the same IAS 1 presentation, with no local amendment to the OCI items or their recycling rules.</li>
        <li><strong>And what about IFRS 18?</strong> The new standard (effective from 2027) keeps the OCI categories and their reclassification rules exactly as they are; what it changes is the structure of the income statement itself (operating, investing and financing categories and mandatory subtotals) — its details are in the IFRS 18 lab.</li>
      </ul>
    </section>

    <section class="panel stack" id="oci-table" tabindex="-1">
      <div class="section-head">
        <p class="eyebrow">The complete map</p>
        <h2>Every item: what gives rise to it, and does it come back to the income statement?</h2>
        <p>Nine items cover, in practice, everything that passes through other comprehensive income. For each item there is one dividing question: will it one day be reclassified (recycled) to profit or loss, or was it born outside the income statement to die outside it?</p>
      </div>
      <div class="table-wrap">
        <table class="oci-table">
          <thead><tr>
            <th scope="col">Item</th>
            <th scope="col">Standard</th>
            <th scope="col">What gives rise to it?</th>
            <th scope="col">Is it reclassified to profit or loss? And when?</th>
            <th scope="col">Where does it accumulate in equity?</th>
          </tr></thead>
          <tbody>
            <tr class="oci-band"><th scope="row" colspan="5">Group one — will never be reclassified to profit or loss</th></tr>
            ${NEVER.map(rowHtml).join("")}
            <tr class="oci-band"><th scope="row" colspan="5">Group two — will be reclassified later when specified conditions are met</th></tr>
            ${AGAIN.map(rowHtml).join("")}
          </tbody>
        </table>
      </div>
      <p class="muted">A quick memory rule: “ownership and internal valuation” items (revaluation, defined benefits, equity instruments under the election, own credit) never come back; “timing, translation and hedging” items (FVOCI debt instruments, hedges, translation differences) come back when their deferred event occurs.</p>
    </section>

    <section class="panel stack" id="oci-examples" tabindex="-1">
      <div class="section-head">
        <p class="eyebrow">Worked examples</p>
        <h2>Two examples: one that recycles and one that never does</h2>
      </div>
      <h3>Example A — An FVOCI debt instrument: from purchase to sale and reclassification</h3>
      <p>On 1 January 2026 a company bought bonds for <bdi>${fmt(1000000)}</bdi> SAR, which is their amortised cost (matching nominal value, effective interest of 5% collected in cash annually), and classified them at fair value through other comprehensive income because its business model is hold to collect and sell.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th scope="col">Event</th><th scope="col">Income statement (SAR)</th><th scope="col">Other comprehensive income (SAR)</th></tr></thead>
          <tbody>
            <tr><th scope="row">2026 interest using the effective interest method (5%)</th><td>${fmt(50000)}</td><td>—</td></tr>
            <tr><th scope="row">Expected credit loss recognised in 2026</th><td>(${fmt(8000)})</td><td>${fmt(8000)} — the allowance is offset in OCI so it does not reduce the carrying amount presented at fair value</td></tr>
            <tr><th scope="row">Fair value rises at 31 December 2026 to ${fmt(1060000)}</th><td>—</td><td>${fmt(60000)}</td></tr>
            <tr><th scope="row"><strong>Cumulative OCI balance at the end of 2026</strong></th><td>—</td><td><strong>${fmt(68000)}</strong></td></tr>
            <tr><th scope="row">Sale of the bonds in 2027 for ${fmt(1075000)}: disposal gain before recycling (${fmt(1075000)} − ${fmt(1060000)})</th><td>${fmt(15000)}</td><td>—</td></tr>
            <tr><th scope="row">Reclassification of the full cumulative balance on disposal</th><td>${fmt(68000)}</td><td>(${fmt(68000)})</td></tr>
          </tbody>
        </table>
      </div>
      <p>Consistency check: the total that passed through the income statement over the instrument’s life = ${fmt(50000)} − ${fmt(8000)} + ${fmt(15000)} + ${fmt(68000)} = <strong>${fmt(125000)}</strong> SAR, which is exactly the net cash realised (${fmt(50000)} coupon + ${fmt(1075000)} sale − ${fmt(1000000)} purchase). Reclassification here is not “new profit” — it is a transfer of what accumulated in OCI to its final home.</p>
      <h3>Example B — A revaluation surplus: transferred within equity and never passes through the income statement</h3>
      <p>An office building with a carrying amount before revaluation of <bdi>${fmt(2000000)}</bdi> SAR was revalued to <bdi>${fmt(2600000)}</bdi> SAR, creating a revaluation surplus of <bdi>${fmt(600000)}</bdi> SAR in other comprehensive income (before the deferred tax effect). Remaining useful life: 20 years:</p>
      <ul>
        <li>Annual depreciation after revaluation is ${fmt(130000)} SAR versus ${fmt(100000)} on the cost basis; the difference (${fmt(30000)} a year) may be transferred from the surplus to retained earnings directly within equity — to the extent the surplus is “consumed” by using the asset.</li>
        <li>After 4 years the building was sold for its carrying amount of ${fmt(2080000)} SAR, so there is no disposal gain or loss in the income statement.</li>
        <li>At the moment of sale, the entire remaining surplus — ${fmt(600000)} − (4 × ${fmt(30000)}) = <strong>${fmt(480000)}</strong> SAR — is transferred from the revaluation surplus to retained earnings <em>within equity</em>.</li>
      </ul>
      <p class="notice">The practical warning sign: if this amount (${fmt(480000)}) had been recycled to the income statement, the profit of the year of sale would have been inflated by it with no basis in the standard — one of the presentation errors auditors hunt for most in revaluation files.</p>
    </section>

    <section class="panel stack">
      <div class="section-head">
        <p class="eyebrow">The auditor’s lens</p>
        <h2>Common errors and warning signs</h2>
      </div>
      <ul>
        ${AUDIT_FLAGS.map(f => `<li>${f}</li>`).join("")}
      </ul>
    </section>

    <section class="panel stack" id="oci-drill" tabindex="-1">
      <div class="section-head">
        <p class="eyebrow">Interactive drill</p>
        <h2>Recycle or not?</h2>
        <p>Eight items. For each one, choose its fate: will it be reclassified to profit or loss later, or is it never reclassified? Feedback is immediate, with the reason.</p>
      </div>
      <p role="status" class="oci-score">You have answered 0 of 8 · 0 correct</p>
      <div class="stack" id="oci-drill-list">
        ${DRILL.map((d, i) => `
        <form class="stack oci-drill-item" data-oci-drill="${i}">
          <fieldset>
            <legend tabindex="-1">${i + 1}. ${d.q}</legend>
            <div class="quiz-choices">
              <label><input type="radio" name="oci-choice-${i}" value="again" required> <span>Reclassified to profit or loss later</span></label>
              <label><input type="radio" name="oci-choice-${i}" value="never" required> <span>Never reclassified</span></label>
            </div>
          </fieldset>
          <div class="feedback-box" role="status" hidden></div>
          <div class="actions"><button type="submit" class="button primary">Check my answer</button></div>
        </form>`).join("")}
      </div>
      <div class="actions"><button type="button" class="button" id="oci-drill-reset">Restart the drill</button></div>
    </section>

    <section class="panel stack">
      <div class="section-head">
        <p class="eyebrow">Complete the picture</p>
        <h2>Links inside the Academy</h2>
      </div>
      <p>The “accumulated OCI items” examination card (ix-eq-04) in Item Examination applies this map procedurally: its risks, assertions, documents and examination procedures.</p>
      <div class="actions">
        ${api.link("itemexam", "Item examination — accumulated OCI card (ix-eq-04)", "ix-eq-04")}
        ${api.link("standards", "IAS 1 entry in the full standards", "std-row-IAS-1")}
        ${api.link("ifrs18", "IFRS 18 lab — what changes in 2027?")}
      </div>
    </section>`;

    const scoreEl = root.querySelector(".oci-score");
    const state = new Map();
    const updateScore = () => {
      const answered = state.size;
      const correct = [...state.values()].filter(Boolean).length;
      scoreEl.textContent = `You have answered ${answered} of ${DRILL.length} · ${correct} correct`;
    };
    root.querySelectorAll("[data-oci-drill]").forEach(form => {
      form.addEventListener("submit", ev => {
        ev.preventDefault();
        const i = Number(form.dataset.ociDrill);
        const picked = form.querySelector("input[type=radio]:checked");
        if (!picked) return;
        const d = DRILL[i];
        const ok = picked.value === d.a;
        state.set(i, ok);
        const box = form.querySelector(".feedback-box");
        box.hidden = false;
        box.innerHTML = `<strong>${ok ? "Correct answer." : "Not correct."}</strong> ${d.why}`;
        form.querySelectorAll("input[type=radio]").forEach(r => { r.disabled = true; });
        form.querySelector("button[type=submit]").disabled = true;
        updateScore();
      });
    });
    root.querySelector("#oci-drill-reset")?.addEventListener("click", () => { render(root, api); });
  }

  Academy.register({
    id: "oci",
    label: "Other comprehensive income (OCI)",
    title: "Other comprehensive income (OCI)",
    description: "A complete map of other comprehensive income items: what gives rise to each item, whether it is reclassified to profit or loss later or never returns, and where it accumulates within equity — with worked examples and a “Recycle or not?” drill.",
    keywords: "OCI other comprehensive income IAS 1 reclassification recycling FVOCI revaluation defined benefits IAS 19 cash flow hedge translation differences IAS 21 IFRS 9 IFRS 17 revaluation surplus",
    render,
    links: [
      { title: "The complete map of OCI items", text: "Nine items in two groups: what gives rise to them, their recycling ruling, and where they accumulate", tag: "IAS 1.82A", anchor: "oci-table" },
      { title: "Two worked examples", text: "An FVOCI debt instrument from purchase to reclassification, and a revaluation surplus transferred within equity", tag: "Examples", anchor: "oci-examples" },
      { title: "Drill: recycle or not?", text: "Eight items — choose the fate of each item and get the reason immediately", tag: "Drill", anchor: "oci-drill" }
    ]
  });
})();
