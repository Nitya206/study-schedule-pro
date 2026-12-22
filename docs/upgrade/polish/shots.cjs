// Before and after crops for the micro polish pass.
// node polish/shots.cjs <out-dir>. STUDY_FILE picks the build.
// Writes <out>/screens/<page>-<width>-<theme>.jpg (full page) and <out>/parts/<kind>-<theme>.jpg (2x contact sheets cropped from the real app).
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process')
const { seeded, visit, pages, chromium } = require('./seed.cjs')
const out = path.resolve(process.argv[2] || 'polish/shots')
const widths = (process.env.WIDTHS || '390,820,1440').split(',').map(Number)
const parts = {
  'button-primary': '.fx-btn.primary,.st-btn.primary', 'button-default': '.fx-btn:not(.primary):not(.quiet):not(.only),.st-btn:not(.primary)',
  'button-quiet': '.fx-btn.quiet:not(.only)', 'button-icon': '.fx-btn.only,.st-close', segment: '.fx-seg', field: '.fx-input,.st-field input,.st-field select,.st-field textarea',
  chip: '.st-fact,.st-chip,.fx-chip,.f01-chip,.f03-reason,.f05-offer,.f05-bump,.f06-chip,.f07-chip', badge: '.fx-badge', row: '.fx-row', 'panel-header': '.fx-panel>header',
  checkbox: '[data-feature] input[type=checkbox]', meter: '.fx-meter', dial: '.fx-dial', empty: '.fx-empty', stat: '.fx-stat', link: '.st-link,.f06-link,.f05-link,.f05-need.link'
}
for (const d of ['screens', 'parts', 'tmp']) fs.mkdirSync(path.join(out, d), { recursive: true })
;(async () => {
  const browser = await chromium.launch()
  try {
    for (const width of widths) await Promise.all(['dark', 'light'].map(async theme => {
      const page = await seeded(browser, width, theme)
      for (const name of Object.keys(pages)) {
        try {
          await visit(page, name)
          await page.screenshot({ path: path.join(out, 'screens', `${name}-${width}-${theme}.jpg`), fullPage: true, quality: 78, type: 'jpeg', animations: 'disabled' })
        } catch (e) { console.log('SKIP', name, width, theme, e.message.split('\n')[0]) }
      }
      try {
        await visit(page, 'exams')
        await page.evaluate(() => { Study.ui.form({ title: 'Add an exam', body: 'Every field kind the app uses.', fields: [{ name: 'a', label: 'Name', required: true }, { name: 'b', label: 'Date', type: 'date' }, { name: 'c', label: 'Time', type: 'time' }, { name: 'd', label: 'Minutes', type: 'number', hint: 'From 5 to 240' }, { name: 'f', label: 'Remind me', type: 'checkbox' }, { name: 'g', label: 'Notes', type: 'textarea' }] }) })
        await page.clock.runFor(400)
        await page.locator('dialog[open] .st-btn.primary').click(); await page.clock.runFor(300)
        await page.screenshot({ path: path.join(out, 'screens', `form-${width}-${theme}.jpg`), quality: 78, type: 'jpeg', animations: 'disabled' })
        await page.keyboard.press('Escape'); await page.clock.runFor(400)
        await page.evaluate(() => { Study.ui.confirm({ title: 'Delete this exam?', body: 'Its topics and links go too. You can undo this.', action: 'Delete exam', danger: true }) })
        await page.clock.runFor(400)
        await page.screenshot({ path: path.join(out, 'screens', `confirm-${width}-${theme}.jpg`), quality: 78, type: 'jpeg', animations: 'disabled' })
        await page.keyboard.press('Escape'); await page.clock.runFor(400)
        await page.evaluate(() => { const a = document.querySelector('[data-feature="F05"] .fx-btn'); Study.ui.menu(a, [{ label: 'Edit', run() {} }, { label: 'Move to tomorrow', detail: 'Keeps its topics', run() {} }, { label: 'Delete', danger: true, run() {} }]) })
        await page.clock.runFor(400)
        await page.screenshot({ path: path.join(out, 'screens', `menu-${width}-${theme}.jpg`), quality: 78, type: 'jpeg', animations: 'disabled' })
        await page.keyboard.press('Escape')
      } catch (e) { console.log('SKIP overlays', width, theme, e.message.split('\n')[0]) }
      await page.context().close()
    }))
    // Contact sheets: up to 14 distinct-looking instances per kind, cropped at 2x from 1440 and 390.
    for (const theme of ['dark', 'light']) {
      const crops = {}
      for (const width of [1440, 390]) {
        const page = await seeded(browser, width, theme, 'full', 2)
        for (const name of Object.keys(pages)) {
          await visit(page, name).catch(() => 0)
          for (const [kind, q] of Object.entries(parts)) {
            crops[kind] ||= { seen: new Set(), files: [] }
            const els = await page.locator(q).filter({ visible: true }).all()
            for (const el of els.slice(0, 40)) {
              if (crops[kind].files.length >= 14) break
              const key = await el.evaluate(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.className.baseVal ?? e.className, Math.round(r.height), s.borderRadius, s.fontSize, s.paddingLeft].join('|') }).catch(() => null)
              if (!key || crops[kind].seen.has(key + width)) continue
              crops[kind].seen.add(key + width)
              const file = path.join(out, 'tmp', `${kind}-${theme}-${crops[kind].files.length}.png`)
              const ok = await el.screenshot({ path: file, timeout: 1500, animations: 'disabled' }).then(() => true).catch(() => false)
              if (ok) crops[kind].files.push({ file, label: name + ' ' + width })
            }
          }
        }
        await page.context().close()
      }
      for (const [kind, { files }] of Object.entries(crops)) {
        if (!files.length) continue
        const args = ['-background', theme === 'dark' ? '#10141b' : '#f3f4f2', '-fill', theme === 'dark' ? '#b3bfcb' : '#506268', '-pointsize', '18']
        for (const f of files) args.push('-label', f.label, f.file)
        args.push('-tile', '2x', '-geometry', '+16+16', '-quality', '80', path.join(out, 'parts', `${kind}-${theme}.jpg`))
        try { execFileSync('montage', args) } catch (e) { console.log('montage', kind, e.message.split('\n')[0]) }
      }
    }
  } finally { await browser.close(); fs.rmSync(path.join(out, 'tmp'), { recursive: true, force: true }) }
  console.log('done', out)
})()
