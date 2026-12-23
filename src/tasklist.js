// Tasks: one typed line, rows that edit in place, and an explained order.
;(()=>{
const S=Study,P=S.planner,ui=S.ui,K=S.kit,{esc,plural}=ui
const host=S.host('F03');if(!host)return
const PREFS='study_task_prefs_v1',STATE='todosState_v4'
const NAMES=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],WEEK=[1,2,3,4,5,6,0]
const CATEGORIES=[['','None'],['assignment','Assignment'],['reading','Reading'],['practice','Practice'],['revision','Revision'],['project','Project'],['exam-prep','Exam prep']]
const LISTS=[['study','Study'],['other','Other'],['shopping','Money'],['all','All']]
const STATUS=[['open','Open'],['today','Today'],['overdue','Overdue'],['urgent','Urgent'],['stale','Open over a week'],['notdone','Not done'],['done','Finished'],['all','All tasks']]
const SORTS=[['rank','Best next'],['due','Due date'],['priority','Priority'],['subject','Subject'],['newest','Newest'],['mine','Your order']]
const wide=matchMedia('(min-width:820px)')
const cap=s=>s?s[0].toUpperCase()+s.slice(1):''
const byId=id=>document.getElementById(id)
const span=m=>ui.hours(m*60)
const dayText=(key,year)=>ui.date(key,{weekday:'short',day:'numeric',month:'short',...((year||key.slice(0,4)!==localDate().slice(0,4))&&{year:'numeric'})})
const add=P.addDays
const btn=(act,label,o={})=>K.button(label,{small:true,...o,attrs:{'data-act':act,...o.attrs}})

// ---------- Preferences ----------

const prefs=()=>{const p=S.read(PREFS,{});return{sort:'rank',views:[],hintSeen:false,...p,last:{...p.last},weights:{...S.taskWeights,...p.weights},switches:{ranking:true,estimates:true,overdue:true,...p.switches}}}
const savePrefs=fn=>{const p=structuredClone(S.read(PREFS,{}));fn(p);S.write(PREFS,p)}
const setPrefs=(label,fn,options)=>{const r=S.undo.run(label,()=>savePrefs(fn),options);paint();return r}

// ---------- Reading a task ----------

const find=id=>todos.find(t=>String(t.id)===String(id))
const hub=t=>t.ritual?(t.ritual.rid==='__zen'||t.ritual.rid==='__sleep'?'Zen Garden':'Rituals'):t.shopping?'Shopping List':t.budget?'Budget':''
// Ritual and shopping bridges store escaped names.
const plainText=s=>String(s??'').replace(/&(amp|lt|gt);/g,(_,k)=>({amp:'&',lt:'<',gt:'>'}[k]))
const titleOf=t=>t.ritual||t.shopping?plainText(t.task):String(t.task??'')
const subjectId=t=>t.subjectId||S.subjects.byCode(t.subject)?.id
const isOpen=t=>!t.completed&&!t.archived
const live=t=>isOpen(t)&&!t.notDone
const listOf=t=>['other','shopping'].includes(t.kind)?t.kind:'study'
const late=t=>live(t)&&!!t.dueDate&&t.dueDate<localDate()&&!t.ritual
const urgent=t=>live(t)&&(normalizedTaskPriority(t.priority)==='High'||!!t.dueDate&&t.dueDate<=localDate())
const born=t=>new Date(t.createdAt||(+t.id>1e12&&+t.id<8e12?+t.id:NaN)).getTime()
const stale=t=>live(t)&&Date.now()-born(t)>7*864e5
const newId=()=>{let id=nextTaskId();while(todos.some(t=>t.id===id))id++;return id}
const earlier=t=>{
 const id=[].concat(t.dependsOn??t.dependencies??[])[0]
 if(id==null)return null
 const task=find(id)
 return{id,task,state:!task?'removed':task.completed?'done':'open'}
}
const steps=t=>t.subtasks||[]
const progress=t=>{const s=steps(t);return s.length?Math.round(s.filter(x=>x.completed).length/s.length*100):+t.progress||0}

// ---------- Repeats ----------

const repeatOf=t=>{
 if(t.repeat?.days?.length)return t.repeat
 if(!['daily','weekly','weekdays'].includes(t.recurring))return null
 const base=t.dueDate||todoLoggedOn(t)||localDate()
 return{days:t.recurring==='daily'?[0,1,2,3,4,5,6]:t.recurring==='weekdays'?[1,2,3,4,5]:[S.parseDay(base).getDay()]}
}
const repeatText=r=>r.days.length===7?'Every day':r.days.length===5&&r.days.every(d=>d>0&&d<6)?'Every weekday':'Every '+WEEK.filter(d=>r.days.includes(d)).map(d=>NAMES[d]).join(', ')
const setRepeat=(t,r)=>{
 if(r?.days?.length){t.repeat={...r,days:[...r.days].sort((a,b)=>a-b)};t.recurring=S.capture.legacyRepeat(t.repeat.days);delete t.repeatEnded}
 else{delete t.repeat;t.recurring=null}
}
// The first matching day after both the due date and today.
const nextDate=t=>{
 const r=repeatOf(t);if(!r)return null
 const base=t.dueDate||todoLoggedOn(t)||localDate(),from=S.week(S.parseDay(base)).start.getTime(),every=Math.max(1,+r.every||1)
 let k=base
 for(let i=0;i<3700;i++){
  k=add(k,1)
  if(k<=localDate()||!r.days.includes(S.parseDay(k).getDay()))continue
  if(every>1&&Math.round((S.week(S.parseDay(k)).start.getTime()-from)/6048e5)%every)continue
  return r.until&&k>r.until?null:k
 }
 return null
}

// ---------- Reminders ----------

const dueStamp=t=>t.dueDate?t.dueDate+'T'+(t.dueTime||'23:59'):''
const stampOf=d=>localDate(d)+'T'+d.toTimeString().slice(0,5)
const nowStamp=()=>stampOf(new Date())
const beforeDue=(t,hours)=>stampOf(new Date(new Date(dueStamp(t)).getTime()-hours*36e5))
const stampText=v=>dayText(v.slice(0,10))+' at '+todoFmtTime(v.slice(11,16))
const setReminder=(t,{hours=null,at=null}={})=>{
 delete t.remindedFor
 if(hours!=null&&t.dueDate){t.reminderHours=hours;t.reminderAt=beforeDue(t,hours)}
 else if(at){delete t.reminderHours;t.reminderAt=at}
 else{delete t.reminderHours;delete t.reminderAt}
}
const setDue=(t,date)=>{t.dueDate=date||null;if(!date){t.dueTime=null;t.dueWindow=null}if(t.reminderHours!=null)setReminder(t,{hours:date?t.reminderHours:null})}

// ---------- Faster planner reads ----------

// The ledger is parsed once per stored change, so a long list stays quick.
let sums={v:-1,by:{}},pastOf={v:-1,list:[]}
const trackedSec=t=>{if(sums.v!==S.version())sums={v:S.version(),by:S.sessions.totals({by:'taskId'})};return(sums.by[t.id]||0)+(+t.accumulatedSeconds||0)}
P.tracked=t=>Math.round(trackedSec(t)/60)
const middle=list=>{const a=[...list].sort((x,y)=>x-y),i=a.length>>1;return a.length%2?a[i]:(a[i-1]+a[i])/2}
const finishedTasks=()=>{
 if(pastOf.v!==S.version())pastOf={v:S.version(),list:todos.filter(t=>t.completed).map(t=>({t,actual:P.tracked(t)})).filter(x=>x.actual>=5).sort((a,b)=>String(b.t.completedAt||'').localeCompare(String(a.t.completedAt||'')))}
 return pastOf.list
}
P.estimate=task=>{
 const typed=parseFloat(task.estimatedMinutes)||0
 const pick=(same,scope)=>{
  const list=finishedTasks().filter(x=>x.t.id!==task.id&&same(x.t)).slice(0,10)
  if(list.length<3)return null
  if(!typed)return{minutes:Math.max(5,Math.round(middle(list.map(x=>x.actual))/5)*5),n:list.length,scope}
  const ratios=list.filter(x=>+x.t.estimatedMinutes>0).map(x=>x.actual/+x.t.estimatedMinutes)
  return ratios.length<3?null:{ratio:Math.round(middle(ratios)*10)/10,n:ratios.length,scope}
 }
 const suggestion=pick(t=>t.subject===task.subject&&(t.category||'')===(task.category||''),[task.subject,task.category].filter(Boolean).join(' '))||(task.category?pick(t=>t.category===task.category,task.category):null)
 return{minutes:typed||P.settings().taskMin,source:typed?'typed':'default',...(suggestion&&{suggestion})}
}
// A task marked not done is a decision, so it takes no place in the order.
const rankAll=S.taskOrder
S.taskOrder=(/** @type {any} */{filter}={})=>rankAll({filter:t=>!t.notDone&&(!filter||filter(t))})

// ---------- Order ----------

let orderAt='',ranked=[],frozen=null
const rows=()=>{
 const at=S.version()+'|'+Math.floor(Date.now()/3e5)+'|'+todos.length
 if(orderAt!==at){orderAt=at;ranked=S.taskOrder()}
 return ranked.filter(r=>find(r.task.id)===r.task||(r.task=find(r.task.id)))
}
const ranking=()=>prefs().switches.ranking
const sortNow=()=>{const p=prefs();return p.sort==='rank'&&!p.switches.ranking?'due':p.sort}
// New tasks join beside their neighbour. Everything else waits for the next update.
const settle=fresh=>{
 const ids=fresh.map(r=>String(r.task.id)),known=new Set(ids)
 if(!frozen){frozen=ids;return fresh}
 const out=frozen.filter(id=>known.has(id)),have=new Set(out)
 ids.forEach((id,i)=>{if(have.has(id))return;const before=i?out.indexOf(ids[i-1]):-1;out.splice(before+1,0,id);have.add(id)})
 frozen=out
 const by=new Map(fresh.map(r=>[String(r.task.id),r]))
 return out.map(id=>by.get(id))
}
const drifted=(shown,fresh)=>['next','later'].some(g=>{const f=fresh.filter(r=>r.group===g);return shown.filter(r=>r.group===g).some((r,i)=>r!==f[i])})
const reorder=()=>{frozen=null}
const byDue=(a,b)=>(dueStamp(a)||'9').localeCompare(dueStamp(b)||'9')
const level=t=>({High:0,Medium:1,Low:2})[normalizedTaskPriority(t.priority)]
const SORTERS={
 due:byDue,priority:(a,b)=>level(a)-level(b)||byDue(a,b),
 subject:(a,b)=>String(a.subject).localeCompare(String(b.subject))||byDue(a,b),
 newest:(a,b)=>(born(b)||0)-(born(a)||0),mine:()=>0
}

// ---------- View ----------

/** @type {any} */
let view={list:'study',status:'open',subjectId:'',priority:'',q:''}
const shown={next:20,waiting:10,later:10,flat:30}
let openId=null,bannerAll=false,holding=false,sheet=null,progressOpen=false
const moves={}
const statusTest={
 open:live,today:t=>!t.archived&&!t.completed&&!t.notDone&&todoInToday(t,localDate()),overdue:late,urgent,stale,
 notdone:t=>!!t.notDone&&!t.completed&&!t.archived,done:t=>!!t.completed&&!t.archived,all:t=>!t.archived
}
const matches=(t,v=view)=>{
 if(v.list!=='all'&&listOf(t)!==v.list||!(statusTest[v.status]||live)(t))return false
 if(v.subjectId&&(subjectId(t)||'s-other')!==v.subjectId)return false
 if(v.priority&&normalizedTaskPriority(t.priority)!==v.priority)return false
 if(!v.q)return true
 const text=[titleOf(t),t.subject,S.subjects.get(subjectId(t))?.name,t.priority,t.category,...(t.tags||[]),...steps(t).map(s=>s.text)].join(' ').toLowerCase()
 return v.q.toLowerCase().split(/\s+/).every(w=>text.includes(w))
}
const filtered=()=>view.status!=='open'||!!view.subjectId||!!view.priority||!!view.q
const setView=next=>{Object.assign(view,next);shown.next=20;shown.waiting=shown.later=10;shown.flat=30;mirror();paint()}
const clearView=()=>setView({status:'open',subjectId:'',priority:'',q:''})
// Older code reads these names.
const mirror=()=>{
 todoKind=view.list;currentFilter=view.status==='open'?'active':view.status;searchQuery=view.q.toLowerCase()
 currentSubjectFilter=view.subjectId?S.subjects.get(view.subjectId)?.code||'Other':'all';activeTagFilter=view.priority||null
 const box=byId('todoSearchInput');if(box instanceof HTMLInputElement&&document.activeElement!==box)box.value=view.q
}

// ---------- Writes ----------

const save=()=>refreshTaskViews()
const edit=(id,label,fn,options)=>S.undo.run(label,()=>{const t=find(id);if(!t)return false;fn(t);save();return true},options)
const gone=()=>{showToast('This item was removed','info');paint();return false}

// A tick also changes the sibling app's store, so its undo puts that store back.
function hubUndo(list){
 const was=list.filter(hub).map(t=>({t:structuredClone(t),shop:t.shopping&&shopItems().find(x=>x.id===t.shopping.id)?.done,plan:t.budget?.type==='plan'?structuredClone(budgetData()?.plans?.find(p=>p.id===t.budget.planId)):null,paid:new Set((budgetData()?.expenses||[]).map(x=>x.id))}))
 return()=>{for(const{t,shop,plan,paid}of was){
  if(t.ritual)writeRitualStatus(t.ritual.date,t.ritual.rid,t.ritual.slot,t.ritual.synced||'')
  if(t.shopping){const items=shopItems(),it=items.find(x=>x.id===t.shopping.id);if(it&&!!it.done!==!!shop){it.done=!!shop;shopSave(items)}}
  if(plan){
   const b=budgetData(),p=b?.plans?.find(x=>x.id===plan.id),entry=p?.history?.find(h=>h.date===t.budget.planDate&&h.expId&&!paid.has(h.expId))
   if(!entry)continue
   b.expenses=b.expenses.filter(x=>x.id!==entry.expId)
   p.history=p.history.filter(h=>h!==entry)
   p.date=plan.date
   if(plan.done===undefined)delete p.done;else p.done=plan.done
   if(plan.history===undefined&&!p.history.length)delete p.history
   localStorage.setItem('budget_v1',JSON.stringify(b))
  }
 }}
}

function canComplete(t){const e=earlier(t);return!e||e.state!=='open'}
function nextOccurrence(t){
 if(t.repeatEnded||todos.some(x=>x.previousRecurringId===t.id))return
 const due=nextDate(t);if(!due)return
 const next={...structuredClone(t),id:newId(),previousRecurringId:t.id,dueDate:due,createdAt:new Date().toISOString(),completed:false,accumulatedSeconds:0,lastStartTime:null,archived:false,isFocusTodo:false,progress:0,
  subtasks:steps(t).map(s=>({...s,completed:false})),sessionNotes:[],sessionRatings:[]}
 for(const k of ['notDone','notDoneDate','completedAt','rankPin','remindedFor','dependsOn','dependencies'])delete next[k]
 setRepeat(next,repeatOf(t))
 if(next.reminderHours!=null)setReminder(next,{hours:next.reminderHours});else if(next.reminderAt)delete next.reminderAt
 todos.unshift(next)
}
// Finished series without a next copy get one. A copy the student deleted stays deleted.
function processRepeats(){
 const latest=new Map(),size=todos.length
 for(const t of todos){
  if(!repeatOf(t)||t.archived)continue
  const key=JSON.stringify([t.task,t.subject,t.recurring]),old=latest.get(key)
  if(!old||Date.parse(t.createdAt)>Date.parse(old.createdAt))latest.set(key,t)
 }
 for(const t of latest.values())if(t.completed)nextOccurrence(t)
 if(todos.length!==size)saveTodosState()
}
function changeCompletion(todo,done){
 if(!todo||!!todo.completed===done||done&&!canComplete(todo))return null
 if(activeTimerId===todo.id)stopTimer()
 const keep=['completed','completedAt','notDone','notDoneDate','repeatEnded'],was=Object.fromEntries(keep.map(k=>[k,todo[k]])),had=new Set(todos.filter(t=>t.previousRecurringId===todo.id).map(t=>t.id))
 todo.completed=done
 if(done){todo.completedAt=new Date().toISOString();delete todo.notDone;delete todo.notDoneDate;todayStats.tasksDone++;nextOccurrence(todo)}
 else{delete todo.completedAt;delete todo.repeatEnded;todayStats.tasksDone=Math.max(0,todayStats.tasksDone-1)}
 const made=todos.filter(t=>t.previousRecurringId===todo.id&&!had.has(t.id)).map(t=>t.id)
 return()=>{
  const now=find(todo.id);if(!now||!!now.completed!==done)return
  for(const k of keep)if(was[k]===undefined)delete now[k];else now[k]=was[k]
  now.completed=!!was.completed
  todayStats.tasksDone=Math.max(0,todayStats.tasksDone+(done?-1:1))
  todos=todos.filter(t=>!made.includes(t.id)||t.completed||t.accumulatedSeconds>0)
 }
}
// Ids can arrive in any order, so an earlier task finishes before the ones that wait for it.
function completeMany(list,done,label){
 const also=hubUndo(list);let left=[...list],n=0
 const r=S.undo.run(label||plural(list.length,'task')+' done',()=>{
  for(let moved=true;moved&&left.length;){moved=false;left=left.filter(t=>{if(changeCompletion(t,done)){n++;moved=true;return false}return true})}
  if(n){reorder();save()}
 },/** @type {any} */({also,message:label||plural(n||list.length,'task')+' done'}))
 return{...r,done:n,blocked:left.length}
}
const waitingText=t=>'Finish "'+titleOf(earlier(t).task)+'" first'
function toggle(id){
 const t=find(id);if(!t)return
 if(!t.completed&&!canComplete(t)){showToast(waitingText(t),'warning');return}
 const done=!t.completed
 completeMany([t],done,done?'Task done':'Task reopened')
 hapticFeedback(done?'success':'light')
 autoHideCompletedTodos()
}
// The finished row shows its tick for a moment, then folds away before the list closes the gap.
const back=new Set()
function tickRow(id){
 const row=host.querySelector('[data-rows]>[data-id="'+CSS.escape(String(id))+'"]'),t=find(id)
 if(!row||!t||t.completed||!canComplete(t)||studyReduced()){toggle(id);focusNear(row,id);return}
 const at=[...host.querySelectorAll('.f03-row')].indexOf(row),inside=row.contains(document.activeElement)
 holding=true
 try{toggle(id)}finally{
  row.classList.add('f03-done');studyPulse(row.querySelector('.f03-check'),-3);back.add(String(id))
  setTimeout(()=>{if(!row.isConnected)return;row.style.height=row.offsetHeight+'px';row.style.overflow='hidden';void row.offsetHeight;row.classList.add('f03-gone')},150)
  setTimeout(()=>{holding=false;paint();if(inside)/** @type {any} */([...host.querySelectorAll('.f03-row')][at]||byId('todoInput'))?.focus({preventScroll:true})},340)
 }
}
const focusNear=(row,id)=>{if(row&&!row.isConnected&&document.activeElement===document.body)/** @type {any} */(host.querySelector('.f03-row')||byId('todoInput'))?.focus({preventScroll:true})}

function remove(ids){
 const gone=todos.filter(t=>ids.has(t.id));if(!gone.length)return false
 if(ids.has(activeTimerId))stopTimer()
 S.undo.run(gone.length===1?'Task removed':gone.length+' tasks removed',()=>{
  for(const t of gone){
   if(t.ritual)ritualDismissed[t.ritual.key]=true
   if(t.shopping)shoppingDismissed[t.shopping.id]=true
   if(t.budget)budgetDismissed[t.budget.key]=true
   const last=t.previousRecurringId!=null&&find(t.previousRecurringId)
   if(last&&!ids.has(last.id))last.repeatEnded=true
  }
  todos=todos.filter(t=>!ids.has(t.id));save()
 })
 return true
}
const archive=(list,on=true)=>{
 if(on&&list.some(t=>t.id===activeTimerId))stopTimer()
 return S.undo.run(plural(list.length,'task')+(on?' archived':' restored'),()=>{for(const t of list)t.archived=on;save()})
}
function markNotDone(id){
 const t=find(id);if(!t)return
 const also=hubUndo([t]),on=!t.notDone||t.completed
 S.undo.run(on?'Marked not done':'Mark cleared',()=>{
  if(t.completed)changeCompletion(t,false)
  if(on){t.notDone=true;t.notDoneDate=localDate()}else{delete t.notDone;delete t.notDoneDate}
  save()
 },/** @type {any} */({also}))
}
function duplicate(id){
 const t=find(id);if(!t)return
 const copy={...structuredClone(t),id:newId(),task:titleOf(t),kind:hub(t)?'other':t.kind,completed:false,accumulatedSeconds:0,lastStartTime:null,createdAt:new Date().toISOString(),archived:false,isFocusTodo:false,progress:0,
  subtasks:steps(t).map(s=>({...s,id:S.uid('st-'),completed:false})),sessionNotes:[],sessionRatings:[]}
 for(const k of ['completedAt','notDone','notDoneDate','previousRecurringId','repeatEnded','rankPin','remindedFor','ritual','shopping','budget','examPlanId','examPlanStep','examPlanDue','isPreset','presetMinutes'])delete copy[k]
 S.undo.run('Task duplicated',()=>{todos.splice(todos.indexOf(t)+1,0,copy);save()})
 reveal(copy.id)
}
function depend(id,on){
 const t=find(id);if(!t)return false
 if(on==null||on===''){edit(id,'Earlier task cleared',x=>{delete x.dependsOn;delete x.dependencies});return true}
 const first=find(on);if(!first)return gone()
 for(let x=first,i=0;x&&i<500;x=earlier(x)?.task,i++)if(x===t){showToast(x===first?'A task cannot wait for itself':'"'+titleOf(first)+'" already waits for this task','warning');return false}
 edit(id,'Waits for "'+titleOf(first)+'"',x=>{x.dependsOn=first.id;delete x.dependencies})
 return true
}
function setProgress(id,value){
 const n=Math.min(100,Math.max(0,Math.round(+value||0)))
 edit(id,'Progress '+n+'%',t=>{t.progress=n})
 const t=find(id)
 if(n===100&&t&&!t.completed)showToast('Progress is 100%','success',{label:'Mark done',fn:()=>toggle(id)})
}
const stepEdit=(id,label,fn)=>edit(id,label,t=>{t.subtasks=fn(steps(t).map(s=>({...s})));if(t.subtasks.length)t.progress=progress(t)})
const addStep=(id,text)=>{const v=String(text||'').trim();if(v)stepEdit(id,'Step added',list=>[...list,{id:S.uid('st-'),text:v,completed:false}])}
const tickStep=(id,i)=>{const s=steps(find(id)||{})[i];if(s)stepEdit(id,s.completed?'Step reopened':'Step done',list=>list.map((x,n)=>n===+i?{...x,completed:!x.completed}:x))}
const dropStep=(id,i)=>{if(steps(find(id)||{})[i])stepEdit(id,'Step removed',list=>list.filter((_,n)=>n!==+i))}
const moveStep=(id,i,to)=>stepEdit(id,'Step moved',list=>{const[x]=list.splice(i,1);list.splice(to,0,x);return list})

// ---------- Starting time ----------

// The Timer feature owns running sessions when it is present.
const running=()=>{
 const c=S.session?.current?.()
 if(S.session)return c&&c.state!=='ended'&&c.taskId!=null?{id:c.taskId,paused:c.state==='paused',sec:c.countedSec}:null
 const t=activeTimerId&&find(activeTimerId)
 return t?{id:t.id,paused:!!isPaused,sec:(+t.accumulatedSeconds||0)+(t.lastStartTime&&!isPaused?Math.floor((Date.now()-t.lastStartTime)/1000):0)}:null
}
const isLive=t=>String(running()?.id)===String(t.id)
function start(id,minutes){
 const t=find(id);if(!t)return gone()
 if(t.completed)return
 if(S.session){if(isLive(t))S.session.toggle();else if(minutes==null)S.session.play(t.id);else S.session.start({taskId:t.id,minutes,origin:'task:'+t.id});paint();return}
 if(isLive(t)){if(isPaused)resumeTimer();else pauseTimer();paint();return}
 t.accumulatedSeconds=+t.accumulatedSeconds||0
 if(minutes==null)return startTimer(t.id)
 _fmPendingTodoId=t.id
 fmStartCycle('preset-'+minutes)
}
const stop=()=>{if(S.session)S.session.finish();else stopTimer();paint()}
function timerMenu(anchor,id){
 const t=find(id);if(!t)return
 ui.menu(anchor,[isLive(t)&&{label:'Stop and save time',run:stop},...[15,25,45,60,90].map(n=>({label:n+' minutes',run:()=>start(id,n)})),
  {label:'More timers',detail:'Cycles, free timer and custom lengths',run:()=>S.session?S.session.prepare({origin:'task:'+t.id,subjectId:subjectId(t),taskId:t.id}):startTimerWithCyclePicker(t.id)}],'Timer choices')
}

// ---------- Add line ----------

const freshMore=()=>({open:false,subjects:[],category:'',window:'',time:''})
let more=freshMore(),noLast=false,reading=null
host.innerHTML='<div data-part="head"></div>'+
 '<form class="fx-panel f03-add" data-part="add" autocomplete="off"><div class="f03-line"><input class="fx-input" id="f03Line" aria-label="Add a task" aria-describedby="f03Problem" placeholder="Add a task, such as CSE205 stack lab fri 90m" enterkeyhint="done">'+
 btn('more','More',{kind:'quiet',small:false,attrs:{'aria-expanded':'false'}})+'<button type="submit" class="fx-btn primary task-add">Add</button></div>'+
 '<div class="f03-chips" data-tools><div data-read></div><div data-extra></div></div><p id="f03Problem" class="st-error" role="alert"></p><div data-more-panel></div></form>'+
 ['live','banner','bar','list','bulk','foot'].map(p=>'<div data-part="'+p+'"></div>').join('')
const part=name=>/** @type {HTMLElement} */(host.querySelector('[data-part="'+name+'"]'))
const form=/** @type {HTMLFormElement} */(part('add')),line=/** @type {HTMLInputElement} */(form.querySelector('input'))
// Other parts of the app focus this field by its old id.
byId('todoInput')?.removeAttribute('id');line.id='todoInput'
const lastSubject=()=>{const x=S.subjects.get(prefs().last.subjectId);return x&&!x.archived&&x.id!=='s-other'?x:null}
const usedSubject=()=>{
 if(!reading||more.subjects.length||view.list==='other')return null
 const typed=S.capture.value(reading,'subject');if(typed||reading.chips.some(c=>c.type==='subject'))return null
 return noLast?null:view.subjectId&&view.subjectId!=='s-other'?S.subjects.get(view.subjectId):lastSubject()
}
const guess=()=>{
 if(!reading||!prefs().switches.estimates||reading.chips.some(c=>c.type==='length'))return null
 const id=S.capture.value(reading,'subject')||usedSubject()?.id,x=S.subjects.get(id)
 const words=reading.title.toLowerCase(),category=more.category||CATEGORIES.find(([k])=>k&&words.includes(k.replace('-prep','')))?.[0]||''
 const s=P.estimate({id:null,subject:x?.code||'Other',category}).suggestion||(category&&P.estimate({id:null,subject:x?.code||'Other',category:''}).suggestion)
 return s?.minutes?{minutes:s.minutes,text:cap(s.scope)+' tasks usually take '+span(s.minutes)}:null
}
function readLine(){
 reading=line.value.trim()?S.capture.read(line.value,{context:'task'})[0]||null:null
 ui.chips(form.querySelector('[data-read]'),reading,{onChange:text=>{line.value=text;readLine();line.focus();line.setSelectionRange(text.length,text.length)}})
 const used=usedSubject(),time=guess(),extra=[]
 if(used)extra.push('<span class="st-chip st-read assumed"><button type="button" data-act="lastpick"><small>'+(used.id===view.subjectId?'This view':'Last used')+'</small> '+esc(used.code)+'</button><button type="button" data-act="lastclear" aria-label="Remove '+esc(used.code)+'">×</button></span>')
 if(time)extra.push('<button type="button" class="st-chip st-offer" data-act="guess" data-min="'+time.minutes+'">'+esc(time.text)+'. Use</button>')
 for(const code of more.subjects)extra.push('<span class="st-chip st-read"><button type="button" data-act="more">'+esc(code)+'</button><button type="button" data-act="lesssubject" data-code="'+esc(code)+'" aria-label="Remove '+esc(code)+'">×</button></span>')
 if(more.category)extra.push(K.badge(CATEGORIES.find(c=>c[0]===more.category)?.[1]||more.category))
 if(more.window)extra.push(K.badge(window.DayParts?.get(more.window)?.name||more.window))
 if(more.time)extra.push(K.badge(todoFmtTime(more.time)))
 form.querySelector('[data-extra]').innerHTML=extra.join('')
 problem(reading?.problem&&reading.title?reading.problem:'')
 form.classList.toggle('on',!!line.value||more.open||form.contains(document.activeElement))
}
const problem=text=>{byId('f03Problem').textContent=text;line.setAttribute('aria-invalid',String(!!text))}
function drawMore(){
 form.querySelector('[data-act="more"]').setAttribute('aria-expanded',String(more.open))
 K.draw(form.querySelector('[data-more-panel]'),!more.open?'':'<div class="f03-more"><fieldset><legend>Add a copy for each subject</legend><div class="f03-chips">'+S.subjects.list().filter(x=>x.id!=='s-other').map(x=>'<button type="button" class="fx-btn small" data-act="moresubject" data-code="'+esc(x.code)+'" aria-pressed="'+more.subjects.includes(x.code)+'">'+esc(x.code)+'</button>').join('')+'</div></fieldset>'+
  field('Category','<select class="fx-input" data-more="category">'+options(CATEGORIES,more.category)+'</select>')+
  field('Time of day','<select class="fx-input" data-more="window">'+options(windows(),more.window)+'</select>')+
  field('Exact time','<input class="fx-input" type="time" data-more="time" value="'+esc(more.time)+'">')+
  '<div class="f03-end">'+btn('templates','Templates',{iconName:'layers'})+'</div></div>')
}
const field=(label,html)=>'<label class="f03-field"><span>'+esc(label)+'</span>'+html+'</label>'
const options=(list,value)=>list.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(l)+'</option>').join('')
const windows=()=>[['','Any time'],...(window.DayParts?.list()||[]).map(p=>[p.id,p.name])]
function submit(){
 readLine()
 if(!reading){problem('Enter a task');line.focus();return false}
 if(reading.problem){problem(reading.problem);line.focus();return false}
 const V=type=>S.capture.value(reading,type),typed=V('subject'),used=usedSubject()
 const codes=more.subjects.length?[...new Set([typed&&S.subjects.get(typed)?.code,...more.subjects].filter(Boolean))]:[typed?S.subjects.get(typed)?.code:used?.code||'Other']
 const other=view.list==='other'&&!typed&&!more.subjects.length
 const timed=more.window||more.time,date=V('date')
 const extra={subjects:codes,kind:other?'other':'study',category:more.category||null,...(more.window&&{dueWindow:more.window}),...(more.time&&{dueTime:more.time}),...(timed&&!date&&!V('repeat')&&{dueDate:localDate()})}
 let ids=[]
 const had=new Set(todos.map(t=>t.id))
 const r=S.undo.run('Task added',()=>{
  const out=S.capture.commit(reading,extra);if(!out.ok)return out
  ids=out.result.result?.ids||out.result.ids||[]
  // A copy per subject keeps its own subject id.
  for(const t of todos)if(!had.has(t.id)&&!ids.length)ids.push(t.id)
  for(const t of todos)if(!had.has(t.id)){const x=S.subjects.byCode(t.subject);if(x&&x.id!=='s-other')t.subjectId=x.id;else delete t.subjectId}
  saveTodosState()
  const main=typed||used?.id
  if(main||V('length'))savePrefs(p=>{p.last={...p.last,...(main&&{subjectId:main}),...(V('length')&&{minutes:V('length')}),...(V('priority')&&{priority:V('priority')})}})
  return out
 },{message:'Adding'})
 if(!r.ok||r.result&&!r.result.ok){problem(r.result?.problem||'This task was not saved. Check available storage.');return false}
 const fresh=todos.filter(t=>!had.has(t.id)),t=fresh[0]
 const where=t?.dueDate?(ui.daysTo(t.dueDate)===0?'today':ui.daysTo(t.dueDate)>0&&ui.daysTo(t.dueDate)<7?ui.date(t.dueDate,{weekday:'short'}):dayText(t.dueDate)):''
 viewToast(fresh.length>1?plural(fresh.length,'task')+' added':where?'Added to '+where:'Task added',t?.id)
 line.value='';more={...freshMore(),open:more.open};noLast=false;readLine();drawMore();paint();line.focus()
 return true
}
// The notice for an added task keeps Undo and gains View.
function viewToast(text,id){
 const toast=[...document.querySelectorAll('#toastContainer .toast')].reverse().find(x=>x.querySelector('.toast-message')?.textContent==='Adding')
 if(!toast)return
 toast.querySelector('.toast-message').textContent=text
 const b=document.createElement('button');b.type='button';b.className='toast-action';b.textContent='View'
 b.onclick=()=>{toast.remove();S.open({kind:'task',id})}
 toast.querySelector('.toast-action')?.before(b)
}
form.addEventListener('submit',e=>{e.preventDefault();submit()})
line.addEventListener('input',readLine)
line.addEventListener('focus',readLine)
line.addEventListener('keydown',e=>{if(e.key==='Escape'&&line.value){e.preventDefault();line.value='';readLine()}})
form.addEventListener('focusout',()=>setTimeout(()=>{if(!form.contains(document.activeElement)&&!line.value&&!more.open)form.classList.remove('on')}))
K.on(form,'change','select[data-more],input[data-more]',(/** @type {any} */el)=>{more[el.dataset.more]=el.value;if(el.dataset.more==='window'&&el.value)more.time='';if(el.dataset.more==='time'&&el.value)more.window='';readLine();drawMore()})

