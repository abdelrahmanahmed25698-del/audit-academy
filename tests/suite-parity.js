#!/usr/bin/env node
'use strict';
/*
 * Content parity gate (Arabic vs English).
 *
 *   node tests/suite-parity.js
 *
 * Runs the parity checker against the local trees so a section that exists in
 * one language only, or loses its paragraphs/bullets, fails the build instead of
 * shipping quietly. Offline: reads the prerendered HTML from disk.
 */

const fs = require('fs');
const path = require('path');
const { ROOT, section, test, eq, ok } = require('./lib/harness');
const { parseUnits, compareRoute } = require('../tools/parity-check');

function localPath(root, route) {
  if (route.endsWith('.html')) return path.join(ROOT, root, route);
  if (route === '/') return path.join(ROOT, root, 'index.html');
  return path.join(ROOT, root, route, 'index.html');
}

function docFor(root, route) {
  return parseUnits(fs.readFileSync(localPath(root, route), 'utf8'));
}

const ROUTES = ['/', '/reference.html', '/standards/', '/glossary/', '/assertions/', '/learn/', '/calculators/', '/itemexam/'];

// compareRoute applies defaults only in main(), so the thresholds are passed
// explicitly here; an empty object would silently disable the thin check.
const OPTS = { threshold: 0.8, relThreshold: 0.75, structThreshold: 0.75 };

module.exports = async function run() {
  section('content parity (Arabic vs English, section by section)');

  const totals = { en: 0, ar: 0, enBlocks: 0, arBlocks: 0 };

  for (const route of ROUTES) {
    const arDoc = docFor('ar', route);
    const enDoc = docFor('en', route);
    const result = compareRoute(route, arDoc, enDoc, OPTS);

    const missing = result.findings.filter(f => f.kind === 'missing');
    const empty = result.findings.filter(f => f.kind === 'empty');
    const untranslated = result.findings.filter(f => f.kind === 'untranslated');
    const thin = result.findings.filter(f => f.kind === 'thin');

    test(`${route} has no section missing from Arabic`, () => {
      eq(missing.length, 0, 'missing sections: ' + missing.map(f => f.key).join(', '));
    });
    test(`${route} has no empty Arabic section`, () => {
      eq(empty.length, 0, 'empty sections: ' + empty.map(f => f.key).join(', '));
    });
    test(`${route} has no untranslated Arabic section`, () => {
      eq(untranslated.length, 0, 'untranslated: ' + untranslated.map(f => f.key).join(', '));
    });
    test(`${route} keeps structural parity (no section lost paragraphs or bullets)`, () => {
      eq(thin.length, 0, 'thin sections: ' + thin.map(f => `${f.key} ${f.ar.blocks}/${f.en.blocks} blocks`).join(', '));
    });
    test(`${route} exposes the same section keys in both locales`, () => {
      eq(result.missingUnits, 0, 'units only in English: ' + result.missingUnits);
      eq(result.extraUnits, 0, 'units only in Arabic: ' + result.extraUnits);
    });

    totals.en += result.en.chars;
    totals.ar += result.ar.chars;
    totals.enBlocks += result.en.blocks;
    totals.arBlocks += result.ar.blocks;
  }

  test('site-wide structural blocks match exactly', () => {
    eq(totals.arBlocks, totals.enBlocks, `Arabic ${totals.arBlocks} vs English ${totals.enBlocks}`);
  });

  test('site-wide text ratio stays in the expected density band (60-95%)', () => {
    const ratio = totals.ar / totals.en;
    ok(ratio > 0.6 && ratio < 0.95, `Arabic/English text ratio ${(ratio * 100).toFixed(0)}%`);
  });

  /* Negative control: the checker must actually detect missing content, otherwise
   * every green result above would be meaningless. */
  section('parity checker detects real gaps (negative control)');

  const enHtml = `<main>
    <section id="s1"><h2>One</h2><p>First paragraph of the English section.</p><p>Second paragraph.</p><ul><li>a</li><li>b</li></ul></section>
    <section id="s2"><h2>Two</h2><p>Only in English, with three sentences. Here is another. And a third.</p></section>
  </main>`;
  const arHtml = `<main>
    <section id="s1"><h2>واحد</h2><p>الفقرة الأولى من القسم.</p></section>
  </main>`;
  const control = compareRoute('/control', parseUnits(arHtml), parseUnits(enHtml), OPTS);

  test('reports a section that exists only in English as missing', () => {
    const missing = control.findings.filter(f => f.kind === 'missing');
    eq(missing.length, 1, 'expected exactly one missing section');
    eq(missing[0].key.indexOf('s2') !== -1, true, 'the missing section should be #s2');
  });

  test('reports a section that lost its bullets as thin', () => {
    const thin = control.findings.filter(f => f.kind === 'thin');
    eq(thin.length, 1, 'expected exactly one thin section');
    eq(thin[0].key.indexOf('s1') !== -1, true, 'the thin section should be #s1');
    ok(thin[0].ar.blocks < thin[0].en.blocks, 'Arabic block count should be lower');
  });

  test('flags a section whose Arabic side is still English as untranslated', () => {
    // Comparing English HTML against itself is exactly the "English copied into
    // the Arabic tree" case, so the detector must flag it, not ignore it.
    const copied = compareRoute('/copied', parseUnits(enHtml), parseUnits(enHtml), OPTS);
    const untranslated = copied.findings.filter(f => f.kind === 'untranslated');
    eq(untranslated.length, 2, 'expected both sections to be flagged as untranslated');
  });

  test('does not invent findings when both locales carry identical Arabic text', () => {
    const arBoth = `<main>
      <section id="s1"><h2>واحد</h2><p>الفقرة الأولى من القسم، وهي جملة عربية كاملة.</p><p>فقرة ثانية.</p><ul><li>أ</li><li>ب</li></ul></section>
      <section id="s2"><h2>اثنان</h2><p>هذا القسم موجود في اللغتين بنفس النص العربي تمامًا.</p></section>
    </main>`;
    const same = compareRoute('/same', parseUnits(arBoth), parseUnits(arBoth), OPTS);
    eq(same.findings.length, 0, 'identical trees must produce no findings');
  });
};
