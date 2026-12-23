// Tasks: one typed line, rows that edit in place, and an explained order.
;(()=>{
const S=Study,P=S.planner,ui=S.ui,K=S.kit,{esc,plural}=ui
const host=S.host('F03');if(!host)return
const PREFS='study_task_prefs_v1',STATE='todosState_v4'
const NAMES=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],WEEK=[1,2,3,4,5,6,0]
const CATEGORIES=[['','None'],['assignment','Assignment'],['reading','Reading'],['practice','Practice'],['revision','Revision'],['project','Project'],['exam-prep','Exam prep']]
// Each list offers its own categories. A task keeps the one it has.
const CATEGORY_SETS={study:CATEGORIES,other:[['','None'],['errand','Errand'],['home','Home'],['health','Health'],['paperwork','Paperwork'],['people','People']],shopping:[['','None'],['bill','Bill'],['purchase','Purchase'],['subscription','Subscription']]}
const categoryName=id=>Object.values(CATEGORY_SETS).flat().find(c=>c[0]===(id||''))?.[1]||id
const categoriesOf=(kind,now)=>{const list=CATEGORY_SETS[kind]||CATEGORIES;return!now||list.some(c=>c[0]===now)?list:[...list,[now,categoryName(now)]]}
const LISTS=[['study','Study'],['other','Other'],['shopping','Money'],['all','All']]
const MONEY='Money is filled by the Shopping List and Budget apps. Add and change its items there.'
const STATUS=[['open','Open','Everything still to do'],['today','Today','The due date is today'],['overdue','Overdue','Due before today, or at a set time today that has passed'],['urgent','Urgent','High priority, or due today or earlier'],['undated','No date','Open without a due date'],
 ['stale','Open over a week','Added more than a week ago'],['notdone','Not done','Marked not done'],['done','Finished','Ticked off'],['all','All tasks','Open, not done and finished']]
const meaning=id=>STATUS.find(x=>x[0]===id)?.[2]||''
const SORTS=[['rank','Best next'],['due','Due date'],['priority','Priority'],['subject','Subject'],['newest','Newest'],['mine','Your order']]
const wide=matchMedia('(min-width:820px)')
const cap=s=>s?s[0].toUpperCase()+s.slice(1):''
const byId=id=>document.getElementById(id)
const span=m=>ui.hours(m*60)
const dayText=(key,year)=>ui.date(key,{weekday:'short',day:'numeric',month:'short',...((year||key.slice(0,4)!==localDate().slice(0,4))&&{year:'numeric'})})
const add=P.addDays
// Times are stored as HH:MM and read the same way on screen.
const hhmm=v=>String(v).slice(0,5)
const btn=(act,label,o={})=>K.button(label,{small:true,...o,attrs:{'data-act':act,...o.attrs}})

// Messages name the record. Long names are cut.
const quote=text=>{const v=String(text??'').trim();return'"'+(v.length>60?v.slice(0,59).trimEnd()+'…':v)+'"'}
const quoted=t=>quote(titleOf(t))
const named=list=>list.length<3?list.map(quoted).join(' and '):quoted(list[0])+', '+quoted(list[1])+' and '+(list.length-2)+' more'
const did=(list,word)=>list.length===1?quoted(list[0])+' '+word:list.length+' tasks '+word+': '+named(list)

// ---------- Preferences ----------

const prefs=()=>{const p=S.read(PREFS,{});return{sort:'rank',views:[],hintSeen:false,...p,last:{...p.last},weights:{...S.taskWeights,...p.weights},switches:{ranking:true,estimates:true,overdue:true,...p.switches}}}
const savePrefs=fn=>{const p=structuredClone(S.read(PREFS,{}));fn(p);S.write(PREFS,p)}
const setPrefs=(label,fn,options)=>{const r=S.undo.run(label,()=>savePrefs(fn),options);paint();return r}
// The hint matters less than the row, so a full browser only keeps it for the next visit.
const sawHint=()=>{try{savePrefs(p=>{p.hintSeen=true})}catch(error){console.warn('[Study] hint not saved',error)}}

// ---------- Saving from a form ----------

const FULL='No storage left',NOT_SAVED='Not saved. This browser has no storage left.'
// Full storage has its own notice already.
const refusal=(out,other='')=>{const why=out?.problem||other;if(why&&why!==FULL)showToast(why,'error')}
const focusPath=el=>{
 if(!(el instanceof HTMLElement)||el===document.body)return''
 const own=x=>[...x.attributes].filter(a=>/^data-(?!was$|key$)/.test(a.name)).map(a=>'['+a.name+'="'+CSS.escape(a.value)+'"]').join(''),row=el.parentElement?.closest('[data-id],[data-task],[data-session]')
 return own(el)&&(row?own(row)+' ':'')+own(el)
}
// The form saves before it closes, so a refused save keeps it open with what was typed.
// The save can redraw the button that opened the form. Focus then goes to its new copy, or to its row.
async function saveForm(options,write){
 const opener=document.activeElement,path=focusPath(opener),id=opener instanceof HTMLElement?idOf(opener):undefined
 let out=/** @type {any} */(null)
 const v=await ui.form({...options,validate:v=>{const wrong=options.validate?.(v);if(wrong)return wrong;out=write(v);return out?.problem===FULL?NOT_SAVED:out?.problem||''}})
 if(lost()){
  const root=[...document.querySelectorAll('dialog[open]')].pop()||host,el=/** @type {any} */(path&&root.querySelector(path)||id!=null&&rowOf(id)?.querySelector('.f03-more-btn'))
  if(el)el.focus({preventScroll:true});else if(root===host)land()
 }
 return v?out:null
}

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
const timePassed=t=>!!t.dueTime&&t.dueTime<new Date().toTimeString().slice(0,5)
const late=t=>live(t)&&!!t.dueDate&&!t.ritual&&(t.dueDate<localDate()||t.dueDate===localDate()&&timePassed(t))
const urgent=t=>live(t)&&(normalizedTaskPriority(t.priority)==='High'||!!t.dueDate&&t.dueDate<=localDate())
const born=t=>new Date(t.createdAt||(+t.id>1e12&&+t.id<8e12?+t.id:NaN)).getTime()
const stale=t=>live(t)&&Date.now()-born(t)>7*864e5
const newId=()=>{let id=nextTaskId();while(todos.some(t=>t.id===id))id++;return id}
// Planner decides what holds a task up. A done, archived, dropped or removed task holds nothing up.
const firstDep=t=>{const id=[].concat(t?.dependsOn??t?.dependencies??[])[0];return id==null||id===''?null:id}
const earlier=t=>{
 const wait=P.waitsFor(t),id=wait?wait.id:firstDep(t)
 if(id==null)return null
 const task=wait||find(id)
 return{id,task,state:!task?'removed':wait?'open':task.completed?'done':task.archived?'archived':'notdone'}
}
// True when following the earlier tasks of x arrives at the task with this id.
const leadsTo=(x,id)=>{for(let i=0;x&&i<500;i++){if(String(x.id)===String(id))return true;x=find(firstDep(x))}return false}
const inLoop=t=>firstDep(t)!=null&&leadsTo(find(firstDep(t)),t.id)
const EARLIER={open:'Open. It has to be finished first',done:'Done',archived:'Archived, so nothing holds this up',notdone:'Marked not done, so nothing holds this up',removed:'It was removed, so nothing holds this up'}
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
const baseOf=t=>t.dueDate||todoLoggedOn(t)||localDate()
// Tells whether a date after `base` belongs to the repeat.
const onRepeat=(r,base)=>{
 const from=S.week(S.parseDay(base)).start.getTime(),every=Math.max(1,+r.every||1)
 return k=>k>base&&(!r.until||k<=r.until)&&r.days.includes(S.parseDay(k).getDay())&&(every===1||Math.round((S.week(S.parseDay(k)).start.getTime()-from)/6048e5)%every===0)
}
// The first matching day after both the due date and today.
const nextDate=t=>{
 const r=repeatOf(t);if(!r)return null
 const base=baseOf(t),fits=onRepeat(r,base)
 let k=base
 for(let i=0;i<3700;i++){
  k=add(k,1)
  if(r.until&&k>r.until)return null
  if(k>localDate()&&fits(k))return k
 }
 return null
}
// Dates of the repeat that went by after the due date. Today is told apart, because it can still be done.
const passedDates=t=>{
 const r=repeatOf(t),dates=[],now=localDate();if(!r)return{dates,today:false}
 const base=baseOf(t),fits=onRepeat(r,base)
 for(let k=add(base,1),i=0;k<now&&i<3700;k=add(k,1),i++)if(fits(k))dates.push(k)
 return{dates,today:fits(now)}
}
// The new copy can still take today when today is one of its dates.
const canBeToday=t=>{
 const was=t.previousRecurringId!=null&&find(t.previousRecurringId),r=was&&repeatOf(t)
 return!!r&&!t.completed&&!!t.dueDate&&t.dueDate>localDate()&&onRepeat(r,baseOf(was))(localDate())
}

// ---------- Reminders ----------

const dueStamp=t=>t.dueDate?t.dueDate+'T'+(t.dueTime||'23:59'):''
const stampOf=d=>localDate(d)+'T'+d.toTimeString().slice(0,5)
const nowStamp=()=>stampOf(new Date())
const beforeDue=(t,hours)=>stampOf(new Date(new Date(dueStamp(t)).getTime()-hours*36e5))
const stampText=v=>dayText(v.slice(0,10))+' at '+hhmm(v.slice(11,16))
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
const loggedSec=()=>{if(sums.v!==S.version())sums={v:S.version(),by:S.sessions.totals({by:'taskId'})};return sums.by}
const trackedSec=t=>(loggedSec()[t.id]||0)+(+t.accumulatedSeconds||0)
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
const shown={next:20,waiting:10,later:10,flat:30,done:30}
let openId=null,bannerAll=false,holding=false,sheet=null,progressOpen=false,showDone=false
const moves={}
// Only the due date puts a task under Today. A ritual keeps its own day, which can run past midnight.
window.todoInToday=(t,today)=>t.ritual?t.ritual.date===ritDayOf(t):t.dueDate===today
const statusTest={
 open:live,today:t=>live(t)&&todoInToday(t,localDate()),overdue:late,urgent,undated:t=>live(t)&&!t.dueDate,stale,
 notdone:t=>!!t.notDone&&!t.completed&&!t.archived,done:t=>!!t.completed&&!t.archived,all:t=>!t.archived
}
const matches=(t,v=view)=>{
 if(v.list!=='all'&&listOf(t)!==v.list||!(statusTest[v.status]||live)(t))return false
 if(v.subjectId&&(subjectId(t)||'s-other')!==v.subjectId)return false
 if(v.priority&&normalizedTaskPriority(t.priority)!==v.priority)return false
 return hasWords(t,v.q)
}
// Search ignores case and accents.
const wordsOf=q=>ui.fold(q).split(/\s+/).filter(Boolean)
const hasWords=(t,q)=>{
 const words=wordsOf(q);if(!words.length)return true
 const text=ui.fold([titleOf(t),t.subject,S.subjects.get(subjectId(t))?.name,t.priority,t.category,categoryName(t.category),...(t.tags||[]),...steps(t).map(s=>s.text)].join(' '))
 return words.every(w=>text.includes(w))
}
// One counter for the heading, the tabs, the Plan badge and Today. `kind` is a list. Without it every list counts.
const tasksIn=(status,kind='all')=>todos.filter(t=>(kind==='all'||listOf(t)===kind)&&statusTest[status](t))
const counts=(/** @type {{kind?:string}} */{kind='all'}={})=>/** @type {any} */(Object.fromEntries(['open','today','overdue','urgent','undated'].map(k=>[k,tasksIn(k,kind).length])))
const elsewhere=(status,n)=>view.list!=='all'&&tasksIn(status,view.list).length!==n?' in all lists':''
const filtered=()=>view.status!=='open'||!!view.subjectId||!!view.priority||!!view.q
const setView=next=>{Object.assign(view,next);shown.next=20;shown.waiting=shown.later=10;shown.flat=shown.done=30;showDone=false;mirror();paint()}
const clearView=()=>setView({status:'open',subjectId:'',priority:'',q:''})
// Older code reads these names.
const mirror=()=>{
 todoKind=view.list;currentFilter=view.status==='open'?'active':view.status;searchQuery=view.q.toLowerCase()
 currentSubjectFilter=view.subjectId?S.subjects.get(view.subjectId)?.code||'Other':'all';activeTagFilter=view.priority||null
 const box=byId('todoSearchInput');if(box instanceof HTMLInputElement&&document.activeElement!==box)box.value=view.q
}

// ---------- Writes ----------

const save=()=>refreshTaskViews()
// A label can be a function of the quoted name.
const edit=(id,label,fn,options)=>{const t=find(id);return S.undo.run(typeof label==='function'?label(t?quoted(t):'Task'):label,()=>{const t=find(id);if(!t)return false;fn(t);save();return true},options)}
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

const canComplete=t=>!P.waitsFor(t)
// The copy waits for the next copy of a repeating earlier task. An earlier task that is over is left out.
function carryEarlier(t,next){
 const was=earlier(t)?.task;if(!was)return null
 let to=was
 for(let i=0;i<500;i++){const n=todos.find(x=>x.previousRecurringId===to.id);if(!n)break;to=n;if(!to.completed)break}
 if(to===was||to.completed||to.archived||to.notDone||to===t)return was
 next.dependsOn=to.id
 return null
}
function copyFor(t,due){
 const next={...structuredClone(t),id:newId(),previousRecurringId:t.id,dueDate:due,createdAt:new Date().toISOString(),completed:false,accumulatedSeconds:0,lastStartTime:null,archived:false,isFocusTodo:false,progress:0,
  subtasks:steps(t).map(s=>({...s,completed:false})),sessionNotes:[],sessionRatings:[]}
 for(const k of ['notDone','notDoneDate','completedAt','rankPin','remindedFor','dependsOn','dependencies','missed'])delete next[k]
 setRepeat(next,repeatOf(t))
 if(next.reminderHours!=null)setReminder(next,{hours:next.reminderHours});else if(next.reminderAt)delete next.reminderAt
 return next
}
function nextOccurrence(t){
 if(t.repeatEnded||todos.some(x=>x.previousRecurringId===t.id)||!repeatOf(t))return null
 const passed=passedDates(t),due=nextDate(t);if(!due)return{next:null,...passed}
 const next=copyFor(t,due)
 if(passed.dates.length)next.missed=passed.dates
 const dropped=carryEarlier(t,next)
 todos.unshift(next)
 return{next,dropped,...passed}
}
// True while the student left the copy as the app made it. Another date of the same repeat is fine.
function untouched(t,copy){
 const r=repeatOf(t),own=new Set(['id','createdAt','dueDate','missed','dependsOn','dependencies','remindedFor'])
 const facts=x=>JSON.stringify(Object.keys(x).filter(k=>!own.has(k)&&!(k==='reminderAt'&&x.reminderHours!=null)&&x[k]!=null&&x[k]!==false).sort().map(k=>[k,x[k]]))
 return!!r&&!!copy.dueDate&&onRepeat(r,baseOf(t))(copy.dueDate)&&!(firstDep(copy)!=null&&firstDep(t)==null)&&!trackedSec(copy)&&String(running()?.id)!==String(copy.id)&&!S.links.for('task',copy.id).length&&facts(copy)===facts(copyFor(t,copy.dueDate))
}
// A reopened repeat takes its next copy back, so one copy is open at a time. A copy with work in it stays.
function takeBack(t){
 let last=t
 for(let i=0;i<500;i++){const n=todos.find(x=>x.previousRecurringId===last.id);if(!n)break;last=n}
 if(last===t||!live(last))return null
 if(last.previousRecurringId!==t.id||!untouched(t,last))return{kept:last}
 todos=todos.filter(x=>x!==last)
 for(const x of todos)if(String(firstDep(x))===String(last.id)){x.dependsOn=t.id;delete x.dependencies}
 return{taken:last}
}
const repeatNews=n=>' '+[n.dates.length&&plural(n.dates.length,'repeat date')+' passed',n.next?'next is '+dayText(n.next.dueDate):'that was the last one'].filter(Boolean).join(', ').replace(/^./,c=>c.toUpperCase())+'.'+(n.dropped?' It no longer waits for '+quoted(n.dropped)+'.':'')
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
// What the last completions did to their repeats, for the message.
let news=[],returned=[]
function changeCompletion(todo,done,back=true){
 if(!todo||!!todo.completed===done||done&&!canComplete(todo))return null
 if(activeTimerId===todo.id)stopTimer()
 const keep=['completed','completedAt','notDone','notDoneDate','repeatEnded'],was=Object.fromEntries(keep.map(k=>[k,todo[k]])),had=new Set(todos.filter(t=>t.previousRecurringId===todo.id).map(t=>t.id))
 const counted=todayStats.tasksDone
 todo.completed=done
 if(done){todo.completedAt=new Date().toISOString();delete todo.notDone;delete todo.notDoneDate;todayStats.tasksDone++;const n=nextOccurrence(todo);if(n)news.push(n)}
 else{delete todo.completedAt;delete todo.repeatEnded;if(was.completedAt&&localDate(new Date(was.completedAt))===localDate())todayStats.tasksDone=Math.max(0,todayStats.tasksDone-1)}
 // Only a task that was done today counts in today's number.
 const moved=todayStats.tasksDone-counted
 const copy=!done&&back?takeBack(todo):null;if(copy)returned.push(copy)
 const made=todos.filter(t=>t.previousRecurringId===todo.id&&!had.has(t.id)).map(t=>t.id)
 return()=>{
  const now=find(todo.id);if(!now||!!now.completed!==done)return
  for(const k of keep)if(was[k]===undefined)delete now[k];else now[k]=was[k]
  now.completed=!!was.completed
  todayStats.tasksDone=Math.max(0,todayStats.tasksDone-moved)
  todos=todos.filter(t=>!made.includes(t.id)||t.completed||t.accumulatedSeconds>0)
  if(copy?.taken&&!find(copy.taken.id))todos.unshift(copy.taken)
 }
}
// The tasks that can change: nothing outside the list holds them up.
function passes(list,done){
 const go=list.filter(t=>!!t.completed!==done);if(!done)return go
 const will=new Set(),open=t=>[].concat(t.dependsOn??t.dependencies??[]).map(find).filter(x=>x&&live(x))
 for(let size=-1;size<will.size;){size=will.size;for(const t of go)if(open(t).every(x=>will.has(x)))will.add(t)}
 return go.filter(t=>will.has(t))
}
const copyNews=list=>{
 const taken=list.filter(x=>x.taken).map(x=>x.taken),kept=list.filter(x=>x.kept).map(x=>x.kept),on=t=>t.dueDate?' due '+dayText(t.dueDate):''
 return(taken.length===1?'. The next copy'+on(taken[0])+' was taken back':taken.length?'. '+taken.length+' next copies were taken back':'')+(kept.length===1?'. The copy'+on(kept[0])+' stays open too':kept.length?'. '+kept.length+' later copies stay open too':'')
}
// Ids can arrive in any order, so an earlier task finishes before the ones that wait for it.
function completeMany(list,done){
 const also=hubUndo(list),went=[],said={also,message:''},able=passes(list,done);let left=[...list]
 news=[];returned=[]
 const r=S.undo.run(did(able.length?able:list,done?'done':'reopened'),()=>{
  for(let moved=true;moved&&left.length;){moved=false;left=left.filter(t=>{if(changeCompletion(t,done)){went.push(t);moved=true;return false}return true})}
  if(went.length){reorder();save()}
  const passed=news.reduce((n,x)=>n+x.dates.length,0)
  said.message=did(went.length?went:list,done?'done':'reopened')+(news.length===1&&went.length===1?'.'+repeatNews(news[0]):passed?'. '+plural(passed,'repeat date')+' passed':'')+copyNews(returned)
 },/** @type {any} */(said))
 // A refused save puts the tasks back, so the sibling app's store goes back too.
 if(r.problem){try{also()}catch(error){console.warn('[Study] linked undo failed',error)}return{...r,done:0,blocked:0}}
 const n=went.length===1&&news[0]
 if(n&&n.next&&n.today)addAction(said.message,'Set to today',()=>useToday(n.next.id))
 return{...r,done:went.length,blocked:left.length}
}
const useToday=id=>edit(id,n=>n+' is due today',t=>setDue(t,localDate()))
const waitingText=t=>'Finish '+quoted(P.waitsFor(t))+' first'
function toggle(id){
 const t=find(id);if(!t)return false
 if(!t.completed&&!canComplete(t)){showToast(waitingText(t),'warning');return false}
 const done=!t.completed
 if(completeMany([t],done).problem)return false
 hapticFeedback(done?'success':'light')
 return true
}
const rowOf=id=>/** @type {any} */(host.querySelector('.f03-row[data-id="'+CSS.escape(String(id))+'"]'))
// Focus lands on a menu button or the add line, where Space changes no task.
const land=(at=0)=>{const all=[...host.querySelectorAll('.f03-row')];/** @type {any} */(all[Math.min(Math.max(0,at),all.length-1)]?.querySelector('.f03-more-btn')||(wide.matches?line:host.querySelector('[data-act="tools"]')||line)).focus({preventScroll:true})}
const lost=()=>!document.activeElement||document.activeElement===document.body
// The finished row shows its tick for a moment, then folds away before the list closes the gap.
const back=new Set()
function tickRow(id){
 const row=rowOf(id),t=find(id);if(!t)return
 const inside=!!row&&row.contains(document.activeElement),onRow=document.activeElement===row,at=row?[...host.querySelectorAll('.f03-row')].indexOf(row):0
 // The same tick keeps focus while its row stays.
 const settleFocus=()=>{if(!inside)return;const now=rowOf(id);if(!now)land(at);else(onRow?now:now.querySelector('.f03-check')||now).focus({preventScroll:true})}
 if(!row||t.completed||!canComplete(t)||studyReduced()){toggle(id);settleFocus();return}
 holding=true
 let went=true
 try{went=toggle(id)}finally{
  if(!went){holding=false;paint();settleFocus()}
  else{
   const leaves=!matches(t)||folded(todos.filter(x=>matches(x))).includes(t)
   row.classList.add('f03-done');studyPulse(row.querySelector('.f03-check'),-3)
   if(leaves){back.add(String(id));setTimeout(()=>{if(!row.isConnected)return;row.style.height=row.offsetHeight+'px';row.style.overflow='hidden';void row.offsetHeight;row.classList.add('f03-gone')},150)}
   setTimeout(()=>{holding=false;paint();if(inside&&(lost()||host.contains(document.activeElement)))settleFocus()},leaves?340:200)
  }
 }
}
const finish=id=>visible()&&rowOf(id)?tickRow(id):toggle(id)

// Planned time of a task from now on, for the messages and for a delete.
function comingBlocks(list){
 const today=localDate(),now=P.mins(new Date().toTimeString().slice(0,5)),ids=new Set(list.map(t=>String(t.id)))
 return S.links.all().flatMap(l=>{
  if(l.off||l.type!=='task-block')return[]
  const[a,b]=l.from?.kind==='task'?[l.from,l.to]:[l.to,l.from];if(!ids.has(String(a?.id)))return[]
  const[date,...rest]=String(b?.id).split('~'),id=rest.join('~'),block=date>=today&&P.block(date,id)
  return block&&(date>today||block.start>=now)?[{link:l.id,date,id,auto:block.source==='auto'&&!block.locked}]:[]
 })
}
const examOf=t=>t.examPlanId!=null&&exams.find(x=>String(x.id)===String(t.examPlanId))
// What a delete does to other records, in short sentences.
function effects(list){
 const ids=new Set(list.map(t=>String(t.id))),logged=loggedSec(),sec=list.reduce((n,t)=>n+(logged[t.id]||0),0),blocks=comingBlocks(list),off=blocks.filter(b=>b.auto).length,kept=blocks.length-off
 const plans=[...new Set(list.filter(t=>!t.completed).map(examOf).filter(Boolean))],waiting=todos.filter(t=>!ids.has(String(t.id))&&ids.has(String(P.waitsFor(t)?.id))),apps=[...new Set(list.map(hub).filter(Boolean))]
 return[sec&&ui.hours(sec)+' stays in Logs',off&&plural(off,'planned block')+' removed',kept&&plural(kept,'planned block')+(kept===1?' stays':' stay')+' in Schedule',
  plans.length&&(list.length===1?'Its step':plural(list.filter(t=>!t.completed&&examOf(t)).length,'step'))+' left the plan of '+plans.map(x=>S.records.exam.title(x)).join(' and '),
  waiting.length&&named(waiting)+(waiting.length===1?' no longer waits':' no longer wait'),apps.length&&'It stays in '+apps.join(' and ')].filter(Boolean).map(x=>'. '+x).join('')
}
function remove(ids){
 const out=todos.filter(t=>ids.has(t.id));if(!out.length)return false
 if(ids.has(activeTimerId))stopTimer()
 const label=did(out,'removed')
 const r=S.undo.run(label,()=>{
  for(const b of comingBlocks(out))if(b.auto){P.removeBlock({date:b.date,id:b.id});S.links.remove(b.link)}
  for(const t of out){
   if(t.ritual)ritualDismissed[t.ritual.key]=true
   if(t.shopping)shoppingDismissed[t.shopping.id]=true
   if(t.budget)budgetDismissed[t.budget.key]=true
   const last=t.previousRecurringId!=null&&find(t.previousRecurringId)
   if(last&&!ids.has(last.id))last.repeatEnded=true
  }
  todos=todos.filter(t=>!ids.has(t.id));save()
 },{message:label+effects(out)})
 return!r.problem
}
const archive=(list,on=true)=>{
 if(on&&list.some(t=>t.id===activeTimerId))stopTimer()
 const label=did(list,on?'archived':'restored'),kept=on?comingBlocks(list).length:0
 return S.undo.run(label,()=>{for(const t of list)t.archived=on;save()},{message:label+(kept?'. '+plural(kept,'planned block')+(kept===1?' stays':' stay')+' in Schedule':'')})
}
function markNotDone(id){
 const t=find(id);if(!t)return
 const also=hubUndo([t]),on=!t.notDone||t.completed
 const r=S.undo.run(quoted(t)+(on?' marked not done':' is open again'),()=>{
  if(t.completed)changeCompletion(t,false,false)
  if(on){t.notDone=true;t.notDoneDate=localDate()}else{delete t.notDone;delete t.notDoneDate}
  save()
 },/** @type {any} */({also}))
 if(r.problem)try{also()}catch(error){console.warn('[Study] linked undo failed',error)}
}
function duplicate(id){
 const t=find(id);if(!t)return
 const copy={...structuredClone(t),id:newId(),task:titleOf(t),kind:hub(t)?'other':t.kind,completed:false,accumulatedSeconds:0,lastStartTime:null,createdAt:new Date().toISOString(),archived:false,isFocusTodo:false,progress:0,
  subtasks:steps(t).map(s=>({...s,id:S.uid('st-'),completed:false})),sessionNotes:[],sessionRatings:[]}
 for(const k of ['completedAt','notDone','notDoneDate','previousRecurringId','repeatEnded','rankPin','remindedFor','ritual','shopping','budget','examPlanId','examPlanStep','examPlanDue','examPlanPart','missed','isPreset','presetMinutes'])delete copy[k]
 if(S.undo.run(quoted(t)+' duplicated',()=>{todos.splice(todos.indexOf(t)+1,0,copy);save()}).ok)reveal(copy.id)
}
function depend(id,on){
 const t=find(id);if(!t)return false
 if(on==null||on===''){const was=earlier(t);return!edit(id,n=>n+' no longer waits'+(was?.task?' for '+quoted(was.task):''),x=>{delete x.dependsOn;delete x.dependencies}).problem}
 const first=find(on);if(!first)return gone()
 if(leadsTo(first,t.id)){showToast(first===t?'A task cannot wait for itself':quoted(first)+' already waits for this task','warning');return false}
 return!edit(id,n=>n+' waits for '+quoted(first),x=>{x.dependsOn=first.id;delete x.dependencies}).problem
}
function setProgress(id,value){
 const n=Math.min(100,Math.max(0,Math.round(+value||0)))
 const r=edit(id,q=>q+' is at '+n+'%',t=>{t.progress=n}),t=find(id)
 // The slider goes back to the stored value.
 if(r.problem){for(const part of [host,sheet?.api.body])if(part)for(const el of part.querySelectorAll('[data-progress="'+CSS.escape(String(id))+'"]')){el.value=progress(t);el.nextElementSibling.textContent=progress(t)+'%'}return}
 if(n===100&&t&&!t.completed)showToast(quoted(t)+' is at 100%','success',{label:'Mark done',fn:()=>toggle(id)})
}
const stepEdit=(id,label,fn)=>edit(id,label,t=>{t.subtasks=fn(steps(t).map(s=>({...s})));if(t.subtasks.length)t.progress=progress(t)})
const addStep=(id,text)=>{const v=String(text||'').trim();if(v)return stepEdit(id,'Step '+quote(v)+' added',list=>[...list,{id:S.uid('st-'),text:v,completed:false}])}
const tickStep=(id,i)=>{const s=steps(find(id)||{})[i];if(s)stepEdit(id,'Step '+quote(s.text)+(s.completed?' reopened':' done'),list=>list.map((x,n)=>n===+i?{...x,completed:!x.completed}:x))}
const dropStep=(id,i)=>{const s=steps(find(id)||{})[i];if(s)stepEdit(id,'Step '+quote(s.text)+' removed',list=>list.filter((_,n)=>n!==+i))}
const moveStep=(id,i,to)=>stepEdit(id,'Step '+quote(steps(find(id)||{})[i]?.text)+' moved',list=>{const[x]=list.splice(i,1);list.splice(to,0,x);return list})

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

const freshMore=()=>({open:false,subjects:[],category:'',window:'',time:'',kind:''})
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
// The list a new task joins unless the line says otherwise. Money belongs to other apps, so Other takes its place.
const homeList=()=>more.kind||(['other','shopping'].includes(view.list)?'other':'study')
const hasChip=type=>!!reading?.chips.some(c=>c.type===type)
const usedSubject=()=>{
 if(!reading||more.subjects.length||homeList()==='other')return null
 const typed=S.capture.value(reading,'subject');if(typed||hasChip('subject'))return null
 return noLast?null:view.subjectId&&view.subjectId!=='s-other'?S.subjects.get(view.subjectId):lastSubject()
}
const listFor=()=>more.kind||(homeList()==='other'&&!S.capture.value(reading,'subject')&&!more.subjects.length?'other':'study')
// The date a line saves when it names none.
const plainDate=()=>{
 const r=S.capture.value(reading,'repeat')
 if(r)return Array.from({length:7},(_,i)=>add(localDate(),i)).find(k=>r.days.includes(S.parseDay(k).getDay()))
 return S.capture.value(reading,'time')||more.window||more.time?localDate():''
}
// "No date" beside a time or a repeat asks for two things at once.
const dateProblem=()=>{
 if(!hasChip('date')||S.capture.value(reading,'date'))return''
 return S.capture.value(reading,'repeat')?'A repeat needs a date. Remove No date or the repeat':S.capture.value(reading,'time')||more.window||more.time?'A time needs a date. Remove No date or the time':''
}
const append=words=>{line.value=line.value.trim()+' '+words;readLine();line.focus()}
const dateWords=v=>!v?'no date':v===localDate()?'today':v===add(localDate(),1)?'tomorrow':v
const dateLabel=v=>!v?'No date':v===localDate()?'Today, '+dayText(v):dayText(v)
function datePop(anchor,current,apply){
 ui.popover(anchor,(el,close)=>{
  const today=localDate();el.classList.add('f03-pop')
  el.innerHTML='<div class="f03-chips">'+[[today,'Today'],[add(today,1),'Tomorrow'],['','No date']].map(([v,l])=>'<button type="button" class="fx-btn small" data-date="'+v+'" aria-pressed="'+(v===current)+'">'+l+'</button>').join('')+'</div>'+field('Another date','<input class="fx-input" type="date" value="'+esc(current||'')+'">')
  el.addEventListener('click',e=>{const b=/** @type {any} */(e.target).closest('[data-date]');if(b){close();apply(b.dataset.date)}})
  // A year passes through small numbers while it is typed.
  el.querySelector('input').addEventListener('change',e=>{const v=/** @type {any} */(e.target).value;if(v>='2000'){close();apply(v)}})
 },{label:'Due date'})
}
// What the line saves without being told, each one a tap away from another choice.
function defaultChips(used){
 const chip=(act,label,text,cls='')=>'<span class="st-chip st-read f03-default '+cls+'"><button type="button" data-act="'+act+'" aria-label="'+esc(label+': '+text+'. Change')+'"><small>'+esc(label)+'</small> '+esc(text)+'</button></span>',out=[]
 const at=S.capture.value(reading,'time')?.start||more.time,date=plainDate()
 if(!hasChip('date'))out.push(chip('setdate','Due',dateLabel(date)+(at&&date===localDate()&&timePassed({dueTime:at})?', '+at+' has passed':''),date?'f03-implied':''))
 if(!hasChip('priority'))out.push(chip('setpriority','Priority','Medium'))
 if(!used&&!hasChip('subject')&&!more.subjects.length)out.push(chip('lastpick','Subject','None'))
 out.push(chip('setlist','List',LISTS.find(x=>x[0]===listFor())[1]))
 return out
}
const guess=()=>{
 if(!reading||!prefs().switches.estimates||reading.chips.some(c=>c.type==='length'))return null
 const id=S.capture.value(reading,'subject')||usedSubject()?.id,x=S.subjects.get(id)
 const words=reading.title.toLowerCase(),category=more.category||(listFor()==='study'?CATEGORIES:[]).find(([k])=>k&&words.includes(k.replace('-prep','')))?.[0]||''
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
 if(more.category)extra.push(K.badge(categoryName(more.category)))
 if(more.window)extra.push(K.badge(window.DayParts?.get(more.window)?.name||more.window))
 if(more.time)extra.push(K.badge(hhmm(more.time)))
 if(reading)extra.push(...defaultChips(used))
 form.querySelector('[data-extra]').innerHTML=extra.join('')
 problem(!reading?'':reading.problem&&reading.title?reading.problem:dateProblem())
 form.classList.toggle('on',!!line.value||more.open||form.contains(document.activeElement))
}
const problem=text=>{byId('f03Problem').textContent=text;line.setAttribute('aria-invalid',String(!!text))}
function drawMore(){
 form.querySelector('[data-act="more"]').setAttribute('aria-expanded',String(more.open))
 K.draw(form.querySelector('[data-more-panel]'),!more.open?'':'<div class="f03-more"><fieldset><legend>Add a copy for each subject</legend><div class="f03-chips">'+S.subjects.list().filter(x=>x.id!=='s-other').map(x=>'<button type="button" class="fx-btn small" data-act="moresubject" data-code="'+esc(x.code)+'" aria-pressed="'+more.subjects.includes(x.code)+'">'+esc(x.code)+'</button>').join('')+'</div></fieldset>'+
  field('Category','<select class="fx-input" data-more="category">'+options(categoriesOf(homeList(),more.category),more.category)+'</select>')+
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
 const wrong=reading.problem||dateProblem()
 if(wrong){problem(wrong);line.focus();return false}
 const V=type=>S.capture.value(reading,type),typed=V('subject'),used=usedSubject()
 const codes=more.subjects.length?[...new Set([typed&&S.subjects.get(typed)?.code,...more.subjects].filter(Boolean))]:[typed?S.subjects.get(typed)?.code:used?.code||'Other']
 const timed=more.window||more.time,kind=listFor()
 const extra={subjects:codes,kind,category:more.category||null,...(more.window&&{dueWindow:more.window}),...(more.time&&{dueTime:more.time}),...(timed&&!V('date')&&!V('repeat')&&{dueDate:localDate()})}
 let ids=[]
 const had=new Set(todos.map(t=>t.id))
 const said={message:''},label=quote(reading.title)+' added'
 const r=S.undo.run(label,()=>{
  const out=S.capture.commit(reading,extra);if(!out.ok)return out
  ids=out.result.result?.ids||out.result.ids||[]
  // A copy per subject keeps its own subject id.
  for(const t of todos)if(!had.has(t.id)&&!ids.length)ids.push(t.id)
  for(const t of todos)if(!had.has(t.id)){const x=S.subjects.byCode(t.subject);if(x&&x.id!=='s-other')t.subjectId=x.id;else delete t.subjectId}
  saveTodosState()
  const main=typed||used?.id
  if(main||V('length'))savePrefs(p=>{p.last={...p.last,...(main&&{subjectId:main}),...(V('length')&&{minutes:V('length')}),...(V('priority')&&{priority:V('priority')})}})
  const fresh=todos.filter(t=>!had.has(t.id)),t=fresh[0],n=t?.dueDate?ui.daysTo(t.dueDate):null
  const where=n==null?'':' to '+(n===0?'today':n>0&&n<7?ui.date(t.dueDate,{weekday:'short'}):dayText(t.dueDate))
  // A task that this view leaves out says where it went.
  const away=!t?'':view.list!=='all'&&listOf(t)!==view.list?' in the '+LISTS.find(x=>x[0]===listOf(t))[1]+' list':fresh.every(x=>matches(x))?'':'. The filter on screen leaves it out'
  said.message=(fresh.length>1?plural(fresh.length,'copy','copies')+' of '+quote(reading.title):quote(reading.title))+' added'+where+away
  return out
 },said)
 if(!r.ok||r.result&&!r.result.ok){problem(r.problem?NOT_SAVED:r.result?.problem||'This task was not saved. Try again.');return false}
 const t=todos.find(t=>!had.has(t.id))
 addAction(said.message,'View',()=>S.open({kind:'task',id:t?.id}))
 line.value='';more={...freshMore(),open:more.open};noLast=false;readLine();drawMore()
 // Money cannot hold the new task, so the view follows it.
 if(t&&view.list==='shopping')setView({list:listOf(t),status:'open',subjectId:'',priority:'',q:''});else paint()
 line.focus()
 return true
}
// Adds a second choice beside Undo on the notice with this text.
function addAction(text,label,fn){
 const toast=[...document.querySelectorAll('#toastContainer .toast')].reverse().find(x=>x.querySelector('.toast-message')?.textContent===text)
 if(!toast)return
 const b=document.createElement('button');b.type='button';b.className='toast-action';b.textContent=label
 b.onclick=()=>{toast.remove();fn()}
 toast.querySelector('.toast-action')?.before(b)
}
// A date chip opens the choices that include No date.
form.addEventListener('click',e=>{
 const b=/** @type {any} */(e.target).closest('[data-chip]'),c=b&&reading?.chips[+b.dataset.chip];if(c?.type!=='date')return
 e.preventDefault();e.stopPropagation()
 const text=reading.text
 datePop(b,c.value||'',v=>{line.value=text.slice(0,c.from)+dateWords(v)+text.slice(c.to);readLine();line.focus()})
},true)
form.addEventListener('submit',e=>{e.preventDefault();submit()})
line.addEventListener('input',readLine)
line.addEventListener('focus',readLine)
line.addEventListener('keydown',e=>{if(e.key==='Escape'&&line.value){e.preventDefault();line.value='';readLine()}})
form.addEventListener('focusout',()=>setTimeout(()=>{if(!form.contains(document.activeElement)&&!line.value&&!more.open)form.classList.remove('on')}))
K.on(form,'change','select[data-more],input[data-more]',(/** @type {any} */el)=>{more[el.dataset.more]=el.value;if(el.dataset.more==='window'&&el.value)more.time='';if(el.dataset.more==='time'&&el.value)more.window='';readLine();drawMore()})

// ---------- Rows ----------

let planned=new Map(),nowRunning=null,archiveApi=null,templatesDraw=null,fitDraw=null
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
const action=(name,text,label,cls='')=>'<button type="button" class="f03-value '+cls+'" data-act="'+name+'"'+(label?' aria-label="'+esc(label+'. '+text)+'"':'')+'>'+esc(text)+'</button>'
const dueText=t=>!t.dueDate?'No date':dayText(t.dueDate)+(t.dueTime?', '+hhmm(t.dueTime):t.dueWindow?', '+(window.DayParts?.get(t.dueWindow)?.name||t.dueWindow).toLowerCase():'')
const timeFact=t=>{
 const done=P.tracked(t),est=Math.round(+t.estimatedMinutes||0)
 if(!done)return null
 return{done,est,over:est&&done>est,text:!est?done+' min':done>est?done+' min, '+(done-est)+' over':done+' of '+est+' min'}
}
const timeBar=t=>{const f=timeFact(t);return f?'<button type="button" class="f03-time'+(f.over?' fx-warn':'')+'" data-act="sessions" aria-label="'+esc(f.text+'. Open sessions')+'">'+(f.est?K.meter({value:Math.min(f.done,f.est),max:f.est,label:f.text,color:f.over?'var(--warm)':''}):'')+'<span>'+esc(f.text)+'</span></button>':''}
const needsSubject=t=>listOf(t)==='study'&&!hub(t)&&!t.isPreset&&(!t.subject||t.subject==='Other')
const waitChip=t=>{
 const e=earlier(t);if(!e||e.state==='done')return''
 const name=e.task?'"'+(titleOf(e.task).length>40?titleOf(e.task).slice(0,39).trimEnd()+'…':titleOf(e.task))+'"':'',clear=bulkMode?'':btn('clearafter','Clear',{kind:'quiet',attrs:{'aria-label':'Clear the earlier task of '+titleOf(t)}})
 if(e.state==='open'&&!inLoop(t))return K.badge('After '+name.slice(1,-1))
 return'<span class="f03-wait">'+K.badge(e.state==='open'?'Waits in a loop with '+name:e.state==='removed'?'Earlier task was removed':name+(e.state==='archived'?' was archived':' was marked not done')+', so this can go ahead',e.state==='open'||e.state==='removed'?'warn':'')+clear+'</span>'
}
// A usual priority explains little, so it shows only when nothing else does.
// Where the row shows its own priority field (wide screens, own tasks), the priority reason stays out.
const reasonsOf=(r,shown=false)=>{
 const list=r?[...r.factors].sort((a,b)=>b.points-a.points).filter(f=>!(shown&&/priority$/i.test(f.text))):[],told=list.filter(f=>!/^(medium|low) priority$/i.test(f.text))
 return(told.length?told:list).slice(0,2)
}
// Reasons are suggestions, so they use the dashed chip. Overdue takes the warm tone.
const reasonHtml=(r,shown)=>reasonsOf(r,shown).map(f=>K.chip(f.text,{tone:'auto f03-reason'+(/^Overdue/.test(f.text)?' warn':''),attrs:f.open?{'data-open':f.open,title:'Open this exam'}:{'data-act':'why','data-factor':f.name},html:'<span>'+esc(f.text)+'</span>'})).join('')
function rowHtml(t,r,lead){
 const inline=wide.matches&&!bulkMode,lock=hub(t),title=titleOf(t),on=nowRunning&&String(nowRunning.id)===String(t.id),chosen=selectedTodos.has(t.id),open=inline&&String(openId)===String(t.id),done=!!t.completed
 const est=Math.round(+t.estimatedMinutes||0),rep=repeatOf(t),n=steps(t).length,plan=planned.get(String(t.id))
 // A finished task shows its date as past, so it does not read as overdue.
 const meta=[],due=(done&&t.dueDate?'Was due ':'')+dueText(t)
 if(needsSubject(t)&&!bulkMode)meta.push('<button type="button" class="f03-pick" data-edit="task:'+esc(t.id)+':subject">Pick subject</button>')
 else if(t.subject&&t.subject!=='Other')meta.push(inline?value(t,'subject',t.subject,'Subject'):'<span>'+esc(t.subject)+'</span>')
 if(lock)meta.push('<span>From '+esc(lock)+'</span>')
 if(t.dueDate||inline&&!lock)meta.push(lock||!inline?'<span>'+esc(due)+'</span>':value(t,'due',due,'Due date',t.dueDate?'':'faint'))
 if(inline&&!lock)meta.push(value(t,'priority',normalizedTaskPriority(t.priority),'Priority'))
 if(done&&t.completedAt)meta.push('<span>Finished '+esc(dayText(localDate(new Date(t.completedAt))))+'</span>')
 if(timeFact(t))meta.push(bulkMode?'<span>'+esc(timeFact(t).text)+'</span>':timeBar(t))
 else if(est||inline&&!lock)meta.push(inline?value(t,'estimate',est?span(est):'Add estimate','Estimate',est?'':'faint'):'<span>'+esc(span(est))+'</span>')
 if(rep)meta.push(inline&&!lock?action('repeat',repeatText(rep),'Repeat'):'<span>'+esc(repeatText(rep))+'</span>')
 if(n)meta.push('<span>'+steps(t).filter(s=>s.completed).length+' of '+plural(n,'step')+'</span>')
 else if(+t.progress)meta.push('<span>'+Math.round(t.progress)+'%</span>')
 if(plan)meta.push(K.badge('Planned '+(plan[0].date===localDate()?P.clock(plan[0].start):dayText(plan[0].date)),'good'))
 const tags=[t.isFocusTodo&&K.badge('Main focus','good'),t.pinned&&K.badge('Pinned'),r?.placed&&'<span class="f03-wait">'+K.badge('Placed by you')+(bulkMode?'':btn('unplace','Reset',{kind:'quiet',attrs:{'aria-label':'Reset the place of '+title}}))+'</span>',r?.notToday&&K.badge('Not today'),t.notDone&&!done&&K.badge('Not done','warn'),waitChip(t)].filter(Boolean).join('')
 const movable=inline&&!bulkMode&&!done&&(sortNow()==='rank'?r?.group==='next':sortNow()==='mine')
 const check=bulkMode?'<span class="f03-check pick'+(chosen?' on':'')+'" aria-hidden="true">'+(chosen?K.icon('check'):'')+'</span>':
  '<button type="button" class="f03-check'+(done?' on':'')+'" data-act="tick" aria-label="'+(done?'Reopen ':'Finish ')+esc(title)+'">'+K.icon('check')+'</button>'
 return'<li class="fx-row f03-row'+(lead?' f03-lead':'')+(open?' open':'')+(done?' done':'')+(chosen?' chosen':'')+'" tabindex="0" data-id="'+esc(t.id)+'" data-ref="task:'+esc(t.id)+'"'+(bulkMode?' role="option" aria-selected="'+chosen+'"':wide.matches?' aria-expanded="'+open+'"':'')+' aria-label="'+esc(title)+'">'+
  (movable?'<button type="button" class="f03-grip" data-handle aria-label="Move '+esc(title)+'. Drag, or press Alt and an arrow key">'+K.icon('equal')+'</button>':wide.matches&&!lead?'<i class="f03-grip" aria-hidden="true"></i>':'')+check+
  '<div class="grow">'+(lock||!inline?'<span class="title">'+esc(title)+'</span>':'<button type="button" class="title f03-title" data-edit="task:'+esc(t.id)+':title">'+esc(title)+'</button>')+
  '<div class="fx-meta">'+meta.join('')+'</div>'+(tags?'<div class="f03-tags">'+tags+'</div>':'')+(r&&!bulkMode&&reasonsOf(r,inline&&!lock).length?'<div class="f03-reasons">'+reasonHtml(r,inline&&!lock)+'</div>':'')+'</div>'+
  (bulkMode?'':'<div class="f03-side">'+(done||lock?'':'<span class="f03-play">'+btn('play',lead?(on?nowRunning.paused?'Resume':'Pause':'Start'):'',{iconName:on&&!nowRunning.paused?'timer':'play',kind:lead?'primary':'quiet',attrs:{'aria-label':(on?nowRunning.paused?'Resume ':'Pause ':'Start ')+title}})+
   (inline?btn('timers','',{iconName:'chevron-down',kind:'quiet',attrs:{'aria-label':'Timer choices for '+title}}):'')+'</span>')+
   '<button type="button" class="fx-btn quiet small only f03-more-btn" data-more="task:'+esc(t.id)+'" aria-label="More actions for '+esc(title)+'">'+K.icon('ellipsis')+'</button></div>')+
  (open?'<div class="f03-open">'+detailHtml(t)+'</div>':'')+'</li>'
}
const missedText=list=>{const show=list.length>12?[...list.slice(0,5),...list.slice(-5)]:list,text=show.map(k=>ui.date(k,{day:'numeric',month:'short'}));if(show!==list)text.splice(5,0,(list.length-10)+' more');return text.join(', ')}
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
  (lock?'':cell('Exact time',value(t,'time',t.dueTime?hhmm(t.dueTime):'Any time','Exact time'))+cell('Time of day',value(t,'window',t.dueWindow?window.DayParts?.get(t.dueWindow)?.name||t.dueWindow:'Any time','Time of day')))+
  cell('Priority',value(t,'priority',normalizedTaskPriority(t.priority),'Priority'))+
  cell('Estimate',value(t,'estimate',est,'Estimate')+(s&&prefs().switches.estimates?'<button type="button" class="f03-hint" data-act="useestimate" data-min="'+(s.minutes||Math.round(+t.estimatedMinutes*s.ratio/5)*5)+'">'+esc(s.minutes?'Usually '+span(s.minutes)+'. Use':s.ratio===1?'':'You usually take '+s.ratio+' times as long. Use '+span(Math.round(+t.estimatedMinutes*s.ratio/5)*5))+'</button>':''))+
  (lock?'':cell('Repeat',action('repeat',rep?repeatText(rep):'Does not repeat','Repeat')+(rep?'<small>'+esc(next?'Next '+dayText(next):'Last one')+'</small>':'')+(canBeToday(t)?btn('usetoday','Set to today',{kind:'quiet'}):''))+(t.missed?.length?cell(plural(t.missed.length,'date')+' passed','<span class="f03-still f03-missed">'+esc(missedText(t.missed))+'</span>'):''))+
  cell('Reminder',action('reminder',t.reminderAt?stampText(t.reminderAt):'No reminder','Reminder'))+
  cell('Category',value(t,'category',categoryName(t.category),'Category'))+
  (lock?'':cell('List',value(t,'list',LISTS.find(x=>x[0]===listOf(t))[1],'List')+(listOf(t)==='shopping'?'<small>'+esc(MONEY)+'</small>':'')))+
  cell('After',action('after',!e?'Nothing':e.state==='removed'?'Earlier task was removed':titleOf(e.task),'Earlier task')+(e?'<small>'+esc(inLoop(t)&&e.state==='open'?'These tasks wait for each other. Clear one':EARLIER[e.state])+'</small>':'')+(e?btn('clearafter','Clear',{kind:'quiet'}):''))+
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
  const t=find(id),row=t&&!t.completed&&rowOf(id);if(!row)continue
  back.delete(id);if(studyReduced())continue
  const h=row.offsetHeight;row.style.height=h+'px';row.style.overflow='hidden';row.classList.add('f03-gone','f03-still');void row.offsetHeight
  row.classList.remove('f03-gone','f03-still');setTimeout(()=>{row.style.height='';row.style.overflow=''},220)
 }
}
function paint(){
 if(holding||!visible())return
 const had=host.contains(document.activeElement)
 readPlans();nowRunning=running()
 const p=prefs(),fresh=rows(),rank=sortNow()==='rank',list=todos.filter(t=>matches(t))
 paintHead(fresh);paintLive();paintBanner(p);paintBar(p,rank,fresh);paintList(p,rank,fresh,list);paintBulk();paintFoot()
 archiveApi?.draw();if(back.size)unfold()
 if(sheet){const t=find(sheet.id);if(!t)sheet.api.close();else put(sheet.api.body,detailHtml(t,true))}
 if(had&&lost())land()
}
// Free time today, with the reason when the goal or the limit leaves less than the open hours.
function roomText(){
 const today=localDate(),d=P.capacity(today,today).days[0],open=span(d.gapMin)+' open',limit=P.settings().capMin!=null?'daily limit':'daily goal'
 return!d.gapMin?'no open time left today':d.freeMin>=d.gapMin?span(d.gapMin)+' free':S.targets.isRest(today)?'rest day, '+open:d.freeMin?span(d.freeMin)+' left of the '+limit+', '+open:limit+' already planned, '+open
}
function paintHead(fresh){
 const due=t=>late(t)||statusTest.today(t),all=todos.filter(due),n=all.length,past=all.filter(late).length,here=view.list==='all'?n:all.filter(t=>listOf(t)===view.list).length,scope=here===n?'':' in all lists'
 const work=fresh.filter(r=>due(r.task)).reduce((n,r)=>n+P.left(r.task),0),room=roomText()
 put(part('head'),K.head('Tasks',{sub:n?plural(n,'task')+' due by tonight'+scope+(past?past===n?', all overdue':', '+past+' overdue':'')+'. '+span(work)+' of work, '+room:'Nothing is due today. '+cap(room),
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
// A task with a set time that has passed would still be overdue today.
const firstMove=t=>timePassed(t)?add(localDate(),1):localDate()
const newDates=list=>{
 const today=localDate(),key=S.version()+today+list.length
 if(proposed.key!==key){
  const by={},items=list.slice(0,40).map((t,i)=>({key:'move:'+t.id,kind:'task',ref:t.id,subjectId:subjectId(t),minutes:P.left(t),tier:2,order:[i],reason:'',title:titleOf(t)}))
  for(const x of P.propose({items,from:today,to:add(today,6)}).placed)by[x.item.ref]=x.date
  proposed={key,by}
 }
 return Object.fromEntries(list.map(t=>{const k=moves[t.id]||proposed.by[t.id]||add(today,1),first=firstMove(t);return[t.id,k<first?first:k]}))
}
function paintBanner(p){
 const list=p.switches.overdue?overdueList():[]
 if(!list.length)return put(part('banner'),'')
 const total=tasksIn('overdue'),kept=total.filter(t=>!hub(t)&&!list.includes(t)).length,apps=total.filter(hub).length
 const note=[kept&&kept+' kept until tomorrow',apps&&apps+' from other apps'].filter(Boolean).join(', ')
 const dates=newDates(list),open=bannerAll||wide.matches,some=bannerAll?list:list.slice(0,3)
 put(part('banner'),'<section class="fx-panel f03-overdue"><header><h3>'+plural(list.length,'overdue task')+elsewhere('overdue',total.length)+(note?' <small>'+note+'</small>':'')+'</h3><div class="fx-actions">'+(open?'':btn('bannerall','Review'))+btn('moveall','Move all',{kind:open?'primary':''})+'</div></header>'+
  (open?'<ul class="fx-list">'+some.map(t=>'<li class="fx-row" data-task="'+esc(t.id)+'" data-ref="late:'+esc(t.id)+'"><div class="grow"><button type="button" class="title f03-title" data-act="open">'+esc(titleOf(t))+'</button><div class="fx-meta"><span>'+esc(t.subject||'Other')+'</span><span>Was due '+esc(t.dueDate===localDate()?'today at '+hhmm(t.dueTime):dayText(t.dueDate))+'</span></div></div><div class="fx-actions">'+
   btn('movedate',dayText(dates[t.id]),{kind:'quiet',iconName:'calendar-days',attrs:{'aria-label':'New date '+dayText(dates[t.id])+'. Change'}})+btn('move','Move',{attrs:{'aria-label':'Move '+titleOf(t)+' to '+dayText(dates[t.id])}})+btn('drop','Drop',{attrs:{'aria-label':'Drop '+titleOf(t)+'. Archives the task'}})+btn('keep','Keep',{kind:'quiet',attrs:{'aria-label':'Keep '+titleOf(t)+'. Hides this until tomorrow'}})+'</div></li>').join('')+'</ul>'+
   (list.length>some.length?btn('bannerall','Show all '+list.length,{kind:'quiet'}):bannerAll&&(list.length>3||!wide.matches)?btn('bannerless','Show less',{kind:'quiet'}):''):'')+'</section>')
}
const subjectName=()=>view.subjectId?S.subjects.get(view.subjectId)?.code||'Other':'All subjects'
// Each status tab carries its meaning as a tooltip and description.
const explain=html=>html.replace(/data-status="(\w+)"/g,(all,id)=>all+' title="'+esc(meaning(id))+'"')
function paintBar(p,rank,fresh){
 const count=v=>todos.filter(t=>matches(t,{...view,...v})).length,open={status:'open',subjectId:'',priority:'',q:''}
 const lists=LISTS.map(([id,label])=>({id,label,count:todos.filter(t=>matches(t,{...open,list:id})).length})).filter(x=>x.id!=='shopping'||x.count||view.list==='shopping')
 const quick=['open','today','overdue','urgent'],sort='Sort: '+SORTS.find(x=>x[0]===sortNow())[1]
 const active=[view.status!=='open',view.subjectId,view.priority].filter(Boolean).length
 const search='<input class="fx-input f03-search" id="f03Search" type="search" aria-label="Search tasks" placeholder="Search tasks" value="'+esc(view.q)+'">'
 const views=p.views.map(v=>'<button type="button" class="fx-btn small" data-act="useview" data-view="'+esc(v.id)+'" aria-pressed="'+(JSON.stringify({...view,...v.filters})===JSON.stringify(view))+'">'+esc(v.name)+'</button>').join('')
 put(part('bar'),wide.matches?
  '<div class="f03-bar">'+K.seg('list',lists,view.list,'List')+search+btn('select',bulkMode?'Cancel select':'Select',{iconName:'list-checks',attrs:{'aria-pressed':String(bulkMode)}})+'</div>'+
  '<div class="f03-bar">'+explain(K.seg('status',STATUS.filter(x=>quick.includes(x[0])||x[0]===view.status).map(([id,label])=>({id,label,count:id==='overdue'||id==='today'?count({status:id}):null})),view.status,'Status'))+
  btn('statusmenu','More status',{kind:'quiet'})+btn('subjectmenu',subjectName(),{iconName:'book-open',kind:view.subjectId?'f03-set':'quiet'})+btn('prioritymenu',view.priority?view.priority+' priority':'Any priority',{kind:view.priority?'f03-set':'quiet'})+btn('sort',sort,{kind:'quiet'})+views+btn('views','Views',{kind:'quiet'})+(filtered()?btn('clear','Clear filters',{kind:'quiet'}):'')+'</div>':
  '<div class="f03-bar">'+search+btn('filters',active?'Filter ('+active+')':'Filter')+btn('select',bulkMode?'Cancel':'Select')+'</div>'+(views?'<div class="f03-bar" data-scroll="views">'+views+'</div>':''))
 mirror()
}
const group=(title,note,items,key,html,extra='')=>!items.length?'':'<section class="f03-group" aria-label="'+esc(title)+'"><header><h3>'+esc(title)+' <small class="fx-num">'+items.length+'</small></h3>'+(note?'<span class="fx-note">'+esc(note)+'</span>':'')+extra+'</header><ul class="fx-list" '+(key==='next'||key==='flat'?'data-rows':'data-static')+(bulkMode?' role="listbox" aria-multiselectable="true" aria-label="'+esc(title)+'"':'')+'>'+items.slice(0,shown[key]).map(html).join('')+'</ul>'+(items.length>shown[key]?btn('showmore','Show '+Math.min(50,items.length-shown[key])+' more of '+(items.length-shown[key]),{kind:'quiet',attrs:{'data-key':key}}):'')+'</section>'
const visibleRows=()=>{
 const fresh=rows(),by=new Map(fresh.map(r=>[r.task.id,r]))
 if(sortNow()==='rank'&&view.status!=='done'&&view.status!=='notdone')return{by,list:null,ranked:settle(fresh).filter(r=>matches(r.task))}
 return{by,list:todos.filter(t=>matches(t)),ranked:null}
}
function emptyText(){
 if(view.list==='shopping'&&view.status==='open'&&!view.q)return'Nothing to buy or pay is open'
 const p=view.priority?view.priority.toLowerCase()+' priority ':'',c=view.subjectId?subjectName()+' ':''
 return'No '+p+c+'tasks '+{open:'are open',today:'are due today',overdue:'are overdue',urgent:'are urgent',undated:'are without a date',stale:'have been open over a week',notdone:'are marked not done',done:'are finished',all:view.q?'match':'here yet'}[view.status]+(view.q?(view.status==='all'?' "':' for "')+view.q+'"':'')
}
// Finished rows fold together under All when the setting asks for it. A search in another view folds the finished ones it finds.
const folded=list=>{
 if(view.status==='all'){const done=list.filter(t=>t.completed);return smartFeatures.autoHideCompleted&&done.length>=3?done:[]}
 return view.q&&view.status!=='done'?todos.filter(t=>matches(t,{...view,status:'done'})):[]
}
const byFinish=(a,b)=>String(b.completedAt||'').localeCompare(String(a.completedAt||''))
function doneFold(list){
 if(!list.length)return''
 const toggle=btn('donefold',(showDone?'Hide ':'Show ')+list.length+' finished',{kind:showDone?'quiet':'',iconName:showDone?'chevron-down':'chevron-right',attrs:{'aria-expanded':String(showDone)}})
 return showDone?group('Finished','',[...list].sort(byFinish),'done',t=>rowHtml(t,null),toggle):'<div class="f03-fold">'+toggle+'</div>'
}
const inArchive=q=>todos.filter(t=>t.archived&&!t.ritual?.skipped&&hasWords(t,q))
function archiveNote(){
 const n=view.q?inArchive(view.q).length:0
 return n?'<p class="f03-fold fx-note">'+plural(n,'archived task')+(n===1?' matches ':' match ')+btn('archfind','Open archive',{iconName:'archive'})+'</p>':''
}
function paintList(p,rank,fresh,list){
 const hint=!p.hintSeen&&todos.some(isOpen)?'<p class="f03-first">Tap a row to open it. Tap ✓ to finish it. '+btn('hint','Got it',{kind:'quiet'})+'</p>':''
 const fold=folded(list),inFold=new Set(fold),after=doneFold(fold)+archiveNote(),money=view.list==='shopping'?'<p class="fx-note f03-money">'+esc(MONEY)+'</p>':''
 list=list.filter(t=>!inFold.has(t))
 if(!list.length){
  const html=filtered()?fold.length&&view.status==='all'?'':K.empty(emptyText(),(view.q&&(view.list!=='all'||view.subjectId||view.priority||!fold.length)&&todos.some(t=>matches(t,{list:'all',status:'all',subjectId:'',priority:'',q:view.q}))?K.button('Search all lists',{kind:'primary',attrs:{'data-act':'everywhere'}}):'')+K.button('Clear filters',{attrs:{'data-act':'clear'}}),'search'):
   money?K.empty(emptyText(),'','shopping-cart'):K.empty('Add the next thing you must hand in',K.button('Add a task',{kind:'primary',iconName:'plus',attrs:{'data-act':'addfocus'}}),'pencil-line')
  return put(part('list'),money+html+after)
 }
 const v=visibleRows(),about=view.status==='open'?'':meaning(view.status)
 if(v.ranked){
  const g=name=>v.ranked.filter(r=>r.group===name),next=g('next'),lead=next[0],moved=drifted(settle(fresh),fresh)
  const rest=list.filter(t=>!v.by.has(t.id))
  return put(part('list'),hint+money+(about?'<p class="fx-note f03-about">'+esc(about)+'</p>':'')+
   group('Do next',"",next,'next',r=>rowHtml(r.task,r,r===lead&&!bulkMode),(moved?btn('update','Update order',{iconName:'zap'}):'')+btn('why','Why this order',{kind:'quiet'}))+
   group('Waiting','Another task comes first',g('waiting'),'waiting',r=>rowHtml(r.task,r))+
   group('Later','No date soon',g('later'),'later',r=>rowHtml(r.task,r))+
   group('Decided','Finished or marked not done',rest,'flat',t=>rowHtml(t,null)).replace('data-rows','data-static')+after)
 }
 const sort=SORTERS[sortNow()]||byDue,sorted=v.list.filter(t=>!inFold.has(t)).map((t,i)=>({t,i})).sort((a,b)=>+!!a.t.completed-+!!b.t.completed||(sortNow()==='mine'?+!!b.t.pinned-+!!a.t.pinned:0)||(view.status==='done'?byFinish(a.t,b.t):0)||sort(a.t,b.t)||a.i-b.i).map(x=>x.t)
 put(part('list'),hint+money+group(STATUS.find(x=>x[0]===view.status)[1],(about?about+'. ':'')+(view.status==='done'?'Latest first':'Sorted by '+SORTS.find(x=>x[0]===sortNow())[1].toLowerCase()),sorted,'flat',t=>rowHtml(t,v.by.get(t.id)))+after)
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
 if(t.archived){showArchiveSheet({id});return}
 if(!matches(t))Object.assign(view,{list:listOf(t),status:t.completed?'done':t.notDone?'notdone':'open',subjectId:'',priority:'',q:''})
 if(t.completed)showDone=true
 for(const k of Object.keys(shown))shown[k]=Math.max(shown[k],todos.length)
 openRow(id)
}
function openRow(id){
 const t=find(id);if(!t)return gone()
 if(!prefs().hintSeen)sawHint()
 if(bulkMode)setBulk(false)
 openId=id
 if(wide.matches){paint();return}
 paint()
 if(sheet){if(String(sheet.id)===String(id))return;sheet.api.close()}
 const at=[...host.querySelectorAll('.f03-row')].indexOf(rowOf(id))
 const api=ui.sheet({title:'Task',kind:'sheet',content:body=>{body.classList.add('f03-sheet');body.dataset.task=String(id);last.set(body,detailHtml(t,true));body.innerHTML=last.get(body);listen(body);wire(body)},onClose:()=>{sheet=null;openId=null;paint();if(document.querySelector('dialog[open]'))return;const row=rowOf(id);if(row)row.focus({preventScroll:true});else land(at)}})
 sheet={id,api}
}
const toggleOpen=id=>{if(wide.matches&&String(openId)===String(id)){openId=null;paint()}else openRow(id)}
// A moved row takes its place in the whole order, also while a filter is on.
function moveTo(id,to,ids){
 const t=find(id);if(!t)return
 const seen=ids.filter(x=>x!==String(id)),after=seen[to],before=seen[to-1]
 const place=all=>{const list=all.filter(x=>x!==String(id)),at=after!=null?list.indexOf(after):list.indexOf(before)+1;list.splice(at<0?list.length:at,0,String(id));return list}
 if(sortNow()==='mine'){
  S.undo.run(quoted(t)+' moved to place '+(to+1),()=>{const order=place(todos.map(x=>String(x.id))),by=new Map(todos.map(x=>[String(x.id),x]));todos=order.map(x=>by.get(x));save()})
  return
 }
 const all=settle(rows()),was=frozen,next=place(all.filter(r=>r.group==='next').map(r=>String(r.task.id)))
 const r=S.undo.run(quoted(t)+' moved to place '+(next.indexOf(String(id))+1),()=>{next.forEach((x,i)=>{const y=find(x);if(x===String(id)||y.rankPin!=null)y.rankPin=i});frozen=[...next,...all.filter(r=>r.group!=='next').map(r=>String(r.task.id))];save()})
 if(r.problem){frozen=was;paint()}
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
// What the daily limit is, how much of it is taken and where it comes from.
function limitText(){
 const today=localDate(),d=P.capacity(today,today).days[0],own=P.settings().capMin!=null,rest=S.targets.isRest(today),name=own?'daily limit':'daily goal'
 return{title:rest?'Today is a rest day':d.freeMin?'Only '+span(d.freeMin)+' of your daily limit is left':'Your daily limit is reached',
  note:rest?'Nothing is suggested on rest days.':'Your '+name+' is '+span(d.capMin)+(own?'':', and it is the limit for planned study')+'. '+span(d.plannedMin)+' is done or planned.',action:rest||!own?'Change the daily goal':'Change the daily limit'}
}
function fitSheet(first){
 const today=localDate();let items=first||settle(rows()).filter(r=>r.group==='next'&&!hub(r.task)&&!planned.has(String(r.task.id))).slice(0,12).map((r,i)=>itemOf(r.task,i,r.tier))
 const off=new Set(),left=new Set()
 let result={placed:[],unplaced:[]}
 const api=ui.sheet({title:'Fit today',kind:sheetKind(),content:body=>{body.classList.add('f03-sheet')},onClose:()=>{fitDraw=null;paint()}})
 const draw=()=>{
  result=P.propose({items:items.filter(x=>!left.has(x.key)),from:today,to:today})
  const limited=result.unplaced.some(u=>u.why==='Daily limit reached'),limit=limited?limitText():null
  K.draw(api.body,(result.placed.length?'<p class="fx-note">Nothing is planned until you add it.</p><ul class="fx-list">'+result.placed.map(x=>'<li class="fx-row fx-proposed"><label class="f03-tick"><input type="checkbox" data-pick="'+esc(x.id)+'" aria-label="Add '+esc(x.item.title)+'"'+(off.has(x.id)?'':' checked')+'></label><div class="grow"><span class="title">'+esc(x.item.title)+(x.item.part?' (part '+x.item.part+')':'')+'</span><div class="fx-meta"><span class="fx-num">'+P.clock(x.start)+' to '+P.clock(x.end)+'</span><span>'+esc(x.reason)+'</span></div></div></li>').join('')+'</ul>':limit?'':K.empty(items.length?'No task fits in the time left today':'No open task needs a place today'))+
   (limit?'<section class="f03-limit"><strong>'+esc(limit.title)+'</strong><p class="fx-note">'+esc(limit.note)+'</p>'+K.button(limit.action,{small:true,attrs:{'data-limit':true}})+'</section>':'')+
   (result.unplaced.length?'<h3>Did not fit</h3><ul class="fx-list">'+result.unplaced.map((u,i)=>'<li class="fx-row f03-unfit" data-task="'+esc(u.item.ref)+'" data-i="'+i+'"><div class="grow"><span class="title">'+esc(u.item.title)+'</span><div class="fx-meta"><span>'+esc(u.why)+'</span><span>'+u.item.minutes+' min</span></div></div><div class="f03-chips">'+(u.split&&!u.item.part?'<button type="button" class="fx-btn small" data-fit="split">Split into '+u.split+'</button>':'')+'<button type="button" class="fx-btn small" data-fit="shorten">Shorten</button><button type="button" class="fx-btn small" data-fit="date">Change due date</button><button type="button" class="fx-btn quiet small" data-fit="leave">Leave unplaced</button></div></li>').join('')+'</ul>':''))
  const n=result.placed.filter(x=>!off.has(x.id)).length
  hold(api)
  api.setActions([{label:'Cancel'},...(n?[{label:'Add '+plural(n,'block'),primary:true,run:accept}]:[])])
 }
 K.on(api.body,'click','[data-limit]',async(/** @type {any} */el)=>{
  if(P.settings().capMin==null){S.setup?.goal?S.setup.goal(el):window.editDeskGoal();return}
  await saveForm({title:'Daily limit',fields:[{name:'min',label:'Most study in a day, in minutes',type:'number',min:0,max:960,value:P.settings().capMin,hint:'Empty uses the goal of each day'}]},v=>S.settings.set('planning.capMin',v.min===''?null:+v.min,'Daily limit changed'))
  if(api.el.isConnected)draw()
 })
 const accept=()=>{
  const out=P.accept(result.placed.filter(x=>!off.has(x.id)))
  if(!out.ok){refusal(out,'This time is taken now');draw();return}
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
 fitDraw=draw
 draw()
}
const askEstimate=async(t,most)=>!!(await saveForm({title:'Shorten '+titleOf(t),fields:[{name:'minutes',label:'Minutes left to do',type:'number',min:5,max:1440,value:most||P.left(t),required:true}]},
 v=>edit(t.id,n=>n+' has '+span(Math.round(+v.minutes))+' left',x=>{x.estimatedMinutes=P.tracked(t)+Math.round(+v.minutes)})))?.ok
const askDate=async t=>!!(await saveForm({title:'Change due date',fields:[{name:'date',label:'Due date',type:'date',value:t.dueDate||localDate(),required:true}]},v=>edit(t.id,n=>n+' is due '+dayText(v.date),x=>setDue(x,v.date))))?.ok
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
 K.on(api.body,'click','[data-gap]',(/** @type {any} */el)=>{const out=P.accept([found.out[+el.dataset.gap]],{label:quoted(t)+' placed on '+slotText(found.out[+el.dataset.gap])});if(out.ok)api.close();else{refusal(out);draw()}})
 K.on(api.body,'click','[data-fix]',async(/** @type {any} */el)=>{
  const how=el.dataset.fix
  if(how==='leave')return api.close()
  if(how==='split'){
   const item=itemOf(find(id)),r=P.propose({items:P.split(item,+el.dataset.parts),from:localDate(),to:found.end})
   if(!r.placed.length){showToast(r.unplaced[0]?.why||'No part fits','warning');return}
   K.draw(api.body,'<p class="fx-note">Nothing is planned until you add it.</p><ul class="fx-list">'+r.placed.map(x=>'<li class="fx-row fx-proposed"><div class="grow"><span class="title">Part '+x.item.part+'</span><div class="fx-meta"><span>'+esc(slotText(x))+'</span></div></div></li>').join('')+'</ul>'+(r.unplaced.length?'<p class="fx-note">'+plural(r.unplaced.length,'part')+' did not fit. '+esc(r.unplaced[0].why)+'</p>':''))
   api.setActions([{label:'Cancel'},{label:'Add '+plural(r.placed.length,'block'),primary:true,run:()=>{const out=P.accept(r.placed,{label:quoted(t)+' split into '+plural(r.placed.length,'block')});if(out.ok)api.close();else refusal(out)}}]);return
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
  if(el.dataset.weight){const n=+el.value;if(el.value===''||!(n>=0&&n<=100)){el.setAttribute('aria-invalid','true');showToast('Use 0 to 100','warning');return}reorder();setPrefs(WEIGHTS.find(w=>w[0]===el.dataset.weight)[1]+' weight is '+n,p=>{p.weights={...p.weights,[el.dataset.weight]:n}})}
  if(el.dataset.switch){reorder();setPrefs(el.closest('label').innerText.trim()+(el.checked?' turned on':' turned off'),p=>{p.switches={...p.switches,[el.dataset.switch]:el.checked}})}
  draw()
 })
 K.on(api.body,'click','[data-why]',(/** @type {any} */el)=>{if(el.dataset.why==='reset'){reorder();setPrefs('Weights reset',p=>{delete p.weights})}else unplace(el.closest('[data-task]').dataset.task);draw()})
 draw()
}
// The row moves down the page, so focus stays at its old place in the list.
function notToday(id){
 const row=visible()&&rowOf(id),at=row?[...host.querySelectorAll('.f03-row')].indexOf(row):-1
 reorder();S.undo.run(quoted(find(id))+' hidden for today',()=>S.today.notNow('task:'+id));paint()
 if(at>=0)land(at)
}
const unplace=id=>{reorder();edit(id,n=>n+' is back in the suggested order',t=>{delete t.rankPin})}

// ---------- Popovers ----------

// `apply` returns what the save said. A refused one opens the popover again with the same choices.
function repeatPop(anchor,apply,current,task,draft=current){
 let days=[...(draft?.days||[])]
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f03-pop')
  const next=task&&current?nextDate(task):null
  el.innerHTML='<div class="f03-days" role="group" aria-label="Weekdays">'+WEEK.map(d=>'<button type="button" class="fx-btn small" data-day="'+d+'" aria-pressed="'+days.includes(d)+'">'+NAMES[d]+'</button>').join('')+'</div><div class="f03-chips"><button type="button" class="fx-btn quiet small" data-set="0123456">Every day</button><button type="button" class="fx-btn quiet small" data-set="12345">Weekdays</button></div>'+
   field('End date','<input class="fx-input" type="date" data-until value="'+esc(draft?.until||'')+'">')+'<p class="fx-note">'+(current?esc(next?'Next '+dayText(next):'This is the last one'):'The next copy appears when you finish this one')+'</p><div class="f03-chips"><button type="button" class="fx-btn primary small" data-save>Save</button>'+(next?'<button type="button" class="fx-btn small" data-skip>Skip this one</button>':'')+(current?'<button type="button" class="fx-btn quiet small" data-stop>Stop repeating</button>':'')+'</div>'
  const mark=()=>el.querySelectorAll('[data-day]').forEach((/** @type {any} */b)=>b.setAttribute('aria-pressed',String(days.includes(+b.dataset.day))))
  el.addEventListener('click',e=>{
   const b=/** @type {any} */(e.target).closest('button');if(!b)return
   if(b.dataset.day){const d=+b.dataset.day;days=days.includes(d)?days.filter(x=>x!==d):[...days,d];mark()}
   if(b.dataset.set){days=[...b.dataset.set].map(Number);mark()}
   if('save'in b.dataset){const until=/** @type {any} */(el.querySelector('[data-until]')).value;close();const next={...current,days};if(until)next.until=until;else delete next.until;if(apply(days.length?next:null)?.problem&&anchor.isConnected)repeatPop(anchor,apply,current,task,next)}
   if('stop'in b.dataset){close();apply(null)}
   if('skip'in b.dataset){close();edit(task.id,n=>n+' skipped. Now due '+dayText(next),t=>setDue(t,next))}
  })
 },{label:'Repeat'})
}
const applyRepeat=(t,r)=>{setRepeat(t,r);if(r&&!t.dueDate)setDue(t,Array.from({length:7},(_,i)=>add(localDate(),i)).find(k=>r.days.includes(S.parseDay(k).getDay())))}
function reminderPop(anchor,id,typed=''){
 const t=find(id)
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f03-pop')
  const ask='Notification'in window&&Notification.permission==='default'
  el.innerHTML=(t.dueDate?'<div class="f03-chips">'+[[0,'When due'],[1,'1 hour before'],[3,'3 hours before'],[24,'1 day before'],[48,'2 days before']].map(([h,l])=>'<button type="button" class="fx-btn small" data-hours="'+h+'" aria-pressed="'+(t.reminderHours===h)+'">'+l+'</button>').join('')+'</div>':'')+
   field('Date and time','<input class="fx-input" type="datetime-local" data-at value="'+esc(typed||t.reminderAt||'')+'">')+'<p class="fx-note">The app must be open for a reminder to show.</p><div class="f03-chips"><button type="button" class="fx-btn primary small" data-save>Save</button>'+(t.reminderAt?'<button type="button" class="fx-btn quiet small" data-off>Remove</button>':'')+(ask?'<button type="button" class="fx-btn quiet small" data-allow>Allow notifications</button>':'')+'</div>'
  el.addEventListener('click',e=>{
   const b=/** @type {any} */(e.target).closest('button');if(!b)return
   if(b.dataset.hours){close();setReminderBefore(id,+b.dataset.hours)}
   if('save'in b.dataset){const at=/** @type {any} */(el.querySelector('[data-at]')).value;if(!at)return;close();if(edit(id,n=>'Reminder for '+n+' on '+stampText(at),x=>setReminder(x,{at})).problem&&anchor.isConnected)reminderPop(anchor,id,at)}
   if('off'in b.dataset){close();edit(id,n=>'Reminder for '+n+' removed',x=>setReminder(x))}
   if('allow'in b.dataset)Notification.requestPermission().then(answer=>{
    // Block and break reminders start with the same permission.
    initializeNotifications();b.remove()
    if(answer!=='granted')el.querySelector('.fx-note').textContent='The browser keeps notifications off. Reminders show inside the app while it is open.'
    if(lost()&&el.isConnected)/** @type {any} */(el.querySelector('[data-at]')).focus()
   })
  })
 },{label:'Reminder'})
}
const setReminderBefore=(id,h)=>edit(id,n=>'Reminder for '+n+(h?' '+(h<24?plural(h,'hour'):plural(h/24,'day'))+' before':' when due'),t=>setReminder(t,{hours:h}))
function afterPop(anchor,id){
 ui.popover(anchor,(el,close)=>{
  const now=earlier(find(id)||{}),current=now?String(now.id):''
  el.classList.add('f03-pop','f03-after')
  el.innerHTML='<p class="fx-note">Pick the task that has to be finished first. This one can be started before it, but not finished.</p><input class="fx-input" type="search" aria-label="Find the earlier task" placeholder="Find a task"><div class="f03-pick-list" role="group" aria-label="Earlier task"></div>'+(now?'<div>'+K.button('Wait for nothing',{small:true,attrs:{'data-none':true}})+'</div>':'')
  const input=/** @type {any} */(el.querySelector('input')),box=el.querySelector('.f03-pick-list'),MOST=60
  const about=t=>t.completed?'Done':t.archived?'Archived':t.notDone?'Not done':'Open'+(t.dueDate?', due '+ui.due(t.dueDate):'')
  const why=t=>leadsTo(t,id)?'It already waits for this task':!live(t)?'Nothing to wait for':''
  const draw=()=>{
   const q=input.value,list=todos.filter(t=>String(t.id)!==String(id)&&(String(t.id)===current||live(t)||wordsOf(q).length)&&hasWords(t,q)).map(t=>({t,mine:String(t.id)===current,no:why(t)})).sort((a,b)=>+b.mine-+a.mine||+!!a.no-+!!b.no)
   box.innerHTML=list.slice(0,MOST).map(({t,mine,no})=>'<button type="button" class="fx-btn quiet" data-on="'+esc(t.id)+'" aria-pressed="'+mine+'"'+(no&&!mine?' aria-disabled="true"':'')+'><span class="grow">'+esc(titleOf(t))+'<small>'+esc((mine?'Chosen. ':'')+about(t)+(no&&!mine?'. '+no:''))+'</small></span>'+(mine?K.icon('check'):'')+'</button>').join('')+
    (list.length>MOST?'<p class="fx-note">'+(list.length-MOST)+' more. Type to find them</p>':'')||'<p class="fx-note">'+(q?'No task matches':'No other open task')+'</p>'
  }
  input.oninput=draw;draw()
  el.addEventListener('click',e=>{
   const b=/** @type {any} */(e.target).closest('[data-on],[data-none]');if(!b||b.getAttribute('aria-disabled')==='true')return
   close();if('none'in b.dataset)depend(id,null);else if(b.dataset.on!==current)depend(id,b.dataset.on)
  })
 },{label:'Earlier task'})
}
const linkForm=async(id,i)=>{
 const t=find(id);if(!t)return gone()
 const old=t.links?.[i]
 await saveForm({title:old?'Edit link':'Add link',action:old?'Save':'Add link',fields:[{name:'url',label:'Address',type:'url',value:old?.url||'https://',required:true,validate:x=>safeTaskUrl(x)?'':'Use an address that starts with http or https'},{name:'label',label:'Label',value:old?.label||''}]},
 v=>edit(id,'Link '+quote(v.label||'Resource')+(old?' changed':' added'),x=>{const link={...(old||{id:S.uid('lk-')}),url:safeTaskUrl(v.url),label:v.label||'Resource'};x.links=old?x.links.map((l,n)=>n===i?link:l):[...(x.links||[]),link]}))
}
const dropLink=(id,i)=>{const l=find(id)?.links?.[i];if(l)edit(id,'Link '+quote(l.label||'Link')+' removed',t=>{t.links=t.links.filter((_,n)=>n!==i);if(!t.links.length)delete t.links})}
function sessionsSheet(id){
 const t=find(id);if(!t)return gone()
 const api=ui.sheet({title:'Time on '+titleOf(t),kind:'sheet',content:body=>{body.classList.add('f03-sheet')},onClose:()=>paint(),actions:[{label:'Add time',run:async()=>{await addTime(id);draw()}},{label:'Done',primary:true}]})
 const draw=()=>{
  const list=S.sessions.list({taskId:t.id}),f=timeFact(find(id)||t)
  K.draw(api.body,(f?'<p>'+esc(f.text)+'</p>':'')+(list.length?'<ul class="fx-list">'+list.map(s=>'<li class="fx-row" data-session="'+esc(s.id)+'" data-ref="time:'+esc(s.id)+'"><div class="grow"><span class="title">'+esc(dayText(S.sessions.day(s)))+'</span><div class="fx-meta"><span>'+esc(ui.hours(s.durationSec))+'</span>'+(s.rating?'<span>Rated '+s.rating+' of 5</span>':'')+(s.note?'<span>'+esc(s.note)+'</span>':'')+'</div></div><button type="button" class="fx-btn small" data-time="fix">Change</button><button type="button" class="fx-btn quiet small" data-time="drop">Remove</button></li>').join('')+'</ul>':K.empty('No time recorded. Press Start on the task, or add time.')))
  hold(api,'footer button')
 }
 K.on(api.body,'click','[data-time]',async(/** @type {any} */el)=>{
  const s=S.sessions.get(el.closest('[data-session]').dataset.session);if(!s)return draw()
  if(el.dataset.time==='drop')S.sessions.remove(s.id)
  else await saveForm({title:'Change length',fields:[{name:'minutes',label:'Minutes',type:'number',min:1,max:1440,value:Math.round(s.durationSec/60),required:true}]},v=>{
   // A longer session keeps its end when it would otherwise run past now.
   const sec=Math.round(+v.minutes)*60,end=S.sessions.end?.(s)||s.start+s.durationSec*1000
   return S.sessions.correct(s.id,{durationSec:sec,...(s.start+sec*1000>Date.now()&&{start:end-sec*1000})})
  })
  draw()
 })
 draw()
}
const addTime=async id=>{
 const t=find(id);if(!t)return gone()
 await saveForm({title:'Add time',action:'Add time',fields:[{name:'minutes',label:'Minutes',type:'number',min:1,max:1440,value:30,required:true},{name:'date',label:'Date',type:'date',value:localDate(),required:true,validate:x=>x>localDate()?'Choose today or an earlier date':''}]},v=>{
  const sec=Math.round(+v.minutes)*60
  return S.undo.run(ui.hours(sec)+' added to '+quoted(t),()=>S.sessions.add({subject:t.subject,taskId:t.id,durationSec:sec,start:v.date===localDate()?Date.now()-sec*1000:S.parseDay(v.date).getTime()+432e5,source:'log'}))
 })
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
 const dates=new Set(picks.map(x=>x.due||'')),when=dates.size>1?'':picks[0].due?', due '+(picks[0].due===localDate()?'today':dayText(picks[0].due)):', with no date'
 return S.undo.run(plural(picks.length,'task')+' from '+quote(tpl.name)+' added'+when,()=>{for(const x of picks)S.quietly(()=>createTasks({task:x.task,subjects:[x.subject],priority:x.priority,category:x.category||null,dueDate:x.due||null}));save()})
}
// Closing a dialog on top of another one leaves the notices behind the one below, so they move back into it.
const lift=api=>{const box=byId('toastContainer');if(box&&api.el.isConnected)api.el.append(box)}
// Keeps focus inside an open sheet after its focused row is gone.
const hold=(api,to='.st-close')=>{if(api.el.isConnected&&!api.el.contains(document.activeElement))/** @type {any} */(api.el.querySelector(to)).focus({preventScroll:true})}
function templatesSheet(){
 const api=ui.sheet({title:'Templates',kind:'sheet',content:body=>{body.classList.add('f03-sheet')},onClose:()=>{templatesDraw=null;paint()},actions:[{label:'New template',run:async()=>{await newTemplate();lift(api);draw()}},{label:'Close',primary:true}]})
 const fallback=lastSubject()?.code||firstSubject(),plans=new Map(),PRIORITIES=[['High','High'],['Medium','Medium'],['Low','Low']]
 const keyFor=(x,i)=>String(x.id||'b'+i)
 // What each template would add. Nothing here is saved.
 const planOf=(x,i)=>{
  const k=keyFor(x,i)
  if(!plans.has(k))plans.set(k,x.tasks.map(t=>({on:true,task:t.task,subject:Object.hasOwn(allocation,t.subject)?t.subject:fallback,due:localDate(),priority:normalizedTaskPriority(t.priority),category:t.category||''})))
  return plans.get(k)
 }
 const draw=()=>{K.draw(api.body,todoTemplates.map((/** @type {any} */x,i)=>{
  const k=keyFor(x,i),plan=planOf(x,i),n=plan.filter(t=>t.on).length,same=plan.every(t=>t.due===plan[0]?.due)
  return'<details data-key="tpl'+esc(k)+'" data-ref="tpl:'+esc(k)+'" data-tpl="'+i+'"><summary>'+esc(x.name)+' <small class="fx-note">'+plural(x.tasks.length,'task')+'</small></summary>'+
   '<div class="f03-chips f03-tpldue"><span class="fx-note">Due date for all</span>'+K.button(same?dateLabel(plan[0]?.due):'Different dates',{small:true,iconName:'calendar-days',attrs:{'data-tact':'dueall','aria-label':'Due date for all. '+(same?dateLabel(plan[0]?.due):'Different dates')}})+'</div>'+
   '<ul class="fx-list">'+plan.map((t,j)=>'<li class="fx-row f03-tplrow'+(t.on?'':' off')+'" data-id="'+esc(k+'.'+j)+'" data-n="'+j+'"><label><input type="checkbox" name="on"'+(t.on?' checked':'')+' aria-label="Add '+esc(t.task)+'"><span>'+esc(t.task)+'</span></label><div class="f03-tplset"><select class="fx-input" name="subject" aria-label="Subject for '+esc(t.task)+'">'+ui.subjectOptions(t.subject,{add:false})+'</select>'+
    K.button(dateLabel(t.due),{attrs:{'data-tact':'due','aria-label':'Due date for '+t.task+'. '+dateLabel(t.due)}})+'<select class="fx-input" name="priority" aria-label="Priority for '+esc(t.task)+'">'+options(PRIORITIES,t.priority)+'</select><select class="fx-input" name="category" aria-label="Category for '+esc(t.task)+'">'+options(categoriesOf('study',t.category),t.category)+'</select></div></li>').join('')+'</ul>'+
   '<div class="f03-chips"><button type="button" class="fx-btn primary small" data-tact="add">'+(n?'Add '+plural(n,'task'):'Add tasks')+'</button><button type="button" class="fx-btn small" data-tact="copy">Duplicate</button>'+(x.custom?'<button type="button" class="fx-btn small" data-tact="edit">Edit</button><button type="button" class="fx-btn quiet small" data-tact="drop">Delete</button>':'')+'</div></details>'
 }).join(''));hold(api)}
 const at=el=>{const box=el.closest('[data-tpl]'),i=+box.dataset.tpl,x=/** @type {any} */(todoTemplates[i]),row=el.closest('[data-n]');return{x,i,plan:planOf(x,i),n:row?+row.dataset.n:-1}}
 api.body.addEventListener('change',e=>{const el=/** @type {any} */(e.target);if(!el.name||!el.closest('[data-n]'))return;const{plan,n}=at(el);if(el.name==='on'){plan[n].on=el.checked;draw()}else plan[n][el.name]=el.value})
 K.on(api.body,'click','[data-tact]',async(/** @type {any} */el)=>{
  const{x,i,plan,n}=at(el),how=el.dataset.tact
  if(how==='add'){
   const picks=plan.filter(t=>t.on)
   if(!picks.length){showToast('Tick at least one task','warning');return}
   if(!addTemplate(x,picks).problem)api.close()
   return
  }
  if(how==='due')return datePop(el,plan[n].due,v=>{plan[n].due=v;draw()})
  if(how==='dueall')return datePop(el,plan[0].due,v=>{for(const t of plan)t.due=v;draw()})
  if(how==='copy')saveTemplates('Template '+quote(x.name)+' duplicated',list=>[...list,{...structuredClone(x),id:S.uid('tt-'),name:x.name+' copy',custom:true}])
  if(how==='drop')saveTemplates('Template '+quote(x.name)+' deleted',list=>list.filter(y=>y.id!==x.id))
  if(how==='edit'){await editTemplate(x);plans.delete(keyFor(x,i));lift(api)}
  draw()
 })
 templatesDraw=draw
 draw()
}
const editTemplate=(tpl,fresh=false)=>new Promise(resolve=>{
 let tasks=structuredClone(tpl.tasks)
 const api=ui.sheet({title:fresh?'New template':'Edit template',kind:'sheet',onClose:()=>resolve(true),content:body=>{body.classList.add('f03-sheet')},actions:[{label:'Cancel'},{label:'Save',primary:true,run:()=>{
  read();const name=/** @type {any} */(api.body.querySelector('[data-name]')).value.trim(),good=tasks.filter(t=>t.task)
  if(!good.length||!name){wrong('tasks',good.length?'':'Keep at least one task');wrong('name',name?'':'Enter a name');return}
  const out=saveTemplates('Template '+quote(name)+' saved',list=>list.some(x=>x.id===tpl.id)?list.map(x=>x.id===tpl.id?{...x,name,tasks:good}:x):[...list,{id:tpl.id,name,tasks:good,custom:true}])
  if(out.problem)wrong('tasks',NOT_SAVED,false);else api.close()}}]})
 const read=()=>{tasks=[...api.body.querySelectorAll('li')].map((/** @type {any} */li,i)=>({...tasks[i],task:li.querySelector('input').value.trim(),...Object.fromEntries([...li.querySelectorAll('select')].map(x=>[x.name,x.value||(x.name==='category'?null:'')]))}))}
 // The message stands by its field, and focus goes there.
 const wrong=(what,text,fault=true)=>{
  const note=api.body.querySelector('#f03Tpl-'+what),input=/** @type {any} */(api.body.querySelector(what==='name'?'[data-name]':'.f03-tpl li>input')||api.body.querySelector('[data-new]'))
  note.textContent=text;input.setAttribute('aria-invalid',String(!!text&&fault));if(text&&fault)input.focus()
 }
 let name=tpl.name
 const draw=()=>{K.draw(api.body,'<div>'+field('Name','<input class="fx-input" data-name aria-describedby="f03Tpl-name" value="'+esc(name)+'">')+'<p class="st-error" id="f03Tpl-name" role="alert"></p></div><ul class="fx-list f03-tpl">'+tasks.map((t,i)=>'<li class="fx-row"><input class="fx-input" aria-label="Task '+(i+1)+'" aria-describedby="f03Tpl-tasks" value="'+esc(t.task)+'"><select class="fx-input" name="subject" aria-label="Subject">'+ui.subjectOptions(t.subject||'',{any:'Choose when adding',add:false})+'</select><select class="fx-input" name="priority" aria-label="Priority">'+options([['High','High'],['Medium','Medium'],['Low','Low']],normalizedTaskPriority(t.priority))+'</select><select class="fx-input" name="category" aria-label="Category">'+options(categoriesOf('study',t.category),t.category||'')+'</select><button type="button" class="fx-btn quiet small" data-drop="'+i+'" aria-label="Remove '+esc(t.task||'task '+(i+1))+'">Remove</button></li>').join('')+'</ul><p class="st-error" id="f03Tpl-tasks" role="alert"></p><button type="button" class="fx-btn small" data-new>Add a task</button>')}
 api.body.addEventListener('input',e=>{const el=/** @type {any} */(e.target);if(el.getAttribute('aria-invalid')==='true'&&el.value.trim()){el.removeAttribute('aria-invalid');api.body.querySelector('#'+el.getAttribute('aria-describedby')).textContent=''}})
 api.body.addEventListener('click',e=>{const b=/** @type {any} */(e.target).closest('[data-drop],[data-new]');if(!b)return;read();name=/** @type {any} */(api.body.querySelector('[data-name]')).value;if('new'in b.dataset)tasks.push({task:'',subject:'',priority:'Medium',category:null});else tasks.splice(+b.dataset.drop,1);api.body.replaceChildren();draw();const all=[...api.body.querySelectorAll('.f03-tpl li>input')];/** @type {any} */('new'in b.dataset?all.at(-1):all[Math.min(+b.dataset.drop,all.length-1)]||api.body.querySelector('[data-new]'))?.focus()})
 draw()
})
async function newTemplate(from){
 const list=from||todos.filter(t=>live(t)&&!hub(t)).slice(0,12)
 await editTemplate({id:S.uid('tt-'),name:'',tasks:list.length?templateTasks(list):[{task:'',subject:'',priority:'Medium',category:null}]},true)
}
const inArchiveAll=()=>todos.filter(t=>t.archived&&!t.ritual?.skipped)
// `id` moves to one task. `q` starts with a search.
function showArchiveSheet(/** @type {{id?:any,q?:string}} */{id,q=''}={}){
 if(archiveApi){if(id!=null)archiveApi.show(id);return archiveApi.draw()}
 let query=q
 const api=ui.sheet({title:'Archived tasks',kind:'sheet',content:body=>{body.classList.add('f03-sheet')},onClose:()=>{archiveApi=null;paint()}})
 const draw=()=>{
  const all=inArchiveAll(),list=inArchive(query),top=api.body.scrollTop,searching=!!wordsOf(query).length
  K.draw(api.body,!all.length?K.empty('Archived tasks appear here'):
   '<div class="f03-archtop"><input class="fx-input" type="search" id="f03Arch" aria-label="Search archived tasks" placeholder="Search archived tasks" value="'+esc(query)+'"><p class="fx-note" role="status">'+(searching?list.length+' of '+plural(all.length,'archived task')+(list.length===1?' matches':' match'):plural(all.length,'archived task'))+'</p></div>'+
   (list.length?'<ul class="fx-list">'+list.map(t=>'<li class="fx-row f03-archrow" tabindex="-1" data-task="'+esc(t.id)+'" data-ref="arch:'+esc(t.id)+'"><div class="grow"><span class="title">'+esc(titleOf(t))+'</span><div class="fx-meta"><span>'+esc(t.subject||'Other')+'</span><span>'+esc(t.completed?'Finished':dueText(t))+'</span></div></div><button type="button" class="fx-btn small" data-arch="restore" aria-label="Restore '+esc(titleOf(t))+'">Restore</button><button type="button" class="fx-btn quiet small" data-arch="drop" aria-label="Delete '+esc(titleOf(t))+'">Delete</button></li>').join('')+'</ul>':K.empty('No archived task matches "'+query+'"','','search')))
  api.body.scrollTop=top
  api.setActions([...(list.length?[{label:searching?'Delete '+list.length+' shown':'Delete all',danger:true,run:async()=>{await clearArchived(list);lift(api);draw()}}]:[]),{label:'Close'}])
  hold(api)
 }
 const show=x=>{if(!inArchive(query).some(t=>String(t.id)===String(x)))query='';draw();const row=api.body.querySelector('[data-ref="arch:'+CSS.escape(String(x))+'"]');if(row instanceof HTMLElement){row.scrollIntoView({block:'center'});row.focus({preventScroll:true});row.classList.add('st-found');setTimeout(()=>row.classList.remove('st-found'),1600)}}
 archiveApi={draw,api,show}
 api.body.addEventListener('input',e=>{const el=/** @type {any} */(e.target);if(el.id==='f03Arch'){query=el.value;draw()}})
 K.on(api.body,'click','[data-arch]',(/** @type {any} */el)=>{const t=find(el.closest('[data-task]').dataset.task);if(t){if(el.dataset.arch==='restore')archive([t],false);else remove(new Set([t.id]))}draw()})
 draw();if(id!=null)show(id)
}
// Asks first, with the number, some names and what stays.
async function clearArchived(list=inArchiveAll()){
 if(!list.length)return false
 const n=plural(list.length,'archived task')
 const ok=await ui.confirm({title:'Delete '+n+'?',body:named(list)+(list.length===1?' leaves':' leave')+' the app'+effects(list)+'. Undo brings '+(list.length===1?'it':'them')+' back.',action:'Delete '+plural(list.length,'task'),danger:true})
 return ok&&remove(new Set(list.map(t=>t.id)))
}

// ---------- Bulk changes ----------

const chosen=()=>todos.filter(t=>selectedTodos.has(t.id))
function bulk(what,fn,locks=true){
 const list=chosen(),skip=locks?list.filter(hub):[],go=list.filter(t=>!skip.includes(t))
 const text=(go.length?(go.length>2?go.length+' tasks, ':'')+named(go)+': '+what:'0 changed')+(skip.length?', '+plural(skip.length,'Hub task')+' skipped':'')
 if(!go.length){showToast(text,'info');return{ok:false}}
 return S.undo.run(text,()=>{go.forEach(fn);save()},{message:text})
}
const endSelect=()=>{selectedTodos.clear();bulkMode=false;paint();if(lost())/** @type {any} */(host.querySelector('[data-act="select"]')||line).focus({preventScroll:true})}
const choose=(anchor,label,items,fn)=>ui.menu(anchor,items.map(([v,l,detail])=>({label:l,detail,run:()=>fn(v)})),label)
const asked=(title,f,write)=>saveForm({title,fields:[{name:'v',...f}]},write)
const bulkActs={
 bulkdone(){const list=chosen().filter(t=>!t.completed);if(!list.length)return;const r=completeMany(list,true);if(r.problem)return;if(r.blocked)showToast(plural(r.blocked,'task')+' still '+(r.blocked===1?'waits':'wait')+' for another one: '+named(list.filter(t=>!t.completed)),'info');endSelect()},
 bulkdue:()=>asked('Due date',{label:'Due date',type:'date',value:localDate(),hint:'Leave empty to remove the date'},v=>bulk(v.v?'due '+dayText(v.v):'no due date',t=>setDue(t,v.v))),
 bulksubject(el){choose(el,'Subject',[...S.subjects.list().filter(x=>x.id!=='s-other').map(x=>[x.code,x.code]),['Other','Other']],code=>bulk('subject is '+code,t=>setSubject(t,code),false))},
 bulkpriority(el){choose(el,'Priority',['High','Medium','Low'].map(x=>[x,x]),v=>bulk(v.toLowerCase()+' priority',t=>{t.priority=v},false))},
 bulkestimate:()=>asked('Estimate',{label:'Estimate',placeholder:'50m or 1h 20m',required:true,validate:x=>parseTodoEstimate(x)?'':'Try 50m or 1h 20m'},v=>bulk('estimate is '+span(parseTodoEstimate(v.v)),t=>{t.estimatedMinutes=parseTodoEstimate(v.v)},false)),
 bulkrepeat(el){repeatPop(el,r=>bulk(r?repeatText(r).toLowerCase():'no repeat',t=>applyRepeat(t,r)),null,null)},
 // A refused change keeps the selection.
 bulkarchive(){const list=chosen();if(list.length&&archive(list).problem)return;endSelect()},
 bulkdelete(){if(chosen().length&&!remove(new Set(selectedTodos)))return;endSelect()},
 bulktemplate(){const list=chosen();if(list.length)newTemplate(list)}
}

// ---------- Fields ----------

const setSubject=(t,code)=>{t.subject=code;const x=S.subjects.byCode(code);if(x&&x.id!=='s-other')t.subjectId=x.id;else delete t.subjectId}
const free=id=>!hub(find(id)||{})
// The notice of an edit names the task. `say` gets the task after the change.
const setter=(fn,say)=>(id,v)=>{const t=find(id);if(t){const name=quoted(t);fn(t,v);save();showToast(say(name,v,t),'success')}}
// Planned blocks that carry the name of the task take the new one. A block named after its subject keeps that.
function renameBlocks(id,old,name){
 const refs=S.links.for('task',id,'task-block').map(l=>{const[date,...rest]=String(l.other.id).split('~');return{date,id:rest.join('~')}});if(!refs.length)return 0
 const ids=new Set(refs.map(x=>x.id)),plain=!S.subjects.byCode(old),dates=structuredClone(S.read('study_schedule_dates_v1',{days:{}}));let n=0
 const fits=b=>ids.has(b.id)&&(b.title===old||plain&&b.activity===old)
 const follow=b=>{if(!fits(b))return b;n++;return{...b,...(b.title===old&&{title:name}),...(plain&&b.activity===old&&{activity:name})}}
 for(const date of new Set(refs.map(x=>x.date))){const day=dates.days?.[date];if(day?.blocks)day.blocks=day.blocks.map(follow)}
 if(n)S.write('study_schedule_dates_v1',dates)
 for(let w=0;w<7;w++)if(P.weekly(w).some(fits))P.editWeek(w,list=>list.map(follow))
 if(n)window.renderSchedule?.()
 return n
}
function rename(id,v){
 const t=find(id);if(!t)return
 const old=titleOf(t),n=renameBlocks(id,old,v)
 t.task=v;save();showToast(quote(old)+' renamed to '+quote(v)+(n?'. '+plural(n,'planned block')+(n===1?' follows':' follow'):''),'success')
}
// The options of a list or category depend on the task being edited, and always hold its present value.
let asking=/** @type {any} */({})
// A time on a task without a date takes today, and the notice says so.
const whenSays=(n,_,t)=>n+(t.dueDate?' is due '+dueText(t):' has no set time')
ui.editable('task',{
 title:{label:'Title',required:true,get:id=>titleOf(find(id)),validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:rename},
 subject:{label:'Subject',type:'subject',get:id=>find(id)?.subject||'Other',set:setter(setSubject,(n,v)=>n+' moved to '+v)},
 due:{label:'Due date',type:'date',get:id=>find(id)?.dueDate||'',validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter(setDue,(n,v)=>n+(v?' is due '+dayText(v):' has no due date'))},
 time:{label:'Exact time',type:'time',get:id=>find(id)?.dueTime||'',validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter((t,v)=>{t.dueTime=v||null;if(v)t.dueWindow=null;setDue(t,t.dueDate||(v?localDate():null))},whenSays)},
 window:{label:'Time of day',type:'select',get options(){return windows()},get:id=>find(id)?.dueWindow||'',validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter((t,v)=>{t.dueWindow=v||null;if(v)t.dueTime=null;setDue(t,t.dueDate||(v?localDate():null))},whenSays)},
 priority:{label:'Priority',type:'select',options:['High','Medium','Low'],get:id=>normalizedTaskPriority(find(id)?.priority),set:setter((t,v)=>{t.priority=v},(n,v)=>n+' has '+v.toLowerCase()+' priority')},
 estimate:{label:'Estimate',placeholder:'50m or 1h 20m',get:id=>{const n=+find(id)?.estimatedMinutes||0;return n?span(Math.round(n)):''},validate:v=>!v||parseTodoEstimate(v)?'':'Try 50m or 1h 20m',set:setter((t,v)=>{t.estimatedMinutes=v?parseTodoEstimate(v):null},(n,v,t)=>n+(v?' should take '+span(t.estimatedMinutes):' has no estimate'))},
 category:{label:'Category',type:'select',get options(){return categoriesOf(listOf(asking),asking.category)},get:id=>{asking=find(id)||{};return asking.category||''},set:setter((t,v)=>{t.category=v||null},(n,v)=>n+(v?' is in '+categoryName(v):' has no category'))},
 list:{label:'List',type:'select',get options(){return LISTS.filter(x=>x[0]!=='all'&&(x[0]!=='shopping'||listOf(asking)==='shopping'))},get:id=>{asking=find(id)||{};return listOf(asking)},validate:(_,id)=>free(id)?'':'Change this in '+hub(find(id)),set:setter((t,v)=>{t.kind=v},(n,v)=>n+' moved to the '+LISTS.find(x=>x[0]===v)[1]+' list')}
})
const stepAt=id=>{const[task,i]=id.split('~');return{t:find(task),i:+i}}
ui.editable('step',{text:{label:'Step',required:true,get:id=>{const{t,i}=stepAt(id);return steps(t||{})[i]?.text||''},set:(id,v)=>{const{t,i}=stepAt(id);if(t?.subtasks?.[i]){const was=t.subtasks[i].text;t.subtasks[i].text=v;save();showToast('Step '+quote(was)+' renamed to '+quote(v),'success')}}}})

// ---------- Actions ----------

const setBulk=on=>{bulkMode=on;if(on)openId=null;selectedTodos.clear();paint()}
const sayChosen=()=>ui.say(selectedTodos.size+' selected')
const pickId=id=>{const t=find(id);if(!t)return;if(selectedTodos.has(t.id))selectedTodos.delete(t.id);else selectedTodos.add(t.id);paint();sayChosen()}
const setSort=v=>{reorder();setPrefs('Sorted by '+SORTS.find(x=>x[0]===v)[1].toLowerCase(),p=>{p.sort=v;if(v==='rank')p.switches={...p.switches,ranking:true}},{toast:false})}
const setFocus=id=>{const t=find(id),on=!!t&&!t.isFocusTodo;if(t)S.undo.run(quoted(t)+(on?' is the main focus':' is no longer the main focus'),()=>{for(const x of todos)if(x.isFocusTodo)x.isFocusTodo=false;if(on)t.isFocusTodo=true;save()})}
const pin=id=>{const t=find(id);if(t){reorder();edit(id,n=>n+(t.pinned?' unpinned':' pinned'),x=>{x.pinned=!x.pinned})}}
// Every date is worked out over the whole overdue list, so a row moves to the date it shows.
function moveDates(list){
 const dates=newDates(overdueList())
 reorder()
 const r=S.undo.run(did(list,'moved')+(list.length===1?' to '+dayText(dates[list[0].id]):''),()=>{for(const t of list)setDue(t,dates[t.id]);save()})
 // Dates picked by hand stay on their rows when the save was refused.
 if(!r.problem)for(const t of list)delete moves[t.id]
}
function viewsMenu(el){
 const list=prefs().views
 ui.menu(el,[{label:'Save this view',run:()=>saveForm({title:'Save this view',action:'Save view',fields:[{name:'name',label:'Name',required:true,value:[STATUS.find(x=>x[0]===view.status)[1],view.subjectId&&subjectName(),view.priority].filter(Boolean).join(' ')}]},v=>setPrefs('View '+quote(v.name)+' saved',p=>{p.views=[...(p.views||[]),{id:S.uid('vw-'),name:v.name,filters:{...view}}]}))},
  ...list.map(x=>({label:'Edit '+x.name,run:()=>saveForm({title:'Edit view',fields:[{name:'name',label:'Name',value:x.name,required:true},{name:'now',label:'Use the filters on screen now',type:'checkbox',value:false}],extra:{label:'Delete',danger:true,run:()=>setPrefs('View '+quote(x.name)+' deleted',p=>{p.views=p.views.filter(y=>y.id!==x.id)})}},v=>setPrefs('View '+quote(v.name)+' changed',p=>{p.views=p.views.map(y=>y.id===x.id?{...y,name:v.name,...(v.now&&{filters:{...view}})}:y)}))}))],'Saved views')
}
const subjectItems=()=>{const top=/** @type {any} */(window.v7)?._currentTop?.subject,x=top&&S.subjects.byCode(top);return[['','All subjects'],...(x?[[x.id,'Top subject, '+x.code]]:[]),...S.subjects.list().filter(y=>y.id!=='s-other').map(y=>[y.id,y.code+(y.name?' · '+y.name:'')]),['s-other','No subject']]}
function filterSheet(){
 const api=ui.sheet({title:'Filter tasks',kind:'sheet',content:body=>{body.classList.add('f03-sheet');const p=prefs()
  body.innerHTML=[['list','List',LISTS,view.list],['status','Status',STATUS,view.status],['subjectId','Subject',subjectItems(),view.subjectId],['priority','Priority',[['','Any priority'],['High','High'],['Medium','Medium'],['Low','Low']],view.priority],['sort','Sort',SORTS,sortNow()]].map(([k,l,o,v])=>field(l,'<select class="fx-input" data-f="'+k+'">'+options(o,v)+'</select>')+(k==='status'||k==='list'?'<p class="fx-note" data-about="'+k+'"></p>':'')).join('')+'<div class="f03-chips">'+'<button type="button" class="fx-btn small" data-views>Saved views</button></div>'
  const about=()=>{body.querySelector('[data-about=status]').textContent=meaning(view.status);body.querySelector('[data-about=list]').textContent=view.list==='shopping'?MONEY:''}
  about()
  body.addEventListener('change',e=>{const el=/** @type {any} */(e.target);if(!el.dataset.f)return;if(el.dataset.f==='sort')setSort(el.value);else setView({[el.dataset.f]:el.value});about()})
  body.querySelector('[data-views]').addEventListener('click',e=>viewsMenu(e.currentTarget))},actions:[{label:'Clear filters',run:s=>{clearView();s.close()}},{label:'Show tasks',primary:true}]})
 return api
}
/** @type {Record<string,(el:any,id:any)=>any>} */
const acts={
 ...bulkActs,
 tick:(el,id)=>el.closest('.f03-row')?tickRow(id):toggle(id),
 select:(_,id)=>id!=null?pickId(id):setBulk(!bulkMode),
 selectall:()=>selectVisibleTasks(),
 play:(_,id)=>start(id),timers:(el,id)=>timerMenu(el,id),stop,timerpage:()=>jump('timer'),
 open:(_,id)=>reveal(id),sessions:(_,id)=>sessionsSheet(id),addtime:(_,id)=>addTime(id),
 why:(_,id)=>whySheet(id),update:()=>{reorder();paint()},unplace:(_,id)=>unplace(id),
 repeat:(el,id)=>{const t=find(id);repeatPop(el,r=>edit(id,n=>n+(r?' repeats '+repeatText(r).replace('Every','every'):' no longer repeats'),x=>applyRepeat(x,r)),repeatOf(t),t)},
 reminder:(el,id)=>reminderPop(el,id),after:(el,id)=>afterPop(el,id),clearafter:(_,id)=>depend(id,null),usetoday:(_,id)=>useToday(id),
 useestimate:(el,id)=>edit(id,n=>n+' should take '+span(+el.dataset.min),t=>{t.estimatedMinutes=+el.dataset.min}),
 step:(el,id)=>tickStep(id,+el.closest('[data-step]').dataset.step),
 stepmenu(el,id){const li=el.closest('[data-step]'),i=+li.dataset.step,n=steps(find(id)).length;ui.menu(el,[{label:'Rename',run:()=>ui.edit(li.querySelector('[data-edit]'))},{label:'Move up',disabled:!i,run:()=>moveStep(id,i,i-1)},{label:'Move down',disabled:i===n-1,run:()=>moveStep(id,i,i+1)},{label:'Delete',danger:true,run:()=>dropStep(id,i)}],'Step')},
 addlink:(_,id)=>linkForm(id),editlink:(el,id)=>linkForm(id,+el.dataset.i),droplink:(el,id)=>dropLink(id,+el.dataset.i),
 place:(_,id)=>placeSheet(id),unplan:el=>P.removeBlock({date:el.dataset.date,id:el.dataset.block}),
 duplicate:(_,id)=>duplicate(id),focus:(_,id)=>setFocus(id),archive:(_,id)=>archive([find(id)]),delete:(_,id)=>remove(new Set([find(id)?.id])),
 fit:()=>fitSheet(),tools:el=>ui.menu(el,[{label:'Templates',run:templatesSheet},{label:'Archived tasks',run:()=>showArchiveSheet()},{label:'Order and weights',run:()=>whySheet()},{label:'Quick timer',detail:'15 to 90 minutes without a task',run:()=>ui.menu(host.querySelector('[data-act="tools"]'),[15,25,45,60,90].map(n=>({label:n+' minutes',run:()=>startPresetTimer(n)})),'Quick timer')}],'Tools'),
 bannerall:()=>{bannerAll=true;paint()},bannerless:()=>{bannerAll=false;paint()},moveall:()=>moveDates(overdueList()),
 move:(_,id)=>moveDates([find(id)]),drop:(_,id)=>archive([find(id)]),
 keep:(_,id)=>{S.undo.run(quoted(find(id))+' kept as it is until tomorrow',()=>S.links.dismiss('overdue:'+id,{until:localDate()}));paint()},
 movedate(el,id){ui.popover(el,(box,close)=>{box.innerHTML='<input class="fx-input" type="date" aria-label="New date" min="'+firstMove(find(id))+'" value="'+newDates(overdueList())[id]+'">';/** @type {any} */(box.firstChild).onchange=e=>{if(e.target.value>=firstMove(find(id))){moves[id]=e.target.value;close();paint()}}},{label:'New date'})},
 statusmenu:el=>choose(el,'Status',STATUS,v=>setView({status:v})),subjectmenu:el=>choose(el,'Subject',subjectItems(),v=>setView({subjectId:v})),
 prioritymenu:el=>choose(el,'Priority',[['','Any priority'],['High','High'],['Medium','Medium'],['Low','Low']],v=>setView({priority:v})),
 sort:el=>choose(el,'Sort',SORTS,setSort),views:viewsMenu,filters:filterSheet,clear:clearView,
 useview:el=>{const v=prefs().views.find(x=>x.id===el.dataset.view);if(v)setView({status:'open',subjectId:'',priority:'',q:'',...v.filters})},
 everywhere:()=>setView({list:'all',status:'all',subjectId:'',priority:''}),
 donefold:()=>{showDone=!showDone;paint()},archfind:()=>showArchiveSheet({q:view.q}),
 showmore:el=>{shown[el.dataset.key]+=50;paint()},hint:()=>{sawHint();paint()},addfocus:()=>line.focus(),
 progress:()=>{progressOpen=!progressOpen;paint()},subjecttasks:el=>setView({list:'study',status:'open',subjectId:el.dataset.subject}),
 more:()=>{more.open=!more.open;readLine();drawMore();if(more.open)/** @type {any} */(form.querySelector('[data-more-panel] button'))?.focus()},
 moresubject:el=>{const c=el.dataset.code;more.subjects=more.subjects.includes(c)?more.subjects.filter(x=>x!==c):[...more.subjects,c];readLine();drawMore()},
 lesssubject:el=>{more.subjects=more.subjects.filter(x=>x!==el.dataset.code);readLine();drawMore()},
 templates:templatesSheet,lastclear:()=>{noLast=true;readLine();line.focus()},
 lastpick:el=>choose(el,'Subject',S.subjects.list().filter(x=>x.id!=='s-other').map(x=>[x.code,x.code]),code=>{line.value=line.value.trim()+' '+code;readLine();line.focus()}),
 setdate:el=>datePop(el,plainDate(),v=>append(dateWords(v))),setpriority:el=>choose(el,'Priority',['High','Medium','Low'].map(x=>[x.toLowerCase(),x]),v=>append('!'+v)),
 setlist:el=>choose(el,'List',[['study','Study','For course work'],['other','Other','Everything else']],v=>{more.kind=v;readLine();drawMore();line.focus()}),
 guess:el=>{line.value=line.value.trim()+' '+el.dataset.min+'m';readLine();line.focus()}
}
const idOf=el=>{const at=el.closest('[data-task],.f03-row');return at?at.dataset.task??at.dataset.id:undefined}
function listen(root){
 K.on(root,'click','[data-act]',(/** @type {any} */el,e)=>{e.stopPropagation();acts[el.dataset.act]?.(el,idOf(el))})
 root.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!e.target.dataset.newstep)return
  e.preventDefault();const id=e.target.dataset.newstep,text=e.target.value;e.target.value=''
  const refused=!!addStep(id,text)?.problem
  setTimeout(()=>{const n=root.querySelector('[data-newstep="'+CSS.escape(id)+'"]');if(n){n.value=refused?text:'';n.focus()}})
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
 return[{label:'Open',detail:'See and change every detail',run:()=>reveal(id)},{label:t.completed?'Reopen':'Mark done',run:()=>finish(id)},!t.completed&&!lock&&{label:'Place in free time',run:()=>placeSheet(id)},
  !t.completed&&{label:'Not today',run:()=>notToday(id)},!t.completed&&{label:t.notDone?'Clear not done':'Mark not done',run:()=>markNotDone(id)},
  !t.completed&&{label:t.pinned?'Unpin':'Pin to top',run:()=>pin(id)},!t.completed&&{label:t.isFocusTodo?'Remove main focus':'Make main focus',run:()=>setFocus(id)},
  rank&&!t.completed&&{label:'Move up',run:()=>nudge(id,-1)},rank&&!t.completed&&{label:'Move down',run:()=>nudge(id,1)},rank&&!t.completed&&{label:'Move to top',run:()=>nudge(id,'top')},
  {label:'Duplicate',run:()=>duplicate(id)},{label:t.archived?'Restore':'Archive',run:()=>archive([t],!t.archived)},{label:'Delete',danger:true,run:()=>remove(new Set([id]))}]
})
S.onOpen('todos',target=>{if(target.kind==='task'&&target.record)reveal(target.record.id)})
for(const[id,title,words,run]of/** @type {any[]} */([['fit','Fit tasks into today','plan place today',fitSheet],['templates','Task templates','template',templatesSheet],['archive','Archived tasks','archive restore',()=>showArchiveSheet()],['order','Why this task order','rank weights',()=>whySheet()]]))S.commands.register({id:'f03-'+id,title,words:'task '+words,run:()=>{jump('todos');run()}})