// ---------- Rows ----------

let planned=new Map(),nowRunning=null,archiveApi=null
const readPlans=()=>{
 planned=new Map();const today=localDate()
 for(const l of S.links.all()){
  if(l.off||l.type!=='task-block')continue
  const a=l.from?.kind==='task'?l.from:l.to,b=l.from?.kind==='task'?l.to:l.from,[date,...rest]=String(b?.id).split('~')
  if(date<today)continue
  const block=P.block(date,rest.join('~'));if(!block||block.state==='skipped')continue
  const key=String(a.id);planned.set(key,[...(planned.get(key)||[]),{date,id:block.id,start:block.start,end:block.end}].sort((x,y)=>x.date.localeCompare(y.date)||x.start-y.start))
 }
}
const slotText=p=>dayText(p.date)+', '+P.clock(p.start)+' to '+P.clock(p.end)
const value=(t,name,text,label,cls='')=>'<button type="button" class="f03-value '+cls+'" data-edit="task:'+esc(t.id)+':'+name+'" aria-label="'+esc(label+'. '+text)+'">'+esc(text)+'</button>'
const action=(name,text,label,cls='')=>'<button type="button" class="f03-value '+cls+'" data-act="'+name+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+esc(text)+'</button>'
const dueText=t=>!t.dueDate?'No date':dayText(t.dueDate)+(t.dueTime?', '+todoFmtTime(t.dueTime):t.dueWindow?', '+(window.DayParts?.get(t.dueWindow)?.name||t.dueWindow).toLowerCase():'')
const timeFact=t=>{
 const done=P.tracked(t),est=Math.round(+t.estimatedMinutes||0)
 if(!done)return null
 return{done,est,over:est&&done>est,text:!est?done+' min':done>est?done+' min, '+(done-est)+' over':done+' of '+est+' min'}
}
const timeBar=t=>{const f=timeFact(t);return f?'<button type="button" class="f03-time'+(f.over?' fx-warn':'')+'" data-act="sessions" aria-label="'+esc(f.text+'. Open sessions')+'">'+(f.est?K.meter({value:Math.min(f.done,f.est),max:f.est,label:f.text,color:f.over?'var(--warm)':''}):'')+'<span>'+esc(f.text)+'</span></button>':''}
const needsSubject=t=>listOf(t)==='study'&&!hub(t)&&!t.isPreset&&(!t.subject||t.subject==='Other')
const waitChip=t=>{
 const e=earlier(t);if(!e||e.state==='done')return''
 return e.state==='removed'?'<span class="f03-wait">'+K.badge('Earlier task was removed','warn')+btn('clearafter','Clear',{kind:'quiet'})+'</span>':K.badge('After '+titleOf(e.task).slice(0,40))
}
// A usual priority explains little, so it shows only when nothing else does.
// Where the row shows its own priority field (wide screens, own tasks), the priority reason stays out.
const reasonsOf=(r,shown=false)=>{
 const list=r?[...r.factors].sort((a,b)=>b.points-a.points).filter(f=>!(shown&&/priority$/i.test(f.text))):[],told=list.filter(f=>!/^(medium|low) priority$/i.test(f.text))
 return(told.length?told:list).slice(0,2)
}
// Reasons are suggestions, so they use the dashed chip. Overdue takes the warm tone.
const reasonHtml=(r,shown)=>reasonsOf(r,shown).map(f=>K.chip(f.text,{tone:'auto f03-reason'+(/^Overdue/.test(f.text)?' warn':''),attrs:{'data-act':'why','data-factor':f.name},html:'<span>'+esc(f.text)+'</span>'})).join('')
function rowHtml(t,r,lead){
 const inline=wide.matches,lock=hub(t),title=titleOf(t),on=nowRunning&&String(nowRunning.id)===String(t.id),chosen=selectedTodos.has(t.id),open=inline&&String(openId)===String(t.id),done=!!t.completed
 const est=Math.round(+t.estimatedMinutes||0),rep=repeatOf(t),n=steps(t).length,plan=planned.get(String(t.id))
 const meta=[]
 if(needsSubject(t))meta.push('<button type="button" class="f03-pick" data-edit="task:'+esc(t.id)+':subject">Pick subject</button>')
 else if(t.subject&&t.subject!=='Other')meta.push(inline?value(t,'subject',t.subject,'Subject'):'<span>'+esc(t.subject)+'</span>')
 if(lock)meta.push('<span>From '+esc(lock)+'</span>')
 if(t.dueDate||inline&&!lock)meta.push(lock||!inline?'<span>'+esc(dueText(t))+'</span>':value(t,'due',dueText(t),'Due date',t.dueDate?'':'faint'))
 if(inline&&!lock)meta.push(value(t,'priority',normalizedTaskPriority(t.priority),'Priority'))
 if(timeFact(t))meta.push(timeBar(t))
 else if(est||inline&&!lock)meta.push(inline?value(t,'estimate',est?span(est):'Add estimate','Estimate',est?'':'faint'):'<span>'+esc(span(est))+'</span>')
 if(rep)meta.push(inline&&!lock?action('repeat',repeatText(rep),'Repeat. '+repeatText(rep)):'<span>'+esc(repeatText(rep))+'</span>')
 if(n)meta.push('<span>'+steps(t).filter(s=>s.completed).length+' of '+plural(n,'step')+'</span>')
 else if(+t.progress)meta.push('<span>'+Math.round(t.progress)+'%</span>')
 if(plan)meta.push(K.badge('Planned '+(plan[0].date===localDate()?P.clock(plan[0].start):dayText(plan[0].date)),'good'))
 const tags=[t.isFocusTodo&&K.badge('Main focus','good'),t.pinned&&K.badge('Pinned'),r?.placed&&'<span class="f03-wait">'+K.badge('Placed by you')+btn('unplace','Reset',{kind:'quiet',attrs:{'aria-label':'Reset the place of '+title}})+'</span>',r?.notToday&&K.badge('Not today'),t.notDone&&!done&&K.badge('Not done','warn'),waitChip(t)].filter(Boolean).join('')
 const movable=inline&&!bulkMode&&!done&&(sortNow()==='rank'?r?.group==='next':sortNow()==='mine')
 const check=bulkMode?'<button type="button" class="f03-check pick" role="checkbox" aria-checked="'+chosen+'" data-act="select" aria-label="Select '+esc(title)+'">'+(chosen?K.icon('check'):'')+'</button>':
  '<button type="button" class="f03-check'+(done?' on':'')+'" data-act="tick" aria-label="'+(done?'Reopen ':'Finish ')+esc(title)+'">'+K.icon('check')+'</button>'
 return'<li class="fx-row f03-row'+(lead?' f03-lead':'')+(open?' open':'')+(done?' done':'')+(chosen?' chosen':'')+'" tabindex="0" data-id="'+esc(t.id)+'" data-ref="task:'+esc(t.id)+'" aria-label="'+esc(title)+'">'+
  (movable?'<button type="button" class="f03-grip" data-handle aria-label="Move '+esc(title)+'. Drag, or press Alt and an arrow key">'+K.icon('equal')+'</button>':inline&&!lead?'<i class="f03-grip" aria-hidden="true"></i>':'')+check+
  '<div class="grow">'+(lock||!inline?'<span class="title">'+esc(title)+'</span>':'<button type="button" class="title f03-title" data-edit="task:'+esc(t.id)+':title">'+esc(title)+'</button>')+
  '<div class="fx-meta">'+meta.join('')+'</div>'+(tags?'<div class="f03-tags">'+tags+'</div>':'')+(r&&!bulkMode&&reasonsOf(r,inline&&!lock).length?'<div class="f03-reasons">'+reasonHtml(r,inline&&!lock)+'</div>':'')+'</div>'+
  (bulkMode?'':'<div class="f03-side">'+(done||lock?'':'<span class="f03-play">'+btn('play',lead?(on?nowRunning.paused?'Resume':'Pause':'Start'):'',{iconName:on&&!nowRunning.paused?'timer':'play',kind:lead?'primary':'quiet',attrs:{'aria-label':(on?nowRunning.paused?'Resume ':'Pause ':'Start ')+title}})+
   (inline?btn('timers','',{iconName:'chevron-down',kind:'quiet',attrs:{'aria-label':'Timer choices for '+title}}):'')+'</span>')+
   '<button type="button" class="fx-btn quiet small only f03-more-btn" data-more="task:'+esc(t.id)+'" aria-label="More actions for '+esc(title)+'">'+K.icon('ellipsis')+'</button></div>')+
  (open?'<div class="f03-open">'+detailHtml(t)+'</div>':'')+'</li>'
}
const cell=(label,html)=>'<div class="f03-cell"><small>'+esc(label)+'</small>'+html+'</div>'
function detailHtml(t,inSheet){
 const lock=hub(t),rep=repeatOf(t),e=earlier(t),next=nextDate(t),plan=planned.get(String(t.id))||[],list=steps(t),pct=progress(t),s=P.estimate(t).suggestion,links=t.links||[],still=text=>'<span class="f03-still">'+esc(text)+'</span>'
 const facts=S.facts.html('task',t.id),related=S.links.for('task',t.id).filter(l=>l.type!=='task-block').length?S.links.chips('task',t.id):''
 const est=+t.estimatedMinutes?span(Math.round(+t.estimatedMinutes)):'Add estimate'
 return(inSheet?'<h3 class="f03-sheet-title">'+(lock?esc(titleOf(t)):'<button type="button" class="f03-title" data-edit="task:'+esc(t.id)+':title">'+esc(titleOf(t))+'</button>')+'</h3>':'')+
  (lock?'<p class="fx-note">The title, date and time come from '+esc(lock)+'. Change them there.</p>':'')+
  '<div class="f03-cells">'+
  cell('Subject',value(t,'subject',t.subject||'Other','Subject'))+
  cell('Due date',lock?still(dueText(t)):value(t,'due',t.dueDate?dayText(t.dueDate):'Add date','Due date'))+
  (lock?'':cell('Exact time',value(t,'time',t.dueTime?todoFmtTime(t.dueTime):'Any time','Exact time'))+cell('Time of day',value(t,'window',t.dueWindow?window.DayParts?.get(t.dueWindow)?.name||t.dueWindow:'Any time','Time of day')))+
  cell('Priority',value(t,'priority',normalizedTaskPriority(t.priority),'Priority'))+
  cell('Estimate',value(t,'estimate',est,'Estimate')+(s&&prefs().switches.estimates?'<button type="button" class="f03-hint" data-act="useestimate" data-min="'+(s.minutes||Math.round(+t.estimatedMinutes*s.ratio/5)*5)+'">'+esc(s.minutes?'Usually '+span(s.minutes)+'. Use':s.ratio===1?'':'You usually take '+s.ratio+' times as long. Use '+span(Math.round(+t.estimatedMinutes*s.ratio/5)*5))+'</button>':''))+
  (lock?'':cell('Repeat',action('repeat',rep?repeatText(rep):'Does not repeat','Repeat')+(rep?'<small>'+esc(next?'Next '+dayText(next):'Last one')+'</small>':'')))+
  cell('Reminder',action('reminder',t.reminderAt?stampText(t.reminderAt):'No reminder','Reminder'))+
  cell('Category',value(t,'category',CATEGORIES.find(c=>c[0]===(t.category||''))?.[1]||t.category,'Category'))+
  (lock?'':cell('List',value(t,'list',LISTS.find(x=>x[0]===listOf(t))[1],'List')))+
  cell('After',action('after',!e?'Nothing':e.state==='removed'?'Earlier task was removed':titleOf(e.task)+(e.state==='done'?' (done)':''),'Earlier task')+(e?btn('clearafter','Clear',{kind:'quiet'}):''))+
  '</div>'+
  '<section class="f03-block"><header><h3>Steps</h3>'+(list.length?'<span class="fx-note">'+pct+'%</span>':'')+'</header>'+
  (list.length?'<ul class="f03-steps" data-steps="'+esc(t.id)+'">'+list.map((x,i)=>'<li data-id="'+esc(x.id||i)+'" data-step="'+i+'"><button type="button" class="f03-grip" data-handle aria-label="Move '+esc(x.text)+'. Drag, or press Alt and an arrow key">'+K.icon('equal')+'</button><button type="button" class="f03-check small'+(x.completed?' on':'')+'" data-act="step" aria-label="'+(x.completed?'Reopen ':'Finish ')+esc(x.text)+'">'+K.icon('check')+'</button><button type="button" class="f03-steptext'+(x.completed?' done':'')+'" data-edit="step:'+esc(t.id)+'~'+i+':text">'+esc(x.text)+'</button>'+btn('stepmenu','',{kind:'quiet',iconName:'ellipsis',attrs:{'aria-label':'More actions for '+x.text}})+'</li>').join('')+'</ul>':'')+
  '<input class="fx-input" data-newstep="'+esc(t.id)+'" aria-label="Add a step" placeholder="+ Step" enterkeyhint="done">'+
  (list.length?K.meter({value:pct,max:100,label:pct+'% of steps done'}):'<label class="f03-slide"><span>Progress</span><input type="range" min="0" max="100" step="5" value="'+pct+'" data-progress="'+esc(t.id)+'"><output>'+pct+'%</output></label>')+
  (pct===100&&!t.completed?'<p class="fx-note">Everything is ticked. '+btn('tick','Mark done',{kind:'primary'})+'</p>':'')+'</section>'+
  '<section class="f03-block"><header><h3>Time</h3></header><div class="f03-chips">'+(timeBar(t)||'<span class="fx-note">No time recorded</span>')+btn('sessions','Sessions')+btn('addtime','Add time')+(t.completed||lock?'':btn('place',plan.length?'Place again':'Place',{iconName:'calendar-check'}))+(inSheet&&!t.completed?btn('timers','Timers',{iconName:'timer'}):'')+'</div>'+
  plan.map(p=>'<p class="fx-note">Planned '+esc(slotText(p))+' '+btn('unplan','Remove',{kind:'quiet',attrs:{'data-date':p.date,'data-block':p.id}})+'</p>').join('')+'</section>'+
  '<section class="f03-block"><header><h3>Links</h3></header><div class="f03-chips">'+links.map((l,i)=>{const url=safeTaskUrl(l.url);return'<span class="st-chip">'+(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(l.label||'Link')+'</a>':'<span>'+esc(l.label||'Link')+'</span>')+'<button type="button" data-act="editlink" data-i="'+i+'" aria-label="Edit link '+esc(l.label)+'">Edit</button><button type="button" data-act="droplink" data-i="'+i+'" aria-label="Remove link '+esc(l.label)+'">×</button></span>'}).join('')+related+btn('addlink','Add link',{iconName:'plus'})+'</div>'+(facts?'<div class="f03-chips">'+facts+'</div>':'')+'</section>'+
  '<div class="f03-chips f03-acts">'+btn('duplicate','Duplicate')+btn('focus',t.isFocusTodo?'Remove main focus':'Make main focus')+btn('archive','Archive')+btn('delete','Delete',{kind:'danger'})+'</div>'
}

