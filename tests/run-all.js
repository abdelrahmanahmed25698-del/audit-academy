#!/usr/bin/env node
'use strict';
/*
 * Single entry point for the Audit Academy test suite.
 *
 *   node tests/run-all.js
 *
 * No dependencies, no network, no build step. The logic suites load the real
 * shipped module files; the browser suite drives the real site in Chromium.
 */

const { summary } = require('./lib/harness');

const suites = [
  ['calculators (numeric logic)', require('./suite-calculators')],
  ['sampling studio (numeric logic)', require('./suite-sampling')],
  ['core interactions (browser)', require('./suite-core-interactions')]
];

(async () => {
  for (const [name, run] of suites) {
    console.log('\n' + '='.repeat(60));
    console.log('SUITE: ' + name);
    console.log('='.repeat(60));
    try {
      await run();
    } catch (error) {
      console.log('  SUITE CRASHED: ' + (error && error.stack ? error.stack : error));
      process.exitCode = 1;
    }
  }
  process.exit(summary());
})();
