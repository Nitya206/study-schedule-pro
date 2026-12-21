const {open,go,chromium}=require('../../../walk.cjs')
const W=+process.argv[2]||1440
;(async()=>{
const b=await chromium.launch()
const p=await open(b,W,'dark','rework/audit/video/F07/raw')
const T={clicks:0,keys:0}
const dialogs=[];p.on('dialog',async d=>{dialogs.push(d.type()+':'+d.message().slice(0,60));T.keys+=7;await d.accept(d.type()==='prompt'?'Term 3':undefined)})
const click=async(sel)=>{await p.locator(sel).first().click();T.clicks++}
const fill=async(sel,v)=>{await p.locator(sel).first().click();T.clicks++;await p.locator(sel).first().fill(v);await p.keyboard.press('Tab');T.keys+=String(v).length+1;await p.waitForTimeout(80)}
const mark=(n)=>console.log(n,JSON.stringify(T),dialogs.join('|'))
const row=async(i)=>(await p.locator('#marksSemesterList tr').nth(i).innerText()).replace(/\s+/g,' ').slice(0,300)
await p.locator('#v8Nav [data-tab=plan]').click();await p.locator('#v8SubNav [data-sub=marks]').click()
await click('text=+ Semester');await click('#marksModeBtn')
const semId=await p.evaluate(()=>marksState.semesters[0].id)
const subs=[['CSE205: Data Structures',4,'theoryMte'],['MTH166: Differential Equations',4,'theoryNoMte'],['PHY110: Physics',3,'theoryMte'],['ECE249: Electrical Engineering',3,'theoryMte'],['CSE121: Programming in C Lab',2,'practical']]
for(const [n,c,pr] of subs){
 await p.locator('#newSubjName-'+semId).fill(n);await p.locator('#newSubjCredits-'+semId).fill(String(c));await p.selectOption('#newSubjPreset-'+semId,pr);await p.click('button[onclick="addSubject('+semId+')"]');await p.waitForTimeout(100)}
// T+P construction for CSE205 via UI
T.clicks=0;T.keys=0
const sid=await p.evaluate(()=>marksState.semesters[0].subjects[0].id)
console.log('subj ids',sid)
await click(`button[onclick="addComponent(${semId}, ${sid})"]`)
const comp=await p.evaluate(()=>marksState.semesters[0].subjects[0].components.map(c=>c.id))
console.log(comp)
const last=comp[comp.length-1]
await p.locator(`[data-marks-field="${semId}-${sid}-${last}-label"]`).fill('Practical End Term');await p.keyboard.press('Tab');T.clicks++;T.keys+=19
await p.waitForTimeout(100)
await p.locator(`[data-marks-field="${semId}-${sid}-${last}-weight"]`).fill('20');await p.keyboard.press('Tab');T.clicks++;T.keys+=3
await p.waitForTimeout(100)
const ete=comp[3]
await p.locator(`[data-marks-field="${semId}-${sid}-${ete}-weight"]`).fill('30');await p.keyboard.press('Tab');T.clicks++;T.keys+=3
await p.waitForTimeout(100)
mark('T+P built (clicks since reset)')
console.log(JSON.stringify(await p.evaluate(()=>marksState.semesters[0].subjects[0].components)))
await p.screenshot({path:'rework/audit/scripts/f07_tp.png',fullPage:true})
await p.context().close();await b.close()})()
