const {open,chromium}=require('./walk.cjs'),assert=require('node:assert/strict'),os=require('node:os'),path=require('node:path'),fs=require('node:fs')
const shots=process.env.SHOTS||path.join(os.tmpdir(),'study-checks','focus')
fs.mkdirSync(shots,{recursive:true})
;(async()=>{
 const b=await chromium.launch()
 try{
 for(const [w,theme] of [[390,'dark'],[1440,'light'],[390,'light'],[820,'dark']]){
 const p=await open(b,w,theme)
 p.setDefaultTimeout(4500)
 const errs=[];p.on('pageerror',e=>errs.push(e.message))
 const hasF01=await p.evaluate(()=>Study.replaced.has('F01'))
 await p.click(hasF01?'[data-feature=F01] [data-do=start]':'.quickStart')
 if(hasF01)await p.click('[data-feature=F01] [data-do=focus]')
 else await p.getByRole('button',{name:'Focus view'}).click()
 const sel=hasF01?'#f04Focus [data-f04-out="clock"]':'#fmBigTime'
 const clock=p.locator(sel)
 await p.waitForFunction(s=>/\d{2}:\d{2}/.test((document.querySelector(s)?.textContent)||''),sel)
 await p.click(hasF01?'#f04Focus [data-f04-do=toggle]':'#fmLobdellPauseBtn')
 await p.waitForTimeout(250)
 const t=await clock.textContent()
 await p.screenshot({path:path.join(shots,theme+'-'+w+'-focus.png')})
 await p.waitForTimeout(1200)
 assert.equal(await clock.textContent(),t)
 await p.click(hasF01?'#f04Focus [data-f04-do=toggle]':'#fmLobdellResumeBtn')
 await p.keyboard.press('Escape')
 await p.waitForFunction(()=>!document.body.classList.contains('focus-mode-active'))
 assert.ok(await p.evaluate(()=>Study.session.current().state==='running'))
 assert.deepEqual(errs,[])
 console.log(w,theme,'focus tick, pause, resume and exit PASS')
 await p.context().close()
 }
 }finally{await b.close()}
})()