// ---------- Drawing ----------

const last=new WeakMap()
const put=(el,html)=>{
 if(last.get(el)===html&&!el.dataset.stale)return
 if(K.draw(el,html)){last.set(el,html);wire(el)}
}
const wire=root=>{
 const list=root.querySelector('[data-rows]')
 if(list&&(sortNow()==='rank'||sortNow()==='mine'))ui.reorder(list,{onMove:(id,to)=>moveTo(id,to,[...list.children].map(x=>x.dataset.id).filter(Boolean))})
 for(const el of root.querySelectorAll('[data-steps]')){
  el.addEventListener('pointerdown',e=>{if(e.target.closest('[data-handle]'))e.stopPropagation()})
  ui.reorder(el,{onMove:(_,to,from)=>moveStep(el.dataset.steps,from,to)})
 }
}
const visible=()=>document.body.dataset.activeSub==='todos'
// A row brought back by undo unfolds into its place instead of pushing the list at once.
function unfold(){
 for(const id of back){
  const t=find(id),row=t&&!t.completed&&host.querySelector('[data-rows]>[data-id="'+CSS.escape(id)+'"]');if(!row)continue
  back.delete(id);if(studyReduced())continue
  const h=row.offsetHeight;row.style.height=h+'px';row.style.overflow='hidden';row.classList.add('f03-gone','f03-still');void row.offsetHeight
  row.classList.remove('f03-gone','f03-still');setTimeout(()=>{row.style.height='';row.style.overflow=''},220)
 }
}
function paint(){
 if(holding||!visible())return
 readPlans();nowRunning=running()
 const p=prefs(),fresh=rows(),rank=sortNow()==='rank',list=todos.filter(t=>matches(t))
 paintHead(fresh);paintLive();paintBanner(p);paintBar(p,rank,fresh);paintList(p,rank,fresh,list);paintBulk();paintFoot()
 archiveApi?.draw();if(back.size)unfold()
 if(sheet){const t=find(sheet.id);if(!t)sheet.api.close();else put(sheet.api.body,detailHtml(t,true))}
}
function paintHead(fresh){
 const today=localDate(),due=fresh.filter(r=>r.task.dueDate&&r.task.dueDate<=today),work=due.reduce((n,r)=>n+P.left(r.task),0),room=P.capacity(today,today).minutes
 put(part('head'),K.head('Tasks',{sub:due.length?plural(due.length,'task')+' due by tonight, '+span(work)+' of work, '+span(room)+' free':'Nothing is due today. '+span(room)+' free',
  actionsHtml:K.button('Fit today',{iconName:'calendar-check',attrs:{'data-act':'fit'}})+'<button type="button" class="fx-btn quiet f03-tools" data-act="tools" aria-haspopup="menu"><span>Tools</span>'+K.icon('chevron-down')+'</button>'}))
}
const clock=sec=>{const n=Math.max(0,Math.floor(sec)),two=x=>String(x).padStart(2,'0');return(n>=3600?Math.floor(n/3600)+':':'')+two(Math.floor(n/60)%60)+':'+two(n%60)}
function paintLive(){
 const t=nowRunning&&find(nowRunning.id),f=todos.find(x=>x.isFocusTodo&&isOpen(x)),out=[]
 if(t)out.push('<div class="f03-strip" data-task="'+esc(t.id)+'"><strong class="fx-num" data-live>'+clock(nowRunning.sec)+'</strong><span>'+esc(titleOf(t))+'</span>'+btn('play',nowRunning.paused?'Resume':'Pause')+btn('stop','Stop')+btn('timerpage','Open timer',{kind:'quiet'})+'</div>')
 if(f&&f!==t)out.push('<div class="f03-strip" data-task="'+esc(f.id)+'"><small>Main focus today</small><button type="button" class="f03-value" data-act="open">'+esc(titleOf(f))+'</button>'+btn('play','Start',{iconName:'play'})+btn('focus','Clear',{kind:'quiet'})+'</div>')
 put(part('live'),out.join(''))
}
setInterval(()=>{if(!visible()||!nowRunning)return;const n=host.querySelector('[data-live]'),r=running();if(n&&r)n.textContent=clock(r.sec)},1000)

