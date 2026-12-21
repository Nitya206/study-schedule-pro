const {open,go,chromium}=require('../../../walk.cjs')
;(async()=>{
const b=await chromium.launch()
for(const th of ['dark','light']){
const p=await open(b,390,th)
p.on('dialog',d=>d.accept('T1'))
await p.locator('#v8Nav [data-tab=plan]').click();await p.locator('#v8SubNav [data-sub=marks]').click()
await p.click('text=+ Semester');await p.click('#marksModeBtn')
const sid=await p.evaluate(()=>marksState.semesters[0].id)
await p.locator('#newSubjName-'+sid).fill('CSE205: Data Structures');await p.locator('#newSubjCredits-'+sid).fill('4');await p.click('button[onclick="addSubject('+sid+')"]');await p.waitForTimeout(200)
const m=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:innerWidth,tbl:[...document.querySelectorAll('#marksSemesterList table')].map(t=>t.scrollWidth+'/'+t.parentElement.clientWidth),tiny:[...document.querySelectorAll('#marksSemesterList input,#marksSemesterList select,#marksSemesterList button')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.height<32||r.width<32)}).length}))
console.log(th,JSON.stringify(m))
if(th==='dark')await p.screenshot({path:'rework/audit/scripts/f07_390.png'})
await p.context().close()}
await b.close()})()
