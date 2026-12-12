#!/usr/bin/env node
'use strict';
/*
 * Question-bank integrity checker.
 *
 * Audits the practice/quiz question bank in both locales for:
 *   A. duplicate and near-duplicate questions
 *   B. answer-option distribution bias (which position the correct answer sits in)
 *   C. questions with no explanation / feedback, or a token one
 *   D. Arabic vs English count parity per topic (and per file)
 *   E. questions whose correct answer is not among their own options
 *
 * Questions are JS object literals inside the asset bundles
 * ({id, topic, difficulty, prompt, choices, answer, feedback}), so this
 * extracts them with a small literal parser instead of executing the modules.
 * Objects whose fields are computed at runtime (e.g. prompt: row[3]) cannot be
 * read statically and are reported as "runtime-generated", never as clean.
 *
 * Usage:
 *   node tests/question-bank.js                     # local trees in this repo
 *   node tests/question-bank.js --live              # fetch from the live origins
 *   node tests/question-bank.js --live --json out.json
 *   node tests/question-bank.js --selftest          # prove every family fires
 *   node tests/question-bank.js --root . --min-feedback 40
 */

const fs = require('fs');
const path = require('path');

const ORIGINS = {
  ar: 'https://auditdose.pages.dev',
  en: 'https://auditdose-en.pages.dev',
};
const LOCALES = ['ar', 'en'];

const DEFAULT_MIN_FEEDBACK = 40; // chars; below this an explanation is a token
const NEAR_DUP_THRESHOLD = 0.8; // Jaccard over normalised tokens
const NEAR_DUP_MIN_TOKENS = 5;

// ---------------------------------------------------------------- text utils

const AR_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normText(s) {
  if (typeof s !== 'string') return '';
  let t = s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(AR_DIACRITICS, '')
    .toLowerCase()
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627') // alef variants -> alef
    .replace(/\u0649/g, '\u064A') // alef maqsura -> yeh
    .replace(/\u0629/g, '\u0647') // teh marbuta -> heh
    .replace(/[\u200E\u200F\u202A-\u202E]/g, '');
  t = t.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  return t;
}

function tokens(s) {
  const t = normText(s);
  return t ? t.split(' ') : [];
}

function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

function clip(s, n = 96) {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '\u2026' : t;
}

// --------------------------------------------------------- JS literal parser

function skipWs(src, i) {
  for (;;) {
    while (i < src.length && /\s/.test(src[i])) i++;
    if (src[i] === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (src[i] === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
    return i;
  }
}

function readString(src, i) {
  const q = src[i];
  let j = i + 1, out = '';
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') {
      const e = src[j + 1];
      if (e === 'u') { out += String.fromCharCode(parseInt(src.slice(j + 2, j + 6), 16) || 32); j += 6; continue; }
      if (e === 'x') { out += String.fromCharCode(parseInt(src.slice(j + 2, j + 4), 16) || 32); j += 4; continue; }
      if (e === '\n') { j += 2; continue; }
      const map = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
      out += map[e] !== undefined ? map[e] : e;
      j += 2;
      continue;
    }
    if (c === q) return [out, j + 1];
    out += c;
    j++;
  }
  return [out, j];
}

function readTemplate(src, i) {
  let j = i + 1, out = '';
  while (j < src.length) {
    if (src[j] === '\\') { out += src[j + 1] || ''; j += 2; continue; }
    if (src[j] === '`') return [out, j + 1];
    if (src[j] === '$' && src[j + 1] === '{') {
      let depth = 1; j += 2;
      while (j < src.length && depth > 0) {
        if (src[j] === '{') depth++;
        else if (src[j] === '}') depth--;
        else if (src[j] === '"' || src[j] === "'") { const [, nj] = readString(src, j); j = nj; continue; }
        j++;
      }
      out += '\u0000expr\u0000';
      continue;
    }
    out += src[j]; j++;
  }
  return [out, j];
}

