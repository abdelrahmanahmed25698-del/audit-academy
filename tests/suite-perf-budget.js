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
 *      the task asks for, and it is the one a unit test alone cannot prove.
 *
 * The baseline below is the live measurement this tool was calibrated against,
 * kept here so the justification stays checkable if someone edits the budgets.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, section, testAsync, eq, ok } = require('./lib/harness');

const TOOL = path.join(ROOT, 'tools', 'perf-budget.js');
const perf = require('../tools/perf-budget');

/* Measured live baseline, compressed KB, max of the ar/en pair per route. */
const BASELINE = {
  '/':              { html: 11,    js: 69.2,  css: 39.8, img: 216.4, font: 125.8, total: 429.9, req: 30 },
  '/learn/':        { html: 22.3,  js: 7,     css: 1,    img: 3.1,   font: 0,     total: 33.4,  req: 9 },
  '/videos/':       { html: 10.5,  js: 88.2,  css: 34.7, img: 9.3,   font: 125.8, total: 263.1, req: 29 },
  '/standards/':    { html: 52.7,  js: 121.3, css: 37,   img: 9.3,   font: 125.8, total: 328.6, req: 29 },
  '/library/':      { html: 5.2,   js: 252.9, css: 37,   img: 9.3,   font: 125.8, total: 404.1, req: 30 },
  '/reference/':    { html: 125,   js: 3.2,   css: 1,    img: 38.1,  font: 122.8, total: 290.1, req: 12 },
  '/calculators/':  { html: 39,    js: 116.6, css: 37,   img: 9.3,   font: 125.8, total: 314.9, req: 28 },
  '/itemexam/':     { html: 99.1,  js: 156.9, css: 37,   img: 9.3,   font: 125.8, total: 406.6, req: 28 },
  '/map/':          { html: 94.5,  js: 430.8, css: 39.3, img: 9.3,   font: 125.8, total: 667.4, req: 31 },
  '/reviewroom/':   { html: 11.1,  js: 96.8,  css: 38.1, img: 26.5,  font: 125.8, total: 291.1, req: 32 },
  '/appliedcases/': { html: 2.4,   js: 3.2,   css: 1,    img: 3.1,   font: 0,     total: 9.8,   req: 8 },
  '/socpaclinic/':  { html: 9,     js: 93.1,  css: 33.6, img: 9.3,   font: 125.8, total: 261.7, req: 26 },
  '/progress/':     { html: 6.7,   js: 612.5, css: 37,   img: 9.3,   font: 125.8, total: 759,   req: 30 },
  '/glossary/':     { html: 36.6,  js: 419.5, css: 37,   img: 9.3,   font: 125.8, total: 595.9, req: 28 }
};

function runTool(args) {
  try {
    const stdout = execFileSync(process.execPath, [TOOL].concat(args), {
      cwd: ROOT, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'pipe']
    });
    return { status: 0, stdout };
  } catch (error) {
    return { status: error.status === undefined ? -1 : error.status, stdout: (error.stdout || '') + (error.stderr || '') };
  }
}