let proposed={key:'',by:{}}
const overdueList=()=>{
 const today=localDate(),off=new Set(S.links.all().filter(l=>l.off&&(!l.until||l.until>=today)).map(l=>l.key))
 return todos.filter(t=>late(t)&&!hub(t)&&!off.has('overdue:'+t.id)).sort(byDue)
}
const newDates=list=>{
 const today=localDate(),key=S.version()+today+list.length
 if(proposed.key!==key){
  const by={},items=list.slice(0,40).map((t,i)=>({key:'move:'+t.id,kind:'task',ref:t.id,subjectId:subjectId(t),minutes:P.left(t),tier:2,order:[i],reason:'',title:titleOf(t)}))
  for(const x of P.propose({items,from:today,to:add(today,6)}).placed)by[x.item.ref]=x.date
  proposed={key,by}
 }
 return Object.fromEntries(list.map(t=>[t.id,moves[t.id]||proposed.by[t.id]||add(today,1)]))
}
function paintBanner(p){
 const list=p.switches.overdue?overdueList():[]
 if(!list.length)return put(part('banner'),'')
 const dates=newDates(list),open=bannerAll||wide.matches,some=bannerAll?list:list.slice(0,3)
 put(part('banner'),'<section class="fx-panel f03-overdue"><header><h3>'+plural(list.length,'overdue task')+'</h3><div class="fx-actions">'+(open?'':btn('bannerall','Review'))+btn('moveall','Move all',{kind:open?'primary':''})+'</div></header>'+
  (open?'<ul class="fx-list">'+some.map(t=>'<li class="fx-row" data-task="'+esc(t.id)+'"><div class="grow"><button type="button" class="title f03-title" data-act="open">'+esc(titleOf(t))+'</button><div class="fx-meta"><span>'+esc(t.subject||'Other')+'</span><span>Was due '+esc(dayText(t.dueDate))+'</span></div></div><div class="fx-actions">'+
   btn('movedate',dayText(dates[t.id]),{kind:'quiet',iconName:'calendar-days',attrs:{'aria-label':'New date '+dayText(dates[t.id])+'. Change'}})+btn('move','Move')+btn('drop','Drop',{attrs:{'aria-label':'Drop. Archives the task'}})+btn('keep','Keep',{kind:'quiet',attrs:{'aria-label':'Keep. Hides this until tomorrow'}})+'</div></li>').join('')+'</ul>'+
   (list.length>some.length?btn('bannerall','Show all '+list.length,{kind:'quiet'}):bannerAll&&(list.length>3||!wide.matches)?btn('bannerless','Show less',{kind:'quiet'}):''):'')+'</section>')
}
const subjectName=()=>view.subjectId?S.subjects.get(view.subjectId)?.code||'Other':'All subjects'
function paintBar(p,rank,fresh){
 const count=v=>todos.filter(t=>matches(t,{...view,...v})).length,open={status:'open',subjectId:'',priority:'',q:''}
 const lists=LISTS.map(([id,label])=>({id,label,count:todos.filter(t=>matches(t,{...open,list:id})).length})).filter(x=>x.id!=='shopping'||x.count||view.list==='shopping')
 const quick=['open','today','overdue','urgent'],sort='Sort: '+SORTS.find(x=>x[0]===sortNow())[1]
 const active=[view.status!=='open',view.subjectId,view.priority].filter(Boolean).length
 const search='<input class="fx-input f03-search" id="f03Search" type="search" aria-label="Search tasks" placeholder="Search tasks" value="'+esc(view.q)+'">'
 const views=p.views.map(v=>'<button type="button" class="fx-btn small" data-act="useview" data-view="'+esc(v.id)+'" aria-pressed="'+(JSON.stringify({...view,...v.filters})===JSON.stringify(view))+'">'+esc(v.name)+'</button>').join('')
 put(part('bar'),wide.matches?
  '<div class="f03-bar">'+K.seg('list',lists,view.list,'List')+search+btn('select',bulkMode?'Cancel select':'Select',{iconName:'list-checks',attrs:{'aria-pressed':String(bulkMode)}})+'</div>'+
  '<div class="f03-bar">'+K.seg('status',STATUS.filter(x=>quick.includes(x[0])||x[0]===view.status).map(([id,label])=>({id,label,count:id==='overdue'||id==='today'?count({status:id}):null})),view.status,'Status')+
  btn('statusmenu','More status',{kind:'quiet'})+btn('subjectmenu',subjectName(),{iconName:'book-open',kind:view.subjectId?'f03-set':'quiet'})+btn('prioritymenu',view.priority?view.priority+' priority':'Any priority',{kind:view.priority?'f03-set':'quiet'})+btn('sort',sort,{kind:'quiet'})+views+btn('views','Views',{kind:'quiet'})+(filtered()?btn('clear','Clear filters',{kind:'quiet'}):'')+'</div>':
  '<div class="f03-bar">'+search+btn('filters',active?'Filter ('+active+')':'Filter')+btn('select',bulkMode?'Cancel':'Select')+'</div>'+(views?'<div class="f03-bar" data-scroll="views">'+views+'</div>':''))
 mirror()
}
const group=(title,note,items,key,html,extra='')=>!items.length?'':'<section class="f03-group" aria-label="'+esc(title)+'"><header><h3>'+esc(title)+' <small class="fx-num">'+items.length+'</small></h3>'+(note?'<span class="fx-note">'+esc(note)+'</span>':'')+extra+'</header><ul class="fx-list" '+(key==='next'||key==='flat'?'data-rows':'data-static')+'>'+items.slice(0,shown[key]).map(html).join('')+'</ul>'+(items.length>shown[key]?btn('showmore','Show '+Math.min(50,items.length-shown[key])+' more of '+(items.length-shown[key]),{kind:'quiet',attrs:{'data-key':key}}):'')+'</section>'
const visibleRows=()=>{
 const fresh=rows(),by=new Map(fresh.map(r=>[r.task.id,r]))
 if(sortNow()==='rank'&&view.status!=='done'&&view.status!=='notdone')return{by,list:null,ranked:settle(fresh).filter(r=>matches(r.task))}
 return{by,list:todos.filter(t=>matches(t)),ranked:null}
}
function emptyText(){
 const p=view.priority?view.priority.toLowerCase()+' priority ':'',c=view.subjectId?subjectName()+' ':''
 return'No '+p+c+'tasks '+{open:'are open',today:'are due today',overdue:'are overdue',urgent:'are urgent',stale:'have been open over a week',notdone:'are marked not done',done:'are finished',all:'exist here'}[view.status]+(view.q?' for "'+view.q+'"':'')
}
function paintList(p,rank,fresh,list){
 const hint=!p.hintSeen&&todos.some(isOpen)?'<p class="f03-first">Tap a row to open it. Tap ✓ to finish it. '+btn('hint','Got it',{kind:'quiet'})+'</p>':''
 if(!list.length){
  const html=filtered()?K.empty(emptyText(),(view.q&&todos.some(t=>matches(t,{list:'all',status:'all',subjectId:'',priority:'',q:view.q}))?K.button('Search all lists',{kind:'primary',attrs:{'data-act':'everywhere'}}):'')+K.button('Clear filters',{attrs:{'data-act':'clear'}}),'search'):K.empty('Add the next thing you must hand in',K.button('Add a task',{kind:'primary',iconName:'plus',attrs:{'data-act':'addfocus'}}),'pencil-line')
  return put(part('list'),html)
 }
 const v=visibleRows()
 if(v.ranked){
  const g=name=>v.ranked.filter(r=>r.group===name),next=g('next'),lead=next[0],moved=drifted(settle(fresh),fresh)
  const rest=list.filter(t=>!v.by.has(t.id))
  return put(part('list'),hint+
   group('Do next',"",next,'next',r=>rowHtml(r.task,r,r===lead&&!bulkMode),(moved?btn('update','Update order',{iconName:'zap'}):'')+btn('why','Why this order',{kind:'quiet'}))+
   group('Waiting','Another task comes first',g('waiting'),'waiting',r=>rowHtml(r.task,r))+
   group('Later','No date soon',g('later'),'later',r=>rowHtml(r.task,r))+
   group('Decided','Finished or marked not done',rest,'flat',t=>rowHtml(t,null)).replace('data-rows','data-static'))
 }
 const sort=SORTERS[sortNow()]||byDue,sorted=v.list.map((t,i)=>({t,i})).sort((a,b)=>+!!a.t.completed-+!!b.t.completed||(sortNow()==='mine'?+!!b.t.pinned-+!!a.t.pinned:0)||(view.status==='done'?String(b.t.completedAt||'').localeCompare(String(a.t.completedAt||'')):0)||sort(a.t,b.t)||a.i-b.i).map(x=>x.t)
 put(part('list'),hint+group(STATUS.find(x=>x[0]===view.status)[1],'Sorted by '+SORTS.find(x=>x[0]===sortNow())[1].toLowerCase(),sorted,'flat',t=>rowHtml(t,v.by.get(t.id))))
}
function paintBulk(){
 const n=selectedTodos.size,off=!n
 put(part('bulk'),!bulkMode?'':'<div class="f03-bulk" role="toolbar" aria-label="Change selected tasks"><strong>'+n+' selected</strong>'+[['bulkdone','Done'],['bulkdue','Due date'],['bulksubject','Subject'],['bulkpriority','Priority'],['bulkestimate','Estimate'],['bulkrepeat','Repeat'],['bulkarchive','Archive'],['bulktemplate','Save as template'],['bulkdelete','Delete']].map(([a,l])=>btn(a,l,{kind:a==='bulkdone'?'primary':a==='bulkdelete'?'danger':'',attrs:{disabled:off}})).join('')+btn('selectall','Select shown',{kind:'quiet'})+btn('select','Cancel',{kind:'quiet'})+'</div>')
}
function paintFoot(){
 const today=localDate(),goal=S.targets.day(today)*3600,done=S.sessions.total({from:today,to:today})
 const body=!progressOpen?'':'<div class="f03-progress"><div><span>Today</span>'+K.meter({value:done,target:goal,label:ui.hours(done)+' of '+ui.hours(goal)+' today'})+'<span class="fx-num">'+esc(ui.hours(done)+' of '+ui.hours(goal))+'</span></div>'+
  S.subjects.list().filter(x=>x.id!=='s-other').map(x=>{const g=S.targets.pace(today,x.id);return'<div><button type="button" class="f03-value" data-act="subjecttasks" data-subject="'+esc(x.id)+'">'+esc(x.code)+'</button>'+K.meter({value:g.doneSec,target:g.targetSec,label:x.code+' '+ui.hours(g.doneSec)+' of '+ui.hours(g.targetSec)+' this week',color:x.color||S.subjects.color(x.code)})+'<span class="fx-num">'+esc(ui.hours(g.doneSec)+' of '+ui.hours(g.targetSec))+'</span></div>'}).join('')+'</div>'
 put(part('foot'),'<div>'+btn('progress','Subject progress this week',{kind:'quiet',iconName:progressOpen?'chevron-down':'chevron-right',attrs:{'aria-expanded':String(progressOpen)}})+body+'</div>')
}