function skipExpr(src, i) {
  let j = i, depth = 0;
  while (j < src.length) {
    const c = src[j];
    if (c === '"' || c === "'") { const [, nj] = readString(src, j); j = nj; continue; }
    if (c === '`') { const [, nj] = readTemplate(src, j); j = nj; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { if (depth === 0) return j; depth--; }
    else if (c === ',' && depth === 0) return j;
    j++;
  }
  return j;
}

const RUNTIME = Symbol('runtime');

function parseValue(src, i) {
  i = skipWs(src, i);
  const c = src[i];
  if (c === '"' || c === "'") return readString(src, i);
  if (c === '`') return readTemplate(src, i);
  if (c === '[') {
    const arr = [];
    let j = skipWs(src, i + 1);
    while (j < src.length && src[j] !== ']') {
      const [v, nj] = parseValue(src, j);
      arr.push(v);
      j = skipWs(src, nj);
      if (src[j] === ',') j = skipWs(src, j + 1);
    }
    return [arr, j + 1];
  }
  if (c === '{') {
    const obj = {};
    let j = skipWs(src, i + 1);
    while (j < src.length && src[j] !== '}') {
      let key;
      if (src[j] === '"' || src[j] === "'") { const [k, nj] = readString(src, j); key = k; j = skipWs(src, nj); }
      else { const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(j, j + 80)); if (!m) { j++; continue; } key = m[0]; j = skipWs(src, j + m[0].length); }
      if (src[j] !== ':') { j = skipExpr(src, j); if (src[j] === ',') j++; continue; }
      const [v, nj] = parseValue(src, j + 1);
      obj[key] = v;
      j = skipWs(src, nj);
      if (src[j] === ',') j = skipWs(src, j + 1);
    }
    return [obj, j + 1];
  }
  const lit = /^(true|false|null|undefined)\b/.exec(src.slice(i, i + 12));
  if (lit) return [lit[1] === 'true' ? true : lit[1] === 'false' ? false : null, i + lit[1].length];
  const num = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(src.slice(i, i + 40));
  if (num) return [Number(num[0]), i + num[0].length];
  const end = skipExpr(src, i);
  return [RUNTIME, end > i ? end : i + 1];
}

// -------------------------------------------------------------- extraction

const PROMPT_KEYS = ['prompt', 'question', 'stem'];
const CHOICE_KEYS = ['choices', 'options'];
const ANSWER_KEYS = ['answer', 'correct', 'answerIndex', 'correctIndex'];
const FEEDBACK_KEYS = ['feedback', 'explanation', 'why', 'rationale'];
const TOPIC_KEYS = ['topic', 'domain', 'area', 'section'];
const ID_KEYS = ['id', 'key', 'slug'];

function pick(obj, keys) {
  for (const k of keys) if (obj[k] !== undefined && obj[k] !== RUNTIME) return { key: k, value: obj[k] };
  for (const k of keys) if (obj[k] === RUNTIME) return { key: k, value: RUNTIME };
  return { key: null, value: undefined };
}

/** Find every `{...}` literal that looks like a question. */
function extractQuestions(src, file) {
  const found = [];
  const runtime = [];
  const seen = new Set();
  // candidate object starts: `{` immediately followed by an id/prompt-ish key
  const re = /\{\s*(?:"(?:id|key|slug|prompt|question|stem)"|[A-Za-z_$][\w$]*)\s*:/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const start = m.index;
    if (seen.has(start)) continue;
    let parsed;
    try { parsed = parseValue(src, start); } catch { continue; }
    const obj = parsed[0];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) continue;
    const p = pick(obj, PROMPT_KEYS);
    const ch = pick(obj, CHOICE_KEYS);
    const hasChoices = Array.isArray(ch.value) || ch.value === RUNTIME;
    if (!hasChoices) continue;
    if (p.value === undefined) continue;
    seen.add(start);
    if (p.value === RUNTIME || ch.value === RUNTIME) { runtime.push({ file, key: obj.id || obj.key }); continue; }
    if (typeof p.value !== 'string' || !p.value.trim()) continue;
    const a = pick(obj, ANSWER_KEYS);
    const f = pick(obj, FEEDBACK_KEYS);
    const t = pick(obj, TOPIC_KEYS);
    const id = pick(obj, ID_KEYS);
    found.push({
      file,
      id: typeof id.value === 'string' ? id.value : null,
      topic: typeof t.value === 'string' ? t.value : null,
      prompt: p.value,
      choices: ch.value.filter((c) => typeof c === 'string'),
      rawChoiceCount: ch.value.length,
      answer: a.value,
      answerKey: a.key,
      feedback: typeof f.value === 'string' ? f.value : f.value === RUNTIME ? RUNTIME : null,
      feedbackKey: f.key,
      difficulty: obj.difficulty,
    });
  }
  return { found, runtime };
}

/** Decide 0-based vs 1-based numeric answers per file by validity rate. */
function answerConvention(questions) {
  const numeric = questions.filter((q) => typeof q.answer === 'number' && Number.isInteger(q.answer));
  if (!numeric.length) return { base: 0, zeroOk: 0, oneOk: 0, n: 0 };
  const zeroOk = numeric.filter((q) => q.answer >= 0 && q.answer < q.choices.length).length;
  const oneOk = numeric.filter((q) => q.answer - 1 >= 0 && q.answer - 1 < q.choices.length).length;
  return { base: oneOk > zeroOk ? 1 : 0, zeroOk, oneOk, n: numeric.length };
}