const rowNow=()=>/** @type {any} */(document.activeElement)?.closest?.('[data-feature="F03"] .f03-row')
const onRow=()=>!!rowNow()
S.keys.register({key:'a',scope:'todos',label:'Add a task',run:()=>line.focus()})
for(const[key,label,run]of/** @type {any[]} */([
 ['Enter','Open the task',id=>bulkMode?pickId(id):toggleOpen(id)],[' ','Finish the task',id=>bulkMode?pickId(id):tickRow(id)],
 ['e','Edit the title',id=>{if(bulkMode)return;const el=rowNow().querySelector('[data-edit$=":title"]');if(el)ui.edit(el);else if(free(id))openRow(id)}],
 ['p','Start the task',id=>start(id)],['s','Select the task',id=>{if(!bulkMode)setBulk(true);pickId(id)}],
 ['ArrowDown','Next task',()=>step(1)],['ArrowUp','Previous task',()=>step(-1)],
 ['Delete','Delete the task',id=>drop(id)],['Backspace','Delete the task',id=>drop(id)]]))S.keys.register({key,scope:'todos',label,when:onRow,run:()=>run(rowNow().dataset.id)})
const step=by=>{const all=/** @type {any[]} */([...host.querySelectorAll('.f03-row')]);all[all.indexOf(rowNow())+by]?.focus()}
const drop=id=>{const at=[...host.querySelectorAll('.f03-row')].indexOf(rowNow());remove(new Set([find(id)?.id]));const all=/** @type {any[]} */([...host.querySelectorAll('.f03-row')]);(all[at]||all.at(-1)||line).focus()}

