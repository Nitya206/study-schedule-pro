const {ctx,chromium,VID}=require('./lib.cjs')
const fs=require('fs')
const W=+process.argv[2]||1440
const out={}
const where=p=>p.evaluate(()=>document.body.dataset.activeTab+'/'+document.body.dataset.activeSub)
const mod=process.platform==='darwin'?'Control':'Control'
async function task(b,id,fn,opts={}){
 if(process.env.ONLY&&!id.startsWith(process.env.ONLY))return
 const name=id+'-w'+W
 const p=await ctx(b,{width:W,video:true,name,...opts})
 p.reset()
 const t0=Date.now()
 let r={};try{r=await fn(p)||{}}catch(e){r={error:e.message.slice(0,200)}}
 r.clicks=p.n.clicks;r.keys=p.n.keys;r.ms=Date.now()-t0;r.errs=p.errs
 out[id]=r;console.log(id,JSON.stringify(r))
 const v=p.video();await p.context().close();try{await v.saveAs(VID+id+'-w'+W+'.webm')}catch(e){}
 try{fs.rmSync(VID+name,{recursive:true,force:true})}catch{}
}
const poll=async(p,fn,arg,ms=3000)=>{const t=Date.now();await p.waitForFunction(fn,arg,{timeout:ms}).catch(()=>{});return Date.now()-t}
;(async()=>{
fs.mkdirSync(VID,{recursive:true})
const b=await chromium.launch()
await task(b,'T01-start-recommended',async p=>{
 const subj=await p.locator('#v8SuggestedSubject').innerText()
 await p.click('.mainStart')
 const lat=await poll(p,()=>lobdellState.isRunning)
 return {subject:subj,landed:await where(p),running:await p.evaluate(()=>lobdellState.isRunning),runSub:await p.evaluate(()=>lobdellState.subject),latencyMs:lat,minutes:await p.evaluate(()=>Math.round(lobdellState.durations[0]/60))}})
await task(b,'T01b-quick25',async p=>{
 await p.click('.quickStart');await poll(p,()=>lobdellState.isRunning)
 return {landed:await where(p),dur:await p.evaluate(()=>lobdellState.durations.map(x=>x/60).join('/'))}})
await task(b,'T01c-change-subject',async p=>{
 await p.click('text=Change subject');await p.waitForTimeout(250)
 await p.click('#subjectOptions >> text=PHY110');await p.waitForTimeout(250)
 const shown=await p.locator('#v8SuggestedSubject').innerText()
 await p.click('.mainStart');await poll(p,()=>lobdellState.isRunning)
 return {shown,running:await p.evaluate(()=>lobdellState.subject)}})
await task(b,'T02-capture-task-due',async p=>{
 await p.keyboard.press('/')  // desktop; on touch the user taps the field
 if(W===390){p.n.keys--;p.n.clicks++;await p.locator('#v8CaptureInput').focus()}
 await p.keyboard.type('cse205: Finish Unit 2 assignment due fri')
 const pv=await p.locator('#v8CapturePreview').innerText()
 if(W===390){await p.click('.captureLine button:has-text("Run")')}else await p.keyboard.press('Enter')
 await p.waitForTimeout(300)
 const t=await p.evaluate(()=>JSON.parse(localStorage.todosState_v4).todos.map(x=>[x.text,x.subject,x.dueDate,x.priority]))
 const toast=await p.evaluate(()=>[...document.querySelectorAll('.toast')].at(-1)?.innerText.replace(/\n/g,' ')+' btns='+[...document.querySelectorAll('.toast button')].length)
 return {preview:pv,saved:t,toast}})
await task(b,'T03-log-45min',async p=>{
 await p.keyboard.press('/');if(W===390){p.n.keys--;p.n.clicks++;await p.locator('#v8CaptureInput').focus()}
 await p.keyboard.type('logged 45m cse205')
 if(W===390)await p.click('.captureLine button:has-text("Run")');else await p.keyboard.press('Enter')
 await p.waitForTimeout(300)
 const goal=(await p.locator('.goalPanel').innerText()).replace(/\n+/g,' | ')
 const toast=await p.evaluate(()=>[...document.querySelectorAll('.toast')].at(-1)?.innerText.replace(/\n/g,' ')+' btns='+[...document.querySelectorAll('.toast button')].length)
 const rec=(await p.locator('#v8SuggestedReason').innerText())
 return {goal,toast,recStillSays:rec,sessionsKey:await p.evaluate(()=>(JSON.parse(localStorage.studypro_v7_session_history)||[]).length)}})
await task(b,'T04-card-via-capture',async p=>{
 await p.keyboard.press('/');if(W===390){p.n.keys--;p.n.clicks++;await p.locator('#v8CaptureInput').focus()}
 await p.keyboard.type('card cse205 | What is a stack? | LIFO')
 if(W===390)await p.click('.captureLine button:has-text("Run")');else await p.keyboard.press('Enter')
 await p.waitForTimeout(300)
 return {review:(await p.locator('#v8CardReview').innerText()).replace(/\n+/g,' | '),srs:await p.evaluate(()=>JSON.stringify(Object.values(JSON.parse(localStorage.studypro_v7_srs).CSE205).map(c=>[c.front,c.back])))}})
await task(b,'T05a-marks-via-nav',async p=>{
 await p.click('#v8Nav [data-tab=plan]');await p.waitForTimeout(300)
 const vis=await p.locator('#v8SubNav [data-sub=marks]').isVisible()
 await p.click('#v8SubNav [data-sub=marks]');await p.waitForTimeout(300)
 return {landed:await where(p),visibleWithoutScroll:vis}})
await task(b,'T05b-marks-via-palette',async p=>{
 if(W===390)await p.click('#studyCommands');else await p.keyboard.press('Control+k')
 await p.waitForTimeout(200);await p.keyboard.type('marks');await p.keyboard.press('Enter');await p.waitForTimeout(400)
 return {landed:await where(p),paletteOpen:await p.evaluate(()=>document.getElementById('commandOverlay').classList.contains('active'))}})
await task(b,'T05c-marks-via-hub-search',async p=>{
 await p.click('.hn-injected[aria-label=Search]');await p.waitForTimeout(250);await p.keyboard.type('marks')
 await p.keyboard.press('Enter');await p.waitForTimeout(400);const a=await where(p)
 await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForTimeout(500)
 return {afterEnterOnly:a,afterArrowEnter:await where(p),overlayStillOpen:await p.evaluate(()=>document.getElementById('hn-search-overlay').classList.contains('hn-open'))}})
await task(b,'T06-palette-exams',async p=>{
 if(W===390)await p.click('#studyCommands');else await p.keyboard.press('Control+k')
 await p.waitForTimeout(150);const t=Date.now()
 await p.keyboard.type('exams');await p.keyboard.press('Enter');await p.waitForTimeout(400)
 return {landed:await where(p)}})
await task(b,'T06b-palette-exams-by-arrows',async p=>{
 if(W===390)await p.click('#studyCommands');else await p.keyboard.press('Control+k')
 await p.waitForTimeout(150)
 let n=0;for(;n<40;n++){const t=await p.evaluate(()=>document.querySelector('#commandResults .selected .command-item-title')?.textContent);if(/Exams/.test(t))break;await p.keyboard.press('ArrowDown')}
 await p.keyboard.press('Enter');await p.waitForTimeout(300);return {arrowsNeeded:n,landed:await where(p)}})
await task(b,'T07-hide-reorder-section',async p=>{
 await p.click('#v8Nav [data-tab=plan]');await p.click('#v8SubNav [data-sub=exams]');await p.waitForTimeout(250)
 await p.click('#arrangeSections');await p.waitForTimeout(250)
 await p.click('#v8NavTools button[title="Move left"]');await p.waitForTimeout(250)
 const order1=await p.evaluate(()=>[...document.querySelectorAll('#v8SubNav button')].map(e=>e.dataset.sub).join())
 await p.click('#arrangeSections');await p.waitForTimeout(250)
 await p.click('#v8NavTools button.off');await p.waitForTimeout(500)
 const order2=await p.evaluate(()=>[...document.querySelectorAll('#v8SubNav button')].map(e=>e.dataset.sub+(e.classList.contains('v8-sub-off')?'(off)':'')).join())
 const toast=await p.evaluate(()=>[...document.querySelectorAll('.toast')].at(-1)?.innerText.replace(/\n/g,' ')+' btns='+[...document.querySelectorAll('.toast button')].map(b=>b.innerText)) 
 const prefs=await p.evaluate(()=>localStorage.v8_nav_prefs)
 // re-enable
 let dlg=null;p.on('dialog',async d=>{dlg=d.type()+': '+d.message();await d.accept()})
 await p.click('#v8SubNav [data-sub=exams]');await p.waitForTimeout(500)
 return {order1,order2,toast,prefs,reenableDialog:dlg,prefsAfter:await p.evaluate(()=>localStorage.v8_nav_prefs)}})
await task(b,'T08-reload-last-view',async p=>{
 await p.click('#v8Nav [data-tab=plan]');await p.click('#v8SubNav [data-sub=marks]');await p.waitForTimeout(300)
 const before=await where(p)
 await p.reload();const t=Date.now();await poll(p,()=>document.body.dataset.activeSub==='marks');await p.waitForTimeout(500)
 const after=await where(p)
 await p.click('#v8Nav [data-tab=today]');await p.waitForTimeout(200)
 await p.click('#v8Nav [data-tab=review]');await p.waitForTimeout(200);const rv=await where(p)
 await p.reload();await p.waitForTimeout(800)
 return {before,after,reviewTabThenReload:rv,afterReviewReload:await where(p),keys:await p.evaluate(()=>JSON.stringify({tab:localStorage.v8_last_tab,plan:localStorage.v8_last_sub_plan,review:localStorage.v8_last_sub_review}))}},)
await b.close()
fs.writeFileSync(__dirname+'/../tasks-w'+W+(process.env.ONLY||'')+'.json',JSON.stringify(out,null,1))
})()