function resolveAnswer(q, base) {
  const a = q.answer;
  if (a === null || a === undefined || a === RUNTIME) return { status: 'missing' };
  if (typeof a === 'number' && Number.isInteger(a)) {
    const idx = a - base;
    if (idx >= 0 && idx < q.choices.length) return { status: 'ok', index: idx };
    return { status: 'out_of_range', detail: `answer ${a} with ${q.choices.length} options (${base}-based)` };
  }
  if (typeof a === 'string') {
    const norm = normText(a);
    const idx = q.choices.findIndex((c) => normText(c) === norm);
    if (idx >= 0) return { status: 'ok', index: idx, byText: true };
    const letter = /^\s*([A-Za-z])\s*$/.exec(a);
    if (letter) {
      const k = letter[1].toUpperCase().charCodeAt(0) - 65;
      if (k >= 0 && k < q.choices.length) return { status: 'ok', index: k, byLetter: true };
    }
    return { status: 'not_in_options' };
  }
  return { status: 'unsupported' };
}

// ------------------------------------------------------------------ loading

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'appjet-question-bank/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

function localAssetFiles(root, locale) {
  const dir = path.join(root, locale, 'assets');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
}

async function loadLocale(locale, opts) {
  const files = opts.live
    ? localAssetFiles(opts.root, locale) // local names define the URL set
    : localAssetFiles(opts.root, locale);
  const out = { locale, files: [], questions: [], runtime: [], failures: [] };
  for (const file of files) {
    let src;
    try {
      src = opts.live ? await fetchText(`${ORIGINS[locale]}/assets/${file}`) : fs.readFileSync(path.join(opts.root, locale, 'assets', file), 'utf8');
    } catch (e) {
      out.failures.push({ file, error: e.message });
      continue;
    }
    const { found, runtime } = extractQuestions(src, file);
    if (found.length || runtime.length) out.files.push({ file, questions: found.length, runtime: runtime.length });
    for (const q of found) out.questions.push({ ...q, locale });
    out.runtime.push(...runtime.map((r) => ({ ...r, locale })));
  }
  return out;
}

// ------------------------------------------------------------------- checks

function checkDuplicates(bank) {
  const findings = [];
  const byLocale = { ar: bank.ar.questions, en: bank.en.questions };
  for (const locale of LOCALES) {
    const qs = byLocale[locale];
    const exact = new Map();
    for (const q of qs) {
      const k = normText(q.prompt);
      if (!k) continue;
      if (!exact.has(k)) exact.set(k, []);
      exact.get(k).push(q);
    }
    for (const [, group] of exact) {
      if (group.length > 1) {
        findings.push({
          family: 'A', severity: 'major', locale,
          title: 'Duplicate question (identical prompt)',
          evidence: `${group.map((q) => `${q.file}#${q.id || '?'}`).join(', ')} — "${clip(group[0].prompt)}"`,
          detail: `${group.length} questions share the same prompt`,
        });
      }
    }
    for (let i = 0; i < qs.length; i++) {
      for (let j = i + 1; j < qs.length; j++) {
        const a = qs[i], b = qs[j];
        const ta = tokens(a.prompt), tb = tokens(b.prompt);
        if (ta.length < NEAR_DUP_MIN_TOKENS || tb.length < NEAR_DUP_MIN_TOKENS) continue;
        if (normText(a.prompt) === normText(b.prompt)) continue;
        const sim = jaccard(ta, tb);
        if (sim >= NEAR_DUP_THRESHOLD) {
          findings.push({
            family: 'A', severity: 'major', locale,
            title: `Near-duplicate question (${(sim * 100).toFixed(0)}% token overlap)`,
            evidence: `${a.file}#${a.id || '?'} vs ${b.file}#${b.id || '?'} — "${clip(a.prompt, 80)}" / "${clip(b.prompt, 80)}"`,
            detail: 'same content asked twice; learners see the answer repeated',
          });
        }
      }
    }
    // same option set + same correct option = a recycled item
    // A fixed boolean pair (Yes/No, True/False, نعم/لا) is a legitimate item type,
    // not a recycled option set, so those are excluded from this rule.
    const BOOLEAN_PAIRS = new Set(['no|yes', 'yes|no', 'false|true', 'true|false', 'لا|نعم', 'نعم|لا', 'خطأ|صح', 'صح|خطأ']);
    const byOptions = new Map();
    for (const q of qs) {
      if (q.choices.length < 2) continue;
      const k = q.choices.map(normText).sort().join('|');
      if (BOOLEAN_PAIRS.has(k)) continue;
      if (!byOptions.has(k)) byOptions.set(k, []);
      byOptions.get(k).push(q);
    }
    for (const [, group] of byOptions) {
      if (group.length > 1) {
        findings.push({
          family: 'A', severity: 'minor', locale,
          title: 'Recycled option set across different questions',
          evidence: `${group.map((q) => `${q.file}#${q.id || '?'}`).join(', ')} share all ${group[0].choices.length} options`,
          detail: 'same options reused; only the prompt differs',
        });
      }
    }
  }
  return findings;
}

