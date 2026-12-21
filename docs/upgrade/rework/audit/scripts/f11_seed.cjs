// Builds cross-feature records that reference CSE205 through each feature's own UI.
const w=require('../../../walk.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const subs=[['CSE205',6],['MTH166',5],['PHY110',4],['CSE121',6],['ECE249',4]].map(([code,weeklyHours])=>({code,weeklyHours}))
async function seed(p){
 await p.evaluate(s=>localStorage.setItem('study_subjects_v1',JSON.stringify(s)),subs);await p.reload();await p.waitForTimeout(1300)
 // task
 await w.go(p,'plan','todos')
 await p.locator('#todoInput').fill('Linked list revision');await p.locator('#todoSubject').selectOption('CSE205');await p.locator('#todoInput').press('Enter');await p.waitForTimeout(300)
 // exam
 await w.go(p,'plan','exams');await p.getByRole('button',{name:'+ Add Exam'}).click();await p.waitForTimeout(300)
 await p.locator('#addExamModal select').selectOption('CSE205')
 await p.locator('#addExamModal').getByRole('button',{name:'Mid Term'}).click()
 await p.locator('#addExamModal input[aria-label="Exam date"]').fill('2026-12-30')
 await p.locator('#addExamModal').getByRole('button',{name:'Add exam'}).click();await p.waitForTimeout(400)
 // attendance (free-text name)
 await w.go(p,'plan','attendance');await p.locator('#subjectName').fill('CSE205')
 console.log('att buttons',await p.evaluate(()=>[...document.querySelectorAll('#attendanceSection button')].filter(e=>e.offsetParent).map(e=>e.innerText.slice(0,25)).join('|')))
}
module.exports={seed,subs,S}
if(require.main===module)(async()=>{const b=await w.chromium.launch();const p=await w.open(b,1440,'dark')
p.on('dialog',d=>{console.log('DIALOG',d.type(),d.message().slice(0,80));d.dismiss()})
await seed(p);await p.screenshot({path:S+'att.png'});await b.close()})()
