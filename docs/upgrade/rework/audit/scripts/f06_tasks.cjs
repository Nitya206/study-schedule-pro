const w=require('../../../walk.cjs'),fs=require('fs')
const width=+process.argv[2]||1440
const vd=__dirname+'/../video/F06/'+width
;(async()=>{const b=await w.chromium.launch();const p=await w.open(b,width,'dark',vd);
const dl=[];p.on('dialog',d=>{dl.push(d.type()+':'+d.message().slice(0,60));d.accept(d.defaultValue()||'')})
let t0
const T=async(n,f)=>{t0=Date.now();await f();console.log('TASK',n,'ms',Date.now()-t0)}
await w.go(p,'plan','attendance')
const courses=[['CSE205: Data Structures',15,18,75],['MTH166: Differential Equations',20,24,75],['PHY110: Physics',14,20,75],['CSE121: Programming in C',22,25,75]]
await T('add4',async()=>{for(const [n,a,t,g] of courses){
 await p.fill('#subjectName',n);await p.fill('#presentCount',''+a);await p.fill('#totalCount',''+t);await p.fill('#goalPercent',''+g)
 await p.click('.track-btn');await p.waitForTimeout(150)}})
console.log('subjects',await p.evaluate(()=>attendanceState.subjects.map(s=>[s.name,s.present,s.total,s.goal])))
await p.screenshot({path:__dirname+'/f06-'+width+'-after-add.png',fullPage:false})
// timetable editor
await p.click('[onclick="ttToggleEditor()"]');await p.waitForTimeout(200)
console.log('editor',(await p.locator('.tt-grid').innerText()).slice(0,300))
const sel=await p.locator('.tt-add select').count();console.log('selects',sel)
await p.screenshot({path:__dirname+'/f06-'+width+'-editor.png'})
const today=new Date().getDay(),yest=(today+6)%7
const optIdx=async(day,i)=>{await p.locator('.tt-add select').nth(day).selectOption({index:i+1});await p.waitForTimeout(80)}
await T('tt-setup-today4+yest2',async()=>{for(let i=0;i<4;i++)await optIdx(today,i);for(let i=0;i<2;i++)await optIdx(yest,i)})
console.log('tt',JSON.stringify(await p.evaluate(()=>attendanceState.timetable)))
await p.click('[onclick="ttToggleEditor()"]');await p.waitForTimeout(150)
await p.screenshot({path:__dirname+'/f06-'+width+'-today.png'})
console.log('today body',(await p.locator('#attendanceCheckIn').innerText()).slice(0,300))
// yesterday: mark all present
await p.click('[aria-label="Previous day"]');await p.click('[onclick="ttMarkDay(true)"]');await p.waitForTimeout(150)
await p.click('.tt-nav-today').catch(()=>{});await p.waitForTimeout(150)
// mark today: PHY110 and MTH166 missed
await T('mark-today-mixed',async()=>{await p.click('[onclick="ttStartPick()"]');await p.waitForTimeout(100)
 const rows=p.locator('.tt-row');console.log('rows',await rows.count())
 await rows.nth(1).locator('button.a').click();await rows.nth(2).locator('button.a').click()
 await p.click('[onclick="ttMarkDay(false)"]');await p.waitForTimeout(200)})
await p.screenshot({path:__dirname+'/f06-'+width+'-today-marked.png'})
console.log('after today',await p.evaluate(()=>attendanceState.subjects.map(s=>[s.name,s.currentPresent,s.currentTotal])))
// fix yesterday
await T('fix-yesterday',async()=>{await p.click('[aria-label="Previous day"]');await p.waitForTimeout(100)
 await p.locator('.tt-pill-btn').nth(0).click();await p.waitForTimeout(100)
 await p.locator('.tt-edit .a').click();await p.waitForTimeout(150)})
console.log('after fix',await p.evaluate(()=>attendanceState.subjects.map(s=>[s.name,s.currentPresent,s.currentTotal])))
await p.screenshot({path:__dirname+'/f06-'+width+'-fixed.png'})
await p.click('.tt-nav-today').catch(()=>{})
// skip PHY110
const phy=await p.evaluate(()=>attendanceState.subjects.find(s=>s.name.startsWith('PHY')).id)
console.log('card text before future',(await p.locator('#att-subj-'+phy).innerText()).replace(/\n+/g,' | ').slice(0,900))
await T('phy-skip-add-future',async()=>{await p.locator('#att-subj-'+phy).scrollIntoViewIfNeeded();await p.locator('#att-subj-'+phy+' [onclick^="addFutureClasses"]').first().click();await p.waitForTimeout(250)})
console.log('card after',(await p.locator('#att-subj-'+phy).innerText()).replace(/\n+/g,' | ').slice(0,1200))
await p.locator('#att-subj-'+phy).scrollIntoViewIfNeeded();await p.screenshot({path:__dirname+'/f06-'+width+'-phy.png'})
console.log('buttons in card',await p.evaluate(id=>[...document.querySelectorAll('#att-subj-'+id+' button,#att-subj-'+id+' input,#att-subj-'+id+' select')].map(e=>(e.getAttribute('onclick')||e.className)+' '+(e.innerText||'').trim().slice(0,20)),phy))
console.log('contenteditable/dblclick editable?',await p.evaluate(id=>document.querySelectorAll('#att-subj-'+id+' [contenteditable],#att-subj-'+id+' input').length,phy))
console.log('DIALOGS',dl)
// Today tab / F02 link
await w.go(p,'today','today');console.log('today tab attendance mention',/attend/i.test(await p.locator('body').innerText()))
console.log('schedule tt keys',await p.evaluate(()=>Object.keys(JSON.parse(localStorage.scheduleState_v4||'{}'))))
await p.context().close();await b.close()})()