module.exports = async function () {
  /* ---------------------------------------------------------- 1. coverage */
  section('budget tables cover every measured route');
  for (const route of Object.keys(BASELINE)) {
    ok(`[${route}] is in the measured route list`, perf.ROUTES.includes(route));
    const budget = perf.budgetFor(route);
    const target = perf.targetFor(route);
    ok(`[${route}] has all seven budget metrics`,
      ['html', 'js', 'css', 'img', 'font', 'total', 'req'].every(k => typeof budget[k] === 'number'));
    ok(`[${route}] has a js and total target`, typeof target.js === 'number' && typeof target.total === 'number');
  }

  /* ------------------------------------------------------ 2. justification */
  section('every budget is justified by the live baseline it was set from');
  for (const [route, base] of Object.entries(BASELINE)) {
    const budget = perf.budgetFor(route);
    for (const metric of ['html', 'js', 'css', 'img', 'font', 'total', 'req']) {
      const headroom = budget[metric] / (base[metric] || 1);
      ok(`[${route}] ${metric} budget ${budget[metric]} is not below the measured ${base[metric]}`,
        budget[metric] >= base[metric]);
      /* Between "fails immediately" and "enforces nothing". Tiny baselines get a
         flat allowance instead, so a 0 KB font count is not held to a ratio. */
      const withinRatio = headroom <= 1.6;
      const withinFlat = budget[metric] - base[metric] <= 30;
      ok(`[${route}] ${metric} headroom is deliberate (${Math.round((headroom - 1) * 100)}% over baseline)`,
        withinRatio || withinFlat);
    }
  }

  section('targets are stricter than budgets, so debt is visible before a breach');
  for (const route of Object.keys(BASELINE)) {
    const budget = perf.budgetFor(route);
    const target = perf.targetFor(route);
    ok(`[${route}] js target ${target.js} <= budget ${budget.js}`, target.js <= budget.js);
    ok(`[${route}] total target ${target.total} <= budget ${budget.total}`, target.total <= budget.total);
  }

  /* ------------------------------------------------------ 3. compare logic */
  section('comparison logic reports the exact breach');
  const under = { html: 10, js: 50, css: 20, img: 10, font: 10, total: 100, req: 10 };
  const budget = { html: 100, js: 100, css: 100, img: 100, font: 100, total: 100, req: 100 };
  eq('a route inside budget produces no breach', perf.evaluate(under, budget).length, 0);

  const exactly = { html: 100, js: 100, css: 100, img: 100, font: 100, total: 100, req: 100 };
  eq('a route exactly at budget is not a breach', perf.evaluate(exactly, budget).length, 0);

  const overJs = Object.assign({}, under, { js: 130 });
  const jsBreach = perf.evaluate(overJs, budget);
  eq('one over-budget metric reports one breach', jsBreach.length, 1);
  eq('the breach names the metric', jsBreach[0].metric, 'js');
  eq('the breach reports the measured value', jsBreach[0].measured, 130);
  eq('the breach reports the budget', jsBreach[0].budget, 100);
  eq('the breach reports the excess', jsBreach[0].excess, 30);

  const overMany = { html: 150, js: 150, css: 150, img: 150, font: 150, total: 150, req: 150 };
  eq('every over-budget metric is reported', perf.evaluate(overMany, budget).length, 7);

  section('a request-count breach carries no KB unit');
  const overReq = perf.evaluate(Object.assign({}, under, { req: 120 }), budget);
  eq('request breach is reported', overReq.length, 1);
  eq('request breach has an empty unit', overReq[0].unit, '');
  eq('request breach excess is a plain count', overReq[0].excess, 20);

  section('target debt never blocks a passing budget');
  const heavyButLegal = { html: 10, js: 250, css: 20, img: 10, font: 10, total: 300, req: 10 };
  eq('inside budget, so no breach', perf.evaluate(heavyButLegal, budget).length, 0);
  const debt = perf.evaluateTargets(heavyButLegal, { js: 200, total: 450 });
  eq('but it is reported as debt', debt.length, 1);
  eq('the debt names js', debt[0].metric, 'js');
  eq('the debt reports the excess', debt[0].excess, 50);
  eq('total inside target is not debt', perf.evaluateTargets({ total: 400 }, { js: 200, total: 450 }).length, 0);

  /* ------------------------------------------------------------ 4. the CLI */
  section('the CLI exits non-zero when a route exceeds budget');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-budget-'));

  const tight = path.join(tmp, 'tight.json');
  fs.writeFileSync(tight, JSON.stringify({ default: { html: 1, js: 1, css: 1, img: 1, font: 1, total: 1, req: 1 } }));
  const failing = runTool(['--budgets', tight]);
  eq('tight budgets make the tool fail', failing.status, 1);
  ok('the failure output says FAIL', /FAIL/.test(failing.stdout));
  ok('the failure output names a metric and the excess', /js\s+\d+.*>\s+1/.test(failing.stdout));
  ok('the failure output counts the breaching pairs', /exceed budget/.test(failing.stdout));

  const loose = path.join(tmp, 'loose.json');
  fs.writeFileSync(loose, JSON.stringify({
    default: { html: 9999, js: 9999, css: 9999, img: 9999, font: 9999, total: 9999, req: 9999 }
  }));
  const passing = runTool(['--budgets', loose]);
  eq('generous budgets make the tool pass', passing.status, 0);
  ok('the passing output says PASS', /PASS/.test(passing.stdout));

  section('baseline mode measures without ever failing');
  const baselineRun = runTool(['--budgets', tight, '--baseline']);
  eq('baseline mode exits 0 even under impossible budgets', baselineRun.status, 0);
  ok('baseline mode says it is not enforcing', /BASELINE MODE/.test(baselineRun.stdout));

  section('the shipped budgets pass against the repo tree');
  const shipped = runTool([]);
  eq('repo-tree run with shipped budgets exits 0', shipped.status, 0);
  ok('and reports PASS', /PASS/.test(shipped.stdout));

  section('repo measurement resolves the awkward routes');
  const jsonRun = runTool(['--json']);
  const parsed = JSON.parse(jsonRun.stdout.slice(jsonRun.stdout.indexOf('{')));
  const byRoute = route => parsed.rows.find(r => r.route === route);
  const ref = byRoute('/reference/');
  ok('/reference/ resolves via the .html file', ref && !ref.missing);
  ok('/reference/ counts its own HTML weight', ref && ref.measured && ref.measured.html > 0);
  ok('/reference/ counts the images it embeds', ref && ref.measured.img > 0);
  const learn = byRoute('/learn/');
  ok('/learn/ counts its scripts', learn && learn.measured.js > 0);
  ok('/learn/ counts its stylesheet', learn && learn.measured.css > 0);

  fs.rmSync(tmp, { recursive: true, force: true });
};
