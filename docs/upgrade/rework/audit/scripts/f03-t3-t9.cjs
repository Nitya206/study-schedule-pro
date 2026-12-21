const {w,fresh,M,T,iso}=require('./f03lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const seed=()=>[
 T('Implement BST insertion','CSE205',{priority:'High',dueDate:iso(-2)}),
 T('Heap sort worksheet','CSE205',{dueDate:iso(-1),priority:'Medium'}),
 T('Graph traversal notes','CSE205',{dueDate:iso(2)}),
 T('Laplace transform problems','MTH166',{dueDate:iso(-3),priority:'High'}),
 T('Optics tutorial','PHY110',{dueDate:iso(0)}),
 T('C pointers lab','CSE121',{dueDate:iso(0)}),
 T('Kirchhoff law revision','ECE249',{dueDate:iso(0)}),
]
const only=process.argv[2]
;(async()=>{const b=await w.chromium.launch()
const run=(n)=>!only||only===n
// T3 edit title/due/subject: no UI. try discovery, then workaround
if(run('t3')){const todos=[T('Implement BST insertion','CSE205',{priority:'High',dueDate:iso(0),estimatedMinutes:45})]
 const p=await fresh(b,1440,'t3-edit-title-due-subject',{todos});const m=new M(p,'t3-edit-title-due-subject')
 // discovery: dblclick the title
 const txt=p.locator('#todoList .todo-text').first()
 await txt.dblclick();await p.waitForTimeout(300)
 console.log('after dblclick: inputs visible in row?',await p.locator('#todoList input:visible').count(),'state:',await p.locator('.todo-item').first().getAttribute('data-state'))
 await p.screenshot({path:S+'t3-dbl.png'})
 console.log('dialogs',p.dialogs)
 await p.evaluate(()=>{})
 await p.close
 await m.done()
}
if(run('t3b')){const todos=[T('Implement BST insertion','CSE205',{priority:'High',dueDate:iso(0),estimatedMinutes:45,accumulatedSeconds:1500,subtasks:[{text:'base case',completed:true}]})]
 const p=await fresh(b,1440,'t3-edit-workaround-delete-readd',{todos});const m=new M(p,'t3-edit-workaround-delete-readd')
 await m.click(p.locator('.todo-action-btn[onclick^="deleteTodo"]').first(),'delete (toast Undo available)')
 await m.type(p.locator('#todoInput'),'Implement AVL insertion','new title')
 await m.select(p.locator('#todoSubject'),'MTH166','new subject')
 await m.click(p.locator('summary:has-text("Details")'),'open Details');m.cont('inline disclosure')
 m.clicks++;m.keys+=8;m.dec();await p.locator('#todoDueDate').fill(iso(4))
 await m.select(p.locator('#todoPriority'),'High','priority (re-enter)')
 await m.select(p.locator('#todoEstimatedTime'),'45','estimate (re-enter)')
 await m.click(p.locator('.task-add'),'Add task')
 await p.waitForTimeout(400)
 console.log('SAVED',await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.todosState_v4).todos.map(t=>[t.task,t.subject,t.accumulatedSeconds,t.subtasks.length]))))
 await m.done()}
// T4 two subtasks
if(run('t4')){const todos=[T('Implement BST insertion','CSE205',{dueDate:iso(0)})]
 const p=await fresh(b,1440,'t4-two-subtasks',{todos});const m=new M(p,'t4-two-subtasks')
 for(const s of ['Write insert recursion','Test with sorted input']){
  p._dlgText=s;m.cont('native prompt() dialog')
  await m.click(p.locator('.todo-action-btn[onclick^="addSubtask"]').first(),'subtask button')
  m.clicks+=0;m.keys+=s.length+1;m.log.push('prompt typing '+s.length+' chars + Enter');m.dec()
  await p.waitForTimeout(300)}
 console.log('LIST',(await p.locator('#todoList').innerText()).replace(/\n/g,' | '))
 await p.screenshot({path:S+'t4.png'})
 await m.done()}
// T5 complete + undo
if(run('t5')){const p=await fresh(b,1440,'t5-complete-undo',{todos:seed()});const m=new M(p,'t5-complete-undo')
 await m.click(p.locator('.todo-item:has-text("Optics tutorial") .todo-mark.tick'),'tick')
 await p.waitForTimeout(300);await p.screenshot({path:S+'t5-a.png'})
 console.log('toast:',await p.locator('.toast').allInnerTexts())
 await m.click(p.locator('.toast-action'),'Undo')
 await p.waitForTimeout(300)
 console.log('state',await p.locator('.todo-item:has-text("Optics tutorial")').getAttribute('data-state'))
 await m.done()}
