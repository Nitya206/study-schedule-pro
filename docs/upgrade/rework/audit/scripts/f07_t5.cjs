const {open,go,chromium}=require('../../../walk.cjs')
const W=+process.argv[2]||1440
;(async()=>{
const b=await chromium.launch()
const p=await open(b,W,'dark','rework/audit/video/F07/raw')
const dl=[];p.on('dialog',async d=>{dl.push(d.type()+':'+d.message().slice(0,50));await d.accept(d.type()==='prompt'?'Scn A':undefined)})
await p.locator('#v8Nav [data-tab=plan]').click();await p.locator('#v8SubNav [data-sub=marks]').click()
await p.click('text=+ Semester');await p.click('#marksModeBtn')
const semId=await p.evaluate(()=>marksState.semesters[0].id)
const add=async(n,c,pr)=>{await p.locator('#newSubjName-'+semId).fill(n);await p.locator('#newSubjCredits-'+semId).fill(String(c));await p.selectOption('#newSubjPreset-'+semId,pr);await p.click('button[onclick="addSubject('+semId+')"]');await p.waitForTimeout(100)}
await add('CSE205: Data Structures',4,'theoryMte');await add('MTH166: Differential Equations',4,'theoryNoMte');await add('CSE121: Programming in C Lab',2,'practical')
const S=await p.evaluate(()=>marksState.semesters[0].subjects.map(s=>({id:s.id,c:s.components.map(c=>c.id)})))
const f=(i,j,k)=>`[data-marks-field="${semId}-${S[i].id}-${S[i].c[j]}-${k}"]`
async function enter(i,j,sc,tot){await p.locator(f(i,j,'scored')).fill(String(sc));await p.keyboard.press('Tab');await p.waitForTimeout(50);await p.locator(f(i,j,'total')).fill(String(tot));await p.keyboard.press('Tab');await p.waitForTimeout(50)}
// MTH: att 5/5 CA 40/50 ETE 20/100 (45 weight): total ~ 5+40+9 =54? 
await enter(1,0,5,5);await enter(1,1,40,50);await enter(1,2,20,100)
const st=()=>p.evaluate(()=>{const s=marksState.semesters[0].subjects[1];return {g:marksEffectiveGrade(s),earned:marksSubjectProgress(s).earned,v:marksPassFailVerdict(s)&&marksPassFailVerdict(s).pass,sgpa:computeSGPA(marksState.semesters[0].subjects),cgpa:computeOverallCGPA(),chancesUsed:s.chancesUsed}})
console.log('MTH ETE 20/100',JSON.stringify(await st()))
// Reappear toggle
await p.locator(`input[onchange^="toggleReappearMode(${semId}, ${S[1].id}"]`).check()
console.log('after improvement toggle',JSON.stringify(await st()), 'comps',JSON.stringify(await p.evaluate(()=>marksState.semesters[0].subjects[1].components.map(c=>[c.label,c.weight,c.scored,c.total]))))
console.log('history keys',await p.evaluate(()=>Object.keys(marksState.semesters[0].subjects[1])))
await enter(1,2,10,100)
console.log('worse retake 10/100',JSON.stringify(await st()))
// set manual grade
await p.selectOption(`select[onchange^="setManualGrade(${semId}, ${S[0].id}"]`,'A')
console.log('manual A',await p.evaluate(()=>[computeSGPA(marksState.semesters[0].subjects),computeOverallCGPA()]))
// credits edit
await p.locator(`input[onchange^="updateSubjectCredits(${semId}, ${S[0].id}"]`).fill('3');await p.keyboard.press('Tab');await p.waitForTimeout(100)
console.log('credits 3 -> sgpa',await p.evaluate(()=>computeSGPA(marksState.semesters[0].subjects)))
// whatif
await p.click('#marksScenarioBtn');await p.waitForTimeout(200)
console.log((await p.locator('#marksScenarioPanel').innerText()).replace(/\n+/g,' | ').slice(0,600))
await p.click('#marksScenarioBtn');await p.waitForTimeout(200)
console.log('dialogs',dl)
await p.screenshot({path:'rework/audit/scripts/f07_t5.png',fullPage:true})
console.log((await p.locator('#marksSemesterList').innerText()).replace(/\s+/g,' ').slice(0,200))
await p.context().close();await b.close()})()
