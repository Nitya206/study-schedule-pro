const {open,go,chromium}=require('../../../walk.cjs')
const W=+process.argv[2]||1440
;(async()=>{
const b=await chromium.launch()
const p=await open(b,W,'dark','rework/audit/video/F07/raw')
const T={clicks:0,keys:0}
p.on('dialog',async d=>{console.log('DIALOG',d.type(),d.message().slice(0,70));await d.accept(d.type()==='prompt'?'Term 3':undefined)})
const click=async(sel)=>{await p.locator(sel).first().click();T.clicks++}
await p.locator('#v8Nav [data-tab=plan]').click();await p.locator('#v8SubNav [data-sub=marks]').click()
await click('text=+ Semester');await click('#marksModeBtn')
const semId=await p.evaluate(()=>marksState.semesters[0].id)
await p.locator('#newSubjName-'+semId).fill('CSE205: Data Structures');await p.locator('#newSubjCredits-'+semId).fill('4');await p.click('button[onclick="addSubject('+semId+')"]');await p.waitForTimeout(150)
const s=await p.evaluate(()=>marksState.semesters[0].subjects[0]);const sid=s.id
const f=(c,k)=>`[data-marks-field="${semId}-${sid}-${c.id}-${k}"]`
T.clicks=0;T.keys=0
async function enter(ci,sc,tot){const c=s.components[ci];
 await p.locator(f(c,'scored')).fill(String(sc));await p.keyboard.press('Tab');await p.waitForTimeout(60)
 await p.locator(f(c,'total')).fill(String(tot));await p.keyboard.press('Tab');await p.waitForTimeout(60);T.clicks+=2;T.keys+=String(sc).length+String(tot).length+2}
const t0=Date.now()
await enter(0,5,5);await enter(1,22,25);await enter(2,16,20)
console.log('CA+MTE entered',JSON.stringify(T))
await p.screenshot({path:'rework/audit/scripts/f07_ca_mte.png',fullPage:false})
const txt=await p.locator('#marksSemesterList').innerText();console.log(txt.replace(/\n+/g,' | ').slice(0,1500))
console.log(await p.locator('.marks-editor').first().innerText().then(t=>t.replace(/\n+/g,' | ').slice(-500)))
// set semester target
console.log('hit-target cell:',await p.locator('#marksSemesterList tbody tr').first().innerText().then(t=>t.replace(/\s+/g,' ')))
// Case: ETE tiny but total >=40
await enter(3,3,50)
console.log('ETE 3/50 ->',await p.evaluate(()=>{const sub=marksState.semesters[0].subjects[0];return {grade:marksEffectiveGrade(sub),prog:marksSubjectProgress(sub),verdict:marksPassFailVerdict(sub)}}))
console.log(await p.locator('.marks-editor').first().innerText().then(t=>t.replace(/\n+/g,' | ').slice(-400)))
console.log('SGPA text',await p.locator('#marksSemesterList').innerText().then(t=>t.match(/SGPA[^\n]*\n?[^\n]*/)?.[0]))
console.log('CGPA stat',await p.locator('#marksOverview').innerText().then(t=>t.replace(/\n+/g,' ')))
await p.screenshot({path:'rework/audit/scripts/f07_ete3.png',fullPage:false})
await p.context().close();await b.close()})()
