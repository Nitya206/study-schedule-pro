const {open, chromium, url} = require('./walk.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const dir = path.join(__dirname, 'refinement', 'focus');
const sizes = [[390, 844], [474, 700], [820, 960], [1440, 960]];

async function checkControlsFit(page, ids) {
  for (const id of ids) {
    const box = await page.locator(id).boundingBox();
    assert.ok(box, id + ' is visible');
    const viewport = page.viewportSize();
    assert.ok(box.x >= -1 && box.x + box.width <= viewport.width + 1,
      id + ' fits horizontally');
  }
}

async function newPage(browser, width, height, theme, record = false) {
  if (!record) {
    const page = await open(browser, width, theme);
    await page.setViewportSize({width, height});
    return page;
  }
  const context = await browser.newContext({
    viewport: {width, height},
    colorScheme: theme,
    serviceWorkers: 'block',
    recordVideo: {dir, size: {width, height}},
  });
  await context.route('**/*', route => route.request().url().startsWith('http://127.0.0.1:8472/')
    ? route.continue() : route.abort());
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForTimeout(750);
  return page;
}

async function shot(page, prefix, state) {
  await page.screenshot({path: path.join(dir, prefix + '-' + state + '.png'), animations: 'disabled'});
}

async function openFocus(page) {
  // The shortcut should be available outside inputs.
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('f');
  await page.locator('#focusOverlay.active').waitFor();
}

async function idleToRunning(browser, width, height, theme) {
  const record = width === 474 && theme === 'dark';
  const page = await newPage(browser, width, height, theme, record);
  const video = page.video();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5500);
  const prefix = theme + '-' + width;
  try {
    assert.equal(await page.evaluate(() => lobdellState.isRunning), false);
    await openFocus(page);
    await page.locator('#focusBegin').waitFor({state: 'visible'});
    await checkControlsFit(page, ['#focusBegin', '.focus-exit']);
    await shot(page, prefix, 'idle');

    await page.locator('#focusBegin').click();
    await page.locator('#fmLobdellPauseBtn').waitFor({state: 'visible'});
    assert.equal(await page.evaluate(() => lobdellState.isRunning), true);
    const start = await page.evaluate(() => lobdellState.timeRemaining);
    assert.ok(start > 0, 'configured session has a positive duration');
    await page.waitForFunction(initial => lobdellState.timeRemaining < initial, start);
    await page.waitForFunction(() => /^\d{2,}:\d{2}$/.test(document.getElementById('fmBigTime').textContent.trim()));
    await checkControlsFit(page, ['#fmLobdellPauseBtn', '#fmLobdellStopBtn', '.focus-exit']);
    await shot(page, prefix, 'running');

    await page.locator('#fmLobdellPauseBtn').click();
    await page.locator('#fmLobdellResumeBtn').waitFor({state: 'visible'});
    await page.waitForFunction(() => lobdellState.isPaused);
    const paused = await page.evaluate(() => lobdellState.timeRemaining);
    await page.waitForTimeout(250);
    const label = await page.locator('#fmBigTime').innerText();
    await shot(page, prefix, 'paused');
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => lobdellState.timeRemaining), paused);
    assert.equal(await page.locator('#fmBigTime').innerText(), label);
    await page.locator('#fmLobdellResumeBtn').click();
    await page.waitForFunction(() => lobdellState.isRunning && !lobdellState.isPaused);

    await page.keyboard.press('Escape');
    await page.locator('#focusOverlay').waitFor({state: 'hidden'});
    assert.equal(await page.evaluate(() => lobdellState.isRunning && !lobdellState.isPaused), true);
    await page.waitForFunction(initial => lobdellState.timeRemaining < initial, paused);
    assert.deepEqual(errors, []);
    console.log(prefix, 'idle, start, tick, pause, resume, Escape and background continuation PASS');
  } finally {
    await page.context().close();
    if (record && video) await video.saveAs(path.join(dir, 'dark-474-focus.webm'));
  }
}

async function taskLinked(browser, theme) {
  const page = await newPage(browser, 474, 700, theme);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5500);
  try {
    await page.locator('#v8CaptureInput').fill('todo: Review cell structure');
    await page.locator('#v8CaptureInput').press('Enter');
    await page.waitForFunction(() => todos.some(task => task.task === 'Review cell structure'));
    await openFocus(page);
    await page.selectOption('#sceneTask',{label:'Review cell structure'});await page.click('#moreCycles');
    const picker = page.locator('#fmCyclePicker');
    await picker.waitFor({state: 'visible'});
    assert.match(await page.locator('#fmCycleTaskName').innerText(), /Review cell structure/);
    await picker.locator('button[onclick="fmStartCycle(\'lobdell\')"]').click();
    await page.locator('#fmLobdellPauseBtn').waitFor({state: 'visible'});
    await page.waitForFunction(() => lobdellState.isRunning &&
      todos.some(task => task.id === activeTimerId && task.task === 'Review cell structure'));
    assert.match(await page.locator('#focusTimerTask').innerText(), /Review cell structure/);
    await page.locator('#focusTodoStopBtn').waitFor({state: 'visible'});
    await shot(page, theme + '-474', 'task-linked');
    await page.locator('#fmLobdellPauseBtn').click();
    await page.waitForFunction(() => lobdellState.isPaused && isPaused);
    await page.locator('#fmLobdellResumeBtn').click();
    await page.waitForFunction(() => !lobdellState.isPaused && !isPaused);
    assert.deepEqual(errors, []);
    console.log(theme + '-474', 'task-linked cycle, shared pause and resume PASS');
  } finally {
    await page.context().close();
  }
}

(async () => {
  await fs.mkdir(dir, {recursive: true});
  const browser = await chromium.launch();
  try {
    for (const theme of ['dark', 'light']) {
      for (const [width, height] of sizes) await idleToRunning(browser, width, height, theme);
      await taskLinked(browser, theme);
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
