#!/usr/bin/env node
'use strict';
/*
 * Regenerates the Content-Security-Policy line in ar/_headers and en/_headers.
 *
 *   node tests/generate-csp.js          # rewrite the policy from the current tree
 *   node tests/generate-csp.js --check  # exit 1 if the policy is stale
 *
 * Why a generator: the site is a set of prerendered pages, and every page
 * carries inline scripts — a per-page "route boot" block, the shared
 * `Academy.start()` call, and the language-switch snippet. A strict policy
 * (`script-src 'self'`, no 'unsafe-inline') therefore has to name those blocks
 * by their sha256. Pinning them by hand rots the moment a page is edited, so
 * the policy is derived from the tree and tests/suite-headers.js fails when the
 * committed policy no longer matches what the pages actually contain.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const HEADER_FILES = [path.join(ROOT, 'ar', '_headers'), path.join(ROOT, 'en', '_headers')];

/* Directives are justified in README-HEADERS.md, one line per directive. */
function policy(hashes) {
  return [
    "default-src 'none'",
    "script-src 'self' " + hashes.map(hash => "'sha256-" + hash + "'").join(' '),
    // Inline handler attributes (onclick/oninput/...) in reference.html and the
    // standards/review/revenue/portal/quality modules. 'script-src-attr' keeps
    // the exception narrow: it does not permit inline <script> elements.
    "script-src-attr 'unsafe-inline'",
    // 608 inline style attributes and 26 <style> blocks across the tree.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "frame-src 'self'",
    "frame-ancestors 'self'",
    "form-action 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "manifest-src 'self'",
    'upgrade-insecure-requests'
  ].join('; ');
}

function htmlFiles(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'tests' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) htmlFiles(full, out);
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

/** Distinct sha256 hashes of every executable inline script in the tree. */
function inlineScriptHashes() {
  const hashes = new Set();
  for (const file of htmlFiles(ROOT, [])) {
    const source = fs.readFileSync(file, 'utf8');
    const pattern = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;
    let match;
    while ((match = pattern.exec(source))) {
      // JSON-LD blocks are data, not executable script: script-src ignores them.
      if (/ld\+json/.test(match[1])) continue;
      if (!match[2].trim()) continue;
      hashes.add(crypto.createHash('sha256').update(match[2], 'utf8').digest('base64'));
    }
  }
  return [...hashes].sort();
}

function rewrite(file, hashes) {
  const original = fs.readFileSync(file, 'utf8');
  const line = '  Content-Security-Policy: ' + policy(hashes);
  const next = original.replace(/^ {2}Content-Security-Policy:.*$/m, line);
  if (next === original && !original.includes(line)) {
    throw new Error('no Content-Security-Policy line found in ' + path.relative(ROOT, file));
  }
  if (next !== original) fs.writeFileSync(file, next);
  return next !== original;
}

if (require.main === module) {
  const hashes = inlineScriptHashes();
  const check = process.argv.includes('--check');
  if (check) {
    const stale = HEADER_FILES.filter(file => {
      const text = fs.readFileSync(file, 'utf8');
      return !text.includes('Content-Security-Policy: ' + policy(hashes));
    });
    if (stale.length) {
      console.error('CSP is stale in: ' + stale.map(f => path.relative(ROOT, f)).join(', '));
      console.error('Run: node tests/generate-csp.js');
      process.exit(1);
    }
    console.log('CSP matches the tree (' + hashes.length + ' inline script hashes).');
    process.exit(0);
  }
  let changed = 0;
  for (const file of HEADER_FILES) if (rewrite(file, hashes)) changed += 1;
  console.log('CSP: ' + hashes.length + ' inline script hashes; ' + changed + ' header file(s) updated.');
}

module.exports = { policy, inlineScriptHashes, HEADER_FILES };
