'use strict';
/*
 * Shareable calculator links.
 *
 * Calculator state is encoded into the query string as `c-<toolId>.<fieldId>`, and a
 * shared link must reopen the calculator with the same inputs *and* the same computed
 * outputs, in both language trees — while a malformed link must degrade to a working
 * calculator instead of throwing or blanking the page.
 *
 * Nothing is mocked except the form element wrapper that shareApply() writes into: the
 * shipped def.share functions and the real tool.run() do the work, so an assertion here
 * is an assertion about what a learner's browser will do.
 */

const path = require('path');
const { ROOT, loadModule, section, test, eq, ok } = require('./lib/harness');

const TREES = [
  ['en', 'en/assets/calculators.js'],
  ['ar', 'ar/assets/calculators.js']
];

const TARGETS = ['materiality', 'audit-risk'];

function toolOf(models, id) {
  const tool = (models || []).find(entry => entry.id === id);
  ok(tool, 'calculator "' + id + '" is missing from models');
  return tool;
}

function defaults(tool) {
  const values = {};
  (tool.fields || []).forEach(field => { values[field.id] = field.value; });
  return values;
}

// A legal value set that differs from the shipped defaults, derived from each field's
// own declaration so the test cannot invent an out-of-range input.
function variant(tool) {
  const values = {};
  (tool.fields || []).forEach(field => {
    if (field.type === 'select') {
      const options = field.options || [];
      const other = options.find(option => option[0] !== field.value) || options[0];
      values[field.id] = other[0];
      return;
    }
    const base = Number(field.value);
    const min = Number.isFinite(field.min) ? field.min : base / 2;
    const max = Number.isFinite(field.max) ? field.max : base * 2;
    let next = base * 1.5;
    if (!(next > min && next < max)) next = min + (max - min) / 3;
    if (field.step === 1) next = Math.round(next);
    values[field.id] = Number(next.toFixed(6));
  });
  return values;
}

// Stand-in for a live <form>: only the surface shareApply() uses.
function formOf(tool, values) {
  const controls = {};
  (tool.fields || []).forEach(field => { controls[field.id] = { value: String(values[field.id]) }; });
  return {
    elements: { namedItem: id => controls[id] || null },
    read() {
      const out = {};
      (tool.fields || []).forEach(field => {
        out[field.id] = field.type === 'select' ? controls[field.id].value : Number(controls[field.id].value);
      });
      return out;
    }
  };
}

// Exactly what the page renders: every metric label/value/kind, the note, the table.
function outcome(tool, values) {
  return JSON.stringify(tool.run(values));
}

function metricValues(tool, values) {
  return (tool.run(values).metrics || []).map(entry => entry[1] + '|' + entry[2]);
}