function checkDistribution(bank) {
  const findings = [];
  for (const locale of LOCALES) {
    const data = bank[locale];
    const qs = data.questions;
    const conv = answerConvention(qs);
    const hist = new Map();
    let resolved = 0;
    for (const q of qs) {
      const r = resolveAnswer(q, conv.base);
      if (r.status !== 'ok') continue;
      resolved++;
      hist.set(r.index, (hist.get(r.index) || 0) + 1);
    }
    if (!resolved) continue;
    const width = Math.max(...qs.map((q) => q.choices.length), 0);
    const rows = [];
    for (let i = 0; i < width; i++) rows.push({ pos: i, n: hist.get(i) || 0 });
    const share = rows.map((r) => ({ ...r, pct: (r.n / resolved) * 100 }));
    const top = [...share].sort((a, b) => b.n - a.n)[0];
    const empty = share.filter((r) => r.n === 0).map((r) => r.pos);
    const detail = `correct-answer positions: ${share.map((r) => `${String.fromCharCode(65 + r.pos)}=${r.n}`).join(' ')} (n=${resolved}, ${conv.base}-based answer field)`;
    findings.push({
      family: 'B', severity: 'info', locale,
      title: 'Correct-answer position histogram',
      evidence: detail,
      detail: 'informational baseline for the position-bias test',
    });
    // Per-width view: a 2-option item and a 3-option item have different chance
    // levels, so position bias has to be judged inside each option width.
    const byWidth = new Map();
    for (const q of qs) {
      const r = resolveAnswer(q, conv.base);
      if (r.status !== 'ok') continue;
      const w = q.choices.length;
      if (!byWidth.has(w)) byWidth.set(w, { n: 0, hist: new Map() });
      const bucket = byWidth.get(w);
      bucket.n++;
      bucket.hist.set(r.index, (bucket.hist.get(r.index) || 0) + 1);
    }
    const widthRows = [];
    // 99.9% critical values of the chi-square distribution, df = width - 1
    const CHI2_999 = { 1: 10.828, 2: 13.816, 3: 16.266, 4: 18.467, 5: 20.515 };
    for (const [w, bucket] of [...byWidth.entries()].sort((a, b) => a[0] - b[0])) {
      const cells = [];
      for (let i = 0; i < w; i++) cells.push(bucket.hist.get(i) || 0);
      const topN = Math.max(...cells);
      const chance = 100 / w;
      const topPct = (topN / bucket.n) * 100;
      const expected = bucket.n / w;
      const chi2 = cells.reduce((s, n) => s + ((n - expected) ** 2) / expected, 0);
      const crit = CHI2_999[w - 1];
      const row = `${w}-option (n=${bucket.n}): ${cells.map((n, i) => `${String.fromCharCode(65 + i)}=${n}`).join(' ')} | top ${topPct.toFixed(0)}% vs chance ${chance.toFixed(0)}% | chi2=${chi2.toFixed(1)}${crit ? ` (99.9% crit ${crit})` : ''}`;
      widthRows.push(row);
      if (crit && bucket.n >= 30 && chi2 > crit) {
        const pos = cells.indexOf(topN);
        const letter = String.fromCharCode(65 + pos);
        findings.push({
          family: 'B', severity: 'major', locale,
          title: `${w}-option answers are not uniformly placed: ${letter} holds ${topPct.toFixed(0)}% vs ${chance.toFixed(0)}% chance (chi2=${chi2.toFixed(1)} > ${crit}, n=${bucket.n})`,
          evidence: row,
          detail: `a learner who always picks ${letter} on ${w}-option items beats chance by ${(topPct - chance).toFixed(0)} points without knowing the content`,
        });
      }
    }
    if (widthRows.length) {
      findings.push({
        family: 'B', severity: 'info', locale,
        title: 'Position distribution per option width',
        evidence: widthRows.join(' || '),
        detail: 'the statistically meaningful view of answer-position bias',
      });
    }
    if (resolved >= 10 && top && top.pct >= 60) {
      findings.push({
        family: 'B', severity: 'major', locale,
        title: `Answer-position bias: ${top.pct.toFixed(0)}% of correct answers sit in position ${String.fromCharCode(65 + top.pos)}`,
        evidence: detail,
        detail: 'a learner who always picks that letter scores far above chance without knowing the content',
      });
    }
    if (empty.length) {
      findings.push({
        family: 'B', severity: 'minor', locale,
        title: `Positions never used as the correct answer: ${empty.map((p) => String.fromCharCode(65 + p)).join(', ')}`,
        evidence: detail,
        detail: 'those options are always decoys, so they can be eliminated for free',
      });
    }
    const optionCounts = new Map();
    for (const q of qs) optionCounts.set(q.choices.length, (optionCounts.get(q.choices.length) || 0) + 1);
    findings.push({
      family: 'B', severity: 'info', locale,
      title: 'Option-count spread',
      evidence: [...optionCounts.entries()].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k} options: ${v}`).join(' | '),
      detail: 'informational; mixed widths are fine as long as the scoring handles them',
    });
  }
  return findings;
}

function checkExplanations(bank, minFeedback) {
  const findings = [];
  for (const locale of LOCALES) {
    const qs = bank[locale].questions;
    const missing = qs.filter((q) => q.feedback === null || q.feedback === undefined || q.feedback === RUNTIME);
    const thin = qs.filter((q) => typeof q.feedback === 'string' && q.feedback.trim() && q.feedback.trim().length < minFeedback);
    if (missing.length) {
      findings.push({
        family: 'C', severity: 'major', locale,
        title: `${missing.length} question(s) with no explanation field`,
        evidence: missing.slice(0, 6).map((q) => `${q.file}#${q.id || '?'}`).join(', ') + (missing.length > 6 ? ` (+${missing.length - 6} more)` : ''),
        detail: 'answering wrongly gives no reason, which is where the learning happens',
      });
    }
    if (thin.length) {
      findings.push({
        family: 'C', severity: 'minor', locale,
        title: `${thin.length} question(s) with a token explanation (<${minFeedback} chars)`,
        evidence: thin.slice(0, 6).map((q) => `${q.file}#${q.id || '?'} "${clip(q.feedback, 40)}"`).join(', '),
        detail: 'explanation exists but does not explain',
      });
    }
    if (!missing.length && !thin.length && qs.length) {
      findings.push({
        family: 'C', severity: 'pass', locale,
        title: `All ${qs.length} questions carry a substantive explanation`,
        evidence: `minimum length ${Math.min(...qs.map((q) => (q.feedback || '').trim().length))} chars`,
        detail: '',
      });
    }
  }
  return findings;
}

