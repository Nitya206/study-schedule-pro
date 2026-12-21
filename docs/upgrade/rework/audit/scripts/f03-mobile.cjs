const {w,fresh,M,T,iso}=require('./f03lib.cjs')
const S='/private/tmp/claude-501/s/415007735428/scratchpad/'
const seed=()=>[T('Implement BST insertion','CSE205',{priority:'High',dueDate:iso(-2),estimatedMinutes:45,subtasks:[{text:'base case',completed:true},{text:'rotate',completed:false}]}),T('Heap sort worksheet','CSE205',{dueDate:iso(0)}),T('Laplace transform problems','MTH166',{dueDate:iso(0),recurring:'weekly'})]
;(async()=>{const b=await w.chromium.launch()
for(const [width,theme] of [[390,'dark'],[390,'light'],[1440,'light']]){
 const p=await fresh(b,width,'x',{video:false,theme,todos:seed()})
 await p.screenshot({path:S+`m-${width}-${theme}.png`,fullPage:true})
 const m=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,
  small:[...document.querySelectorAll('#todoList button,#todoList .subject-tag,#todoList input')].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)}).slice(0,12),
  formFirstY:Math.round(document.getElementById('todoInput').getBoundingClientRect().top),listY:Math.round(document.getElementById('todoList').getBoundingClientRect().top)}))
 console.log(width,theme,JSON.stringify(m))
 await p.context().close()}
// 390: add task to see the mobile add flow; Details open & scroll
{const p=await fresh(b,390,'x',{video:false,todos:seed()})
 await p.locator('summary:has-text("Details")').click();await p.waitForTimeout(200)
 await p.screenshot({path:S+'m-details.png',fullPage:true})
 // touch drag handle exists? draggable attr
 console.log('draggable rows',await p.locator('.todo-item[draggable=true]').count(),'touch listeners? (code) none')
 await p.context().close()}
await b.close()})()
