'use strict';
/*
 * Shared harness for the Audit Academy test suite.
 *
 * The site ships no bundler and no dependencies: every module is an IIFE that
 * calls `Academy.register({ id, render, models, ... })`. That `models` object is
 * the module's own exported surface, so it is what we test. Nothing here mocks
 * the logic under test — the real file from en/assets or ar/assets is executed
 * inside a vm context, and only the browser environment around it is stubbed.
 *
 * Usage:  node tests/run-all.js
 *         node tests/suite-calculators.js   (standalone, runs its own summary)
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');

/* ------------------------------------------------------------------ DOM stubs */

function makeElement() {
  const el = {
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    children: [],
    innerHTML: '',
    textContent: '',
    open: false,
    childElementCount: 0,
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    append() {},
    prepend() {},
    appendChild() {},
    remove() {},
    insertAdjacentHTML() {},
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    contains() { return false; },
    focus() {},
    click() {},
    close() {}
  };
  return el;
}

function makeStorage(seed) {
  const data = new Map(Object.entries(seed || {}));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
    clear() { data.clear(); },
    key(i) { return [...data.keys()][i] ?? null; },
    get length() { return data.size; },
    _dump() { return Object.fromEntries(data); }
  };
}

function buildSandbox(options) {
  const opts = options || {};
  const lang = opts.lang || 'en';
  const document = {
    documentElement: { lang, dir: lang === 'ar' ? 'rtl' : 'ltr', classList: { add() {}, remove() {} } },
    body: makeElement(),
    head: makeElement(),
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement() { return makeElement(); },
    createDocumentFragment() { return makeElement(); },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; }
  };

  const sandbox = {
    console,
    document,
    localStorage: makeStorage(opts.storage),
    sessionStorage: makeStorage(),
    location: { hash: '', href: 'http://localhost/', pathname: '/', search: '', reload() {} },
    history: { pushState() {}, replaceState() {} },
    navigator: { language: lang, languages: [lang], userAgent: 'node-harness' },
    CSS: { escape: value => String(value).replace(/[^a-zA-Z0-9_-]/g, ch => '\\' + ch) },
    CustomEvent: class CustomEvent {
      constructor(type, init) { this.type = type; this.detail = (init || {}).detail; }
    },
    Event: class Event { constructor(type) { this.type = type; } },
    Blob: class Blob { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL() { return 'blob:stub'; }, revokeObjectURL() {} },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: fn => setTimeout(fn, 0),
    crypto: {
      getRandomValues(array) {
        for (let i = 0; i < array.length; i += 1) array[i] = Math.floor(Math.random() * 1e9);
        return array;
      }
    },
    Academy: {
      content: opts.content || {},
      register(definition) { (opts.registered || []).push(definition); },
      module() { return undefined; }
    }
  };

  sandbox.window = sandbox;
  sandbox.self = sandbox;
  return sandbox;
}

/**
 * Execute a real shipped module file and return its registration.
 * @returns {{registered: Array, def: object, models: any, sandbox: object, source: string}}
 */
function loadModule(file, options) {
  const opts = options || {};
  const source = fs.readFileSync(file, 'utf8');
  const registered = opts.registered || [];
  const sandbox = buildSandbox({ ...opts, registered });
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { filename: path.relative(ROOT, file) });
  const def = registered.find(item => item && item.id) || registered[0];
  return { registered, def, models: def ? def.models : undefined, sandbox, source };
}

/* ------------------------------------------------------------- assertions */

const results = [];

function section(title) {
  console.log('\n' + title);
}

function test(name, fn) {
  try {
    const value = fn();
    if (value && typeof value.then === 'function') {
      throw new Error('test returned a promise; use the async suite runner');
    }
    results.push({ name, pass: true });
    console.log('  PASS  ' + name);
    return true;
  } catch (error) {
    results.push({ name, pass: false, error: error && error.message ? error.message : String(error) });
    console.log('  FAIL  ' + name + '\n        ' + (error && error.message ? error.message : error));
    return false;
  }
}

function eq(actual, expected, what) {
  if (actual === expected) return;
  // Structural comparison for arrays and plain objects, so `eq(list, [])`
  // reports the offending contents rather than failing on identity.
  if (actual && expected && typeof actual === 'object' && typeof expected === 'object') {
    const left = JSON.stringify(actual);
    const right = JSON.stringify(expected);
    if (left === right) return;
    throw new Error((what || 'value') + ': expected ' + right + ', got ' + left);
  }
  throw new Error(
    (what || 'value') + ': expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual)
  );
}

function close(actual, expected, tolerance, what) {
  const tol = tolerance === undefined ? 1e-9 : tolerance;
  if (typeof actual !== 'number' || !Number.isFinite(actual)) {
    throw new Error((what || 'value') + ': expected a finite number, got ' + String(actual));
  }
  if (Math.abs(actual - expected) > tol) {
    throw new Error((what || 'value') + ': expected ' + expected + ' ±' + tol + ', got ' + actual);
  }
}

function ok(value, what) {
  if (!value) throw new Error(what || 'expected a truthy value');
}

function doesNotThrow(fn, what) {
  try {
    return fn();
  } catch (error) {
    throw new Error((what || 'call') + ' threw: ' + (error && error.message ? error.message : error));
  }
}

function throws(fn, what) {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error((what || 'call') + ' was expected to throw but returned normally');
}

async function testAsync(name, fn) {
  try {
    await fn();
    results.push({ name, pass: true });
    console.log('  PASS  ' + name);
    return true;
  } catch (error) {
    const message = error && error.message ? error.message : String(error);
    results.push({ name, pass: false, error: message });
    console.log('  FAIL  ' + name + '\n        ' + message);
    return false;
  }
}

function recordFail(name, error) {
  const message = error && error.message ? error.message : String(error);
  results.push({ name, pass: false, error: message });
  console.log('  FAIL  ' + name + '\n        ' + message);
}

function summary() {
  const failed = results.filter(item => !item.pass);
  const passed = results.length - failed.length;
  console.log('\n' + '-'.repeat(60));
  console.log(passed + '/' + results.length + ' checks passed');
  if (failed.length) {
    console.log('\nFAILED:');
    failed.forEach(item => console.log('  - ' + item.name + '\n      ' + item.error));
    return 1;
  }
  console.log('All checks passed.');
  return 0;
}

module.exports = {
  ROOT,
  buildSandbox,
  makeStorage,
  loadModule,
  section,
  test,
  testAsync,
  recordFail,
  eq,
  close,
  ok,
  doesNotThrow,
  throws,
  summary,
  results
};