function checkParity(bank) {
  const findings = [];
  const byId = { ar: new Map(), en: new Map() };
  for (const locale of LOCALES) {
    for (const q of bank[locale].questions) {
      const key = q.id || `${q.file}:${normText(q.prompt).slice(0, 40)}`;
      if (!byId[locale].has(key)) byId[locale].set(key, q);
    }
  }
  const arIds = byId.ar, enIds = byId.en;
  const missingInAr = [...enIds.keys()].filter((k) => !arIds.has(k));
  const missingInEn = [...arIds.keys()].filter((k) => !enIds.has(k));
  // Per-topic count parity: the unit a learner actually sees is a topic, so compare counts there.
  const byTopic = { ar: new Map(), en: new Map() };
  for (const locale of LOCALES) {
    for (const q of bank[locale].questions) {
      const t = q.topic || '(no topic)';
      byTopic[locale].set(t, (byTopic[locale].get(t) || 0) + 1);
    }
  }
  const topics = [...new Set([...byTopic.ar.keys(), ...byTopic.en.keys()])].sort();
  const gaps = topics
    .map((t) => ({ t, ar: byTopic.ar.get(t) || 0, en: byTopic.en.get(t) || 0 }))
    .filter((r) => r.ar !== r.en);
  if (gaps.length) {
    findings.push({
      family: 'D', severity: 'major', locale: 'both',
      title: `${gaps.length} topic(s) where Arabic and English question counts differ`,
      evidence: gaps.slice(0, 10).map((r) => `${r.t}: ar=${r.ar} en=${r.en}`).join(', ') + (gaps.length > 10 ? ` (+${gaps.length - 10} more)` : ''),
      detail: 'learners in one language get a different amount of practice on the same topic',
    });
  } else if (topics.length) {
    findings.push({
      family: 'D', severity: 'pass', locale: 'both',
      title: `Per-topic count parity holds across all ${topics.length} topics`,
      evidence: topics.slice(0, 8).map((t) => `${t} ${byTopic.ar.get(t) || 0}/${byTopic.en.get(t) || 0}`).join(', ') + (topics.length > 8 ? ` (+${topics.length - 8} more)` : ''),
      detail: '',
    });
  }
  if (missingInAr.length) {
    findings.push({
      family: 'D', severity: 'major', locale: 'ar',
      title: `${missingInAr.length} English question(s) have no Arabic counterpart`,
      evidence: missingInAr.slice(0, 8).join(', ') + (missingInAr.length > 8 ? ` (+${missingInAr.length - 8} more)` : ''),
      detail: 'Arabic learners get a shorter bank than English learners',
    });
  }
  if (missingInEn.length) {
    findings.push({
      family: 'D', severity: 'major', locale: 'en',
      title: `${missingInEn.length} Arabic question(s) have no English counterpart`,
      evidence: missingInEn.slice(0, 8).join(', ') + (missingInEn.length > 8 ? ` (+${missingInEn.length - 8} more)` : ''),
      detail: 'the English bank is behind the Arabic one',
    });
  }
  // per-topic (per file) counts
  const perFile = {};
  for (const locale of LOCALES) {
    perFile[locale] = new Map();
    for (const f of bank[locale].files) perFile[locale].set(f.file, f.questions);
  }
  const fileNames = new Set([...perFile.ar.keys(), ...perFile.en.keys()]);
  for (const file of [...fileNames].sort()) {
    const a = perFile.ar.get(file) || 0, e = perFile.en.get(file) || 0;
    if (a !== e) {
      findings.push({
        family: 'D', severity: a && e ? 'minor' : 'major', locale: a < e ? 'ar' : 'en',
        title: `Count parity gap in ${file}: ar=${a} en=${e}`,
        evidence: `${ORIGINS.ar}/assets/${file} vs ${ORIGINS.en}/assets/${file}`,
        detail: 'the two locales do not offer the same number of questions in this module',
      });
    }
  }
  if (!missingInAr.length && !missingInEn.length && arIds.size) {
    findings.push({
      family: 'D', severity: 'pass', locale: 'both',
      title: `Perfect id-level parity: ${arIds.size} questions in each locale`,
      evidence: 'every question id present in one locale is present in the other',
      detail: '',
    });
  }
  return findings;
}