// T6 reorder
if(run('t6')){const p=await fresh(b,1440,'t6-reorder',{todos:seed()});const m=new M(p,'t6-reorder')
 await m.click(p.locator('#todoFilters .filter-btn:has-text("All")').first(),'All filter (default view is Today)')
 const before=await p.locator('.todo-text').allInnerTexts()
 m.clicks+=1;m.log.push('drag handle drag (1 drag gesture counted as 1 action)');m.dec()
 await p.locator('.todo-item:has-text("Kirchhoff") .todo-drag-handle').dragTo(p.locator('.todo-item:has-text("Optics")'))
 await p.waitForTimeout(400)
 const after=await p.locator('.todo-text').allInnerTexts()
 console.log('before',before.join('|'));console.log('after ',after.join('|'))
 await m.done()}
// T7 bulk complete three
if(run('t7')){const p=await fresh(b,1440,'t7-bulk-complete-three',{todos:seed()});const m=new M(p,'t7-bulk-complete-three')
 await m.click(p.locator('details.task-advanced summary'),'open More filters & tools');m.cont('nested disclosure')
 await m.click(p.locator('#bulkSelectBtn'),'Select mode')
 const vis=await p.locator('#bulkSelectBtn').isVisible();console.log('bulk btn visible',vis)
 for(const n of ['Optics','C pointers','Kirchhoff'])await m.click(p.locator('.todo-item:has-text("'+n+'")'),'select row '+n)
 await p.screenshot({path:S+'t7-a.png'})
 await m.click(p.locator('.bulk-btn:has-text("Complete")'),'Complete')
 await p.waitForTimeout(300)
 console.log('toast:',await p.locator('.toast').allInnerTexts())
 console.log('states',await p.locator('.todo-item').evaluateAll(e=>e.map(x=>x.innerText.split('\n')[1]+':'+x.dataset.state)))
 await m.done()}
// T8 overdue CSE205
if(run('t8')){const p=await fresh(b,1440,'t8-overdue-cse205',{todos:seed()});const m=new M(p,'t8-overdue-cse205')
 console.log('lib open?',await p.locator('details.task-library').first().evaluate(e=>e.open),await p.locator('details.task-library').count())
 await m.click(p.locator('#todoFilters .filter-btn:has-text("Overdue")'),'Overdue filter')
 console.log('overdue rows',await p.locator('.todo-text').allInnerTexts())
 await m.type(p.locator('#todoSearchInput'),'CSE205','search subject')
 await p.waitForTimeout(300)
 console.log('result',await p.locator('.todo-text').allInnerTexts())
 await p.screenshot({path:S+'t8.png'})
 await m.done()}
// T8b: via subject quick switch
if(run('t8b')){const p=await fresh(b,1440,'t8-overdue-cse205-chip',{todos:seed()});const m=new M(p,'t8-overdue-cse205-chip')
 await m.click(p.locator('#todoFilters .filter-btn:has-text("Overdue")'),'Overdue filter')
 await m.click(p.locator('details.task-advanced summary'),'open More filters & tools');m.cont('nested disclosure')
 await m.click(p.locator('#subjectQuickSwitch [data-subj=CSE205]'),'CSE205 chip')
 await p.waitForTimeout(300)
 console.log('result',await p.locator('.todo-text').allInnerTexts())
 await m.done()}
if(run('t8c')){const p=await fresh(b,1440,'t8-overdue-cse205-pill',{todos:seed()});const m=new M(p,'t8-overdue-cse205-pill')
 await m.click(p.locator('#todoFilters .filter-btn:has-text("Overdue")'),'Overdue filter')
 await m.click(p.locator('details.task-advanced summary'),'open More filters & tools');m.cont('nested disclosure')
 await m.click(p.locator('#tagFilters button:has-text("CSE205")'),'CSE205 tag pill')
 await p.waitForTimeout(300)
 console.log('result',await p.locator('.todo-text').allInnerTexts())
 console.log('tagFilters html',(await p.locator('#tagFilters').innerHTML()).slice(0,500))
 await m.done()}
// T9 start tracking
if(run('t9')){const p=await fresh(b,1440,'t9-start-tracking',{todos:seed()});const m=new M(p,'t9-start-tracking')
 await m.click(p.locator('.todo-item:has-text("Optics") .subject-tag'),'subject tag (start timer)')
 await p.waitForTimeout(300);await p.screenshot({path:S+'t9-a.png'})
 m.cont('cycle picker overlay');m.dec()
 console.log('picker text',await p.locator('#fmCyclePicker').innerText().catch(()=>'none'))
 const opts=await p.locator('#fmCyclePicker button').allInnerTexts();console.log(opts)
 await m.click(p.locator('#fmCyclePicker button').nth(0),'first preset')
 await p.waitForTimeout(1500);await p.screenshot({path:S+'t9-b.png'})
 console.log('active timer card',await p.locator('#activeTimerCard').isVisible(),await p.locator('#activeTimerTime').innerText())
 console.log('row text',(await p.locator('.todo-item:has-text("Optics")').innerText()).replace(/\n/g,'|'))
 await m.done()}
await b.close()})()