// ---------- Names other code calls ----------

const statusOf=f=>({active:'open',all:'all',today:'today',urgent:'urgent',overdue:'overdue',notdone:'notdone',duetoday:'today',stale:'stale',undated:'undated',nodate:'undated',done:'done'})[f]||'open'
S.tasks={
 // Shows one status over every list, without other filters, so it holds all the tasks its caller counted.
 // An empty list keeps the one on screen.
 filter(name,list='all'){
  const x=name==='suggested'&&S.subjects.byCode(/** @type {any} */(window.v7)?._currentTop?.subject)
  setView({list:list||view.list,status:name==='suggested'||name==='all'?'open':statusOf(name),subjectId:x?x.id:'',priority:'',q:''})
 },
 counts,list:(status,options)=>tasksIn(statusOf(status),options?.kind),isOverdue:late,meaning:name=>meaning(statusOf(name)),
 // The older name for the Plan badge and other legacy readers.
 summary(){const all=tasksIn('urgent'),top=all[0]||tasksIn('open')[0];return{open:tasksIn('open').length,urgent:all.length,top:top?titleOf(top):'all clear'}},
 fit:fitSheet,place:placeSheet,open:reveal
}
window.getTodoSummary=S.tasks.summary
Object.assign(window,{
 createTasks(data){
  const task=String(data.task||'').trim(),subjects=[...new Set(data.subjects||[])].filter(x=>Object.hasOwn(allocation,x))
  if(!task||!subjects.length){showToast('Enter a task and select a subject','warning');return false}
  const r=S.undo.run(quote(task)+(subjects.length>1?' added to '+subjects.length+' subjects':' added'),()=>{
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
  if(r.problem)return false
  hapticFeedback('light')
  return true
 },
 changeTaskCompletion:changeCompletion,toggleComplete:toggle,setTodoDone(id,done){const t=find(id);if(!t)return;if(!!t.completed!==!!done)toggle(id)},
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
 showTodoTemplates:templatesSheet,applyTemplate(i){const x=todoTemplates[i];if(x)addTemplate(x,x.tasks.map(t=>({...t,due:localDate(),subject:Object.hasOwn(allocation,t.subject)?t.subject:firstSubject()})))},createCustomTemplate:()=>newTemplate(),
 deleteCustomTemplate(i){const x=/** @type {any} */(todoTemplates[i]);if(x?.custom)saveTemplates('Template '+quote(x.name)+' deleted',list=>list.filter(y=>y.id!==x.id))},loadCustomTemplates:loadTemplates,
 initTodoDragDrop(){},handleDragStart(){},handleDragOver(){},handleDrop(){},handleDragEnd(){},
 toggleBulkMode:()=>setBulk(!bulkMode),toggleTodoSelection:pickId,handleTodoRowClick:(_,id)=>{if(bulkMode)pickId(id);else toggleOpen(id)},
 selectVisibleTasks(){for(const el of host.querySelectorAll('.f03-row'))selectedTodos.add(find(/** @type {any} */(el).dataset.id).id);paint();sayChosen()},
 bulkComplete:bulkActs.bulkdone,bulkDelete:bulkActs.bulkdelete,bulkArchive:bulkActs.bulkarchive,clearSelection:endSelect,
 showArchive:()=>showArchiveSheet(),unarchiveTodo(id){const t=find(id);if(t)archive([t],false);archiveApi?.draw()},clearArchive:()=>clearArchived(),autoSortTodos:()=>setSort('rank'),
 setTodoReminder(id,h){if(find(id)?.dueDate)setReminderBefore(id,+h)},setTodoProgress:setProgress,renderTodoProgressBar:t=>!t||t.progress==null?'':K.meter({value:progress(t),max:100,label:progress(t)+'% complete'}),
 setTodoDependency:depend,showDependencyPicker(id){reveal(id);setTimeout(()=>{const root=sheet?.api.body||host,el=root.querySelector('[data-act="after"]');if(el)afterPop(el,id)})},togglePinTodo:pin,
 sortTodosWithPinned:list=>list.sort((a,b)=>+!!b.pinned-+!!a.pinned||+!!a.completed-+!!b.completed),
 // Finished tasks fold inside the list instead of switching the filter.
 autoHideCompletedTodos:paint,
 openDeskTasks(){Object.assign(view,{list:'all',status:'open',subjectId:'',priority:'',q:''});jump('todos');paint();if(!todos.some(t=>!t.archived))line.focus()},
 searchEveryTask(){setView({list:'all',status:'all',subjectId:'',priority:''})}
})

// ---------- Reminders on the clock ----------

function remind(){
 const now=nowStamp(),due=todos.filter(t=>live(t)&&t.reminderAt&&t.reminderAt<=now&&t.remindedFor!==t.reminderAt);if(!due.length)return
 for(const t of due)t.remindedFor=t.reminderAt
 // A full browser cannot note that the reminder was shown. It still shows, once per visit.
 try{saveTodosState()}catch(error){console.warn('[Study] reminder not noted',error)}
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
const begin=()=>{try{S.quietly(()=>{migrate();processRepeats()})}catch(error){console.warn('[Study] tasks not filled in',error)}reorder();mirror();remind();paint()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',begin);else begin()
S.on([STATE,PREFS,'study_links_v1','study_sessions_v1','study_live_session_v1','study_schedule_dates_v1','exams_v1','study_subjects_v1','study_today_v1','settings_v4','smartFeatures_v5'],()=>{paint();fitDraw?.()})
S.onRefresh([STATE,PREFS,'study_links_v1','study_sessions_v1','study_schedule_dates_v1','customTemplates_v1'],keys=>{if(keys.includes('customTemplates_v1')){loadTemplates();templatesDraw?.()}paint();archiveApi?.draw();fitDraw?.()})
S.tick(()=>{remind();paint()})
document.addEventListener('studyview',e=>{if(/** @type {any} */(e).detail!=='todos')return;reorder();readLine();paint();if(wide.matches&&!todos.some(isOpen)&&!document.querySelector('dialog[open]'))line.focus({preventScroll:true})})
wide.addEventListener('change',()=>{if(sheet)sheet.api.close();last.delete(part('bar'));paint()})
drawMore();readLine()
})()
