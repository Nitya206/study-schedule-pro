const {open,go,chromium}=require('../../../walk.cjs');const fs=require('fs')
const V=__dirname+'/../video/F05/', SP='/private/tmp/claude-501/s/415007735428/scratchpad/'
const W=+process.argv[2]||1440
const iso=d=>{const x=new Date(2026,11,22+d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}
const EX=[{id:1001,subject:'CSE205',name:'Mid Term (Theory)',date:iso(21),time:null,cat:'regular',kind:'mid',mode:'theory',v:2},
 {id:1002,subject:'CSE205',name:'End Term (Theory)',date:iso(40),time:null,cat:'regular',kind:'end',mode:'theory',v:2},
 {id:1003,subject:'MTH166',name:'CA 2',date:iso(4),time:null,cat:'regular',kind:'ca2',mode:null,v:2}]
async function seed(p){await p.evaluate(e=>{localStorage.setItem('study_subjects_v1',JSON.stringify(['CSE205','MTH166','PHY110','CSE121','ECE249'].map(c=>({code:c,weeklyHours:4}))));localStorage.setItem('exams_v1',JSON.stringify(e));location.reload()},EX);await p.waitForTimeout(2500)}
;(async()=>{const b=await chromium.launch()
 let p=await open(b,W,'dark',V);p.on('dialog',d=>d.accept());await seed(p);await go(p,'plan','exams')
 let clicks=0
 await p.locator('.exam-strip:has-text("Mid Term") .exam-btn:has-text("Plan")').click();clicks++;await p.waitForTimeout(400)
 console.log('plan clicks',clicks,JSON.stringify(await p.evaluate(()=>todos.map(t=>[t.task,t.dueDate,t.priority,t.estimatedMinutes,t.dueTime,t.dueWindow]))))
 // sched
 console.log('schedule keys referencing plan:',await p.evaluate(()=>Object.keys(localStorage).filter(k=>/schedule/i.test(k)&&/Review all|Past papers/.test(localStorage.getItem(k)))))
 // change date after plan
 await p.locator('.exam-strip:has-text("Mid Term") .exam-btn[aria-label="Edit exam"]').click()
 await p.locator('#addExamModal input[type=date]').fill(iso(30));await p.locator('#addExamModal .btn-primary').click();await p.waitForTimeout(300)
 console.log('after date change todos due:',JSON.stringify(await p.evaluate(()=>todos.map(t=>[t.task,t.dueDate]))),'exam',await p.evaluate(()=>exams[0].date))
 // regenerate?
 await p.locator('.exam-strip:has-text("Mid Term") .exam-btn:has-text("Plan")').click();await p.waitForTimeout(300)
 console.log('replan todos',await p.evaluate(()=>todos.length),(await p.locator('.toast, [class*=toast]').allInnerTexts()).slice(-3))
 // delete exam with plan
 await p.locator('.exam-strip:has-text("Mid Term") .exam-btn[aria-label="Delete exam"]').click();await p.waitForTimeout(400)
 console.log('after delete exams',await p.evaluate(()=>exams.length),'todos kept',await p.evaluate(()=>todos.length))
 console.log('undo buttons',await p.locator('button:has-text("Undo")').count(),await p.locator('button:has-text("Undo")').allInnerTexts())
 await p.screenshot({path:SP+'f05-undo-'+W+'.png'})
 await p.locator('.toast button:has-text("Undo"), [class*=toast] button:has-text("Undo")').first().click();await p.waitForTimeout(500)
 console.log('after undo exams',await p.evaluate(()=>exams.map(e=>e.id+':'+e.name+(e.topics?'+topics':''))),'todos',await p.evaluate(()=>todos.length))
 // rate
 await p.locator('.exam-strip:has-text("CA 2") .exam-btn[aria-label="Delete exam"]').click().catch(()=>{});
 // check exam in marks / schedule / notifications code
 console.log('marks mentions exam link?',await p.evaluate(()=>/exam/i.test(document.getElementById('marksSection')?.innerText||'')))
 console.log('exams text',(await p.locator('#examSection').innerText()).replace(/\n+/g,' | ').slice(-500))
 const v=p.video();await p.context().close();fs.renameSync(await v.path(),V+'T3b-plan-redate-delete-undo-'+W+'.webm')
 await b.close()})()
