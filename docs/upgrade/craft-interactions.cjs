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
 await page.locator('#settingFinder input').fill('subject')
 await page.locator('#settingsJump').selectOption('1')
 assert.equal(await page.locator('#settingFinder input').inputValue(),'')
 await page.waitForTimeout(600)
 assert.equal(await page.evaluate(()=>document.activeElement.closest('.card')?.dataset.preferenceGroup),'1')
 for(const [name,hours] of [['Design',3],['Statistics',7]]){
  await page.locator('#subjectsEditor button[onclick="subjectDraftAdd()"]').click()
  await page.locator('#subjectsEditor input[aria-label="Subject name"]').last().fill(name)
  await page.locator('#subjectsEditor input[type=number]').last().fill(String(hours))
 }
 assert.equal(await page.locator('#courseLoad span').first().getAttribute('title'),'Design · 30% of target hours')
 await page.locator('#tideModes [value=light]').click()
 assert.equal(await page.locator('html').getAttribute('data-mode'),'light')
 await page.locator('#tideModes [value=dark]').click()
 assert.equal(await page.locator('html').getAttribute('data-mode'),'dark')
 assert.deepEqual(errors,[])
 console.log(theme,'section jump, search reset, course weighting, live themes passed')
 await page.context().close()
 }
 }finally{await browser.close()}
})()
