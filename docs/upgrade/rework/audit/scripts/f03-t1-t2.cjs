const {w,fresh,M,T,iso}=require('./f03lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
;(async()=>{const b=await w.chromium.launch()
// T1 add task with subject, due, priority, estimate
{const p=await fresh(b,1440,'t1-add-task');const m=new M(p,'t1-add-task')
 await m.type(p.locator('#todoInput'),'Solve linked list problems 1-10','title')
 await m.select(p.locator('#todoSubject'),'CSE205','subject')
 await m.click(p.locator('summary:has-text("Details")'),'open Details');m.cont('inline disclosure')
 await m.select(p.locator('#todoPriority'),'High','priority')
 m.clicks++;m.keys+=8;m.dec();await p.locator('#todoDueDate').fill(iso(3));m.log.push('date typed ddmmyyyy (8 keys)')
 await m.select(p.locator('#todoEstimatedTime'),'60','estimate')
 await m.click(p.locator('.task-add'),'Add task')
 await p.waitForTimeout(500);await p.screenshot({path:S+'t1-after.png'})
 console.log('LIST',(await p.locator('#todoList').innerText()).replace(/\n/g,' | '))
 console.log('FILTER after add:',await p.evaluate(()=>[...document.querySelectorAll('#todoFilters .filter-btn.active')].map(e=>e.innerText)))
 console.log('SAVED',await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.todosState_v4).todos[0])))
 await m.done()}
// T2 weekly recurring task
{const p=await fresh(b,1440,'t2-weekly-recurring');const m=new M(p,'t2-weekly-recurring')
 await m.type(p.locator('#todoInput'),'Weekly DSA contest','title')
 await m.select(p.locator('#todoSubject'),'CSE205','subject')
 await m.click(p.locator('summary:has-text("Details")'),'open Details');m.cont('inline disclosure')
 await m.select(p.locator('#todoRecurring'),'weekly','recurring')
 await m.click(p.locator('.task-add'),'Add task')
 await p.waitForTimeout(500)
 console.log('LIST',(await p.locator('#todoList').innerText()).replace(/\n/g,' | '))
 console.log('SAVED',await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.todosState_v4).todos[0])))
 await m.done()}
await b.close()})()