// ---------- Opening and moving ----------

function reveal(id){
 const t=find(id);if(!t)return gone()
 if(t.archived){showArchiveSheet();return}
 if(!matches(t))Object.assign(view,{list:listOf(t),status:t.completed?'done':t.notDone?'notdone':'open',subjectId:'',priority:'',q:''})
 for(const k of Object.keys(shown))shown[k]=Math.max(shown[k],todos.length)
 openRow(id)
}
function openRow(id){
 const t=find(id);if(!t)return gone()
 if(!prefs().hintSeen)savePrefs(p=>{p.hintSeen=true})
 openId=id
 if(wide.matches){paint();return}
 paint()
 if(sheet){if(String(sheet.id)===String(id))return;sheet.api.close()}
 const api=ui.sheet({title:'Task',kind:'sheet',content:body=>{body.classList.add('f03-sheet');body.dataset.task=String(id);last.set(body,detailHtml(t,true));body.innerHTML=last.get(body);listen(body);wire(body)},onClose:()=>{sheet=null;openId=null;paint()}})
 sheet={id,api}
}
const toggleOpen=id=>{if(wide.matches&&String(openId)===String(id)){openId=null;paint()}else openRow(id)}
// A moved row takes its place in the whole order, also while a filter is on.
function moveTo(id,to,ids){
 const t=find(id);if(!t)return
 const seen=ids.filter(x=>x!==String(id)),after=seen[to],before=seen[to-1]
 const place=all=>{const list=all.filter(x=>x!==String(id)),at=after!=null?list.indexOf(after):list.indexOf(before)+1;list.splice(at<0?list.length:at,0,String(id));return list}
 if(sortNow()==='mine'){
  S.undo.run('Task moved',()=>{const order=place(todos.map(x=>String(x.id))),by=new Map(todos.map(x=>[String(x.id),x]));todos=order.map(x=>by.get(x));save()})
  return
 }
 const all=settle(rows()),next=place(all.filter(r=>r.group==='next').map(r=>String(r.task.id)))
 S.undo.run('Placed by you',()=>{next.forEach((x,i)=>{const y=find(x);if(x===String(id)||y.rankPin!=null)y.rankPin=i});frozen=[...next,...all.filter(r=>r.group!=='next').map(r=>String(r.task.id))];save()})
}
function nudge(id,by){
 const el=host.querySelector('[data-rows]>[data-id="'+CSS.escape(String(id))+'"]');if(!el)return
 const ids=[...el.parentElement.children].map(x=>/** @type {any} */(x).dataset.id),from=ids.indexOf(String(id)),to=by==='top'?0:from+by
 if(to>=0&&to<ids.length&&to!==from)moveTo(id,to,ids)
}

// ---------- Placing ----------

const itemOf=(t,i=0,tier=5)=>{
 const w=t.dueWindow&&window.DayParts?.get(t.dueWindow),stop=dueStamp(t),r=rows().find(x=>x.task.id===t.id)
 return{key:'task:'+t.id,kind:'task',ref:t.id,subjectId:subjectId(t),minutes:P.left(t),...(stop>nowStamp()&&{before:stop}),...(w&&{window:{start:w.from,end:Math.min(1440,w.to)}}),tier,order:[i],reason:reasonsOf(r)[0]?.text||(t.dueDate?'Due '+dayText(t.dueDate):'Open task'),title:titleOf(t)}
}
const sheetKind=()=>wide.matches?'panel':'sheet'
function fitSheet(first){
 const today=localDate();let items=first||settle(rows()).filter(r=>r.group==='next'&&!hub(r.task)&&!planned.has(String(r.task.id))).slice(0,12).map((r,i)=>itemOf(r.task,i,r.tier))
 const off=new Set(),left=new Set()
 let result={placed:[],unplaced:[]}
 const api=ui.sheet({title:'Fit today',kind:sheetKind(),content:body=>{body.classList.add('f03-sheet')},onClose:()=>paint()})
 const draw=()=>{
  result=P.propose({items:items.filter(x=>!left.has(x.key)),from:today,to:today})
  K.draw(api.body,(result.placed.length?'<p class="fx-note">Nothing is planned until you add it.</p><ul class="fx-list">'+result.placed.map(x=>'<li class="fx-row fx-proposed"><input type="checkbox" data-pick="'+esc(x.id)+'" aria-label="Add '+esc(x.item.title)+'"'+(off.has(x.id)?'':' checked')+'><div class="grow"><span class="title">'+esc(x.item.title)+(x.item.part?' (part '+x.item.part+')':'')+'</span><div class="fx-meta"><span class="fx-num">'+P.clock(x.start)+' to '+P.clock(x.end)+'</span><span>'+esc(x.reason)+'</span></div></div></li>').join('')+'</ul>':K.empty(items.length?'No task fits in the time left today':'No open task needs a place today'))+
   (result.unplaced.length?'<h3>Did not fit</h3><ul class="fx-list">'+result.unplaced.map((u,i)=>'<li class="fx-row f03-unfit" data-task="'+esc(u.item.ref)+'" data-i="'+i+'"><div class="grow"><span class="title">'+esc(u.item.title)+'</span><div class="fx-meta"><span>'+esc(u.why)+'</span><span>'+u.item.minutes+' min</span></div></div><div class="f03-chips">'+(u.split&&!u.item.part?'<button type="button" class="fx-btn small" data-fit="split">Split into '+u.split+'</button>':'')+'<button type="button" class="fx-btn small" data-fit="shorten">Shorten</button><button type="button" class="fx-btn small" data-fit="date">Change due date</button><button type="button" class="fx-btn quiet small" data-fit="leave">Leave unplaced</button></div></li>').join('')+'</ul>':''))
  const n=result.placed.filter(x=>!off.has(x.id)).length
  api.setActions([{label:'Cancel'},...(n?[{label:'Add '+plural(n,'block'),primary:true,run:accept}]:[])])
 }
 const accept=()=>{
  const out=P.accept(result.placed.filter(x=>!off.has(x.id)))
  if(!out.ok){showToast(out.problem||'This time is taken now','error');draw();return}
  if(out.taken.length){items=out.taken.map(x=>x.item);showToast(plural(out.taken.length,'task')+' lost its place. Here is a new one.','warning');readPlans();draw();return}
  api.close()
 }
 api.body.addEventListener('change',e=>{const el=/** @type {any} */(e.target);if(el.dataset.pick){if(el.checked)off.delete(el.dataset.pick);else off.add(el.dataset.pick);draw()}})
 K.on(api.body,'click','[data-fit]',async(/** @type {any} */el)=>{
  const u=result.unplaced[+el.closest('[data-i]').dataset.i],t=find(u.item.ref),how=el.dataset.fit,swap=()=>{items=items.map(x=>x.key===u.item.key?{...itemOf(find(x.ref),x.order[0],x.tier)}:x)}
  if(how==='leave')left.add(u.item.key)
  if(how==='split')items=items.flatMap(x=>x.key===u.item.key?P.split(x,u.split):[x])
  if(how==='shorten'&&t&&await askEstimate(t))swap()
  if(how==='date'&&t&&await askDate(t))swap()
  draw()
 })
 draw()
}
const askEstimate=async(t,most)=>{
 const v=await ui.form({title:'Shorten '+titleOf(t),fields:[{name:'minutes',label:'Minutes left to do',type:'number',min:5,max:1440,value:most||P.left(t),required:true}]});if(!v)return false
 return edit(t.id,'Estimate changed',x=>{x.estimatedMinutes=P.tracked(t)+Math.round(+v.minutes)}).ok
}
const askDate=async t=>{const v=await ui.form({title:'Change due date',fields:[{name:'date',label:'Due date',type:'date',value:t.dueDate||localDate(),required:true}]});return v?edit(t.id,'Due date changed',x=>setDue(x,v.date)).ok:false}
function gapsFor(item,t){
 const today=localDate(),stop=item.before?.slice(0,10),end=stop?stop<add(today,14)?stop:add(today,14):add(today,7),out=[];let longest=0
 for(let d=today;d<=end&&out.length<3;d=add(d,1))for(const g of P.gaps(d,{min:5})){
  const a=Math.max(g.start,item.window?.start??0),b=Math.min(g.end,item.window?.end??1440,d===stop?P.mins(item.before.slice(11)):1440)
  longest=Math.max(longest,b-a)
  if(b-a>=item.minutes&&out.length<3)out.push({id:item.key+'@'+d+a,item,date:d,start:a,end:a+item.minutes,reason:item.reason,full:P.capacity(d,d).days[0].freeMin<item.minutes})
 }
 return{out,longest,end}
}
// The fewest parts that all find a place.
function splitFor(item,found){
 if(found.longest<25)return 0
 for(let n=Math.max(2,Math.ceil(item.minutes/found.longest));n<=12&&item.minutes/n>=25;n++)if(!P.propose({items:P.split(item,n),from:localDate(),to:found.end}).unplaced.length)return n
 return 0
}
function placeSheet(id){
 const t=find(id);if(!t)return gone()
 const api=ui.sheet({title:'Place '+titleOf(t),kind:'sheet',content:body=>{body.classList.add('f03-sheet')},onClose:()=>paint()})
 let found={out:[],longest:0,end:''}
 const draw=()=>{
  const item=itemOf(find(id));found=gapsFor(item,t)
  const parts=found.out.length?0:splitFor(item,found)
  K.draw(api.body,'<p class="fx-note">'+item.minutes+' minutes left to do</p>'+(found.out.length?'<div class="f03-gaps">'+found.out.map((g,i)=>'<button type="button" class="fx-btn fx-proposed" data-gap="'+i+'"><span>'+esc(slotText(g))+(g.full?' <small>Over your daily limit</small>':'')+'</span></button>').join('')+'</div>':
   '<p>'+esc(found.longest?'Longer than any gap before '+dayText(found.end):'No gap before '+dayText(found.end))+'</p><div class="f03-chips">'+(parts>1?'<button type="button" class="fx-btn small" data-fix="split" data-parts="'+parts+'">Split into '+parts+'</button>':'')+'<button type="button" class="fx-btn small" data-fix="shorten">Shorten</button><button type="button" class="fx-btn small" data-fix="date">Change due date</button><button type="button" class="fx-btn quiet small" data-fix="leave">Leave unplaced</button></div>'))
 }
 K.on(api.body,'click','[data-gap]',(/** @type {any} */el)=>{const out=P.accept([found.out[+el.dataset.gap]],{label:'Task placed'});if(out.ok)api.close();else{showToast(out.problem,'error');draw()}})
 K.on(api.body,'click','[data-fix]',async(/** @type {any} */el)=>{
  const how=el.dataset.fix
  if(how==='leave')return api.close()
  if(how==='split'){
   const item=itemOf(find(id)),r=P.propose({items:P.split(item,+el.dataset.parts),from:localDate(),to:found.end})
   if(!r.placed.length){showToast(r.unplaced[0]?.why||'No part fits','warning');return}
   K.draw(api.body,'<p class="fx-note">Nothing is planned until you add it.</p><ul class="fx-list">'+r.placed.map(x=>'<li class="fx-row fx-proposed"><div class="grow"><span class="title">Part '+x.item.part+'</span><div class="fx-meta"><span>'+esc(slotText(x))+'</span></div></div></li>').join('')+'</ul>'+(r.unplaced.length?'<p class="fx-note">'+plural(r.unplaced.length,'part')+' did not fit. '+esc(r.unplaced[0].why)+'</p>':''))
   api.setActions([{label:'Cancel'},{label:'Add '+plural(r.placed.length,'block'),primary:true,run:()=>{const out=P.accept(r.placed);if(out.ok)api.close();else showToast(out.problem,'error')}}]);return
  }
  if(how==='shorten')await askEstimate(t,found.longest||undefined)
  if(how==='date')await askDate(t)
  draw()
 })
 draw()
}

// ---------- Order and weights ----------

const WEIGHTS=[['due','Due or overdue'],['later','Due later'],['priority','Priority'],['exam','Exam near'],['behind','Behind target'],['age','Open a while']]
function whySheet(id){
 const api=ui.sheet({title:'Why this order',kind:sheetKind(),content:body=>{body.classList.add('f03-sheet')},onClose:()=>paint()})
 const draw=()=>{
  const p=prefs(),r=rows().find(x=>String(x.task.id)===String(id))||settle(rows()).find(x=>x.group==='next')
  K.draw(api.body,(r?'<section class="f03-block" data-task="'+esc(r.task.id)+'"><h3>'+esc(titleOf(r.task))+'</h3>'+(r.placed?'<p class="fx-note">Placed by you '+'<button type="button" class="fx-btn small" data-why="unplace">Reset</button></p>':'')+'<ul class="f03-factors">'+r.factors.map(f=>'<li><span>'+esc(f.name)+'<small>'+esc(f.text)+'</small></span>'+K.meter({value:f.points,max:f.max||1,label:f.points+' of '+f.max+' points'})+'<b class="fx-num" data-points>'+f.points+'</b><small class="fx-num">of '+f.max+'</small></li>').join('')+'<li class="total"><span>Total</span><i></i><b class="fx-num" data-total>'+r.points+'</b><small></small></li></ul></section>':'')+
   '<p class="fx-note">Pinned, overdue and due today come first. Tasks for an exam within 7 days come next. Points decide the rest.</p><section class="f03-block"><header><h3>Weights</h3><button type="button" class="fx-btn small" data-why="reset">Reset</button></header><div class="f03-cells">'+
   WEIGHTS.map(([k,l])=>'<label class="f03-field"><span>'+l+'</span><input class="fx-input" type="number" min="0" max="100" data-weight="'+k+'" value="'+p.weights[k]+'"></label>').join('')+'</div></section>'+
   [['ranking','Rank tasks for me'],['estimates','Suggest estimates'],['overdue','Show the overdue banner']].map(([k,l])=>'<label class="f03-switch"><span>'+l+'</span><input type="checkbox" data-switch="'+k+'"'+(p.switches[k]?' checked':'')+'></label>').join(''))
 }
 api.body.addEventListener('change',e=>{
  const el=/** @type {any} */(e.target)
  if(el.dataset.weight){const n=+el.value;if(el.value===''||!(n>=0&&n<=100)){el.setAttribute('aria-invalid','true');showToast('Use 0 to 100','warning');return}reorder();setPrefs('Weight changed',p=>{p.weights={...p.weights,[el.dataset.weight]:n}})}
  if(el.dataset.switch){reorder();setPrefs('Setting changed',p=>{p.switches={...p.switches,[el.dataset.switch]:el.checked}})}
  draw()
 })
 K.on(api.body,'click','[data-why]',(/** @type {any} */el)=>{if(el.dataset.why==='reset'){reorder();setPrefs('Weights reset',p=>{delete p.weights})}else unplace(el.closest('[data-task]').dataset.task);draw()})
 draw()
}
const unplace=id=>{reorder();edit(id,'Place reset',t=>{delete t.rankPin})}

