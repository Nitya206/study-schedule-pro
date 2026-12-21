const {open,go,chromium}=require('../../../walk.cjs');const fs=require('fs')
const V=__dirname+'/../video/F05/', SP='/private/tmp/claude-501/s/415007735428/scratchpad/'
const W=+process.argv[2]||1440
function Ctr(p){const c={clicks:0,keys:0,dialogs:[]};p.on('dialog',d=>{c.dialogs.push(d.type()+': '+d.message());d.accept()});return c}
const click=async(p,c,sel)=>{c.clicks++;await p.locator(sel).first().click()}
const reset=c=>{c.clicks=0;c.keys=0}
const iso=d=>{const x=new Date(2026,11,22+d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')}
const EX=[{id:1001,subject:'CSE205',name:'Mid Term (Theory)',date:iso(21),time:null,cat:'regular',kind:'mid',mode:'theory',v:2},
 {id:1002,subject:'CSE205',name:'End Term (Theory)',date:iso(40),time:null,cat:'regular',kind:'end',mode:'theory',v:2},
 {id:1003,subject:'MTH166',name:'CA 2',date:iso(4),time:null,cat:'regular',kind:'ca2',mode:null,v:2},
 {id:1004,subject:'PHY110',name:'Mid Term (Theory)',date:iso(12),time:null,cat:'regular',kind:'mid',mode:'theory',v:2}]
async function seed(p){await p.evaluate(e=>{localStorage.setItem('study_subjects_v1',JSON.stringify(['CSE205','MTH166','PHY110','CSE121','ECE249'].map(c=>({code:c,weeklyHours:4}))));localStorage.setItem('exams_v1',JSON.stringify(e));location.reload()},EX);await p.waitForTimeout(2500)}
const fin=async(p,name)=>{const v=p.video();await p.context().close();fs.renameSync(await v.path(),V+name+'-'+W+'.webm')}
;(async()=>{const b=await chromium.launch()
 // T3 change date: card pencil
 let p=await open(b,W,'dark',V),c=Ctr(p);await seed(p);await go(p,'plan','exams')
 await p.screenshot({path:SP+'f05-full-'+W+'.png',fullPage:true})
 await click(p,c,'.exam-strip:has-text("Mid Term") .exam-btn[aria-label="Edit exam"], .exam-card:has-text("Mid Term") .exam-btn[aria-label="Edit exam"]')
 await p.locator('#addExamModal input[type=date]').fill(iso(25));c.clicks++;c.keys+=8
 await p.screenshot({path:SP+'f05-edit-'+W+'.png'})
 await click(p,c,'#addExamModal .btn-primary');await p.waitForTimeout(300)
 console.log('T3 change date',JSON.stringify(c),(await p.evaluate(()=>exams.map(e=>e.id+':'+e.date).join())))
 await fin(p,'T3-change-date')
 // T4 topics
 p=await open(b,W,'dark',V);c=Ctr(p);await seed(p);await go(p,'plan','exams')
 await click(p,c,'.exam-btn:has-text("Topics")')
 for(const t of ['Stacks','Queues','Linked lists','Trees','Graphs']){await p.locator('#newTopicInput').click();c.clicks+=0;c.keys+=t.length+1;await p.keyboard.type(t);await p.keyboard.press('Enter');await p.waitForTimeout(80)}
 c.clicks++ // one click to focus input first time
 await p.locator('#examTopicsList input[type=checkbox]').nth(0).click();c.clicks++
 await p.locator('#examTopicsList input[type=checkbox]').nth(1).click();c.clicks++
 await p.screenshot({path:SP+'f05-topics-'+W+'.png'})
 console.log('topic modal text',(await p.locator('#examTopicsModal').innerText()).replace(/\n+/g,' | '))
 await click(p,c,'#examTopicsModal .auth-modal-close')
 console.log('T4 topics',JSON.stringify(c))
 console.log('after close card text:',(await p.locator('.exam-strip,.exam-card').first().innerText()).replace(/\n+/g,' | '))
 // topic reorder/edit options?
 await fin(p,'T4-topics')
 // T5 plan
 p=await open(b,W,'dark',V);c=Ctr(p);await seed(p);await go(p,'plan','exams')
 await click(p,c,'.exam-btn:has-text("Plan")');await p.waitForTimeout(400)
 console.log('T5 plan',JSON.stringify(c),await p.evaluate(()=>JSON.stringify(todos.map(t=>[t.task,t.dueDate,t.priority,t.estimatedMinutes,t.subject,t.examPlanId]))))
 await p.screenshot({path:SP+'f05-plan-toast-'+W+'.png'})
 await click(p,c,'.exam-btn:has-text("Plan")');await p.waitForTimeout(300)
 console.log('second plan click todos',await p.evaluate(()=>todos.length))
 await go(p,'plan','todos');await p.screenshot({path:SP+'f05-plan-todos-'+W+'.png',fullPage:true})
 console.log('todos text',(await p.locator('#todosSection').innerText()).replace(/\n+/g,' | ').slice(0,700))
 // schedule untouched?
 console.log('schedule has exam?',await p.evaluate(()=>/CSE205.*(Review|Practice)/.test(localStorage.getItem('scheduleState_v4')||'')))
 await go(p,'today','today');console.log('today mentions exam:',/exam|Past papers|Review all/i.test(await p.locator('body').innerText()),(await p.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,600))
 await fin(p,'T5-plan')
 // T7 delete & restore, T6 attention
 p=await open(b,W,'dark',V);c=Ctr(p);await seed(p);await go(p,'plan','exams')
 console.log('T6 first item:',(await p.locator('.exam-strip,.exam-card').first().innerText()).replace(/\n+/g,' | '),'| classes',await p.locator('.exam-strip,.exam-card').evaluateAll(n=>n.map(x=>x.className)))
 await click(p,c,'.exam-strip:has-text("CA 2") .exam-btn[aria-label="Delete exam"], .exam-card:has-text("CA 2") .exam-btn[aria-label="Delete exam"]');await p.waitForTimeout(500)
 console.log('T7 delete',JSON.stringify(c),await p.evaluate(()=>exams.length),'toast:',await p.locator('.toast, #toastContainer, [class*=toast]').allInnerTexts())
 await p.screenshot({path:SP+'f05-deleted-'+W+'.png'})
 console.log('undo present:',await p.locator('button:has-text("Undo")').count())
 await fin(p,'T6T7-attention-delete')
 await b.close()})()
