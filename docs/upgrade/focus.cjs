const {open,chromium}=require('./walk.cjs'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch()
 try{
 for(const [w,theme] of [[390,'dark'],[1440,'light'],[390,'light'],[820,'dark']]){
 const p=await open(b,w,theme)
 p.setDefaultTimeout(4500)
 const errs=[];p.on('pageerror',e=>errs.push(e.message))
 await p.click('.quickStart')
 await p.getByRole('button',{name:'Focus view'}).click()
 await p.waitForFunction(()=>document.getElementById('fmBigTime').textContent.startsWith('24:'))
 await p.click('#fmLobdellPauseBtn')
 await p.waitForTimeout(250)
 const t=await p.locator('#fmBigTime').textContent()
 await p.screenshot({path:'future/screens/'+theme+'-'+w+'-focus.png'})
 await p.waitForTimeout(1200)
 assert.equal(await p.locator('#fmBigTime').textContent(),t)
 await p.click('#fmLobdellResumeBtn')
 await p.click('.focus-exit')
 assert.ok(await p.locator('#lobdellPauseBtn').isVisible())
 assert.deepEqual(errs,[])
 console.log(w,theme,'focus tick, pause, resume and exit PASS')
 await p.context().close()
 }
 }finally{await b.close()}
})()
