const {open,go,chromium}=require('../../../walk.cjs')
const SP='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{const b=await chromium.launch();const p=await open(b,1440,'dark');
await p.evaluate(()=>{localStorage.setItem('study_subjects_v1',JSON.stringify(['CSE205','MTH166','PHY110','CSE121','ECE249'].map(c=>({code:c,weeklyHours:4}))));location.reload()});await p.waitForTimeout(1200)
await go(p,'plan','exams');
await p.locator('button:has-text("Add Exam")').first().click();await p.waitForTimeout(400)
await p.screenshot({path:SP+'f05b.png'})
console.log((await p.locator('#addExamModal').innerText()))
await b.close()})()
