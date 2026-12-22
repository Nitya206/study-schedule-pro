const {open,go,chromium} = require('./walk.cjs')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch()
 try{
 for(const theme of ['dark','light']){
 const page=await open(browser,390,theme)
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await go(page,'more','settings')
 const f11=page.locator('[data-feature=F11]')
 const search=f11.locator('[data-k="search"]')
 await search.fill('subject')
 assert.equal(await f11.locator('.f11-group:visible').count(),1)
 await search.press('Escape')
 assert.equal(await search.inputValue(),'')
 await f11.locator('[data-k="go:subjects"]').click()
 await page.waitForTimeout(300)
 assert.equal(await page.evaluate(()=>document.activeElement.closest('.f11-group')?.dataset.group),'subjects')
 for(const [name,hours] of [['Design',3],['Statistics',7]]){
  await f11.locator('[data-k="add:code"]').fill(name)
  await f11.locator('[data-k="add:hours"]').fill(String(hours))
  await f11.locator('[data-k="add:hours"]').press('Enter')
  await page.waitForTimeout(150)
 }
 assert.equal(await f11.locator('.f11-load i').first().getAttribute('title'),'Design · 3 h')
 assert.equal(await f11.locator('.f11-load i').first().evaluate(el=>getComputedStyle(el).flexGrow),'3')
 assert.equal(await f11.locator('.f11-load i').nth(1).evaluate(el=>getComputedStyle(el).flexGrow),'7')
 await f11.locator('[data-seg-theme=light]').click()
 assert.equal(await page.locator('html').getAttribute('data-mode'),'light')
 await f11.locator('[data-seg-theme=dark]').click()
 assert.equal(await page.locator('html').getAttribute('data-mode'),'dark')
 assert.deepEqual(errors,[])
 console.log(theme,'section jump, search reset, course weighting, live themes passed')
 await page.context().close()
 }
 }finally{await browser.close()}
})()
