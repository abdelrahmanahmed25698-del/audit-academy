'use strict';
/*
 * Sampling Studio suite — the second highest-risk area, because a wrong number
 * here is a wrong audit conclusion, not a cosmetic glitch.
 *
 * sampling.js exports its models directly, so these tests drive the real
 * reconciliation, IPE, selection and evaluation logic against the module's own
 * fixtures (the fictional case the learner sees on screen).
 */

const path = require('path');
const { ROOT, loadModule, section, test, eq, close, ok, doesNotThrow } = require('./lib/harness');

module.exports = function run() {
  const calc = loadModule(path.join(ROOT, 'en/assets/calculators.js'));
  const tod = calc.models.find(item => item.id === 'tod');
  ok(tod, 'tod calculator not found in calculators.js');

  const { def, models } = loadModule(path.join(ROOT, 'en/assets/sampling.js'));

  section('sampling: registration and fixtures');

  test('registers one module with id "sampling"', () => {
    eq(def.id, 'sampling');
  });

  test('exposes the documented model surface', () => {
    ['initial', 'fixtureState', 'systematic', 'reconciliation', 'computeIpeTests',
      'createPlan', 'evaluate', 'sanitizeState'].forEach(name => {
      eq(typeof models[name], 'function', 'models.' + name);
    });
  });

  test('the general ledger fixture is a non-empty row set', () => {
    ok(Array.isArray(models.gl) && models.gl.length > 0, 'gl should be a non-empty array');
    ok(Array.isArray(models.ordered) && models.ordered.length === models.gl.length,
      'ordered should cover the same rows as gl');
  });

  test('the fixture materiality is 1,500,000', () => {
    eq(models.target, 1500000);
  });

  /* --------------------------------------------------------- reconciliation */

  section('sampling: population reconciliation');

  test('the clean ledger reconciles with no missing or duplicate rows', () => {
    const result = models.reconciliation(models.gl);
    eq(result.missing, [], 'missing');
    eq(result.duplicates, [], 'duplicates');
    ok(result.count > 0, 'count should be positive');
  });

  test('reconciliation is deterministic', () => {
    eq(JSON.stringify(models.reconciliation(models.gl)), JSON.stringify(models.reconciliation(models.gl)));
  });

  test('the uncorrected draft export exposes the planted defects', () => {
    const result = models.reconciliation(models.draft);
    ok(result.missing.length > 0 || result.duplicates.length > 0,
      'the V1 draft is meant to contain missing/duplicate rows so the learner finds them');
  });

  test('the reconciled total is the sum of the rows it kept', () => {
    const result = models.reconciliation(models.gl);
    close(result.amount, models.gl.reduce((sum, row) => sum + row.amount, 0), 1e-6, 'amount');
  });

  /* -------------------------------------------------------------------- IPE */

  section('sampling: IPE completeness tests');

  test('IPE runs one test per row and every row matches on the clean ledger', () => {
    const tests = models.computeIpeTests(models.gl);
    eq(Array.isArray(tests), true);
    eq(tests.length, models.gl.length);
    tests.forEach(item => eq(item.matches, true, 'matches for ' + JSON.stringify(item.label)));
  });

  test('IPE flags the draft, where rows are missing from the export', () => {
    const tests = models.computeIpeTests(models.draft);
    ok(tests.some(item => item.matches === false), 'at least one IPE test should fail on the draft');
  });

  /* -------------------------------------------------------------- selection */

  section('sampling: systematic selection');

  test('selects exactly the requested number of distinct units', () => {
    const rows = models.systematic(models.ordered, 25, 37);
    eq(rows.length, 25);
    const units = rows.map(row => row.unit !== undefined ? row.unit : row.position);
    eq(new Set(units).size, 25, 'duplicate selections');
  });

  test('selection order is strictly increasing', () => {
    const rows = models.systematic(models.ordered, 25, 37);
    const units = rows.map(row => row.unit !== undefined ? row.unit : row.position);
    for (let i = 1; i < units.length; i += 1) {
      ok(units[i] > units[i - 1], 'not increasing at index ' + i + ': ' + units[i - 1] + ' -> ' + units[i]);
    }
  });

  test('every selected unit exists in the population', () => {
    const rows = models.systematic(models.ordered, 25, 37);
    const last = models.ordered[models.ordered.length - 1];
    const maxUnit = last.unit !== undefined ? last.unit : last.position;
    rows.forEach(row => {
      const unit = row.unit !== undefined ? row.unit : row.position;
      ok(unit >= 1 && unit <= maxUnit, 'unit ' + unit + ' outside 1..' + maxUnit);
    });
  });

  test('a different start point produces a different but equally sized sample', () => {
    const a = models.systematic(models.ordered, 25, 37).map(row => row.unit ?? row.position);
    const b = models.systematic(models.ordered, 25, 12).map(row => row.unit ?? row.position);
    eq(b.length, a.length);
    ok(JSON.stringify(a) !== JSON.stringify(b), 'changing the start point should move the sample');
  });

  /* ------------------------------------------------------------- plan + eval */

  section('sampling: plan and misstatement evaluation');

  const state = models.fixtureState();
  const plan = models.createPlan(state, tod);

  test('the plan selects 25 units at 75% confidence from the TOD model', () => {
    eq(plan.selected, 25);
    eq(plan.sample.length, 25);
    eq(plan.confidence, 75);
  });

  test('the plan positions are distinct and ordered', () => {
    const positions = plan.sample.map(item => item.position);
    eq(new Set(positions).size, positions.length, 'duplicate positions');
    for (let i = 1; i < positions.length; i += 1) {
      ok(positions[i] > positions[i - 1], 'positions must increase');
    }
  });

  test('a completed plan reports a complete sample', () => {
    const result = models.evaluate(plan, state);
    eq(result.complete, true);
    eq(result.knownSample, plan.selected);
  });

  test('net total equals projected + anomaly + targeted components', () => {
    const result = models.evaluate(plan, state);
    close(
      result.netTotal,
      result.netProjected + result.anomaly + result.targetedNet,
      1e-6,
      'netTotal'
    );
  });

  test('the gross comparison uses the larger of over- and under-statement', () => {
    const result = models.evaluate(plan, state);
    eq(result.exceedsGross, Math.max(result.overAll, Math.abs(result.underAll)) >= models.target);
  });

  test('an untouched plan is reported as incomplete, not as clean', () => {
    const fresh = models.createPlan(models.initial(), tod);
    const result = models.evaluate(fresh, models.initial());
    eq(result.complete, false);
    ok(result.knownSample < fresh.selected, 'no units tested yet');
  });

  test('evaluation is deterministic for the same inputs', () => {
    eq(JSON.stringify(models.evaluate(plan, state)), JSON.stringify(models.evaluate(plan, state)));
  });

  /* ---------------------------------------------------------------- storage */

  section('sampling: persisted state sanitisation');

  test('sanitizeState survives junk without throwing', () => {
    doesNotThrow(() => models.sanitizeState('garbage'), 'sanitizeState(string)');
    doesNotThrow(() => models.sanitizeState({}), 'sanitizeState({})');
    doesNotThrow(() => models.sanitizeState(null), 'sanitizeState(null)');
    doesNotThrow(() => models.sanitizeState({ selections: 'nope', results: 42 }), 'sanitizeState(bad shapes)');
  });

  test('sanitizeState round-trips a real state object', () => {
    const clean = models.sanitizeState(models.fixtureState());
    ok(clean && typeof clean === 'object', 'sanitised state should be an object');
    const again = models.sanitizeState(clean);
    eq(JSON.stringify(again), JSON.stringify(clean), 'sanitisation should be idempotent');
  });

  return true;
};

if (require.main === module) {
  module.exports();
  process.exit(require('./lib/harness').summary());
}
