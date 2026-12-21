const {open,go,chromium}=require('../../../walk.cjs')
const W=+process.argv[2]||1440
;(async()=>{
const b=await chromium.launch()
const p=await open(b,W,'dark','rework/audit/video/F07/raw')
p.on('dialog',async d=>{console.log('DIALOG',d.type(),d.message().slice(0,70));await d.accept(d.type()==='prompt'?'Term 3':undefined)})
await p.locator('#v8Nav [data-tab=plan]').click();await p.locator('#v8SubNav [data-sub=marks]').click()
await p.click('text=+ Semester');await p.click('#marksModeBtn')
const semId=await p.evaluate(()=>marksState.semesters[0].id)
const add=async(n,c,pr)=>{await p.locator('#newSubjName-'+semId).fill(n);await p.locator('#newSubjCredits-'+semId).fill(String(c));await p.selectOption('#newSubjPreset-'+semId,pr);await p.click('button[onclick="addSubject('+semId+')"]');await p.waitForTimeout(100)}
await add('CSE205: Data Structures',4,'theoryMte');await add('MTH166: Differential Equations',4,'theoryNoMte');await add('CSE121: Programming in C Lab',2,'practical')
const S=await p.evaluate(()=>marksState.semesters[0].subjects.map(s=>({id:s.id,c:s.components.map(c=>c.id)})))
const f=(i,j,k)=>`[data-marks-field="${semId}-${S[i].id}-${S[i].c[j]}-${k}"]`
async function enter(i,j,sc,tot){await p.locator(f(i,j,'scored')).fill(String(sc));await p.keyboard.press('Tab');await p.waitForTimeout(50);await p.locator(f(i,j,'total')).fill(String(tot));await p.keyboard.press('Tab');await p.waitForTimeout(50)}
await enter(0,0,5,5);await enter(0,1,22,25);await enter(0,2,16,20)
// set term target
await p.locator('input[onchange^="setSemesterTarget"]').fill('8');await p.keyboard.press('Tab');await p.waitForTimeout(200)
console.log((await p.locator('#marksSemesterList tbody tr').first().innerText()).replace(/\s+/g,' '))
console.log('PLAN BLOCK:',(await p.locator('#marksSemesterList').innerText()).replace(/\n+/g,' | ').match(/Term target.{0,900}/)?.[0])
const pl=await p.evaluate(()=>{const r=marksPlanSemester(marksState.semesters[0]);return r.rows.map(x=>({c:x.subj.name,g:x.neededGrade,m:x.neededMarks,s:x.status,d:x.detail}))});console.log(JSON.stringify(pl,null,1))
await p.screenshot({path:'rework/audit/scripts/f07_target.png',fullPage:true})
// ETE needed for pass and for A
const pass=await p.evaluate(()=>{const s=marksState.semesters[0].subjects[0];return {needA:marksNeededForGrade('A'),needD:marksNeededForGrade('D'),cut:marksState.cutoffs}});console.log(JSON.stringify(pass))
await p.context().close();await b.close()})()