function checkAnswers(bank) {
  const findings = [];
  for (const locale of LOCALES) {
    const qs = bank[locale].questions;
    const conv = answerConvention(qs);
    const broken = [];
    for (const q of qs) {
      const r = resolveAnswer(q, conv.base);
      if (r.status === 'ok') continue;
      broken.push({ q, r });
    }
    if (broken.length) {
      const byStatus = new Map();
      for (const b of broken) {
        const k = b.r.status;
        if (!byStatus.has(k)) byStatus.set(k, []);
        byStatus.get(k).push(b);
      }
      for (const [status, list] of byStatus) {
        findings.push({
          family: 'E', severity: status === 'out_of_range' || status === 'not_in_options' ? 'critical' : 'major',
          locale,
          title: status === 'out_of_range'
            ? `${list.length} question(s) whose answer index falls outside the options`
            : status === 'not_in_options'
              ? `${list.length} question(s) whose correct answer is not among the options`
              : `${list.length} question(s) with no usable answer field`,
          evidence: list.slice(0, 6).map((b) => `${b.q.file}#${b.q.id || '?'} [${b.r.detail || b.r.status}] "${clip(b.q.prompt, 60)}"`).join(' | '),
          detail: 'the question cannot be scored correctly: a right answer is marked wrong',
        });
      }
    }
    const dupChoices = qs.filter((q) => new Set(q.choices.map(normText)).size !== q.choices.length);
    if (dupChoices.length) {
      findings.push({
        family: 'E', severity: 'major', locale,
        title: `${dupChoices.length} question(s) with repeated option text`,
        evidence: dupChoices.slice(0, 6).map((q) => `${q.file}#${q.id || '?'}`).join(', '),
        detail: 'two identical options make the item ambiguous',
      });
    }
    const tooFew = qs.filter((q) => q.choices.length < 2);
    if (tooFew.length) {
      findings.push({
        family: 'E', severity: 'critical', locale,
        title: `${tooFew.length} question(s) with fewer than two options`,
        evidence: tooFew.slice(0, 6).map((q) => `${q.file}#${q.id || '?'}`).join(', '),
        detail: 'nothing to choose between',
      });
    }
    if (!broken.length && !dupChoices.length && !tooFew.length && qs.length) {
      findings.push({
        family: 'E', severity: 'pass', locale,
        title: `All ${qs.length} questions resolve to an option they actually offer`,
        evidence: `answer convention: ${conv.base}-based (0-based valid ${conv.zeroOk}/${conv.n}, 1-based valid ${conv.oneOk}/${conv.n})`,
        detail: '',
      });
    }
  }
  return findings;
}

