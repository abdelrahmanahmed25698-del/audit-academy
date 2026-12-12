'use strict';
const { chromium } = require('/opt/appjet/browser/node_modules/playwright');
const CHROME = '/opt/appjet/browser-binaries/chromium-1234/chrome-linux64/chrome';

const painted = `(el) => {
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return r.width > 1 && r.height > 1 && cs.display !== 'none' && cs.visibility !== 'hidden'
    && (el.innerText || '').trim().length > 0;
}`;

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const report = {};

  // 1. What is inside a reference quiz question, and is the answer painted in print?
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('https://auditdose-en.pages.dev/reference/', { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(700);
    await page.emulateMedia({ media: 'print' });
    report.referenceQuiz = await page.evaluate(`(() => {
      const painted = ${painted};
      const q = document.querySelector('div.q');
      const html = q ? q.outerHTML.replace(/\\s+/g, ' ').slice(0, 1400) : null;
      const answerish = [...document.querySelectorAll('div.q *')]
        .filter(el => /ans|expl|feedback|solution|reveal/i.test(el.className || '') || el.hasAttribute('hidden'))
        .slice(0, 6)
        .map(el => ({ tag: el.tagName.toLowerCase(), cls: el.className, hidden: el.hasAttribute('hidden'),
          display: getComputedStyle(el).display, painted: painted(el), text: (el.innerText || '').slice(0, 60) }));
      const correctOn = [...document.querySelectorAll('[data-correct]')].slice(0, 2)
        .map(el => ({ tag: el.tagName.toLowerCase(), cls: el.className, text: (el.innerText || '').replace(/\\s+/g, ' ').slice(0, 80) }));
      const buttons = [...document.querySelectorAll('div.quiz button')].filter(painted).length;
      return { html, answerish, correctOn, quizButtonsPrinted: buttons,
        detailsOpen: [...document.querySelectorAll('details')].filter(d => d.open).length };
    })()`);
    await page.close();
  }

  // 2. Learn practice mode: is the feedback box painted before answering, and after?
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('https://auditdose-en.pages.dev/learn/', { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(700);
    await page.click('[data-mode="practice"]');
    await page.waitForTimeout(500);
    await page.emulateMedia({ media: 'print' });
    const before = await page.evaluate(`(() => {
      const painted = ${painted};
      const fb = [...document.querySelectorAll('.feedback-box, [class*=feedback]')];
      return { feedbackCount: fb.length, painted: fb.filter(painted).map(e => (e.innerText || '').slice(0, 80)) };
    })()`);
    await page.emulateMedia({ media: 'screen' });
    const check = await page.$('#lesson-check, .practice-check, [data-check]');
    let after = null;
    if (check) {
      await check.click();
      await page.waitForTimeout(400);
      await page.emulateMedia({ media: 'print' });
      after = await page.evaluate(`(() => {
        const painted = ${painted};
        const fb = [...document.querySelectorAll('.feedback-box, [class*=feedback]')];
        return fb.filter(painted).map(e => ({ cls: e.className, text: (e.innerText || '').slice(0, 100) }));
      })()`);
    }
    report.learnPractice = { before, hasCheckButton: !!check, after };
    await page.close();
  }

  // 3. Item exam: are closed item bodies painted in print? Is any open one an answer?
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('https://auditdose-en.pages.dev/itemexam/', { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(700);
    await page.emulateMedia({ media: 'print' });
    report.itemExam = await page.evaluate(`(() => {
      const painted = ${painted};
      const cards = [...document.querySelectorAll('details.ix-card')];
      const open = cards.filter(c => c.open);
      const bodies = [...document.querySelectorAll('.ix-body')];
      return {
        cards: cards.length, openCards: open.length,
        openTitles: open.slice(0, 3).map(c => (c.querySelector('summary') || {}).innerText || '').slice(0, 60),
        paintedBodies: bodies.filter(painted).length,
        paintedSamples: bodies.filter(painted).slice(0, 3).map(b => (b.innerText || '').replace(/\\s+/g, ' ').slice(0, 90))
      };
    })()`);
    await page.close();
  }

  // 4. The Arabic dir="ltr" island that holds Arabic text.
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto('https://auditdose.pages.dev/reference/', { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(700);
    await page.emulateMedia({ media: 'print' });
    report.arLtr = await page.evaluate(`(() => {
      const painted = ${painted};
      return [...document.querySelectorAll('[dir="ltr"]')].filter(painted)
        .filter(el => /[\\u0600-\\u06FF]/.test(el.innerText || ''))
        .slice(0, 3).map(el => ({ tag: el.tagName.toLowerCase(), cls: el.className,
          parent: el.parentElement ? el.parentElement.className : null,
          html: el.outerHTML.replace(/\\s+/g, ' ').slice(0, 300) }));
    })()`);
    await page.close();
  }

  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})();
