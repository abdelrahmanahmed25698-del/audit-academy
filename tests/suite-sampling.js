'use strict';
/*
 * Sampling Studio suite — the second highest-risk area, because a wrong number
 * here is a wrong audit conclusion, not a cosmetic glitch.
 *
 * sampling.js exports its models, so these tests drive the real reconciliation,
 * IPE, selection and evaluation logic against the module's own fixtures (the
 * fictional case the learner sees on screen). Expected values below are derived
 * from the published TOD table and the fixture data, not copied from output.
 */

const path = require('path');
const { ROOT, loadModule, section, test, eq, close, ok, doesNotThrow } = require('./lib/harness');

// sampling.js declares `const tm = 1_500_000` internally and does not export it.
// The fixture's remaining population is 25 million, so TM is 6% of it.
const TM = 1500000;
const RESIDUAL = 25000000;

module.exports = function run() {
  const { def, models } = loadModule(path.join(ROOT, 'en/assets/sampling.js'));
  const calc = loadModule(path.join(ROOT, 'en/assets/calculators.js'));
  const tod = calc.models.find(tool => tool.id === 'tod');
  ok(tod, 'the tod calculator is required by sampling.js but was not found');

  /** fixture state with every sample and directed item marked tested */
  function completed() {
    const base = models.fixtureState();
    const plan = models.createPlan(base, tod);
    const tested = {};
    [...models.target, ...plan.sample.map(item => item.row)].forEach(row => {
      tested[row.id] = true;
    });
    return { state: { ...base, tested }, plan };
  }

  /* ------------------------------------------------- registration + fixture */

  section('sampling: registration and fixtures');

  test('registers one module with id "sampling"', () => {
    eq(def.id, 'sampling');
  });

  test('exposes the documented model surface', () => {
    ['initial', 'fixtureState', 'systematic', 'reconciliation', 'computeIpeTests',
      'createPlan', 'evaluate', 'sanitizeState'].forEach(name => {
      eq(typeof models[name], 'function', 'models.' + name);
    });
    ok(Array.isArray(models.gl), 'models.gl');
    ok(Array.isArray(models.target), 'models.target');
    ok(Array.isArray(models.ordered), 'models.ordered');
  });

  test('the ledger fixture is 103 rows and the selectable population is the 100 residual rows', () => {
    eq(models.gl.length, 103, 'gl length');
    eq(models.target.length, 3, 'directed items');
    // The three targeted items are excluded from systematic selection, so the
    // ordered population must be gl minus the directed items.
    eq(models.ordered.length, models.gl.length - models.target.length, 'ordered length');
    eq(models.ordered.length, 100);
  });

  test('directed items each carry a documented selection reason', () => {
    models.target.forEach(row => {
      ok(typeof row.reason === 'string' && row.reason.trim().length > 5,
        row.id + ' has no documented reason');
    });
  });

  test('value-based directed items exceed TM and qualitative ones are risk-flagged', () => {
    // Directed items are targeted by value OR by risk: AP-103 (600,000) is a
    // year-end manual journal selected for cut-off risk, not for size.
    models.target.forEach(row => {
      if (/value/i.test(row.reason)) {
        ok(row.amount >= TM, row.id + ' is targeted by value but ' + row.amount + ' < TM');
      } else {
        ok(/risk/i.test(row.reason), row.id + ' must be targeted by value or by risk');
      }
    });
  });

  /* --------------------------------------------------------- reconciliation */

  section('sampling: population reconciliation');

  test('the clean ledger reconciles with no missing or duplicate rows', () => {
    const result = models.reconciliation(models.gl);
    eq(result.missing, [], 'missing');
    eq(result.duplicates, [], 'duplicates');
    eq(result.count, models.gl.length, 'count');
  });

  test('reconciliation is deterministic', () => {
    eq(
      JSON.stringify(models.reconciliation(models.gl)),
      JSON.stringify(models.reconciliation(models.gl))
    );
  });

  test('the uncorrected V1 draft contains exactly one duplicate and one missing ID', () => {
    const result = models.reconciliation(models.draft);
    eq(result.duplicates.length, 1, 'duplicates: ' + JSON.stringify(result.duplicates));
    eq(result.missing.length, 1, 'missing: ' + JSON.stringify(result.missing));
    // count is the number of rows in the export (103 lines), not distinct IDs:
    // the duplicate keeps its line, so distinct IDs are count - duplicates.
    eq(result.count, models.draft.length, 'count = exported rows');
    eq(result.count - result.duplicates.length, models.gl.length - 1, 'distinct IDs');
  });

  test('the reconciled total is the sum of the rows it kept', () => {
    const result = models.reconciliation(models.gl);
    close(result.amount, models.gl.reduce((sum, row) => sum + row.amount, 0), 1e-6, 'amount');
  });

  /* -------------------------------------------------------------------- IPE */

  section('sampling: IPE completeness tests');

  test('IPE tests the fixed 25-item field sample', () => {
    const tests = models.computeIpeTests(models.gl);
    eq(tests.length, 25);
    tests.forEach(item => eq(item.matches, true, 'matches for ' + item.item.id));
  });

  test('IPE flags a tampered row by ID', () => {
    const clean = models.computeIpeTests(models.gl);
    const victim = clean[0].item;
    // Deterministic tamper: change the amount of one row that is known to be
    // inside the fixed 25-item sample, so the failure is not left to chance.
    const tampered = models.gl.map(row =>
      row.id === victim.id ? { ...row, amount: row.amount + 1 } : row
    );
    const after = models.computeIpeTests(tampered);
    eq(after[0].matches, false, 'tampered row ' + victim.id + ' should not match');
  });

  test('IPE tolerates the draft export without throwing', () => {
    const tests = doesNotThrow(() => models.computeIpeTests(models.draft), 'computeIpeTests(draft)');
    eq(tests.length, 25);
  });

  /* -------------------------------------------------------------- selection */

  section('sampling: systematic selection');

  test('selects exactly the requested number of distinct positions', () => {
    const rows = models.systematic(models.ordered, 25, 37);
    eq(rows.length, 25);
    eq(new Set(rows.map(row => row.position)).size, 25, 'duplicate positions');
  });

  test('selection positions are strictly increasing', () => {
    const positions = models.systematic(models.ordered, 25, 37).map(row => row.position);
    for (let i = 1; i < positions.length; i += 1) {
      ok(positions[i] > positions[i - 1],
        'not increasing at index ' + i + ': ' + positions[i - 1] + ' -> ' + positions[i]);
    }
  });

  test('every selected position lies inside the population', () => {
    const rows = models.systematic(models.ordered, 25, 37);
    const max = models.ordered.length;
    rows.forEach(row => {
      ok(row.position >= 1 && row.position <= max,
        'position ' + row.position + ' outside 1..' + max);
      eq(row.row, models.ordered[row.position - 1], 'row at position ' + row.position);
    });
  });

  test('a different start point produces a different but equally sized sample', () => {
    const a = models.systematic(models.ordered, 25, 37).map(row => row.position);
    const b = models.systematic(models.ordered, 25, 12).map(row => row.position);
    eq(b.length, a.length);
    ok(JSON.stringify(a) !== JSON.stringify(b), 'changing the start should move the sample');
  });

  test('the sample interval matches population divided by sample size', () => {
    const rows = models.systematic(models.ordered, 25, 37);
    close(rows[1].position - rows[0].position, models.ordered.length / 25, 1, 'interval');
  });

  /* ------------------------------------------------------------- plan + eval */

  section('sampling: plan and misstatement evaluation');

  const fresh = models.createPlan(models.fixtureState(), tod);
  const { state: done, plan } = completed();

  test('the worked-example plan selects 25 units at 75% confidence', () => {
    eq(fresh.selected, 25);
    eq(fresh.sample.length, 25);
    eq(fresh.confidence, 75);
    close(fresh.interval, 4, 1e-9, 'interval');
  });

  test('the plan positions are distinct and ordered', () => {
    const positions = fresh.sample.map(item => item.position);
    eq(new Set(positions).size, positions.length, 'duplicate positions');
    for (let i = 1; i < positions.length; i += 1) {
      ok(positions[i] > positions[i - 1], 'positions must increase');
    }
  });

  test('a fully tested plan reports a complete sample of 28 items', () => {
    const result = models.evaluate(plan, done);
    eq(result.complete, true);
    eq(result.knownSample, plan.selected + models.target.length);
    eq(result.knownSample, 28);
  });

  test('net total equals projected + anomaly + targeted components', () => {
    const result = models.evaluate(plan, done);
    close(
      result.netTotal,
      result.netProjected + result.anomaly + result.targetedNet,
      1e-6,
      'netTotal'
    );
  });

  test('the net conclusion is measured against TM, not the gross analysis', () => {
    const result = models.evaluate(plan, done);
    eq(result.exceeds, Math.abs(result.netTotal) >= TM, 'exceeds');
    eq(result.exceedsGross, Math.max(result.overAll, Math.abs(result.underAll)) >= TM, 'exceedsGross');
  });

  test('the sampled value is the sum of the sample rows', () => {
    const result = models.evaluate(plan, done);
    close(result.selectedValue, plan.sample.reduce((sum, item) => sum + item.row.amount, 0), 1e-6,
      'selectedValue');
  });

  test('the projection denominator never exceeds the residual population', () => {
    const result = models.evaluate(plan, done);
    ok(result.denominator > 0, 'denominator should be positive');
    ok(result.denominator <= RESIDUAL, 'denominator ' + result.denominator + ' > residual ' + RESIDUAL);
    ok(result.projectedOn <= RESIDUAL, 'projectedOn should not exceed the population');
  });

  test('an untouched plan is reported as incomplete, not as clean', () => {
    const untouched = models.createPlan(models.initial(), tod);
    const result = models.evaluate(untouched, models.initial());
    eq(result.complete, false);
    eq(result.knownSample, 0);
  });

  test('evaluation is deterministic for the same inputs', () => {
    eq(JSON.stringify(models.evaluate(plan, done)), JSON.stringify(models.evaluate(plan, done)));
  });

  /* ---------------------------------------------------------- mirror parity */

  section('sampling: English/Arabic mirror parity');

  test('the Arabic mirror produces identical plan numbers', () => {
    const ar = loadModule(path.join(ROOT, 'ar/assets/sampling.js'));
    const arPlan = ar.models.createPlan(ar.models.fixtureState(), tod);
    eq(arPlan.selected, fresh.selected, 'selected');
    eq(arPlan.confidence, fresh.confidence, 'confidence');
    close(arPlan.interval, fresh.interval, 1e-9, 'interval');
  });

  test('the Arabic mirror produces an identical evaluation', () => {
    const ar = loadModule(path.join(ROOT, 'ar/assets/sampling.js'));
    const base = ar.models.fixtureState();
    const arPlan = ar.models.createPlan(base, tod);
    const tested = {};
    [...ar.models.target, ...arPlan.sample.map(item => item.row)].forEach(row => {
      tested[row.id] = true;
    });
    const arResult = ar.models.evaluate(arPlan, { ...base, tested });
    const enResult = models.evaluate(plan, done);
    close(arResult.netTotal, enResult.netTotal, 1e-6, 'netTotal');
    close(arResult.selectedValue, enResult.selectedValue, 1e-6, 'selectedValue');
    eq(arResult.complete, enResult.complete, 'complete');
  });

  /* ---------------------------------------------------------------- storage */

  section('sampling: persisted state sanitisation');

  test('sanitizeState rejects junk without throwing', () => {
    eq(models.sanitizeState('garbage'), undefined);
    eq(models.sanitizeState({}), undefined);
    eq(models.sanitizeState(null), undefined);
    eq(models.sanitizeState({ version: 2 }), undefined, 'wrong version');
    eq(models.sanitizeState({ selections: 'nope', results: 42 }), undefined);
  });

  test('sanitizeState round-trips a real state object and is idempotent', () => {
    const clean = models.sanitizeState(models.fixtureState());
    ok(clean && typeof clean === 'object', 'sanitised state should be an object');
    eq(clean.version, 1);
    const again = models.sanitizeState(clean);
    eq(JSON.stringify(again), JSON.stringify(clean), 'sanitisation should be idempotent');
  });

  test('sanitizeState clamps an out-of-range start value', () => {
    const clean = models.sanitizeState({ ...models.fixtureState(), start: 150 });
    ok(clean.start >= 0 && clean.start < 100, 'start must be clamped into 0..100, got ' + clean.start);
  });

  return true;
};

if (require.main === module) {
  module.exports();
  process.exit(require('./lib/harness').summary());
}
