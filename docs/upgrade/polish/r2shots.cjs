// Round 2 before/after crops. STUDY_FILE picks the build; OUT names the folder.
const { seeded, visit, chromium } = require('./seed.cjs');
const path = require('path'), fs = require('fs');
const out = process.env.OUT; fs.mkdirSync(out, { recursive: true });
const shots = [
  ['today-390', 390, 'full', 'today', null],
  ['tasks-1440', 1440, 'full', 'todos', null],
  ['logs-390', 390, 'full', 'logs', '.f10-note, [data-note]'],
  ['analytics-empty-1440', 1440, 'empty', 'analytics', null],
  ['exams-1440', 1440, 'full', 'exams', null],
];
(async () => {
  const browser = await chromium.launch();
  for (const [name, w, v, view, focus] of shots) {
    const page = await seeded(browser, w, 'dark', v, 2);
    await visit(page, view);
    if (focus) { const el = page.locator(focus).first(); if (await el.count()) { await el.scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, -160)); } }
    await page.clock.runFor(400);
    await page.screenshot({ path: path.join(out, name + '.png'), animations: 'disabled' });
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
