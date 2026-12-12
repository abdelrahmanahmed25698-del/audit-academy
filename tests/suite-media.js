'use strict';
/*
 * Media weight suite.
 *
 * The audit measured images against the size they are actually displayed at and
 * found three repeated offenders: a 640x640 JPEG avatar shown at 32-40px on 32
 * pages per locale, a 1500px CSS hero served whole to a 355px mobile hero, and
 * three 624px homepage figures shown at 374px. tools/optimise-media.js applies one
 * pattern to all of them: a variant at the displayed width, a 2x candidate when the
 * source can supply one, srcset + sizes, and lazy/async/dimensions on repeated
 * below-the-fold images.
 *
 * These tests pin the pattern rather than trusting it:
 *   - the rewrite is exercised on synthetic tags, including the cases it must
 *     leave alone (an unlisted image) and the attributes it must not lose (alt,
 *     class, an existing width/height);
 *   - every variant must exist at the expected width, keep its aspect ratio, be
 *     smaller than its source, and stay within an RMSE budget against the source
 *     downscaled to the same pixels — the "no visible quality loss" claim;
 *   - the shipped tree must contain no legacy founder.jpg reference, no srcset
 *     candidate that does not exist, and no <img> without intrinsic dimensions;
 *   - the mobile hero rule must use the 800px variant while the desktop rule keeps
 *     the full-size one, and the pattern must be idempotent.
 */

const fs = require('fs');
const path = require('path');
const { section, test, eq, ok } = require('./lib/harness');
const {
  rewriteImg, RESPONSIVE, VARIANTS, MAX_RMSE,
  dimensions, bytes, rmse, htmlFiles, ROOT
} = require('../tools/optimise-media');

const LOCALES = ['ar', 'en'];
const read = f => fs.readFileSync(f, 'utf8');

