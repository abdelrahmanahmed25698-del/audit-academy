'use strict';
/*
 * Performance budget suite — proves tools/perf-budget.js actually enforces.
 *
 * Three things are checked, in increasing order of strength:
 *
 *   1. the budget tables are complete and justified — every measured route has a
 *      budget, and each budget sits just above the live baseline it was derived
 *      from (not below it, which would fail on day one, and not wildly above it,
 *      which would enforce nothing);
 *   2. the comparison logic is correct — a route at or under budget passes, a
 *      route over budget reports the exact metric, measured value and excess, and
 *      being over the aspirational target is debt, never a failure;
 *   3. the CLI really exits non-zero — the tool is spawned twice, once with
 *      budgets tightened below what the pages weigh (must exit 1 and name the
 *      breach) and once with generous budgets (must exit 0). That is the property
 *      the task asks for, and the one a unit test alone cannot prove.
 *
 * The baseline below is the live measurement this tool was calibrated against,
 * kept here so the justification stays checkable if someone edits the budgets.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, section, test, summary } = require('./lib/harness');

const TOOL = path.join(ROOT, 'tools', 'perf-budget.js');
const perf = require('../tools/perf-budget');

const METRICS = ['html', 'js', 'css', 'img', 'font', 'total', 'req'];

/* Measured live baseline, compressed KB, max of the ar/en pair per route. */
const BASELINE = {
  '/':              { html: 11,    js: 62,    css: 37,   img: 216.4, font: 125.8, total: 419.8, req: 30 },
  '/learn/':        { html: 22.3,  js: 7,     css: 1,    img: 3.1,   font: 0,     total: 33.5,  req: 9 },
  '/videos/':       { html: 10.6,  js: 88.3,  css: 34.7, img: 9.3,   font: 125.8, total: 263.1, req: 29 },
  '/standards/':    { html: 52.7,  js: 121.3, css: 37,   img: 9.3,   font: 125.8, total: 328.6, req: 29 },
  '/library/':      { html: 5.2,   js: 252.6, css: 37,   img: 9.3,   font: 125.8, total: 404.2, req: 30 },
  '/reference/':    { html: 125.1, js: 3.2,   css: 1,    img: 38.1,  font: 122.8, total: 290.2, req: 12 },
  '/calculators/':  { html: 38.9,  js: 116.4, css: 37,   img: 9.3,   font: 125.8, total: 314.9, req: 28 },
  '/itemexam/':     { html: 99.1,  js: 156.8, css: 37,   img: 9.3,   font: 125.8, total: 406.6, req: 28 },
  '/map/':          { html: 94.4,  js: 430.9, css: 39.3, img: 9.3,   font: 125.8, total: 667.4, req: 31 },
  '/reviewroom/':   { html: 11.1,  js: 96.6,  css: 38.1, img: 26.5,  font: 125.8, total: 291.1, req: 32 },
  '/appliedcases/': { html: 2.3,   js: 3.2,   css: 1,    img: 3.1,   font: 0,     total: 9.7,   req: 8 },
  '/socpaclinic/':  { html: 9,     js: 93,    css: 33.6, img: 9.3,   font: 125.8, total: 261.7, req: 26 },
  '/progress/':     { html: 6.7,   js: 612.6, css: 37,   img: 9.3,   font: 125.8, total: 759.2, req: 30 },
  '/glossary/':     { html: 36.6,  js: 419.7, css: 37,   img: 9.3,   font: 125.8, total: 596.1, req: 28 }
};

function runTool(args) {
  try {
    const stdout = execFileSync(process.execPath, [TOOL].concat(args), {
      cwd: ROOT, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe']
    });
    return { status: 0, stdout };
  } catch (error) {
    return {
      status: error.status === undefined || error.status === null ? -1 : error.status,
      stdout: (error.stdout || '') + (error.stderr || '')
    };
  }
}

