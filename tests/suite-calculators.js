'use strict';
/*
 * Calculators suite — the highest-risk logic on the site.
 *
 * calculators.js exposes `models: tools`, an array of 35 calculators. Each tool
 * has declared `fields` (with defaults) and a `run(values)` that returns
 * { metrics: [[label, value, style]], note, table, warn }. We drive the real
 * run() functions with explicit inputs and check the arithmetic against values
 * derived by hand from the published formulas.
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

module.exports = function run() {
  const { def, models } = loadModule(path.join(ROOT, 'en/assets/calculators.js'));

  section('calculators: registration and shape');

  test('registers one module with id "calculators"', () => {
    eq(def.id, 'calculators');
    eq(typeof def.render, 'function', 'render');
  });

  test('exposes the full tool catalogue', () => {
    ok(Array.isArray(models), 'models should be an array');
    ok(models.length >= 30, 'expected at least 30 tools, got ' + models.length);
  });

  test('every tool has a unique id, a title and a run function', () => {
    const seen = new Set();
    models.forEach(tool => {
      ok(typeof tool.id === 'string' && tool.id, 'tool with missing id');
      ok(!seen.has(tool.id), 'duplicate tool id: ' + tool.id);
      seen.add(tool.id);
      ok(typeof tool.title === 'string' && tool.title, 'tool ' + tool.id + ' has no title');
      eq(typeof tool.run, 'function', 'run for ' + tool.id);
      ok(Array.isArray(tool.fields) && tool.fields.length > 0, 'fields for ' + tool.id);
    });
  });

  // The strongest structural test here: every calculator must produce a usable
  // result from its own declared defaults. A tool whose defaults throw, or that
  // returns no metrics, is broken for the learner on first open.
  test('every tool returns metrics from its own default inputs', () => {
    const broken = [];
    models.forEach(tool => {
      try {
        const result = tool.run(defaults(tool));
        if (!result || !Array.isArray(result.metrics) || result.metrics.length === 0) {
          broken.push(tool.id + ' (no metrics)');
        } else if (result.metrics.some(entry => !Array.isArray(entry) || entry.length < 2)) {
          broken.push(tool.id + ' (malformed metric tuple)');
        }
      } catch (error) {
        broken.push(tool.id + ' (' + (error && error.message) + ')');
      }
    });
    eq(broken, [], 'tools failing on their own defaults: ' + broken.join('; '));
  });

  const tool = id => {
    const found = models.find(item => item.id === id);
    ok(found, 'tool "' + id + '" not found');
    return found;
  };

  /* ------------------------------------------------------------- materiality */

  section('calculators: materiality (ISA 320 illustrative model)');

  const materiality = tool('materiality');

  test('OM = benchmark x percentage; PM = 50% of OM at high aggregation risk', () => {
    const result = materiality.run({
      bench: 'assets', pie: 'no', base: 250000000, rate: 2, risk: 'higher'
    });
    // 250,000,000 x 2% = 5,000,000; PM at high risk = 50% = 2,500,000
    close(metric(result, 'Overall materiality OM'), 5000000, 1e-9, 'OM');
    close(metric(result, 'Performance materiality PM'), 2500000, 1e-9, 'PM');
  });

  test('CTT is 5% of OM', () => {
    const result = materiality.run({
      bench: 'assets', pie: 'no', base: 250000000, rate: 2, risk: 'higher'
    });
    close(metric(result, 'Clearly trivial misstatement threshold (CTT)'), 250000, 1e-9, 'CTT');
  });

  test('PM is 75% of OM at normal aggregation risk', () => {
    const result = materiality.run({
      bench: 'assets', pie: 'no', base: 250000000, rate: 2, risk: 'normal'
    });
    close(metric(result, 'Performance materiality PM'), 3750000, 1e-9, 'PM normal');
  });

  test('a zero benchmark warns instead of silently returning zero materiality', () => {
    const result = materiality.run({ bench: 'assets', pie: 'no', base: 0, rate: 2, risk: 'normal' });
    eq(result.warn, true, 'warn flag');
    ok(/zero or negative/i.test(result.note), 'note should explain the zero benchmark, got: ' + result.note);
  });

  test('a percentage outside the educational range is flagged', () => {
    const result = materiality.run({ bench: 'assets', pie: 'no', base: 250000000, rate: 90, risk: 'normal' });
    eq(result.warn, true, 'warn flag');
    ok(/outside the educational range/i.test(result.note), 'note: ' + result.note);
  });

  test('an unknown benchmark is rejected rather than producing NaN', () => {
    throws(() => materiality.run({ bench: 'nonsense', pie: 'no', base: 100, rate: 2, risk: 'normal' }));
  });

  /* --------------------------------------------------------------------- tod */

  section('calculators: tests of details table');

  const tod = tool('tod');
  const todDefault = {
    population: 28000000, target: 3000000, items: 250, tm: 1500000,
    risk: 'high', rely: 'yes', ratio: '5', band: 'auto'
  };

  test('TM% = TM / (population - targeted items)', () => {
    const result = tod.run(todDefault);
    // net = 25,000,000; 1,500,000 / 25,000,000 = 6%
    close(metric(result, 'Value of the population subject to selection'), 25000000, 1e-9, 'net population');
    close(metric(result, 'TM percentage'), 6, 1e-9, 'TM%');
  });

  test('confidence follows risk and reliance', () => {
    close(metric(tod.run(todDefault), 'Confidence'), 75, 1e-9, 'high risk + reliance');
    close(metric(tod.run({ ...todDefault, rely: 'no' }), 'Confidence'), 90, 1e-9, 'high risk, no reliance');
    close(metric(tod.run({ ...todDefault, risk: 'medium' }), 'Confidence'), 50, 1e-9, 'medium risk + reliance');
  });

  test('the exact 6% column picks the published cell of 25', () => {
    const result = tod.run(todDefault);
    eq(metric(result, 'TM column'), '6%');
    eq(metric(result, 'Table cell'), 25);
    eq(metric(result, 'Number of test units'), 25);
    close(metric(result, 'Selection interval (in units)'), 10, 1e-9, 'interval');
  });

  test('a population smaller than the table cell tests every unit', () => {
    const result = tod.run({ ...todDefault, items: 12 });
    eq(metric(result, 'Number of test units'), 12);
    ok(/Test all remaining units/i.test(result.note), 'note: ' + result.note);
  });

  test('targeted items equal to the population is rejected', () => {
    throws(() => tod.run({ ...todDefault, target: 28000000 }));
  });

  test('a rate between published columns reports no exact match instead of guessing', () => {
    const result = tod.run({ ...todDefault, tm: 1750000 }); // 7% -> no published column
    ok(/No cell matches exactly/i.test(JSON.stringify(result.metrics)), 'expected a no-match status metric');
    ok(/professional judgement/i.test(result.note), 'note should defer to judgement: ' + result.note);
  });

  /* -------------------------------------------------------------- audit risk */

  section('calculators: audit risk model');

  const auditRisk = tool('audit-risk');

  test('RMM = IR x CR and DR = AR / RMM', () => {
    const result = auditRisk.run({ ar: 5, ir: 80, cr: 60, rely: 'yes' });
    close(metric(result, 'Risk of material misstatement'), 48, 1e-9, 'RMM');   // 80 x 60%
    close(metric(result, 'Calculated detection risk'), 5 / 48 * 100, 1e-9, 'DR');
  });

  test('without reliance, RMM is inherent risk alone', () => {
    const result = auditRisk.run({ ar: 5, ir: 80, cr: 60, rely: 'no' });
    close(metric(result, 'Risk of material misstatement'), 80, 1e-9, 'RMM');
    close(metric(result, 'Calculated detection risk'), 5 / 80 * 100, 1e-9, 'DR');
  });

  test('detection risk above 100% is called out as outside probability', () => {
    // RMM = 95% x 95% = 90.25%; DR = 99 / 90.25 = 109.7% > 100%
    const result = auditRisk.run({ ar: 99, ir: 95, cr: 95, rely: 'yes' });
    close(metric(result, 'Calculated detection risk'), 99 / 90.25 * 100, 1e-9, 'DR');
    ok(/exceeds 100%/i.test(result.note), 'note: ' + result.note);
  });

  /* -------------------------------------------------------------- systematic */

  section('calculators: systematic selection');

  const systematic = tool('systematic');

  test('interval, first and last unit match the published formula', () => {
    const result = systematic.run({ population: 257, sample: 25, start: 37 });
    // interval 257/25 = 10.28; offset = 10.28 x 37% = 3.8036
    // first = floor(3.8036) + 1 = 4; last = floor(3.8036 + 24 x 10.28) + 1 = 251
    close(metric(result, 'Selection interval'), 10.28, 1e-9, 'interval');
    eq(metric(result, 'First unit'), 4);
    eq(metric(result, 'Last unit'), 251);
  });

  test('produces exactly one row per unit tested', () => {
    const result = systematic.run({ population: 257, sample: 25, start: 37 });
    eq(result.table.rows.length, 25);
    eq(result.table.rows[0][0], 1, 'first selection order');
    eq(result.table.rows[24][0], 25, 'last selection order');
  });

  test('selected unit numbers strictly increase and stay inside the population', () => {
    const rows = systematic.run({ population: 257, sample: 25, start: 37 }).table.rows;
    const units = rows.map(row => row[1]);
    for (let i = 1; i < units.length; i += 1) {
      ok(units[i] > units[i - 1], 'unit numbers must increase: ' + units[i - 1] + ' -> ' + units[i]);
    }
    ok(units[0] >= 1, 'first unit below 1: ' + units[0]);
    ok(units[units.length - 1] <= 257, 'last unit above population: ' + units[units.length - 1]);
  });

  test('a sample larger than the population is rejected', () => {
    throws(() => systematic.run({ population: 10, sample: 25, start: 37 }));
  });

  /* ------------------------------------------------------------------- ipe */

  section('calculators: IPE reliability thresholds');

  const ipe = tool('ipe');

  test('higher risk uses the larger published minimum', () => {
    // 180 rows -> 51..250 band -> lower 15, higher 25
    eq(metric(ipe.run({ rows: 180, risk: 'high', tested: 25, errors: 1 }), 'Minimum count'), 25);
    eq(metric(ipe.run({ rows: 180, risk: 'low', tested: 25, errors: 1 }), 'Minimum count'), 15);
  });

  test('small populations cap the minimum at the population size', () => {
    // 3 rows -> minimum 10 at higher risk, but cannot exceed the population
    eq(metric(ipe.run({ rows: 3, risk: 'high', tested: 3, errors: 0 }), 'Minimum count'), 3);
  });

  test('any difference forces investigation rather than a clean conclusion', () => {
    const result = ipe.run({ rows: 180, risk: 'high', tested: 25, errors: 1 });
    ok(/Investigate all differences/i.test(result.note), 'note: ' + result.note);
  });

  test('differences exceeding the items tested is rejected', () => {
    throws(() => ipe.run({ rows: 180, risk: 'high', tested: 5, errors: 9 }));
  });

  /* ------------------------------------------------------------------- toc */

  section('calculators: tests of controls');

  const toc = tool('toc');

  test('one daily failure requires a 15 unit expansion', () => {
    const result = toc.run({
      freq: 'daily', itgc: 'yes', initial: 25, failed: 1, extension: 0, failed2: 0
    });
    eq(metric(result, 'Initial limit'), 25);
    eq(metric(result, 'Table expansion'), 15);
    eq(metric(result, 'Result'), 'Expansion required before concluding');
  });

  test('completing the expansion clears the requirement', () => {
    const result = toc.run({
      freq: 'daily', itgc: 'yes', initial: 25, failed: 1, extension: 15, failed2: 0
    });
    eq(metric(result, 'Total items tested'), 40);
    eq(metric(result, 'Result'), 'Provisionally satisfactory per the table');
  });

  test('two daily failures require 30', () => {
    eq(metric(toc.run({ freq: 'daily', itgc: 'yes', initial: 25, failed: 2, extension: 0, failed2: 0 }),
      'Table expansion'), 30);
  });

  test('more than two daily failures leaves the published expansion paths', () => {
    const result = toc.run({ freq: 'daily', itgc: 'yes', initial: 25, failed: 3, extension: 0, failed2: 0 });
    eq(metric(result, 'Result'), 'Exceeds the listed expansion paths');
  });

  test('an automated control without effective ITGCs requires redesign', () => {
    const result = toc.run({ freq: 'auto', itgc: 'no', initial: 1, failed: 0, extension: 0, failed2: 0 });
    eq(metric(result, 'Result'), 'Test requires redesign');
  });

  test('an incomplete initial limit is reported, not scored', () => {
    const result = toc.run({ freq: 'weekly', itgc: 'yes', initial: 3, failed: 0, extension: 0, failed2: 0 });
    eq(metric(result, 'Result'), 'Initial limit not completed');
    eq(metric(result, 'Initial limit'), 5);
  });

  test('failures above the items tested is rejected', () => {
    throws(() => toc.run({ freq: 'daily', itgc: 'yes', initial: 5, failed: 9, extension: 0, failed2: 0 }));
  });

  return true;
};

if (require.main === module) {
  module.exports();
  process.exit(require('./lib/harness').summary());
}