// ---------- Popovers ----------

function repeatPop(anchor,apply,current,task){
 let days=[...(current?.days||[])]
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f03-pop')
  const next=task&&current?nextDate(task):null
  el.innerHTML='<div class="f03-days" role="group" aria-label="Weekdays">'+WEEK.map(d=>'<button type="button" class="fx-btn small" data-day="'+d+'" aria-pressed="'+days.includes(d)+'">'+NAMES[d]+'</button>').join('')+'</div><div class="f03-chips"><button type="button" class="fx-btn quiet small" data-set="0123456">Every day</button><button type="button" class="fx-btn quiet small" data-set="12345">Weekdays</button></div>'+
   field('End date','<input class="fx-input" type="date" data-until value="'+esc(current?.until||'')+'">')+'<p class="fx-note">'+(current?esc(next?'Next '+dayText(next):'This is the last one'):'The next copy appears when you finish this one')+'</p><div class="f03-chips"><button type="button" class="fx-btn primary small" data-save>Save</button>'+(next?'<button type="button" class="fx-btn small" data-skip>Skip this one</button>':'')+(current?'<button type="button" class="fx-btn quiet small" data-stop>Stop repeating</button>':'')+'</div>'
  const mark=()=>el.querySelectorAll('[data-day]').forEach((/** @type {any} */b)=>b.setAttribute('aria-pressed',String(days.includes(+b.dataset.day))))
  el.addEventListener('click',e=>{
   const b=/** @type {any} */(e.target).closest('button');if(!b)return
   if(b.dataset.day){const d=+b.dataset.day;days=days.includes(d)?days.filter(x=>x!==d):[...days,d];mark()}
   if(b.dataset.set){days=[...b.dataset.set].map(Number);mark()}
   if('save'in b.dataset){const until=/** @type {any} */(el.querySelector('[data-until]')).value;close();const next={...current,days};if(until)next.until=until;else delete next.until;apply(days.length?next:null)}
   if('stop'in b.dataset){close();apply(null)}
   if('skip'in b.dataset){close();edit(task.id,'Skipped. Now due '+dayText(next),t=>setDue(t,next))}
  })
 },{label:'Repeat'})
}
const applyRepeat=(t,r)=>{setRepeat(t,r);if(r&&!t.dueDate)setDue(t,Array.from({length:7},(_,i)=>add(localDate(),i)).find(k=>r.days.includes(S.parseDay(k).getDay())))}
function reminderPop(anchor,id){
 const t=find(id)
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f03-pop')
  const ask='Notification'in window&&Notification.permission==='default'
  el.innerHTML=(t.dueDate?'<div class="f03-chips">'+[[0,'When due'],[1,'1 hour before'],[3,'3 hours before'],[24,'1 day before'],[48,'2 days before']].map(([h,l])=>'<button type="button" class="fx-btn small" data-hours="'+h+'" aria-pressed="'+(t.reminderHours===h)+'">'+l+'</button>').join('')+'</div>':'')+
   field('Date and time','<input class="fx-input" type="datetime-local" data-at value="'+esc(t.reminderAt||'')+'">')+'<p class="fx-note">The app must be open for a reminder to show.</p><div class="f03-chips"><button type="button" class="fx-btn primary small" data-save>Save</button>'+(t.reminderAt?'<button type="button" class="fx-btn quiet small" data-off>Remove</button>':'')+(ask?'<button type="button" class="fx-btn quiet small" data-allow>Allow notifications</button>':'')+'</div>'
  el.addEventListener('click',e=>{
   const b=/** @type {any} */(e.target).closest('button');if(!b)return
   if(b.dataset.hours){close();setReminderBefore(id,+b.dataset.hours)}
   if('save'in b.dataset){const at=/** @type {any} */(el.querySelector('[data-at]')).value;if(!at)return;close();edit(id,'Reminder set',x=>setReminder(x,{at}))}
   if('off'in b.dataset){close();edit(id,'Reminder removed',x=>setReminder(x))}
   if('allow'in b.dataset)Notification.requestPermission().then(()=>b.remove())
  })
 },{label:'Reminder'})
}
const setReminderBefore=(id,h)=>edit(id,'Reminder set',t=>setReminder(t,{hours:h}))
function afterPop(anchor,id){
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f03-pop')
  el.innerHTML='<input class="fx-input" type="search" aria-label="Find the earlier task" placeholder="Find the earlier task"><div class="f03-pick-list"></div>'
  const input=/** @type {any} */(el.firstElementChild),box=el.lastElementChild
  const draw=()=>{const q=input.value.toLowerCase(),list=todos.filter(t=>isOpen(t)&&String(t.id)!==String(id)&&(titleOf(t)+' '+t.subject).toLowerCase().includes(q)).slice(0,20);box.innerHTML=list.map(t=>'<button type="button" class="fx-btn quiet" data-on="'+esc(t.id)+'"><span>'+esc(titleOf(t))+'</span></button>').join('')||'<p class="fx-note">No other open task</p>'}
  input.oninput=draw;draw()
  box.addEventListener('click',e=>{const b=/** @type {any} */(e.target).closest('[data-on]');if(b){close();depend(id,b.dataset.on)}})
 },{label:'Earlier task'})
}
const linkForm=async(id,i)=>{
 const t=find(id);if(!t)return gone()
 const old=t.links?.[i],v=await ui.form({title:old?'Edit link':'Add link',action:old?'Save':'Add link',fields:[{name:'url',label:'Address',type:'url',value:old?.url||'https://',required:true,validate:x=>safeTaskUrl(x)?'':'Use an address that starts with http or https'},{name:'label',label:'Label',value:old?.label||''}]})
 if(!v)return
 edit(id,old?'Link changed':'Link added',x=>{const link={...(old||{id:S.uid('lk-')}),url:safeTaskUrl(v.url),label:v.label||'Resource'};x.links=old?x.links.map((l,n)=>n===i?link:l):[...(x.links||[]),link]})
}
const dropLink=(id,i)=>{if(find(id)?.links?.[i])edit(id,'Link removed',t=>{t.links=t.links.filter((_,n)=>n!==i);if(!t.links.length)delete t.links})}
function sessionsSheet(id){
 const t=find(id);if(!t)return gone()
 const api=ui.sheet({title:'Time on '+titleOf(t),kind:'sheet',content:body=>{body.classList.add('f03-sheet')},onClose:()=>paint(),actions:[{label:'Add time',run:async()=>{await addTime(id);draw()}},{label:'Done',primary:true}]})
 const draw=()=>{
  const list=S.sessions.list({taskId:t.id}),f=timeFact(find(id)||t)
  K.draw(api.body,(f?'<p>'+esc(f.text)+'</p>':'')+(list.length?'<ul class="fx-list">'+list.map(s=>'<li class="fx-row" data-session="'+esc(s.id)+'"><div class="grow"><span class="title">'+esc(dayText(S.sessions.day(s)))+'</span><div class="fx-meta"><span>'+esc(ui.hours(s.durationSec))+'</span>'+(s.rating?'<span>Rated '+s.rating+' of 5</span>':'')+(s.note?'<span>'+esc(s.note)+'</span>':'')+'</div></div><button type="button" class="fx-btn small" data-time="fix">Change</button><button type="button" class="fx-btn quiet small" data-time="drop">Remove</button></li>').join('')+'</ul>':K.empty('No time recorded. Press Start on the task, or add time.')))
 }
 K.on(api.body,'click','[data-time]',async(/** @type {any} */el)=>{
  const s=S.sessions.get(el.closest('[data-session]').dataset.session);if(!s)return draw()
  if(el.dataset.time==='drop')S.sessions.remove(s.id)
  else{const v=await ui.form({title:'Change length',fields:[{name:'minutes',label:'Minutes',type:'number',min:1,max:1440,value:Math.round(s.durationSec/60),required:true}]});if(v){
   // A longer session keeps its end when it would otherwise run past now.
   const sec=Math.round(+v.minutes)*60,end=S.sessions.end?.(s)||s.start+s.durationSec*1000
   const r=S.sessions.correct(s.id,{durationSec:sec,...(s.start+sec*1000>Date.now()&&{start:end-sec*1000})})
   if(!r.ok)showToast(r.problem||'This session was not changed','error')
  }}
  draw()
 })
 draw()
}
const addTime=async id=>{
 const t=find(id);if(!t)return gone()
 const v=await ui.form({title:'Add time',action:'Add time',fields:[{name:'minutes',label:'Minutes',type:'number',min:1,max:1440,value:30,required:true},{name:'date',label:'Date',type:'date',value:localDate(),required:true,validate:x=>x>localDate()?'Choose today or an earlier date':''}]});if(!v)return
 const sec=Math.round(+v.minutes)*60
 S.undo.run('Time added',()=>S.sessions.add({subject:t.subject,taskId:t.id,durationSec:sec,start:v.date===localDate()?Date.now()-sec*1000:S.parseDay(v.date).getTime()+432e5,source:'log'}))
}

// ---------- Templates and archive ----------

const customs=()=>S.read('customTemplates_v1',[])
function loadTemplates(){
 for(let i=todoTemplates.length-1;i>=0;i--)if(/** @type {any} */(todoTemplates[i]).custom)todoTemplates.splice(i,1)
 todoTemplates.push(...customs().map(x=>({...x,custom:true})))
}
const saveTemplates=(label,fn)=>S.undo.run(label,()=>{S.write('customTemplates_v1',fn(structuredClone(customs())));loadTemplates()})
const templateTasks=list=>list.map(t=>({task:titleOf(t),subject:t.subject,priority:normalizedTaskPriority(t.priority),category:t.category||null}))
function addTemplate(tpl,picks){
 S.undo.run('Added '+plural(picks.length,'task')+' from "'+tpl.name+'"',()=>{for(const x of picks)S.quietly(()=>createTasks({task:x.task,subjects:[x.subject],priority:x.priority,category:x.category,dueDate:localDate()}));save()},{message:'Added '+plural(picks.length,'task')+' from "'+tpl.name+'"'})
}
function templatesSheet(){
 const api=ui.sheet({title:'Templates',kind:'sheet',content:body=>{body.classList.add('f03-sheet')},onClose:()=>paint(),actions:[{label:'New template',run:async()=>{await newTemplate();draw()}},{label:'Close',primary:true}]})
 const fallback=lastSubject()?.code||firstSubject()
 const draw=()=>K.draw(api.body,todoTemplates.map((/** @type {any} */x,i)=>'<details data-key="tpl'+esc(x.id||i)+'" data-tpl="'+i+'"><summary>'+esc(x.name)+' <small class="fx-note">'+plural(x.tasks.length,'task')+'</small></summary><ul class="fx-list">'+x.tasks.map((t,n)=>'<li class="fx-row"><input type="checkbox" checked data-n="'+n+'" aria-label="Add '+esc(t.task)+'"><span class="grow">'+esc(t.task)+'</span><select class="fx-input" aria-label="Subject for '+esc(t.task)+'">'+ui.subjectOptions(Object.hasOwn(allocation,t.subject)?t.subject:fallback,{add:false})+'</select></li>').join('')+'</ul><div class="f03-chips"><button type="button" class="fx-btn primary small" data-tact="add">Add ticked tasks</button><button type="button" class="fx-btn small" data-tact="copy">Duplicate</button>'+(x.custom?'<button type="button" class="fx-btn small" data-tact="edit">Edit</button><button type="button" class="fx-btn quiet small" data-tact="drop">Delete</button>':'')+'</div></details>').join(''))
 K.on(api.body,'click','[data-tact]',async(/** @type {any} */el)=>{
  const box=el.closest('[data-tpl]'),x=/** @type {any} */(todoTemplates[+box.dataset.tpl]),how=el.dataset.tact
  if(how==='add'){
   const picks=[...box.querySelectorAll('li')].filter(li=>li.querySelector('input').checked).map(li=>({...x.tasks[+li.querySelector('input').dataset.n],subject:li.querySelector('select').value}))
   if(!picks.length){showToast('Tick at least one task','warning');return}
   addTemplate(x,picks);api.close();return
  }
  if(how==='copy')saveTemplates('Template duplicated',list=>[...list,{...structuredClone(x),id:S.uid('tt-'),name:x.name+' copy',custom:true}])
  if(how==='drop')saveTemplates('Template deleted',list=>list.filter(y=>y.id!==x.id))
  if(how==='edit')await editTemplate(x)
  draw()
 })
 draw()
}
const editTemplate=tpl=>new Promise(resolve=>{
 let tasks=structuredClone(tpl.tasks)
 const api=ui.sheet({title:'Edit template',kind:'sheet',onClose:()=>resolve(true),content:body=>{body.classList.add('f03-sheet')},actions:[{label:'Cancel'},{label:'Save',primary:true,run:()=>{
  read();const name=/** @type {any} */(api.body.querySelector('[data-name]')).value.trim(),good=tasks.filter(t=>t.task)
  if(!name||!good.length){showToast(name?'Keep at least one task':'Enter a name','warning');return}
  saveTemplates('Template saved',list=>list.some(x=>x.id===tpl.id)?list.map(x=>x.id===tpl.id?{...x,name,tasks:good}:x):[...list,{id:tpl.id,name,tasks:good,custom:true}]);api.close()}}]})
 const read=()=>{tasks=[...api.body.querySelectorAll('li')].map((/** @type {any} */li,i)=>({...tasks[i],task:li.querySelector('input').value.trim(),...Object.fromEntries([...li.querySelectorAll('select')].map(x=>[x.name,x.value||(x.name==='category'?null:'')]))}))}
 let name=tpl.name
 const draw=()=>{K.draw(api.body,field('Name','<input class="fx-input" data-name value="'+esc(name)+'">')+'<ul class="fx-list f03-tpl">'+tasks.map((t,i)=>'<li class="fx-row"><input class="fx-input" aria-label="Task '+(i+1)+'" value="'+esc(t.task)+'"><select class="fx-input" name="subject" aria-label="Subject">'+ui.subjectOptions(t.subject||'',{any:'Choose when adding',add:false})+'</select><select class="fx-input" name="priority" aria-label="Priority">'+options([['High','High'],['Medium','Medium'],['Low','Low']],normalizedTaskPriority(t.priority))+'</select><select class="fx-input" name="category" aria-label="Category">'+options(CATEGORIES,t.category||'')+'</select><button type="button" class="fx-btn quiet small" data-drop="'+i+'">Remove</button></li>').join('')+'</ul><button type="button" class="fx-btn small" data-new>Add a task</button>')}
 api.body.addEventListener('click',e=>{const b=/** @type {any} */(e.target).closest('[data-drop],[data-new]');if(!b)return;read();name=/** @type {any} */(api.body.querySelector('[data-name]')).value;if('new'in b.dataset)tasks.push({task:'',subject:'',priority:'Medium',category:null});else tasks.splice(+b.dataset.drop,1);api.body.replaceChildren();draw()})
 draw()
})
async function newTemplate(from){
 const list=from||todos.filter(t=>live(t)&&!hub(t)).slice(0,12)
 await editTemplate({id:S.uid('tt-'),name:'',tasks:list.length?templateTasks(list):[{task:'',subject:'',priority:'Medium',category:null}]})
}
function showArchiveSheet(){
 if(archiveApi)return archiveApi.draw()
 const api=ui.sheet({title:'Archived tasks',kind:'sheet',content:body=>{body.classList.add('f03-sheet')},onClose:()=>{archiveApi=null;paint()}})
 const list=()=>todos.filter(t=>t.archived&&!t.ritual?.skipped)
 const draw=()=>{const all=list();const top=api.body.scrollTop
  K.draw(api.body,all.length?'<ul class="fx-list">'+all.map(t=>'<li class="fx-row" data-task="'+esc(t.id)+'"><div class="grow"><span class="title">'+esc(titleOf(t))+'</span><div class="fx-meta"><span>'+esc(t.subject||'Other')+'</span><span>'+esc(t.completed?'Finished':dueText(t))+'</span></div></div><button type="button" class="fx-btn small" data-arch="restore">Restore</button><button type="button" class="fx-btn quiet small" data-arch="drop">Delete</button></li>').join('')+'</ul>':K.empty('Archived tasks appear here'))
  api.body.scrollTop=top;api.setActions([...(all.length?[{label:'Delete all',danger:true,run:()=>{clearAll();draw()}}]:[]),{label:'Close'}])}
 archiveApi={draw,api}
 K.on(api.body,'click','[data-arch]',(/** @type {any} */el)=>{const t=find(el.closest('[data-task]').dataset.task);if(t){if(el.dataset.arch==='restore')archive([t],false);else remove(new Set([t.id]))}draw()})
 draw()
}
const clearAll=()=>remove(new Set(todos.filter(t=>t.archived&&!t.ritual?.skipped).map(t=>t.id)))

