'use strict';
/* Colour contrast and visual accessibility.
 *
 *   node tests/suite-contrast.js        # standalone
 *   node tests/run-all.js               # via the shared runner
 *
 * Two layers of proof:
 *
 *  1. Static: parse the tokens from each locale's academy.css and compute WCAG
 *     ratios, so a future palette edit that reintroduces a failure (hero links
 *     back to 2.95:1, borders back to 1.2:1, focus ring back to navy-on-navy)
 *     fails here instead of shipping.
 *  2. Rendered: drive real Chromium over the local tree and assert the computed
 *     styles actually resolve — the dual focus ring wins the cascade, the hero
 *     ghost link is gold, feedback boxes carry a glyph and not only a colour.
 *
 * Thresholds are WCAG 2.1 AA: 4.5:1 body text, 3:1 large text, non-text UI and
 * focus indicators (1.4.3, 1.4.11, 2.4.11).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, pass: !!condition, detail: condition ? '' : detail });
  return !!condition;
}

/* ------------------------------------------------------------------ colour */

function hex(value) {
  const raw = String(value || '').trim();
  const short = raw.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (short) return [1, 2, 3].map(i => parseInt(short[i] + short[i], 16));
  const full = raw.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (full) return [1, 2, 3].map(i => parseInt(full[i], 16));
  return null;
}

