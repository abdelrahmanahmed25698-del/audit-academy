'use strict';
/*
 * Calculator numeric edge cases — live behaviour, both mirrors.
 *
 * These tests drive the real `run(values)` functions in en/ and ar/ assets.
 * They pin what the shipped calculators actually do at the boundaries the
 * learner can reach through the form: zero, negative, minimum/maximum rates,
 * very large populations, very small amounts, exact threshold equality and
 * rejected inputs. No formula is reimplemented here.
 */

const path = require('path');
const { ROOT, loadModule, section, test, eq, close, ok, throws } = require('./lib/harness');

function metric(result, label) {
  const found = (result.metrics || []).find(entry => entry[0] === label);
  ok(found, 'metric "' + label + '" missing; got ' + JSON.stringify((result.metrics || []).map(e => e[0])));
  return found[1];
}

function defaults(tool) {
  const values = {};
  (tool.fields || []).forEach(field => { values[field.id] = field.value; });
  return values;
}

function pick(models, id) {
  const found = models.find(tool => tool.id === id);
  ok(found, 'tool "' + id + '" missing');
  return found;
}

module.exports = function run() {
  const en = loadModule(path.join(ROOT, 'en/assets/calculators.js')).models;
  const ar = loadModule(path.join(ROOT, 'ar/assets/calculators.js')).models;

  section('calculator edge cases: materiality (zero, negative, min/max rate, large, tiny)');

  test('zero benchmark warns and returns zero planning levels', () => {
    const tool = pick(en, 'materiality');
    const result = tool.run({ ...defaults(tool), base: 0 });
    eq(metric(result, 'Overall materiality OM'), 0, 'OM');
    eq(metric(result, 'Performance materiality PM'), 0, 'PM');
    eq(metric(result, 'Clearly trivial misstatement threshold (CTT)'), 0, 'CTT');
    eq(result.warn, true, 'warn flag');
  });

  test('negative benchmark warns and preserves the negative sign (live behaviour)', () => {
    const tool = pick(en, 'materiality');
    const result = tool.run({ ...defaults(tool), base: -1000000 });
    eq(metric(result, 'Overall materiality OM'), -20000, 'OM');
    eq(metric(result, 'Performance materiality PM'), -10000, 'PM');
    eq(metric(result, 'Clearly trivial misstatement threshold (CTT)'), -1000, 'CTT');
    eq(result.warn, true, 'warn flag');
  });

  test('1e12 benchmark stays exact at 2% high aggregation risk', () => {
    const tool = pick(en, 'materiality');
    const result = tool.run({ ...defaults(tool), base: 1e12, rate: 2, risk: 'higher' });
    eq(metric(result, 'Overall materiality OM'), 20000000000, 'OM');
    eq(metric(result, 'Performance materiality PM'), 10000000000, 'PM');
    eq(metric(result, 'Clearly trivial misstatement threshold (CTT)'), 1000000000, 'CTT');
    eq(result.warn, false, 'warn flag');
  });

  test('minimum rate 0.01% computes 100 / 50 / 5 on a 1,000,000 benchmark', () => {
    const tool = pick(en, 'materiality');
    const result = tool.run({ ...defaults(tool), base: 1000000, rate: 0.01 });
    eq(metric(result, 'Overall materiality OM'), 100, 'OM');
    eq(metric(result, 'Performance materiality PM'), 50, 'PM');
    eq(metric(result, 'Clearly trivial misstatement threshold (CTT)'), 5, 'CTT');
    eq(result.warn, true, 'outside-range flag');
  });

  test('maximum rate 100% computes 1,000,000 / 500,000 / 50,000 and warns', () => {
    const tool = pick(en, 'materiality');
    const result = tool.run({ ...defaults(tool), base: 1000000, rate: 100 });
    eq(metric(result, 'Overall materiality OM'), 1000000, 'OM');
    eq(metric(result, 'Performance materiality PM'), 500000, 'PM');
    eq(metric(result, 'Clearly trivial misstatement threshold (CTT)'), 50000, 'CTT');
    eq(result.warn, true, 'outside-range flag');
  });

  test('tiny benchmark 1e-9 keeps finite values (no underflow to zero)', () => {
    const tool = pick(en, 'materiality');
    const result = tool.run({ ...defaults(tool), base: 1e-9, rate: 2 });
    const om = metric(result, 'Overall materiality OM');
    ok(Number.isFinite(om) && om > 0, 'OM finite and positive: ' + om);
    close(om, 2e-11, 1e-24, 'OM');
    close(metric(result, 'Performance materiality PM'), 1e-11, 1e-24, 'PM');
    close(metric(result, 'Clearly trivial misstatement threshold (CTT)'), 1e-12, 1e-24, 'CTT');
  });

  section('calculator edge cases: audit risk boundaries');

  test('AR=IR=CR=100 gives RMM 100 and detection risk 100 without warnings', () => {
    const tool = pick(en, 'audit-risk');
    const result = tool.run({ ...defaults(tool), ar: 100, ir: 100, cr: 100, rely: 'yes' });
    eq(metric(result, 'Risk of material misstatement'), 100, 'RMM');
    eq(metric(result, 'Calculated detection risk'), 100, 'DR');
    eq(result.warn, false, 'warn flag');
  });

  test('AR=IR=CR=0.01 gives RMM 0.000001 and detection risk 1,000,000', () => {
    const tool = pick(en, 'audit-risk');
    const result = tool.run({ ...defaults(tool), ar: 0.01, ir: 0.01, cr: 0.01, rely: 'yes' });
    close(metric(result, 'Risk of material misstatement'), 0.000001, 1e-12, 'RMM');
    eq(metric(result, 'Calculated detection risk'), 1000000, 'DR');
  });

  test('without reliance RMM is inherent risk alone and DR = AR / IR', () => {
    const tool = pick(en, 'audit-risk');
    const result = tool.run({ ...defaults(tool), ar: 5, ir: 80, cr: 60, rely: 'no' });
    eq(metric(result, 'Risk of material misstatement'), 80, 'RMM');
    eq(metric(result, 'Calculated detection risk'), 6.25, 'DR');
  });

  section('calculator edge cases: misstatement projection');

  test('projection exactly equal to TM breaches the threshold (>= boundary)', () => {
    const tool = pick(en, 'projection');
    const result = tool.run({ ...defaults(tool), sub: 1e7, sample: 1e6, sampleError: 30000, anomaly: 0, targeted: 0, tm: 300000 });
    eq(metric(result, 'Signed misstatement ratio'), 3, 'ratio');
    eq(metric(result, 'Projection'), 300000, 'projection');
    eq(metric(result, 'Total including targeted errors'), 300000, 'total');
    eq(result.warn, true, 'breach flag');
  });

  test('negative misstatement projects with its sign and still breaches on magnitude', () => {
    const tool = pick(en, 'projection');
    const result = tool.run({ ...defaults(tool), sub: 1e7, sample: 1e6, sampleError: -30000, anomaly: 0, targeted: 0, tm: 300000 });
    eq(metric(result, 'Signed misstatement ratio'), -3, 'ratio');
    eq(metric(result, 'Projection'), -300000, 'projection');
    eq(result.warn, true, 'breach flag');
  });

  test('extreme ratio (sample 0.01 of 1e12) stays finite at 1e26', () => {
    const tool = pick(en, 'projection');
    const result = tool.run({ ...defaults(tool), sub: 1e12, sample: 0.01, sampleError: 1e12, anomaly: 0, targeted: 0, tm: 1e12 });
    const projected = metric(result, 'Projection');
    ok(Number.isFinite(projected), 'finite projection: ' + projected);
    eq(projected, 1e26, 'projection');
    eq(metric(result, 'Signed misstatement ratio'), 10000000000000000, 'ratio');
  });

  test('sample larger than its population is rejected before arithmetic', () => {
    const tool = pick(en, 'projection');
    throws(() => tool.run({ ...defaults(tool), sub: 1e7, sample: 10000001, sampleError: 100, anomaly: 0, targeted: 0, tm: 100000 }),
      'The sample value must not exceed the value of its population.');
  });

  section('calculator edge cases: lease, provision, tax, ECL, fair value');

  test('0% lease discount rate yields rent x years plus prepayments', () => {
    const tool = pick(en, 'lease');
    const result = tool.run({ ...defaults(tool), rate: 0 });
    eq(metric(result, 'Lease liability at commencement'), 800000, 'liability');
    eq(metric(result, 'Right-of-use asset at commencement'), 830000, 'ROU asset');
    eq(metric(result, 'Annual depreciation'), 207500, 'depreciation');
  });

  test('one-year zero-interest lease with 0.01 rent returns 0.01 for all measures', () => {
    const tool = pick(en, 'lease');
    const result = tool.run({ rent: 0.01, years: 1, rate: 0, prepay: 0, idc: 0, restore: 0, incentive: 0 });
    eq(metric(result, 'Lease liability at commencement'), 0.01, 'liability');
    eq(metric(result, 'Right-of-use asset at commencement'), 0.01, 'ROU asset');
    eq(metric(result, 'Annual depreciation'), 0.01, 'depreciation');
  });

  test('provision with 0% discount is undiscounted; 100% x 100 years stays finite', () => {
    const tool = pick(en, 'provision');
    const flat = tool.run({ ...defaults(tool), best: 1e12, years: 100, rate: 0 });
    eq(metric(flat, 'Present value'), 1e12, 'present value at 0%');
    eq(metric(flat, 'Unwinding of the discount in the first year'), 0, 'unwinding at 0%');
    const steep = tool.run({ ...defaults(tool), best: 1e6, years: 100, rate: 100 });
    const pv = metric(steep, 'Present value');
    ok(Number.isFinite(pv) && pv > 0, 'finite positive PV at 100%/100y: ' + pv);
    close(pv, 1000000 / Math.pow(2, 100), 1e-30, 'PV discount factor');
  });

  test('deferred tax difference of 1e12 at 0% and 100% stays exact', () => {
    const tool = pick(en, 'tax');
    const zeroRate = tool.run({ ...defaults(tool), book: 0, taxbase: 1e12, rate: 0 });
    eq(metric(zeroRate, 'Taxable / (deductible) difference'), -1000000000000, 'difference');
    eq(metric(zeroRate, 'Deferred tax liability'), 0, 'DTL at 0%');
    eq(metric(zeroRate, 'Deferred tax asset recognised'), 0, 'DTA at 0%');

    const fullRate = tool.run({ ...defaults(tool), book: 1e12, taxbase: 0, rate: 100 });
    eq(metric(fullRate, 'Taxable / (deductible) difference'), 1000000000000, 'difference');
    eq(metric(fullRate, 'Deferred tax liability'), 1000000000000, 'DTL at 100%');
    eq(metric(fullRate, 'Deferred tax asset recognised'), 0, 'DTA at 100%');
  });

  test('ECL with zero balances returns zero; 100% rates with overlay 10 are capped at 100%', () => {
    const tool = pick(en, 'ecl');
    const zero = tool.run({ current: 0, near: 0, late: 0, cRate: 1, nRate: 5, lRate: 30, overlay: 1.2, opening: 0 });
    eq(metric(zero, 'Estimated ECL allowance'), 0, 'allowance');
    eq(metric(zero, 'Increase / (reversal) of the allowance'), 0, 'movement');

    const capped = tool.run({ current: 1e12, cRate: 100, near: 1e12, nRate: 100, late: 1e12, lRate: 100, overlay: 10, opening: 0 });
    eq(metric(capped, 'Estimated ECL allowance'), 3000000000000, 'capped allowance');
    eq(metric(capped, 'Increase / (reversal) of the allowance'), 3000000000000, 'movement');
  });

  test('fair value multiplication with a zero cap is rejected with a clear error', () => {
    const tool = pick(en, 'fair');
    throws(() => tool.run({ ...defaults(tool), noi: 1000000, cap: 0 }),
      'The capitalisation rate after the decrease must remain positive.');
  });

  section('calculator edge cases: both mirrors agree numerically');

  test('en and ar mirrors return identical numeric metrics for the same edge inputs', () => {
    const cases = [
      ['materiality', { base: 0 }],
      ['materiality', { base: -1000000 }],
      ['materiality', { base: 1e12, rate: 2, risk: 'higher' }],
      ['audit-risk', { ar: 100, ir: 100, cr: 100 }],
      ['audit-risk', { ar: 0.01, ir: 0.01, cr: 0.01 }],
      ['projection', { sub: 1e7, sample: 1e6, sampleError: -30000, anomaly: 0, targeted: 0, tm: 300000 }],
      ['tax', { book: 1e12, taxbase: 0, rate: 100 }],
      ['lease', { rate: 0 }],
      ['provision', { best: 1e6, years: 100, rate: 100 }],
      ['ecl', { current: 0, near: 0, late: 0, opening: 0 }]
    ];
    const mismatches = [];
    for (const [id, patch] of cases) {
      const enTool = pick(en, id);
      const arTool = pick(ar, id);
      const enResult = enTool.run({ ...defaults(enTool), ...patch });
      const arResult = arTool.run({ ...defaults(arTool), ...patch });
      if (enResult.metrics.length !== arResult.metrics.length) {
        mismatches.push(id + ': metric count ' + enResult.metrics.length + ' vs ' + arResult.metrics.length);
        continue;
      }
      enResult.metrics.forEach((entry, index) => {
        const other = arResult.metrics[index];
        if (entry[2] !== other[2]) mismatches.push(id + ' metric ' + index + ': type ' + entry[2] + ' vs ' + other[2]);
        if (typeof entry[1] === 'number') {
          if (typeof other[1] !== 'number' || !Object.is(entry[1], other[1]) && Math.abs(entry[1] - other[1]) > 1e-9 * Math.max(1, Math.abs(entry[1]))) {
            mismatches.push(id + ' metric ' + index + ': ' + entry[1] + ' vs ' + other[1]);
          }
        }
      });
    }
    eq(mismatches, [], 'numeric differences between mirrors');
  });

  test('every tool returns no NaN/Infinity in its metric values at defaults (both mirrors)', () => {
    const bad = [];
    for (const [locale, models] of [['en', en], ['ar', ar]]) {
      models.forEach(tool => {
        const result = tool.run(defaults(tool));
        (result.metrics || []).forEach((entry, index) => {
          const value = entry[1];
          if (typeof value === 'number' && !Number.isFinite(value)) bad.push(locale + '/' + tool.id + '[' + index + ']=' + value);
          if (typeof value === 'string' && /\b(NaN|Infinity|undefined|null)\b/.test(value)) bad.push(locale + '/' + tool.id + '[' + index + ']=' + value);
        });
      });
    }
    eq(bad, [], 'non-finite or placeholder metric values');
  });
};