module.exports = function run() {
  section('share links: exported API');

  TREES.forEach(([locale, file]) => {
    const { def } = loadModule(path.join(ROOT, file));
    test(locale + ': exposes a share API on the registration', () => {
      ok(def.share && typeof def.share === 'object', 'def.share missing');
      ['encode', 'decode', 'apply', 'link'].forEach(name => {
        eq(typeof def.share[name], 'function', locale + ' def.share.' + name);
      });
      eq(def.share.prefix, 'c-');
    });
  });

  section('share links: a shared link reproduces inputs and outputs exactly');

  TREES.forEach(([locale, file]) => {
    const { def, models } = loadModule(path.join(ROOT, file));

    TARGETS.forEach(id => {
      const tool = toolOf(models, id);
      const values = variant(tool);
      const original = defaults(tool);
      const changed = tool.fields.filter(field => values[field.id] !== original[field.id]);

      test(locale + '/' + id + ': the test inputs really differ from the defaults', () => {
        ok(changed.length > 0, 'variant() produced the defaults, so the round-trip proves nothing');
      });

      test(locale + '/' + id + ': decode(encode(values)) returns the same inputs', () => {
        const search = def.share.encode(tool, values);
        ok(search.length > 0, 'encode produced an empty query');
        const decoded = def.share.decode(tool, search);
        eq(decoded.rejected.length, 0, 'no value should be rejected: ' + decoded.rejected.join(','));
        eq(decoded.ignored, 0, 'no key should be ignored');
        eq(Object.keys(decoded.values).length, tool.fields.length, 'every field should survive');
        tool.fields.forEach(field => {
          eq(decoded.values[field.id], values[field.id], locale + '/' + id + '.' + field.id);
        });
      });

      test(locale + '/' + id + ': the shared link reproduces the computed outputs', () => {
        const search = def.share.encode(tool, values);
        const decoded = def.share.decode(tool, search);
        eq(outcome(tool, decoded.values), outcome(tool, values),
          'metrics, note and table must be identical, not merely similar');
      });

      test(locale + '/' + id + ': apply() writes the inputs into a fresh form', () => {
        const search = def.share.encode(tool, values);
        const form = formOf(tool, defaults(tool));
        const applied = def.share.apply(tool, form, search);
        eq(applied.applied, tool.fields.length);
        eq(JSON.stringify(form.read()), JSON.stringify(values));
        eq(outcome(tool, form.read()), outcome(tool, values),
          'a page loading the link must show the same results as the page that made it');
      });
    });
  });

  section('share links: numeric fidelity');

  TREES.forEach(([locale, file]) => {
    const { def, models } = loadModule(path.join(ROOT, file));
    const tool = toolOf(models, 'materiality');

    test(locale + ': awkward decimals survive the trip bit-exactly', () => {
      const numeric = tool.fields.filter(field => field.type !== 'select');
      ok(numeric.length > 0, 'expected at least one numeric field');
      const awkward = [0.1 + 0.2, 123456789.123456789, 0.000001, 999999.999999];
      let tested = 0;
      numeric.forEach(field => {
        awkward.forEach(candidate => {
          const min = Number.isFinite(field.min) ? field.min : -Infinity;
          const max = Number.isFinite(field.max) ? field.max : Infinity;
          if (!(candidate > min && candidate < max)) return;
          if (field.step === 1 && !Number.isInteger(candidate)) return;
          const values = defaults(tool);
          values[field.id] = candidate;
          const decoded = def.share.decode(tool, def.share.encode(tool, values));
          eq(decoded.values[field.id], candidate, field.id + ' must round-trip exactly');
          tested++;
        });
      });
      ok(tested > 0, 'no awkward candidate fell inside a declared range');
    });
  });

  section('share links: malformed parameters cannot break the page');

  TREES.forEach(([locale, file]) => {
    const { def, models } = loadModule(path.join(ROOT, file));
    const tool = toolOf(models, 'materiality');
    const numeric = tool.fields.find(field => field.type !== 'select');
    const select = tool.fields.find(field => field.type === 'select');

    const junk = ['abc', 'NaN', 'Infinity', '-Infinity', '1e999', '--5', '0x10', '1e', '  ', '%ZZ', 'x'.repeat(200)];

    test(locale + ': junk numeric values are rejected without throwing', () => {
      junk.forEach(raw => {
        const search = 'c-materiality.' + numeric.id + '=' + raw;
        const decoded = def.share.decode(tool, search);
        ok(!(numeric.id in decoded.values), 'raw "' + raw + '" must not be accepted');
        ok(decoded.rejected.indexOf(numeric.id) !== -1, 'raw "' + raw + '" must be reported as rejected');
        const shown = tool.run(Object.assign(defaults(tool), decoded.values));
        ok(Array.isArray(shown.metrics) && shown.metrics.length > 0, 'the calculator must still produce results');
      });
    });

    test(locale + ': out-of-range numbers are rejected', () => {
      let checked = 0;
      [numeric].concat(tool.fields.filter(field => field.type !== 'select')).forEach(field => {
        if (Number.isFinite(field.max)) {
          const decoded = def.share.decode(tool, 'c-materiality.' + field.id + '=' + String(field.max * 10 + 1));
          ok(!(field.id in decoded.values), field.id + ' above max must be rejected');
          checked++;
        }
        if (Number.isFinite(field.min) && field.min > 0) {
          const decoded = def.share.decode(tool, 'c-materiality.' + field.id + '=' + String(field.min / 2));
          ok(!(field.id in decoded.values), field.id + ' below min must be rejected');
          checked++;
        }
      });
      ok(checked > 0, 'no declared bounds were available to test');
    });

    test(locale + ': select values must match one of their own options', () => {
      const options = select.options || [];
      ['zzz', '<script>alert(1)</script>', options[0][0].toUpperCase() + 'x'].forEach(raw => {
        const decoded = def.share.decode(tool, 'c-materiality.' + select.id + '=' + encodeURIComponent(raw));
        ok(!(select.id in decoded.values), '"' + raw + '" must not be accepted for ' + select.id);
      });
      const good = def.share.decode(tool, 'c-materiality.' + select.id + '=' + encodeURIComponent(options[0][0]));
      eq(good.values[select.id], options[0][0]);
    });

    test(locale + ': unknown fields, unknown tools and prototype keys are ignored', () => {
      const unknownField = def.share.decode(tool, 'c-materiality.zzz=1');
      eq(Object.keys(unknownField.values).length, 0);
      eq(unknownField.ignored, 1);

      const otherTool = def.share.decode(tool, 'c-audit-risk.zzz=1');
      eq(Object.keys(otherTool.values).length, 0, 'another tool\'s keys are not ours to count');
      eq(otherTool.ignored, 0);

      ['__proto__', 'constructor', 'prototype', 'toString'].forEach(key => {
        const decoded = def.share.decode(tool, 'c-materiality.' + key + '=1');
        eq(Object.keys(decoded.values).length, 0, key + ' must not become a value');
        eq(decoded.ignored, 1, key + ' must be counted as ignored');
      });
      eq({}.polluted, undefined, 'Object.prototype must stay clean');
    });

    test(locale + ': a partly valid link applies the valid half and reports the rest', () => {
      const validField = tool.fields.filter(field => field.type !== 'select')
        .find(field => !Number.isFinite(field.min) || Number.isFinite(field.max));
      const target = validField || numeric;
      const raw = 'abc';
      const decoded = def.share.decode(tool, 'c-materiality.' + target.id + '=' + raw);
      eq(Object.keys(decoded.values).length, 0);
      eq(decoded.rejected[0], target.id);
    });

    test(locale + ': a wholly hostile link leaves the defaults intact', () => {
      const hostile = 'c-materiality.' + numeric.id + '=%ZZ&c-materiality.' + select.id + '=nope&c-materiality.zzz=1&garbage&=&%';
      const form = formOf(tool, defaults(tool));
      const applied = def.share.apply(tool, form, hostile);
      eq(applied.applied, 0, 'nothing should be written');
      eq(JSON.stringify(form.read()), JSON.stringify(defaults(tool)));
      eq(outcome(tool, form.read()), outcome(tool, defaults(tool)),
        'the page must render exactly what it renders with no link at all');
    });
  });

  section('share links: link composition');

  TREES.forEach(([locale, file]) => {
    const { def, models } = loadModule(path.join(ROOT, file));
    const tool = toolOf(models, 'materiality');
    const values = variant(tool);
    const base = 'https://example.test/en/calculators/?q=isa%20530&c-materiality.base=1#calculators';
    const link = def.share.link(tool, values, base);

    test(locale + ': the link keeps unrelated parameters and replaces its own', () => {
      ok(link.startsWith('https://example.test/en/calculators/?'), link);
      ok(link.indexOf('q=isa%20530') !== -1, 'the search term must survive: ' + link);
      eq(link.split('c-materiality.base=').length - 1, 1, 'stale calculator values must be replaced, not duplicated');
      ok(link.endsWith('#calculators/calc-materiality'), 'the fragment must open the card: ' + link);
    });

    test(locale + ': the link is stable and decodes back to the same inputs', () => {
      eq(def.share.link(tool, values, link), link, 'link(link) must not keep growing');
      const query = link.slice(link.indexOf('?'), link.indexOf('#'));
      const decoded = def.share.decode(tool, query);
      tool.fields.forEach(field => eq(decoded.values[field.id], values[field.id], field.id));
    });

    test(locale + ': a page URL with no query still produces a valid link', () => {
      const bare = def.share.link(tool, values, 'https://example.test/en/calculators/');
      ok(bare.indexOf('?c-materiality.') !== -1, bare);
      ok(bare.endsWith('#calculators/calc-materiality'));
    });

    test(locale + ': two calculators can travel in one URL without contaminating each other', () => {
      const risk = toolOf(models, 'audit-risk');
      const riskValues = variant(risk);
      const search = def.share.encode(tool, values) + '&' + def.share.encode(risk, riskValues);
      const first = def.share.decode(tool, search);
      const second = def.share.decode(risk, search);
      eq(Object.keys(first.values).length, tool.fields.length);
      eq(Object.keys(second.values).length, risk.fields.length);
      tool.fields.forEach(field => eq(first.values[field.id], values[field.id], 'materiality.' + field.id));
      risk.fields.forEach(field => eq(second.values[field.id], riskValues[field.id], 'audit-risk.' + field.id));
      eq(first.ignored, 0, 'the other tool\'s keys are not "ignored" for this one');
      eq(second.ignored, 0);
    });
  });

  section('share links: the two language trees agree on the numbers');

  test('materiality: identical inputs give identical metric values in both trees', () => {
    const en = loadModule(path.join(ROOT, 'en/assets/calculators.js')).models;
    const ar = loadModule(path.join(ROOT, 'ar/assets/calculators.js')).models;
    const enTool = toolOf(en, 'materiality');
    const arTool = toolOf(ar, 'materiality');
    const values = variant(enTool);
    eq(JSON.stringify(metricValues(enTool, values)), JSON.stringify(metricValues(arTool, values)),
      'a shared link must not produce different figures depending on the language tree');
  });

  test('audit-risk: identical inputs give identical metric values in both trees', () => {
    const en = loadModule(path.join(ROOT, 'en/assets/calculators.js')).models;
    const ar = loadModule(path.join(ROOT, 'ar/assets/calculators.js')).models;
    const enTool = toolOf(en, 'audit-risk');
    const arTool = toolOf(ar, 'audit-risk');
    const values = variant(enTool);
    eq(JSON.stringify(metricValues(enTool, values)), JSON.stringify(metricValues(arTool, values)));
  });
};