module.exports = async function () {

/* ---------------------------------------------------------------- the rewrite */

section('responsive rewrite (synthetic tags)');

const legacyFounder = '<img class="founder-photo" src="/media/founder.jpg" width="32" height="32" alt="">';

test('legacy founder.jpg is repointed at the 96px variant', () => {
  const { tag, changed } = rewriteImg(legacyFounder, 'en');
  ok(changed, 'tag should be rewritten');
  ok(/src="\/media\/founder-96\.webp"/.test(tag), 'src should be founder-96.webp');
  ok(/srcset="\/media\/founder-48\.webp 48w, \/media\/founder-96\.webp 96w"/.test(tag), 'srcset should offer 48w and 96w');
  ok(/sizes="48px"/.test(tag), 'sizes should describe the 48px slot');
});

test('rewritten founder image keeps its class and alt', () => {
  const { tag } = rewriteImg(legacyFounder, 'en');
  ok(/class="founder-photo"/.test(tag), 'class preserved');
  ok(/alt=""/.test(tag), 'alt preserved');
});

test('rewritten founder image is lazy and decodes async', () => {
  const { tag } = rewriteImg(legacyFounder, 'en');
  ok(/loading="lazy"/.test(tag), 'loading=lazy added');
  ok(/decoding="async"/.test(tag), 'decoding=async added');
});

test('an existing width/height is never overwritten', () => {
  const { tag } = rewriteImg(legacyFounder, 'en');
  ok(/width="32"/.test(tag) && /height="32"/.test(tag), 'kept the 32x32 attributes');
  eq((tag.match(/width=/g) || []).length, 1, 'exactly one width attribute');
});

test('a founder image with no dimensions gains them', () => {
  const bare = '<img src="media/founder.jpg" alt="Photo of Abdelrahman Ahmed">';
  const { tag } = rewriteImg(bare, 'en');
  ok(/width="96"/.test(tag) && /height="96"/.test(tag), 'dimensions taken from the variant');
  ok(/alt="Photo of Abdelrahman Ahmed"/.test(tag), 'alt preserved');
});

test('homepage figures get a 374w candidate and keep 624w for dense screens', () => {
  const fig = '<img src="/media/revenue.webp" alt="" loading="lazy" decoding="async" width="624" height="416">';
  const { tag } = rewriteImg(fig, 'en');
  ok(/srcset="\/media\/revenue-374\.webp 374w, \/media\/revenue\.webp 624w"/.test(tag), 'both widths offered');
  ok(/sizes="\(max-width:650px\) 92vw, 374px"/.test(tag), 'sizes matches the measured display width');
  ok(/loading="lazy"/.test(tag), 'existing lazy attribute retained, not duplicated');
  eq((tag.match(/loading=/g) || []).length, 1, 'exactly one loading attribute');
});

test('an image outside the pattern is left untouched', () => {
  const svg = '<img src="/media/mark.svg" width="150" height="150" alt="">';
  const { tag, changed } = rewriteImg(svg, 'en');
  eq(changed, false, 'vector logo must not be rewritten');
  eq(tag, svg, 'tag is byte-identical');
});

test('the rewrite is idempotent', () => {
  const once = rewriteImg(legacyFounder, 'en').tag;
  const twice = rewriteImg(once, 'en');
  eq(twice.changed, false, 'second pass changes nothing');
  eq(twice.tag, once, 'second pass is byte-identical');
});

/* -------------------------------------------------------------- the variants */

section('generated variants (dimensions, weight, quality)');

for (const v of VARIANTS) {
  test(`${v.out} exists at ${v.width}px with the source aspect ratio`, () => {
    const out = path.join(ROOT, 'en', v.out);
    const src = path.join(ROOT, 'en', v.src);
    ok(fs.existsSync(out), `${v.out} should exist`);
    const d = dimensions(out), s = dimensions(src);
    ok(Math.abs(d.w - v.width) <= 1, `width ${d.w} should be ~${v.width}`);
    ok(Math.abs(d.w / d.h - s.w / s.h) < 0.02, 'aspect ratio must not be distorted');
  });

  test(`${v.out} is smaller than ${v.src}`, () => {
    const out = path.join(ROOT, 'en', v.out);
    const src = path.join(ROOT, 'en', v.src);
    ok(bytes(out) < bytes(src), `${bytes(out)} B should be under ${bytes(src)} B`);
  });

  test(`${v.out} stays inside the RMSE budget at display size`, () => {
    const out = path.join(ROOT, 'en', v.out);
    const src = path.join(ROOT, 'en', v.src);
    const d = dimensions(out);
    const tmp = path.join(require('os').tmpdir(), `suite-media-${path.basename(v.out)}.png`);
    require('child_process').execFileSync('convert', [src, '-resize', `${d.w}x${d.h}!`, tmp]);
    const score = rmse(out, tmp);
    fs.unlinkSync(tmp);
    ok(Number.isFinite(score), 'RMSE must be measurable');
    ok(score <= MAX_RMSE, `RMSE ${score.toFixed(4)} should be <= ${MAX_RMSE}`);
  });
}

test('both locales ship the same variant set', () => {
  for (const v of VARIANTS) {
    for (const loc of LOCALES) {
      ok(fs.existsSync(path.join(ROOT, loc, v.out)), `${loc}/${v.out} should exist`);
    }
  }
});

test('every generated variant is referenced by the pattern', () => {
  const inSrcset = new Set();
  for (const spec of Object.values(RESPONSIVE)) {
    for (const part of spec.srcset.split(',')) inSrcset.add(part.trim().split(/\s+/)[0].split('/').pop());
    inSrcset.add(spec.src.split('/').pop());
  }
  /* the hero is a CSS background, so its variant is referenced from a stylesheet, not a srcset */
  const inCss = new Set();
  for (const loc of LOCALES) {
    for (const css of ['assets/studio.css', 'assets/enhance.css']) {
      for (const m of read(path.join(ROOT, loc, css)).match(/hero-800\.webp/g) || []) inCss.add(m);
    }
  }
  for (const v of VARIANTS) {
    const name = path.basename(v.out);
    ok(inSrcset.has(name) || inCss.has(name), `${name} should be referenced by a srcset or a stylesheet`);
  }
  ok(inCss.has('hero-800.webp'), 'the mobile hero variant must be referenced from CSS');
});

/* ------------------------------------------------------------- the shipped tree */

section('shipped markup (both locales)');

const files = htmlFiles();

test('no rendered image still references the 640px founder.jpg', () => {
  const offenders = files.filter(f => /<img[^>]*founder\.jpg/.test(read(f)));
  eq(offenders.length, 0, `still rendered in: ${offenders.slice(0, 3).join(', ')}`);
});

test('remaining founder.jpg references are structured data, not page weight', () => {
  /* JSON-LD "image" is fetched by crawlers, never by the browser, so it keeps the full-size file. */
  let checked = 0;
  for (const f of files) {
    const html = read(f);
    if (!/founder\.jpg/.test(html)) continue;
    const withoutImg = html.replace(/<img\b[^>]*>/g, '');
    const rest = (withoutImg.match(/founder\.jpg/g) || []).length;
    ok(rest > 0, `${path.relative(ROOT, f)}: unexpected reference context`);
    ok(/"image"\s*:\s*"[^"]*founder\.jpg"/.test(withoutImg), `${path.relative(ROOT, f)}: founder.jpg should only sit in JSON-LD image`);
    checked++;
  }
  ok(checked > 0, 'the Person JSON-LD should still describe the founder image');
});

test('every founder image is responsive, lazy and sized', () => {
  let found = 0;
  for (const f of files) {
    for (const tag of read(f).match(/<img[^>]*founder[^>]*>/g) || []) {
      found++;
      ok(/srcset=/.test(tag), `${path.relative(ROOT, f)}: founder image needs srcset`);
      ok(/sizes=/.test(tag), `${path.relative(ROOT, f)}: founder image needs sizes`);
      ok(/loading="lazy"/.test(tag), `${path.relative(ROOT, f)}: founder image should be lazy`);
      ok(/width=/.test(tag) && /height=/.test(tag), `${path.relative(ROOT, f)}: founder image needs dimensions`);
    }
  }
  ok(found >= 60, `expected the footer avatar on both locales, saw ${found}`);
});

test('homepage figures offer a 374w candidate in both locales', () => {
  for (const loc of LOCALES) {
    const html = read(path.join(ROOT, loc, 'index.html'));
    for (const name of ['revenue', 'engagement', 'reporting']) {
      const tag = (html.match(new RegExp(`<img[^>]*${name}\\.webp[^>]*>`)) || [])[0];
      ok(tag, `${loc}: ${name} figure should exist`);
      ok(new RegExp(`${name}-374\\.webp 374w`).test(tag), `${loc}: ${name} needs the 374w candidate`);
      ok(/sizes="\(max-width:650px\) 92vw, 374px"/.test(tag), `${loc}: ${name} needs sizes`);
    }
  }
});

test('every srcset candidate exists on disk', () => {
  const missing = [];
  for (const f of files) {
    const locale = path.relative(ROOT, f).split(path.sep)[0];
    for (const tag of read(f).match(/<img[^>]*srcset="[^"]*"[^>]*>/g) || []) {
      const set = (tag.match(/srcset="([^"]*)"/) || [])[1] || '';
      for (const part of set.split(',')) {
        const url = part.trim().split(/\s+/)[0];
        if (!url) continue;
        if (!fs.existsSync(path.join(ROOT, locale, url.replace(/^\//, '')))) {
          missing.push(`${path.relative(ROOT, f)} -> ${url}`);
        }
      }
    }
  }
  eq(missing.length, 0, `missing: ${missing.slice(0, 3).join(', ')}`);
});

test('no <img> in the tree lacks intrinsic width/height', () => {
  const offenders = [];
  for (const f of files) {
    for (const tag of read(f).match(/<img\b[^>]*>/g) || []) {
      if (!/\bwidth=/.test(tag) || !/\bheight=/.test(tag)) offenders.push(path.relative(ROOT, f));
    }
  }
  eq(offenders.length, 0, `offenders: ${[...new Set(offenders)].slice(0, 3).join(', ')}`);
});

test('the mobile hero uses the 800px variant and desktop keeps the full one', () => {
  for (const loc of LOCALES) {
    for (const css of ['assets/studio.css', 'assets/enhance.css']) {
      const file = path.join(ROOT, loc, css);
      const src = read(file);
      if (!/hero\.webp/.test(src)) continue; /* this stylesheet does not use the hero */
      ok(/hero-800\.webp/.test(src), `${loc}/${css} should reference hero-800.webp`);
      /* the mobile variant must sit inside a <=650px block, not replace the desktop rule */
      const mq = src.indexOf('max-width:650px');
      ok(mq !== -1, `${loc}/${css} should have a mobile media query`);
      ok(src.indexOf('hero-800.webp') > mq, `${loc}/${css}: 800px variant should follow the mobile query`);
    }
  }
});

test('the shipped tree is already in its applied (idempotent) state', () => {
  let pending = 0;
  for (const f of files) {
    const locale = path.relative(ROOT, f).split(path.sep)[0];
    for (const tag of read(f).match(/<img\b[^>]*>/g) || []) {
      if (rewriteImg(tag, locale).changed) pending++;
    }
  }
  eq(pending, 0, `${pending} tag(s) still need the pattern`);
});
section('runtime templates (the homepage is built by JS, not only HTML)');

/* portal.js renders the homepage hero and the cover cards at runtime, so the static
 * HTML scan above cannot see them. Measured locally, the AR homepage still shipped
 * founder.jpg (35.5 KB) and both figure candidates until these templates were fixed. */

test('no runtime template still emits the 640px founder.jpg', () => {
  for (const loc of LOCALES) {
    const src = read(path.join(ROOT, loc, 'assets/portal.js'));
    ok(!/founder\.jpg/.test(src), `${loc}/portal.js should emit a sized founder variant`);
  }
});

test('the runtime hero avatar is responsive, lazy and sized', () => {
  for (const loc of LOCALES) {
    const src = read(path.join(ROOT, loc, 'assets/portal.js'));
    const tag = (src.match(/<img[^>]*founder[^>]*>/) || [])[0];
    ok(tag, `${loc}: hero avatar template should exist`);
    ok(/srcset="/.test(tag), `${loc}: avatar needs a srcset`);
    ok(/sizes="/.test(tag), `${loc}: avatar needs sizes`);
    ok(/loading="lazy"/.test(tag), `${loc}: avatar should be lazy`);
    ok(/width="48"/.test(tag) && /height="48"/.test(tag), `${loc}: avatar needs intrinsic size`);
  }
});

test('runtime cover cards offer the 374w candidate for the three heavy covers', () => {
  for (const loc of LOCALES) {
    const src = read(path.join(ROOT, loc, 'assets/portal.js'));
    for (const name of ['revenue', 'engagement', 'reporting']) {
      ok(new RegExp(`${name}:\\s*'/media/${name}-374\\.webp'`).test(src), `${loc}: ${name} should map to its 374w variant`);
    }
    ok(/sizes="\(max-width:650px\) 92vw, 374px"/.test(src), `${loc}: cover cards need sizes`);
  }
});

};

if (require.main === module) module.exports();
