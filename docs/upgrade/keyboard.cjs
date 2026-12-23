const assert = require('node:assert/strict')
const { chromium, open } = require('./walk.cjs')

async function verify(browser, width, theme) {
  const page = await open(browser, width, theme)
  try {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const activeId = () => page.evaluate(() => document.activeElement.id)
    const focused = selector => page.locator(selector).evaluate(el => el === document.activeElement)
    await page.keyboard.press('Control+k')
    await page.locator('#commandOverlay.active').waitFor()
    assert.equal(await activeId(), 'commandInput')
    await page.waitForTimeout(140)
    assert.equal(await page.locator('#hn-search-overlay.hn-open').count(), 0, 'Hub must stay closed')
    assert.equal(await activeId(), 'commandInput')
    await page.keyboard.type('attendance')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.body.dataset.activeSub === 'attendance')
    assert.equal(await page.locator('#commandOverlay.active').count(), 0)
    assert.equal(await page.locator('#hn-search-overlay.hn-open').count(), 0)
    assert.ok(await focused('#v8Nav .active'), 'Study selection should return focus to its active nav')

    const hubSearch = page.getByRole('button', { name: 'Search all apps', exact: true })
    await hubSearch.click()
    await page.locator('#hn-search-overlay.hn-open').waitFor()
    await page.waitForFunction(() => document.activeElement.id === 'hn-s-input')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#hn-search-overlay.hn-open').count(), 0)
    assert.ok(await hubSearch.evaluate(el => el === document.activeElement), 'Hub close must return focus to Search')

    await page.keyboard.press('/')
    await page.waitForFunction(() => document.activeElement.id === 'v8CaptureInput')
    await page.keyboard.type('todo: Keyboard regression check')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => todos.some(task => task.task === 'Keyboard regression check'))
    assert.deepEqual(errors, [])
    console.log(`PASS ${width}px ${theme}: Study Ctrl+K, Hub Escape, focus restoration and subsequent keyboard capture`)
  } finally {
    await page.context().close()
  }
}

;(async () => {
  const browser = await chromium.launch()
  try {
    for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
      await verify(browser, width, theme)
    }
  } finally {
    await browser.close()
  }
})().catch(error => {
  console.error(error)
  process.exitCode = 1
})