// ------------------------------------------------------------------ report

const SEV_RANK = { critical: 0, major: 1, minor: 2, info: 3, pass: 4 };

function run(bank, opts) {
  const findings = [
    ...checkAnswers(bank),
    ...checkExplanations(bank, opts.minFeedback),
    ...checkDuplicates(bank),
    ...checkParity(bank),
    ...checkDistribution(bank),
  ];
  return findings.sort((a, b) => (SEV_RANK[a.severity] - SEV_RANK[b.severity]) || a.family.localeCompare(b.family));
}

function printReport(bank, findings, opts) {
  const line = '='.repeat(78);
  console.log(line);
  console.log('QUESTION-BANK INTEGRITY');
  console.log(opts.live ? `source: live (${ORIGINS.ar} , ${ORIGINS.en})` : `source: local tree ${path.resolve(opts.root)}`);
  console.log(line);
  for (const locale of LOCALES) {
    const d = bank[locale];
    const files = d.files.map((f) => `${f.file}:${f.questions}${f.runtime ? ` (+${f.runtime} runtime)` : ''}`).join(', ');
    console.log(`${locale}: ${d.questions.length} questions from ${d.files.length} module(s)`);
    console.log(`    ${files || '(none)'}`);
    if (d.failures.length) console.log(`    fetch failures: ${d.failures.map((f) => `${f.file} ${f.error}`).join(', ')}`);
  }
  console.log(`\nquestions audited: ${bank.ar.questions.length + bank.en.questions.length}`);
  console.log(`near-duplicate threshold: ${NEAR_DUP_THRESHOLD * 100}% token overlap; token explanation: <${opts.minFeedback} chars\n`);

  const counts = { critical: 0, major: 0, minor: 0 };
  for (const f of findings) if (counts[f.severity] !== undefined) counts[f.severity]++;
  console.log(`summary: ${counts.critical} critical, ${counts.major} major, ${counts.minor} minor\n`);

  const labels = { A: 'duplicates', B: 'option distribution', C: 'explanations', D: 'AR/EN parity', E: 'answer validity' };
  let n = 0;
  for (const f of findings) {
    if (f.severity === 'pass') {
      console.log(`  PASS  [${f.family} ${labels[f.family]}] ${f.locale}: ${f.title}`);
      if (f.evidence) console.log(`        ${f.evidence}`);
      continue;
    }
    n++;
    console.log(`  ${String(n).padStart(2)}. ${f.severity.toUpperCase().padEnd(8)} [${f.family} ${labels[f.family]}] ${f.locale}`);
    console.log(`      ${f.title}`);
    if (f.evidence) console.log(`      evidence: ${f.evidence}`);
    if (f.detail) console.log(`      why: ${f.detail}`);
  }
  console.log('');
}

// ---------------------------------------------------------------- selftest

