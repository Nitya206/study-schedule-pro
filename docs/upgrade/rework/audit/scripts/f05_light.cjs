const {open,go,chromium}=require('../../../walk.cjs')
;(async()=>{const b=await chromium.launch();const p=await open(b,1440,'light');
await p.evaluate(()=>{localStorage.setItem('study_subjects_v1',JSON.stringify([{code:'CSE205',weeklyHours:4}]));localStorage.setItem('exams_v1',JSON.stringify([{id:1,subject:'CSE205',name:'Mid Term (Theory)',date:'2027-01-12',cat:'regular',kind:'mid',mode:'theory',v:2},{id:2,subject:'CSE205',name:'CA 1',date:'2026-12-20',cat:'regular',kind:'ca1',v:2}]));location.reload()});await p.waitForTimeout(2500)
await go(p,'plan','exams');await p.screenshot({path:'/private/tmp/claude-501/s/415007735428/scratchpad/f05-light.png',fullPage:true})
console.log((await p.locator('.exam-strip.done').first().innerText()).replace(/\n+/g,' | '))
await b.close()})()