function run() {
  /* ---------------------------------------------------------- 1. coverage */
  section('budget tables cover every measured route');
  test('every measured route is in the tool route list', () => {
    const missing = Object.keys(BASELINE).filter(route => !perf.ROUTES.includes(route));
    if (missing.length) throw new Error('routes missing from ROUTES: ' + missing.join(', '));
  });

  test('every measured route has all seven budget metrics and both targets', () => {
    for (const route of Object.keys(BASELINE)) {
      const budget = perf.budgetFor(route);
      const target = perf.targetFor(route);
      for (const metric of METRICS) {
        if (typeof budget[metric] !== 'number') throw new Error(route + ' budget.' + metric + ' is not a number');
      }
      if (typeof target.js !== 'number' || typeof target.total !== 'number') {
        throw new Error(route + ' is missing a js/total target');
      }
    }
  });

  /* ------------------------------------------------------ 2. justification */
  section('every budget is justified by the live baseline it was set from');
  test('no budget is set below the weight the live site already has', () => {
    for (const [route, base] of Object.entries(BASELINE)) {
      const budget = perf.budgetFor(route);
      for (const metric of METRICS) {
        if (budget[metric] < base[metric]) {
          throw new Error(route + ' ' + metric + ' budget ' + budget[metric] + ' is below measured ' + base[metric]);
        }
      }
    }
  });

  test('no budget is so loose that it would enforce nothing', () => {
    for (const [route, base] of Object.entries(BASELINE)) {
      const budget = perf.budgetFor(route);
      for (const metric of METRICS) {
        const headroom = budget[metric] / (base[metric] || 1);
        /* Either a sane ratio, or a small flat allowance for tiny baselines
           (a 0 KB font count cannot be held to a percentage). */
        const okRatio = headroom <= 1.6;
        const okFlat = budget[metric] - base[metric] <= 30;
        if (!okRatio && !okFlat) {
          throw new Error(route + ' ' + metric + ' budget ' + budget[metric] +
            ' is ' + Math.round((headroom - 1) * 100) + '% over measured ' + base[metric]);
        }
      }
    }
  });

  test('targets are stricter than budgets, so debt is visible before a breach', () => {
    for (const route of Object.keys(BASELINE)) {
      const budget = perf.budgetFor(route);
      const target = perf.targetFor(route);
      if (target.js > budget.js) throw new Error(route + ' js target exceeds its budget');
      if (target.total > budget.total) throw new Error(route + ' total target exceeds its budget');
    }
  });

  /* ------------------------------------------------------ 3. compare logic */
  section('comparison logic reports the exact breach');
  const under = { html: 10, js: 50, css: 20, img: 10, font: 10, total: 100, req: 10 };
  const budget = { html: 100, js: 100, css: 100, img: 100, font: 100, total: 100, req: 100 };

  test('a route inside budget produces no breach', () => {
    if (perf.evaluate(under, budget).length !== 0) throw new Error('unexpected breach for an under-budget route');
  });

  test('a route exactly at budget is not a breach (boundary is inclusive)', () => {
    const exactly = { html: 100, js: 100, css: 100, img: 100, font: 100, total: 100, req: 100 };
    if (perf.evaluate(exactly, budget).length !== 0) throw new Error('budget boundary should be inclusive');
  });

  test('one over-budget metric reports exactly that metric, value and excess', () => {
    const breaches = perf.evaluate(Object.assign({}, under, { js: 130 }), budget);
    if (breaches.length !== 1) throw new Error('expected 1 breach, got ' + breaches.length);
    const b = breaches[0];
    if (b.metric !== 'js' || b.measured !== 130 || b.budget !== 100 || b.excess !== 30) {
      throw new Error('breach detail wrong: ' + JSON.stringify(b));
    }
  });

  test('every over-budget metric is reported, not just the first', () => {
    const breaches = perf.evaluate({ html: 150, js: 150, css: 150, img: 150, font: 150, total: 150, req: 150 }, budget);
    if (breaches.length !== 7) throw new Error('expected 7 breaches, got ' + breaches.length);
  });

  test('a request-count breach carries no KB unit', () => {
    const breaches = perf.evaluate(Object.assign({}, under, { req: 120 }), budget);
    if (breaches.length !== 1) throw new Error('expected a request breach');
    if (breaches[0].unit !== '') throw new Error('request breach should have an empty unit, got ' + breaches[0].unit);
    if (breaches[0].excess !== 20) throw new Error('request excess should be a plain count');
  });

  section('target debt never blocks a passing budget');
  test('a heavy but in-budget route reports debt and no breach', () => {
    /* Its own generous budget: a route comfortably inside budget but past its
       aspirational target must report debt only. */
    const roomy = { html: 100, js: 300, css: 100, img: 100, font: 100, total: 400, req: 100 };
    const heavy = { html: 10, js: 250, css: 20, img: 10, font: 10, total: 300, req: 10 };
    if (perf.evaluate(heavy, roomy).length !== 0) throw new Error('an in-budget route must not breach');
    const debt = perf.evaluateTargets(heavy, { js: 200, total: 450 });
    if (debt.length !== 1 || debt[0].metric !== 'js' || debt[0].excess !== 50) {
      throw new Error('debt detail wrong: ' + JSON.stringify(debt));
    }
  });

  test('a route inside its target reports no debt', () => {
    if (perf.evaluateTargets({ js: 100, total: 400 }, { js: 200, total: 450 }).length !== 0) {
      throw new Error('in-target route should report no debt');
    }
  });

  /* ------------------------------------------------------------ 4. the CLI */
  section('the CLI exits non-zero when a route exceeds budget');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-budget-'));
  const tight = path.join(tmp, 'tight.json');
  const loose = path.join(tmp, 'loose.json');
  fs.writeFileSync(tight, JSON.stringify({ default: { html: 1, js: 1, css: 1, img: 1, font: 1, total: 1, req: 1 } }));
  fs.writeFileSync(loose, JSON.stringify({ default: { html: 9999, js: 9999, css: 9999, img: 9999, font: 9999, total: 9999, req: 9999 } }));

  try {
    test('impossible budgets make the tool exit 1 under --strict', () => {
      const result = runTool(['--budgets', tight, '--strict']);
      if (result.status !== 1) throw new Error('expected exit 1, got ' + result.status + '\n' + result.stdout);
    });

    test('the failure output says FAIL, names a metric and counts the breaches', () => {
      const { stdout } = runTool(['--budgets', tight, '--strict']);
      if (!/FAIL/.test(stdout)) throw new Error('no FAIL in output');
      if (!/js\s+\d+(\.\d+)?\s*>\s*1/.test(stdout)) throw new Error('no metric/measured/budget line in output');
      if (!/exceed budget/.test(stdout)) throw new Error('no breach count in output');
    });

    test('generous budgets make the tool exit 0 and report PASS', () => {
      const result = runTool(['--budgets', loose, '--strict']);
      if (result.status !== 0) throw new Error('expected exit 0, got ' + result.status + '\n' + result.stdout);
      if (!/PASS/.test(result.stdout)) throw new Error('no PASS in output');
    });

    test('baseline mode measures without ever failing', () => {
      const result = runTool(['--budgets', tight, '--baseline']);
      if (result.status !== 0) throw new Error('baseline mode must exit 0, got ' + result.status);
      if (!/BASELINE MODE/.test(result.stdout)) throw new Error('baseline mode did not announce itself');
    });

    test('repo mode is informational by default and says so', () => {
      const result = runTool(['--budgets', tight]);
      if (result.status !== 0) throw new Error('repo mode without --strict must not fail, got ' + result.status);
      if (!/STATIC \(not enforced\)/.test(result.stdout)) throw new Error('repo mode did not label itself static');
      if (!/--strict/.test(result.stdout)) throw new Error('repo mode did not name the flag that enforces it');
    });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  section('the shipped budgets hold on the enforced (live) contract');
  test('shipped budgets are complete and consistent for every route', () => {
    for (const route of perf.ROUTES) {
      const budget = perf.budgetFor(route);
      if (budget.total < budget.js + budget.css + budget.html) {
        throw new Error(route + ' total budget is smaller than its own parts');
      }
      if (budget.req < 1) throw new Error(route + ' has no request budget');
    }
  });

  section('the repo snapshot is measured, and honestly labelled');
  test('repo run exits 0 with shipped budgets and explains its figures', () => {
    const result = runTool([]);
    if (result.status !== 0) throw new Error('expected exit 0, got ' + result.status + '\n' + result.stdout);
    if (!/Static markup mode|STATIC \(not enforced\)/.test(result.stdout)) {
      throw new Error('repo run did not label itself as static');
    }
  });

  test('repo mode counts the eager module set the snapshot declares', () => {
    const { stdout } = runTool(['--json']);
    const parsed = JSON.parse(stdout.slice(stdout.indexOf('{')));
    const learn = parsed.rows.find(row => row.route === '/learn/' && row.locale === 'en');
    if (!learn || learn.missing) throw new Error('/learn/ en missing from the report');
    /* The snapshot declares every module eagerly, so its JS figure must exceed
       the lazy-loaded live figure by a wide margin. That gap is the point. */
    if (!(learn.measured.js > 100)) {
      throw new Error('expected the static eager module set, got js ' + learn.measured.js + 'KB');
    }
  });

  section('repo measurement resolves the awkward routes');
  test('/reference/ resolves via its .html file and counts its own weight', () => {
    const { stdout } = runTool(['--json']);
    const parsed = JSON.parse(stdout.slice(stdout.indexOf('{')));
    const ref = parsed.rows.find(row => row.route === '/reference/');
    if (!ref) throw new Error('/reference/ missing from the report');
    if (ref.missing) throw new Error('/reference/ was reported missing in the repo tree');
    if (!(ref.measured.html > 0)) throw new Error('/reference/ html weight was not counted');
    if (!(ref.measured.img > 0)) throw new Error('/reference/ image weight was not counted');
  });

  test('/learn/ counts its scripts and stylesheet', () => {
    const { stdout } = runTool(['--json']);
    const parsed = JSON.parse(stdout.slice(stdout.indexOf('{')));
    const learn = parsed.rows.find(row => row.route === '/learn/');
    if (!learn || learn.missing) throw new Error('/learn/ missing from the report');
    if (!(learn.measured.js > 0)) throw new Error('/learn/ scripts were not counted');
    if (!(learn.measured.css > 0)) throw new Error('/learn/ stylesheet was not counted');
  });

  return summary();
}

module.exports = async function () {
  return run();
};

if (require.main === module) {
  Promise.resolve(run())
    .then(code => process.exit(code))
    .catch(error => { console.error(error); process.exit(1); });
}