function selftest() {
  const fixture = `
    const Q=[{id:"a1",topic:"T",prompt:"Which assertion covers the existence of receivables?",choices:["Existence","Cut-off","Rights"],answer:0,feedback:"Existence is the assertion about whether recorded receivables actually exist at the date."},
    {id:"a2",topic:"T",prompt:"Which assertion covers the existence of receivables?",choices:["Existence","Cut-off","Rights"],answer:1,feedback:"Duplicate prompt with a different key."},
    {id:"a3",topic:"T",prompt:"Which assertion covers the existence of the receivables balance?",choices:["Existence","Cut-off","Rights"],answer:0,feedback:"Near duplicate of a1."},
    {id:"a4",topic:"T",prompt:"What is the tolerable misstatement?",choices:["A","B","C"],answer:9,feedback:"Out of range answer."},
    {id:"a5",topic:"T",prompt:"When is a confirmation sent?",choices:["Before year end","At year end","After year end"],answer:"Negative confirmation",feedback:"Answer text is not an option."},
    {id:"a6",topic:"T",prompt:"What does ISA 320 require?",choices:["Materiality","Scope"],answer:0},
    {id:"a7",topic:"T",prompt:"Which evidence is most reliable?",choices:["External","Internal"],answer:0,feedback:"ok"},
    {id:"a8",topic:"T",prompt:"Which evidence is strongest?",choices:["External","Internal"],answer:0,feedback:"Fine."},
    {id:"a9",topic:"T",prompt:"Is a negative confirmation sufficient on its own?",choices:["Yes","yes"],answer:0,feedback:"Repeated option text makes the item ambiguous for the learner, so it cannot be scored reliably."},
    {id:"a10",topic:"T",prompt:"Which procedure addresses the existence of inventory?",choices:["Attendance at the count","Analytical review"],answer:0,feedback:"Attendance at the count observes the inventory that is actually there at the reporting date."},
    {id:"a11",topic:"T",prompt:"What does an unmodified opinion state?",choices:["Fair presentation","Guaranteed accuracy"],answer:0,feedback:"An unmodified opinion speaks to fair presentation, never to a guarantee of accuracy."},
    {id:"a12",topic:"T",prompt:"Which sample size follows a lower tolerable misstatement?",choices:["Larger","Smaller"],answer:0,feedback:"A lower tolerable misstatement needs a larger sample to reach the same confidence level."},
    {id:"a13",topic:"T",prompt:"Which risk does a cut-off test address?",choices:["Completeness","Valuation"],answer:0,feedback:"Cut-off testing checks that transactions are recorded in the correct reporting period."},
    {id:"a14",topic:"T",prompt:"Who appoints the external auditor of a listed company?",choices:["The general assembly","Management"],answer:0,feedback:"The general assembly appoints the external auditor on the recommendation of the audit committee."}];
  `;
  const { found, runtime } = extractQuestions(fixture, 'fixture.js');
  const bank = {
    ar: { locale: 'ar', files: [{ file: 'fixture.js', questions: found.length, runtime: runtime.length }], questions: found.filter((q) => q.id !== 'a10').map((q) => ({ ...q, locale: 'ar' })), runtime: [], failures: [] },
    en: { locale: 'en', files: [{ file: 'fixture.js', questions: found.length, runtime: runtime.length }], questions: found.map((q) => ({ ...q, locale: 'en' })), runtime: [], failures: [] },
  };
  const findings = run(bank, { minFeedback: DEFAULT_MIN_FEEDBACK, live: false });
  const has = (family, sev, re) => findings.some((f) => f.family === family && f.severity === sev && re.test(f.title));
  const checks = [
    ['extracts every question literal', found.length === 14, `found ${found.length}`],
    ['A: flags the identical prompt', has('A', 'major', /Duplicate question/), ''],
    ['A: flags the near duplicate', has('A', 'major', /Near-duplicate/), ''],
    ['B: flags answer-position bias', has('B', 'major', /position bias/), ''],
    ['C: flags the missing explanation', has('C', 'major', /no explanation/), ''],
    ['C: flags the token explanation', has('C', 'minor', /token explanation/), ''],
    ['D: flags the parity gap', has('D', 'major', /counterpart|parity gap/), ''],
    ['E: flags the out-of-range answer', has('E', 'critical', /outside the options/), ''],
    ['E: flags the answer that is not an option', has('E', 'critical', /not among the options/), ''],
    ['E: flags repeated option text', has('E', 'major', /repeated option/), ''],
  ];
  let pass = 0;
  console.log('question-bank checker self-test\n');
  for (const [name, ok, extra] of checks) {
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : ` (${extra})`}`);
    if (ok) pass++;
  }
  console.log(`\n${pass}/${checks.length} self-tests passed`);
  return pass === checks.length;
}

// -------------------------------------------------------------------- main

function parseArgs(argv) {
  const opts = { live: false, json: null, root: process.cwd(), minFeedback: DEFAULT_MIN_FEEDBACK, selftest: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--live') opts.live = true;
    else if (a === '--selftest') opts.selftest = true;
    else if (a === '--json') opts.json = argv[++i];
    else if (a === '--root') opts.root = argv[++i];
    else if (a === '--min-feedback') opts.minFeedback = Number(argv[++i]);
    else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(0); }
  }
  return opts;
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.selftest) process.exit(selftest() ? 0 : 1);

  const bank = {};
  for (const locale of LOCALES) bank[locale] = await loadLocale(locale, opts);

  const total = bank.ar.questions.length + bank.en.questions.length;
  if (!total) {
    console.error('no questions extracted — the bank moved or the shape changed');
    process.exit(2);
  }
  const findings = run(bank, opts);
  printReport(bank, findings, opts);

  if (opts.json) {
    fs.writeFileSync(opts.json, JSON.stringify({
      generatedAt: new Date().toISOString(),
      source: opts.live ? ORIGINS : path.resolve(opts.root),
      counts: { ar: bank.ar.questions.length, en: bank.en.questions.length },
      files: { ar: bank.ar.files, en: bank.en.files },
      runtimeGenerated: { ar: bank.ar.runtime.length, en: bank.en.runtime.length },
      findings,
    }, null, 2));
    console.log(`report written to ${opts.json}`);
  }
  const bad = findings.filter((f) => f.severity === 'critical' || f.severity === 'major' || f.severity === 'minor');
  process.exit(bad.length ? 1 : 0);
})();