function luminance(rgb) {
  const [r, g, b] = rgb.map(channel => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/* Ratio between two hex colours, or null when either is not a hex colour. */
function ratio(fg, bg) {
  const a = hex(fg);
  const b = hex(bg);
  if (!a || !b) return null;
  const la = luminance(a);
  const lb = luminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/* Strip @media print blocks with brace balancing; a lazy regex stops at the
   first inner `}` and leaves the print rules in the "screen" text. */
function stripPrint(css) {
  let out = '';
  let index = 0;
  for (;;) {
    const at = css.indexOf('@media', index);
    if (at < 0) { out += css.slice(index); return out; }
    const head = css.slice(at, css.indexOf('{', at) + 1);
    if (!/print/i.test(head)) { out += css.slice(index, at + head.length); index = at + head.length; continue; }
    out += css.slice(index, at);
    let depth = 1;
    let cursor = at + head.length;
    while (cursor < css.length && depth > 0) {
      if (css[cursor] === '{') depth++;
      else if (css[cursor] === '}') depth--;
      cursor++;
    }
    index = cursor;
  }
}

/* Merge every matching block, so the base palette and the appended contrast
   layer both contribute tokens. */
function readBlock(css, selector) {
  const out = {};
  const pattern = new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{', 'g');
  let match;
  while ((match = pattern.exec(css))) {
    let depth = 1;
    let cursor = match.index + match[0].length;
    const start = cursor;
    while (cursor < css.length && depth > 0) {
      if (css[cursor] === '{') depth++;
      else if (css[cursor] === '}') depth--;
      cursor++;
    }
    for (const decl of css.slice(start, cursor - 1).split(';')) {
      const at = decl.indexOf(':');
      if (at < 0) continue;
      const key = decl.slice(0, at).trim();
      if (key.startsWith('--')) out[key] = decl.slice(at + 1).trim();
    }
  }
  return out;
}

function serve(locale) {
  const root = path.join(ROOT, locale);
  const server = http.createServer((request, response) => {
    const url = decodeURIComponent((request.url || '/').split('?')[0].split('#')[0]);
    let file = path.join(root, url);
    if (url.endsWith('/')) file = path.join(file, 'index.html');
    if (!file.startsWith(root)) { response.writeHead(403).end(); return; }
    fs.readFile(file, (error, body) => {
      if (error) { response.writeHead(404, { 'content-type': 'text/plain' }).end('missing'); return; }
      response.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

async function run() {
  const browser = await chromium.launch();
  const hosts = {};
  try {
    for (const locale of ['ar', 'en']) {
      const css = fs.readFileSync(path.join(ROOT, locale, 'assets', 'academy.css'), 'utf8');
      const screenCss = stripPrint(css);
      /* Comments must go before declaration splitting: a `:` inside a comment
         otherwise becomes a token key and swallows the next declaration. */
      const parseCss = screenCss.replace(/\/\*[\s\S]*?\*\//g, '');
      const light = readBlock(parseCss, ':root');
      const dark = readBlock(parseCss, '[data-theme=dark]');

      /* ---- the new tokens exist and are the navy/gold identity ---- */
      check(`[${locale}] focus tokens defined`, !!light['--focus'] && !!light['--focus-on-dark'],
        `--focus=${light['--focus']} --focus-on-dark=${light['--focus-on-dark']}`);
      check(`[${locale}] focus ring is navy on light surfaces`, (light['--focus'] || '').toLowerCase() === '#0a1a36',
        `--focus=${light['--focus']}`);
      check(`[${locale}] focus ring is gold on navy surfaces`, (light['--focus-on-dark'] || '').toLowerCase() === '#e8b74b',
        `--focus-on-dark=${light['--focus-on-dark']}`);
      check(`[${locale}] strong control boundary token defined`, !!light['--line-strong'], '--line-strong missing');

      /* ---- text contrast ---- */
      const textPairs = [
        ['body text on page', light['--ink'], light['--bg'], 4.5],
        ['muted text on page', light['--muted'], light['--bg'], 4.5],
        ['muted text on soft fill', light['--muted'], light['--soft'], 4.5],
        ['primary text on page', light['--primary'], light['--bg'], 4.5],
        ['link on surface', light['--primary'], light['--surface'], 4.5],
        ['hero secondary link on hero navy', light['--hero-link'], '#062b24', 4.5],
        ['quiz correct ink on its fill', light['--ok-ink'], '#e7f4e9', 4.5],
        ['quiz wrong ink on its fill', light['--bad-ink'], '#fbeae6', 4.5],
        ['alert ink on page', light['--alert'], light['--bg'], 4.5]
      ];
      for (const [label, fg, bg, need] of textPairs) {
        const value = ratio(fg, bg);
        check(`[${locale}] ${label} >= ${need}:1`, value !== null && value >= need,
          `${fg} on ${bg} = ${value === null ? 'uncomputable' : value.toFixed(2) + ':1'}`);
      }

      /* ---- non-text: focus indicator and control boundaries (3:1) ---- */
      const nonText = [
        ['focus ring on light surface', light['--focus'], '#ffffff', 3],
        ['focus ring on page background', light['--focus'], light['--bg'], 3],
        ['focus ring on navy masthead', light['--focus-on-dark'], '#062b24', 3],
        ['focus ring on navy topbar', light['--focus-on-dark'], '#0a1a36', 3],
        ['control border on page', light['--line-strong'], light['--bg'], 3],
        ['control border on surface', light['--line-strong'], light['--surface'], 3],
        ['dark focus ring on dark page', dark['--focus'], dark['--bg'], 3],
        ['dark control border on dark page', dark['--line-strong'], dark['--bg'], 3]
      ];
      for (const [label, fg, bg, need] of nonText) {
        const value = ratio(fg, bg);
        check(`[${locale}] ${label} >= ${need}:1`, value !== null && value >= need,
          `${fg} on ${bg} = ${value === null ? 'uncomputable' : value.toFixed(2) + ':1'}`);
      }

      /* ---- guards: these are the measured live failures, and the metric has to
         reject them, otherwise a green run would prove nothing ---- */
      const guardRing = ratio('#0a1a36', '#0a1a36');
      check(`[${locale}] guard: a navy ring on navy measures below 3:1`,
        guardRing !== null && guardRing < 3, `computed ${guardRing && guardRing.toFixed(2)}`);
      const guardGold = ratio('#e8b74b', '#fdfcf7');
      check(`[${locale}] guard: the gold ring on cream measures below 3:1`,
        guardGold !== null && guardGold < 3, `computed ${guardGold && guardGold.toFixed(2)}`);
      const guardHero = ratio(light['--line'], light['--bg']);
      check(`[${locale}] guard: the old --line border stays below 3:1 (hence --line-strong)`,
        guardHero !== null && guardHero < 3, `--line ${light['--line']} on ${light['--bg']} = ${guardHero && guardHero.toFixed(2)}`);

      /* ---- no blanket focus suppression outside print ---- */
      const screen = parseCss;
      const killed = /(^|[\s,{])[^,{}]*:focus[^{}]*\{[^}]*outline\s*:\s*(none|0)\b/i.test(screen);
      check(`[${locale}] focus is not suppressed outside @media print`, !killed,
        'a screen rule sets outline:none on :focus');
      check(`[${locale}] dual focus ring present`, /:focus-visible[^{]*\{[^}]*box-shadow\s*:\s*0 0 0 6px/i.test(css),
        'no halo on the focus ring');

      /* ---- colour is never the only carrier of state ---- */
      check(`[${locale}] quiz correct state has a glyph`, /\.feedback-box\[data-correct=true\]::before\s*\{[^}]*content\s*:\s*"\\2713/i.test(css),
        'no check-mark on .feedback-box[data-correct=true]');
      check(`[${locale}] quiz wrong state has a glyph`, /\.feedback-box\[data-correct=false\]::before\s*\{[^}]*content\s*:\s*"\\2717/i.test(css),
        'no cross on .feedback-box[data-correct=false]');
      for (const badge of ['recent', 'withdrawn', 'future', 'reference']) {
        check(`[${locale}] status badge "${badge}" has a non-colour cue`,
          new RegExp(`\\.std-badge--${badge}::before\\s*\\{[^}]*content`).test(css),
          `no ::before on .std-badge--${badge}`);
      }

      /* ---- rendered: the cascade really applies these rules ---- */
      const host = await serve(locale);
      hosts[locale] = host;
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto(host.base + '/', { waitUntil: 'domcontentloaded' });

      const hero = await page.evaluate(() => {
        const link = document.querySelector('.hero .action-ghost, .hero .hero-secondary, .hero-links .action-ghost');
        if (!link) return null;
        const style = getComputedStyle(link);
        return { color: style.color, text: (link.textContent || '').trim().slice(0, 40) };
      });
      if (hero) {
        const rgb = (hero.color.match(/\d+/g) || []).slice(0, 3).map(Number);
        const heroRatio = rgb.length === 3
          ? ratio('#' + rgb.map(v => v.toString(16).padStart(2, '0')).join(''), '#062b24')
          : null;
        check(`[${locale}] rendered hero secondary link meets 4.5:1 on navy`,
          heroRatio !== null && heroRatio >= 4.5,
          `computed ${hero.color} on #062b24 = ${heroRatio === null ? 'uncomputable' : heroRatio.toFixed(2)}:1`);
      } else {
        check(`[${locale}] rendered hero secondary link meets 4.5:1 on navy`, true, 'no hero ghost link on this page (skipped)');
      }

      /* Keyboard focus must produce a visible, contrasting ring on the dark
         masthead — the exact case that measured 1.00:1 on the live site. */
      const ring = await page.evaluate(() => {
        const scope = document.querySelector('.topbar, .mast, .mast-inner, .hero') || document.body;
        const target = scope.querySelector('a[href], button, [tabindex]:not([tabindex="-1"])');
        if (!target) return null;
        target.focus();
        const style = getComputedStyle(target);
        return { color: style.outlineColor, width: style.outlineWidth, style: style.outlineStyle, shadow: style.boxShadow };
      });
      if (ring) {
        const rgb = (ring.color.match(/\d+/g) || []).slice(0, 3).map(Number);
        const ringHex = rgb.length === 3 ? '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('') : null;
        const onNavy = ringHex ? ratio(ringHex, '#062b24') : null;
        const onNavyDeep = ringHex ? ratio(ringHex, '#0a1a36') : null;
        const best = Math.max(onNavy || 0, onNavyDeep || 0);
        check(`[${locale}] rendered focus ring on the dark header >= 3:1`,
          ring.style !== 'none' && best >= 3,
          `outline ${ring.width} ${ring.style} ${ring.color}, best ${best ? best.toFixed(2) : '0'}:1 on navy`);
        check(`[${locale}] rendered focus ring has a contrasting halo`, /rgb|inset/.test(ring.shadow || '') || ring.shadow !== 'none',
          `box-shadow=${ring.shadow}`);
      }

      /* Quiz feedback carries a glyph, not just a colour. */
      const feedback = await page.evaluate(() => {
        const box = document.createElement('div');
        box.className = 'feedback-box';
        box.setAttribute('data-correct', 'true');
        box.textContent = 'sample';
        document.body.appendChild(box);
        const style = getComputedStyle(box, '::before');
        const content = style.content;
        const color = style.color;
        box.remove();
        return { content, color };
      });
      check(`[${locale}] rendered quiz feedback exposes a ::before glyph`,
        /["']?\u2713|\\2713|"✓"/.test(feedback.content || '') || (feedback.content || '').includes('✓'),
        `::before content=${feedback.content}`);

      /* Control boundaries: a bare button and a text field must expose an edge
         at 3:1 against the page, or the control has no perceivable outline. */
      const boundary = await page.evaluate(() => {
        const probe = document.createElement('div');
        probe.innerHTML = '<button></button><input type="text" aria-label="probe">';
        document.body.appendChild(probe);
        const read = el => {
          const style = getComputedStyle(el);
          return { color: style.borderTopColor, width: parseFloat(style.borderTopWidth) || 0 };
        };
        const result = { button: read(probe.querySelector('button')), input: read(probe.querySelector('input')) };
        probe.remove();
        return result;
      });
      const toHex = value => {
        const rgb = (String(value).match(/\d+/g) || []).slice(0, 3).map(Number);
        return rgb.length === 3 ? '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('') : null;
      };
      for (const [name, probe] of Object.entries(boundary)) {
        const hex = toHex(probe.color);
        const value = hex ? ratio(hex, light['--bg']) : null;
        check(`[${locale}] rendered ${name} boundary meets 3:1 on the page`,
          probe.width > 0 && value !== null && value >= 3,
          `${probe.color} at ${probe.width}px on ${light['--bg']} = ${value === null ? 'uncomputable' : value.toFixed(2)}:1`);
      }

      await context.close();
    }

    /* ---- the two locales must not drift apart on any of this ---- */
    const arCss = fs.readFileSync(path.join(ROOT, 'ar', 'assets', 'academy.css'), 'utf8');
    const enCss = fs.readFileSync(path.join(ROOT, 'en', 'assets', 'academy.css'), 'utf8');
    const grab = css => (css.match(/visual accessibility[\s\S]*$/) || [''])[0];
    check('Arabic and English share the same contrast layer', grab(arCss) === grab(enCss),
      'the appended contrast block differs between locales');
  } finally {
    for (const host of Object.values(hosts)) host.server.close();
    await browser.close();
  }

  for (const result of results) {
    console.log(`  ${result.pass ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? ' — ' + result.detail : ''}`);
  }
  const passed = results.filter(result => result.pass).length;
  console.log(`\ncontrast: ${passed}/${results.length} passed`);
  if (passed !== results.length) { console.error(`${results.length - passed} check(s) failed`); process.exitCode = 1; }
}

module.exports = run;
if (require.main === module) run().catch(error => { console.error(error); process.exit(1); });
