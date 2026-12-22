const {chromium}=require('./walk.cjs')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch()
 try {
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',r=>r.request().url().startsWith('file:')?r.continue():r.abort())
 await p.goto(pathToFileURL(require('node:path').resolve(process.argv[2]||process.env.STUDY_FILE||'../../outputs/Study-Schedule-Pro.html')).href)
 p.setDefaultTimeout(4500)
 await p.fill('#v8CaptureInput','todo: Test local persistence')
 await p.press('#v8CaptureInput','Enter')
 await p.waitForFunction(()=>todos.some(x=>x.task==='Test local persistence'))
 await p.reload()
 await p.locator('#v8Nav [data-tab=plan]').click()
 await p.locator('#v8SubNav [data-sub=todos]').click()
 await p.locator('[data-list="all"]').click()
 await p.locator('.f03-row .title',{hasText:'Test local persistence'}).waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS local file launch, capture, persistent reload and navigation')
 }finally{await browser.close()}
})()
