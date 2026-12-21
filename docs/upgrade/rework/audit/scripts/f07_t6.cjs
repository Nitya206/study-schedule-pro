const {open,go,chromium}=require('../../../walk.cjs')
const W=+process.argv[2]||1440
;(async()=>{
const b=await chromium.launch()
const p=await open(b,W,'dark',process.env.VD)
const dl=[];p.on('dialog',async d=>{dl.push(d.type()+':'+d.message().slice(0,50));await d.accept(d.type()==='prompt'?'Plan B':undefined)})
const seed={semesters:[{id:11,name:'Term 1',targetSGPA:null,subjects:[
 {id:101,name:'CSE101: Intro',credits:4,grade:'B',reappear:false,components:[]},
 {id:102,name:'MTH101: Maths',credits:4,grade:'E',reappear:true,components:[]},
 {id:103,name:'PHY101: Physics',credits:3,grade:'C',reappear:false,components:[]}]},
 {id:12,name:'Term 2',targetSGPA:null,subjects:[{id:104,name:'CSE102: DS',credits:4,grade:'A',reappear:false,components:[]},{id:105,name:'ECE102: EE',credits:3,grade:'',reappear:false,components:[]}]}],improveThreshold:7,cutoffs:null}
await p.evaluate(s=>{localStorage.setItem('marksState_v1',JSON.stringify(s))},seed);await p.reload();await p.waitForTimeout(700)
await p.locator('#v8Nav [data-tab=plan]').click();await p.locator('#v8SubNav [data-sub=marks]').click();await p.waitForTimeout(300)
let clicks=0
await p.click('#marksScenarioBtn');clicks++
await p.waitForTimeout(250)
const sels=await p.locator('#marksSemesterList select.set, #marksSemesterList .sc-pick select').count();console.log('scenario selects',sels)
// pick fails->B via preset (1 click) 
await p.click('text=Fails → B');clicks++
await p.click('text=Pending → A');clicks++
console.log('panel:',(await p.locator('#marksScenarioPanel').innerText()).replace(/\n+/g,' | ').slice(0,300))
await p.click('text=💾 Save scenario').catch(async()=>await p.click('text=Save scenario'));clicks++
await p.waitForTimeout(200)
console.log('dialogs',dl)
console.log('saved',await p.evaluate(()=>JSON.stringify(marksState.scenarios)))
await p.click('#marksScenarioBtn');clicks++   // discard
await p.waitForTimeout(250)
console.log('after exit: cgpa',await p.evaluate(()=>computeOverallCGPA()),'grades',await p.evaluate(()=>JSON.stringify(marksScenario)),'clicks',clicks)
console.log('strip',(await p.locator('#marksScenarioPanel').innerText()).replace(/\n+/g,' | '))
// load saved then apply
await p.click('.sc-chip');await p.waitForTimeout(200)
await p.click('text=Commit retakes to plan');await p.waitForTimeout(200)
console.log('plannedRetake',await p.evaluate(()=>marksState.semesters.flatMap(s=>s.subjects.map(x=>[x.id,x.plannedRetake]))))
await p.screenshot({path:'rework/audit/scripts/f07_whatif.png',fullPage:true})
// import modal
await p.click('text=Import portal marks');await p.waitForTimeout(200)
const sample=`CSE205:DATA STRUCTURES
Attendance
Marks Obtained: 5 / 5
Weighted Marks: 5 / 5
CA
Marks Obtained: 20 / 25
Weighted Marks: 20 / 25
Mid Term
Marks Obtained: 15 / 20
Weighted Marks: 15 / 20
End Term
Marks Obtained: Awaited / 50
Weighted Marks: Awaited / 50
`
await p.fill('#importMarksText',sample);await p.waitForTimeout(200)
console.log('import preview:',await p.locator('#importPreview').innerText())
console.log('import credits default: 3 (hard-coded) ; modal fields:',await p.locator('#importMarksModal select,#importMarksModal input,#importMarksModal textarea').count())
await p.click('#importMarksModal button.btn-primary');await p.waitForTimeout(300)
console.log('imported subj',await p.evaluate(()=>{const s=marksState.semesters[0].subjects.slice(-1)[0];return JSON.stringify([s.name,s.credits,s.components.map(c=>[c.label,c.weight,c.scored,c.total])])}))
// calibrate modal
await p.evaluate(()=>showCalibrateModal());await p.waitForTimeout(200)
console.log('calibrate:',(await p.locator('#calibrateModal').innerText()).replace(/\n+/g,' | ').slice(0,500))
await p.screenshot({path:'rework/audit/scripts/f07_calib.png'})
await p.context().close();await b.close()})()