// ---------- Bulk changes ----------

const chosen=()=>todos.filter(t=>selectedTodos.has(t.id))
function bulk(fn,locks=true){
 const list=chosen(),skip=locks?list.filter(hub):[],go=list.filter(t=>!skip.includes(t))
 const text=go.length+' changed'+(skip.length?', '+plural(skip.length,'Hub task')+' skipped':'')
 if(!go.length){showToast(text,'info');return}
 S.undo.run(text,()=>{go.forEach(fn);save()},{message:text})
}
const endSelect=()=>{selectedTodos.clear();bulkMode=false;paint()}
const choose=(anchor,label,items,fn)=>ui.menu(anchor,items.map(([v,l])=>({label:l,run:()=>fn(v)})),label)
const asked=async(title,f)=>(await ui.form({title,fields:[{name:'v',...f}]}))
const bulkActs={
 bulkdone(){const list=chosen().filter(t=>!t.completed);if(!list.length)return;const r=completeMany(list,true);if(r.blocked)showToast(r.done+' done, '+r.blocked+' waiting for another task','info');endSelect()},
 async bulkdue(){const v=await asked('Due date',{label:'Due date',type:'date',value:localDate(),hint:'Leave empty to remove the date'});if(v)bulk(t=>setDue(t,v.v))},
 bulksubject(el){choose(el,'Subject',[...S.subjects.list().filter(x=>x.id!=='s-other').map(x=>[x.code,x.code]),['Other','Other']],code=>bulk(t=>setSubject(t,code),false))},
 bulkpriority(el){choose(el,'Priority',['High','Medium','Low'].map(x=>[x,x]),v=>bulk(t=>{t.priority=v},false))},
 async bulkestimate(){const v=await asked('Estimate',{label:'Estimate',placeholder:'50m or 1h 20m',required:true,validate:x=>parseTodoEstimate(x)?'':'Try 50m or 1h 20m'});if(v)bulk(t=>{t.estimatedMinutes=parseTodoEstimate(v.v)},false)},
 bulkrepeat(el){repeatPop(el,r=>bulk(t=>applyRepeat(t,r)),null,null)},
 bulkarchive(){const list=chosen();if(list.length)archive(list);endSelect()},
 bulkdelete(){if(selectedTodos.size)remove(new Set(selectedTodos));endSelect()},
 bulktemplate(){const list=chosen();if(list.length)newTemplate(list)}
}

// ---------- Fields ----------

const setSubject=(t,code)=>{t.subject=code;const x=S.subjects.byCode(code);if(x&&x.id!=='s-other')t.subjectId=x.id;else delete t.subjectId}
const free=id=>!hub(find(id)||{})
const setter=fn=>(id,v)=>{const t=find(id);if(t){fn(t,v);save()}}
ui.editable('task',{
 title:{label:'Title',required:true,get:id=>titleOf(find(id)),validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter((t,v)=>{t.task=v})},
 subject:{label:'Subject',type:'subject',get:id=>find(id)?.subject||'Other',set:setter(setSubject)},
 due:{label:'Due date',type:'date',get:id=>find(id)?.dueDate||'',validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter(setDue)},
 time:{label:'Exact time',type:'time',get:id=>find(id)?.dueTime||'',validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter((t,v)=>{t.dueTime=v||null;if(v)t.dueWindow=null;setDue(t,t.dueDate||(v?localDate():null))})},
 window:{label:'Time of day',type:'select',get options(){return windows()},get:id=>find(id)?.dueWindow||'',validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter((t,v)=>{t.dueWindow=v||null;if(v)t.dueTime=null;setDue(t,t.dueDate||(v?localDate():null))})},
 priority:{label:'Priority',type:'select',options:['High','Medium','Low'],get:id=>normalizedTaskPriority(find(id)?.priority),set:setter((t,v)=>{t.priority=v})},
 estimate:{label:'Estimate',placeholder:'50m or 1h 20m',get:id=>{const n=+find(id)?.estimatedMinutes||0;return n?span(Math.round(n)):''},validate:v=>!v||parseTodoEstimate(v)?'':'Try 50m or 1h 20m',set:setter((t,v)=>{t.estimatedMinutes=v?parseTodoEstimate(v):null})},
 category:{label:'Category',type:'select',options:CATEGORIES,get:id=>find(id)?.category||'',set:setter((t,v)=>{t.category=v||null})},
 list:{label:'List',type:'select',options:[['study','Study'],['other','Other']],get:id=>listOf(find(id)||{}),validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter((t,v)=>{t.kind=v})}
})
const stepAt=id=>{const[task,i]=id.split('~');return{t:find(task),i:+i}}
ui.editable('step',{text:{label:'Step',required:true,get:id=>{const{t,i}=stepAt(id);return steps(t||{})[i]?.text||''},set:(id,v)=>{const{t,i}=stepAt(id);if(t?.subtasks?.[i]){t.subtasks[i].text=v;save()}}}})

// ---------- Actions ----------

const setBulk=on=>{bulkMode=on;selectedTodos.clear();paint()}
const pickId=id=>{const t=find(id);if(!t)return;if(selectedTodos.has(t.id))selectedTodos.delete(t.id);else selectedTodos.add(t.id);paint()}
const setSort=v=>{reorder();setPrefs('Sorted by '+SORTS.find(x=>x[0]===v)[1].toLowerCase(),p=>{p.sort=v;if(v==='rank')p.switches={...p.switches,ranking:true}},{toast:false})}
const setFocus=id=>{const t=find(id),on=!!t&&!t.isFocusTodo;S.undo.run(on?'Main focus set':'Main focus cleared',()=>{for(const x of todos)if(x.isFocusTodo)x.isFocusTodo=false;if(on)t.isFocusTodo=true;save()})}
const pin=id=>{const t=find(id);if(t){reorder();edit(id,t.pinned?'Task unpinned':'Task pinned',x=>{x.pinned=!x.pinned})}}
function moveDates(list){
 const dates=newDates(list)
 reorder()
 S.undo.run(list.length===1?'Moved to '+dayText(dates[list[0].id]):plural(list.length,'task')+' moved',()=>{for(const t of list){setDue(t,dates[t.id]);delete moves[t.id]}save()})
}
async function viewsMenu(el){
 const list=prefs().views
 ui.menu(el,[{label:'Save this view',run:async()=>{const v=await ui.form({title:'Save this view',action:'Save view',fields:[{name:'name',label:'Name',required:true,value:[STATUS.find(x=>x[0]===view.status)[1],view.subjectId&&subjectName(),view.priority].filter(Boolean).join(' ')}]});if(v)setPrefs('View saved',p=>{p.views=[...(p.views||[]),{id:S.uid('vw-'),name:v.name,filters:{...view}}]})}},
  ...list.map(x=>({label:'Edit '+x.name,run:async()=>{const v=await ui.form({title:'Edit view',fields:[{name:'name',label:'Name',value:x.name,required:true},{name:'now',label:'Use the filters on screen now',type:'checkbox',value:false}],extra:{label:'Delete',danger:true,run:()=>setPrefs('View deleted',p=>{p.views=p.views.filter(y=>y.id!==x.id)})}});if(v)setPrefs('View changed',p=>{p.views=p.views.map(y=>y.id===x.id?{...y,name:v.name,...(v.now&&{filters:{...view}})}:y)})}}))],'Saved views')
}
const subjectItems=()=>{const top=/** @type {any} */(window.v7)?._currentTop?.subject,x=top&&S.subjects.byCode(top);return[['','All subjects'],...(x?[[x.id,'Top subject, '+x.code]]:[]),...S.subjects.list().filter(y=>y.id!=='s-other').map(y=>[y.id,y.code+(y.name?' · '+y.name:'')]),['s-other','No subject']]}
function filterSheet(){
 const api=ui.sheet({title:'Filter tasks',kind:'sheet',content:body=>{body.classList.add('f03-sheet');const p=prefs()
  body.innerHTML=[['list','List',LISTS,view.list],['status','Status',STATUS,view.status],['subjectId','Subject',subjectItems(),view.subjectId],['priority','Priority',[['','Any priority'],['High','High'],['Medium','Medium'],['Low','Low']],view.priority],['sort','Sort',SORTS,sortNow()]].map(([k,l,o,v])=>field(l,'<select class="fx-input" data-f="'+k+'">'+options(o,v)+'</select>')).join('')+'<div class="f03-chips">'+'<button type="button" class="fx-btn small" data-views>Saved views</button></div>'
  body.addEventListener('change',e=>{const el=/** @type {any} */(e.target);if(!el.dataset.f)return;if(el.dataset.f==='sort')setSort(el.value);else setView({[el.dataset.f]:el.value})})
  body.querySelector('[data-views]').addEventListener('click',e=>viewsMenu(e.currentTarget))},actions:[{label:'Clear filters',run:s=>{clearView();s.close()}},{label:'Show tasks',primary:true}]})
 return api
}
/** @type {Record<string,(el:any,id:any)=>any>} */
const acts={
 ...bulkActs,
 tick:(el,id)=>el.closest('.f03-row')&&!el.closest('.f03-open')?tickRow(id):toggle(id),
 select:(_,id)=>id!=null?pickId(id):setBulk(!bulkMode),
 selectall:()=>selectVisibleTasks(),
 play:(_,id)=>start(id),timers:(el,id)=>timerMenu(el,id),stop,timerpage:()=>jump('timer'),
 open:(_,id)=>reveal(id),sessions:(_,id)=>sessionsSheet(id),addtime:(_,id)=>addTime(id),
 why:(_,id)=>whySheet(id),update:()=>{reorder();paint()},unplace:(_,id)=>unplace(id),
 repeat:(el,id)=>{const t=find(id);repeatPop(el,r=>edit(id,r?'Repeat changed':'Repeat stopped',x=>applyRepeat(x,r)),repeatOf(t),t)},
 reminder:(el,id)=>reminderPop(el,id),after:(el,id)=>afterPop(el,id),clearafter:(_,id)=>depend(id,null),
 useestimate:(el,id)=>edit(id,'Estimate changed',t=>{t.estimatedMinutes=+el.dataset.min}),
 step:(el,id)=>tickStep(id,+el.closest('[data-step]').dataset.step),
 stepmenu(el,id){const li=el.closest('[data-step]'),i=+li.dataset.step,n=steps(find(id)).length;ui.menu(el,[{label:'Rename',run:()=>ui.edit(li.querySelector('[data-edit]'))},{label:'Move up',disabled:!i,run:()=>moveStep(id,i,i-1)},{label:'Move down',disabled:i===n-1,run:()=>moveStep(id,i,i+1)},{label:'Delete',danger:true,run:()=>dropStep(id,i)}],'Step')},
 addlink:(_,id)=>linkForm(id),editlink:(el,id)=>linkForm(id,+el.dataset.i),droplink:(el,id)=>dropLink(id,+el.dataset.i),
 place:(_,id)=>placeSheet(id),unplan:el=>P.removeBlock({date:el.dataset.date,id:el.dataset.block}),
 duplicate:(_,id)=>duplicate(id),focus:(_,id)=>setFocus(id),archive:(_,id)=>archive([find(id)]),delete:(_,id)=>remove(new Set([find(id)?.id])),
 fit:()=>fitSheet(),tools:el=>ui.menu(el,[{label:'Templates',run:templatesSheet},{label:'Archived tasks',run:showArchiveSheet},{label:'Order and weights',run:()=>whySheet()},{label:'Quick timer',detail:'15 to 90 minutes without a task',run:()=>ui.menu(host.querySelector('[data-act="tools"]'),[15,25,45,60,90].map(n=>({label:n+' minutes',run:()=>startPresetTimer(n)})),'Quick timer')}],'Tools'),
 bannerall:()=>{bannerAll=true;paint()},bannerless:()=>{bannerAll=false;paint()},moveall:()=>moveDates(overdueList()),
 move:(_,id)=>moveDates([find(id)]),drop:(_,id)=>archive([find(id)]),
 keep:(_,id)=>{S.undo.run('Kept as it is until tomorrow',()=>S.links.dismiss('overdue:'+id,{until:localDate()}));paint()},
 movedate(el,id){ui.popover(el,(box,close)=>{box.innerHTML='<input class="fx-input" type="date" aria-label="New date" min="'+localDate()+'" value="'+newDates(overdueList())[id]+'">';/** @type {any} */(box.firstChild).onchange=e=>{if(e.target.value>=localDate()){moves[id]=e.target.value;close();paint()}}},{label:'New date'})},
 statusmenu:el=>choose(el,'Status',STATUS,v=>setView({status:v})),subjectmenu:el=>choose(el,'Subject',subjectItems(),v=>setView({subjectId:v})),
 prioritymenu:el=>choose(el,'Priority',[['','Any priority'],['High','High'],['Medium','Medium'],['Low','Low']],v=>setView({priority:v})),
 sort:el=>choose(el,'Sort',SORTS,setSort),views:viewsMenu,filters:filterSheet,clear:clearView,
 useview:el=>{const v=prefs().views.find(x=>x.id===el.dataset.view);if(v)setView({status:'open',subjectId:'',priority:'',q:'',...v.filters})},
 everywhere:()=>setView({list:'all',status:'all',subjectId:'',priority:''}),
 showmore:el=>{shown[el.dataset.key]+=50;paint()},hint:()=>{savePrefs(p=>{p.hintSeen=true});paint()},addfocus:()=>line.focus(),
 progress:()=>{progressOpen=!progressOpen;paint()},subjecttasks:el=>setView({list:'study',status:'open',subjectId:el.dataset.subject}),
 more:()=>{more.open=!more.open;readLine();drawMore();if(more.open)/** @type {any} */(form.querySelector('[data-more-panel] button'))?.focus()},
 moresubject:el=>{const c=el.dataset.code;more.subjects=more.subjects.includes(c)?more.subjects.filter(x=>x!==c):[...more.subjects,c];readLine();drawMore()},
 lesssubject:el=>{more.subjects=more.subjects.filter(x=>x!==el.dataset.code);readLine();drawMore()},
 templates:templatesSheet,lastclear:()=>{noLast=true;readLine();line.focus()},
 lastpick:el=>choose(el,'Subject',S.subjects.list().filter(x=>x.id!=='s-other').map(x=>[x.code,x.code]),code=>{line.value=line.value.trim()+' '+code;readLine();line.focus()}),
 guess:el=>{line.value=line.value.trim()+' '+el.dataset.min+'m';readLine();line.focus()}
}
const idOf=el=>{const at=el.closest('[data-task],.f03-row');return at?at.dataset.task??at.dataset.id:undefined}
function listen(root){
 K.on(root,'click','[data-act]',(/** @type {any} */el,e)=>{e.stopPropagation();acts[el.dataset.act]?.(el,idOf(el))})
 root.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!e.target.dataset.newstep)return
  e.preventDefault();const id=e.target.dataset.newstep,text=e.target.value;e.target.value='';addStep(id,text)
  setTimeout(()=>{const n=root.querySelector('[data-newstep="'+CSS.escape(id)+'"]');if(n){n.value='';n.focus()}})
 })
 root.addEventListener('input',e=>{if(e.target.dataset.progress)e.target.nextElementSibling.textContent=e.target.value+'%'})
 root.addEventListener('change',e=>{if(e.target.dataset.progress)setProgress(e.target.dataset.progress,e.target.value)})
 // A cancelled inline edit leaves a redraw that waited for it.
 root.addEventListener('focusout',()=>setTimeout(()=>{if(root.querySelector('[data-stale]')||root.dataset.stale)paint()},60))
}
listen(host)
K.on(host,'click','[data-list]',(/** @type {any} */el)=>{noLast=false;setView({list:el.dataset.list})})
K.on(host,'click','[data-status]',(/** @type {any} */el)=>setView({status:el.dataset.status}))
K.on(host,'click','.f03-row',(/** @type {any} */row,e)=>{
 if(e.target.closest('button,a,input,select,label,.f03-open,.st-inline'))return
 if(bulkMode)pickId(row.dataset.id);else toggleOpen(row.dataset.id)
})
host.addEventListener('input',e=>{const el=/** @type {any} */(e.target);if(el.id==='f03Search'){view.q=el.value;shown.next=20;paint()}})
host.addEventListener('keydown',e=>{const el=/** @type {any} */(e.target);if(e.key==='Escape'&&el.id==='f03Search'&&view.q){e.preventDefault();el.value='';setView({q:''})}})

S.actions.register('task',t=>{
 const lock=hub(t),id=t.id,rank=visible()&&(sortNow()==='mine'||sortNow()==='rank'&&rows().some(r=>r.task===t&&r.group==='next'))
 return[{label:'Open',run:()=>reveal(id)},{label:t.completed?'Reopen':'Mark done',run:()=>toggle(id)},!t.completed&&!lock&&{label:'Place in free time',run:()=>placeSheet(id)},
  !t.completed&&{label:'Not today',run:()=>{reorder();S.today.notNow('task:'+id);paint()}},!t.completed&&{label:t.notDone?'Clear not done':'Mark not done',run:()=>markNotDone(id)},
  !t.completed&&{label:t.pinned?'Unpin':'Pin to top',run:()=>pin(id)},!t.completed&&{label:t.isFocusTodo?'Remove main focus':'Make main focus',run:()=>setFocus(id)},
  rank&&!t.completed&&{label:'Move up',run:()=>nudge(id,-1)},rank&&!t.completed&&{label:'Move down',run:()=>nudge(id,1)},rank&&!t.completed&&{label:'Move to top',run:()=>nudge(id,'top')},
  {label:'Duplicate',run:()=>duplicate(id)},{label:t.archived?'Restore':'Archive',run:()=>archive([t],!t.archived)},{label:'Delete',danger:true,run:()=>remove(new Set([id]))}]
})
S.onOpen('todos',target=>{if(target.kind==='task'&&target.record)reveal(target.record.id)})
for(const[id,title,words,run]of/** @type {any[]} */([['fit','Fit tasks into today','plan place today',fitSheet],['templates','Task templates','template',templatesSheet],['archive','Archived tasks','archive restore',showArchiveSheet],['order','Why this task order','rank weights',()=>whySheet()]]))S.commands.register({id:'f03-'+id,title,words:'task '+words,run:()=>{jump('todos');run()}})

const rowNow=()=>/** @type {any} */(document.activeElement)?.closest?.('[data-feature="F03"] .f03-row')
const onRow=()=>!!rowNow()
S.keys.register({key:'a',scope:'todos',label:'Add a task',run:()=>line.focus()})
for(const[key,label,run]of/** @type {any[]} */([
 ['Enter','Open the task',id=>bulkMode?pickId(id):toggleOpen(id)],[' ','Finish the task',id=>bulkMode?pickId(id):tickRow(id)],
 ['e','Edit the title',id=>{const el=rowNow().querySelector('[data-edit$=":title"]');if(el)ui.edit(el);else if(free(id))openRow(id)}],
 ['p','Start the task',id=>start(id)],['s','Select the task',id=>{if(!bulkMode)bulkMode=true;pickId(id)}],
 ['ArrowDown','Next task',()=>step(1)],['ArrowUp','Previous task',()=>step(-1)],
 ['Delete','Delete the task',id=>drop(id)],['Backspace','Delete the task',id=>drop(id)]]))S.keys.register({key,scope:'todos',label,when:onRow,run:()=>run(rowNow().dataset.id)})
const step=by=>{const all=/** @type {any[]} */([...host.querySelectorAll('.f03-row')]);all[all.indexOf(rowNow())+by]?.focus()}
const drop=id=>{const all=[...host.querySelectorAll('.f03-row')],at=all.indexOf(rowNow());remove(new Set([find(id)?.id]));/** @type {any} */([...host.querySelectorAll('.f03-row')][at]||line).focus()}

// ---------- Names other code calls ----------

const statusOf=f=>({active:'open',all:'all',today:'today',urgent:'urgent',overdue:'overdue',notdone:'notdone',duetoday:'today',stale:'stale'})[f]||'open'
S.tasks={
 filter:name=>{if(name==='suggested'){const x=S.subjects.byCode(/** @type {any} */(window.v7)?._currentTop?.subject);setView({status:'open',subjectId:x?.id||''})}else setView({status:name==='all'?'open':statusOf(name)})},
 fit:fitSheet,place:placeSheet,open:reveal
}
Object.assign(window,{
 createTasks(data){
  const task=String(data.task||'').trim(),subjects=[...new Set(data.subjects||[])].filter(x=>Object.hasOwn(allocation,x))
  if(!task||!subjects.length){showToast('Enter a task and select a subject','warning');return false}
  S.undo.run(subjects.length>1?'Task added to '+subjects.length+' subjects':'Task added',()=>{
   for(const subject of subjects){
    /** @type {any} */
    const t={id:nextTaskId(),task,subject,priority:normalizedTaskPriority(data.priority),kind:data.kind||'study',dueDate:data.dueDate||null,dueWindow:data.dueWindow||null,dueTime:data.dueTime||null,
     estimatedMinutes:Number(data.estimatedMinutes)>0?Math.round(Number(data.estimatedMinutes)):null,recurring:data.recurring||null,category:data.category||null,completed:false,accumulatedSeconds:0,lastStartTime:null,
     createdAt:new Date().toISOString(),subtasks:[],sessionNotes:[],sessionRatings:[],isFocusTodo:false}
    const x=S.subjects.byCode(subject);if(x&&x.id!=='s-other')t.subjectId=x.id
    const r=data.repeat||repeatOf(t);if(r)setRepeat(t,r)
    todos.unshift(t)
   }
   saveTodosState();renderTodos();updateDailyGoalProgress()
  })
  hapticFeedback('light')
  return true
 },
 changeTaskCompletion:changeCompletion,toggleComplete:toggle,setTodoDone(id,done){const t=find(id);if(!t)return;if(done){if(!t.completed)toggle(id)}else markNotDone(id)},
 removeTasks:remove,deleteTodo:id=>{remove(new Set([id]))},canCompleteTodo:canComplete,nextRecurringOccurrence:nextOccurrence,processRecurringTodos:processRepeats,
 renderTodos:paint,renderTodoKinds:paint,updateTagFilters:paint,updateFocusTodoSection:paint,renderBulkActionsBar:paint,
 resetTodoFormDefaults(){more=freshMore();noLast=false;readLine();drawMore()},
 todoWhenChanged(sel){more.window=sel.value==='__exact'?'':sel.value;more.time='';readLine();drawMore()},
 todoEstChanged(sel){if(+sel.value>0){line.value=line.value.trim()+' '+sel.value+'m';readLine()}},
 toggleMultiSubjectMode(){acts.more(null,null)},toggleTodoMultiSubjectChip(b){acts.moresubject({dataset:{code:b.dataset.subj||b.dataset.code}},null)},
 addTodo:submit,handleSearch:v=>setView({q:String(v||'').trim()}),handleTodoSearch:v=>setView({q:String(v||'').trim()}),
 clearSearch(){const g=byId('globalSearch');if(g instanceof HTMLInputElement)g.value='';setView({q:''})},
 filterByTag(tag){const x=S.subjects.byCode(tag);if(x)setView({subjectId:view.subjectId===x.id?'':x.id});else{const p=normalizedTaskPriority(tag);setView({priority:view.priority===p?'':p})}},
 filterTodos:f=>setView({status:statusOf(f)}),switchSubjectFilter:code=>setView({subjectId:code==='all'?'':S.subjects.byCode(code)?.id||'s-other'}),
 setTodoKind:k=>setView({list:k}),addLink:id=>linkForm(id),removeLink:dropLink,
 addSubtask(id){reveal(id);setTimeout(()=>/** @type {any} */(document.querySelector('[data-newstep="'+CSS.escape(String(id))+'"]'))?.focus())},toggleSubtask:tickStep,deleteSubtask:dropStep,
 setAsFocusTodo:setFocus,startFocusTodoTimer(){const t=todos.find(x=>x.isFocusTodo&&isOpen(x));if(t)start(t.id)},clearFocusTodo(){const t=todos.find(x=>x.isFocusTodo);if(t)setFocus(t.id)},
 showTodoTemplates:templatesSheet,applyTemplate(i){const x=todoTemplates[i];if(x)addTemplate(x,x.tasks.map(t=>({...t,subject:Object.hasOwn(allocation,t.subject)?t.subject:firstSubject()})))},createCustomTemplate:()=>newTemplate(),
 deleteCustomTemplate(i){const x=/** @type {any} */(todoTemplates[i]);if(x?.custom)saveTemplates('Template deleted',list=>list.filter(y=>y.id!==x.id))},loadCustomTemplates:loadTemplates,
 initTodoDragDrop(){},handleDragStart(){},handleDragOver(){},handleDrop(){},handleDragEnd(){},
 toggleBulkMode:()=>setBulk(!bulkMode),toggleTodoSelection:pickId,handleTodoRowClick:(_,id)=>{if(bulkMode)pickId(id);else toggleOpen(id)},
 selectVisibleTasks(){for(const el of host.querySelectorAll('.f03-row'))selectedTodos.add(find(/** @type {any} */(el).dataset.id).id);paint()},
 bulkComplete:bulkActs.bulkdone,bulkDelete:bulkActs.bulkdelete,bulkArchive:bulkActs.bulkarchive,clearSelection:endSelect,
 showArchive:showArchiveSheet,unarchiveTodo(id){const t=find(id);if(t)archive([t],false);archiveApi?.draw()},clearArchive:clearAll,autoSortTodos:()=>setSort('rank'),
 setTodoReminder(id,h){if(find(id)?.dueDate)setReminderBefore(id,+h)},setTodoProgress:setProgress,renderTodoProgressBar:t=>!t||t.progress==null?'':K.meter({value:progress(t),max:100,label:progress(t)+'% complete'}),
 setTodoDependency:depend,showDependencyPicker(id){reveal(id);setTimeout(()=>{const root=sheet?.api.body||host,el=root.querySelector('[data-act="after"]');if(el)afterPop(el,id)})},togglePinTodo:pin,
 sortTodosWithPinned:list=>list.sort((a,b)=>+!!b.pinned-+!!a.pinned||+!!a.completed-+!!b.completed),
 autoHideCompletedTodos(){},
 openDeskTasks(){Object.assign(view,{list:'all',status:'open',subjectId:'',priority:'',q:''});jump('todos');paint();if(!todos.some(t=>!t.archived))line.focus()},
 searchEveryTask(){setView({list:'all',status:'all',subjectId:'',priority:''})}
})

// ---------- Reminders on the clock ----------

function remind(){
 const now=nowStamp(),due=todos.filter(t=>live(t)&&t.reminderAt&&t.reminderAt<=now&&t.remindedFor!==t.reminderAt);if(!due.length)return
 for(const t of due)t.remindedFor=t.reminderAt
 saveTodosState()
 const text=due.length===1?'Reminder. '+titleOf(due[0])+(due[0].dueDate?' is due '+ui.due(due[0].dueDate):''):plural(due.length,'reminder')+'. '+due.map(titleOf).join(', ')
 showToast(text,'warning',{label:'Open',fn:()=>S.open({kind:'task',id:due[0].id})})
 if('Notification'in window&&Notification.permission==='granted')try{new Notification('Study Schedule Pro',{body:text})}catch{}
}

// ---------- Start ----------

// Fills the newer fields beside the old ones. A second load finds nothing to fill.
function migrate(){
 const next=structuredClone(todos)
 for(const t of next){
  if(!t.subjectId){const x=S.subjects.byCode(t.subject);if(x&&x.id!=='s-other')t.subjectId=x.id}
  if(!t.repeat&&t.recurring){const r=repeatOf(t);if(r)t.repeat=r}
  if(t.reminderHours!=null&&!t.reminderAt&&t.dueDate){t.reminderAt=beforeDue(t,t.reminderHours);if(t.reminderAt<=nowStamp())t.remindedFor=t.reminderAt}
 }
 if(JSON.stringify(next)!==JSON.stringify(todos)){S.device.set('before-F03-'+STATE,localStorage.getItem(STATE));todos=next;saveTodosState()}
 const list=customs()
 if(list.some(x=>!x.id)){S.device.set('before-F03-templates',list);S.write('customTemplates_v1',list.map((x,i)=>x.id?x:{...x,id:'tt-old-'+i}))}
 loadTemplates()
}
// Startup reads the stored tasks on DOMContentLoaded, in a listener added before this one.
const begin=()=>{S.quietly(()=>{migrate();processRepeats()});reorder();mirror();remind();paint()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',begin);else begin()
S.on([STATE,PREFS,'study_links_v1','study_sessions_v1','study_live_session_v1','study_schedule_dates_v1','exams_v1','study_subjects_v1','study_today_v1','settings_v4'],()=>paint())
S.onRefresh([STATE,PREFS,'study_links_v1','study_sessions_v1','study_schedule_dates_v1','customTemplates_v1'],keys=>{if(keys.includes('customTemplates_v1'))loadTemplates();paint();archiveApi?.draw()})
S.tick(()=>{remind();paint()})
document.addEventListener('studyview',e=>{if(/** @type {any} */(e).detail!=='todos')return;reorder();readLine();paint();if(wide.matches&&!todos.some(isOpen)&&!document.querySelector('dialog[open]'))line.focus({preventScroll:true})})
wide.addEventListener('change',()=>{if(sheet)sheet.api.close();last.delete(part('bar'));paint()})
drawMore();readLine()
})()
